// SPDX-License-Identifier: GPL-3.0-or-later
import type { ArcanumHudController } from '@openarcanum/agate/browser'
import type GuiButton from '../../../pods/components/gui-button/component'
import type { GameClient, TravelState } from '../../../types/runtime'
import type { SubMapTransition } from '../data/submap-transitions'
import { ensureOverlayHost, escapeHtml } from '../dom-helpers'
import type {
  ActiveOverlandEncounter,
  ActiveOverlandJourney,
  CustomMapNote,
  SelectedHeroIdentity,
  WorldMapWaypoint,
} from '../types'

export interface MapRendererHost {
  readonly client: GameClient
  readonly controller: ArcanumHudController
  readonly latestTravel: TravelState | null
  readonly heroIdentity: SelectedHeroIdentity
  readonly activeOverlandEncounter: ActiveOverlandEncounter | null
  readonly activeOverlandJourney: ActiveOverlandJourney | null
  readonly plottedWaypoints: readonly WorldMapWaypoint[]
  readonly revealedWorldCells: ReadonlySet<string>
  readonly currentOverlandAreaId: number
  readonly customMapNotes: readonly CustomMapNote[]
  readonly discoveredAreaIds: ReadonlySet<number>
  readonly mapViewMode: 'world' | 'local'
  readonly mapZoomMode: 'zoomed' | 'whole'
  readonly recruitedFollowerEntities: ReadonlyMap<string, unknown>
  readonly retailGameAreas: Record<
    string,
    {
      readonly id: number
      readonly name: string
      readonly description: string
      readonly tile: readonly [number, number]
      readonly labelOffset: readonly [number, number]
    }
  >
  readonly visitedLocalSectors: ReadonlySet<string>
  readonly state: {
    isDraggingMap: boolean
    mapDragStart: [number, number]
    mapPanX: number
    mapPanY: number
    selectedDestinationId: string | null
    localMapRadiusTiles: number
  }
  readonly addMapNote: (title: string, text?: string) => unknown
  readonly bookFastTravelTicket: (routeOrDest: string, preferredKind?: 'train' | 'ship') => Promise<unknown>
  readonly closeAllModalWindows: () => void
  readonly deleteMapNote: (noteId: string) => void
  readonly getAvailableFastTravelRoutesForCurrentHub: () => readonly {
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
  }[]
  readonly interactWithWorldEntity: (targetQuery: string) => Promise<unknown>
  readonly lookupSubMapTransition: (ent: unknown) => SubMapTransition | null
  readonly recordCurrentLocalSector: () => void
  readonly resolveEntityDisplayName: (ent: unknown) => string
  readonly resolveOverlandEncounter: (choice?: 'fight' | 'evade' | 'bribe' | 'drop-wilderness') => Promise<unknown>
  readonly scheduleSync: (delayMs?: number) => void
  readonly setMapViewMode: (mode: 'world' | 'local') => void
  readonly travelToOverlandArea: (
    areaName: string,
    options?: {
      readonly plotOnly?: boolean
      readonly triggerEncounter?: boolean
      readonly encounterKind?: string
    },
  ) => Promise<unknown>
  readonly plotWorldMapWaypoint: (wp: WorldMapWaypoint, append?: boolean) => void
  readonly clearWorldMapWaypoints: () => void
  readonly popWorldMapWaypoint: () => void
  readonly startAnimatedOverlandJourney: (options?: {
    readonly waypoints?: readonly WorldMapWaypoint[]
    readonly triggerEncounter?: boolean
    readonly encounterKind?: string
  }) => Promise<unknown>
  readonly stopOverlandJourney: () => boolean
}

export function renderWorldMapModal(ctx: MapRendererHost): void {
  const mapWin = ctx.client.guiManager.findWidget('mapWin')
  if (!mapWin) return
  ctx.recordCurrentLocalSector()
  mapWin.element?.setAttribute('data-arcanum-window', 'overland')
  mapWin.element?.setAttribute('data-map-mode', ctx.mapViewMode)

  ;(ctx.client.guiManager.findWidget('mapWin.zoomBtn') as GuiButton | undefined)?.setActiveState(
    ctx.mapViewMode === 'world' && ctx.mapZoomMode === 'zoomed',
  )
  ;(ctx.client.guiManager.findWidget('mapWin.wholeBtn') as GuiButton | undefined)?.setActiveState(
    ctx.mapViewMode === 'world' && ctx.mapZoomMode === 'whole',
  )
  ;(ctx.client.guiManager.findWidget('mapWin.navBtn') as GuiButton | undefined)?.setActiveState(
    ctx.mapViewMode === 'local',
  )

  const host = ensureOverlayHost(mapWin, 'overland-pins', { left: 150, top: 11, width: 501, height: 365 })
  const coordHost = ensureOverlayHost(mapWin, 'map-coords', { left: 672, top: 159, width: 92, height: 54 })
  if (!host) return

  if (ctx.mapViewMode === 'local') {
    ;(ctx.client.guiManager.findWidget('mapWin.travelBtn') as GuiButton | undefined)?.setActiveState(false)
    renderLocalTownMap(ctx, host, coordHost)
    return
  }

  const snap = ctx.controller.viewModel.snapshot
  const baseLocations = snap?.overland.availableLocations ?? []
  const discoveredRetailPins = [...ctx.discoveredAreaIds]
    .map(id => ctx.retailGameAreas[String(id)])
    .filter((a): a is NonNullable<typeof a> => Boolean(a))
    .map(a => ({
      id: `area:${a.id}`,
      name: a.name,
      w: Math.round(a.tile[1] / 64),
      s: Math.round(a.tile[0] / 64),
    }))
  const hasRetailAreas = Object.keys(ctx.retailGameAreas).length > 0
  const locations =
    hasRetailAreas && discoveredRetailPins.length > 0
      ? discoveredRetailPins
      : baseLocations.map(bl => ({
          id: bl.id,
          name: bl.name,
          w: undefined as number | undefined,
          s: undefined as number | undefined,
        }))
  const hubFastTravelRoutes = ctx.getAvailableFastTravelRoutesForCurrentHub()
  const routes = hasRetailAreas ? [] : (snap?.fastTravel?.routes ?? [])
  const exits = ctx.latestTravel?.targets ?? []

  const WORLD_COORDS: Readonly<Record<string, readonly [number, number]>> = {
    'crash-site': [1453, 1292],
    'shrouded-hills': [1409, 1317],
    dernholm: [1235, 1652],
    'black-root': [1097, 1441],
    tarant: [972, 1029],
    ashbury: [505, 978],
    caladon: [1605, 1829],
    'wheel-clan': [954, 666],
    quintarra: [1547, 658],
    'isle-of-despair': [1760, 1215],
    'tsen-ang': [1506, 297],
    vendigroth: [307, 588],
    'vendigroth-wastes': [307, 588],
    'the-void': [1000, 1000],
    void: [1000, 1000],
  }
  const resolveWorldCoord = (
    id: string,
    explicitW?: number,
    explicitS?: number,
  ): readonly [number, number] | undefined => {
    if (typeof explicitW === 'number' && typeof explicitS === 'number') return [explicitW, explicitS]
    if (id.startsWith('area:')) {
      const a = ctx.retailGameAreas[id.slice(5)]
      if (a) return [Math.round(a.tile[1] / 64), Math.round(a.tile[0] / 64)]
    }
    const slug = id.startsWith('loc:') ? id.slice(4) : id
    return WORLD_COORDS[slug] ?? WORLD_COORDS[id]
  }
  const toStagePx = (w: number, s: number): readonly [number, number] => {
    const mapX = 2000 - w
    const mapY = s
    const px = ctx.mapZoomMode === 'zoomed' ? mapX : Math.round(68 + (mapX / 2000) * 365)
    const py = ctx.mapZoomMode === 'zoomed' ? mapY : Math.round((mapY / 2000) * 365)
    return [px, py]
  }

  const curLocId = `area:${ctx.currentOverlandAreaId}`
  const activeLocId = ctx.state.selectedDestinationId ?? curLocId
  const [curW, curS] = resolveWorldCoord(curLocId) ?? [1453, 1292]
  const journey = ctx.activeOverlandJourney
  const plotted: readonly WorldMapWaypoint[] = journey
    ? journey.waypoints
    : ctx.plottedWaypoints.length > 0
      ? ctx.plottedWaypoints
      : activeLocId !== curLocId
        ? (() => {
            const c = resolveWorldCoord(activeLocId)
            if (!c) return []
            const areaNum = activeLocId.startsWith('area:') ? Number(activeLocId.slice(5)) : undefined
            const meta = locations.find(l => l.id === activeLocId)
            return [
              {
                w: c[0],
                s: c[1],
                ...(meta?.name ? { label: meta.name } : {}),
                ...(Number.isFinite(areaNum) ? { areaId: areaNum } : {}),
              },
            ]
          })()
        : []
  const lastPlotted = plotted[plotted.length - 1]
  const [activeW, activeS] = journey
    ? [Math.round(journey.currentW), Math.round(journey.currentS)]
    : lastPlotted
      ? [lastPlotted.w, lastPlotted.s]
      : [curW, curS]

  if (coordHost) {
    coordHost.style.pointerEvents = 'none'
    const enc = ctx.activeOverlandEncounter
    const dispW = enc ? enc.midpointW : activeW
    const dispS = enc ? enc.midpointS : activeS
    coordHost.innerHTML = `
      <div class="oa-map-coord-val" style="top:0">${dispW} W</div>
      <div class="oa-map-coord-val" style="top:30px">${dispS} S</div>`
  }

  // Multi-waypoint overland trail SVG + animated party marker + explored fog cells
  const [originPx, originPy] = toStagePx(journey ? journey.originW : curW, journey ? journey.originS : curS)
  const hasRouteSelection = plotted.length > 0 || Boolean(ctx.activeOverlandEncounter) || Boolean(journey)
  ;(ctx.client.guiManager.findWidget('mapWin.travelBtn') as GuiButton | undefined)?.setActiveState(hasRouteSelection)
  const stageW = ctx.mapZoomMode === 'zoomed' ? 2000 : 501
  const stageH = ctx.mapZoomMode === 'zoomed' ? 2000 : 365
  const revealedSvgDots: string[] = []
  for (const key of ctx.revealedWorldCells) {
    const [gx, gy] = key.split(':').map(Number)
    if (Number.isFinite(gx) && Number.isFinite(gy)) {
      const [rx, ry] = toStagePx(gx * 40, gy * 40)
      revealedSvgDots.push(`<circle cx="${rx}" cy="${ry}" r="6" fill="rgba(244,218,132,0.14)" />`)
    }
  }
  let trailSvgHtml = ''
  let waypointPinsHtml = ''
  let partyMarkerHtml = ''
  if (hasRouteSelection || revealedSvgDots.length > 0) {
    const enc = ctx.activeOverlandEncounter
    const polyPts: Array<readonly [number, number]> = [[originPx, originPy]]
    const segLines: string[] = []
    const dots: string[] = []
    for (let i = 0; i < plotted.length; i++) {
      const wp = plotted[i]!
      const [wx, wy] = toStagePx(wp.w, wp.s)
      const [prevX, prevY] = polyPts[polyPts.length - 1]!
      polyPts.push([wx, wy])
      segLines.push(
        `<line x1="${prevX}" y1="${prevY}" x2="${wx}" y2="${wy}" stroke="rgba(26,12,6,0.72)" stroke-width="4" stroke-dasharray="3 8" />`,
      )
      const dx = wx - prevX
      const dy = wy - prevY
      const distPx = Math.max(1, Math.hypot(dx, dy))
      const steps = Math.max(4, Math.min(24, Math.round(distPx / 12)))
      for (let sIdx = 1; sIdx < steps; sIdx++) {
        const t = sIdx / steps
        const bx = Math.round(prevX + dx * t)
        const by = Math.round(prevY + dy * t)
        dots.push(
          `<circle cx="${bx}" cy="${by}" r="2.3" fill="rgba(244,210,88,0.68)" stroke="#1a0d06" stroke-width="1" />`,
        )
      }
      if (plotted.length > 1 || wp.areaId === undefined) {
        waypointPinsHtml += `<div class="oa-map-wp-pin" style="left:${wx}px;top:${wy}px" title="${escapeHtml(wp.label ?? `Waypoint ${i + 1} (${wp.w} W, ${wp.s} S)`)}">${i + 1}</div>`
      }
    }
    const traversedDots: string[] = []
    if (journey) {
      for (const [tw, ts] of journey.trailHistory) {
        const [tx, ty] = toStagePx(tw, ts)
        traversedDots.push(
          `<circle cx="${tx}" cy="${ty}" r="3.2" fill="#e03422" stroke="#1a0d06" stroke-width="1" />`,
        )
      }
      const [pmx, pmy] = toStagePx(journey.currentW, journey.currentS)
      partyMarkerHtml = `<div class="oa-map-party-marker" data-oa-party-marker="true" style="left:${pmx}px;top:${pmy}px" title="Party en route (${Math.round(journey.currentW)} W, ${Math.round(journey.currentS)} S)"></div>`
    }
    const [ambPx, ambPy] = enc ? toStagePx(enc.midpointW, enc.midpointS) : [originPx, originPy]
    trailSvgHtml = `
      <svg class="oa-map-trail-svg" width="${stageW}" height="${stageH}" viewBox="0 0 ${stageW} ${stageH}">
        ${revealedSvgDots.join('')}
        ${segLines.join('')}
        ${dots.join('')}
        ${traversedDots.join('')}
        <circle cx="${originPx}" cy="${originPy}" r="5.5" fill="#46d160" stroke="#120b05" stroke-width="1.5" />
        ${enc ? `<circle cx="${ambPx}" cy="${ambPy}" r="7.5" fill="#d92218" stroke="#ffe07d" stroke-width="2" />` : ''}
      </svg>
      ${waypointPinsHtml}
      ${partyMarkerHtml}
      ${enc ? `<div class="oa-map-ambush-pin" style="left:${ambPx}px;top:${ambPy}px" title="${escapeHtml(enc.title)}">⚔</div>` : ''}`
  }

  const pinsHtml = locations
    .map((loc, idx) => {
      const [w, s] = resolveWorldCoord(loc.id, loc.w, loc.s) ?? [
        900 + (idx % 5) * 140,
        700 + Math.floor(idx / 5) * 180,
      ]
      const [px, py] = toStagePx(w, s)
      const active = activeLocId === loc.id
      const isCurrent = curLocId === loc.id
      return `<button type="button" class="oa-map-dot${active ? ' is-selected' : ''}${isCurrent ? ' is-current' : ''}" data-map-dest="${escapeHtml(loc.id)}" data-coord-w="${w}" data-coord-s="${s}" style="left:${px}px;top:${py}px" title="${escapeHtml(loc.name)} (${w} W, ${s} S)${isCurrent ? ' — Current Location' : ' — Click to Plot Trail, Double-click to Travel'}">
      <span class="oa-map-dot-pip"></span>
      <span class="oa-map-dot-label">${escapeHtml(loc.name)}</span>
    </button>`
    })
    .join('')

  const curLocMeta = locations.find(l => l.id === curLocId)
  let totalRouteDist = 0
  let rPrevW = curW
  let rPrevS = curS
  for (const wp of plotted) {
    totalRouteDist += Math.hypot(wp.w - rPrevW, wp.s - rPrevS)
    rPrevW = wp.w
    rPrevS = wp.s
  }
  const estHours = Math.max(2, Math.min(120, Math.round(totalRouteDist * 0.08) || 6))
  const destLabel =
    lastPlotted?.label ??
    (lastPlotted ? `Wilderness (${lastPlotted.w} W, ${lastPlotted.s} S)` : activeLocId.replace(/^area:|^loc:/, ''))
  const journeyPct = journey
    ? Math.min(100, Math.round((journey.traveledDistanceWorld / Math.max(1, journey.totalDistanceWorld)) * 100))
    : 0
  const routeBannerHtml =
    journey && !ctx.activeOverlandEncounter
      ? `<div class="oa-map-route-plaque" data-oa-journey-active="true">
          <span>En route to <strong>${escapeHtml(journey.destName)}</strong> · ${Math.round(journey.elapsedHours)}/${journey.totalHours}h · ${Math.round(journey.currentW)} W, ${Math.round(journey.currentS)} S</span>
          <div class="oa-map-progress-track"><div class="oa-map-progress-fill" style="width:${journeyPct}%"></div></div>
          <div class="oa-map-route-actions">
            <button type="button" class="oa-map-action-pill oa-map-action-pill--warn" data-map-stop-journey="1" title="Stop travel here and enter the wilderness sector">Stop Here</button>
          </div>
        </div>`
      : hasRouteSelection && !ctx.activeOverlandEncounter
        ? `<div class="oa-map-route-plaque">
            <span><strong>${escapeHtml(curLocMeta?.name ?? 'Origin')}</strong> → <strong>${escapeHtml(destLabel)}</strong>${plotted.length > 1 ? ` (${plotted.length} legs)` : ''} · ~${estHours}h</span>
            <div class="oa-map-route-actions">
              <button type="button" class="oa-map-action-pill" data-map-embark="0" title="Travel animatedly along plotted waypoints">Embark</button>
              <button type="button" class="oa-map-action-pill oa-map-action-pill--warn" data-map-embark="1" title="Embark with active wilderness ambush check">Road Patrol</button>
              ${plotted.length > 1 ? `<button type="button" class="oa-map-action-pill" data-map-undo-wp="1" title="Remove last waypoint">Undo</button>` : ''}
              <button type="button" class="oa-map-action-pill" data-map-clear-wp="1" title="Clear plotted route">Clear</button>
            </div>
          </div>`
        : ''

  const enc = ctx.activeOverlandEncounter
  const encounterModalHtml = enc
    ? `<div class="oa-map-encounter-modal" data-oa-overland-encounter="${escapeHtml(enc.kind)}">
        <div class="oa-map-enc-hdr">
          <span class="oa-map-enc-badge">⚔ Overland Ambush</span>
          <span class="oa-map-enc-coords">${enc.midpointW} W, ${enc.midpointS} S</span>
        </div>
        <h4 class="oa-map-enc-title">${escapeHtml(enc.title)}</h4>
        <p class="oa-map-enc-desc">${escapeHtml(enc.subtitle)}</p>
        <div class="oa-map-enc-meta">
          <span>Route: <strong>${escapeHtml(enc.originName)} → ${escapeHtml(enc.destName)}</strong></span>
          <span>Hostiles: <strong>${escapeHtml(enc.enemies.join(', '))}</strong></span>
        </div>
        <div class="oa-map-enc-btns">
          <button type="button" class="oa-map-enc-btn oa-map-enc-btn--fight" data-enc-resolve="drop-wilderness">🌲 Enter Wilderness</button>
          <button type="button" class="oa-map-enc-btn oa-map-enc-btn--fight" data-enc-resolve="fight">⚔ Quick Fight</button>
          <button type="button" class="oa-map-enc-btn" data-enc-resolve="evade">🕶 Evade</button>
          <button type="button" class="oa-map-enc-btn" data-enc-resolve="bribe">🪙 Bribe (50g)</button>
        </div>
      </div>`
    : ''

  const mapStageHtml =
    ctx.mapZoomMode === 'zoomed'
      ? `<div class="oa-map-pan-layer" style="left:${ctx.state.mapPanX}px;top:${ctx.state.mapPanY}px">
          <img class="oa-map-img oa-map-img--zoomed" src="asset://gui/sprites/worldmap.png" alt="" draggable="false" />
          ${trailSvgHtml}
          ${pinsHtml}
        </div>`
      : `<img class="oa-map-img oa-map-img--whole" src="asset://gui/sprites/worldmapwhole.png" alt="" draggable="false" />
        ${trailSvgHtml}
        ${pinsHtml}`

  host.innerHTML = `
    <div class="oa-map-canvas" style="${ctx.mapZoomMode === 'zoomed' ? 'cursor:grab' : ''}">
      ${mapStageHtml}
      ${
        hubFastTravelRoutes.length > 0 && !ctx.activeOverlandEncounter
          ? `<div class="oa-map-transit-plaque" data-arcanum-hub-transit="true">
            <span class="oa-map-transit-hdr">Chartered Transit:</span>
            <div class="oa-map-transit-chips">
              ${hubFastTravelRoutes
                .map(
                  rt =>
                    `<button type="button" class="oa-map-transit-chip${rt.bannedByMagick ? ' is-banned' : ''}" data-fast-travel-route="${escapeHtml(rt.id)}" title="${escapeHtml(rt.bannedByMagick ? `Refused by Steam Rail Conductor: Magickal Aptitude (+${snap?.actor.aptitude ?? 0}) >= +45` : `${rt.fareGold}g · ${rt.travelHours}h`)}">${escapeHtml(rt.label)}</button>`,
                )
                .join('')}
            </div>
          </div>`
          : ''
      }
      ${routeBannerHtml}
      ${encounterModalHtml}
      <div class="oa-map-routes-strip" data-arcanum-fast-travel-routes="true">
        ${exits
          .map(
            ex =>
              `<button type="button" class="oa-map-waypoint-chip" data-map-exit="${escapeHtml(ex.id)}">${escapeHtml(ex.label ?? ex.id)}</button>`,
          )
          .join('')}
        ${routes
          .map(
            rt =>
              `<button type="button" class="oa-map-waypoint-chip" data-fast-travel-route="${escapeHtml(rt.id)}" title="${rt.fareGold}g · ${rt.travelHours}h">${escapeHtml(rt.label)}</button>`,
          )
          .join('')}
      </div>
    </div>`

  const canvasEl = host.querySelector<HTMLElement>('.oa-map-canvas')
  const panLayer = host.querySelector<HTMLElement>('.oa-map-pan-layer')
  let dragMoved = false
  if (canvasEl && panLayer && ctx.mapZoomMode === 'zoomed') {
    canvasEl.onmousedown = e => {
      if ((e.target as HTMLElement).closest('button, details, summary, .oa-map-encounter-modal')) return
      dragMoved = false
      ctx.state.isDraggingMap = true
      ctx.state.mapDragStart = [e.clientX - ctx.state.mapPanX, e.clientY - ctx.state.mapPanY]
    }
    canvasEl.onmousemove = e => {
      if (!ctx.state.isDraggingMap) return
      const nx = Math.min(0, Math.max(-1499, e.clientX - ctx.state.mapDragStart[0]))
      const ny = Math.min(0, Math.max(-1635, e.clientY - ctx.state.mapDragStart[1]))
      if (Math.hypot(nx - ctx.state.mapPanX, ny - ctx.state.mapPanY) > 4) dragMoved = true
      ctx.state.mapPanX = nx
      ctx.state.mapPanY = ny
      panLayer.style.left = `${ctx.state.mapPanX}px`
      panLayer.style.top = `${ctx.state.mapPanY}px`
    }
    canvasEl.onmouseup = () => {
      ctx.state.isDraggingMap = false
    }
    canvasEl.onmouseleave = () => {
      ctx.state.isDraggingMap = false
    }
  }
  if (canvasEl) {
    canvasEl.onclick = e => {
      if (dragMoved || ctx.activeOverlandJourney || ctx.activeOverlandEncounter) return
      if ((e.target as HTMLElement).closest('button, details, summary, .oa-map-encounter-modal, .oa-map-route-plaque')) return
      const rect = canvasEl.getBoundingClientRect()
      const cssScaleX = Math.max(0.25, rect.width / Math.max(1, canvasEl.offsetWidth || 433))
      const cssScaleY = Math.max(0.25, rect.height / Math.max(1, canvasEl.offsetHeight || 365))
      const localX = (e.clientX - rect.left) / cssScaleX
      const localY = (e.clientY - rect.top) / cssScaleY
      const mapX = ctx.mapZoomMode === 'zoomed' ? localX - ctx.state.mapPanX : ((localX - 68) / 365) * 2000
      const mapY = ctx.mapZoomMode === 'zoomed' ? localY - ctx.state.mapPanY : (localY / 365) * 2000
      if (mapX < 0 || mapX > 2000 || mapY < 0 || mapY > 2000) return
      const w = Math.round(2000 - mapX)
      const s = Math.round(mapY)
      ctx.plotWorldMapWaypoint({ w, s, label: `Wilderness (${w} W, ${s} S)` }, e.shiftKey || ctx.plottedWaypoints.length > 0)
    }
  }

  host.querySelectorAll<HTMLButtonElement>('[data-map-switch-mode]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const m = btn.getAttribute('data-map-switch-mode')
      if (m === 'world' || m === 'local') ctx.setMapViewMode(m)
    }
  })
  host.querySelectorAll<HTMLButtonElement>('[data-map-stop-journey]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      ctx.stopOverlandJourney()
    }
  })
  host.querySelectorAll<HTMLButtonElement>('[data-map-undo-wp]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      ctx.popWorldMapWaypoint()
    }
  })
  host.querySelectorAll<HTMLButtonElement>('[data-map-clear-wp]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      ctx.clearWorldMapWaypoints()
    }
  })
  host.querySelectorAll<HTMLButtonElement>('[data-map-embark]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const triggerEncounter = btn.getAttribute('data-map-embark') === '1'
      if (plotted.length > 0) {
        void ctx.startAnimatedOverlandJourney({ waypoints: plotted, triggerEncounter })
      } else if (ctx.state.selectedDestinationId) {
        const cleanDest = ctx.state.selectedDestinationId.replace(/^area:/, '')
        void ctx.travelToOverlandArea(cleanDest, { triggerEncounter })
      }
    }
  })
  host.querySelectorAll<HTMLButtonElement>('[data-enc-resolve]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const strat = btn.getAttribute('data-enc-resolve')
      if (strat === 'fight' || strat === 'evade' || strat === 'bribe' || strat === 'drop-wilderness') {
        void ctx.resolveOverlandEncounter(strat)
      }
    }
  })
  host.querySelectorAll<HTMLButtonElement>('[data-map-dest]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const dest = btn.getAttribute('data-map-dest')
      if (!dest) return
      const w = Number(btn.getAttribute('data-coord-w'))
      const s = Number(btn.getAttribute('data-coord-s'))
      const areaId = dest.startsWith('area:') ? Number(dest.slice(5)) : undefined
      const label = btn.querySelector('.oa-map-dot-label')?.textContent?.trim() ?? dest
      if (Number.isFinite(w) && Number.isFinite(s)) {
        ctx.plotWorldMapWaypoint({ w, s, label, ...(Number.isFinite(areaId) ? { areaId } : {}) }, e.shiftKey)
      } else {
        ctx.state.selectedDestinationId = dest
        ctx.scheduleSync(0)
      }
    }
    btn.ondblclick = e => {
      e.stopPropagation()
      const dest = btn.getAttribute('data-map-dest')
      if (!dest) return
      const w = Number(btn.getAttribute('data-coord-w'))
      const s = Number(btn.getAttribute('data-coord-s'))
      const areaId = dest.startsWith('area:') ? Number(dest.slice(5)) : undefined
      const label = btn.querySelector('.oa-map-dot-label')?.textContent?.trim() ?? dest
      if (Number.isFinite(w) && Number.isFinite(s)) {
        void ctx.startAnimatedOverlandJourney({
          waypoints: [{ w, s, label, ...(Number.isFinite(areaId) ? { areaId } : {}) }],
        })
      } else {
        void ctx.travelToOverlandArea(dest.replace(/^area:/, ''))
      }
    }
  })
  host.querySelectorAll<HTMLButtonElement>('[data-map-exit]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const exitId = btn.getAttribute('data-map-exit')
      if (exitId) {
        ctx.closeAllModalWindows()
        void ctx.client.travelToExit(exitId)
      }
    }
  })
  host.querySelectorAll<HTMLButtonElement>('[data-fast-travel-route]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const routeId = btn.getAttribute('data-fast-travel-route')
      if (routeId) void ctx.bookFastTravelTicket(routeId)
    }
  })
}

interface LoadedTownmapManifestRow {
  readonly townName: string
  readonly slug: string
  readonly metadataFile: string
  readonly imageFile: string | null
  readonly imageWidth: number
  readonly imageHeight: number
  readonly populatedCellCount: number
  readonly center: { readonly x: number; readonly y: number }
}

interface LoadedTownmapDetail {
  readonly slug: string
  readonly imageFile: string | null
  readonly imageWidth: number
  readonly imageHeight: number
  readonly header: {
    readonly width: number
    readonly height: number
    readonly columns: number
    readonly rows: number
    readonly cellPixelWidth: number
    readonly cellPixelHeight: number
    readonly center: { readonly x: number; readonly y: number }
    readonly scale: number
  }
  readonly cropBounds: {
    readonly minCol: number
    readonly minRow: number
    readonly maxCol: number
    readonly maxRow: number
  } | null
}

let townmapManifestCache: readonly LoadedTownmapManifestRow[] | null = null
let townmapManifestLoading = false
const townmapDetailCache = new Map<string, LoadedTownmapDetail>()
const townmapDetailLoading = new Set<string>()

function ensureConvertedTownmapLoaded(
  areaTitle: string,
  px: number,
  py: number,
  onReady: () => void,
): LoadedTownmapDetail | null {
  if (typeof fetch !== 'function') return null
  if (!townmapManifestCache && !townmapManifestLoading) {
    townmapManifestLoading = true
    void fetch('asset://townmaps/townmaps-manifest.json')
      .then(res => (res.ok ? res.json() : null))
      .then((doc: { towns?: LoadedTownmapManifestRow[] } | null) => {
        townmapManifestCache = Array.isArray(doc?.towns) ? doc.towns : []
        onReady()
      })
      .catch(() => {
        townmapManifestCache = []
      })
      .finally(() => {
        townmapManifestLoading = false
      })
    return null
  }
  if (!townmapManifestCache || townmapManifestCache.length === 0) return null

  const cleanArea = areaTitle.trim().toLowerCase()
  const populated = townmapManifestCache.filter(t => t.imageFile && t.populatedCellCount > 0)
  let best = populated.find(t => t.townName.toLowerCase() === cleanArea)
  if (!best) {
    best = populated.find(t => cleanArea.includes(t.townName.toLowerCase()) || t.townName.toLowerCase().includes(cleanArea))
  }
  if (!best) {
    let bestDist = Infinity
    for (const row of populated) {
      const d = Math.hypot(row.center.x - px, row.center.y - py)
      if (d < 420 && d < bestDist) {
        bestDist = d
        best = row
      }
    }
  }
  if (!best) return null

  const cached = townmapDetailCache.get(best.slug)
  if (cached) return cached
  if (!townmapDetailLoading.has(best.slug)) {
    townmapDetailLoading.add(best.slug)
    void fetch(`asset://townmaps/${best.metadataFile}`)
      .then(res => (res.ok ? res.json() : null))
      .then((detail: LoadedTownmapDetail | null) => {
        if (detail && detail.slug) {
          townmapDetailCache.set(best!.slug, detail)
          onReady()
        }
      })
      .catch(() => {})
      .finally(() => {
        townmapDetailLoading.delete(best!.slug)
      })
  }
  return null
}

export function renderLocalTownMap(ctx: MapRendererHost, host: HTMLElement, coordHost: HTMLElement | null): void {
  const clientAny = ctx.client as unknown as {
    map?: { id?: string; name?: string }
    player?: { base?: { location?: { x?: number; y?: number } } }
    world?: { entityManager?: { entities?: Map<string, unknown> } }
    movePlayerTo?: (dest: [number, number]) => Promise<unknown>
  }
  const mapId = String(clientAny.map?.id ?? 'Arcanum1-024-fixed')
  const px = Math.round(clientAny.player?.base?.location?.x ?? 84176)
  const py = Math.round(clientAny.player?.base?.location?.y ?? 90226)
  const areaTitle =
    mapId === 'Arcanum1-024-fixed'
      ? (ctx.retailGameAreas[String(ctx.currentOverlandAreaId)]?.name ?? 'Arcanum Frontier')
      : mapId
  const wCoord = Math.round(py / 64)
  const sCoord = Math.round(px / 64)
  if (coordHost) {
    coordHost.style.pointerEvents = 'none'
    coordHost.innerHTML = `
      <div class="oa-map-coord-val" style="top:0">${wCoord} W</div>
      <div class="oa-map-coord-val" style="top:30px">${sCoord} S</div>`
  }

  const radius = Math.max(20, Math.min(90, ctx.state.localMapRadiusTiles))
  const viewW = 501
  const viewH = 365
  const cx = 250
  const cy = 186
  const scale = Math.min(viewW, viewH) / (radius * 2)
  const activeChart = ensureConvertedTownmapLoaded(areaTitle, px, py, () => {
    if (host.isConnected && host.querySelector('[data-oa-local-townmap]')) renderLocalTownMap(ctx, host, coordHost)
  })
  // Zoom factor relative to native 10px/5px isometric WebP chart (radius=45 => 0.42x overview, radius=20 => 0.95x zoom)
  const chartZoom = activeChart ? Math.max(0.22, Math.min(1.25, 22 / radius)) : 1
  const projectWebpPixel = (tx: number, ty: number): readonly [number, number] | null => {
    if (!activeChart || !activeChart.cropBounds) return null
    const h = activeChart.header
    const dxCenter = tx - h.center.x
    const dyCenter = ty - h.center.y
    const imgX = (h.width / 2 + 40 * (dyCenter - dxCenter)) * h.scale - activeChart.cropBounds.minCol * h.cellPixelWidth
    const imgY = (h.height / 2 + 20 * (dxCenter + dyCenter)) * h.scale - activeChart.cropBounds.minRow * h.cellPixelHeight
    return [imgX, imgY]
  }
  const heroImgPx = projectWebpPixel(px, py)
  const projectTile = (tx: number, ty: number): readonly [number, number] => {
    if (activeChart && heroImgPx) {
      const pt = projectWebpPixel(tx, ty)
      if (pt) {
        return [
          Math.round(cx + (pt[0] - heroImgPx[0]) * chartZoom),
          Math.round(cy + (pt[1] - heroImgPx[1]) * chartZoom),
        ]
      }
    }
    // Isometric-aligned north-up tactical projection matching CompassN
    const dx = tx - px
    const dy = ty - py
    const sx = Math.round(cx + (dx - dy) * 0.72 * scale)
    const sy = Math.round(cy + (dx + dy) * 0.42 * scale)
    return [sx, sy]
  }

  interface LandmarkPin {
    readonly id: string
    readonly label: string
    readonly kind: 'follower' | 'npc' | 'exit' | 'door' | 'chest'
    readonly sx: number
    readonly sy: number
    readonly tile: readonly [number, number]
  }
  const landmarks: LandmarkPin[] = []
  const entities = clientAny.world?.entityManager?.entities
  if (entities && typeof entities.values === 'function') {
    const followerSet = new Set(ctx.recruitedFollowerEntities.values())
    for (const ent of entities.values()) {
      if (!ent || ent === clientAny.player) continue
      const rec = ent as Record<string, unknown>
      if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
      const base = rec.base as
        | {
            type?: string
            location?: { x?: number; y?: number }
            health?: { damage?: number }
            flags?: { has?: (f: string) => boolean }
          }
        | undefined
      if (!base?.location) continue
      if (base.flags?.has?.('Off') || base.flags?.has?.('Destroyed') || base.flags?.has?.('Inventory')) continue
      const tx = Math.round(base.location.x ?? 0)
      const ty = Math.round(base.location.y ?? 0)
      if (Math.hypot(tx - px, ty - py) > radius * 1.35) continue
      const subTrans = ctx.lookupSubMapTransition(rec)
      const t = base.type ?? ''
      const sp = String(rec.sourcePath ?? rec.id ?? '')
      const [sx, sy] = projectTile(tx, ty)
      if (sx < 14 || sx > viewW - 14 || sy < 34 || sy > viewH - 36) continue
      if (subTrans) {
        landmarks.push({ id: sp, label: subTrans.objectName, kind: 'exit', sx, sy, tile: [tx, ty] })
        continue
      }
      if (followerSet.has(rec)) {
        landmarks.push({
          id: sp,
          label: ctx.resolveEntityDisplayName(rec),
          kind: 'follower',
          sx,
          sy,
          tile: [tx, ty],
        })
        continue
      }
      if (t === 'Npc') {
        const critter = rec.critter as { deathTime?: number } | undefined
        if ((base.health?.damage ?? 0) >= 1000 || (critter?.deathTime ?? 0) > 0) continue
        // Never leak hostile monsters / undiscovered enemies onto the Local Town Map (no enemy maphack)
        const npcRec = rec.npc as { flags?: { has?: (f: string) => boolean }; leader?: unknown } | undefined
        const disp = ctx.resolveEntityDisplayName(rec)
        if (!disp || /^npc$/i.test(disp)) continue
        if (
          /wolf|kite|rat|spider|boar|bear|snake|ape|gorilla|golem|elemental|lizard|vermin|creature|zombie|skeleton|ghoul|bandit|thug|assassin|molochean|beast|demon|orc|ogre|hound|arachnid|automaton/i.test(
            disp,
          ) &&
          !followerSet.has(rec)
        ) {
          continue
        }
        if (npcRec?.flags?.has?.('Hostile')) continue
        landmarks.push({ id: sp, label: disp, kind: 'npc', sx, sy, tile: [tx, ty] })
      } else if (t === 'Container') {
        landmarks.push({ id: sp, label: ctx.resolveEntityDisplayName(rec), kind: 'chest', sx, sy, tile: [tx, ty] })
      } else if (t === 'Portal' && landmarks.filter(l => l.kind === 'door').length < 10) {
        const disp = ctx.resolveEntityDisplayName(rec)
        if (!/window/i.test(disp)) {
          landmarks.push({ id: sp, label: disp, kind: 'door', sx, sy, tile: [tx, ty] })
        }
      }
    }
  }

  // De-clutter labels so named landmarks stay crisp and legible
  const namedLandmarks = landmarks.filter(
    l =>
      l.kind === 'follower' ||
      l.kind === 'exit' ||
      (l.kind === 'npc' && !/guard|villager|citizen|peasant/i.test(l.label)),
  )
  const placedLabelBoxes: { x: number; y: number }[] = []
  const shouldShowLabel = (sx: number, sy: number, important: boolean): boolean => {
    if (!important) return false
    if (placedLabelBoxes.some(b => Math.abs(b.x - sx) < 62 && Math.abs(b.y - sy) < 16)) return false
    placedLabelBoxes.push({ x: sx, y: sy })
    return true
  }

  const mapNotesOnThisMap = ctx.customMapNotes.filter(n => n.mapId === mapId)
  const exploredCount = [...ctx.visitedLocalSectors].filter(k => k.startsWith(`${mapId}:`)).length

  const chartBackdropHtml =
    activeChart && activeChart.imageFile && heroImgPx
      ? `<img src="asset://townmaps/${escapeHtml(activeChart.imageFile)}" alt="" draggable="false" data-oa-townmap-webp="${escapeHtml(activeChart.slug)}" style="position:absolute;left:${Math.round(cx - heroImgPx[0] * chartZoom)}px;top:${Math.round(cy - heroImgPx[1] * chartZoom)}px;width:${Math.round(activeChart.imageWidth * chartZoom)}px;height:${Math.round(activeChart.imageHeight * chartZoom)}px;max-width:none;pointer-events:none;opacity:0.92">`
      : ''

  host.innerHTML = `
    <div class="oa-localmap-stage" data-oa-local-townmap="true">
      ${chartBackdropHtml}
      <div class="oa-localmap-grid"></div>
      <div class="oa-localmap-fog"></div>
      <div class="oa-map-mode-bar">
        <span class="oa-localmap-title">${escapeHtml(areaTitle)} · [${wCoord} W, ${sCoord} S] · ${exploredCount} sectors</span>
        <div class="oa-localmap-zoom">
          <button type="button" class="oa-map-mode-chip" data-local-zoom="-12" title="Zoom In">+</button>
          <button type="button" class="oa-map-mode-chip" data-local-zoom="12" title="Zoom Out">−</button>
        </div>
      </div>

      ${landmarks
        .slice(0, 38)
        .map(lm => {
          const showLbl = shouldShowLabel(
            lm.sx,
            lm.sy,
            lm.kind === 'follower' || lm.kind === 'exit' || (lm.kind === 'npc' && namedLandmarks.includes(lm)),
          )
          return `<button type="button" class="oa-local-pin oa-local-pin--${lm.kind}" data-local-ent="${escapeHtml(lm.id)}" style="left:${lm.sx}px;top:${lm.sy}px" title="${escapeHtml(lm.label)} [${lm.tile[0]}, ${lm.tile[1]}]">
          <span class="oa-local-pin-dot"></span>
          ${showLbl ? `<span class="oa-local-pin-lbl">${escapeHtml(lm.label)}</span>` : ''}
        </button>`
        })
        .join('')}

      <div class="oa-local-pin oa-local-pin--hero" style="left:${cx}px;top:${cy}px" title="${escapeHtml(ctx.heroIdentity.name)} [${px}, ${py}]">
        <span class="oa-local-pin-dot">★</span>
        <span class="oa-local-pin-lbl">${escapeHtml(ctx.heroIdentity.name)}</span>
      </div>

      ${mapNotesOnThisMap
        .map(note => {
          const [nx, ny] = projectTile(note.tile[0], note.tile[1])
          const clampedX = Math.max(24, Math.min(viewW - 24, nx))
          const clampedY = Math.max(42, Math.min(viewH - 44, ny))
          return `<div class="oa-local-note-pin" style="left:${clampedX}px;top:${clampedY}px" title="${escapeHtml(note.title)}: ${escapeHtml(note.text)}">
          <span class="oa-local-note-seal">📌</span>
          <span class="oa-local-note-tag">${escapeHtml(note.title)}</span>
          <button type="button" class="oa-local-note-del" data-del-local-note="${escapeHtml(note.id)}" title="Remove note">×</button>
        </div>`
        })
        .join('')}

      <div class="oa-localmap-footer">
        <div class="oa-localmap-legend">
          <span><i class="is-hero"></i>Hero</span>
          <span><i class="is-fol"></i>Party</span>
          <span><i class="is-npc"></i>NPC</span>
          <span><i class="is-exit"></i>Passage</span>
          <span><i class="is-note"></i>Note (${mapNotesOnThisMap.length})</span>
        </div>
        <div class="oa-localmap-note-form">
          <input type="text" class="oa-localmap-note-input" placeholder="Pin custom note at [${px}, ${py}]…" maxlength="60" aria-label="Custom map note" />
          <button type="button" class="oa-map-action-pill" data-add-local-note="1">+ Pin Note</button>
        </div>
      </div>
    </div>`

  host.querySelectorAll<HTMLButtonElement>('[data-map-switch-mode]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const m = btn.getAttribute('data-map-switch-mode')
      if (m === 'world' || m === 'local') ctx.setMapViewMode(m)
    }
  })
  host.querySelectorAll<HTMLButtonElement>('[data-local-zoom]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const delta = Number(btn.getAttribute('data-local-zoom') ?? '0')
      ctx.state.localMapRadiusTiles = Math.max(20, Math.min(90, ctx.state.localMapRadiusTiles + delta))
      ctx.scheduleSync(0)
    }
  })
  host.querySelectorAll<HTMLButtonElement>('[data-local-ent]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const id = btn.getAttribute('data-local-ent')
      if (id) {
        const lm = landmarks.find(l => l.id === id)
        ctx.closeAllModalWindows()
        if (lm && Math.hypot(lm.tile[0] - px, lm.tile[1] - py) > 6) {
          // Walk toward distant landmarks instead of remote-looting / talking through walls across town
          const moveClient = ctx.client as unknown as {
            moveTo?: (x: number, y: number) => void
            player?: { moveTo?: (loc: [number, number]) => void }
          }
          if (typeof moveClient.moveTo === 'function') {
            moveClient.moveTo(lm.tile[0], lm.tile[1])
          } else if (typeof moveClient.player?.moveTo === 'function') {
            moveClient.player.moveTo([lm.tile[0], lm.tile[1]])
          }
          ctx.controller.setSelectedTarget({
            id: lm.id,
            name: lm.label,
            kind: lm.kind === 'chest' ? 'container' : lm.kind === 'door' ? 'door' : 'npc',
            hp: 1,
            maxHp: 1,
            hostile: false,
            corpseId: null,
          })
          ctx.scheduleSync(0)
          return
        }
        void ctx.interactWithWorldEntity(id)
      }
    }
  })
  host.querySelectorAll<HTMLButtonElement>('[data-del-local-note]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const id = btn.getAttribute('data-del-local-note')
      if (id) ctx.deleteMapNote(id)
    }
  })
  const noteInput = host.querySelector<HTMLInputElement>('.oa-localmap-note-input')
  const submitNote = () => {
    const val = noteInput?.value.trim() ?? ''
    if (val) {
      ctx.addMapNote(val)
    } else {
      ctx.addMapNote(`${areaTitle} Landmark`, `Scouted ${areaTitle} around [${px}, ${py}].`)
    }
  }
  host.querySelector<HTMLButtonElement>('[data-add-local-note]')?.addEventListener('click', e => {
    e.stopPropagation()
    submitNote()
  })
  noteInput?.addEventListener('keydown', e => {
    e.stopPropagation()
    if (e.key === 'Enter') {
      e.preventDefault()
      submitNote()
    }
  })
}

