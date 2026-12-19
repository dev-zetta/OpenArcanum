// SPDX-License-Identifier: GPL-3.0-or-later
import type { PartySnapshot } from './PartyMembership'
import type { Position } from './AuthorityTypes'

/** Waiting members retain a leader, but are absent from the active follower
 * array. Excluding their whole subtree matches the original transfer walk. */
export function travellingFollowers(party: PartySnapshot, leaderId: string): readonly string[] {
  const leaders = new Map(party.leaders.map(row => [row.id, row.followers]))
  const members = new Map(party.members.map(row => [row.id, row]))
  const selected = new Set<string>([leaderId]),
    result: string[] = []
  const visit = (leader: string) => {
    for (const id of leaders.get(leader) ?? []) {
      const member = members.get(id)
      if (!member || member.leaderId !== leader || member.state !== 'following' || selected.has(id))
        throw new Error('Invalid travelling party graph')
      selected.add(id)
      result.push(id)
      visit(id)
    }
  }
  visit(leaderId)
  // Separate safe arrivals are a modern policy, not a claim of native spread.
  return result.sort()
}

/** Bounded cardinal flood fill keeps arrivals in the landing's connected
 * walkable component. Occupied arrival cells remain traversable to the search,
 * while obstacles and foreign reservations cannot be crossed. */
export function partyArrivalPositions(
  landing: Position,
  followerIds: readonly string[],
  blocked: (point: Position) => boolean,
): ReadonlyMap<string, Position> {
  if (followerIds.length > 256 || new Set(followerIds).size !== followerIds.length || blocked(landing))
    throw new Error('Party travel destination is unavailable or blocked')
  const result = new Map<string, Position>(),
    queue: { point: Position; distance: number }[] = [{ point: [...landing], distance: 0 }]
  const seen = new Set<string>([landing.join(',')])
  for (let index = 0; index < queue.length && result.size < followerIds.length; index++) {
    const { point, distance } = queue[index]!
    if (distance >= 16) continue
    for (const next of [
      [point[0], point[1] - 1],
      [point[0] - 1, point[1]],
      [point[0] + 1, point[1]],
      [point[0], point[1] + 1],
    ] as Position[]) {
      const key = next.join(',')
      if (seen.has(key)) continue
      seen.add(key)
      if (blocked(next)) continue
      queue.push({ point: next, distance: distance + 1 })
      if (result.size < followerIds.length) result.set(followerIds[result.size]!, next)
    }
  }
  if (result.size !== followerIds.length) throw new Error('No safe connected arrival for the whole party')
  return result
}
