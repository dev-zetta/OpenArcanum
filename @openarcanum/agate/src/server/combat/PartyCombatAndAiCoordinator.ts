// SPDX-License-Identifier: GPL-3.0-or-later
import type { CharacterSkillId } from '../../shared/character/CharacterSkills'

export const PARTY_XP_PROXIMITY_TILES = 20 as const

export type FollowerOrderKind = 'follow' | 'wait' | 'walk-to' | 'attack' | 'back-off' | 'spread-out' | 'stay-close'

export interface PartyMemberPose {
  readonly actorId: string
  readonly mapId: string
  readonly location: readonly [number, number]
  readonly alive: boolean
}

/**
 * Multi-player proximity XP sharing (F47): awards XP across eligible living
 * party players on the same map within PARTY_XP_PROXIMITY_TILES (Chebyshev).
 */
export function distributeCombatXp(
  totalXp: number,
  eventMapId: string,
  eventLocation: readonly [number, number],
  partyPlayers: readonly PartyMemberPose[],
): Readonly<Record<string, number>> {
  if (!Number.isSafeInteger(totalXp) || totalXp <= 0) return Object.freeze({})
  const eligible = partyPlayers.filter(
    p =>
      p.alive &&
      p.mapId === eventMapId &&
      Math.max(Math.abs(p.location[0] - eventLocation[0]), Math.abs(p.location[1] - eventLocation[1])) <=
        PARTY_XP_PROXIMITY_TILES,
  )
  if (!eligible.length) return Object.freeze({})
  const share = Math.max(1, Math.floor(totalXp / eligible.length))
  const out: Record<string, number> = {}
  for (const p of eligible) out[p.actorId] = share
  return Object.freeze(out)
}

export interface OwnedFollowerRecord {
  readonly followerId: string
  readonly ownerActorId: string
  readonly delegatedToActorId: string | null
  readonly skills: Readonly<Partial<Record<CharacterSkillId, number>>>
  order: FollowerOrderKind
  orderTargetId: string | null
  orderLocation: readonly [number, number] | null
}

const SUBSTITUTABLE_SKILLS = new Set<CharacterSkillId>(['pick-locks', 'disarm-traps', 'spot-trap', 'repair', 'heal'])

export function issueFollowerOrder(
  follower: OwnedFollowerRecord,
  requestingActorId: string,
  order: FollowerOrderKind,
  target?: { readonly targetId?: string; readonly location?: readonly [number, number] },
): OwnedFollowerRecord {
  if (requestingActorId !== follower.ownerActorId && requestingActorId !== follower.delegatedToActorId) {
    throw Object.assign(new Error('Only the follower owner or explicit delegate may issue orders'), {
      code: 'FORBIDDEN_FOLLOWER_ORDER',
    })
  }
  if (order === 'walk-to' && !target?.location) {
    throw Object.assign(new Error('walk-to order requires a target location'), { code: 'MISSING_ORDER_TARGET' })
  }
  if (order === 'attack' && !target?.targetId) {
    throw Object.assign(new Error('attack order requires a targetId'), { code: 'MISSING_ORDER_TARGET' })
  }
  return Object.freeze({
    ...follower,
    order,
    orderTargetId: order === 'attack' ? target!.targetId! : null,
    orderLocation: order === 'walk-to' ? Object.freeze([target!.location![0], target!.location![1]] as const) : null,
  })
}

/**
 * Follower skill substitution (F36): when permitted, picks the highest skill
 * rank between the requesting player and their nearby owned followers.
 */
export function resolvePartySkillSubstitution(
  skillId: CharacterSkillId,
  playerActorId: string,
  playerRank: number,
  nearbyOwnedFollowers: readonly OwnedFollowerRecord[],
): { readonly performerActorId: string; readonly effectiveRank: number; readonly substituted: boolean } {
  let bestActor = playerActorId
  let bestRank = playerRank
  if (SUBSTITUTABLE_SKILLS.has(skillId)) {
    for (const f of nearbyOwnedFollowers) {
      if (f.ownerActorId !== playerActorId && f.delegatedToActorId !== playerActorId) continue
      const rank = f.skills[skillId] ?? 0
      if (rank > bestRank) {
        bestRank = rank
        bestActor = f.followerId
      }
    }
  }
  return Object.freeze({
    performerActorId: bestActor,
    effectiveRank: bestRank,
    substituted: bestActor !== playerActorId,
  })
}

export type NpcCombatAiDecision =
  | { readonly action: 'idle' }
  | { readonly action: 'flee'; readonly fromActorId: string }
  | { readonly action: 'attack-ranged'; readonly targetActorId: string }
  | { readonly action: 'attack-melee'; readonly targetActorId: string }
  | { readonly action: 'approach'; readonly targetActorId: string }

export function decideNpcCombatAction(options: {
  readonly hp: number
  readonly maxHp: number
  readonly fleeHealthPercent: number
  readonly preferredRangeTiles: number
  readonly hasAmmo: boolean
  readonly visibleHostiles: readonly {
    readonly actorId: string
    readonly distanceTiles: number
    readonly alive: boolean
  }[]
}): NpcCombatAiDecision {
  const living = options.visibleHostiles
    .filter(h => h.alive)
    .sort((a, b) => a.distanceTiles - b.distanceTiles || a.actorId.localeCompare(b.actorId))
  if (!living.length) return Object.freeze({ action: 'idle' })
  const nearest = living[0]!
  const hpPct = options.maxHp > 0 ? (options.hp / options.maxHp) * 100 : 0
  if (hpPct <= options.fleeHealthPercent) {
    return Object.freeze({ action: 'flee', fromActorId: nearest.actorId })
  }
  if (options.preferredRangeTiles > 1 && options.hasAmmo && nearest.distanceTiles <= options.preferredRangeTiles) {
    return Object.freeze({ action: 'attack-ranged', targetActorId: nearest.actorId })
  }
  if (nearest.distanceTiles <= 1) {
    return Object.freeze({ action: 'attack-melee', targetActorId: nearest.actorId })
  }
  return Object.freeze({ action: 'approach', targetActorId: nearest.actorId })
}
