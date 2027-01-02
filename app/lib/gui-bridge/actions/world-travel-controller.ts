// SPDX-License-Identifier: GPL-3.0-or-later
import { resolveOamodItemCombatStats, resolveOamodWeaponCombatProfile } from '../data/archive-prototype-catalog'
import { evaluateArmorSizeCompatibility, resolveTwoHandedShieldConflict } from './oracle-equipment-rules'
import type { AuthoritativeGuiBridge } from '../../authoritative-gui-bridge'
import type { GameplaySnapshot, BetaWorldTargetInfo } from '@openarcanum/agate/browser'
import type { EquipmentSlot, ItemRow } from '../../../types/runtime'
import type { ActiveOverlandEncounter, CustomMapNote } from '../types'
import { PAGAN_GOD_ALTARS } from '../data/hud-constants'
import {
  lookupSubMapTransition as lookupSubMapTransitionFromCatalog,
  type SubMapTransition,
} from '../data/submap-transitions'
import { resolveCompanionProfile as resolveCompanionProfileFromCatalog } from '../data/companion-profiles'
import {
  hideTravelLoadingOverlay,
  showTravelLoadingOverlay,
  updateTravelLoadingOverlay,
} from './travel-loading-overlay'
import { checkWorldEntityLock } from './inventory-magick-controller'
import { playWorldSfx, spawnFloatingCombatText } from './combat-vfx-overlay'
import { resolveArchiveContainerSfxCue } from '../data/archive-sound-catalog'
import { getLoadedArchiveLoreSync, resolveArchiveTownRumor } from '../data/archive-lore-catalog'
import { isWorldNpcCurrentlyHostile, stopLiveCombatLoop } from './live-combat-loop'
import { detonateArmedWorldTrapIfPresent } from './combat-thievery-controller'
import {
  evaluateStoryEntityGateDecision,
  getActiveExtendedRules,
  getActiveModdableRules,
} from '@openarcanum/agate/browser'
import { evaluateOracleOverlandTravel, type OracleTravelTerrain } from './oracle-travel-sleep-rules'
import { buildActiveOverlandEncounterSpec } from './oracle-quest-progression'
import {
  ensureMapScriptBindingsLoaded,
  ensureRetailMapsRegistryLoaded,
  resolveRetailMapNameByNumericIdSync,
  triggerEntityScript,
  triggerLoadedMapEntityScripts,
} from './world-script-triggers'

interface CachedJumpPoint {
  readonly location: readonly [number, number]
  readonly destinationRuntimeMapId: number
  readonly destinationLocation: readonly [number, number]
}
let retailJumpPointsByMap: Map<string, readonly CachedJumpPoint[]> | null = null
let retailJumpPointsLoading: Promise<Map<string, readonly CachedJumpPoint[]> | null> | null = null

async function ensureRetailJumpPointsLoaded(): Promise<Map<string, readonly CachedJumpPoint[]> | null> {
  if (retailJumpPointsByMap) return retailJumpPointsByMap
  if (typeof fetch !== 'function') return null
  if (!retailJumpPointsLoading) {
    retailJumpPointsLoading = Promise.all([
      ensureRetailMapsRegistryLoaded(),
      fetch('asset://rules/RetailJumpPoints.json').then(r => (r.ok ? r.json() : null)),
    ])
      .then(([, raw]) => {
        const maps = (raw as { maps?: ReadonlyArray<{ mapId?: string; points?: readonly CachedJumpPoint[] }> } | null)?.maps
        if (!Array.isArray(maps)) return null
        const out = new Map<string, readonly CachedJumpPoint[]>()
        for (const m of maps) {
          if (typeof m.mapId === 'string' && Array.isArray(m.points) && m.points.length > 0) {
            out.set(m.mapId, m.points)
          }
        }
        retailJumpPointsByMap = out
        return out
      })
      .catch(() => null)
  }
  return retailJumpPointsLoading
}

export async function travelToOverlandArea(
  b: AuthoritativeGuiBridge,
  queryOrId: string,
  options?: {
    readonly triggerEncounter?: boolean
    readonly encounterKind?: string
    readonly viaTeleportSpell?: boolean
  },
): Promise<{
  ok: boolean
  areaId?: number
  name?: string
  description?: string
  destinationTile?: readonly [number, number]
  travelHours?: number
  encounterTriggered?: boolean
  encounter?: ActiveOverlandEncounter
  error?: string
}> {
  stopLiveCombatLoop(b)
  b.controller.setSelectedTarget(null)
  const q = queryOrId.trim().replace(/^area:/i, '')
  if (!q) return { ok: false, error: 'Expected overland destination name or area id' }
  const qLower = q.toLowerCase().replace(/^loc:/, '').replace(/-/g, ' ')
  const directSubMaps: readonly {
    readonly match: (q: string) => boolean
    readonly mapId: string
    readonly tile: readonly [number, number]
    readonly name: string
    readonly music: string
    readonly areaId: number
  }[] = [
    {
      match: s => s === 'void' || s === 'the void',
      mapId: 'Void',
      tile: [1049, 1049],
      name: 'The Void — Central Nexus Island',
      music: 'music:void',
      areaId: 99,
    },
    {
      match: s => s.includes('schuyler'),
      mapId: 'PSchuylers Lev 1-fixed',
      tile: [79, 88],
      name: 'P. Schuyler & Sons — Basement Level 1',
      music: 'music:tarant',
      areaId: 101,
    },
    {
      match: s => s.includes('bates mansion'),
      mapId: 'Bates Mansion Lev 1',
      tile: [93, 107],
      name: "Gilbert Bates' Mansion — Ground Floor",
      music: 'music:tarant',
      areaId: 102,
    },
    {
      match: s => s.includes('black mountain mines interior') || s === 'bmc',
      mapId: 'BMC',
      tile: [124, 672],
      name: 'The Black Mountain Mines — Level 1',
      music: 'music:wheel-clan',
      areaId: 103,
    },
    {
      match: s => s.includes('tulla interior'),
      mapId: 'Tulla Interior',
      tile: [221, 507],
      name: 'Tulla — Great Hall of the Mage-Masters',
      music: 'music:tulla',
      areaId: 104,
    },
    {
      match: s => s.includes('vendigroth underground'),
      mapId: 'Vendigroth Underground',
      tile: [2038, 2051],
      name: 'Vendigroth Ruins — Underground Level 1',
      music: 'music:vendigroth-ruins',
      areaId: 105,
    },
    {
      match: s => s.includes('arronax'),
      mapId: "VOID - Arronax's Interior",
      tile: [349, 361],
      name: "The Void — Arronax's Prison",
      music: 'music:void',
      areaId: 106,
    },
  ]
  const direct = directSubMaps.find(entry => entry.match(qLower))
  if (direct) {
    const switched = await b.transitionToSubMap(direct.mapId, direct.tile[0], direct.tile[1], direct.name)
    if (!switched.ok) {
      return { ok: false, error: switched.error ?? `Failed to transition to ${direct.mapId}` }
    }
    b.currentOverlandAreaId = direct.areaId
    b.inCombatMusicActive = false
    b.syncAreaSoundScheme({ mapId: direct.mapId, areaName: direct.name, inCombat: false })
    b.pushLog(`Entered ${direct.name}.`)
    b.scheduleSync(0)
    return {
      ok: true,
      areaId: direct.areaId,
      name: direct.name,
      description: direct.name,
      destinationTile: direct.tile,
      travelHours: 1,
    }
  }
  let targetArea: {
    readonly id: number
    readonly name: string
    readonly description: string
    readonly tile: readonly [number, number]
  } | null = null
  if (qLower.includes('ring of brodgar') || qLower === 'brodgar') {
    targetArea = {
      id: 14,
      name: 'Ring of Brodgar',
      description: 'Ancient circle of standing stones northwest of Roseborough.',
      tile: [96793, 111985],
    }
  } else if (qLower.includes("kai'tan") || qLower.includes('kaitan')) {
    targetArea = {
      id: 18,
      name: 'Gorgoth Pass',
      description: "Treacherous mountain pass housing the Altar of Kai'tan.",
      tile: [92252, 95842],
    }
  } else if (/^\d+$/.test(q) && b.retailGameAreas[q]) {
    targetArea = b.retailGameAreas[q]!
  } else {
    for (const area of Object.values(b.retailGameAreas)) {
      if (area.name.toLowerCase() === qLower || area.name.toLowerCase().includes(qLower)) {
        targetArea = area
        break
      }
    }
  }
  if (!targetArea) {
    if (qLower.includes('shrouded'))
      targetArea = { id: 1, name: 'Shrouded Hills', description: 'A small mining town.', tile: [84176, 90226] }
    else if (qLower.includes('crash'))
      targetArea = {
        id: 2,
        name: 'Crash Site',
        description: 'The remains of the crashed blimp.',
        tile: [82592, 92960],
      }
    else if (qLower.includes('black root') || qLower.includes('blackroot'))
      targetArea = { id: 3, name: 'Black Root', description: 'A border town.', tile: [92096, 70218] }
    else if (qLower.includes('caladon'))
      targetArea = { id: 4, name: 'Caladon', description: 'A thriving feudal kingdom.', tile: [116894, 102768] }
    else if (qLower.includes('dernholm'))
      targetArea = {
        id: 5,
        name: 'Dernholm, capital of Cumbria',
        description: 'A dying feudal kingdom.',
        tile: [105618, 79163],
      }
    else if (qLower.includes('qintarra') || qLower.includes('quintarra'))
      targetArea = { id: 6, name: 'Qintarra', description: 'A large elven community.', tile: [42009, 98922] }
    else if (qLower.includes('black mountain') || qLower === 'bmc')
      targetArea = {
        id: 7,
        name: 'The Black Mountain Mines',
        description: 'Ancient Dwarven mines high in the Stonewall Range.',
        tile: [48174, 83690],
      }
    else if (qLower.includes('ashbury'))
      targetArea = { id: 8, name: 'Ashbury', description: 'A city on the eastern seaboard.', tile: [62472, 32320] }
    else if (qLower.includes('wheel clan'))
      targetArea = {
        id: 9,
        name: 'Wheel Clan',
        description: 'Hidden Dwarven stronghold beneath the Stonewall Range.',
        tile: [42562, 61050],
      }
    else if (qLower.includes('stillwater'))
      targetArea = {
        id: 10,
        name: 'Stillwater',
        description: "A quiet mountain village near Hardin's Pass.",
        tile: [48162, 76113],
      }
    else if (qLower.includes('tulla'))
      targetArea = {
        id: 11,
        name: 'Tulla',
        description: 'A mysterious city of mages deep in the Vendigroth Wastes.',
        tile: [31171, 28455],
      }
    else if (qLower.includes('falcon'))
      targetArea = {
        id: 12,
        name: "Falcon's Ache",
        description: 'Elven holy ground, at the edge of the Glimmering Forest.',
        tile: [35969, 104172],
      }
    else if (qLower.includes('roseborough'))
      targetArea = {
        id: 13,
        name: 'Roseborough',
        description: 'A small town near the Ring of Brodgar.',
        tile: [96883, 112027],
      }
    else if (qLower.includes('ancient ruins'))
      targetArea = { id: 14, name: 'Ancient Ruins', description: 'Ancient Ruins.', tile: [94639, 112279] }
    else if (qLower.includes('dark elf camp'))
      targetArea = {
        id: 15,
        name: 'Dark Elf Camp',
        description: "The dark elves' base camp near the ruins of Vendigroth.",
        tile: [41521, 22184],
      }
    else if (qLower.includes("t'sen") || qLower.includes('tsen'))
      targetArea = { id: 16, name: "T'sen-Ang", description: 'Home of the Dark Elves.', tile: [18911, 96416] }
    else if (qLower.includes('hardin'))
      targetArea = {
        id: 17,
        name: "Hardin's Pass",
        description: 'A treacherous snowy pass leading to the Glimmering Forest.',
        tile: [45629, 82492],
      }
    else if (qLower.includes('gateway') || qLower.includes('wastes'))
      targetArea = {
        id: 20,
        name: 'Gateway to the Wastes',
        description: 'A bridge leading into the Vendigroth Wastes.',
        tile: [47350, 29874],
      }
    else if (qLower.includes('tarant'))
      targetArea = { id: 21, name: 'Tarant', description: 'The industrial capital of Arcanum.', tile: [65663, 62178] }
    else if (qLower.includes('vendigroth'))
      targetArea = {
        id: 22,
        name: 'Vendigroth Ruins',
        description: 'The remnants of an ancient city.',
        tile: [37476, 19684],
      }
    else if (qLower.includes('nasrudin'))
      targetArea = {
        id: 23,
        name: "Nasrudin's Resting Place",
        description: 'Reputed to be the location of the remains of Nasrudin.',
        tile: [120881, 46198],
      }
    else if (qLower.includes('stringy pete'))
      targetArea = { id: 24, name: 'Stringy Petes Cove', description: 'A haunted cove.', tile: [85717, 43669] }
    else if (qLower.includes('boat landing') || qLower.includes('thanatos'))
      targetArea = {
        id: 50,
        name: 'Boat Landing on Thanatos',
        description: 'Landing for the Isle of Death.',
        tile: [101945, 40223],
      }
    else if (qLower.includes('ashlag'))
      targetArea = {
        id: 51,
        name: 'Village of the Ashlag Tribe',
        description: 'The home of a primitive tribe.',
        tile: [108786, 47628],
      }
    else if (qLower.includes('bogaroth'))
      targetArea = {
        id: 52,
        name: 'The Lair of the Bogaroth',
        description: 'The reputed lair of the Bogaroth.',
        tile: [112926, 41056],
      }
    else if (qLower.includes('land bridge'))
      targetArea = {
        id: 54,
        name: 'Land Bridge',
        description: 'Beginning of the trail leading to the god of Thanatos.',
        tile: [120624, 46112],
      }
    else if (qLower.includes('dragon pool'))
      targetArea = {
        id: 55,
        name: 'Dungeon of the Dragon Pool',
        description: "Ancient mountain cavern rumoured to hold a pool of Dragon's Blood.",
        tile: [50488, 63608],
      }
    else if (qLower.includes('ancient temple') || qLower.includes('derian'))
      targetArea = {
        id: 56,
        name: 'Ancient Temple',
        description: 'Ruined temple of the Derian-Ka.',
        tile: [58743, 49718],
      }
    else if (qLower.includes('vollinger'))
      targetArea = {
        id: 47,
        name: "Vollinger's Meeting Place",
        description: 'Secluded cabin rendezvous.',
        tile: [62751, 78754],
      }
    else if (qLower.includes('thieves cave'))
      targetArea = { id: 62, name: 'Thieves Cave', description: 'Hidden bandit cavern.', tile: [98206, 99225] }
    else if (qLower.includes('gorgoth pass'))
      targetArea = {
        id: 18,
        name: 'Gorgoth Pass',
        description: 'A long forgotten pass joining the kingdoms of Dernholm and Caladon.',
        tile: [92287, 96014],
      }
    else if (qLower.includes('kree'))
      targetArea = { id: 43, name: 'Kree', description: 'Ruined barbarian city.', tile: [76973, 40699] }
    else if (qLower.includes('vooriden'))
      targetArea = { id: 26, name: 'Vooriden', description: 'Shrine village of Halcyon.', tile: [76127, 55779] }
    else if (qLower.includes('bedokaan'))
      targetArea = {
        id: 34,
        name: 'The Bedokaan Village',
        description: 'Hidden marshland village of the Bedokaan.',
        tile: [20051, 75497],
      }
    else if (qLower.includes('torg'))
      targetArea = { id: 69, name: "Torg's Altar", description: 'Ancient stone altar of Torg.', tile: [72805, 77797] }
    else if (qLower.includes('kerlin'))
      targetArea = {
        id: 70,
        name: "Kerlin's Altar",
        description: 'Ancient altar of Kerlin, God of Coin.',
        tile: [26977, 56490],
      }
    else if (qLower.includes('bolo'))
      targetArea = {
        id: 71,
        name: "Bolo's Altar",
        description: 'Secluded woodland altar of Bolo.',
        tile: [104610, 104104],
      }
    else if (qLower.includes('ancient maze') || qLower === 'maze')
      targetArea = {
        id: 78,
        name: 'Ancient Maze',
        description: 'Overgrown labyrinth of weathered stone.',
        tile: [101345, 87527],
      }
    else {
      const modPin = getActiveModdableRules().overlandLocationsList.find(loc => {
        const cleanId = loc.id.toLowerCase().replace(/^loc:/, '').replace(/-/g, ' ')
        return loc.id.toLowerCase() === q.toLowerCase() || cleanId === qLower || loc.name.toLowerCase().includes(qLower)
      })
      if (modPin) {
        if (modPin.mapId !== 'Arcanum1-024-fixed') {
          const switched = await b.transitionToSubMap(modPin.mapId, modPin.y, modPin.x, modPin.name)
          if (!switched.ok) return { ok: false, error: switched.error ?? `Failed to transition to ${modPin.mapId}` }
          b.inCombatMusicActive = false
          b.syncAreaSoundScheme({ mapId: modPin.mapId, areaName: modPin.name, inCombat: false })
          b.pushLog(`Entered ${modPin.name}.`)
          b.scheduleSync(0)
          return {
            ok: true,
            name: modPin.name,
            description: modPin.name,
            destinationTile: [modPin.y, modPin.x] as const,
            travelHours: 1,
          }
        }
        targetArea = {
          id: 900 + (Math.abs(modPin.x + modPin.y) % 9000),
          name: modPin.name,
          description: `Overland location (${modPin.terrain}).`,
          tile: [modPin.y * 64, modPin.x * 64],
        }
      } else {
        return { ok: false, error: `Unknown overland destination "${q}"` }
      }
    }
  }

  b.discoveredAreaIds.add(targetArea.id)
  const originArea = b.retailGameAreas[String(b.currentOverlandAreaId)] ?? {
    id: b.currentOverlandAreaId,
    name: b.currentOverlandAreaId === 2 ? 'Crash Site' : 'Shrouded Hills',
    tile: [84176, 90226] as const,
  }
  const rawTileDist = Math.hypot(targetArea.tile[0] - originArea.tile[0], targetArea.tile[1] - originArea.tile[1])
  const snapForTravel = b.controller.viewModel.snapshot
  const curMapForTravel = (b.client as unknown as { map?: { id?: string } }).map?.id ?? null
  const actorForTravel = (snapForTravel?.actor ?? {}) as {
    carriedWeight?: number
    carryCapacity?: number
    fatiguePoints?: number
    attributes?: { constitution?: number }
    poisonLevel?: number
  }
  const destNameLow = targetArea.name.toLowerCase()
  const inferredTerrain: OracleTravelTerrain =
    destNameLow.includes('pass') || destNameLow.includes('clan') || destNameLow.includes('mine')
      ? 'mountains'
      : destNameLow.includes('qintarra') || destNameLow.includes("t'sen") || destNameLow.includes('bedokaan')
        ? 'forest'
        : destNameLow.includes('tarant') ||
            destNameLow.includes('shrouded') ||
            destNameLow.includes('caladon') ||
            destNameLow.includes('ashbury') ||
            destNameLow.includes('black root')
          ? 'road'
          : 'plains'
  const travelEval = evaluateOracleOverlandTravel({
    mode: options?.viaTeleportSpell ? 'teleport' : 'overland',
    rawTileDistance: rawTileDist,
    terrain: inferredTerrain,
    carriedStone: (actorForTravel.carriedWeight ?? 0) + (b.extraCarriedStone ?? 0),
    capacityStone: Math.max(500, actorForTravel.carryCapacity ?? 4000),
    currentMapId: curMapForTravel,
    currentFatigue: b.controller.viewModel.fatigueVial.current,
    constitution: actorForTravel.attributes?.constitution ?? 8,
    isPoisoned: (actorForTravel.poisonLevel ?? 0) > 0,
  })
  if (!travelEval.allowed) {
    const errMsg = travelEval.reason ?? 'Cannot travel right now.'
    b.pushLog(errMsg)
    b.scheduleSync(0)
    return { ok: false, error: errMsg }
  }
  const travelHours = travelEval.travelHours

  if (options?.triggerEncounter) {
    const originW = Math.round(originArea.tile[1] / 64)
    const originS = Math.round(originArea.tile[0] / 64)
    const destW = Math.round(targetArea.tile[1] / 64)
    const destS = Math.round(targetArea.tile[0] / 64)
    const midpointW = Math.round((originW + destW) * 0.5)
    const midpointS = Math.round((originS + destS) * 0.5)
    const encKind = options.encounterKind ?? (b.retailStoryState >= 1 ? 'molochean' : 'wolves')
    const encounterSpec: ActiveOverlandEncounter = buildActiveOverlandEncounterSpec({
      encounterKind: encKind,
      originAreaId: originArea.id,
      originName: originArea.name,
      destAreaId: targetArea.id,
      destName: targetArea.name,
      destTile: targetArea.tile,
      midpointW,
      midpointS,
      travelHours,
    })
    const curBetaLocEnc = b.controller.viewModel.snapshot?.overland?.currentLocationId
    const encBetaDest = curBetaLocEnc === 'loc:tarant' ? 'loc:shrouded-hills' : 'loc:tarant'
    await b.dispatchGameplay('overland-travel', {
      destinationId: encBetaDest,
      discoverFirst: true,
      triggerEncounter: true,
      pauseForEncounter: true,
      terrain: encKind === 'wolves' ? 'mountain' : 'road',
    })
    b.selectedDestinationId = `area:${targetArea.id}`
    b.activeOverlandEncounter = encounterSpec
    b.mapViewMode = 'world'
    b.openWindow('overland')
    b.pushLog(
      `Overland ambush en route to ${targetArea.name}: ${encounterSpec.title} at (${midpointW} W, ${midpointS} S)!`,
    )
    b.scheduleSync(0)
    return {
      ok: true,
      areaId: targetArea.id,
      name: targetArea.name,
      description: targetArea.description,
      destinationTile: targetArea.tile,
      travelHours,
      encounterTriggered: true,
      encounter: encounterSpec,
    }
  }
  const slugMap: Record<number, string> = {
    1: 'loc:shrouded-hills',
    2: 'loc:crash-site',
    3: 'loc:black-root',
    4: 'loc:caladon',
    5: 'loc:dernholm',
    6: 'loc:quintarra',
    7: 'loc:wheel-clan',
    8: 'loc:ashbury',
    9: 'loc:wheel-clan',
    10: 'loc:quintarra',
    11: 'loc:tarant',
    12: 'loc:quintarra',
    13: 'loc:caladon',
    14: 'loc:caladon',
    15: 'loc:tarant',
    16: 'loc:quintarra',
    17: 'loc:quintarra',
    19: 'loc:isle-of-despair',
    20: 'loc:tarant',
    21: 'loc:tarant',
    22: 'loc:tarant',
    23: 'loc:caladon',
    24: 'loc:black-root',
    50: 'loc:caladon',
    51: 'loc:caladon',
    52: 'loc:caladon',
    54: 'loc:caladon',
  }
  const betaDestId = slugMap[targetArea.id] ?? 'loc:shrouded-hills'
  const clientAny = b.client as unknown as {
    authorityLastPath?: unknown
    player?: {
      base?: {
        location?: {
          x: number
          y: number
          constructor?: new (xy: readonly [number, number]) => unknown
          set?: (xy: [number, number]) => void
        }
        offset?: unknown
      }
      visual?: {
        classes?: {
          current?: {
            sprite?: {
              addToScene?: (target: unknown, x: number, y: number, z: number, offset: unknown) => void
              setPosition?: (x: number, y: number) => void
              iso?: { visible?: boolean }
            }
          }
        }
      }
    }
    map?: {
      objectGroup?: unknown
      streamToLocation?: (loc: unknown) => Promise<void>
      relocateEntityToStreamedTile?: (ent: unknown, origin: unknown, target: unknown) => void
      ensureLocationLoaded?: (loc: unknown) => Promise<void>
      moveEntity?: (ent: unknown, prev: unknown, next: unknown) => void
    }
    scene?: {
      addMap?: (map: unknown) => Promise<void>
      setCameraLocation?: (loc: unknown) => void
      sortGroup?: (group: unknown) => void
      renderer?: { clearViewportCulling?: () => void }
    }
    updateAuthorityPresentation?: () => void
  }
  const currentMapId = (b.client as unknown as { map?: { id?: string } }).map?.id
  if (currentMapId && currentMapId !== 'Arcanum1-024-fixed') {
    const switched = await b.transitionToSubMap(
      'Arcanum1-024-fixed',
      targetArea.tile[0],
      targetArea.tile[1],
      targetArea.name,
    )
    b.currentOverlandAreaId = targetArea.id
    b.closeAllModalWindows()
    return {
      ok: switched.ok,
      areaId: targetArea.id,
      name: targetArea.name,
      description: targetArea.description,
      destinationTile: switched.destinationTile ?? targetArea.tile,
      ...(switched.error ? { error: switched.error } : {}),
    }
  }

  const originAreaForOverlay = b.retailGameAreas[String(b.currentOverlandAreaId)]
  const destWorldW = Math.round(targetArea.tile[1] / 64)
  const destWorldS = Math.round(targetArea.tile[0] / 64)
  await showTravelLoadingOverlay({
    mode: 'overland',
    originName: originAreaForOverlay?.name,
    destName: targetArea.name,
    subtitle: targetArea.description,
    coordsLabel: `${destWorldW} W, ${destWorldS} S`,
    statusText: `Streaming overland sectors for ${targetArea.name}...`,
    progressPct: 18,
  })
  try {
    const LocCtor = clientAny.player?.base?.location?.constructor
    const curBetaLoc = b.controller.viewModel.snapshot?.overland?.currentLocationId
    const effectiveBetaDestId =
      curBetaLoc === betaDestId ? (betaDestId === 'loc:tarant' ? 'loc:shrouded-hills' : 'loc:tarant') : betaDestId
    // Pre-stream the destination sector grid on the client first so ClientEngine.prepareAuthorityNpcProjection
    // sees loaded sectors when the server snapshot arrives, then run PixiJS scene hydration and Authority
    // server overland sector streaming concurrently across CPU cores.
    if (LocCtor && clientAny.map && clientAny.scene) {
      const preLoc = new LocCtor(targetArea.tile)
      if (typeof clientAny.map.streamToLocation === 'function') {
        await clientAny.map.streamToLocation(preLoc)
      } else {
        await clientAny.map.ensureLocationLoaded?.(preLoc)
      }
    }

    updateTravelLoadingOverlay(`Hydrating ${targetArea.name} scenery & synchronizing authority...`, 58)
    const [, res] = await Promise.all([
      LocCtor && clientAny.map && clientAny.scene ? clientAny.scene.addMap?.(clientAny.map) : Promise.resolve(),
      b.dispatchGameplay('overland-travel', {
        destinationId: effectiveBetaDestId,
        discoverFirst: true,
        targetMapId: 'Arcanum1-024-fixed',
        tileX: targetArea.tile[0],
        tileY: targetArea.tile[1],
        travelHoursOverride: travelHours,
        hpRecovered: travelEval.hpRecovered,
        fatigueDelta: options?.viaTeleportSpell ? -travelEval.fatigueCost : travelEval.fatigueRecovered,
      }) as Promise<{ mapTransition?: { destinationTile?: readonly [number, number] } } | null>,
    ])

    const destTile: readonly [number, number] = res?.mapTransition?.destinationTile ?? targetArea.tile
    b.inCombatMusicActive = false
    b.syncAreaSoundScheme({ mapId: 'Arcanum1-024-fixed', areaName: targetArea.name, inCombat: false })
    if (LocCtor && clientAny.map && clientAny.scene) {
      clientAny.authorityLastPath = null
      const destLoc = new LocCtor(destTile)
      if (destTile[0] !== targetArea.tile[0] || destTile[1] !== targetArea.tile[1]) {
        if (typeof clientAny.map.streamToLocation === 'function') {
          await clientAny.map.streamToLocation(destLoc)
        } else {
          await clientAny.map.ensureLocationLoaded?.(destLoc)
        }
        await clientAny.scene.addMap?.(clientAny.map)
      }
      const pBaseLoc = clientAny.player?.base?.location
      const prevLoc = pBaseLoc ? new LocCtor([Math.round(pBaseLoc.x), Math.round(pBaseLoc.y)]) : destLoc
      if (typeof clientAny.map.relocateEntityToStreamedTile === 'function' && clientAny.player) {
        clientAny.map.relocateEntityToStreamedTile(clientAny.player, prevLoc, destLoc)
      } else if (pBaseLoc) {
        if (typeof pBaseLoc.set === 'function') pBaseLoc.set([destTile[0], destTile[1]])
        else {
          pBaseLoc.x = destTile[0]
          pBaseLoc.y = destTile[1]
        }
      }
      const pSprite = clientAny.player?.visual?.classes?.current?.sprite
      if (pSprite && clientAny.map.objectGroup) {
        if (typeof pSprite.addToScene === 'function') {
          pSprite.addToScene(
            clientAny.map.objectGroup,
            destTile[0] * 40,
            destTile[1] * 40,
            0,
            clientAny.player?.base?.offset ?? null,
          )
        } else {
          pSprite.setPosition?.(destTile[0] * 40, destTile[1] * 40)
        }
        if (pSprite.iso) pSprite.iso.visible = true
      }
      clientAny.scene.renderer?.clearViewportCulling?.()
      clientAny.updateAuthorityPresentation?.()
      if (clientAny.map.objectGroup) clientAny.scene.sortGroup?.(clientAny.map.objectGroup)
      clientAny.scene.setCameraLocation?.(destLoc)
    }

    b.currentOverlandAreaId = targetArea.id
    b.selectedDestinationId = `area:${targetArea.id}`
    b.activeOverlandEncounter = null
    b.activeRetailDialogue = null
    b.closeAllModalWindows()
    b.recordCurrentLocalSector()
    b.syncStoryDrivenWorldEntities()
    b.syncFollowerPositions(destTile)
    b.pushLog(
      `Traveled overland to ${targetArea.name} (+${travelHours}h)${targetArea.description ? ` — ${targetArea.description}` : ''}`,
    )
    b.scheduleSync(0)
    updateTravelLoadingOverlay(`Arriving at ${targetArea.name}...`, 100)
    await new Promise(resolve => setTimeout(resolve, 16))
    return {
      ok: true,
      areaId: targetArea.id,
      name: targetArea.name,
      description: targetArea.description,
      destinationTile: destTile,
      travelHours,
      encounterTriggered: false,
    }
  } finally {
    hideTravelLoadingOverlay()
  }
}

export function getAvailableFastTravelRoutesForCurrentHub(b: AuthoritativeGuiBridge): ReadonlyArray<{
  readonly id: string
  readonly kind: 'train' | 'ship'
  readonly fromLocationId: string
  readonly toLocationId: string
  readonly destAreaId: number
  readonly destName: string
  readonly destTile: readonly [number, number]
  readonly fareGold: number
  readonly travelHours: number
  readonly bannedByMagick: boolean
  readonly label: string
}> {
  const extRules = getActiveExtendedRules()
  const snap = b.controller.viewModel.snapshot
  const aptitude = snap?.actor.aptitude ?? 0
  const curHub =
    extRules.fastTravelHubsByAreaId[b.currentOverlandAreaId]?.locationId ?? snap?.overland?.currentLocationId ?? ''
  const allRoutes = snap?.fastTravel?.routes ?? []
  const out: Array<{
    readonly id: string
    readonly kind: 'train' | 'ship'
    readonly fromLocationId: string
    readonly toLocationId: string
    readonly destAreaId: number
    readonly destName: string
    readonly destTile: readonly [number, number]
    readonly fareGold: number
    readonly travelHours: number
    readonly bannedByMagick: boolean
    readonly label: string
  }> = []
  for (const rt of allRoutes) {
    if (curHub && rt.fromLocationId !== curHub) continue
    const meta = extRules.fastTravelHubsByLocationId[rt.toLocationId]
    if (!meta) continue
    const bannedByMagick = rt.kind === 'train' && aptitude >= extRules.trainMagickBanAptitude
    const destTile = rt.kind === 'train' ? meta.stationTile : meta.harborTile
    out.push({
      id: rt.id,
      kind: rt.kind,
      fromLocationId: rt.fromLocationId,
      toLocationId: rt.toLocationId,
      destAreaId: meta.areaId,
      destName: meta.name,
      destTile,
      fareGold: rt.fareGold,
      travelHours: rt.travelHours,
      bannedByMagick,
      label: `${rt.kind === 'train' ? '🚂 Rail' : '⛵ Ship'} → ${meta.name} (${rt.fareGold}g · ${rt.travelHours}h)${bannedByMagick ? ' [Magick Ban]' : ''}`,
    })
  }
  return out
}

export async function bookFastTravelTicket(
  b: AuthoritativeGuiBridge,
  routeOrDest: string,
  preferredKind?: 'train' | 'ship',
): Promise<{
  ok: boolean
  routeId?: string
  kind?: 'train' | 'ship'
  destination?: string
  areaId?: number
  fareGold?: number
  remainingGold?: number
  travelHours?: number
  destinationTile?: readonly [number, number]
  bannedByMagick?: boolean
  code?: string
  error?: string
}> {
  const q = routeOrDest.trim().toLowerCase()
  if (!q) return { ok: false, error: 'Expected fast-travel routeId or destination city' }
  const extRules = getActiveExtendedRules()
  const snap = b.controller.viewModel.snapshot
  const allRoutes = snap?.fastTravel?.routes ?? []
  const curHub =
    extRules.fastTravelHubsByAreaId[b.currentOverlandAreaId]?.locationId ??
    snap?.overland?.currentLocationId ??
    'loc:tarant'
  let matched = allRoutes.find(r => r.id.toLowerCase() === q)
  if (!matched) {
    const slug = q.replace(/\s+/g, '-')
    const candidates = allRoutes.filter(r => {
      const destSlug = r.toLocationId.replace(/^loc:/, '')
      return r.fromLocationId === curHub && (destSlug === slug || destSlug.includes(slug))
    })
    matched =
      (preferredKind ? candidates.find(c => c.kind === preferredKind) : undefined) ??
      candidates.find(c => c.kind === 'train') ??
      candidates[0]
  }
  if (!matched) {
    return { ok: false, error: `No Steam Rail or Passenger Ship route matched "${routeOrDest}" from current hub` }
  }
  const aptitude = snap?.actor.aptitude ?? 0
  const meta = extRules.fastTravelHubsByLocationId[matched.toLocationId] ?? {
    areaId: 21,
    name: 'Tarant',
    stationTile: [65663, 62178] as const,
    harborTile: [65760, 62310] as const,
  }
  if (matched.kind === 'train' && aptitude >= extRules.trainMagickBanAptitude) {
    await b.dispatchGameplay('fast-travel', { routeId: matched.id })
    const msg = `Train Conductor refuses boarding on ${matched.id}: your Magickal Aptitude (+${aptitude}) threatens the steam locomotive boiler! Travel by passenger ship or overland instead.`
    b.pushLog(msg)
    b.scheduleSync(0)
    return {
      ok: false,
      routeId: matched.id,
      kind: matched.kind,
      destination: meta.name,
      bannedByMagick: true,
      code: 'MAGICK_TRAIN_BANNED',
      error: msg,
    }
  }
  const curGold = snap?.actor.gold ?? 0
  if (curGold < matched.fareGold) {
    const msg = `Need ${matched.fareGold} gold coins for ${matched.kind === 'train' ? 'Steam Rail' : 'Passenger Ship'} ticket to ${meta.name} (have ${curGold}g).`
    b.pushLog(msg)
    b.scheduleSync(0)
    return {
      ok: false,
      routeId: matched.id,
      kind: matched.kind,
      destination: meta.name,
      fareGold: matched.fareGold,
      code: 'INSUFFICIENT_GOLD',
      error: msg,
    }
  }

  const targetTile = matched.kind === 'train' ? meta.stationTile : meta.harborTile
  const currentMapId = (b.client as unknown as { map?: { id?: string } }).map?.id
  if (currentMapId && currentMapId !== 'Arcanum1-024-fixed') {
    await b.transitionToSubMap('Arcanum1-024-fixed', targetTile[0], targetTile[1], meta.name)
  }
  const clientAny = b.client as unknown as {
    authorityLastPath?: unknown
    player?: {
      base?: {
        location?: {
          x: number
          y: number
          constructor?: new (xy: readonly [number, number]) => unknown
          set?: (xy: [number, number]) => void
        }
        offset?: unknown
      }
      visual?: {
        classes?: {
          current?: {
            sprite?: {
              addToScene?: (target: unknown, x: number, y: number, z: number, offset: unknown) => void
              setPosition?: (x: number, y: number) => void
              iso?: { visible?: boolean }
            }
          }
        }
      }
    }
    map?: {
      objectGroup?: unknown
      streamToLocation?: (loc: unknown) => Promise<void>
      relocateEntityToStreamedTile?: (ent: unknown, origin: unknown, target: unknown) => void
      ensureLocationLoaded?: (loc: unknown) => Promise<void>
    }
    scene?: {
      addMap?: (map: unknown) => Promise<void>
      setCameraLocation?: (loc: unknown) => void
      sortGroup?: (group: unknown) => void
      renderer?: { clearViewportCulling?: () => void }
    }
    updateAuthorityPresentation?: () => void
  }
  const LocCtor = clientAny.player?.base?.location?.constructor
  if (LocCtor && clientAny.map && clientAny.scene) {
    const preLoc = new LocCtor(targetTile)
    if (typeof clientAny.map.streamToLocation === 'function') {
      await clientAny.map.streamToLocation(preLoc)
    } else {
      await clientAny.map.ensureLocationLoaded?.(preLoc)
    }
  }

  const [, res] = await Promise.all([
    LocCtor && clientAny.map && clientAny.scene ? clientAny.scene.addMap?.(clientAny.map) : Promise.resolve(),
    b.dispatchGameplay('fast-travel', {
      routeId: matched.id,
      targetMapId: 'Arcanum1-024-fixed',
      tileX: targetTile[0],
      tileY: targetTile[1],
    }) as Promise<{ remainingGold?: number; mapTransition?: { destinationTile?: readonly [number, number] } } | null>,
  ])
  if (!res) {
    return {
      ok: false,
      routeId: matched.id,
      kind: matched.kind,
      destination: meta.name,
      error: b.actionLog[b.actionLog.length - 1] ?? 'Fast-travel booking failed',
    }
  }

  const destTile: readonly [number, number] = res.mapTransition?.destinationTile ?? targetTile
  if (LocCtor && clientAny.map && clientAny.scene) {
    clientAny.authorityLastPath = null
    const destLoc = new LocCtor(destTile)
    const pBaseLoc = clientAny.player?.base?.location
    const prevLoc = pBaseLoc ? new LocCtor([Math.round(pBaseLoc.x), Math.round(pBaseLoc.y)]) : destLoc
    if (typeof clientAny.map.relocateEntityToStreamedTile === 'function' && clientAny.player) {
      clientAny.map.relocateEntityToStreamedTile(clientAny.player, prevLoc, destLoc)
    } else if (pBaseLoc) {
      if (typeof pBaseLoc.set === 'function') pBaseLoc.set([destTile[0], destTile[1]])
      else {
        pBaseLoc.x = destTile[0]
        pBaseLoc.y = destTile[1]
      }
    }
    const pSprite = clientAny.player?.visual?.classes?.current?.sprite
    if (pSprite && clientAny.map.objectGroup) {
      if (typeof pSprite.addToScene === 'function') {
        pSprite.addToScene(
          clientAny.map.objectGroup,
          destTile[0] * 40,
          destTile[1] * 40,
          0,
          clientAny.player?.base?.offset ?? null,
        )
      } else {
        pSprite.setPosition?.(destTile[0] * 40, destTile[1] * 40)
      }
      if (pSprite.iso) pSprite.iso.visible = true
    }
    clientAny.scene.renderer?.clearViewportCulling?.()
    clientAny.updateAuthorityPresentation?.()
    if (clientAny.map.objectGroup) clientAny.scene.sortGroup?.(clientAny.map.objectGroup)
    clientAny.scene.setCameraLocation?.(destLoc)
  }

  b.discoveredAreaIds.add(meta.areaId)
  b.currentOverlandAreaId = meta.areaId
  b.selectedDestinationId = `area:${meta.areaId}`
  b.activeOverlandEncounter = null
  b.activeRetailDialogue = null
  b.closeAllModalWindows()
  b.recordCurrentLocalSector()
  b.syncStoryDrivenWorldEntities()
  b.syncFollowerPositions(destTile)
  const remainingGold = b.controller.viewModel.snapshot?.actor.gold ?? curGold - matched.fareGold
  b.pushLog(
    matched.kind === 'train'
      ? `Boarded Steam Train → ${meta.name} Station (-${matched.fareGold}g, +${matched.travelHours}h)!`
      : `Sailed aboard Passenger Ship → ${meta.name} Harbor (-${matched.fareGold}g, +${matched.travelHours}h)!`,
  )
  b.scheduleSync(0)
  await new Promise(resolve => setTimeout(resolve, 16))
  return {
    ok: true,
    routeId: matched.id,
    kind: matched.kind,
    destination: meta.name,
    areaId: meta.areaId,
    fareGold: matched.fareGold,
    remainingGold,
    travelHours: matched.travelHours,
    destinationTile: destTile,
  }
}

export async function resolveOverlandEncounter(
  b: AuthoritativeGuiBridge,
  strategy: 'fight' | 'evade' | 'bribe' | 'drop-wilderness' = 'fight',
): Promise<{
  ok: boolean
  strategy: 'fight' | 'evade' | 'bribe' | 'drop-wilderness'
  encounterTitle?: string
  awardedXp?: number
  goldDelta?: number
  lootDropped?: readonly string[]
  arrivedAt?: string
  destinationTile?: readonly [number, number]
  error?: string
}> {
  const enc = b.activeOverlandEncounter
  if (!enc) {
    return { ok: false, strategy, error: 'No active overland random encounter to resolve' }
  }
  if (strategy === 'drop-wilderness') {
    b.activeOverlandEncounter = null
    b.activeOverlandJourney = null
    const dropped = await b.dropPartyAtWorldCoords(
      enc.midpointW,
      enc.midpointS,
      `${enc.title} Ambush`,
      Math.max(1, enc.travelHours),
    )
    return {
      ok: dropped.ok,
      strategy,
      encounterTitle: enc.title,
      arrivedAt: dropped.name,
      destinationTile: dropped.destinationTile,
    }
  }
  const betaRes = (await b.dispatchGameplay('resolve-encounter', { action: strategy })) as {
    awardedXp?: number
    goldDelta?: number
    fateUsed?: boolean
  } | null
  const awardedXp =
    betaRes?.awardedXp ?? (strategy === 'fight' ? enc.enemies.length * 60 : strategy === 'bribe' ? 45 : 35)
  const goldDelta =
    betaRes?.goldDelta ?? (strategy === 'fight' ? enc.enemies.length * 25 : strategy === 'bribe' ? -50 : 0)
  const lootDropped: string[] = []
  if (strategy === 'fight') {
    b.retailKills += enc.enemies.length
    b.retailXpEarned += awardedXp
    const dropId = `encounter-loot-${enc.kind}-${enc.lootPrototypeId}`
    if (!b.lootedRetailItems.some(i => i.id === dropId)) {
      b.lootedRetailItems.push({
        id: dropId,
        label: enc.lootDropLabel,
        quantity: 1,
        type: enc.lootPrototypeId === 8179 ? 'Armor' : enc.lootPrototypeId === 6001 ? 'Weapon' : 'Generic',
        prototypeId: enc.lootPrototypeId,
      })
      lootDropped.push(enc.lootDropLabel)
    }
    if (enc.kind === 'molochean' && !b.lootedRetailItems.some(i => i.id === 'encounter-unid-ring')) {
      b.lootedRetailItems.push({
        id: 'encounter-unid-ring',
        label: 'Unidentified Magick Ring',
        quantity: 1,
        type: 'Armor',
        prototypeId: 2804,
      })
      lootDropped.push('Unidentified Magick Ring')
    }
    b.pushLog(
      `Defeated ${enc.title} (+${awardedXp} XP, +${Math.max(0, goldDelta)} gold${lootDropped.length ? `, looted ${lootDropped.join(' & ')}` : ''})!`,
    )
  } else if (strategy === 'evade') {
    b.retailXpEarned += awardedXp
    b.pushLog(`Evaded ${enc.title} through stealth (+${awardedXp} XP)!`)
  } else {
    b.pushLog(
      goldDelta < 0
        ? `Paid ${Math.abs(goldDelta)} gold to bypass ${enc.title} safely.`
        : `Parleyed past ${enc.title} with Persuasion (+${awardedXp} XP)!`,
    )
  }
  b.activeOverlandEncounter = null
  const arrived = await b.travelToOverlandArea(String(enc.destAreaId))
  return {
    ok: arrived.ok,
    strategy,
    encounterTitle: enc.title,
    awardedXp,
    goldDelta,
    lootDropped,
    ...(arrived.name ? { arrivedAt: arrived.name } : {}),
    ...(arrived.destinationTile ? { destinationTile: arrived.destinationTile } : {}),
    ...(arrived.error ? { error: arrived.error } : {}),
  }
}

export function addMapNote(
  b: AuthoritativeGuiBridge,
  rawTitle: string,
  rawText = '',
  explicitTile?: readonly [number, number],
): { ok: boolean; note?: CustomMapNote; totalNotes: number; error?: string } {
  const title = rawTitle.trim()
  if (!title) return { ok: false, totalNotes: b.customMapNotes.length, error: 'Expected non-empty map note title' }
  const clientAny = b.client as unknown as {
    map?: { id?: string }
    player?: { base?: { location?: { x?: number; y?: number } } }
  }
  const mapId = String(clientAny.map?.id ?? 'Arcanum1-024-fixed')
  const px = explicitTile ? Math.round(explicitTile[0]) : Math.round(clientAny.player?.base?.location?.x ?? 84176)
  const py = explicitTile ? Math.round(explicitTile[1]) : Math.round(clientAny.player?.base?.location?.y ?? 90226)
  const areaName =
    mapId === 'Arcanum1-024-fixed'
      ? (b.retailGameAreas[String(b.currentOverlandAreaId)]?.name ?? 'Arcanum Overland')
      : mapId
  const note: CustomMapNote = {
    id: `note-${Date.now()}-${b.customMapNotes.length + 1}`,
    mapId,
    areaName,
    tile: [px, py],
    title,
    text: rawText.trim() || `Marked at ${areaName} [${px}, ${py}].`,
    createdAt: new Date().toISOString(),
  }
  b.customMapNotes.push(note)
  b.recordCurrentLocalSector()
  b.pushLog(`Added Map Note "${note.title}" at ${areaName} [${px}, ${py}].`)
  b.scheduleSync(0)
  return { ok: true, note, totalNotes: b.customMapNotes.length }
}

export function computeCompanionWeaponBonus(
  b: AuthoritativeGuiBridge,
  companionName: string,
): {
  readonly bonus: number
  readonly weaponLabel: string | null
} {
  const canon = b.resolveCanonicalCompanionName(companionName) ?? companionName
  const eqMap = b.companionEquippedSlots.get(canon)
  const wpn = eqMap?.get('weapon')
  if (!wpn) return { bonus: 0, weaponLabel: null }
  const l = wpn.label.toLowerCase()
  if (
    /walking staff|fine steel dagger|heavy broadsword|dwarven war axe|elven hunter bow|arcane archmage staff/.test(l) &&
    wpn.id.startsWith('comp-')
  ) {
    return { bonus: 0, weaponLabel: wpn.label }
  }
  const bonus = /falchion|kryggird|warbringer|pyrotechnic|arcane/i.test(l)
    ? 14
    : /balanced|enchanted|revolver|rifle|katana|great|charmed/i.test(l)
      ? 8
      : /sword|axe|mace|hammer|rapier|bow|pistol/i.test(l)
        ? 5
        : 3
  return { bonus, weaponLabel: wpn.label }
}

export function getCompanionRosterSummary(b: AuthoritativeGuiBridge): readonly {
  readonly name: string
  readonly order: string
  readonly level: number
  readonly scheme: string
  readonly equipped: readonly { readonly slot: EquipmentSlot; readonly id: string; readonly label: string }[]
  readonly inventory: readonly { readonly id: string; readonly label: string; readonly quantity: number }[]
}[] {
  const heroLv = b.controller.viewModel.snapshot?.actor.level ?? 1
  const allNames = [...new Set([...b.recruitedNpcNames, ...(b.latestCompanions?.companions.map(c => c.label) ?? [])])]
  return allNames.map(name => {
    const prof = b.resolveCompanionProfile(name)
    const { equipped, pack } = b.ensureCompanionGearInitialized(name)
    return {
      name,
      order: b.recruitedFollowerOrders.get(name) ?? 'follow',
      level: Math.max(prof.baseLevel, heroLv),
      scheme: prof.schemeTitle,
      equipped: [...equipped.entries()].map(([slot, it]) => ({ slot, id: it.id, label: it.label })),
      inventory: pack.map(it => ({ id: it.id, label: it.label, quantity: it.quantity ?? 1 })),
    }
  })
}

export async function manageFollowerGear(
  b: AuthoritativeGuiBridge,
  action: 'inspect-inventory' | 'inspect-sheet' | 'hero' | 'give' | 'take' | 'equip' | 'unequip' | 'order',
  followerQuery?: string,
  itemQuery?: string,
  orderArg?: 'follow' | 'wait',
): Promise<{
  ok: boolean
  action: string
  follower?: string
  inspectedCompanion?: string | null
  item?: string
  slot?: string
  order?: string
  equipped?: readonly { readonly slot: EquipmentSlot; readonly label: string }[]
  inventory?: readonly string[]
  error?: string
}> {
  if (action === 'hero') {
    b.inspectedCompanionName = null
    b.scheduleSync(0)
    return { ok: true, action, inspectedCompanion: null }
  }
  const followerName = b.resolveCanonicalCompanionName(followerQuery)
  if (!followerName) {
    return {
      ok: false,
      action,
      error: followerQuery ? `No recruited follower matched "${followerQuery}"` : 'No followers currently in party',
    }
  }
  const { equipped, pack } = b.ensureCompanionGearInitialized(followerName)
  const summarize = () => ({
    equipped: [...equipped.entries()].map(([slot, it]) => ({ slot, label: it.label })),
    inventory: pack.map(it => it.label),
  })

  if (action === 'inspect-inventory') {
    b.inspectedCompanionName = followerName
    b.openWindow('inventory')
    return { ok: true, action, follower: followerName, inspectedCompanion: followerName, ...summarize() }
  }
  if (action === 'inspect-sheet') {
    b.inspectedCompanionName = followerName
    b.openWindow('character')
    return { ok: true, action, follower: followerName, inspectedCompanion: followerName, ...summarize() }
  }
  if (action === 'order') {
    const nextOrd: 'follow' | 'wait' = orderArg === 'wait' ? 'wait' : 'follow'
    b.recruitedFollowerOrders.set(followerName, nextOrd)
    if (nextOrd === 'wait') b.cancelFollowerTween(followerName)
    const authComp = b.latestCompanions?.companions.find(c => c.label.toLowerCase() === followerName.toLowerCase())
    if (authComp) void b.client.orderCompanion(authComp.id, nextOrd)
    if (nextOrd === 'follow') b.syncFollowerPositions()
    b.pushLog(`Ordered ${followerName} to ${nextOrd}.`)
    b.scheduleSync(0)
    return { ok: true, action, follower: followerName, order: nextOrd, ...summarize() }
  }

  const q = (itemQuery ?? b.selectedInventoryItemId ?? '').trim()
  const qLower = q.toLowerCase()

  if (action === 'give' || action === 'equip') {
    const heroItems = b.getUnifiedInventoryItems().filter(i => !i.equippedSlot && i.id !== '__pc_gold__')
    const target = q
      ? heroItems.find(i => i.id === q || i.id.toLowerCase().includes(qLower) || i.label.toLowerCase().includes(qLower))
      : heroItems[0]
    if (!target) {
      // Also check if the item is already in the follower's pack when action === 'equip'
      if (action === 'equip' && q) {
        const inPackIdx = pack.findIndex(
          i => i.id === q || i.id.toLowerCase().includes(qLower) || i.label.toLowerCase().includes(qLower),
        )
        if (inPackIdx >= 0) {
          const fromPack = pack[inPackIdx]!
          const slot = b.inferEquipmentSlot(fromPack)
          if (!slot) return { ok: false, action, follower: followerName, error: `${fromPack.label} cannot be equipped` }
          const fProf = b.resolveCompanionProfile(followerName)
          const itemStats = resolveOamodItemCombatStats(b, fromPack, fProf.aptitude)
          if (slot === 'torso') {
            const sz = evaluateArmorSizeCompatibility(fProf.race, fromPack.label, itemStats?.armorBodySize)
            if (!sz.compatible) {
              const msg = `${followerName}: ${sz.reason ?? `${fromPack.label} does not fit ${fProf.race}!`}`
              b.pushLog(msg)
              b.scheduleSync(0)
              return { ok: false, action, follower: followerName, error: msg }
            }
          }
          const eqWpn = equipped.get('weapon')
          const curWpnTwoHanded = eqWpn ? resolveOamodWeaponCombatProfile(b, eqWpn, fProf.aptitude).twoHanded : false
          const nextTwoHanded = slot === 'weapon' ? resolveOamodWeaponCombatProfile(b, fromPack, fProf.aptitude).twoHanded : null
          const conflict = resolveTwoHandedShieldConflict({
            equippingSlot: slot,
            equippingLabel: fromPack.label,
            currentWeaponLabel: eqWpn?.label ?? null,
            hasShieldEquipped: equipped.has('shield'),
            explicitEquippingTwoHanded: nextTwoHanded,
            explicitCurrentWeaponTwoHanded: eqWpn ? curWpnTwoHanded : null,
          })
          pack.splice(inPackIdx, 1)
          if (conflict.unequipShield) {
            const sh = equipped.get('shield')
            if (sh) {
              equipped.delete('shield')
              pack.push({ ...sh, equippedSlot: undefined })
            }
          }
          if (conflict.unequipWeapon) {
            const wp = equipped.get('weapon')
            if (wp) {
              equipped.delete('weapon')
              pack.push({ ...wp, equippedSlot: undefined })
            }
          }
          const prevEq = equipped.get(slot)
          if (prevEq) pack.push({ ...prevEq, equippedSlot: undefined })
          equipped.set(slot, { ...fromPack, equippedSlot: slot })
          b.inspectedCompanionName = followerName
          b.pushLog(`${followerName} equipped ${fromPack.label} (${slot}).`)
          b.scheduleSync(0)
          return {
            ok: true,
            action,
            follower: followerName,
            inspectedCompanion: followerName,
            item: fromPack.label,
            slot,
            ...summarize(),
          }
        }
      }
      return {
        ok: false,
        action,
        follower: followerName,
        error: q ? `No unequipped hero item matched "${q}"` : 'No unequipped hero item to transfer',
      }
    }

    const slot = action === 'equip' ? b.inferEquipmentSlot(target) : null
    if (slot) {
      const fProf = b.resolveCompanionProfile(followerName)
      const itemStats = resolveOamodItemCombatStats(b, target, fProf.aptitude)
      if (slot === 'torso') {
        const sz = evaluateArmorSizeCompatibility(fProf.race, target.label, itemStats?.armorBodySize)
        if (!sz.compatible) {
          const msg = `${followerName}: ${sz.reason ?? `${target.label} does not fit ${fProf.race}!`}`
          b.pushLog(msg)
          b.scheduleSync(0)
          return { ok: false, action, follower: followerName, error: msg }
        }
      }
      const eqWpn = equipped.get('weapon')
      const curWpnTwoHanded = eqWpn ? resolveOamodWeaponCombatProfile(b, eqWpn, fProf.aptitude).twoHanded : false
      const nextTwoHanded = slot === 'weapon' ? resolveOamodWeaponCombatProfile(b, target, fProf.aptitude).twoHanded : null
      const conflict = resolveTwoHandedShieldConflict({
        equippingSlot: slot,
        equippingLabel: target.label,
        currentWeaponLabel: eqWpn?.label ?? null,
        hasShieldEquipped: equipped.has('shield'),
        explicitEquippingTwoHanded: nextTwoHanded,
        explicitCurrentWeaponTwoHanded: eqWpn ? curWpnTwoHanded : null,
      })
      if (conflict.unequipShield) {
        const sh = equipped.get('shield')
        if (sh) {
          equipped.delete('shield')
          pack.push({ ...sh, equippedSlot: undefined })
        }
      }
      if (conflict.unequipWeapon) {
        const wp = equipped.get('weapon')
        if (wp) {
          equipped.delete('weapon')
          pack.push({ ...wp, equippedSlot: undefined })
        }
      }
    }

    // Remove 1 unit from hero inventory across all backing stores (looted, starter, shop, native)
    b.consumeHeroInventoryUnit(target.id, 1)

    const transferred: ItemRow = { ...target, quantity: 1, equippedSlot: undefined }
    if (slot) {
      const prevEq = equipped.get(slot)
      if (prevEq) pack.push({ ...prevEq, equippedSlot: undefined })
      equipped.set(slot, { ...transferred, equippedSlot: slot })
      b.inspectedCompanionName = followerName
      b.pushLog(`Gave & equipped ${transferred.label} on ${followerName} (${slot})!`)
      b.scheduleSync(0)
      return {
        ok: true,
        action,
        follower: followerName,
        inspectedCompanion: followerName,
        item: transferred.label,
        slot,
        ...summarize(),
      }
    }
    pack.push(transferred)
    b.inspectedCompanionName = followerName
    b.pushLog(`Transferred ${transferred.label} to ${followerName}'s pack.`)
    b.scheduleSync(0)
    return {
      ok: true,
      action,
      follower: followerName,
      inspectedCompanion: followerName,
      item: transferred.label,
      ...summarize(),
    }
  }

  if (action === 'unequip') {
    const matchEntry = [...equipped.entries()].find(
      ([slot, it]) =>
        !q ||
        slot.toLowerCase() === qLower ||
        it.id.toLowerCase().includes(qLower) ||
        it.label.toLowerCase().includes(qLower),
    )
    if (!matchEntry) {
      return {
        ok: false,
        action,
        follower: followerName,
        error: q ? `No equipped item on ${followerName} matched "${q}"` : `${followerName} has no equipped items`,
      }
    }
    const [slot, removed] = matchEntry
    equipped.delete(slot)
    pack.push({ ...removed, equippedSlot: undefined })
    b.pushLog(`Unequipped ${removed.label} from ${followerName}.`)
    b.scheduleSync(0)
    return {
      ok: true,
      action,
      follower: followerName,
      inspectedCompanion: b.inspectedCompanionName,
      item: removed.label,
      slot,
      ...summarize(),
    }
  }

  // action === 'take' (return item from follower pack or equipped slot to hero backpack)
  const packIdx = q
    ? pack.findIndex(i => i.id === q || i.id.toLowerCase().includes(qLower) || i.label.toLowerCase().includes(qLower))
    : pack.length > 0
      ? 0
      : -1
  if (packIdx >= 0) {
    const [taken] = pack.splice(packIdx, 1)
    b.lootedRetailItems.push({ ...taken!, equippedSlot: undefined })
    b.pushLog(`Took ${taken!.label} from ${followerName}'s pack.`)
    b.scheduleSync(0)
    return {
      ok: true,
      action,
      follower: followerName,
      inspectedCompanion: b.inspectedCompanionName,
      item: taken!.label,
      ...summarize(),
    }
  }
  const eqEntry = [...equipped.entries()].find(
    ([slot, it]) =>
      !q ||
      slot.toLowerCase() === qLower ||
      it.id.toLowerCase().includes(qLower) ||
      it.label.toLowerCase().includes(qLower),
  )
  if (eqEntry) {
    const [slot, taken] = eqEntry
    equipped.delete(slot)
    b.lootedRetailItems.push({ ...taken, equippedSlot: undefined })
    b.pushLog(`Took ${taken.label} from ${followerName} (${slot}).`)
    b.scheduleSync(0)
    return {
      ok: true,
      action,
      follower: followerName,
      inspectedCompanion: b.inspectedCompanionName,
      item: taken.label,
      slot,
      ...summarize(),
    }
  }
  return { ok: false, action, follower: followerName, error: `No item on ${followerName} matched "${q}"` }
}

export function buildRetailEntityLoot(b: AuthoritativeGuiBridge, ent: unknown, sourceId: string): ItemRow[] {
  const cached = b.retailLootInventories.get(sourceId)
  if (cached) return cached
  const rec = ent as {
    base?: { type?: string }
    Base?: { type?: string }
    critter?: { inventory?: readonly { id: string; slot?: number }[]; inventorySource?: number }
    Critter?: { inventory?: readonly { id: string; slot?: number }[]; inventorySource?: number }
    container?: { inventory?: readonly { id: string; slot?: number }[]; inventorySource?: number }
    Container?: { inventory?: readonly { id: string; slot?: number }[]; inventorySource?: number }
  }
  const items: ItemRow[] = []
  const em = (
    b.client as unknown as {
      world?: {
        entityManager?: {
          entities?: Map<string, unknown>
          prototypes?: Map<
            string,
            {
              readonly base?: { readonly type?: string; readonly descIndex?: number; readonly nameIndex?: number }
              readonly ammo?: { readonly quantity?: number }
              readonly key?: { readonly keyId?: number }
              readonly Key?: { readonly keyId?: number }
            }
          >
        }
      }
    }
  ).world?.entityManager
  const entities = em?.entities
  const protos = em?.prototypes
  const byPath = new Map<string, unknown>()
  if (entities && typeof entities.values === 'function') {
    for (const e of entities.values()) {
      const er = e as { sourcePath?: string; id?: string }
      if (er?.sourcePath) byPath.set(er.sourcePath, e)
      if (er?.id) byPath.set(er.id, e)
    }
  }
  const listed =
    rec.critter?.inventory ??
    rec.Critter?.inventory ??
    rec.container?.inventory ??
    rec.Container?.inventory ??
    []
  const isCritterOwner = Boolean(rec.critter?.inventory || rec.Critter?.inventory)
  for (const entry of listed) {
    const child = byPath.get(entry.id) as
      | {
          base?: { type?: string; prototype?: number }
          Base?: { type?: string; prototype?: number }
          gold?: { quantity?: number }
          Gold?: { quantity?: number }
          ammo?: { quantity?: number }
          Ammo?: { quantity?: number }
          key?: { keyId?: number }
          Key?: { keyId?: number }
        }
      | undefined
    if (!child && entry.id.startsWith('ShopMap/')) {
      // Child item lives in off-map `ShopMap/` inside `arcanum-maps.oamod`; let `inventorySource` populate below
      // or async ShopMap hydration replace it.
      continue
    }
    const proto = child?.base?.prototype ?? child?.Base?.prototype
    const protoRec = proto !== undefined ? protos?.get(String(proto)) : undefined
    const idLower = entry.id.toLowerCase()
    const pathTypeMatch = /\/(Weapon|Armor|Ammo|Food|Scroll|Written|Key|Gold|Generic)\//i.exec(entry.id)
    const type =
      child?.base?.type ??
      child?.Base?.type ??
      protoRec?.base?.type ??
      pathTypeMatch?.[1] ??
      (idLower.includes('6b6f22e4') ? 'Weapon' : 'Generic')
    const qty =
      type === 'Gold'
        ? (child?.gold?.quantity ?? child?.Gold?.quantity ?? 1)
        : type === 'Ammo'
          ? (child?.ammo?.quantity ?? child?.Ammo?.quantity ?? protoRec?.ammo?.quantity ?? 20)
          : 1
    const keyId = child?.key?.keyId ?? child?.Key?.keyId ?? protoRec?.key?.keyId ?? protoRec?.Key?.keyId
    const isEquippedOnNpc = isCritterOwner && typeof entry.slot === 'number' && entry.slot >= 0
    const label = child ? b.resolveEntityDisplayName(child) : b.enrichItemLabel(type, proto, entry.id)
    items.push({
      id: entry.id,
      label,
      quantity: qty,
      type,
      ...(proto !== undefined ? { prototypeId: proto } : {}),
      ...(typeof keyId === 'number' && keyId > 0 ? { keyId } : {}),
      ...(isEquippedOnNpc ? { isEquippedOnNpc: true } : {}),
    })
  }
  const invSrc =
    rec.container?.inventorySource ??
    rec.Container?.inventorySource ??
    rec.critter?.inventorySource ??
    rec.Critter?.inventorySource ??
    0
  if (items.length === 0 && invSrc > 0) {
    const recipe = b.retailInvenSources[String(invSrc)]
    if (recipe) {
      let hash = 2166136261 >>> 0
      for (let i = 0; i < sourceId.length; i++) {
        hash = Math.imul(hash ^ sourceId.charCodeAt(i), 16777619) >>> 0
      }
      const nextRoll = (mod = 100) => {
        hash = (Math.imul(hash, 1664525) + 1013904223) >>> 0
        return mod > 0 ? hash % mod : 0
      }
      if (recipe.gold && (recipe.gold[0] > 0 || recipe.gold[1] > 0)) {
        const gMin = Math.max(0, Math.min(recipe.gold[0], recipe.gold[1]))
        const gMax = Math.max(gMin, recipe.gold[1])
        const gAmt = gMin + nextRoll(Math.max(1, gMax - gMin + 1))
        if (gAmt > 0) {
          items.push({
            id: `${sourceId}#gold`,
            label: 'Gold Coins',
            quantity: gAmt,
            type: 'Gold',
            prototypeId: 4000,
          })
        }
      }
      const spawnItemFromProto = (protoId: number, idx: number): void => {
        const protoRec = protos?.get(String(protoId))
        const itemType = protoRec?.base?.type ?? 'Generic'
        const label = b.enrichItemLabel(undefined, protoId)
        const unitQty = itemType === 'Ammo' ? Math.max(1, protoRec?.ammo?.quantity ?? 20) : 1
        const canStack = itemType === 'Ammo' || itemType === 'Food' || itemType === 'Scroll' || itemType === 'Generic'
        if (canStack) {
          const existing = items.find(it => it.prototypeId === protoId && it.type === itemType)
          if (existing) {
            const exIdx = items.indexOf(existing)
            items[exIdx] = { ...existing, quantity: (existing.quantity ?? 1) + unitQty }
            return
          }
        }
        items.push({
          id: `${sourceId}#spawn-${idx}-${protoId}`,
          label,
          quantity: unitQty,
          type: itemType,
          prototypeId: protoId,
        })
      }
      for (let idx = 0; idx < recipe.items.length; idx++) {
        const spec = recipe.items[idx]!
        // Recover first-entry merchant gold ranges `{minGold, maxGold}` that had `maxGold >= 1000`
        if (idx === 0 && spec.prototype < 5000 && !protos?.has(String(spec.prototype)) && spec.chance >= 50) {
          const gMin = Math.min(spec.chance, spec.prototype)
          const gMax = Math.max(spec.chance, spec.prototype)
          const gAmt = gMin + nextRoll(Math.max(1, gMax - gMin + 1))
          if (!items.some(i => i.type === 'Gold')) {
            items.push({
              id: `${sourceId}#gold`,
              label: 'Gold Coins',
              quantity: gAmt,
              type: 'Gold',
              prototypeId: 4000,
            })
          }
          continue
        }
        if (nextRoll(100) < spec.chance) {
          spawnItemFromProto(spec.prototype, idx)
          if (items.length >= 48) break
        }
      }
      if (!items.some(i => i.type !== 'Gold') && recipe.items.length > 0) {
        const fallbackSpec =
          recipe.items.find(s => protos?.has(String(s.prototype)) || s.prototype >= 6000) ?? recipe.items[0]!
        spawnItemFromProto(fallbackSpec.prototype, 0)
      }
    }
  }
  b.retailLootInventories.set(sourceId, items)
  return items
}

export async function lootCurrentContainer(
  b: AuthoritativeGuiBridge,
  action: 'take-all' | 'take' | 'close',
  itemId?: string,
): Promise<{ ok: boolean; looted?: string[]; targetId?: string; error?: string }> {
  if (action === 'close') {
    b.activeRetailLootSourceId = null
    b.closeAllModalWindows()
    return { ok: true }
  }
  const container = b.latestContainer
  if (!container?.targetId) {
    return { ok: false, error: 'No inspected corpse or container is currently open' }
  }
  if (b.activeRetailLootSourceId && b.activeRetailLootSourceId === container.targetId) {
    const current = b.retailLootInventories.get(container.targetId) ?? []
    const toTake = action === 'take' && itemId ? current.filter(i => i.id === itemId) : [...current]
    const remaining = action === 'take' && itemId ? current.filter(i => i.id !== itemId) : []
    for (const item of toTake) {
      if (item.type === 'Gold' || /^gold(\s+coins?)?$/i.test(item.label)) {
        const coins = Math.max(1, item.quantity ?? 1)
        await b.dispatchGameplay('adjust-gold', { delta: coins })
        b.pushLog(`Looted ${coins} gold coins.`)
        continue
      }
      let normalizedItem = item
      if (container.targetId === '__area_loot_3t__') {
        if (item.id.startsWith('ground::')) {
          const dropKey = item.id.slice('ground::'.length)
          const drop = b.droppedWorldItems.get(dropKey)
          if (drop) normalizedItem = drop.item
          b.droppedWorldItems.delete(dropKey)
        } else {
          const sep = item.id.indexOf('::')
          if (sep > 0) {
            const srcCorpse = item.id.slice(0, sep)
            const origId = item.id.slice(sep + 2)
            normalizedItem = { ...item, id: origId }
            const corpseInv = b.retailLootInventories.get(srcCorpse)
            if (corpseInv) {
              b.retailLootInventories.set(
                srcCorpse,
                corpseInv.filter(ci => ci.id !== origId),
              )
            }
          }
        }
      }
      if (!b.lootedRetailItems.some(existing => existing.id === normalizedItem.id)) {
        b.lootedRetailItems.push(normalizedItem)
      }
      if (item.id.includes('A4CE79E3') || item.label.toLowerCase().includes('saint mannox')) {
        b.knownRumorIds.add(2004)
        b.pushLog('Recovered the Journal of Saint Mannox from his hidden vault!')
      }
      if (item.id.includes('A7A20E8D') || item.label.toLowerCase().includes('horror among')) {
        if (b.retailStoryState < 14) b.retailStoryState = 14
        b.knownRumorIds.add(2005)
        b.knownRumorIds.add(2001)
        for (const qDone of [1020, 1022]) {
          b.advanceRetailQuest(qDone, 4)
        }
        b.discoveredAreaIds.add(16)
        b.pushLog("Recovered 'Horror Among the Dark Elves' — T'sen-Ang (#16) marked on World Map!")
      }
      if (item.id.includes('CFD5ED68') || item.label.toLowerCase().includes('vendigroth device')) {
        if (b.retailStoryState < 19) b.retailStoryState = 19
        if ((b.retailQuestStates.get(1028) ?? 0) < 2) {
          b.advanceRetailQuest(1028, 2)
        }
        b.discoveredAreaIds.add(13)
        b.discoveredAreaIds.add(14)
        b.syncStoryDrivenWorldEntities()
        b.pushLog('Recovered The Vendigroth Device — travel to Nasrudin at the Ring of Brodgar!')
      }
      if (
        item.id.includes('6B6F22E4') ||
        item.label.toLowerCase().includes('falchion') ||
        item.label.toLowerCase().includes('kryggird')
      ) {
        if (b.retailStoryState < 23) b.retailStoryState = 23
        b.dialogueGlobalFlags.set(2675, 1)
        b.syncStoryDrivenWorldEntities()
        b.pushLog("Claimed Kryggird's Falchion from the Void Altar!")
      }
    }
    b.retailLootInventories.set(container.targetId, remaining)
    b.latestContainer = {
      ...container,
      items: remaining,
    }
    if (toTake.length > 0) {
      b.pushLog(`Looted ${toTake.map(i => i.label).join(', ')}.`)
    }
    b.scheduleSync(0)
    return { ok: true, targetId: container.targetId, looted: toTake.map(i => i.label) }
  }
  if (action === 'take' && itemId) {
    await b.client.takeItem(container.targetId, itemId)
  } else {
    await b.client.takeAllItems(container.targetId)
  }
  return { ok: true, targetId: container.targetId }
}

function estimateItemStoneWeight(item: { readonly label: string; readonly type?: string }): number {
  const lbl = item.label.toLowerCase()
  const t = (item.type ?? '').toLowerCase()
  if (t === 'armor' || /plate|mail|robe|jacket|suit|dress|boots|helm|shield/i.test(lbl)) return 40
  if (t === 'weapon' || /sword|axe|dagger|rifle|pistol|bow|staff|hammer|mace/i.test(lbl)) return 25
  if (t === 'ammo' || /bullet|arrow|charge|cell|fuel/i.test(lbl)) return 5
  return 10
}

function removeSingleItemFromPlayerInventory(b: AuthoritativeGuiBridge, itemId: string): ItemRow | null {
  const unified = b.getUnifiedInventoryItems()
  const target = unified.find(it => it.id === itemId)
  if (!target) return null

  // Remove from equipped slots if currently equipped
  for (const [slot, eq] of b.localEquippedSlots.entries()) {
    if (eq.id === itemId) {
      b.localEquippedSlots.delete(slot)
      b.syncPlayerEquipmentAppearance()
      break
    }
  }

  // Remove or decrement from lootedRetailItems
  const lootedIdx = b.lootedRetailItems.findIndex(it => it.id === itemId)
  if (lootedIdx >= 0) {
    const existing = b.lootedRetailItems[lootedIdx]!
    const qty = existing.quantity ?? 1
    if (qty > 1) {
      b.lootedRetailItems[lootedIdx] = { ...existing, quantity: qty - 1 }
    } else {
      b.lootedRetailItems.splice(lootedIdx, 1)
    }
  } else {
    // Track removal from snapshot / native inventory
    const prevConsumed = b.consumedShopQuantities.get(itemId) ?? 0
    const qty = target.quantity ?? 1
    if (qty > 1) {
      b.consumedShopQuantities.set(itemId, prevConsumed + 1)
    } else {
      b.droppedInventoryItemIds.add(itemId)
    }
  }

  if (b.selectedInventoryItemId === itemId) {
    b.selectedInventoryItemId = null
  }
  return {
    id: target.id,
    label: target.label,
    quantity: 1,
    type: target.type ?? 'Generic',
    ...(target.prototypeId !== undefined ? { prototypeId: target.prototypeId } : {}),
  }
}

export async function putItemIntoCurrentContainer(
  b: AuthoritativeGuiBridge,
  itemId: string,
): Promise<{ ok: boolean; targetId?: string; item?: string; error?: string }> {
  const container = b.latestContainer
  if (!container?.targetId || !container.canPut) {
    return { ok: false, error: 'No writable container is currently open' }
  }
  if (b.activeRetailLootSourceId && b.activeRetailLootSourceId === container.targetId) {
    const removed = removeSingleItemFromPlayerInventory(b, itemId)
    if (!removed) return { ok: false, error: `Item "${itemId}" not found in inventory` }
    const current = [...(b.retailLootInventories.get(container.targetId) ?? [])]
    const existingIdx = current.findIndex(it => it.id === removed.id)
    if (existingIdx >= 0) {
      const prev = current[existingIdx]!
      current[existingIdx] = { ...prev, quantity: (prev.quantity ?? 1) + 1 }
    } else {
      current.push(removed)
    }
    b.retailLootInventories.set(container.targetId, current)
    b.latestContainer = { ...container, items: current }
    b.pushLog(`Placed ${removed.label} into ${container.message || 'container'}.`)
    b.scheduleSync(0)
    return { ok: true, targetId: container.targetId, item: removed.label }
  }
  await b.client.putItem(container.targetId, itemId)
  return { ok: true, targetId: container.targetId }
}

export async function dropInventoryItemToGround(
  b: AuthoritativeGuiBridge,
  itemId: string,
): Promise<{ ok: boolean; droppedId?: string; label?: string; error?: string }> {
  const removed = removeSingleItemFromPlayerInventory(b, itemId)
  if (!removed) return { ok: false, error: `Item "${itemId}" not found in inventory` }
  const weight = estimateItemStoneWeight(removed)
  const pLoc = (b.client as unknown as { player?: { base?: { location?: { x?: number; y?: number } } } }).player?.base
    ?.location
  const tile: readonly [number, number] = [Math.round(pLoc?.x ?? 0), Math.round(pLoc?.y ?? 0)]
  const rpcRes = (await b.dropGroundItem(removed.label, weight)) as {
    dropped?: { id: string; name: string; weight: number }
  }
  const droppedId = rpcRes?.dropped?.id ?? `ground:${Date.now()}:${removed.id}`
  b.droppedWorldItems.set(droppedId, {
    id: droppedId,
    item: removed,
    weight,
    tile,
  })
  playWorldSfx(b, 'sfx:item-drop', tile)
  b.scheduleSync(0)
  return { ok: true, droppedId, label: removed.label }
}

export async function pickupDroppedWorldItem(
  b: AuthoritativeGuiBridge,
  droppedId: string,
): Promise<{ ok: boolean; label?: string; error?: string }> {
  const entry = b.droppedWorldItems.get(droppedId)
  if (!entry) return { ok: false, error: `No dropped ground item "${droppedId}"` }
  const rpcRes = (await b.pickupGroundItem(entry.item.label)) as { ok?: boolean; error?: string }
  if (!rpcRes?.ok) {
    return { ok: false, error: rpcRes?.error ?? `Cannot pick up ${entry.item.label}` }
  }
  b.droppedWorldItems.delete(droppedId)
  b.droppedInventoryItemIds.delete(entry.item.id)
  playWorldSfx(b, 'sfx:item-pickup', entry.tile)
  const prevConsumed = b.consumedShopQuantities.get(entry.item.id) ?? 0
  if (prevConsumed > 0) {
    if (prevConsumed <= 1) b.consumedShopQuantities.delete(entry.item.id)
    else b.consumedShopQuantities.set(entry.item.id, prevConsumed - 1)
  } else {
    const existingIdx = b.lootedRetailItems.findIndex(it => it.id === entry.item.id)
    if (existingIdx >= 0) {
      const prev = b.lootedRetailItems[existingIdx]!
      b.lootedRetailItems[existingIdx] = { ...prev, quantity: (prev.quantity ?? 1) + (entry.item.quantity ?? 1) }
    } else {
      b.lootedRetailItems.push(entry.item)
    }
  }
  b.scheduleSync(0)
  return { ok: true, label: entry.item.label }
}

const lastStorySyncSignature = new WeakMap<AuthoritativeGuiBridge, string>()

export function syncStoryDrivenWorldEntities(b: AuthoritativeGuiBridge): void {
  triggerLoadedMapEntityScripts(b)
  const clientAny = b.client as unknown as {
    map?: {
      id?: string
      objectGroup?: unknown
      getActiveSectors?: () => ReadonlyArray<{ id?: string; entities?: Map<string, unknown> }>
    }
    world?: { entityManager?: { entities?: Map<string, unknown> } }
    scene?: { addEntity?: (ent: unknown, group: unknown) => Promise<unknown>; sortGroup?: (group: unknown) => void }
  }
  const entities = clientAny.world?.entityManager?.entities
  if (!entities || typeof entities.values !== 'function') return
  const mapId = clientAny.map?.id ?? ''
  const activeSectors = clientAny.map?.getActiveSectors?.() ?? []
  const activeSectorKey =
    activeSectors.length > 0 ? activeSectors.map(s => s?.id ?? '').join(',') : String(entities.size)
  const extRules = getActiveExtendedRules()
  const sig = `${mapId}|${activeSectorKey}|${extRules.versionEpoch}|${b.retailStoryState}|${b.recruitedNpcNames.size}|${b.dialogueGlobalFlags.size}|${b.retailQuestStates.size}|${b.discoveredAreaIds.size}|${b.knownRumorIds.size}`
  if (lastStorySyncSignature.get(b) === sig) return
  lastStorySyncSignature.set(b, sig)
  const activeEntityGroups: Iterable<unknown>[] =
    activeSectors.length > 0 && activeSectors.some(s => (s?.entities?.size ?? 0) > 0)
      ? activeSectors.filter(s => s?.entities).map(s => s.entities!.values())
      : [entities.values()]
  const evalEntityGate = (sp: string) =>
    evaluateStoryEntityGateDecision(
      {
        mapId,
        sourcePath: sp,
        storyState: b.retailStoryState,
        questStates: b.retailQuestStates,
        globalFlags: b.dialogueGlobalFlags,
        recruitedNames: b.recruitedNpcNames,
        knownRumorIds: b.knownRumorIds,
        discoveredAreaIds: b.discoveredAreaIds,
        hasDialogueItem: protoId => b.hasDialogueItem(protoId),
      },
      extRules,
    )
  for (const group of activeEntityGroups)
    for (const ent of group) {
      const rec = ent as Record<string, unknown>
      if (rec.map && rec.map !== clientAny.map) continue
      const sp = String(rec.sourcePath ?? rec.id ?? '')
      const gateDecision = evalEntityGate(sp)
      if (gateDecision === 'hide') {
        const base = rec.base as { flags?: { add?: (f: string) => void } } | undefined
        rec.scriptOff = true
        base?.flags?.add?.('Off')
        const sprite = (
          rec.visual as
            | { classes?: { current?: { sprite?: { iso?: { visible?: boolean; renderable?: boolean } } } } }
            | undefined
        )?.classes?.current?.sprite
        if (sprite?.iso) {
          sprite.iso.visible = false
          sprite.iso.renderable = false
        }
        continue
      }
      if (gateDecision !== 'unhide') continue
      const base = rec.base as
        | { flags?: { has?: (f: string) => boolean; remove?: (f: string) => void; delete?: (f: string) => void } }
        | undefined
      if (rec.scriptOff === true || base?.flags?.has?.('Off')) {
        rec.scriptOff = false
        base?.flags?.remove?.('Off')
        base?.flags?.delete?.('Off')
        const sprite = (
          rec.visual as
            | { classes?: { current?: { sprite?: { iso?: { visible?: boolean; renderable?: boolean } } } } }
            | undefined
        )?.classes?.current?.sprite
        if (sprite?.iso) {
          sprite.iso.visible = true
          sprite.iso.renderable = true
        } else if (clientAny.scene?.addEntity && clientAny.map?.objectGroup) {
          void clientAny.scene
            .addEntity(rec, clientAny.map.objectGroup)
            .then(() => {
              const loaded = (
                rec.visual as
                  | { classes?: { current?: { sprite?: { iso?: { visible?: boolean; renderable?: boolean } } } } }
                  | undefined
              )?.classes?.current?.sprite
              if (loaded?.iso) {
                loaded.iso.visible = true
                loaded.iso.renderable = true
              }
              clientAny.scene?.sortGroup?.(clientAny.map?.objectGroup)
            })
            .catch(() => {})
        }
      }
    }
  if (
    (b.dialogueGlobalFlags.get(1036) === 1 || b.hasDialogueItem(4419)) &&
    clientAny.map?.id === 'Arcanum1-024-fixed'
  ) {
    for (const group of activeEntityGroups)
      for (const ent of group) {
        const rec = ent as Record<string, unknown>
        if (rec.map && rec.map !== clientAny.map) continue
        const sp = String(rec.sourcePath ?? rec.id ?? '').toLowerCase()
        if (
          (sp.includes('a86a1b45197a') ||
            sp.includes('e77b24f15e7e') ||
            sp.includes('6409b585d706') ||
            sp.includes('463a7426f2ff')) &&
          rec.portalOpen !== true
        ) {
          void b.toggleWorldPortal(sp.includes('6409') || sp.includes('463a') ? '6409b585d706' : 'a86a1b45197a', true)
        }
      }
  }
}

export async function transitionToSubMap(
  b: AuthoritativeGuiBridge,
  targetMapId: string,
  tileX: number,
  tileY: number,
  label: string,
): Promise<{
  ok: boolean
  targetMapId: string
  destinationTile: readonly [number, number]
  label: string
  error?: string
}> {
  const clientAny = b.client as unknown as {
    authorityLastPath?: unknown
    mapVisualReady?: Promise<void>
    player?: {
      base?: {
        location?: {
          x: number
          y: number
          set?: (xy: [number, number]) => void
          constructor?: new (xy: readonly [number, number]) => unknown
        }
      }
      visual?: { classes?: { current?: { sprite?: { setPosition?: (x: number, y: number) => void } } } }
    }
    map?: {
      id?: string
      objectGroup?: unknown
      moveEntity?: (ent: unknown, prev: unknown, next: unknown) => void
      relocateEntityToStreamedTile?: (ent: unknown, origin: unknown, target: unknown) => void
      isOverlandStreamed?: () => boolean
    }
    world?: {
      loadMap?: (
        id: string,
        landing?: unknown,
      ) => Promise<{
        id?: string
        width?: number
        height?: number
        getLoadableSectorCoordinates?: () => readonly (readonly [number, number])[]
        loadSector?: (sx: number, sy: number) => Promise<unknown>
        sectors?: { load?: (sx: number, sy: number) => Promise<unknown> }
        streamToLocation?: (loc: unknown) => Promise<void>
      }>
    }
    scene?: {
      addMap?: (map: unknown) => Promise<void>
      setCameraLocation?: (loc: unknown) => void
      sortGroup?: (group: unknown) => void
      renderer?: { clearViewportCulling?: () => void }
    }
  }
  const sameMapBefore = clientAny.map?.id === targetMapId
  if (b.activeRetailDialogue) {
    b.lastPlayedDialogueVoiceKey = ''
    b.controller.audio.stopVoice()
  }
  b.activeRetailDialogue = null
  const LocCtor = clientAny.player?.base?.location?.constructor
  const landingLoc = LocCtor ? new LocCtor([tileX, tileY]) : undefined
  await showTravelLoadingOverlay({
    mode: 'submap',
    destName: label,
    statusText: `Loading ${label}...`,
    progressPct: 22,
  })
  try {
    b.ensureMapDialogueBindings(targetMapId)
    ensureMapScriptBindingsLoaded(b, targetMapId)
    for (let bWait = 0; bWait < 20 && b.mapDialogueBindingsLoading.has(targetMapId); bWait++) {
      await new Promise(resolve => setTimeout(resolve, 25))
    }

    if (clientAny.world?.loadMap) {
      const isStreamedTarget =
        targetMapId === 'Arcanum1-024-fixed' ||
        targetMapId === 'Wheel Clan' ||
        targetMapId === 'Qintarra' ||
        targetMapId === "T'sen-Ang" ||
        targetMapId === 'Caladon-Panarrii Temple' ||
        targetMapId === 'Caladon-Castle Main Floor' ||
        targetMapId === 'Dernholm-Castle' ||
        targetMapId === 'Dernholm Pits' ||
        targetMapId === 'Ashbury Haunted Castle' ||
        targetMapId === 'Temple of the Derian Ka' ||
        targetMapId === 'Dungeon of the Dragon Pool' ||
        targetMapId === 'Vollingers Basement' ||
        targetMapId === 'Tulla Interior' ||
        targetMapId === 'Vendigroth Underground' ||
        targetMapId === 'Void' ||
        targetMapId === "VOID - Arronax's Interior" ||
        targetMapId === "Void - Cave Of Kriggyrd's Falchion" ||
        targetMapId === 'VOID-Kerghans Castle'
      const preMap = await clientAny.world.loadMap(targetMapId, isStreamedTarget ? undefined : landingLoc)
      if (isStreamedTarget && landingLoc && typeof preMap.streamToLocation === 'function') {
        await preMap.streamToLocation(landingLoc)
      } else {
        const coords =
          typeof preMap.getLoadableSectorCoordinates === 'function' ? preMap.getLoadableSectorCoordinates() : []
        if (coords.length > 0 && coords.length <= 9 && typeof preMap.loadSector === 'function') {
          await Promise.all(coords.map(([sx, sy]) => preMap.loadSector!(sx, sy).catch(() => {})))
        }
        if (typeof preMap.sectors?.load === 'function') {
          await preMap.sectors.load(Math.floor(tileX / 64), Math.floor(tileY / 64)).catch(() => {})
        }
      }
    }

    const [, res] = await Promise.all([
      sameMapBefore && clientAny.map && clientAny.scene?.addMap
        ? clientAny.scene.addMap(clientAny.map)
        : Promise.resolve(),
      b.dispatchGameplay('overland-travel', {
        submapTransition: true,
        targetMapId,
        tileX,
        tileY,
      }) as Promise<{ mapTransition?: { destinationTile?: readonly [number, number] } } | null>,
    ])

    const destTile: readonly [number, number] = res?.mapTransition?.destinationTile ?? [tileX, tileY]
    for (let wait = 0; wait < 80; wait++) {
      if (clientAny.mapVisualReady) {
        await clientAny.mapVisualReady.catch(() => {})
      }
      const loading = Boolean(
        (clientAny as { mapLoading?: boolean; mapActivationPending?: boolean }).mapLoading ||
          (clientAny as { mapActivationPending?: boolean }).mapActivationPending,
      )
      if (clientAny.map?.id === targetMapId && !loading) break
      await new Promise(resolve => setTimeout(resolve, 60))
    }

    clientAny.authorityLastPath = null
    if (sameMapBefore && LocCtor && clientAny.player?.base?.location && clientAny.map) {
      const prevLoc = new LocCtor([clientAny.player.base.location.x, clientAny.player.base.location.y])
      const nextLoc = new LocCtor(destTile)
      if (clientAny.map.isOverlandStreamed?.() && typeof clientAny.map.relocateEntityToStreamedTile === 'function') {
        clientAny.map.relocateEntityToStreamedTile(clientAny.player, prevLoc, nextLoc)
      } else {
        clientAny.map.moveEntity?.(clientAny.player, prevLoc, nextLoc)
        clientAny.player.base.location.set?.([destTile[0], destTile[1]])
      }
      clientAny.player.visual?.classes?.current?.sprite?.setPosition?.(destTile[0] * 40, destTile[1] * 40)
    }
    if (LocCtor) {
      clientAny.scene?.setCameraLocation?.(new LocCtor(destTile))
    }
    b.syncStoryDrivenWorldEntities()
    b.syncFollowerPositions(destTile)
    clientAny.scene?.renderer?.clearViewportCulling?.()
    if (clientAny.map?.objectGroup) {
      clientAny.scene?.sortGroup?.(clientAny.map.objectGroup)
    }
    b.inCombatMusicActive = false
    b.syncAreaSoundScheme({ mapId: targetMapId, areaName: label, inCombat: false })
    b.pushLog(`Entered ${label}.`)
    b.scheduleSync(0)
    updateTravelLoadingOverlay(`Entering ${label}...`, 100)
    await new Promise(resolve => setTimeout(resolve, 16))
    return { ok: true, targetMapId, destinationTile: destTile, label }
  } finally {
    hideTravelLoadingOverlay()
  }
}

export async function interactWithWorldEntity(
  b: AuthoritativeGuiBridge,
  query: string,
): Promise<{
  ok: boolean
  action?: string
  targetId?: string
  name?: string
  targetMapId?: string
  items?: string[]
  dialoguePath?: string
  error?: string
}> {
  const q = query.trim()
  if (!q) return { ok: false, error: 'Expected target query or entity sourcePath' }
  const qLower = q.toLowerCase()
  const clientAny = b.client as unknown as {
    player?: { base?: { location?: { x: number; y: number } } }
    map?: { id?: string; name?: string; getActiveSectors?: () => ReadonlyArray<{ entities?: Map<string, unknown> }> }
    world?: { entityManager?: { entities?: Map<string, unknown> } }
    movePlayerTo?: (dest: [number, number]) => Promise<unknown>
    getInteractionTarget?: (id: string) => { id: string; kind?: string; usable?: boolean } | undefined
  }
  const entities = clientAny.world?.entityManager?.entities
  b.syncStoryDrivenWorldEntities()
  let found: Record<string, unknown> | null = null
  let bestDist = Infinity
  const pSearch = clientAny.player?.base?.location
    ? ([Math.round(clientAny.player.base.location.x), Math.round(clientAny.player.base.location.y)] as const)
    : ([0, 0] as const)
  if (entities && typeof entities.values === 'function') {
    const activeSectors = clientAny.map?.getActiveSectors?.() ?? []
    const activeEntityGroups: Iterable<unknown>[] =
      activeSectors.length > 0 && activeSectors.some(s => (s?.entities?.size ?? 0) > 0)
        ? activeSectors.filter(s => s?.entities).map(s => s.entities!.values())
        : [entities.values()]
    for (const group of activeEntityGroups)
      for (const ent of group) {
        if (!ent || ent === clientAny.player) continue
        const rec = ent as Record<string, unknown>
        if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
        const base = rec.base as
          | { type?: string; location?: { x?: number; y?: number }; flags?: { has?: (f: string) => boolean } }
          | undefined
        const subTrans = b.lookupSubMapTransition(rec)
        const sp = String(rec.sourcePath ?? rec.id ?? '')
        const spLow = sp.toLowerCase()
        const isPaganScenery = PAGAN_GOD_ALTARS.some(a => a.uuids.some(u => spLow.includes(u)))
        const isInteractiveScenery =
          spLow.includes('99e92c8cb0e9') || spLow.includes('fa006f32') || spLow.includes('b5b59aa0') || isPaganScenery
        if (
          !base ||
          (base.type === 'Scenery' && !subTrans && !isInteractiveScenery) ||
          base.type === 'Wall' ||
          base.type === 'Tile'
        )
          continue
        if (base.flags?.has?.('Off') || base.flags?.has?.('Destroyed')) continue
        const disp = subTrans?.objectName ?? b.resolveEntityDisplayName(rec)
        if (sp === q || sp.toLowerCase().includes(qLower) || disp.toLowerCase().includes(qLower)) {
          const d = Math.hypot((base.location?.x ?? 0) - pSearch[0], (base.location?.y ?? 0) - pSearch[1])
          if (d < bestDist) {
            bestDist = d
            found = rec
          }
        }
      }
  }
  if (!found) {
    return { ok: false, error: `No nearby world entity matched "${q}"` }
  }
  const sourceId = String(found.sourcePath ?? found.id ?? q)
  const base = (found.base ?? {}) as {
    type?: string
    location?: { x?: number; y?: number }
    health?: { damage?: number }
    flags?: { has?: (f: string) => boolean }
  }
  const displayName = b.resolveEntityDisplayName(found)
  const tx = Math.round(base.location?.x ?? 0)
  const ty = Math.round(base.location?.y ?? 0)
  const snapLoc = (b.controller.viewModel.snapshot?.actor as { location?: readonly [number, number] } | undefined)
    ?.location
  const pLoc: readonly [number, number] = clientAny.player?.base?.location
    ? [Math.round(clientAny.player.base.location.x), Math.round(clientAny.player.base.location.y)]
    : snapLoc
      ? [snapLoc[0], snapLoc[1]]
      : [0, 0]

  const interactEpoch = b.interruptPlayerActions()
  if (Math.hypot(tx - pLoc[0], ty - pLoc[1]) > 2.2) {
    const offsets: readonly (readonly [number, number])[] = [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ]
    const reached = await b.approachWorldTile(
      offsets.map(([dx, dy]) => [tx + dx, ty + dy] as const),
      6500,
      interactEpoch,
    )
    if (!reached || b.playerActionEpoch !== interactEpoch) {
      return { ok: false, targetId: sourceId, name: displayName, error: 'Interaction interrupted' }
    }
    await new Promise(resolve => setTimeout(resolve, 120))
    if (b.playerActionEpoch !== interactEpoch) {
      return { ok: false, targetId: sourceId, name: displayName, error: 'Interaction interrupted' }
    }
  }

  const subTransition = b.lookupSubMapTransition(found)
  if (subTransition) {
    const spCheck = sourceId.toLowerCase()
    if (spCheck.includes('10528b16e724')) {
      const wearingSpectacles =
        [...b.localEquippedSlots.values()].some(
          it =>
            it.prototypeId === 2806 ||
            it.prototypeId === 8227 ||
            it.prototypeId === 8203 ||
            it.prototypeId === 8204 ||
            /spectacle|glasses|eye gear|goggle/i.test(it.label),
        ) ||
        b.dialogueGlobalFlags.get(2095) === 1 ||
        b.hasDialogueItem(2806)
      if (!wearingSpectacles) {
        b.pushLog('Solid mountain rock blocks the cliffside. Only Wheel Clan crystal lenses can pierce the illusion.')
        b.scheduleSync(0)
        return { ok: false, error: 'Wheel Clan entrance illusion unrevealed — equip Wheel Clan Spectacles first' }
      }
      b.dialogueGlobalFlags.set(2095, 1)
      b.pushLog(
        'Through the crystal lenses of the Wheel Clan Spectacles, an ancient dwarven archway shimmers into view!',
      )
    }
    if (
      (spCheck.includes('995b2fd2caa6') || spCheck.includes('16a264986042')) &&
      (b.dialogueGlobalFlags.get(1056) ?? 0) !== 1
    ) {
      b.pushLog('The carved dwarven stone wall behind the throne shows no visible handle.')
      b.scheduleSync(0)
      return {
        ok: false,
        error: 'The carved dwarven stone wall is sealed shut — persuade Randver Thunder Stone first',
      }
    }
    if (spCheck.includes('4f4cbc942e7f')) {
      const gf1098 = b.dialogueGlobalFlags.get(1098) ?? 0
      const gf1088 = b.dialogueGlobalFlags.get(1088) ?? 0
      const gf1084 = b.dialogueGlobalFlags.get(1084) ?? 0
      const allowedFirstVisit = b.knownRumorIds.has(2053) && gf1084 !== 1
      const allowedReturnVisit = gf1098 === 1 && gf1088 !== 1
      if (!allowedFirstVisit && !allowedReturnVisit) {
        b.pushLog("Princess Raven guards the threshold to the Silver Lady's sanctuary.")
        b.scheduleSync(0)
        return { ok: false, error: 'Speak with Raven first to earn an audience with the Silver Lady' }
      }
    }
    if (spCheck.includes('ae43f9d2ed8a') && (b.dialogueGlobalFlags.get(2541) ?? 0) !== 1) {
      b.pushLog("Dark Elf sentries bar the rope lift into T'sen-Ang.")
      b.scheduleSync(0)
      return {
        ok: false,
        error: "Convince the Dark Elf Guard (present the Molochean Hand Amulet) before ascending into T'sen-Ang",
      }
    }
    if (spCheck.includes('c2f688ff825b')) {
      const knowsMannoxClue =
        b.knownRumorIds.has(2072) || (b.dialogueGlobalFlags.get(2016) ?? 0) === 1 || b.hasDialogueItem(5618)
      if (!knowsMannoxClue) {
        b.pushLog('The weathered stone vault near Roseborough reveals no seam or keyhole.')
        b.scheduleSync(0)
        return {
          ok: false,
          error: "Uncover the Panarii catacomb & Gunther Willhelm clue before opening Mannox's Stone Vault",
        }
      }
      b.dialogueGlobalFlags.set(2671, 1)
      b.pushLog("Using the Glass Key and the Panarii clue, Saint Mannox's hidden vault grinds open!")
    }
    if (spCheck.includes('13c1320e') && (b.dialogueGlobalFlags.get(2527) ?? 0) !== 1) {
      b.pushLog('The arcane wards of Tulla hum softly — speak with the Tulla Gate Guard first to gain admission.')
      b.scheduleSync(0)
      return { ok: false, error: 'Speak with the Tulla Gate Guard first to gain admission into Tulla' }
    }
    if ((spCheck.includes('707ba1a90444') || spCheck.includes('9c428924b8af')) && b.retailStoryState < 21) {
      b.retailStoryState = 21
    }
    const moved = await b.transitionToSubMap(
      subTransition.targetMapId,
      subTransition.tileX,
      subTransition.tileY,
      subTransition.label,
    )
    return {
      ok: moved.ok,
      action: 'transition-submap',
      targetId: sourceId,
      name: subTransition.objectName,
      targetMapId: subTransition.targetMapId,
      ...(moved.error ? { error: moved.error } : {}),
    }
  }

  const entType = base.type ?? 'Object'
  const critter = found.critter as { deathTime?: number } | undefined
  const anim =
    (found.visual as { getCurrent?: () => { animation?: string } } | undefined)?.getCurrent?.()?.animation ?? null
  const combatStat = b.retailCombatStats.get(sourceId)
  const dead =
    anim === 'FallDown' ||
    anim === 'Death' ||
    (base.health?.damage ?? 0) >= 1000 ||
    (critter?.deathTime ?? 0) > 0 ||
    (combatStat !== undefined && combatStat.hp <= 0)
  const itemTypes = new Set([
    'Weapon',
    'Ammo',
    'Armor',
    'Gold',
    'Food',
    'Scroll',
    'Key',
    'KeyRing',
    'Keyring',
    'Written',
    'Generic',
  ])
  const inInventoryFlag = Boolean(base.flags?.has?.('Inventory'))

  if (itemTypes.has(entType) && !inInventoryFlag) {
    const nativeGround = clientAny.getInteractionTarget?.(sourceId)
    if (nativeGround?.kind === 'ground') {
      await b.client.pickupGroundItem(sourceId)
    } else {
      found.scriptOff = true
      ;(base.flags as { add?: (f: string) => void } | undefined)?.add?.('Off')
      ;(base.flags as { add?: (f: string) => void } | undefined)?.add?.('Inventory')
      const iso = (
        found.visual as
          | { classes?: { current?: { sprite?: { iso?: { visible?: boolean; eventMode?: string } } } } }
          | undefined
      )?.classes?.current?.sprite?.iso
      if (iso) {
        iso.visible = false
        iso.eventMode = 'none'
      }
      const proto = (base as { prototype?: number }).prototype
      if (entType === 'Gold' || /^gold(\s+coins?)?$/i.test(displayName)) {
        const coins = Math.max(1, (found as { gold?: { quantity?: number } }).gold?.quantity ?? 1)
        playWorldSfx(b, 'sfx:gold', [tx, ty])
        await b.dispatchGameplay('adjust-gold', { delta: coins })
        b.pushLog(`Picked up ${coins} gold coins.`)
        b.scheduleSync(0)
        return { ok: true, action: 'pickup-gold', targetId: sourceId, name: `${coins} Gold Coins` }
      }
      if (!b.lootedRetailItems.some(i => i.id === sourceId)) {
        b.lootedRetailItems.push({
          id: sourceId,
          label: displayName,
          quantity: 1,
          type: entType,
          ...(proto !== undefined ? { prototypeId: proto } : {}),
        })
      }
      playWorldSfx(b, 'sfx:item-pickup', [tx, ty])
    }
    if (sourceId.includes('FECE330C') || displayName.toLowerCase().includes("gorad's note")) {
      b.dialogueGlobalFlags.set(2744, 1)
    }
    if (sourceId.includes('3DE88D4C') || displayName.toLowerCase().includes('pelojian')) {
      b.dialogueGlobalFlags.set(2552, 1)
      b.syncStoryDrivenWorldEntities()
    }
    if (sourceId.includes('CFD5ED68') || displayName.toLowerCase().includes('vendigroth device')) {
      if (b.retailStoryState < 19) b.retailStoryState = 19
      if ((b.retailQuestStates.get(1028) ?? 0) < 2) {
        b.retailQuestStates.set(1028, 2)
        void b.dispatchGameplay('update-shared-quest', { questId: 'quest-1028', status: 'accepted' })
      }
      b.discoveredAreaIds.add(13)
      b.discoveredAreaIds.add(14)
      b.syncStoryDrivenWorldEntities()
    }
    if (sourceId.includes('6B6F22E4') || displayName.toLowerCase().includes('falchion')) {
      if (b.retailStoryState < 23) b.retailStoryState = 23
      b.dialogueGlobalFlags.set(2675, 1)
      b.syncStoryDrivenWorldEntities()
    }
    if (sourceId.includes('A7A20E8D') || displayName.toLowerCase().includes('horror among')) {
      if (b.retailStoryState < 14) b.retailStoryState = 14
      b.knownRumorIds.add(2005)
      b.knownRumorIds.add(2001)
      for (const qDone of [1020, 1022]) {
        b.advanceRetailQuest(qDone, 4)
      }
      b.discoveredAreaIds.add(16)
    }
    b.pushLog(`Picked up ${displayName}.`)
    b.scheduleSync(0)
    return { ok: true, action: 'pickup-ground-item', targetId: sourceId, name: displayName }
  }

  if (entType === 'Portal') {
    const wasOpen = found.portalOpen === true
    if (!wasOpen) {
      await detonateArmedWorldTrapIfPresent(b, found, sourceId, displayName, [tx, ty])
    }
    const curMapIdForPortal = String(clientAny.map?.id ?? '')
    const jumpMap = await ensureRetailJumpPointsLoaded()
    const nearJump = (jumpMap?.get(curMapIdForPortal) ?? []).find(
      jp => Math.hypot(jp.location[0] - tx, jp.location[1] - ty) <= 3.2,
    )
    if (nearJump) {
      const destMapName =
        nearJump.destinationRuntimeMapId < 0
          ? curMapIdForPortal
          : resolveRetailMapNameByNumericIdSync(nearJump.destinationRuntimeMapId, curMapIdForPortal)
      const jRes = await b.transitionToSubMap(
        destMapName,
        nearJump.destinationLocation[0],
        nearJump.destinationLocation[1],
        destMapName,
      )
      return {
        ok: jRes.ok,
        action: 'jump-point-transition',
        targetId: sourceId,
        name: displayName,
        targetMapId: destMapName,
      }
    }
    const useScr = await triggerEntityScript(b, found, sourceId, displayName, 'Use')
    if (useScr?.teleported || useScr?.flowResult === 'skip-default') {
      return {
        ok: true,
        action: useScr.teleported ? 'script-teleport' : 'script-use',
        targetId: sourceId,
        name: displayName,
      }
    }
    const toggled = await b.toggleWorldPortal(sourceId)
    return {
      ok: toggled.ok,
      action: !toggled.ok ? 'door-locked' : toggled.open ? 'open-door' : 'close-door',
      targetId: sourceId,
      name: displayName,
      ...(toggled.error ? { error: toggled.error } : {}),
    }
  }
  if (entType === 'Scenery') {
    const useScr = await triggerEntityScript(b, found, sourceId, displayName, 'Use')
    if (useScr?.teleported || (useScr && useScr.effectsCount > 0)) {
      return {
        ok: true,
        action: useScr.teleported ? 'script-teleport' : 'script-use',
        targetId: sourceId,
        name: displayName,
      }
    }
  }

  if (sourceId.toLowerCase().includes('99e92c8cb0e9') && b.retailStoryState >= 4) {
    await b.openRetailDialogue('dialogue/01168pillaroftruthstory.json', 'Pillar of Truth', 63, 1, sourceId, null)
    return {
      ok: true,
      action: 'talk-retail-dlg',
      targetId: sourceId,
      name: 'Pillar of Truth',
      dialoguePath: 'dialogue/01168pillaroftruthstory.json',
    }
  }

  if (sourceId.toLowerCase().includes('fa006f32')) {
    b.dialogueGlobalFlags.set(2528, 1)
    b.knownRumorIds.add(2200)
    b.pushLog("Studied Pelojian's Mural of Enlightenment — the four outer arcane sigils converge upon the Wanderer!")
    b.openWrittenDocument({
      title: 'The Mural of Enlightenment — Tulla',
      kind: 'book',
      pages: [
        "THE MURAL OF ENLIGHTENMENT\n\nPainted by Pelojian, founder of Tulla, across the marble wall of the Great Hall. Four luminous arcane seals — Phantasm, Divination, Nature, and Temporal — spiral inward toward a solitary silver chalice above Pelojian's Pool.\n\nThose who wear Pelojian's Amulet and trace his four canti in the courtyard may commune with his waiting spirit.",
      ],
    })
    return { ok: true, action: 'inspect-mural', targetId: sourceId, name: 'Mural of Enlightenment' }
  }

  if (sourceId.toLowerCase().includes('b5b59aa0')) {
    if (!b.hasDialogueItem(3619)) {
      b.lootedRetailItems.push({
        id: 'dlg-item-3619',
        label: "Dragon's Blood",
        quantity: 1,
        type: 'Food',
        prototypeId: 3619,
      })
      b.pushLog("Filled a crystal flask from the simmering Dragon Pool — acquired Dragon's Blood!")
    } else {
      b.pushLog("You already carry a flask of Dragon's Blood from the pool.")
    }
    b.scheduleSync(0)
    return {
      ok: true,
      action: 'collect-dragons-blood',
      targetId: sourceId,
      name: 'The Dragon Pool',
      items: ["Dragon's Blood"],
    }
  }

  const matchedAltar = PAGAN_GOD_ALTARS.find(a => a.uuids.some(u => sourceId.toLowerCase().includes(u)))
  if (matchedAltar) {
    return await b.offerAtPaganAltar(matchedAltar, sourceId)
  }

  const isPelojianSpirit = sourceId.includes('F5B47B99') || sourceId.includes('8630A5FE')
  if (
    entType === 'Npc' &&
    (!dead || isPelojianSpirit || (sourceId.includes('EA78AF98') && b.dialogueGlobalFlags.get(2345) === 1))
  ) {
    if (!isPelojianSpirit && !dead && isWorldNpcCurrentlyHostile(b, found, sourceId)) {
      const atkRes = await b.attackWorldEntity(sourceId)
      return {
        ok: atkRes.ok,
        action: 'attack-hostile-npc',
        targetId: sourceId,
        name: displayName,
        ...(atkRes.error ? { error: atkRes.error } : {}),
      }
    }
    b.controller.setSelectedTarget({
      id: sourceId,
      name: displayName,
      kind: 'npc',
      hp: 24,
      maxHp: 24,
      hostile: false,
      corpseId: null,
    })
    const snap = b.controller.viewModel.snapshot as { mapId?: string } | null | undefined
    const mapName = snap?.mapId || clientAny.map?.id || clientAny.map?.name || ''
    const binding = b.lookupEntityDialogueBinding(sourceId)
    let dlgPath = binding?.dialoguePath ?? b.resolveNpcDialoguePath(mapName, sourceId, displayName)
    if (isPelojianSpirit && !dlgPath) {
      dlgPath = 'dialogue/01921pelojian.json'
    }
    if (
      (sourceId.includes('E505FDAE') || dlgPath === 'dialogue/01937batesbeforess2.json') &&
      (b.retailStoryState >= 2 || b.dialogueGlobalFlags.get(1022) === 1 || b.dialogueGlobalFlags.get(1024) === 1)
    ) {
      dlgPath = 'dialogue/01047gilbertbatesdialogue.json'
    }
    if (dlgPath) {
      void triggerEntityScript(b, found, sourceId, displayName, 'Talk')
      await b.openRetailDialogue(dlgPath, displayName, 63, 1, sourceId, binding?.nameIndex ?? null)
      return { ok: true, action: 'talk-retail-dlg', targetId: sourceId, name: displayName, dialoguePath: dlgPath }
    }
    const nativeTarget = clientAny.getInteractionTarget?.(sourceId)
    if (nativeTarget?.kind === 'conversation') {
      await b.client.beginConversation(sourceId)
      return { ok: true, action: 'talk-authority', targetId: sourceId, name: displayName }
    }
    const lore = getLoadedArchiveLoreSync()
    const areaName =
      b.retailGameAreas[String(b.currentOverlandAreaId)]?.name ?? String(clientAny.map?.id ?? 'Shrouded Hills')
    const rumor = resolveArchiveTownRumor(areaName, b.knownRumorIds, lore)
    if (rumor) {
      b.knownRumorIds.add(rumor.id)
      if (!b.recordedRumors.includes(rumor.text)) {
        b.recordedRumors.push(rumor.text)
      }
      spawnFloatingCombatText(b, tx, ty, `"${rumor.text.slice(0, 56)}${rumor.text.length > 56 ? '…' : ''}"`, 'status')
      b.pushLog(`${displayName}: "${rumor.text}" (Rumor recorded in Logbook!)`)
      b.scheduleSync(0)
      return { ok: true, action: 'talk-generic-rumor', targetId: sourceId, name: displayName, items: [rumor.text] }
    }
    b.scheduleSync(0)
    return { ok: true, action: 'inspect-npc', targetId: sourceId, name: displayName }
  }

  if ((entType === 'Npc' && dead) || entType === 'Container') {
    if (entType === 'Container') {
      const lockCheck = checkWorldEntityLock(b, found, sourceId, displayName)
      if (lockCheck.locked) {
        playWorldSfx(b, resolveArchiveContainerSfxCue(displayName, 'locked') ?? 'sfx:chest-locked', [tx, ty])
        b.pushLog(lockCheck.reason ?? `${displayName} is locked.`)
        b.scheduleSync(0)
        return {
          ok: false,
          action: 'locked-container',
          targetId: sourceId,
          name: displayName,
          error: lockCheck.reason ?? `${displayName} is locked.`,
        }
      }
      await detonateArmedWorldTrapIfPresent(b, found, sourceId, displayName, [tx, ty])
      playWorldSfx(b, resolveArchiveContainerSfxCue(displayName, 'open') ?? 'sfx:chest-open', [tx, ty])
      void triggerEntityScript(b, found, sourceId, displayName, 'Use')
    }
    if (sourceId.includes('A5D6A2F7')) {
      b.dialogueGlobalFlags.set(2016, 1)
      b.dialogueGlobalFlags.set(2096, 1)
      b.knownRumorIds.add(2003)
      b.pushLog(
        'Inside the lid of the sarcophagus, a broken ring and the word "Roseborough" are scrawled in dried blood — and the skeleton is missing a finger!',
      )
    } else if (sourceId.includes('BC3A4280')) {
      b.dialogueGlobalFlags.set(2017, 1)
    } else if (sourceId.includes('BC3A427E')) {
      b.dialogueGlobalFlags.set(2018, 1)
    } else if (sourceId.includes('BC3A427F')) {
      b.dialogueGlobalFlags.set(2019, 1)
    }
    const lootItems = b.buildRetailEntityLoot(found, sourceId)
    b.activeRetailLootSourceId = sourceId
    b.controller.setSelectedTarget({
      id: sourceId,
      name: displayName,
      kind: dead ? 'corpse' : 'container',
      hp: 0,
      maxHp: 0,
      hostile: false,
      corpseId: dead ? sourceId : null,
    })
    b.applyContainerInteraction({
      targetId: sourceId,
      kind: dead ? 'corpse' : 'container',
      status: 'completed',
      message: displayName,
      inspected: true,
      canTake: true,
      canPut: !dead,
      items: lootItems,
    })
    return {
      ok: true,
      action: dead ? 'loot-corpse' : 'loot-container',
      targetId: sourceId,
      name: displayName,
      items: lootItems.map(i => i.label),
    }
  }

  const nativeTarget = clientAny.getInteractionTarget?.(sourceId)
  if (nativeTarget && nativeTarget.usable !== false) {
    b.activeRetailLootSourceId = null
    await b.client.useTarget(sourceId)
    return { ok: true, action: 'use-authority-target', targetId: sourceId, name: displayName }
  }

  if (['Generic', 'Weapon', 'Armor', 'Key', 'Food', 'Scroll', 'Gold', 'Ammo'].includes(entType)) {
    const clientGround = (b.client as unknown as { groundTargets?: readonly { id: string }[] }).groundTargets ?? []
    const groundMatch = clientGround.find(g => g.id === sourceId)
    if (groundMatch && typeof b.client.pickupGroundItem === 'function') {
      await b.client.pickupGroundItem(sourceId)
      return { ok: true, action: 'pickup-ground-item', targetId: sourceId, name: displayName }
    }
    const fBase = found.base as
      | { flags?: { add?: (f: string) => void }; prototype?: number; location?: unknown }
      | undefined
    fBase?.flags?.add?.('Inventory')
    fBase?.flags?.add?.('Off')
    const fSprite = (
      found.visual as { classes?: { current?: { sprite?: { iso?: { visible?: boolean } } } } } | undefined
    )?.classes?.current?.sprite
    if (fSprite?.iso) fSprite.iso.visible = false
    const cMap = (
      b.client as unknown as {
        map?: {
          getSectorFromLocation?: (loc: unknown) => {
            getTileFromLocation?: (loc: unknown) => unknown
            removeEntityFromTile?: (tile: unknown, ent: unknown) => void
          } | null
        }
      }
    ).map
    if (fBase?.location && cMap?.getSectorFromLocation) {
      const sec = cMap.getSectorFromLocation(fBase.location)
      const tile = sec?.getTileFromLocation?.(fBase.location)
      if (tile) sec?.removeEntityFromTile?.(tile, found)
    }
    if (!b.lootedRetailItems.some(i => i.id === sourceId)) {
      b.lootedRetailItems.push({
        id: sourceId,
        label: displayName,
        quantity: 1,
        type: entType,
        ...(typeof fBase?.prototype === 'number' ? { prototypeId: fBase.prototype } : {}),
      })
    }
    b.pushLog(`Picked up ${displayName}.`)
    b.scheduleSync(0)
    return { ok: true, action: 'pickup-retail-item', targetId: sourceId, name: displayName }
  }

  await b.client.useTarget(sourceId)
  return { ok: true, action: 'use-target', targetId: sourceId, name: displayName }
}
