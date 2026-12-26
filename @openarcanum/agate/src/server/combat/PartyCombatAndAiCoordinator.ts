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
  readonly knownSchematics?: readonly string[]
  readonly lockEquipment?: boolean
  readonly manualLeveling?: boolean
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

/**
 * Follower equipment lock (UAP QoL): prevents followers from autonomously
 * equipping items stored in their inventory as "stat upgrades".
 */
export function setFollowerEquipmentLock(
  follower: OwnedFollowerRecord,
  requestingActorId: string,
  locked: boolean,
): OwnedFollowerRecord {
  if (requestingActorId !== follower.ownerActorId && requestingActorId !== follower.delegatedToActorId) {
    throw Object.assign(
      new Error('Only the follower owner or explicit delegate may configure follower equipment lock'),
      {
        code: 'FORBIDDEN_FOLLOWER_ORDER',
      },
    )
  }
  return Object.freeze({
    ...follower,
    lockEquipment: Boolean(locked),
  })
}

export function shouldFollowerAutoEquip(follower: Pick<OwnedFollowerRecord, 'lockEquipment'>): boolean {
  return follower.lockEquipment !== true
}

/**
 * Manual follower leveling toggle (UAP 2.0.2): disables automatic follower
 * level-up schemes so the player can allocate companion character points.
 */
export function setFollowerManualLeveling(
  follower: OwnedFollowerRecord,
  requestingActorId: string,
  manualLeveling: boolean,
): OwnedFollowerRecord {
  if (requestingActorId !== follower.ownerActorId && requestingActorId !== follower.delegatedToActorId) {
    throw Object.assign(new Error('Only the follower owner or explicit delegate may configure follower leveling'), {
      code: 'FORBIDDEN_FOLLOWER_ORDER',
    })
  }
  return Object.freeze({
    ...follower,
    manualLeveling: Boolean(manualLeveling),
  })
}

/**
 * Party schematic crafting access (UAP 2.0.2): allows crafting via a nearby
 * owned follower's known schematics WITHOUT leaking or copying the schematic
 * into the player's own permanent schematic list (prevents vanilla bleed bug).
 */
export function resolvePartySchematicAccess(
  schematicId: string,
  playerActorId: string,
  playerSchematics: readonly string[],
  nearbyOwnedFollowers: readonly OwnedFollowerRecord[],
): { readonly crafterActorId: string | null; readonly viaFollower: boolean } {
  if (playerSchematics.includes(schematicId)) {
    return Object.freeze({ crafterActorId: playerActorId, viaFollower: false })
  }
  for (const f of nearbyOwnedFollowers) {
    if (f.ownerActorId !== playerActorId && f.delegatedToActorId !== playerActorId) continue
    if (f.knownSchematics?.includes(schematicId)) {
      return Object.freeze({ crafterActorId: f.followerId, viaFollower: true })
    }
  }
  return Object.freeze({ crafterActorId: null, viaFollower: false })
}

/**
 * Master Educator training cap (UAP 2.0.2): when enabled globally, followers
 * can receive training up to the player's training rank (0=none, 1=apprentice,
 * 2=expert, 3=master) provided they have enough skill ranks (1/3/5).
 */
export function resolveMasterEducatorTrainingRank(
  playerTrainingRank: number,
  followerSkillRanks: number,
  masterEducatorEnabled: boolean,
): number {
  if (!masterEducatorEnabled || playerTrainingRank <= 0) return 0
  const maxByPoints = followerSkillRanks >= 5 ? 3 : followerSkillRanks >= 3 ? 2 : followerSkillRanks >= 1 ? 1 : 0
  return Math.min(Math.max(0, Math.min(3, Math.trunc(playerTrainingRank))), maxByPoints)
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
