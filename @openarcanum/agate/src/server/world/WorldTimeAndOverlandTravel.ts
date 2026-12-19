// SPDX-License-Identifier: GPL-3.0-or-later

export type RestActionKind = '1-hour' | 'until-healed' | 'until-morning' | 'until-evening' | 'inn-bed'
export type WorldTimePolicy = 'singleplayer' | 'coop-ready-check' | 'persistent-continuous'

export interface WorldCalendarState {
  readonly day: number // 1-based campaign day
  readonly hour: number // 0..23
  readonly minute: number // 0..59
}

export function ambientLightLevelAtHour(hour: number, indoors: boolean): number {
  if (indoors) return 65
  const h = ((hour % 24) + 24) % 24
  if (h >= 7 && h <= 17) return 100
  if (h === 6 || h === 18) return 75
  if (h === 5 || h === 19) return 45
  return 20
}

export function isShopOpenAtHour(hour: number, openHour = 8, closeHour = 20): boolean {
  const h = ((hour % 24) + 24) % 24
  return h >= openHour && h < closeHour
}

export interface RestProposal {
  readonly proposalId: string
  readonly kind: RestActionKind
  readonly hoursToAdvance: number
  readonly requiredActorIds: readonly string[]
  readonly readyActorIds: Set<string>
}

/**
 * Authoritative World Clock, Resting & Co-op Ready-Check Coordinator (F37).
 */
export class WorldClockAndRestService {
  readonly policy: WorldTimePolicy
  #totalMinutes: number
  #pendingProposal: RestProposal | null = null
  #nextProposalId = 1

  constructor(policy: WorldTimePolicy, initialDay = 1, initialHour = 15, initialMinute = 0) {
    this.policy = policy
    this.#totalMinutes = Math.max(0, (initialDay - 1) * 1440 + initialHour * 60 + initialMinute)
  }

  now(): WorldCalendarState {
    const day = Math.floor(this.#totalMinutes / 1440) + 1
    const rem = this.#totalMinutes % 1440
    return Object.freeze({ day, hour: Math.floor(rem / 60), minute: rem % 60 })
  }

  advanceMinutes(minutes: number): WorldCalendarState {
    this.#totalMinutes += Math.max(0, Math.trunc(minutes))
    return this.now()
  }

  computeRestHours(kind: RestActionKind, missingHpRatio = 0): number {
    const { hour } = this.now()
    if (kind === '1-hour') return 1
    if (kind === 'inn-bed') return 8
    if (kind === 'until-morning') return hour < 7 ? 7 - hour : 24 - hour + 7
    if (kind === 'until-evening') return hour < 19 ? 19 - hour : 24 - hour + 19
    return Math.max(1, Math.min(24, Math.ceil(missingHpRatio * 8)))
  }

  requestRest(options: {
    readonly actorId: string
    readonly kind: RestActionKind
    readonly hostilesNearby: boolean
    readonly affectedPlayerActorIds: readonly string[]
    readonly missingHpRatio?: number
  }): {
    readonly executed: boolean
    readonly proposalId: string | null
    readonly hoursAdvanced: number
    readonly calendar: WorldCalendarState
  } {
    if (this.policy === 'persistent-continuous') {
      throw Object.assign(new Error('Time skipping is disabled on persistent worlds'), { code: 'TIME_SKIP_DISABLED' })
    }
    if (options.hostilesNearby) {
      throw Object.assign(new Error('Cannot rest or wait while enemies are nearby'), { code: 'IN_DANGER' })
    }
    const hours = this.computeRestHours(options.kind, options.missingHpRatio ?? 0)
    if (this.policy === 'singleplayer' || options.affectedPlayerActorIds.length <= 1) {
      const calendar = this.advanceMinutes(hours * 60)
      return Object.freeze({ executed: true, proposalId: null, hoursAdvanced: hours, calendar })
    }
    const proposal: RestProposal = {
      proposalId: `rest-${this.#nextProposalId++}`,
      kind: options.kind,
      hoursToAdvance: hours,
      requiredActorIds: Object.freeze([...options.affectedPlayerActorIds]),
      readyActorIds: new Set([options.actorId]),
    }
    this.#pendingProposal = proposal
    return Object.freeze({ executed: false, proposalId: proposal.proposalId, hoursAdvanced: 0, calendar: this.now() })
  }

  confirmCoopRest(
    proposalId: string,
    actorId: string,
  ): { readonly executed: boolean; readonly hoursAdvanced: number; readonly calendar: WorldCalendarState } {
    const proposal = this.#pendingProposal
    if (!proposal || proposal.proposalId !== proposalId) {
      throw Object.assign(new Error('No matching co-op rest proposal is active'), { code: 'UNKNOWN_PROPOSAL' })
    }
    if (!proposal.requiredActorIds.includes(actorId)) {
      throw Object.assign(new Error('Actor is not part of this rest proposal'), { code: 'FORBIDDEN' })
    }
    proposal.readyActorIds.add(actorId)
    const allReady = proposal.requiredActorIds.every(id => proposal.readyActorIds.has(id))
    if (!allReady) {
      return Object.freeze({ executed: false, hoursAdvanced: 0, calendar: this.now() })
    }
    this.#pendingProposal = null
    const calendar = this.advanceMinutes(proposal.hoursToAdvance * 60)
    return Object.freeze({ executed: true, hoursAdvanced: proposal.hoursToAdvance, calendar })
  }
}

export interface OverlandLocation {
  readonly id: string
  readonly name: string
  readonly x: number
  readonly y: number
  readonly mapId: string
  readonly terrain: 'road' | 'plains' | 'forest' | 'mountains'
  readonly discoveredByDefault: boolean
}

export const ARCANUM_OVERLAND_LOCATIONS: readonly OverlandLocation[] = Object.freeze([
  {
    id: 'loc:crash-site',
    name: 'Crash Site',
    x: 1290,
    y: 1452,
    mapId: 'Arcanum1-024-fixed',
    terrain: 'plains',
    discoveredByDefault: true,
  },
  {
    id: 'loc:shrouded-hills',
    name: 'Shrouded Hills',
    x: 1315,
    y: 1409,
    mapId: 'Arcanum1-024-fixed',
    terrain: 'road',
    discoveredByDefault: true,
  },
  {
    id: 'loc:dernholm',
    name: 'Dernholm',
    x: 1236,
    y: 1652,
    mapId: 'Arcanum1-024-fixed',
    terrain: 'road',
    discoveredByDefault: false,
  },
  {
    id: 'loc:black-root',
    name: 'Black Root',
    x: 1097,
    y: 1441,
    mapId: 'Arcanum1-024-fixed',
    terrain: 'road',
    discoveredByDefault: false,
  },
  {
    id: 'loc:tarant',
    name: 'Tarant',
    x: 1025,
    y: 971,
    mapId: 'Arcanum1-024-fixed',
    terrain: 'road',
    discoveredByDefault: false,
  },
  {
    id: 'loc:ashbury',
    name: 'Ashbury',
    x: 505,
    y: 978,
    mapId: 'Arcanum1-024-fixed',
    terrain: 'plains',
    discoveredByDefault: false,
  },
  {
    id: 'loc:caladon',
    name: 'Caladon',
    x: 1605,
    y: 1829,
    mapId: 'Arcanum1-024-fixed',
    terrain: 'road',
    discoveredByDefault: false,
  },
  {
    id: 'loc:wheel-clan',
    name: 'Wheel Clan',
    x: 954,
    y: 666,
    mapId: 'Arcanum1-024-fixed',
    terrain: 'mountains',
    discoveredByDefault: false,
  },
  {
    id: 'loc:quintarra',
    name: 'Quintarra',
    x: 1549,
    y: 656,
    mapId: 'Arcanum1-024-fixed',
    terrain: 'forest',
    discoveredByDefault: false,
  },
  {
    id: 'loc:isle-of-despair',
    name: 'Isle of Despair',
    x: 256,
    y: 1412,
    mapId: 'Arcanum1-024-fixed',
    terrain: 'plains',
    discoveredByDefault: false,
  },
  {
    id: 'loc:tsen-ang',
    name: "T'sen-Ang",
    x: 1506,
    y: 296,
    mapId: 'Arcanum1-024-fixed',
    terrain: 'forest',
    discoveredByDefault: false,
  },
  {
    id: 'loc:vendigroth',
    name: 'Vendigroth Wastes',
    x: 308,
    y: 589,
    mapId: 'Arcanum1-024-fixed',
    terrain: 'mountains',
    discoveredByDefault: false,
  },
  {
    id: 'loc:the-void',
    name: 'The Void',
    x: 100,
    y: 100,
    mapId: 'Void',
    terrain: 'mountains',
    discoveredByDefault: false,
  },
])

const TERRAIN_SPEED_FACTOR: Readonly<Record<OverlandLocation['terrain'], number>> = Object.freeze({
  road: 1,
  plains: 1.25,
  forest: 1.6,
  mountains: 2.2,
})

export class OverlandWorldMapService {
  readonly #discovered = new Map<string, Set<string>>()

  private ensure(actorId: string): Set<string> {
    let set = this.#discovered.get(actorId)
    if (!set) {
      set = new Set(ARCANUM_OVERLAND_LOCATIONS.filter(l => l.discoveredByDefault).map(l => l.id))
      this.#discovered.set(actorId, set)
    }
    return set
  }

  discoverLocation(actorId: string, locationId: string): boolean {
    if (!ARCANUM_OVERLAND_LOCATIONS.some(l => l.id === locationId)) {
      throw Object.assign(new Error(`Unknown overland location "${locationId}"`), { code: 'UNKNOWN_LOCATION' })
    }
    const set = this.ensure(actorId)
    if (set.has(locationId)) return false
    set.add(locationId)
    return true
  }

  visibleLocationsForActor(actorId: string): readonly OverlandLocation[] {
    const set = this.ensure(actorId)
    return Object.freeze(ARCANUM_OVERLAND_LOCATIONS.filter(l => set.has(l.id)))
  }

  planOverlandJourney(options: {
    readonly actorId: string
    readonly fromLocationId: string
    readonly toLocationId: string
    readonly encounterRoll0to99: number
  }): {
    readonly destination: OverlandLocation
    readonly travelHours: number
    readonly randomEncounterTriggered: boolean
  } {
    const from = ARCANUM_OVERLAND_LOCATIONS.find(l => l.id === options.fromLocationId)
    const to = ARCANUM_OVERLAND_LOCATIONS.find(l => l.id === options.toLocationId)
    if (!from || !to) throw Object.assign(new Error('Unknown overland location'), { code: 'UNKNOWN_LOCATION' })
    if (!this.ensure(options.actorId).has(to.id)) {
      throw Object.assign(new Error(`Location "${to.name}" has not been discovered yet`), {
        code: 'LOCATION_UNDISCOVERED',
      })
    }
    const dist = Math.hypot(to.x - from.x, to.y - from.y)
    const travelHours = Math.max(1, Math.round((dist / 40) * TERRAIN_SPEED_FACTOR[to.terrain]))
    const encounterChance = Math.min(60, Math.floor(travelHours * 3))
    return Object.freeze({
      destination: to,
      travelHours,
      randomEncounterTriggered: options.encounterRoll0to99 < encounterChance,
    })
  }
}
