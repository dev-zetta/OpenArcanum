// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Wave M5: Co-op & Persistent-World MMO Systems (`AuthorityServer` + `ServerRulesetPolicy`).
 *
 * Implements:
 *  1. Spatial "Combat Bubbles" on Shared Maps (DOS2 / BG3 localized AP turn bubbles with overlap merge)
 *  2. Co-op Party Dialogue Specialist "Face" Assist & Eavesdropping
 *  3. Tactical Ground Pings (bounded 8-slot TTL ring buffer, 0 B idle wire cost)
 *  4. Player Workshops & Clockwork Vending Automata (Ultima Online / Albion asynchronous player shops)
 *  5. Dynamic *Tarantian* Server Newspaper, Regional Magick/Industrial Polarity & Dungeon Reset Cooldowns
 *  6. Live Dungeon Master (DM) Orchestrator (Neverwinter Nights Storyteller shroud & NPC possession speech)
 */
import type { ServerRulesetPolicy } from '../character/MultiplayerPvpRules'

export const DEFAULT_COMBAT_BUBBLE_RADIUS_TILES = 18
export const PARTY_SPECIALIST_EARSHOT_TILES = 14
export const MAX_TACTICAL_PINGS = 8
export const TACTICAL_PING_TTL_MS = 6000

export interface CombatBubbleSnapshot {
  readonly bubbleId: string
  readonly mapId: string
  readonly centerTile: readonly [number, number]
  readonly radiusTiles: number
  readonly participantIds: readonly string[]
  readonly activeTurnActorId: string | null
  readonly round: number
}

export class SpatialCombatBubbleLedger {
  #nextSeq = 1
  readonly #bubbles = new Map<string, CombatBubbleSnapshot>()

  openOrMergeBubble(input: {
    readonly mapId: string
    readonly centerTile: readonly [number, number]
    readonly participantIds: readonly string[]
    readonly radiusTiles?: number
  }): CombatBubbleSnapshot {
    const rawRadius =
      typeof input.radiusTiles === 'number' && Number.isFinite(input.radiusTiles)
        ? input.radiusTiles
        : DEFAULT_COMBAT_BUBBLE_RADIUS_TILES
    const radius = Math.max(6, Math.min(40, Math.trunc(rawRadius)))
    const cleanMap = input.mapId.trim() || 'Shrouded Hills'
    const participants = new Set<string>(input.participantIds.map(id => id.trim()).filter(Boolean))
    let sumX = Number.isFinite(input.centerTile[0]) ? input.centerTile[0] : 0
    let sumY = Number.isFinite(input.centerTile[1]) ? input.centerTile[1] : 0
    let mergeCount = 1
    let maxRound = 1
    let maxRadius = radius
    let retainedId: string | null = null

    for (const [id, existing] of this.#bubbles.entries()) {
      if (existing.mapId !== cleanMap) continue
      const dist = Math.hypot(existing.centerTile[0] - sumX, existing.centerTile[1] - sumY)
      const sharesActor = existing.participantIds.some(pid => participants.has(pid))
      if (dist <= existing.radiusTiles + radius || sharesActor) {
        if (!retainedId) retainedId = id
        else this.#bubbles.delete(id)
        for (const pid of existing.participantIds) participants.add(pid)
        sumX += existing.centerTile[0]
        sumY += existing.centerTile[1]
        mergeCount += 1
        maxRound = Math.max(maxRound, existing.round)
        maxRadius = Math.max(maxRadius, existing.radiusTiles)
      }
    }

    const bubbleId = retainedId ?? `bubble-${this.#nextSeq++}`
    const ordered = [...participants]
    const merged: CombatBubbleSnapshot = Object.freeze({
      bubbleId,
      mapId: cleanMap,
      centerTile: Object.freeze([Math.round(sumX / mergeCount), Math.round(sumY / mergeCount)] as const),
      radiusTiles: maxRadius,
      participantIds: Object.freeze(ordered),
      activeTurnActorId: ordered[0] ?? null,
      round: maxRound,
    })
    this.#bubbles.set(bubbleId, merged)
    return merged
  }

  getBubble(bubbleId: string): CombatBubbleSnapshot | null {
    return this.#bubbles.get(bubbleId) ?? null
  }

  checkActorStepJoin(
    actorId: string,
    mapId: string,
    tile: readonly [number, number],
  ): CombatBubbleSnapshot | null {
    for (const [id, b] of this.#bubbles.entries()) {
      if (b.mapId !== mapId) continue
      const dist = Math.hypot(tile[0] - b.centerTile[0], tile[1] - b.centerTile[1])
      if (dist <= b.radiusTiles) {
        if (b.participantIds.includes(actorId)) return b
        const updated: CombatBubbleSnapshot = Object.freeze({
          ...b,
          participantIds: Object.freeze([...b.participantIds, actorId]),
        })
        this.#bubbles.set(id, updated)
        return updated
      }
    }
    return null
  }

  advanceBubbleTurn(bubbleId: string): CombatBubbleSnapshot | null {
    const cur = this.#bubbles.get(bubbleId)
    if (!cur || cur.participantIds.length === 0) return null
    const idx = cur.activeTurnActorId ? cur.participantIds.indexOf(cur.activeTurnActorId) : 0
    const nextIdx = (idx + 1) % cur.participantIds.length
    const nextRound = nextIdx === 0 ? cur.round + 1 : cur.round
    const next: CombatBubbleSnapshot = Object.freeze({
      ...cur,
      activeTurnActorId: cur.participantIds[nextIdx] ?? null,
      round: nextRound,
    })
    this.#bubbles.set(bubbleId, next)
    return next
  }

  resolveBubble(bubbleId: string): boolean {
    return this.#bubbles.delete(bubbleId)
  }

  listForMap(mapId?: string): readonly CombatBubbleSnapshot[] {
    const out: CombatBubbleSnapshot[] = []
    for (const b of this.#bubbles.values()) {
      if (!mapId || b.mapId === mapId) out.push(b)
    }
    return Object.freeze(out)
  }

  clear(): void {
    this.#bubbles.clear()
  }
}

export interface PartySpecialistCandidate {
  readonly actorId: string
  readonly displayName: string
  readonly distanceTiles: number
  readonly aptitude: number
  readonly charisma: number
  readonly intelligence: number
  readonly skills: Readonly<Record<string, number>>
}

export function evaluatePartySpecialistAssist(input: {
  readonly checkDomain: 'persuasion' | 'haggle' | 'repair' | 'tech' | 'magick' | 'scholar'
  readonly requiredValue: number
  readonly speakerCandidate: PartySpecialistCandidate
  readonly nearbyPartyCandidates: readonly PartySpecialistCandidate[]
  readonly ruleset?: Pick<ServerRulesetPolicy, 'coopDialogueSpecialistAssist'> | null
}): {
  readonly passed: boolean
  readonly assistedBy: string | null
  readonly effectiveValue: number
  readonly badgeText: string
} {
  const scoreFor = (c: PartySpecialistCandidate): number => {
    switch (input.checkDomain) {
      case 'persuasion':
        return (c.skills.persuasion ?? 0) * 4 + Math.max(0, c.charisma - 10)
      case 'haggle':
        return (c.skills.haggle ?? 0) * 4 + Math.max(0, c.charisma - 10)
      case 'repair':
        return (c.skills.repair ?? 0) * 4 + Math.max(0, Math.round(-c.aptitude / 20))
      case 'tech':
        return Math.max(0, -c.aptitude)
      case 'magick':
        return Math.max(0, c.aptitude)
      case 'scholar':
        return c.intelligence
    }
  }

  let best = input.speakerCandidate
  let bestScore = scoreFor(input.speakerCandidate)

  if (!input.ruleset || input.ruleset.coopDialogueSpecialistAssist) {
    for (const peer of input.nearbyPartyCandidates) {
      if (peer.distanceTiles > PARTY_SPECIALIST_EARSHOT_TILES) continue
      const s = scoreFor(peer)
      if (s > bestScore) {
        best = peer
        bestScore = s
      }
    }
  }

  const assistedBy = best.actorId !== input.speakerCandidate.actorId ? best.displayName : null
  const passed = bestScore >= input.requiredValue
  const badgeText = assistedBy
    ? `${assistedBy} assists (${input.checkDomain.toUpperCase()} ${bestScore}/${input.requiredValue})`
    : `${input.checkDomain.toUpperCase()} ${bestScore}/${input.requiredValue}`

  return { passed, assistedBy, effectiveValue: bestScore, badgeText }
}

export type TacticalPingKind = 'attack' | 'move' | 'trap' | 'loot' | 'wait'

export interface TacticalGroundPing {
  readonly id: string
  readonly senderActorId: string
  readonly senderName: string
  readonly mapId: string
  readonly tile: readonly [number, number]
  readonly kind: TacticalPingKind
  readonly label: string
  readonly expiresAtMs: number
}

export function pruneAndAppendTacticalPing(
  existing: readonly TacticalGroundPing[],
  nowMs: number,
  nextPing?: Omit<TacticalGroundPing, 'expiresAtMs'>,
): TacticalGroundPing[] {
  const fresh = existing.filter(p => p.expiresAtMs > nowMs)
  if (nextPing) {
    fresh.push(
      Object.freeze({
        ...nextPing,
        tile: Object.freeze([Math.round(nextPing.tile[0]), Math.round(nextPing.tile[1])] as const),
        expiresAtMs: nowMs + TACTICAL_PING_TTL_MS,
      }),
    )
  }
  return fresh.slice(-MAX_TACTICAL_PINGS)
}

export interface ClockworkVendorListing {
  readonly listingId: string
  readonly itemName: string
  readonly quantity: number
  readonly unitPriceGold: number
  readonly category: string
}

export interface ClockworkVendorRecord {
  readonly vendorId: string
  readonly ownerActorId: string
  readonly ownerName: string
  readonly stallTitle: string
  readonly mapId: string
  readonly tile: readonly [number, number]
  readonly earningsGold: number
  readonly listings: readonly ClockworkVendorListing[]
}

export interface RegionalPolarityRecord {
  readonly regionId: string
  readonly regionName: string
  /** -100 = Full Industrial Steam Dominance, +100 = Pure Ancient Arcane Leyline */
  readonly polarity: number
  readonly dominantFaction: 'industrial-council' | 'arcane-circle' | 'balanced'
  readonly activeWorldEvent: string
}

export interface DungeonInstanceResetRecord {
  readonly dungeonId: string
  readonly dungeonName: string
  readonly resetCount: number
  readonly nextAvailableAtMs: number
  readonly instancedForParty: boolean
}

export interface DmBroadcastSnapshot {
  readonly id: string
  readonly npcName: string
  readonly text: string
  readonly mapId: string
  readonly timestampMs: number
}

export function computeRegionalPolarityShift(
  prev: RegionalPolarityRecord | undefined,
  regionId: string,
  regionName: string,
  delta: number,
): RegionalPolarityRecord {
  const safeDelta = Number.isFinite(delta) ? Math.trunc(delta) : 0
  const raw = Math.max(-100, Math.min(100, Math.trunc((prev?.polarity ?? 0) + safeDelta)))
  const dominantFaction: RegionalPolarityRecord['dominantFaction'] =
    raw <= -25 ? 'industrial-council' : raw >= 25 ? 'arcane-circle' : 'balanced'
  const activeWorldEvent =
    dominantFaction === 'industrial-council'
      ? `Steam Rail Surge in ${regionName}: Gunsmith & Inventors Guild stocks expanded (-15% tech prices).`
      : dominantFaction === 'arcane-circle'
        ? `Leyline Convergence in ${regionName}: Magickal aptitude resonance heightened (+15% scroll & mana potency).`
        : `Fragile Truce in ${regionName}: Steam engineers and arcane envoys trade cautiously.`
  return Object.freeze({
    regionId,
    regionName,
    polarity: raw,
    dominantFaction,
    activeWorldEvent,
  })
}

export function buildPersistentWorldTarantianPages(input: {
  readonly day: number
  readonly headlines: ReadonlyArray<{ readonly title: string; readonly body: string; readonly publishedDay: number }>
  readonly polarities: readonly RegionalPolarityRecord[]
  readonly vendors: readonly ClockworkVendorRecord[]
  readonly bounties: ReadonlyArray<{ readonly town: string; readonly bountyGold: number }>
}): readonly string[] {
  const lead = input.headlines[input.headlines.length - 1]
  const page1Lines = [
    `THE TARANTIAN — PERSISTENT WORLD EDITION (DAY ${input.day})`,
    '',
    lead ? lead.title.toUpperCase() : 'INDUSTRIAL COUNCIL & MAGES DEBATE TARANT RAIL EXPANSION',
    lead
      ? lead.body
      : 'Citizens across the Unified Kingdom report brisk trade between independent workshops and traveling expeditions.',
  ]
  if (input.polarities.length > 0) {
    page1Lines.push('', 'REGIONAL AURA & COMMERCE DISPATCH')
    for (const p of input.polarities.slice(0, 3)) {
      const sign = p.polarity > 0 ? `+${p.polarity} Arcane` : p.polarity < 0 ? `${p.polarity} Industrial` : '0 Balanced'
      page1Lines.push(`• ${p.regionName} [${sign}]: ${p.activeWorldEvent}`)
    }
  }

  const page2Lines = ['COMMERCIAL DIRECTORY & CONSTABULARY NOTICES', '']
  if (input.vendors.length > 0) {
    page2Lines.push('LICENSED CLOCKWORK VENDING AUTOMATA:')
    for (const v of input.vendors.slice(0, 4)) {
      page2Lines.push(
        `• ${v.stallTitle} (Prop. ${v.ownerName}, ${v.mapId}) — ${v.listings.length} crafted wares in stock.`,
      )
    }
  } else {
    page2Lines.push('No private Clockwork Vending Automata currently registered with the Tarant Chamber of Commerce.')
  }

  const activeBounties = input.bounties.filter(b => b.bountyGold > 0)
  if (activeBounties.length > 0) {
    page2Lines.push('', 'WANTED BY LOCAL CONSTABULARIES:')
    for (const b of activeBounties.slice(0, 4)) {
      page2Lines.push(`• ${b.town} Garrison: ${b.bountyGold} gold reward posted for fugitive apprehension.`)
    }
  }

  return Object.freeze([page1Lines.join('\n'), page2Lines.join('\n')])
}
