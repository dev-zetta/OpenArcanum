// SPDX-License-Identifier: GPL-3.0-or-later
import type { ArcanumHudController } from '@openarcanum/agate/browser'
import type GuiButton from '../../../pods/components/gui-button/component'
import type { GameClient, TravelState } from '../../../types/runtime'
import type { SubMapTransition } from '../data/submap-transitions'
import { ensureOverlayHost, escapeHtml } from '../dom-helpers'
import type { ActiveOverlandEncounter, CustomMapNote, SelectedHeroIdentity } from '../types'

export interface MapRendererHost {
  readonly client: GameClient
  readonly controller: ArcanumHudController
  readonly latestTravel: TravelState | null
  readonly heroIdentity: SelectedHeroIdentity
  readonly activeOverlandEncounter: ActiveOverlandEncounter | null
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
  readonly resolveOverlandEncounter: (choice?: 'fight' | 'evade' | 'bribe') => Promise<unknown>
  readonly scheduleSync: (delayMs?: number) => void
  readonly setMapViewMode: (mode: 'world' | 'local') => void
  readonly travelToOverlandArea: (
    areaName: string,
    options?: {
      readonly plotOnly?: boolean
      readonly triggerEncounter?: boolean
      readonly encounterKind?: 'molochean' | 'wolves' | 'orcs'
    },
  ) => Promise<unknown>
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
  const [activeW, activeS] = resolveWorldCoord(activeLocId) ?? [curW, curS]

  if (coordHost) {
    coordHost.style.pointerEvents = 'none'
    const enc = ctx.activeOverlandEncounter
    const dispW = enc ? enc.midpointW : activeW
    const dispS = enc ? enc.midpointS : activeS
    coordHost.innerHTML = `
      <div class="oa-map-coord-val" style="top:0">${dispW} W</div>
      <div class="oa-map-coord-val" style="top:30px">${dispS} S</div>`
  }

  // Dotted overland travel trail SVG between current location and selected destination
  const [curPx, curPy] = toStagePx(curW, curS)
  const [destPx, destPy] = toStagePx(activeW, activeS)
  const hasRouteSelection = activeLocId !== curLocId || Boolean(ctx.activeOverlandEncounter)
  const stageW = ctx.mapZoomMode === 'zoomed' ? 2000 : 501
  const stageH = ctx.mapZoomMode === 'zoomed' ? 2000 : 365
  let trailSvgHtml = ''
  if (hasRouteSelection) {
    const enc = ctx.activeOverlandEncounter
    const [ambPx, ambPy] = enc
      ? toStagePx(enc.midpointW, enc.midpointS)
      : [Math.round((curPx + destPx) * 0.5), Math.round((curPy + destPy) * 0.5)]
    const dx = destPx - curPx
    const dy = destPy - curPy
    const distPx = Math.max(1, Math.hypot(dx, dy))
    const steps = Math.max(6, Math.min(28, Math.round(distPx / 11)))
    const dots: string[] = []
    for (let sIdx = 1; sIdx < steps; sIdx++) {
      const t = sIdx / steps
      const bx = Math.round(curPx + dx * t)
      const by = Math.round(curPy + dy * t)
      const traveled = enc ? t <= 0.52 : true
      dots.push(
        `<circle cx="${bx}" cy="${by}" r="${traveled ? 3.1 : 2.3}" fill="${traveled ? '#e03422' : 'rgba(244,210,88,0.55)'}" stroke="#1a0d06" stroke-width="1" />`,
      )
    }
    trailSvgHtml = `
      <svg class="oa-map-trail-svg" width="${stageW}" height="${stageH}" viewBox="0 0 ${stageW} ${stageH}">
        <line x1="${curPx}" y1="${curPy}" x2="${destPx}" y2="${destPy}" stroke="rgba(26,12,6,0.72)" stroke-width="4" stroke-dasharray="3 8" />
        ${dots.join('')}
        <circle cx="${curPx}" cy="${curPy}" r="5.5" fill="#46d160" stroke="#120b05" stroke-width="1.5" />
        ${enc ? `<circle cx="${ambPx}" cy="${ambPy}" r="7.5" fill="#d92218" stroke="#ffe07d" stroke-width="2" />` : ''}
      </svg>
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
  const destLocMeta = locations.find(l => l.id === activeLocId)
  const estHours = Math.max(4, Math.min(96, Math.round(Math.hypot(activeW - curW, activeS - curS) * 0.08) || 6))
  const routeBannerHtml =
    hasRouteSelection && !ctx.activeOverlandEncounter
      ? `<div class="oa-map-route-plaque">
          <span><strong>${escapeHtml(curLocMeta?.name ?? 'Origin')}</strong> → <strong>${escapeHtml(destLocMeta?.name ?? activeLocId.replace(/^area:|^loc:/, ''))}</strong> · ~${estHours}h</span>
          <div class="oa-map-route-actions">
            <button type="button" class="oa-map-action-pill" data-map-embark="0">Embark</button>
            <button type="button" class="oa-map-action-pill oa-map-action-pill--warn" data-map-embark="1" title="Embark along wilderness road with active ambush check">Road Patrol</button>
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
          <button type="button" class="oa-map-enc-btn oa-map-enc-btn--fight" data-enc-resolve="fight">⚔ Fight Ambush</button>
          <button type="button" class="oa-map-enc-btn" data-enc-resolve="evade">🕶 Evade (Prowl)</button>
          <button type="button" class="oa-map-enc-btn" data-enc-resolve="bribe">🪙 Parley / Bribe (50g)</button>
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
      <div class="oa-map-mode-bar">
        <button type="button" class="oa-map-mode-chip is-active" data-map-switch-mode="world">World Map</button>
        <button type="button" class="oa-map-mode-chip" data-map-switch-mode="local">Local Town Map</button>
      </div>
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
  if (canvasEl && panLayer && ctx.mapZoomMode === 'zoomed') {
    canvasEl.onmousedown = e => {
      if ((e.target as HTMLElement).closest('button, details, summary, .oa-map-encounter-modal')) return
      ctx.state.isDraggingMap = true
      ctx.state.mapDragStart = [e.clientX - ctx.state.mapPanX, e.clientY - ctx.state.mapPanY]
    }
    canvasEl.onmousemove = e => {
      if (!ctx.state.isDraggingMap) return
      ctx.state.mapPanX = Math.min(0, Math.max(-1499, e.clientX - ctx.state.mapDragStart[0]))
      ctx.state.mapPanY = Math.min(0, Math.max(-1635, e.clientY - ctx.state.mapDragStart[1]))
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

  host.querySelectorAll<HTMLButtonElement>('[data-map-switch-mode]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const m = btn.getAttribute('data-map-switch-mode')
      if (m === 'world' || m === 'local') ctx.setMapViewMode(m)
    }
  })
  host.querySelectorAll<HTMLButtonElement>('[data-map-embark]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const dest = ctx.state.selectedDestinationId
      if (!dest) return
      const triggerEncounter = btn.getAttribute('data-map-embark') === '1'
      const cleanDest = dest.startsWith('area:') ? dest.slice(5) : dest
      void ctx.travelToOverlandArea(cleanDest, { triggerEncounter })
    }
  })
  host.querySelectorAll<HTMLButtonElement>('[data-enc-resolve]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const strat = btn.getAttribute('data-enc-resolve')
      if (strat === 'fight' || strat === 'evade' || strat === 'bribe') {
        void ctx.resolveOverlandEncounter(strat)
      }
    }
  })
  host.querySelectorAll<HTMLButtonElement>('[data-map-dest]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      ctx.state.selectedDestinationId = btn.getAttribute('data-map-dest')
      ctx.scheduleSync(0)
    }
    btn.ondblclick = e => {
      e.stopPropagation()
      const dest = btn.getAttribute('data-map-dest')
      if (!dest) return
      if (dest.startsWith('area:')) {
        void ctx.travelToOverlandArea(dest.slice(5))
      } else {
        void ctx.travelToOverlandArea(dest)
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
  const projectTile = (tx: number, ty: number): readonly [number, number] => {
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
        const disp = ctx.resolveEntityDisplayName(rec)
        if (!disp || /^npc$/i.test(disp)) continue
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

  host.innerHTML = `
    <div class="oa-localmap-stage" data-oa-local-townmap="true">
      <div class="oa-localmap-grid"></div>
      <div class="oa-localmap-fog"></div>
      <div class="oa-map-mode-bar">
        <button type="button" class="oa-map-mode-chip" data-map-switch-mode="world">World Map</button>
        <button type="button" class="oa-map-mode-chip is-active" data-map-switch-mode="local">Local Town Map</button>
        <span class="oa-localmap-title">${escapeHtml(areaTitle)} · [${px}, ${py}] · ${exploredCount} sectors</span>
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
        ctx.closeAllModalWindows()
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

