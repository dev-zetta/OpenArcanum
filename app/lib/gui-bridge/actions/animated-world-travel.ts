// SPDX-License-Identifier: GPL-3.0-or-later
import type { AuthoritativeGuiBridge } from '../../authoritative-gui-bridge'
import type { ActiveOverlandEncounter, ActiveOverlandJourney, WorldMapWaypoint } from '../types'
import { hideTravelLoadingOverlay, showTravelLoadingOverlay, updateTravelLoadingOverlay } from './travel-loading-overlay'
import { getActiveModdableRules } from '@openarcanum/agate/browser'
import { buildActiveOverlandEncounterSpec, rollOracleOverlandEncounter } from './oracle-quest-progression'
import { evaluateOracleOverlandTravel } from './oracle-travel-sleep-rules'

const activeJourneyTimers = new WeakMap<AuthoritativeGuiBridge, number>()

export function cancelActiveJourneyRaf(b: AuthoritativeGuiBridge): void {
  const id = activeJourneyTimers.get(b)
  if (id !== undefined && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(id)
  }
  activeJourneyTimers.delete(b)
}

export function revealWorldCell(b: AuthoritativeGuiBridge, w: number, s: number): void {
  const gx = Math.max(0, Math.min(50, Math.round(w / 40)))
  const gy = Math.max(0, Math.min(50, Math.round(s / 40)))
  b.revealedWorldCells.add(`${gx}:${gy}`)
}

export function resolveCurrentWorldCoords(b: AuthoritativeGuiBridge): readonly [number, number] {
  const clientAny = b.client as unknown as {
    map?: { id?: string }
    player?: { base?: { location?: { x: number; y: number } } }
  }
  const loc = clientAny.player?.base?.location
  if (clientAny.map?.id === 'Arcanum1-024-fixed' && loc && Number.isFinite(loc.x) && Number.isFinite(loc.y)) {
    const w = Math.max(0, Math.min(2000, Math.round(loc.y / 64)))
    const s = Math.max(0, Math.min(2000, Math.round(loc.x / 64)))
    return [w, s]
  }
  const curArea = b.retailGameAreas[String(b.currentOverlandAreaId)]
  if (curArea) {
    return [Math.round(curArea.tile[1] / 64), Math.round(curArea.tile[0] / 64)]
  }
  return [1453, 1292]
}

export function plotWorldMapWaypoint(b: AuthoritativeGuiBridge, wp: WorldMapWaypoint, append: boolean): void {
  if (b.activeOverlandJourney) return
  const clamped: WorldMapWaypoint = {
    w: Math.max(10, Math.min(1990, Math.round(wp.w))),
    s: Math.max(10, Math.min(1990, Math.round(wp.s))),
    ...(wp.label ? { label: wp.label } : {}),
    ...(wp.areaId !== undefined ? { areaId: wp.areaId } : {}),
  }
  if (append && b.plottedWaypoints.length < 8) {
    b.plottedWaypoints.push(clamped)
  } else {
    b.plottedWaypoints.length = 0
    b.plottedWaypoints.push(clamped)
  }
  b.selectedDestinationId = clamped.areaId !== undefined ? `area:${clamped.areaId}` : `wild:${clamped.w},${clamped.s}`
  b.scheduleSync(0)
}

export function clearWorldMapWaypoints(b: AuthoritativeGuiBridge): void {
  if (b.activeOverlandJourney) return
  b.plottedWaypoints.length = 0
  b.selectedDestinationId = null
  b.scheduleSync(0)
}

export function popWorldMapWaypoint(b: AuthoritativeGuiBridge): void {
  if (b.activeOverlandJourney) return
  b.plottedWaypoints.pop()
  const last = b.plottedWaypoints[b.plottedWaypoints.length - 1]
  b.selectedDestinationId = last
    ? last.areaId !== undefined
      ? `area:${last.areaId}`
      : `wild:${last.w},${last.s}`
    : null
  b.scheduleSync(0)
}

/** Drops the party directly into the live `Arcanum1-024-fixed` wilderness tile matching (w, s). */
export async function dropPartyAtWorldCoords(
  b: AuthoritativeGuiBridge,
  w: number,
  s: number,
  label: string,
  travelHours = 4,
): Promise<{ ok: boolean; destinationTile: readonly [number, number]; name: string }> {
  const tileX = Math.max(64, Math.min(127900, Math.round(s * 64)))
  const tileY = Math.max(64, Math.min(127900, Math.round(w * 64)))
  const destTile: readonly [number, number] = [tileX, tileY]
  revealWorldCell(b, w, s)

  await showTravelLoadingOverlay({
    mode: 'overland',
    destName: label,
    coordsLabel: `${Math.round(w)} W, ${Math.round(s)} S`,
    statusText: 'Streaming wilderness sector...',
    progressPct: 30,
  })
  try {

  const clientAny = b.client as unknown as {
    map?: {
      id?: string
      objectGroup?: unknown
      streamToLocation?: (loc: unknown) => Promise<void>
      ensureLocationLoaded?: (loc: unknown) => Promise<void>
      relocateEntityToStreamedTile?: (ent: unknown, prev: unknown, next: unknown) => void
    }
    scene?: {
      addMap?: (map: unknown) => Promise<void>
      sortGroup?: (group: unknown) => void
      setCameraLocation?: (loc: unknown) => void
      renderer?: { clearViewportCulling?: () => void }
    }
    player?: {
      base?: { location?: { x: number; y: number; set?: (xy: [number, number]) => void; constructor: new (xy: readonly [number, number]) => unknown }; offset?: unknown }
      visual?: { classes?: { current?: { sprite?: { addToScene?: (t: unknown, x: number, y: number, z: number, o: unknown) => void; setPosition?: (x: number, y: number) => void; iso?: { visible?: boolean } } } } }
    }
    authorityLastPath?: unknown
    updateAuthorityPresentation?: () => void
  }

  if (clientAny.map?.id && clientAny.map.id !== 'Arcanum1-024-fixed') {
    await b.transitionToSubMap('Arcanum1-024-fixed', tileX, tileY, label)
  } else {
    const LocCtor = clientAny.player?.base?.location?.constructor
    if (LocCtor && clientAny.map && clientAny.scene) {
      const destLoc = new LocCtor(destTile)
      if (typeof clientAny.map.streamToLocation === 'function') {
        await clientAny.map.streamToLocation(destLoc)
      } else {
        await clientAny.map.ensureLocationLoaded?.(destLoc)
      }
      updateTravelLoadingOverlay('Hydrating wilderness terrain...', 70)
      await clientAny.scene.addMap?.(clientAny.map)
      clientAny.authorityLastPath = null
      const pBaseLoc = clientAny.player?.base?.location
      const prevLoc = pBaseLoc ? new LocCtor([Math.round(pBaseLoc.x), Math.round(pBaseLoc.y)]) : destLoc
      if (typeof clientAny.map.relocateEntityToStreamedTile === 'function' && clientAny.player) {
        clientAny.map.relocateEntityToStreamedTile(clientAny.player, prevLoc, destLoc)
      } else if (pBaseLoc) {
        pBaseLoc.set?.([tileX, tileY])
      }
      const pSprite = clientAny.player?.visual?.classes?.current?.sprite
      if (pSprite && clientAny.map.objectGroup) {
        if (typeof pSprite.addToScene === 'function') {
          pSprite.addToScene(clientAny.map.objectGroup, tileX * 40, tileY * 40, 0, clientAny.player?.base?.offset ?? null)
        } else {
          pSprite.setPosition?.(tileX * 40, tileY * 40)
        }
        if (pSprite.iso) pSprite.iso.visible = true
      }
      clientAny.scene.renderer?.clearViewportCulling?.()
      clientAny.updateAuthorityPresentation?.()
      if (clientAny.map.objectGroup) clientAny.scene.sortGroup?.(clientAny.map.objectGroup)
      clientAny.scene.setCameraLocation?.(destLoc)
    }
  }

  if (travelHours > 0) {
    await b
      .dispatchGameplay('rest', {
        kind: '1-hour',
        hostileWithinRange: false,
        hpHealed: 0,
        fatigueHealed: 0,
        hoursOverride: Math.max(1, Math.min(24, Math.round(travelHours))),
      })
      .catch(() => {})
  }
  b.activeOverlandEncounter = null
  b.activeOverlandJourney = null
  b.plottedWaypoints.length = 0
  b.closeAllModalWindows()
  b.recordCurrentLocalSector()
  b.syncStoryDrivenWorldEntities()
  b.syncFollowerPositions(destTile)
  b.pushLog(`Stopped in the wilderness at ${label} (${Math.round(w)} W, ${Math.round(s)} S, +${Math.round(travelHours)}h).`)
  b.scheduleSync(0)
  return { ok: true, destinationTile: destTile, name: label }
  } finally {
    hideTravelLoadingOverlay()
  }
}

/** Starts an authentic animated World Map journey across the plotted waypoints. */
export function startAnimatedOverlandJourney(
  b: AuthoritativeGuiBridge,
  options?: {
    readonly waypoints?: readonly WorldMapWaypoint[]
    readonly triggerEncounter?: boolean
    readonly encounterKind?: string
  },
): Promise<{
  ok: boolean
  stoppedEarly?: boolean
  encounterTriggered?: boolean
  destinationTile?: readonly [number, number]
  name?: string
  travelHours?: number
}> {
  cancelActiveJourneyRaf(b)
  const [originW, originS] = resolveCurrentWorldCoords(b)
  const originArea = b.retailGameAreas[String(b.currentOverlandAreaId)]
  const originName = originArea?.name ?? `Wilderness (${originW} W, ${originS} S)`

  const wps = options?.waypoints && options.waypoints.length > 0 ? [...options.waypoints] : [...b.plottedWaypoints]
  if (wps.length === 0) {
    return Promise.resolve({ ok: false })
  }
  const curSnap = b.controller.viewModel.snapshot
  const curMapName = String((b.client as unknown as { map?: { id?: string } }).map?.id ?? 'Arcanum1-024-fixed')
  if (Boolean(curSnap?.combat.active) || b.inCombatMusicActive) {
    b.pushLog('Cannot travel on the World Map during active combat!')
    b.scheduleSync(0)
    return Promise.resolve({ ok: false })
  }
  if (b.activeRetailDialogue || b.latestConversation?.status === 'ready') {
    b.pushLog('Cannot travel on the World Map while engaged in conversation!')
    b.scheduleSync(0)
    return Promise.resolve({ ok: false })
  }
  if (/void|kerghan/i.test(curMapName)) {
    b.pushLog(`Cannot open World Map travel from ${curMapName}!`)
    b.scheduleSync(0)
    return Promise.resolve({ ok: false })
  }
  const strength = b.getEffectiveAttribute('strength')
  const carriedWeight =
    b.getUnifiedInventoryItems().reduce((sum, it) => sum + Math.max(0, it.weight ?? 0) * Math.max(1, it.quantity ?? 1), 0) +
    b.extraCarriedStone
  const rawTileDist = Math.hypot((wps[0]!.s - originS) * 64, (wps[0]!.w - originW) * 64)
  const precheck = evaluateOracleOverlandTravel({
    mode: 'overland',
    rawTileDistance: rawTileDist,
    carriedStone: carriedWeight,
    capacityStone: strength * 500,
    currentMapId: curMapName,
    currentFatigue: b.controller.viewModel.fatigueVial.current,
    constitution: b.getEffectiveAttribute('constitution'),
    healSkillRanks: b.getEffectiveSkillState('heal').ranks,
    isPoisoned: b.poisonLevel > 0,
  })
  if (!precheck.allowed) {
    b.pushLog(precheck.reason ?? 'Cannot travel on the World Map right now!')
    b.scheduleSync(0)
    return Promise.resolve({ ok: false })
  }

  // Compute total polyline distance in World Map units
  let totalDist = 0
  let px = originW
  let py = originS
  for (const wp of wps) {
    totalDist += Math.hypot(wp.w - px, wp.s - py)
    px = wp.w
    py = wp.s
  }
  totalDist = Math.max(1, totalDist)
  const totalHours = Math.max(2, Math.min(120, Math.round(totalDist * 0.08)))
  const finalWp = wps[wps.length - 1]!
  const destArea = finalWp.areaId !== undefined ? b.retailGameAreas[String(finalWp.areaId)] : null
  const destName = destArea?.name ?? finalWp.label ?? `Wilderness (${finalWp.w} W, ${finalWp.s} S)`

  const snapActor = b.controller.viewModel.snapshot?.actor
  const prowlingRanks = b.getEffectiveSkillState('prowl').ranks
  const perception = (snapActor?.attributes.perception ?? 8) + (b.allocatedAttributeBonuses.get('perception') ?? 0)
  const equippedItems = [...b.localEquippedSlots.values()]
  const equippedPrototypeIds = equippedItems.map(it => it.prototypeId).filter((id): id is number => typeof id === 'number')
  const equippedItemLabels = equippedItems.map(it => it.label)
  const wearingMolocheanAmulet = equippedItems.some(
    it => it.prototypeId === 8179 || it.prototypeId === 2807 || /molochean/i.test(it.label),
  )
  const modDestPin = getActiveModdableRules().overlandLocationsList.find(
    loc => loc.name.toLowerCase() === destName.toLowerCase(),
  )
  const worldHour = b.controller.viewModel.snapshot?.worldClock?.hour ?? 12
  const timeOfDay: 'day' | 'night' = worldHour >= 6 && worldHour < 20 ? 'day' : 'night'
  const autoRoll =
    options?.triggerEncounter === undefined
      ? rollOracleOverlandEncounter({
          totalDistanceWorld: totalDist,
          totalHours,
          storyState: b.retailStoryState,
          heroLevel: snapActor?.level ?? 5,
          ...(modDestPin ? { biome: modDestPin.terrain } : {}),
          timeOfDay,
          prowlingRanks,
          perception,
          wearingMolocheanAmulet,
          equippedPrototypeIds,
          equippedItemLabels,
        })
      : null
  if (autoRoll?.evadedByStealth) {
    const noun = autoRoll.encounter && autoRoll.encounter.category !== 'hostile' ? 'an overland encounter' : 'a hostile patrol'
    b.pushLog(`Your scouting and stealth allowed the party to evade ${noun} along the overland trail.`)
  }
  const encKind =
    options?.encounterKind ??
    autoRoll?.encounterKind ??
    (b.retailStoryState >= 1 && !wearingMolocheanAmulet ? 'molochean' : 'wolves')
  const triggerAtFrac =
    options?.triggerEncounter === true
      ? 0.5
      : options?.triggerEncounter === false
        ? null
        : (autoRoll?.triggerFraction ?? null)
  const journey: ActiveOverlandJourney = {
    id: `journey-${Date.now()}`,
    originW,
    originS,
    originName,
    waypoints: wps,
    destName,
    destAreaId: finalWp.areaId ?? null,
    currentW: originW,
    currentS: originS,
    waypointIndex: 0,
    totalDistanceWorld: totalDist,
    traveledDistanceWorld: 0,
    totalHours,
    elapsedHours: 0,
    paused: false,
    stoppedByUser: false,
    triggerEncounterAtFraction: triggerAtFrac,
    encounterKind: encKind,
    trailHistory: [[originW, originS]],
  }
  b.activeOverlandJourney = journey
  revealWorldCell(b, originW, originS)
  b.renderWorldMap()

  return new Promise(resolve => {
    // Speed calibrated so a short hop takes ~1.4s and a cross-continent trek takes ~4.2s
    const targetDurationMs = Math.max(1400, Math.min(4400, totalDist * 4.5))
    const unitsPerMs = totalDist / targetDurationMs
    let lastTs = typeof performance !== 'undefined' ? performance.now() : Date.now()
    let lastRenderTs = 0

    const finishArrival = async () => {
      cancelActiveJourneyRaf(b)
      const destAreaId = journey.destAreaId
      b.activeOverlandJourney = null
      b.plottedWaypoints.length = 0
      if (destAreaId !== null) {
        const res = await b.travelToOverlandArea(String(destAreaId))
        resolve({
          ok: res.ok,
          destinationTile: res.destinationTile,
          name: res.name,
          travelHours: journey.totalHours,
        })
      } else {
        const res = await dropPartyAtWorldCoords(b, finalWp.w, finalWp.s, destName, journey.totalHours)
        resolve({
          ok: res.ok,
          destinationTile: res.destinationTile,
          name: res.name,
          travelHours: journey.totalHours,
        })
      }
    }

    const triggerMidRouteAmbush = () => {
      cancelActiveJourneyRaf(b)
      journey.paused = true
      const mw = Math.round(journey.currentW)
      const ms = Math.round(journey.currentS)
      const destTile: readonly [number, number] = destArea?.tile ?? [Math.round(finalWp.s * 64), Math.round(finalWp.w * 64)]
      const elapsedHrs = Math.max(1, Math.round(journey.elapsedHours))
      const curLoc = b.controller.viewModel.snapshot?.overland?.currentLocationId ?? 'loc:shrouded-hills'
      const armDestLoc = curLoc === 'loc:tarant' ? 'loc:shrouded-hills' : 'loc:tarant'
      void b
        .dispatchGameplay('overland-travel', {
          destinationId: armDestLoc,
          discoverFirst: false,
          travelHoursOverride: elapsedHrs,
          triggerEncounter: true,
          pauseForEncounter: true,
        })
        .catch(() => {})
      const encSpec: ActiveOverlandEncounter = buildActiveOverlandEncounterSpec({
        encounterKind: encKind,
        originAreaId: b.currentOverlandAreaId,
        originName,
        destAreaId: journey.destAreaId ?? b.currentOverlandAreaId,
        destName,
        destTile,
        midpointW: mw,
        midpointS: ms,
        travelHours: elapsedHrs,
      })
      b.activeOverlandEncounter = encSpec
      b.pushLog(`Overland ambush en route to ${destName}: ${encSpec.title} at (${mw} W, ${ms} S)!`)
      b.renderWorldMap()
      resolve({ ok: true, encounterTriggered: true, name: destName, travelHours: elapsedHrs })
    }

    const step = (now: number) => {
      if (b.activeOverlandJourney !== journey) {
        resolve({ ok: false, stoppedEarly: true })
        return
      }
      if (journey.stoppedByUser) {
        cancelActiveJourneyRaf(b)
        const sw = Math.round(journey.currentW)
        const ss = Math.round(journey.currentS)
        const hoursSpent = Math.max(1, Math.round(journey.elapsedHours))
        void dropPartyAtWorldCoords(b, sw, ss, `Wilderness (${sw} W, ${ss} S)`, hoursSpent).then(res => {
          resolve({ ok: res.ok, stoppedEarly: true, destinationTile: res.destinationTile, name: res.name, travelHours: hoursSpent })
        })
        return
      }
      if (journey.paused) return

      const dt = Math.min(80, Math.max(0, now - lastTs))
      lastTs = now
      let remaining = dt * unitsPerMs

      while (remaining > 0 && journey.waypointIndex < journey.waypoints.length) {
        const target = journey.waypoints[journey.waypointIndex]!
        const dx = target.w - journey.currentW
        const dy = target.s - journey.currentS
        const segRem = Math.hypot(dx, dy)
        if (segRem <= remaining) {
          journey.currentW = target.w
          journey.currentS = target.s
          journey.traveledDistanceWorld += segRem
          remaining -= segRem
          journey.waypointIndex++
        } else {
          journey.currentW += (dx / segRem) * remaining
          journey.currentS += (dy / segRem) * remaining
          journey.traveledDistanceWorld += remaining
          remaining = 0
        }
      }

      const frac = Math.min(1, journey.traveledDistanceWorld / journey.totalDistanceWorld)
      journey.elapsedHours = frac * journey.totalHours
      revealWorldCell(b, journey.currentW, journey.currentS)

      const prevPt = journey.trailHistory[journey.trailHistory.length - 1]
      if (!prevPt || Math.hypot(journey.currentW - prevPt[0], journey.currentS - prevPt[1]) >= 14) {
        journey.trailHistory.push([Math.round(journey.currentW), Math.round(journey.currentS)])
      }

      if (journey.triggerEncounterAtFraction !== null && frac >= journey.triggerEncounterAtFraction) {
        journey.triggerEncounterAtFraction = null
        triggerMidRouteAmbush()
        return
      }

      if (journey.waypointIndex >= journey.waypoints.length || frac >= 1) {
        b.renderWorldMap()
        void finishArrival()
        return
      }

      if (now - lastRenderTs >= 45) {
        lastRenderTs = now
        b.renderWorldMap()
      }
      activeJourneyTimers.set(b, requestAnimationFrame(step))
    }

    if (typeof requestAnimationFrame === 'function') {
      activeJourneyTimers.set(b, requestAnimationFrame(step))
    } else {
      void finishArrival()
    }
  })
}

export function stopOverlandJourney(b: AuthoritativeGuiBridge): boolean {
  if (!b.activeOverlandJourney) return false
  b.activeOverlandJourney.stoppedByUser = true
  return true
}
