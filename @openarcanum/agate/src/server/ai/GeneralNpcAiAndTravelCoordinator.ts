// SPDX-License-Identifier: GPL-3.0-or-later
import { decideNpcCombatAction, distributeCombatXp, type PartyMemberPose } from '../combat/PartyCombatAndAiCoordinator'
import { isShopOpenAtHour } from '../world/WorldTimeAndOverlandTravel'

export interface GeneralNpcRecord {
  readonly npcId: string
  readonly name: string
  readonly mapId: string
  location: [number, number]
  readonly dayStandpoint: readonly [number, number]
  readonly nightStandpoint: readonly [number, number]
  readonly isShopkeeper: boolean
  readonly openHour: number
  readonly closeHour: number
  readonly sightRangeTiles: number
  readonly hasRangedWeapon: boolean
  readonly fleeHpRatio: number
  readonly xpReward: number
  hostile: boolean
  hp: number
  readonly maxHp: number
  alive: boolean
  readonly loot: { readonly itemId: string; readonly name: string }[]
}

export interface FastTravelRoute {
  readonly routeId: string
  readonly kind: 'train' | 'ship'
  readonly fromLocationId: string
  readonly toLocationId: string
  readonly fareGold: number
  readonly travelHours: number
}

export const ARCANUM_FAST_TRAVEL_ROUTES: readonly FastTravelRoute[] = Object.freeze([
  {
    routeId: 'train:tarant-ashbury',
    kind: 'train',
    fromLocationId: 'loc:tarant',
    toLocationId: 'loc:ashbury',
    fareGold: 50,
    travelHours: 4,
  },
  {
    routeId: 'train:ashbury-tarant',
    kind: 'train',
    fromLocationId: 'loc:ashbury',
    toLocationId: 'loc:tarant',
    fareGold: 50,
    travelHours: 4,
  },
  {
    routeId: 'train:tarant-black-root',
    kind: 'train',
    fromLocationId: 'loc:tarant',
    toLocationId: 'loc:black-root',
    fareGold: 50,
    travelHours: 4,
  },
  {
    routeId: 'train:black-root-tarant',
    kind: 'train',
    fromLocationId: 'loc:black-root',
    toLocationId: 'loc:tarant',
    fareGold: 50,
    travelHours: 4,
  },
  {
    routeId: 'ship:tarant-ashbury',
    kind: 'ship',
    fromLocationId: 'loc:tarant',
    toLocationId: 'loc:ashbury',
    fareGold: 100,
    travelHours: 9,
  },
  {
    routeId: 'ship:ashbury-tarant',
    kind: 'ship',
    fromLocationId: 'loc:ashbury',
    toLocationId: 'loc:tarant',
    fareGold: 100,
    travelHours: 9,
  },
  {
    routeId: 'ship:tarant-black-root',
    kind: 'ship',
    fromLocationId: 'loc:tarant',
    toLocationId: 'loc:black-root',
    fareGold: 100,
    travelHours: 10,
  },
  {
    routeId: 'ship:black-root-tarant',
    kind: 'ship',
    fromLocationId: 'loc:black-root',
    toLocationId: 'loc:tarant',
    fareGold: 100,
    travelHours: 10,
  },
  {
    routeId: 'ship:tarant-caladon',
    kind: 'ship',
    fromLocationId: 'loc:tarant',
    toLocationId: 'loc:caladon',
    fareGold: 100,
    travelHours: 16,
  },
  {
    routeId: 'ship:caladon-tarant',
    kind: 'ship',
    fromLocationId: 'loc:caladon',
    toLocationId: 'loc:tarant',
    fareGold: 100,
    travelHours: 16,
  },
  {
    routeId: 'ship:black-root-caladon',
    kind: 'ship',
    fromLocationId: 'loc:black-root',
    toLocationId: 'loc:caladon',
    fareGold: 100,
    travelHours: 12,
  },
  {
    routeId: 'ship:caladon-black-root',
    kind: 'ship',
    fromLocationId: 'loc:caladon',
    toLocationId: 'loc:black-root',
    fareGold: 100,
    travelHours: 12,
  },
  {
    routeId: 'ship:ashbury-caladon',
    kind: 'ship',
    fromLocationId: 'loc:ashbury',
    toLocationId: 'loc:caladon',
    fareGold: 100,
    travelHours: 10,
  },
  {
    routeId: 'ship:caladon-ashbury',
    kind: 'ship',
    fromLocationId: 'loc:caladon',
    toLocationId: 'loc:ashbury',
    fareGold: 100,
    travelHours: 10,
  },
  {
    routeId: 'ship:black-root-isle-of-despair',
    kind: 'ship',
    fromLocationId: 'loc:black-root',
    toLocationId: 'loc:isle-of-despair',
    fareGold: 150,
    travelHours: 18,
  },
])

export interface RandomEncounterTemplate {
  readonly id: string
  readonly name: string
  readonly terrain: 'road' | 'plains' | 'forest' | 'mountains'
  readonly enemies: readonly { readonly name: string; readonly maxHp: number; readonly xpReward: number }[]
}

export const OVERLAND_RANDOM_ENCOUNTERS: readonly RandomEncounterTemplate[] = Object.freeze([
  {
    id: 'enc:wolves',
    name: 'Pack of Wolves',
    terrain: 'plains',
    enemies: [
      { name: 'Timber Wolf', maxHp: 22, xpReward: 35 },
      { name: 'Alpha Wolf', maxHp: 30, xpReward: 50 },
    ],
  },
  {
    id: 'enc:bandits',
    name: 'Roadside Bandits',
    terrain: 'road',
    enemies: [{ name: 'Highwayman', maxHp: 35, xpReward: 65 }],
  },
  {
    id: 'enc:molochean',
    name: 'Molochean Hand Assassins',
    terrain: 'forest',
    enemies: [{ name: 'Molochean Agent', maxHp: 55, xpReward: 140 }],
  },
  {
    id: 'enc:automaton',
    name: 'Rogue Vendigroth Automaton',
    terrain: 'mountains',
    enemies: [{ name: 'Vendigroth Scout', maxHp: 90, xpReward: 260 }],
  },
])

export interface NpcAgendaTickAction {
  readonly npcId: string
  readonly kind: 'standpoint' | 'attack-melee' | 'attack-ranged' | 'move-closer' | 'flee' | 'idle'
  readonly targetActorId: string | null
  readonly shopOpen?: boolean
}

/**
 * Generalized arbitrary-NPC combat, recurring Heartbeat/event10 AI agendas,
 * atomic co-op corpse looting, train/ship fast travel, and Overland random
 * encounters across any loaded map (Phase C5).
 */
export default class GeneralNpcAiAndTravelCoordinator {
  readonly #npcs = new Map<string, GeneralNpcRecord>()

  registerNpc(npc: Omit<GeneralNpcRecord, 'hp' | 'alive'> & { readonly hp?: number; readonly alive?: boolean }): void {
    this.#npcs.set(npc.npcId, {
      ...npc,
      location: [npc.location[0], npc.location[1]],
      hp: npc.hp ?? npc.maxHp,
      alive: npc.alive ?? true,
      loot: [...npc.loot],
    })
  }

  getNpc(npcId: string): GeneralNpcRecord | undefined {
    return this.#npcs.get(npcId)
  }

  listMapNpcs(mapId: string): readonly GeneralNpcRecord[] {
    return [...this.#npcs.values()].filter(n => n.mapId === mapId)
  }

  listAllNpcs(): readonly GeneralNpcRecord[] {
    return [...this.#npcs.values()]
  }

  clearNpcs(): void {
    this.#npcs.clear()
  }

  /**
   * Executes one recurring Heartbeat / event10 tick for every living NPC across
   * all maps: enforces day/night standpoints, shopkeeper hours, hostile aggro,
   * and ranged/melee/flee combat decisions.
   */
  tickAgenda(
    hour: number,
    players: readonly (PartyMemberPose & { readonly prowling?: boolean })[],
  ): readonly NpcAgendaTickAction[] {
    const actions: NpcAgendaTickAction[] = []
    const daytime = hour >= 7 && hour < 20
    for (const npc of this.#npcs.values()) {
      if (!npc.alive) continue
      const shopOpen = npc.isShopkeeper ? isShopOpenAtHour(hour, npc.openHour, npc.closeHour) : undefined
      if (!npc.hostile) {
        const desired = daytime ? npc.dayStandpoint : npc.nightStandpoint
        if (npc.location[0] !== desired[0] || npc.location[1] !== desired[1]) {
          npc.location = [desired[0], desired[1]]
          actions.push({ npcId: npc.npcId, kind: 'standpoint', targetActorId: null, shopOpen })
        } else {
          actions.push({ npcId: npc.npcId, kind: 'idle', targetActorId: null, shopOpen })
        }
        continue
      }

      // Hostile NPC scans nearest living visible (non-prowling) player on same map
      let nearest: (PartyMemberPose & { readonly prowling?: boolean }) | null = null
      let nearestDist = Infinity
      for (const p of players) {
        if (!p.alive || p.mapId !== npc.mapId || p.prowling) continue
        const dist = Math.max(Math.abs(p.location[0] - npc.location[0]), Math.abs(p.location[1] - npc.location[1]))
        if (dist <= npc.sightRangeTiles && dist < nearestDist) {
          nearest = p
          nearestDist = dist
        }
      }

      if (!nearest) {
        actions.push({ npcId: npc.npcId, kind: 'idle', targetActorId: null, shopOpen })
        continue
      }

      const decision = decideNpcCombatAction({
        hp: npc.hp,
        maxHp: npc.maxHp,
        fleeHealthPercent: Math.round(npc.fleeHpRatio * 100),
        preferredRangeTiles: npc.hasRangedWeapon ? 12 : 1,
        hasAmmo: npc.hasRangedWeapon,
        visibleHostiles: [{ actorId: nearest.actorId, distanceTiles: nearestDist, alive: nearest.alive }],
      })
      actions.push({
        npcId: npc.npcId,
        kind: decision.action === 'approach' ? 'move-closer' : decision.action,
        targetActorId: 'targetActorId' in decision ? decision.targetActorId : null,
        shopOpen,
      })
    }
    return Object.freeze(actions)
  }

  /** Applies arbitrary-NPC combat/spell damage, handles death, and awards proximity XP. */
  damageNpc(
    npcId: string,
    damage: number,
    partyPlayers: readonly PartyMemberPose[],
  ): { readonly npcHp: number; readonly killedNow: boolean; readonly xpAwards: Readonly<Record<string, number>> } {
    const npc = this.#npcs.get(npcId)
    if (!npc) throw Object.assign(new Error(`Unknown NPC "${npcId}"`), { code: 'UNKNOWN_NPC' })
    if (!npc.alive) return { npcHp: 0, killedNow: false, xpAwards: Object.freeze({}) }
    npc.hostile = true
    npc.hp = Math.max(0, npc.hp - Math.max(0, Math.trunc(damage)))
    const killedNow = npc.hp <= 0
    if (killedNow) {
      npc.alive = false
      const xpAwards = distributeCombatXp(npc.xpReward, npc.mapId, npc.location, partyPlayers)
      return { npcHp: 0, killedNow: true, xpAwards }
    }
    return { npcHp: npc.hp, killedNow: false, xpAwards: Object.freeze({}) }
  }

  /** Atomic once-only corpse looting (safe under co-op races). */
  lootCorpse(npcId: string, itemId: string): { readonly itemId: string; readonly name: string } {
    const npc = this.#npcs.get(npcId)
    if (!npc) throw Object.assign(new Error(`Unknown NPC "${npcId}"`), { code: 'UNKNOWN_NPC' })
    if (npc.alive)
      throw Object.assign(new Error('Cannot loot a living NPC; use Pickpocket instead'), { code: 'TARGET_ALIVE' })
    const idx = npc.loot.findIndex(item => item.itemId === itemId)
    if (idx < 0) throw Object.assign(new Error('Corpse item already looted or missing'), { code: 'ITEM_UNAVAILABLE' })
    const [removed] = npc.loot.splice(idx, 1)
    return removed!
  }

  /** Resolves train/ship fast-travel fare and transit hours. */
  bookFastTravel(
    routeId: string,
    actorGold: number,
  ): { readonly route: FastTravelRoute; readonly remainingGold: number } {
    const route = ARCANUM_FAST_TRAVEL_ROUTES.find(r => r.routeId === routeId)
    if (!route) throw Object.assign(new Error(`Unknown fast-travel route "${routeId}"`), { code: 'UNKNOWN_ROUTE' })
    if (actorGold < route.fareGold)
      throw Object.assign(new Error(`Need ${route.fareGold} Gold for ${route.kind} ticket`), {
        code: 'INSUFFICIENT_GOLD',
      })
    return Object.freeze({ route, remainingGold: actorGold - route.fareGold })
  }

  selectRandomEncounter(terrain: 'road' | 'plains' | 'forest' | 'mountains'): RandomEncounterTemplate {
    return OVERLAND_RANDOM_ENCOUNTERS.find(e => e.terrain === terrain) ?? OVERLAND_RANDOM_ENCOUNTERS[0]!
  }
}
