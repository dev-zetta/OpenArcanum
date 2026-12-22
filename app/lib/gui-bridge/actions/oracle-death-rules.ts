// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Pure Oracle-validated Arcanum 1.0.7.4 Death & Co-op Resurrection rules.
 * - Single-player (or full co-op party wipe when 0 other human players are alive):
 *   Triggers `solo-game-over`.
 * - Multiplayer Co-op (1+ other living human players on server):
 *   Triggers `coop-awaiting-resurrection` so living teammates can cast Resurrect,
 *   use a Resurrect Scroll, or apply a Reanimator.
 */

export type PlayerDeathMode = 'alive' | 'coop-awaiting-resurrection' | 'solo-game-over'

export interface DeathPeerSummary {
  readonly actorId: string
  readonly displayName: string
  readonly alive: boolean
  readonly hp: number
}

export interface PlayerDeathEvaluation {
  readonly mode: PlayerDeathMode
  readonly isDead: boolean
  readonly livingOtherPlayers: readonly DeathPeerSummary[]
  readonly totalHumanPlayers: number
}

export function evaluatePlayerDeathMode(options: {
  readonly selfActorId: string
  readonly heroAlive: boolean
  readonly heroHp: number
  readonly partyActors?: readonly {
    readonly actorId: string
    readonly displayName?: string
    readonly alive?: boolean
    readonly hp?: number
    readonly hitPoints?: number
    readonly isHuman?: boolean
  }[]
}): PlayerDeathEvaluation {
  const isDead = !options.heroAlive || options.heroHp <= 0
  const others: DeathPeerSummary[] = []
  let totalHumanPlayers = 1
  for (const peer of options.partyActors ?? []) {
    if (!peer || peer.actorId === options.selfActorId) continue
    if (peer.isHuman === false) continue
    totalHumanPlayers++
    const peerHp =
      typeof peer.hp === 'number' ? peer.hp : typeof peer.hitPoints === 'number' ? peer.hitPoints : 1
    const peerAlive = peer.alive !== false && peerHp > 0
    if (peerAlive) {
      others.push({
        actorId: peer.actorId,
        displayName: peer.displayName?.trim() || peer.actorId,
        alive: true,
        hp: peerHp,
      })
    }
  }
  if (!isDead) {
    return { mode: 'alive', isDead: false, livingOtherPlayers: others, totalHumanPlayers }
  }
  if (others.length > 0) {
    return {
      mode: 'coop-awaiting-resurrection',
      isDead: true,
      livingOtherPlayers: others,
      totalHumanPlayers,
    }
  }
  return {
    mode: 'solo-game-over',
    isDead: true,
    livingOtherPlayers: [],
    totalHumanPlayers,
  }
}
