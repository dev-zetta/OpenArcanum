// SPDX-License-Identifier: GPL-3.0-or-later
import { getActiveModdableRules } from '../../shared/editor/QuestEncounterCatalog'

export type RestActionKind =
  | '1-hour'
  | '2-hours'
  | '4-hours'
  | '8-hours'
  | 'until-healed'
  | 'until-morning'
  | 'until-evening'
  | 'inn-bed'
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

  computeRestHours(kind: RestActionKind, missingHpRatio = 0, hoursOverride?: number): number {
    const { hour } = this.now()
    if (kind === '1-hour') return 1
    if (kind === '2-hours') return 2
    if (kind === '4-hours') return 4
    if (kind === '8-hours' || kind === 'inn-bed') return 8
    if (kind === 'until-morning') return hour < 7 ? 7 - hour : 24 - hour + 7
    if (kind === 'until-evening') return hour < 19 ? 19 - hour : 24 - hour + 19
    if (typeof hoursOverride === 'number' && Number.isFinite(hoursOverride) && hoursOverride >= 1) {
      return Math.max(1, Math.min(48, Math.round(hoursOverride)))
    }
    return Math.max(1, Math.min(24, Math.ceil(missingHpRatio * 8)))
  }

  requestRest(options: {
    readonly actorId: string
    readonly kind: RestActionKind
    readonly hostilesNearby: boolean
    readonly affectedPlayerActorIds: readonly string[]
    readonly missingHpRatio?: number
    readonly hoursOverride?: number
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
    const hours = this.computeRestHours(options.kind, options.missingHpRatio ?? 0, options.hoursOverride)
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

export function getActiveOverlandLocations(): readonly OverlandLocation[] {
  return getActiveModdableRules().overlandLocationsList
}

/**
 * Live proxy view over `data/rules/overland_locations.json` + active mod
 * `db-overrides/overland-locations/*.json` overrides (zero hardcoded coordinates).
 */
export const ARCANUM_OVERLAND_LOCATIONS: readonly OverlandLocation[] = new Proxy([] as readonly OverlandLocation[], {
  get(_target, prop) {
    const live = getActiveModdableRules().overlandLocationsList
    const val = Reflect.get(live, prop, live)
    return typeof val === 'function' ? val.bind(live) : val
  },
  has(_target, prop) {
    return Reflect.has(getActiveModdableRules().overlandLocationsList, prop)
  },
  ownKeys() {
    return Reflect.ownKeys(getActiveModdableRules().overlandLocationsList)
  },
  getOwnPropertyDescriptor(_target, prop) {
    const live = getActiveModdableRules().overlandLocationsList
    if (prop === 'length') {
      return { value: live.length, writable: true, enumerable: false, configurable: false }
    }
    const desc = Reflect.getOwnPropertyDescriptor(live, prop)
    return desc ? { ...desc, configurable: true, writable: true } : undefined
  },
})

export class OverlandWorldMapService {
  readonly #discovered = new Map<string, Set<string>>()

  private ensure(actorId: string): Set<string> {
    let set = this.#discovered.get(actorId)
    if (!set) {
      set = new Set(
        getActiveOverlandLocations()
          .filter(l => l.discoveredByDefault)
          .map(l => l.id),
      )
      this.#discovered.set(actorId, set)
    }
    return set
  }

  discoverLocation(actorId: string, locationId: string): boolean {
    if (!getActiveOverlandLocations().some(l => l.id === locationId)) {
      throw Object.assign(new Error(`Unknown overland location "${locationId}"`), { code: 'UNKNOWN_LOCATION' })
    }
    const set = this.ensure(actorId)
    if (set.has(locationId)) return false
    set.add(locationId)
    return true
  }

  visibleLocationsForActor(actorId: string): readonly OverlandLocation[] {
    const set = this.ensure(actorId)
    return Object.freeze(getActiveOverlandLocations().filter(l => set.has(l.id)))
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
    const rules = getActiveModdableRules()
    const locs = rules.overlandLocationsList
    const from = locs.find(l => l.id === options.fromLocationId)
    const to = locs.find(l => l.id === options.toLocationId)
    if (!from || !to) throw Object.assign(new Error('Unknown overland location'), { code: 'UNKNOWN_LOCATION' })
    if (!this.ensure(options.actorId).has(to.id)) {
      throw Object.assign(new Error(`Location "${to.name}" has not been discovered yet`), {
        code: 'LOCATION_UNDISCOVERED',
      })
    }
    const dist = Math.hypot(to.x - from.x, to.y - from.y)
    const speedFactor = rules.terrainSpeedFactors[to.terrain] ?? 1.25
    const travelHours = Math.max(1, Math.round((dist / 40) * speedFactor))
    const encounterChance = Math.min(60, Math.floor(travelHours * 3))
    return Object.freeze({
      destination: to,
      travelHours,
      randomEncounterTriggered: options.encounterRoll0to99 < encounterChance,
    })
  }
}
