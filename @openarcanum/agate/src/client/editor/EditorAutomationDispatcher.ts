// SPDX-License-Identifier: GPL-3.0-or-later
import {
  SPARSE_OVERRIDE_DOMAINS,
  buildSparseOverridePath,
  type SparseOverrideDomain,
} from '../../shared/modules/DatabaseOverrideMerger'
import {
  getActiveExtendedRules,
  listExtendedModdableCatalogRecords,
  type ExtendedModdableCatalogName,
} from '../../shared/editor/ExtendedModdableRulesCatalog'
import {
  getActiveModdableRules,
  normalizeModdableQuestRecord,
  normalizeOverlandEncounter,
  normalizeOverlandLocation,
  normalizeRandomQuestTemplate,
  rollProceduralQuestFromTemplate,
  simulateOverlandEncounterDistribution,
  type ModdableTravelTerrain,
} from '../../shared/editor/QuestEncounterCatalog'
import type { EditorController } from './EditorController'
import type {
  EditorDiagnosticIssue,
  EditorDockId,
  EditorMapSettings,
  EditorPaletteBrush,
  EditorTabId,
  EditorToolId,
  EditorViewOptions,
} from './EditorTypes'

const CAPABILITIES = Object.freeze([
  'tiles',
  'roofs',
  'walls',
  'blockers',
  'entities',
  'waypoints',
  'map-atmosphere',
  'database-overrides',
  'scripts',
  'dialogue',
  'pie-baseline-reset',
  'live-docked-sim',
  'timeline-24h-dvr',
  'ai-perception-studio',
  'astar-los-probe',
  'quests-bounties-encounters',
  'isomorphic-git',
  'mod-packaging',
])

const VALID_TABS = new Set<EditorTabId>(['edit', 'build', 'environment', 'items', 'critters'])
const VALID_DOCKS = new Set<EditorDockId>([
  'none',
  'database',
  'scripts',
  'dialogues',
  'quests',
  'ai',
  'assets',
  'git',
  'mods',
])
const VALID_TOOLS = new Set<EditorToolId>([
  'select',
  'tile-paint',
  'roof-paint',
  'wall-place',
  'entity-place',
  'blocker-paint',
  'light-place',
  'waypoint-edit',
  'path-los-probe',
  'jumppoint-place',
  'tilescript-place',
  'eyedropper',
  'delete',
])
const VALID_VIEW_OPTIONS = new Set<keyof EditorViewOptions>([
  'tiles',
  'roofs',
  'scenery',
  'portals',
  'walls',
  'items',
  'lights',
  'critters',
  'shadows',
  'sounds',
  'jumpPoints',
  'tileScripts',
  'waypoints',
  'tileBlockers',
  'sectorGrid',
  'tileGrid',
  'roofGrid',
  'gameWindowFrame',
  'centerCrosshair',
  'ambientLighting',
  'aiCones',
  'aiIntentBadges',
])
const VIEW_OPTION_ALIASES: Readonly<Record<string, keyof EditorViewOptions>> = Object.freeze({
  showGrid: 'tileGrid',
  showSectorGrid: 'sectorGrid',
  showRoofGrid: 'roofGrid',
  showBlockers: 'tileBlockers',
  showRoofs: 'roofs',
  showWalls: 'walls',
  showLights: 'lights',
  showScenery: 'scenery',
  showJumpPoints: 'jumpPoints',
  showWaypoints: 'waypoints',
  showTileScripts: 'tileScripts',
  showAiCones: 'aiCones',
  showAiBadges: 'aiIntentBadges',
})
const VALID_DIAGNOSTICS = Object.freeze([
  'bad-art',
  'duplicates',
  'blocked-containers',
  'useable-scenery',
  'check-waypoints',
] as const)
type DiagnosticKind = (typeof VALID_DIAGNOSTICS)[number]

const MAX_PAINT_DIMENSION = 32
const MAX_PAINT_POINTS = 1024
const MAX_HISTORY_STEPS = 50

const LIGHTING_PRESETS: Readonly<
  Record<
    string,
    Pick<EditorMapSettings, 'outdoorAmbientRgb' | 'indoorAmbientRgb' | 'dayPhase' | 'weather' | 'torchLightPreview'>
  >
> = Object.freeze({
  noon: {
    outdoorAmbientRgb: [255, 255, 255],
    indoorAmbientRgb: [200, 192, 180],
    dayPhase: 'day',
    weather: 'clear',
    torchLightPreview: false,
  },
  dusk: {
    outdoorAmbientRgb: [244, 162, 97],
    indoorAmbientRgb: [176, 137, 104],
    dayPhase: 'dusk',
    weather: 'clear',
    torchLightPreview: false,
  },
  'night-rain': {
    outdoorAmbientRgb: [74, 98, 138],
    indoorAmbientRgb: [127, 106, 82],
    dayPhase: 'night',
    weather: 'rain',
    torchLightPreview: true,
  },
  storm: {
    outdoorAmbientRgb: [59, 77, 107],
    indoorAmbientRgb: [110, 93, 79],
    dayPhase: 'night',
    weather: 'storm',
    torchLightPreview: true,
  },
  'arcane-fog': {
    outdoorAmbientRgb: [158, 179, 194],
    indoorAmbientRgb: [141, 153, 174],
    dayPhase: 'dawn',
    weather: 'fog',
    torchLightPreview: false,
  },
  dungeon: {
    outdoorAmbientRgb: [43, 37, 35],
    indoorAmbientRgb: [61, 49, 42],
    dayPhase: 'dungeon',
    weather: 'clear',
    torchLightPreview: true,
  },
})

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val)
}

function isNonNegativeInt(val: unknown): val is number {
  return typeof val === 'number' && Number.isInteger(val) && val >= 0
}

function isFiniteInt(val: unknown): val is number {
  return typeof val === 'number' && Number.isInteger(val)
}

function toBrushKind(category: string): EditorPaletteBrush['kind'] {
  if (category === 'tiles') return 'tile'
  if (category === 'roofs') return 'roof'
  if (category === 'lights') return 'light'
  if (category === 'scripts') return 'script'
  return 'prototype'
}

function toPaletteBrush(category: string, item: Record<string, unknown>): EditorPaletteBrush {
  return {
    id: String(item.id ?? ''),
    name: String(item.name ?? ''),
    ...(typeof item.code === 'string' ? { code: item.code } : {}),
    ...(typeof item.subtitle === 'string' ? { subtitle: item.subtitle } : {}),
    ...(typeof item.biome === 'string' ? { biome: item.biome } : {}),
    kind: toBrushKind(category),
    ...(typeof item.subType === 'string' ? { subType: item.subType } : {}),
    ...(typeof item.prototypeId === 'number' ? { prototypeId: item.prototypeId } : {}),
    ...(typeof item.resourcePath === 'string' ? { resourcePath: item.resourcePath } : {}),
    ...(typeof item.path === 'string' ? { path: item.path } : {}),
    ...(typeof item.thumbnailUrl === 'string' ? { thumbnailUrl: item.thumbnailUrl } : {}),
    ...(typeof item.thumbnailViewBox === 'string' ? { thumbnailViewBox: item.thumbnailViewBox } : {}),
  }
}

function validateAuthoringRelPath(kind: string, rawPath: string): string | null {
  const norm = rawPath.trim().replaceAll('\\', '/').replace(/^\/+/, '').trim()
  const parts = norm.split('/')
  if (!norm || parts.some(p => !p || p === '.' || p === '..')) return null
  if (kind === 'script') {
    return /^scripts\/src\/[A-Za-z0-9._/-]+\.ts$/.test(norm) ? norm : null
  }
  if (kind === 'dialogue') {
    return /^dialogue\/[A-Za-z0-9._/-]+\.json$/.test(norm) ? norm : null
  }
  if (kind === 'quest') {
    return /^rules\/[A-Za-z0-9._/-]+\.json$/.test(norm) ? norm : null
  }
  return null
}

export async function executeEditorAutomationTool(
  ctrl: EditorController,
  tool: string,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const bridge = ctrl.getDesktopBridge()

  const resolveBrushByQuery = async (category: string, queryOrId: string): Promise<EditorPaletteBrush> => {
    if (!bridge) throw new Error('Desktop editor IPC bridge is unavailable')
    const q = queryOrId.trim()
    const items = (await bridge.listCatalog(category, q, 120)) as readonly Record<string, unknown>[]
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error(`No catalog item matched "${q}" in category "${category}"`)
    }
    const lower = q.toLowerCase()
    const exact = items.find(
      it =>
        String(it.id ?? '').toLowerCase() === lower ||
        String(it.code ?? '').toLowerCase() === lower ||
        String(it.name ?? '').toLowerCase() === lower ||
        String(it.prototypeId ?? '') === lower,
    )
    const substringMatch =
      exact ??
      items.find(
        it =>
          String(it.name ?? '')
            .toLowerCase()
            .includes(lower) ||
          String(it.code ?? '')
            .toLowerCase()
            .includes(lower),
      )
    if (!substringMatch) {
      throw new Error(`No catalog item matched "${q}" in category "${category}"`)
    }
    return toPaletteBrush(category, substringMatch)
  }

  if (tool === 'status') {
    return {
      ok: true,
      inGame: true,
      editorReady: true,
      capabilities: CAPABILITIES,
      snapshot: ctrl.getSnapshot(),
    }
  }

  if (tool === 'toggle') {
    if (typeof args.active === 'boolean') {
      if (args.active && !ctrl.getSnapshot().active) await ctrl.enterEditorMode()
      else if (!args.active && ctrl.getSnapshot().active) await ctrl.exitEditorMode()
    }
    if (typeof args.tab === 'string') {
      if (!VALID_TABS.has(args.tab as EditorTabId)) {
        return { ok: false, httpStatus: 400, error: `Invalid palette tab: ${args.tab}` }
      }
      ctrl.setTab(args.tab as EditorTabId)
    }
    if (typeof args.dock === 'string') {
      const dock = (
        args.dock === 'dialogue' ? 'dialogues' : args.dock === 'canvas' ? 'none' : args.dock
      ) as EditorDockId
      if (!VALID_DOCKS.has(dock)) {
        return { ok: false, httpStatus: 400, error: `Invalid Studio dock: ${args.dock}` }
      }
      ctrl.setActiveDock(dock)
    }
    if (typeof args.tool === 'string') {
      const normalizedTool = (args.tool === 'sector-fill' ? 'tile-paint' : args.tool) as EditorToolId
      if (!VALID_TOOLS.has(normalizedTool)) {
        return { ok: false, httpStatus: 400, error: `Invalid editor tool: ${args.tool}` }
      }
      ctrl.setTool(normalizedTool)
    }
    if (typeof args.brushSize === 'number' && Number.isFinite(args.brushSize)) {
      const s: 1 | 2 | 3 | 5 = args.brushSize >= 5 ? 5 : args.brushSize >= 3 ? 3 : args.brushSize >= 2 ? 2 : 1
      ctrl.setBrushSize(s)
    }
    if (args.projection !== undefined) {
      if (args.projection !== 'isometric' && args.projection !== 'top-down') {
        return { ok: false, httpStatus: 400, error: `Unsupported projection: ${String(args.projection)}` }
      }
      ctrl.setProjection(args.projection)
    }
    if (isFiniteInt(args.roofPiece)) ctrl.setRoofPiece(args.roofPiece)
    if (typeof args.wallAutoJunction === 'boolean') ctrl.setWallAutoJunction(args.wallAutoJunction)
    if (typeof args.placementRotation === 'number' && Number.isFinite(args.placementRotation)) {
      const rawRot = Math.trunc(args.placementRotation)
      const step = rawRot >= 8 ? Math.round(rawRot / 45) % 8 : ((rawRot % 8) + 8) % 8
      const cur = ctrl.getSnapshot().placementRotation ?? 0
      const delta = (((step - cur) % 8) + 8) % 8
      if (delta !== 0) ctrl.rotatePlacementOrSelection(delta)
    }
    if (typeof args.toggleViewOption === 'string') {
      const resolvedKey = Object.hasOwn(VIEW_OPTION_ALIASES, args.toggleViewOption)
        ? VIEW_OPTION_ALIASES[args.toggleViewOption]!
        : (args.toggleViewOption as keyof EditorViewOptions)
      if (!VALID_VIEW_OPTIONS.has(resolvedKey)) {
        return { ok: false, httpStatus: 400, error: `Unknown view option: ${args.toggleViewOption}` }
      }
      ctrl.toggleViewOption(resolvedKey)
    }
    if (typeof args.zoom === 'number' && Number.isFinite(args.zoom)) ctrl.setZoom(args.zoom)
    if (Array.isArray(args.jumpToTile)) {
      if (
        args.jumpToTile.length !== 2 ||
        !isNonNegativeInt(args.jumpToTile[0]) ||
        !isNonNegativeInt(args.jumpToTile[1])
      ) {
        return { ok: false, httpStatus: 400, error: 'jumpToTile must be a pair of non-negative integers [x, y]' }
      }
      ctrl.jumpToTile(args.jumpToTile[0], args.jumpToTile[1])
    }
    return { ok: true, snapshot: ctrl.getSnapshot() }
  }

  if (tool === 'catalog') {
    if (!bridge) return { ok: false, httpStatus: 501, error: 'Desktop editor IPC bridge is unavailable' }
    const cat = typeof args.category === 'string' && args.category.trim() ? args.category.trim() : 'tiles'
    const limit =
      typeof args.limit === 'number' && Number.isInteger(args.limit) ? Math.max(1, Math.min(250, args.limit)) : 40
    const prefix =
      typeof args.biome === 'string' && args.biome && args.biome !== 'all'
        ? `biome:${args.biome}`
        : typeof args.subType === 'string' && args.subType && args.subType !== 'all'
          ? `subtype:${args.subType}`
          : ''
    const effectiveQuery = [prefix, typeof args.query === 'string' ? args.query : ''].filter(Boolean).join(' ').trim()
    const items = (await bridge.listCatalog(cat, effectiveQuery, limit)) as readonly Record<string, unknown>[]
    let equipped: EditorPaletteBrush | null = null
    if (typeof args.selectId === 'string' && args.selectId.trim()) {
      const target = args.selectId.trim()
      const lower = target.toLowerCase()
      let match = items.find(
        it =>
          String(it.id ?? '').toLowerCase() === lower ||
          String(it.code ?? '').toLowerCase() === lower ||
          String(it.name ?? '').toLowerCase() === lower ||
          String(it.prototypeId ?? '') === lower,
      )
      if (!match) {
        const directLookup = (await bridge.listCatalog(cat, target, 60)) as readonly Record<string, unknown>[]
        match = directLookup.find(
          it =>
            String(it.id ?? '').toLowerCase() === lower ||
            String(it.code ?? '').toLowerCase() === lower ||
            String(it.name ?? '').toLowerCase() === lower ||
            String(it.prototypeId ?? '') === lower,
        )
      }
      if (!match) {
        return { ok: false, httpStatus: 404, error: `selectId "${target}" not found in category "${cat}"` }
      }
      equipped = toPaletteBrush(cat, match)
      ctrl.setSelectedBrush(equipped)
    } else if (args.selectFirst && items.length > 0 && items[0]) {
      equipped = toPaletteBrush(cat, items[0])
      ctrl.setSelectedBrush(equipped)
    }
    return {
      ok: true,
      category: cat,
      query: effectiveQuery,
      count: items.length,
      selectedBrush: equipped ?? ctrl.getSnapshot().selectedBrush,
      items,
    }
  }

  if (tool === 'paint_terrain') {
    if (!ctrl.getSnapshot().active) await ctrl.enterEditorMode()
    const kind = String(args.kind ?? '')
    if (!['tile', 'sector-fill', 'roof', 'roof-erase', 'wall', 'blocker'].includes(kind)) {
      return { ok: false, httpStatus: 400, error: `Invalid paint_terrain kind: ${kind}` }
    }
    if (isFiniteInt(args.roofPiece)) ctrl.setRoofPiece(args.roofPiece)
    if (typeof args.brushId === 'string' && args.brushId.trim()) {
      const defaultCat = kind === 'roof' || kind === 'roof-erase' ? 'roofs' : kind === 'wall' ? 'walls' : 'tiles'
      const brush = await resolveBrushByQuery(
        typeof args.category === 'string' && args.category.trim() ? args.category.trim() : defaultCat,
        args.brushId,
      )
      ctrl.setSelectedBrush(brush)
    }

    const coords: [number, number][] = []
    if (args.points !== undefined) {
      if (!Array.isArray(args.points) || args.points.length === 0 || args.points.length > MAX_PAINT_POINTS) {
        return {
          ok: false,
          httpStatus: 400,
          error: `points must be a non-empty array of up to ${MAX_PAINT_POINTS} [x, y] integer pairs`,
        }
      }
      for (const pt of args.points) {
        if (!Array.isArray(pt) || pt.length !== 2 || !isNonNegativeInt(pt[0]) || !isNonNegativeInt(pt[1])) {
          return {
            ok: false,
            httpStatus: 400,
            error: 'Each entry in points must be a non-negative integer pair [x, y]',
          }
        }
        coords.push([pt[0], pt[1]])
      }
    } else if (isNonNegativeInt(args.x) && isNonNegativeInt(args.y)) {
      const w = args.width === undefined ? 1 : args.width
      const h = args.height === undefined ? 1 : args.height
      if (!isFiniteInt(w) || w < 1 || w > MAX_PAINT_DIMENSION || !isFiniteInt(h) || h < 1 || h > MAX_PAINT_DIMENSION) {
        return {
          ok: false,
          httpStatus: 400,
          error: `width and height must be integers between 1 and ${MAX_PAINT_DIMENSION}`,
        }
      }
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          coords.push([args.x + dx, args.y + dy])
        }
      }
    } else {
      return {
        ok: false,
        httpStatus: 400,
        error: 'Provide non-negative integer x/y coordinates or points: [[x, y], ...]',
      }
    }

    const mergeKey = `mcp-${kind}-${Date.now()}`
    if (kind === 'sector-fill') {
      const brush = ctrl.getSnapshot().selectedBrush
      if (!brush || !brush.resourcePath) {
        return { ok: false, httpStatus: 400, error: 'Select or pass brushId for a tile brush before sector-fill' }
      }
      const first = coords[0]
      if (!first) return { ok: false, httpStatus: 400, error: 'No coordinates provided for sector-fill' }
      ctrl.fillSectorAt(first[0], first[1], brush.resourcePath, brush.code ?? brush.name)
      return { ok: true, kind, affectedTiles: 4096, snapshot: ctrl.getSnapshot() }
    }

    const prevSize = ctrl.getSnapshot().brushSize
    const prevTool = ctrl.getSnapshot().activeTool
    ctrl.setBrushSize(1)
    try {
      for (const [tx, ty] of coords) {
        if (kind === 'tile') ctrl.paintTileAt(tx, ty, mergeKey)
        else if (kind === 'roof') ctrl.paintRoofAt(tx, ty, false, mergeKey)
        else if (kind === 'roof-erase') ctrl.paintRoofAt(tx, ty, true, mergeKey)
        else if (kind === 'blocker') {
          ctrl.toggleBlockerAt(tx, ty, typeof args.blocked === 'boolean' ? args.blocked : undefined, mergeKey)
        } else if (kind === 'wall') {
          ctrl.setTool('wall-place')
          ctrl.placeEntityAt(tx, ty, ctrl.getSnapshot().selectedBrush)
        }
      }
    } finally {
      ctrl.setBrushSize(prevSize)
      if (kind === 'wall') ctrl.setTool(prevTool)
    }
    return { ok: true, kind, affectedTiles: coords.length, snapshot: ctrl.getSnapshot() }
  }

  if (tool === 'entity') {
    if (!ctrl.getSnapshot().active) await ctrl.enterEditorMode()
    const act = String(args.action ?? '')

    const ensureEntitySelectedIfProvided = (): { ok: false; httpStatus: number; error: string } | null => {
      if (typeof args.entityId === 'string' && args.entityId.trim()) {
        if (!ctrl.selectEntityById(args.entityId)) {
          return { ok: false, httpStatus: 404, error: `Entity not found: ${args.entityId}` }
        }
      }
      return null
    }

    if (act === 'place') {
      if (!isNonNegativeInt(args.x) || !isNonNegativeInt(args.y)) {
        return { ok: false, httpStatus: 400, error: 'place requires non-negative integer x and y tile coordinates' }
      }
      let brush = ctrl.getSnapshot().selectedBrush
      if (typeof args.brushId === 'string' && args.brushId.trim()) {
        brush = await resolveBrushByQuery(
          typeof args.category === 'string' && args.category.trim() ? args.category.trim() : 'scenery',
          args.brushId,
        )
        ctrl.setSelectedBrush(brush)
      }
      if (!brush) {
        return { ok: false, httpStatus: 400, error: 'No active brush selected; pass brushId or call worlded_catalog' }
      }
      ctrl.placeEntityAt(args.x, args.y, brush)
      return { ok: true, action: act, selection: ctrl.getSnapshot().selection, snapshot: ctrl.getSnapshot() }
    }

    if (act === 'select' || act === 'inspect') {
      if (typeof args.entityId === 'string' && args.entityId.trim()) {
        if (!ctrl.selectEntityById(args.entityId)) {
          return { ok: false, httpStatus: 404, error: `Entity not found: ${args.entityId}` }
        }
      } else if (isNonNegativeInt(args.x) && isNonNegativeInt(args.y)) {
        ctrl.selectAtTile(args.x, args.y, false)
      } else {
        return { ok: false, httpStatus: 400, error: `${act} requires either entityId or non-negative integer x and y` }
      }
      const sel = ctrl.getSnapshot().selection
      if (act === 'inspect' && sel?.kind === 'entity' && sel.id && bridge?.studioAuthority) {
        const reply = await bridge
          .studioAuthority({ type: 'editor:inspect-entity', entityId: sel.id })
          .catch(() => null)
        if (reply?.ok && reply.entity) {
          return {
            ok: true,
            action: act,
            selection: {
              ...sel,
              rotation: reply.entity.rotation,
              data: reply.entity.doc,
            },
          }
        }
      }
      return { ok: true, action: act, selection: ctrl.getSnapshot().selection }
    }

    if (act === 'move') {
      const miss = ensureEntitySelectedIfProvided()
      if (miss) return miss
      const sel = ctrl.getSnapshot().selection
      if (!sel || sel.kind === 'tile') {
        return { ok: false, httpStatus: 400, error: 'No movable entity selected' }
      }
      const dx = isFiniteInt(args.dx) ? args.dx : isNonNegativeInt(args.x) ? args.x - Math.round(sel.tileX) : null
      const dy = isFiniteInt(args.dy) ? args.dy : isNonNegativeInt(args.y) ? args.y - Math.round(sel.tileY) : null
      if (dx === null || dy === null) {
        return { ok: false, httpStatus: 400, error: 'move requires integer dx/dy or non-negative integer x/y' }
      }
      ctrl.moveSelectedEntitiesBy(dx, dy, `mcp-move-${Date.now()}`)
      return { ok: true, action: act, selection: ctrl.getSnapshot().selection }
    }

    if (act === 'rotate') {
      const miss = ensureEntitySelectedIfProvided()
      if (miss) return miss
      const steps = isFiniteInt(args.rotationSteps) ? Math.max(-8, Math.min(8, args.rotationSteps)) : 1
      ctrl.rotatePlacementOrSelection(steps)
      return {
        ok: true,
        action: act,
        selection: ctrl.getSnapshot().selection,
        placementRotation: ctrl.getSnapshot().placementRotation,
      }
    }

    if (act === 'duplicate') {
      const miss = ensureEntitySelectedIfProvided()
      if (miss) return miss
      const sel = ctrl.getSnapshot().selection
      if (!sel || sel.kind !== 'entity') {
        return { ok: false, httpStatus: 400, error: 'No entity selected to duplicate' }
      }
      ctrl.duplicateSelection()
      return { ok: true, action: act, selection: ctrl.getSnapshot().selection }
    }

    if (act === 'delete') {
      const miss = ensureEntitySelectedIfProvided()
      if (miss) return miss
      const deleted = ctrl.getSnapshot().selection
      if (!deleted || !deleted.id) {
        return { ok: false, httpStatus: 400, error: 'No entity or marker selected to delete' }
      }
      ctrl.deleteSelection()
      return { ok: true, action: act, deleted, snapshot: ctrl.getSnapshot() }
    }

    if (act === 'set-property') {
      const miss = ensureEntitySelectedIfProvided()
      if (miss) return miss
      if (!ctrl.getSnapshot().selection) {
        return { ok: false, httpStatus: 400, error: 'No selection active for set-property' }
      }
      if (typeof args.propertyPath !== 'string' || !args.propertyPath.trim()) {
        return { ok: false, httpStatus: 400, error: 'set-property requires propertyPath' }
      }
      ctrl.updateSelectedProperty(args.propertyPath.trim(), args.value)
      return { ok: true, action: act, selection: ctrl.getSnapshot().selection }
    }

    if (act === 'place-light') {
      if (!isNonNegativeInt(args.x) || !isNonNegativeInt(args.y)) {
        return { ok: false, httpStatus: 400, error: 'place-light requires non-negative integer x and y' }
      }
      let rgb: readonly [number, number, number] = [255, 224, 160]
      if (args.rgb !== undefined) {
        if (
          !Array.isArray(args.rgb) ||
          args.rgb.length !== 3 ||
          !args.rgb.every(c => isFiniteInt(c) && c >= 0 && c <= 255)
        ) {
          return { ok: false, httpStatus: 400, error: 'rgb must be [r, g, b] integers in 0..255' }
        }
        rgb = [args.rgb[0] as number, args.rgb[1] as number, args.rgb[2] as number]
      }
      ctrl.placeLightAt(args.x, args.y, rgb)
      return { ok: true, action: act, selection: ctrl.getSnapshot().selection }
    }

    if (act === 'place-jumppoint') {
      if (!isNonNegativeInt(args.x) || !isNonNegativeInt(args.y)) {
        return { ok: false, httpStatus: 400, error: 'place-jumppoint requires non-negative integer x and y' }
      }
      let destTile: readonly [number, number] | undefined
      if (args.destTile !== undefined) {
        if (
          !Array.isArray(args.destTile) ||
          args.destTile.length !== 2 ||
          !isNonNegativeInt(args.destTile[0]) ||
          !isNonNegativeInt(args.destTile[1])
        ) {
          return { ok: false, httpStatus: 400, error: 'destTile must be [x, y] non-negative integers' }
        }
        destTile = [args.destTile[0], args.destTile[1]]
      }
      ctrl.placeJumpPointAt(
        args.x,
        args.y,
        typeof args.destMapId === 'string' && args.destMapId.trim() ? args.destMapId.trim() : undefined,
        destTile,
      )
      return { ok: true, action: act, selection: ctrl.getSnapshot().selection }
    }

    if (act === 'place-tilescript') {
      if (!isNonNegativeInt(args.x) || !isNonNegativeInt(args.y)) {
        return { ok: false, httpStatus: 400, error: 'place-tilescript requires non-negative integer x and y' }
      }
      ctrl.placeTileScriptAt(
        args.x,
        args.y,
        typeof args.scriptId === 'string' && args.scriptId.trim() ? args.scriptId.trim() : '00000',
      )
      return { ok: true, action: act, selection: ctrl.getSnapshot().selection }
    }

    if (act === 'toggle-waypoint') {
      const miss = ensureEntitySelectedIfProvided()
      if (miss) return miss
      if (ctrl.getSnapshot().selection?.kind !== 'entity') {
        return { ok: false, httpStatus: 400, error: 'Select an NPC/entity before toggle-waypoint' }
      }
      if (!isNonNegativeInt(args.x) || !isNonNegativeInt(args.y)) {
        return { ok: false, httpStatus: 400, error: 'toggle-waypoint requires non-negative integer x and y' }
      }
      ctrl.toggleWaypointAt(args.x, args.y)
      return { ok: true, action: act, selection: ctrl.getSnapshot().selection }
    }

    if (act === 'move-waypoint') {
      const miss = ensureEntitySelectedIfProvided()
      if (miss) return miss
      if (ctrl.getSnapshot().selection?.kind !== 'entity') {
        return { ok: false, httpStatus: 400, error: 'Select an NPC/entity before move-waypoint' }
      }
      if (!isNonNegativeInt(args.waypointIndex) || !isNonNegativeInt(args.x) || !isNonNegativeInt(args.y)) {
        return {
          ok: false,
          httpStatus: 400,
          error: 'move-waypoint requires non-negative integers waypointIndex, x, and y',
        }
      }
      ctrl.moveWaypointVertex(args.waypointIndex, args.x, args.y, `mcp-wp-${Date.now()}`)
      return { ok: true, action: act, selection: ctrl.getSnapshot().selection }
    }

    return { ok: false, httpStatus: 400, error: `Unsupported entity action: ${act}` }
  }

  if (tool === 'map') {
    const act = String(args.action ?? '')
    if (act === 'list') {
      const maps = bridge ? await bridge.listMaps() : []
      return { ok: true, currentMapId: ctrl.getMapId(), maps }
    }
    if (act === 'switch') {
      if (typeof args.mapId !== 'string' || !args.mapId.trim()) {
        return { ok: false, httpStatus: 400, error: 'switch requires mapId' }
      }
      const switched = await ctrl.switchMap(args.mapId.trim())
      return { ok: switched, mapId: ctrl.getMapId(), snapshot: ctrl.getSnapshot() }
    }
    if (act === 'create') {
      if (typeof args.mapId !== 'string' || !args.mapId.trim()) {
        return { ok: false, httpStatus: 400, error: 'create requires mapId' }
      }
      const w = args.width === undefined ? 2 : args.width
      const h = args.height === undefined ? 2 : args.height
      if (!isFiniteInt(w) || w < 1 || w > 32 || !isFiniteInt(h) || h < 1 || h > 32) {
        return { ok: false, httpStatus: 400, error: 'width and height must be integers in 1..32' }
      }
      const created = await ctrl.createNewMap(args.mapId.trim(), w, h)
      return { ok: created, mapId: args.mapId.trim(), snapshot: ctrl.getSnapshot() }
    }
    if (act === 'jump') {
      if (!isNonNegativeInt(args.x) || !isNonNegativeInt(args.y)) {
        return { ok: false, httpStatus: 400, error: 'jump requires non-negative integer x and y' }
      }
      ctrl.jumpToTile(args.x, args.y)
      return { ok: true, snapshot: ctrl.getSnapshot() }
    }
    if (act === 'get-settings') {
      const settings = await ctrl.loadMapSettingsFromWorkspace(true)
      return { ok: true, mapId: ctrl.getMapId(), settings }
    }
    if (act === 'apply-preset') {
      const presetKey = typeof args.preset === 'string' ? args.preset.trim() : ''
      if (!Object.hasOwn(LIGHTING_PRESETS, presetKey)) {
        return {
          ok: false,
          httpStatus: 400,
          error: `Unknown map preset "${presetKey}". Expected one of: ${Object.keys(LIGHTING_PRESETS).join(', ')}`,
        }
      }
      const current = await ctrl.loadMapSettingsFromWorkspace(false)
      const next: EditorMapSettings = { ...current, ...LIGHTING_PRESETS[presetKey]! }
      ctrl.updateMapSettings(next)
      return { ok: true, mapId: ctrl.getMapId(), preset: presetKey, settings: next, snapshot: ctrl.getSnapshot() }
    }
    if (act === 'set-settings') {
      if (!isPlainRecord(args.settings)) {
        return { ok: false, httpStatus: 400, error: 'set-settings requires a settings JSON object' }
      }
      const current = await ctrl.loadMapSettingsFromWorkspace(false)
      const s = args.settings
      const next: EditorMapSettings = {
        displayName:
          typeof s.displayName === 'string' && s.displayName.trim() ? s.displayName.trim() : current.displayName,
        areaId: isNonNegativeInt(s.areaId) ? s.areaId : current.areaId,
        startLocation:
          Array.isArray(s.startLocation) &&
          s.startLocation.length === 2 &&
          isNonNegativeInt(s.startLocation[0]) &&
          isNonNegativeInt(s.startLocation[1])
            ? [s.startLocation[0], s.startLocation[1]]
            : current.startLocation,
        outdoorAmbientRgb:
          Array.isArray(s.outdoorAmbientRgb) &&
          s.outdoorAmbientRgb.length === 3 &&
          s.outdoorAmbientRgb.every(c => isFiniteInt(c) && c >= 0 && c <= 255)
            ? [s.outdoorAmbientRgb[0] as number, s.outdoorAmbientRgb[1] as number, s.outdoorAmbientRgb[2] as number]
            : current.outdoorAmbientRgb,
        indoorAmbientRgb:
          Array.isArray(s.indoorAmbientRgb) &&
          s.indoorAmbientRgb.length === 3 &&
          s.indoorAmbientRgb.every(c => isFiniteInt(c) && c >= 0 && c <= 255)
            ? [s.indoorAmbientRgb[0] as number, s.indoorAmbientRgb[1] as number, s.indoorAmbientRgb[2] as number]
            : current.indoorAmbientRgb,
        dayPhase:
          s.dayPhase === 'dawn' ||
          s.dayPhase === 'day' ||
          s.dayPhase === 'dusk' ||
          s.dayPhase === 'night' ||
          s.dayPhase === 'dungeon'
            ? s.dayPhase
            : current.dayPhase,
        weather:
          s.weather === 'clear' ||
          s.weather === 'overcast' ||
          s.weather === 'rain' ||
          s.weather === 'storm' ||
          s.weather === 'fog'
            ? s.weather
            : current.weather,
        torchLightPreview: typeof s.torchLightPreview === 'boolean' ? s.torchLightPreview : current.torchLightPreview,
        dayNightCycle: typeof s.dayNightCycle === 'boolean' ? s.dayNightCycle : current.dayNightCycle,
      }
      ctrl.updateMapSettings(next)
      return { ok: true, mapId: ctrl.getMapId(), settings: next, snapshot: ctrl.getSnapshot() }
    }
    return { ok: false, httpStatus: 400, error: `Unsupported map action: ${act}` }
  }

  if (tool === 'database') {
    if (!bridge) return { ok: false, httpStatus: 501, error: 'Desktop editor IPC bridge is unavailable' }
    if (args.action === 'reload-rules') {
      const rules = await ctrl.refreshModdableRulesRegistry()
      return {
        ok: true,
        rulesVersionEpoch: rules.versionEpoch,
        extendedVersionEpoch: getActiveExtendedRules().versionEpoch,
        snapshot: ctrl.getSnapshot(),
      }
    }
    const EXTENDED_CATALOGS = new Set<ExtendedModdableCatalogName>([
      'backgrounds',
      'starting-shop',
      'auto-schemes',
      'trainers',
      'altars',
      'companions',
      'spells',
      'schematics',
      'weapon-profiles',
      'crafted-devices',
      'consumables',
      'transitions',
      'fast-travel',
      'story-gates',
    ])
    const PHASE3_RULE_DOMAINS = new Set<SparseOverrideDomain>([
      'quests',
      'quest-templates',
      'encounters',
      'overland-locations',
      'follower-morality',
    ])
    const domain = String(args.domain ?? '') as SparseOverrideDomain
    if (!SPARSE_OVERRIDE_DOMAINS.includes(domain)) {
      return { ok: false, httpStatus: 400, error: `Invalid sparse override domain: ${String(args.domain)}` }
    }
    const isRuleDomain = EXTENDED_CATALOGS.has(domain as ExtendedModdableCatalogName) || PHASE3_RULE_DOMAINS.has(domain)
    const listRuleRecordsForDomain = (): ReadonlyArray<Record<string, unknown>> => {
      if (EXTENDED_CATALOGS.has(domain as ExtendedModdableCatalogName)) {
        return listExtendedModdableCatalogRecords(domain as ExtendedModdableCatalogName)
      }
      const p3 = getActiveModdableRules()
      switch (domain) {
        case 'quests':
          return p3.questsList as unknown as ReadonlyArray<Record<string, unknown>>
        case 'quest-templates':
          return p3.questTemplatesList as unknown as ReadonlyArray<Record<string, unknown>>
        case 'encounters':
          return p3.encountersList as unknown as ReadonlyArray<Record<string, unknown>>
        case 'overland-locations':
          return p3.overlandLocationsList as unknown as ReadonlyArray<Record<string, unknown>>
        case 'follower-morality':
          return p3.followerMorality as unknown as ReadonlyArray<Record<string, unknown>>
        default:
          return []
      }
    }
    if (args.action === 'list-rules') {
      if (!isRuleDomain) {
        return {
          ok: false,
          httpStatus: 400,
          error: `list-rules supports moddable rule catalogs (${[...EXTENDED_CATALOGS, ...PHASE3_RULE_DOMAINS].join(', ')})`,
        }
      }
      await ctrl.refreshModdableRulesRegistry()
      const all = listRuleRecordsForDomain()
      const q = typeof args.query === 'string' ? args.query.trim().toLowerCase() : ''
      const limit =
        typeof args.limit === 'number' && Number.isInteger(args.limit) ? Math.max(1, Math.min(300, args.limit)) : 80
      const filtered = q ? all.filter(rec => JSON.stringify(rec).toLowerCase().includes(q)) : all
      return {
        ok: true,
        domain,
        totalCount: all.length,
        returnedCount: Math.min(limit, filtered.length),
        records: filtered.slice(0, limit),
      }
    }
    const rawKey = typeof args.recordKey === 'string' ? args.recordKey.trim().replace(/\.json$/i, '') : ''
    let relPath: string
    try {
      relPath = buildSparseOverridePath(domain, rawKey)
    } catch (err) {
      return {
        ok: false,
        httpStatus: 400,
        error: err instanceof Error ? err.message : 'Invalid recordKey',
      }
    }
    const safeFileKey = rawKey.replaceAll(':', '__')
    const existing = await bridge.readJson<Record<string, unknown>>(relPath)
    if (args.action === 'read' || args.action === 'get-rule') {
      let stockProto: unknown = null
      if (domain === 'prototypes') {
        stockProto = await bridge.readJson(`Prototypes/${rawKey}.json`)
      } else if (isRuleDomain) {
        await ctrl.refreshModdableRulesRegistry()
        const all = listRuleRecordsForDomain()
        stockProto =
          all.find(
            r =>
              String(r.id ?? r.questId ?? r.areaId ?? r.itemId ?? r.spellId ?? '') === rawKey ||
              String(r.id ?? r.questId ?? r.areaId ?? r.itemId ?? r.spellId ?? '').replaceAll(':', '__') ===
                safeFileKey,
          ) ?? null
      }
      return {
        ok: true,
        domain,
        recordKey: rawKey,
        overridePath: relPath,
        override: existing,
        record: stockProto,
        stockBase: stockProto,
      }
    }
    if (args.action === 'write-override' || args.action === 'upsert-rule') {
      if (!isPlainRecord(args.patch)) {
        return { ok: false, httpStatus: 400, error: 'write-override requires a plain JSON patch object' }
      }
      if (bridge.modWorkspaces) {
        await bridge.modWorkspaces.ensureWritable()
      }
      await bridge.writeJson(relPath, args.patch)
      ctrl.recordDatabaseOverride(domain, rawKey, relPath, existing, args.patch, { autoRefreshRules: false })
      if (isRuleDomain) {
        await ctrl.refreshModdableRulesRegistry()
      }
      return { ok: true, domain, recordKey: rawKey, overridePath: relPath, snapshot: ctrl.getSnapshot() }
    }
    if (args.action === 'revert-override' || args.action === 'revert-rule') {
      if (existing !== null) {
        await bridge.deleteFile(relPath, false)
      } else {
        await bridge.deleteFile(relPath, false).catch(err => {
          const msg = err instanceof Error ? err.message : String(err)
          if (!/ENOENT|not exist|not found/i.test(msg)) throw err
        })
      }
      ctrl.recordDatabaseOverride(domain, rawKey, relPath, existing, null, { autoRefreshRules: false })
      if (isRuleDomain) {
        await ctrl.refreshModdableRulesRegistry()
      }
      return {
        ok: true,
        domain,
        recordKey: rawKey,
        overridePath: relPath,
        reverted: true,
        snapshot: ctrl.getSnapshot(),
      }
    }
    return { ok: false, httpStatus: 400, error: `Unsupported database action: ${String(args.action)}` }
  }

  if (tool === 'script_dialogue') {
    if (!bridge) return { ok: false, httpStatus: 501, error: 'Desktop editor IPC bridge is unavailable' }
    const kind = String(args.kind ?? '')
    const rawPath = typeof args.relPath === 'string' ? args.relPath : ''
    const relPath = validateAuthoringRelPath(kind, rawPath)
    if (!relPath) {
      return {
        ok: false,
        httpStatus: 400,
        error: `relPath "${rawPath}" does not match required workspace directory/extension for kind "${kind}"`,
      }
    }
    if (args.action === 'read') {
      const content = bridge.readText
        ? await bridge.readText(relPath)
        : JSON.stringify(await bridge.readJson(relPath), null, 2)
      return { ok: true, kind, relPath, content }
    }
    if (args.action === 'write') {
      if (typeof args.content !== 'string') {
        return { ok: false, httpStatus: 400, error: 'write requires string content' }
      }
      await bridge.modWorkspaces?.ensureWritable?.()
      let written: unknown
      if (kind === 'script') {
        if (!bridge.writeText) {
          return { ok: false, httpStatus: 501, error: 'writeText bridge is unavailable' }
        }
        written = await bridge.writeText(relPath, args.content)
        const scriptStem = relPath.split('/').pop()?.replace(/\.ts$/i, '') ?? relPath
        const reply = await bridge.studioAuthority?.({
          type: 'editor:reload-script',
          scriptId: scriptStem,
          tsSource: args.content,
        })
        if (reply && !reply.ok) {
          return { ok: false, httpStatus: 422, error: reply.error ?? 'Script hot-reload failed', written }
        }
      } else {
        let parsedJson: unknown
        try {
          parsedJson = JSON.parse(args.content)
        } catch (err) {
          return {
            ok: false,
            httpStatus: 400,
            error: `Invalid JSON content for ${kind}: ${err instanceof Error ? err.message : String(err)}`,
          }
        }
        if (!isPlainRecord(parsedJson)) {
          return { ok: false, httpStatus: 400, error: `${kind} JSON content must be an object` }
        }
        written = await bridge.writeJson(relPath, parsedJson)
        if (kind === 'dialogue') {
          const dlgStem =
            relPath
              .split('/')
              .pop()
              ?.replace(/\.json$/i, '') ?? relPath
          const reply = await bridge.studioAuthority?.({
            type: 'editor:reload-dialogue',
            dialogueId: dlgStem,
            doc: parsedJson,
          })
          if (reply && !reply.ok) {
            return { ok: false, httpStatus: 422, error: reply.error ?? 'Dialogue hot-reload failed', written }
          }
        }
      }
      return { ok: true, kind, relPath, written }
    }
    if (args.action === 'hot-reload') {
      if (kind === 'quest') {
        return { ok: true, kind, relPath, authorityReply: null, note: 'Quest JSON overrides reload on read' }
      }
      if (kind === 'script') {
        const tsSource = bridge.readText ? await bridge.readText(relPath) : null
        if (typeof tsSource !== 'string') {
          return { ok: false, httpStatus: 404, error: `Script not found in workspace: ${relPath}` }
        }
        const scriptStem = relPath.split('/').pop()?.replace(/\.ts$/i, '') ?? relPath
        const reply = await bridge.studioAuthority?.({
          type: 'editor:reload-script',
          scriptId: scriptStem,
          tsSource,
        })
        if (reply && !reply.ok) {
          return {
            ok: false,
            httpStatus: 422,
            error: reply.error ?? 'Script hot-reload failed',
            authorityReply: reply,
          }
        }
        return { ok: true, kind, relPath, authorityReply: reply ?? null }
      }
      const doc = await bridge.readJson<Record<string, unknown>>(relPath)
      if (!isPlainRecord(doc)) {
        return { ok: false, httpStatus: 404, error: `Dialogue JSON not found in workspace: ${relPath}` }
      }
      const dlgStem =
        relPath
          .split('/')
          .pop()
          ?.replace(/\.json$/i, '') ?? relPath
      const reply = await bridge.studioAuthority?.({
        type: 'editor:reload-dialogue',
        dialogueId: dlgStem,
        doc,
      })
      if (reply && !reply.ok) {
        return {
          ok: false,
          httpStatus: 422,
          error: reply.error ?? 'Dialogue hot-reload failed',
          authorityReply: reply,
        }
      }
      return { ok: true, kind, relPath, authorityReply: reply ?? null }
    }
    return { ok: false, httpStatus: 400, error: `Unsupported script_dialogue action: ${String(args.action)}` }
  }

  if (tool === 'playtest') {
    const act = String(args.action ?? '')
    if (act === 'play') {
      await ctrl.startPlayInEditor()
      return { ok: true, action: act, snapshot: ctrl.getSnapshot() }
    }
    if (act === 'live-docked') {
      const enabled = typeof args.enabled === 'boolean' ? args.enabled : true
      const simMode = await ctrl.toggleLiveDockedSimulation(enabled)
      return { ok: true, action: act, simMode, snapshot: ctrl.getSnapshot() }
    }
    if (act === 'pause') {
      if (ctrl.getSnapshot().liveDockedActive) {
        await ctrl.toggleLiveDockedSimulation(false)
      } else {
        await ctrl.stopPlayInEditor(false)
      }
      return { ok: true, action: act, snapshot: ctrl.getSnapshot() }
    }
    if (act === 'step') {
      await ctrl.stepSimulationTick()
      return { ok: true, action: act, snapshot: ctrl.getSnapshot() }
    }
    if (act === 'reset-baseline') {
      await ctrl.stopPlayInEditor(true)
      return { ok: true, action: act, snapshot: ctrl.getSnapshot() }
    }
    if (act === 'set-clock') {
      if (!isFiniteInt(args.hour) || args.hour < 0 || args.hour > 23) {
        return { ok: false, httpStatus: 400, error: 'set-clock requires integer hour in 0..23' }
      }
      const minute = args.minute === undefined ? 0 : args.minute
      if (!isFiniteInt(minute) || minute < 0 || minute > 59) {
        return { ok: false, httpStatus: 400, error: 'set-clock minute must be an integer in 0..59' }
      }
      let timeScale: number | undefined
      if (args.timeScale !== undefined) {
        if (
          typeof args.timeScale !== 'number' ||
          !Number.isFinite(args.timeScale) ||
          args.timeScale < 0 ||
          args.timeScale > 120
        ) {
          return { ok: false, httpStatus: 400, error: 'set-clock timeScale must be a finite number in 0..120' }
        }
        timeScale = args.timeScale
      }
      const worldClock = await ctrl.setWorldClock(args.hour, minute, timeScale)
      return { ok: true, action: act, worldClock, snapshot: ctrl.getSnapshot() }
    }
    if (act === 'timeline-status') {
      const timeline = await ctrl.refreshTimeline()
      const snap = ctrl.getSnapshot()
      return { ok: true, action: act, worldClock: snap.worldClock, timeline }
    }
    if (act === 'timeline-scrub') {
      if (!isNonNegativeInt(args.frameIndex)) {
        return { ok: false, httpStatus: 400, error: 'timeline-scrub requires non-negative integer frameIndex' }
      }
      const timeline = await ctrl.scrubTimeline(args.frameIndex)
      const snap = ctrl.getSnapshot()
      return {
        ok: true,
        action: act,
        frameIndex: args.frameIndex,
        worldClock: snap.worldClock,
        timeline,
        snapshot: snap,
      }
    }
    return { ok: false, httpStatus: 400, error: `Unsupported playtest action: ${act}` }
  }

  if (tool === 'ai') {
    if (!ctrl.getSnapshot().active) await ctrl.enterEditorMode()
    const act = String(args.action ?? '')

    if (act === 'list-packets') {
      const packets = await ctrl.loadAiPacketCatalog(false)
      return { ok: true, action: act, count: packets.length, packets }
    }

    if (act === 'inspect-npc') {
      if (typeof args.entityId === 'string' && args.entityId.trim()) {
        if (!ctrl.selectEntityById(args.entityId.trim())) {
          return { ok: false, httpStatus: 404, error: `Entity not found: ${args.entityId}` }
        }
      } else if (isNonNegativeInt(args.x) && isNonNegativeInt(args.y)) {
        ctrl.selectAtTile(args.x, args.y, false)
      }
      await ctrl.refreshLiveTelemetry()
      const snap = ctrl.getSnapshot()
      return {
        ok: true,
        action: act,
        selection: snap.selection,
        explanation: snap.selectedAiExplanation,
        worldClock: snap.worldClock,
        liveActors: snap.liveActors,
      }
    }

    if (act === 'tune-packet') {
      if (!isNonNegativeInt(args.packetId) || args.packetId > 4096) {
        return { ok: false, httpStatus: 400, error: 'tune-packet requires integer packetId in 0..4096' }
      }
      if (args.revert === true) {
        const packet = await ctrl.tuneAiPacket(args.packetId, null)
        return { ok: true, action: act, reverted: true, packet, snapshot: ctrl.getSnapshot() }
      }
      if (!isPlainRecord(args.patch)) {
        return { ok: false, httpStatus: 400, error: 'tune-packet requires patch object (or revert: true)' }
      }
      const packet = await ctrl.tuneAiPacket(args.packetId, args.patch)
      return { ok: true, action: act, packet, snapshot: ctrl.getSnapshot() }
    }

    if (act === 'probe-path-los') {
      if (
        !Array.isArray(args.from) ||
        args.from.length !== 2 ||
        !isNonNegativeInt(args.from[0]) ||
        !isNonNegativeInt(args.from[1]) ||
        !Array.isArray(args.to) ||
        args.to.length !== 2 ||
        !isNonNegativeInt(args.to[0]) ||
        !isNonNegativeInt(args.to[1])
      ) {
        return {
          ok: false,
          httpStatus: 400,
          error: 'probe-path-los requires from: [x, y] and to: [x, y] integer pairs',
        }
      }
      const probeReport = await ctrl.probePathAndLos(
        [args.from[0], args.from[1]],
        [args.to[0], args.to[1]],
        typeof args.canOpenDoors === 'boolean' ? args.canOpenDoors : undefined,
      )
      return { ok: true, action: act, probeReport }
    }

    if (act === 'sandbox') {
      const sbAct = String(args.sandboxAction ?? '')
      if (sbAct !== 'spawn-dummy' && sbAct !== 'provoke' && sbAct !== 'calm') {
        return {
          ok: false,
          httpStatus: 400,
          error: 'sandbox requires sandboxAction: "spawn-dummy" | "provoke" | "calm"',
        }
      }
      let tile: readonly [number, number] | undefined
      if (args.tile !== undefined) {
        if (
          !Array.isArray(args.tile) ||
          args.tile.length !== 2 ||
          !isNonNegativeInt(args.tile[0]) ||
          !isNonNegativeInt(args.tile[1])
        ) {
          return { ok: false, httpStatus: 400, error: 'sandbox tile must be [x, y] non-negative integers' }
        }
        tile = [args.tile[0], args.tile[1]]
      }
      const entityId = typeof args.entityId === 'string' && args.entityId.trim() ? args.entityId.trim() : undefined
      const ok = await ctrl.runAiSandboxAction(sbAct, entityId, tile)
      if (!ok) {
        return {
          ok: false,
          httpStatus: 422,
          error: `AI sandbox action "${sbAct}" could not execute`,
          action: act,
          sandboxAction: sbAct,
        }
      }
      return { ok: true, action: act, sandboxAction: sbAct, snapshot: ctrl.getSnapshot() }
    }

    return { ok: false, httpStatus: 400, error: `Unsupported ai action: ${act}` }
  }

  if (tool === 'history') {
    const act = String(args.action ?? '')
    const rawSteps = args.steps === undefined ? 1 : args.steps
    if (!isFiniteInt(rawSteps) || rawSteps < 1 || rawSteps > MAX_HISTORY_STEPS) {
      return { ok: false, httpStatus: 400, error: `steps must be an integer between 1 and ${MAX_HISTORY_STEPS}` }
    }
    if (act === 'undo') {
      for (let i = 0; i < rawSteps; i++) ctrl.undo()
      return { ok: true, action: act, steps: rawSteps, snapshot: ctrl.getSnapshot() }
    }
    if (act === 'redo') {
      for (let i = 0; i < rawSteps; i++) ctrl.redo()
      return { ok: true, action: act, steps: rawSteps, snapshot: ctrl.getSnapshot() }
    }
    if (!bridge?.modGit) {
      return { ok: false, httpStatus: 501, error: 'Embedded isomorphic-git bridge is unavailable' }
    }
    if (act === 'git-status') return { ok: true, status: await bridge.modGit.status() }
    if (act === 'git-diff') {
      if (typeof args.filepath !== 'string' || !args.filepath.trim()) {
        return { ok: false, httpStatus: 400, error: 'git-diff requires filepath' }
      }
      return { ok: true, diff: await bridge.modGit.diff(args.filepath.trim()) }
    }
    if (act === 'git-commit') {
      if (typeof args.message !== 'string' || !args.message.trim()) {
        return { ok: false, httpStatus: 400, error: 'git-commit requires message' }
      }
      const author = typeof args.authorName === 'string' && args.authorName.trim() ? args.authorName.trim() : undefined
      return { ok: true, commit: await bridge.modGit.commit(args.message.trim(), author) }
    }
    if (act === 'git-log') return { ok: true, commits: await bridge.modGit.log(rawSteps > 1 ? rawSteps : 20) }
    if (act === 'git-branch') {
      if (typeof args.ref !== 'string' || !args.ref.trim()) {
        return { ok: false, httpStatus: 400, error: 'git-branch requires ref' }
      }
      return { ok: true, result: await bridge.modGit.createBranch(args.ref.trim(), true) }
    }
    if (act === 'git-switch') {
      if (typeof args.ref !== 'string' || !args.ref.trim()) {
        return { ok: false, httpStatus: 400, error: 'git-switch requires ref' }
      }
      return { ok: true, result: await bridge.modGit.switchBranch(args.ref.trim()) }
    }
    if (act === 'git-tag') {
      if (typeof args.ref !== 'string' || !args.ref.trim()) {
        return { ok: false, httpStatus: 400, error: 'git-tag requires ref' }
      }
      return { ok: true, result: await bridge.modGit.createTag(args.ref.trim()) }
    }
    if (act === 'git-restore') {
      if (typeof args.filepath !== 'string' || !args.filepath.trim()) {
        return { ok: false, httpStatus: 400, error: 'git-restore requires filepath' }
      }
      const ref = typeof args.ref === 'string' && args.ref.trim() ? args.ref.trim() : undefined
      return { ok: true, result: await bridge.modGit.restoreFile(args.filepath.trim(), ref) }
    }
    return { ok: false, httpStatus: 400, error: `Unsupported history action: ${act}` }
  }

  if (tool === 'mod') {
    const act = String(args.action ?? '')
    if (act === 'save-dirty') {
      const saved = await ctrl.saveDirty()
      return { ok: true, ...saved, snapshot: ctrl.getSnapshot() }
    }
    if (act === 'validate') {
      let kinds: readonly DiagnosticKind[] = VALID_DIAGNOSTICS
      if (args.diagnosticKind !== undefined) {
        if (
          typeof args.diagnosticKind !== 'string' ||
          !(VALID_DIAGNOSTICS as readonly string[]).includes(args.diagnosticKind)
        ) {
          return {
            ok: false,
            httpStatus: 400,
            error: `Invalid diagnosticKind "${String(args.diagnosticKind)}". Expected one of: ${VALID_DIAGNOSTICS.join(', ')}`,
          }
        }
        kinds = [args.diagnosticKind as DiagnosticKind]
      }
      const accumulated: EditorDiagnosticIssue[] = []
      for (const k of kinds) {
        accumulated.push(...ctrl.runDiagnostic(k))
      }
      return { ok: true, issues: accumulated, snapshotDiagnostics: ctrl.getSnapshot().diagnostics }
    }
    if (!bridge?.modWorkspaces) {
      return { ok: false, httpStatus: 501, error: 'ModWorkspaceHost bridge is unavailable' }
    }
    if (act === 'list') {
      return { ok: true, mods: await bridge.modWorkspaces.list(), activeModId: ctrl.getSnapshot().activeModId }
    }
    if (act === 'ensure-writable') {
      const mod = await bridge.modWorkspaces.ensureWritable()
      await ctrl.refreshWorkspaceMeta()
      return { ok: true, mod, snapshot: ctrl.getSnapshot() }
    }
    if (act === 'create') {
      if (typeof args.modId !== 'string' || !args.modId.trim()) {
        return { ok: false, httpStatus: 400, error: 'create requires modId' }
      }
      const mod = await bridge.modWorkspaces.create({
        id: args.modId.trim(),
        name: typeof args.name === 'string' && args.name.trim() ? args.name.trim() : args.modId.trim(),
        ...(typeof args.author === 'string' ? { author: args.author } : {}),
        ...(typeof args.description === 'string' ? { description: args.description } : {}),
        ...(typeof args.semver === 'string' ? { semver: args.semver } : {}),
      })
      await ctrl.refreshWorkspaceMeta()
      return { ok: true, mod, snapshot: ctrl.getSnapshot() }
    }
    if (act === 'activate') {
      await bridge.modWorkspaces.setActive(
        typeof args.modId === 'string' && args.modId.trim() ? args.modId.trim() : null,
      )
      await ctrl.refreshWorkspaceMeta()
      return { ok: true, snapshot: ctrl.getSnapshot() }
    }
    if (act === 'set-enabled') {
      if (typeof args.modId !== 'string' || !args.modId.trim() || typeof args.enabled !== 'boolean') {
        return { ok: false, httpStatus: 400, error: 'set-enabled requires modId and boolean enabled' }
      }
      const mods = await bridge.modWorkspaces.setEnabled(args.modId.trim(), args.enabled)
      await ctrl.refreshWorkspaceMeta()
      return { ok: true, mods, snapshot: ctrl.getSnapshot() }
    }
    if (act === 'reorder') {
      if (
        !Array.isArray(args.orderedIds) ||
        !args.orderedIds.every((id): id is string => typeof id === 'string' && id.trim().length > 0)
      ) {
        return { ok: false, httpStatus: 400, error: 'reorder requires an array of non-empty string mod IDs' }
      }
      const mods = await bridge.modWorkspaces.reorder(args.orderedIds.map(id => id.trim()))
      await ctrl.refreshWorkspaceMeta()
      return { ok: true, mods }
    }
    if (act === 'export-package') {
      const name =
        typeof args.archivePath === 'string' && args.archivePath.trim() ? args.archivePath.trim() : 'worlded-mod'
      if (!/^[A-Za-z0-9._-]{1,128}$/.test(name) || name === '.' || name === '..') {
        return { ok: false, httpStatus: 400, error: 'export-package archivePath must be a simple filename slug' }
      }
      const exported = await ctrl.exportOamod(name)
      return { ok: Boolean(exported), exported }
    }
    if (act === 'import-package') {
      if (!bridge.modWorkspaces.importPackage) {
        return { ok: false, httpStatus: 501, error: 'importPackage bridge is unavailable' }
      }
      if (typeof args.confinedArchivePath !== 'string' || !args.confinedArchivePath) {
        return { ok: false, httpStatus: 400, error: 'import-package requires a confined local-data .oamod archivePath' }
      }
      const imported = await bridge.modWorkspaces.importPackage(args.confinedArchivePath, true)
      await ctrl.refreshWorkspaceMeta()
      return { ok: true, imported }
    }
    return { ok: false, httpStatus: 400, error: `Unsupported mod action: ${act}` }
  }

  if (tool === 'quest_encounter') {
    const act = String(args.action ?? '')
    const snap = await ctrl.refreshModdableRulesRegistry().catch(() => getActiveModdableRules())
    const qFilter = typeof args.query === 'string' ? args.query.trim().toLowerCase() : ''

    if (act === 'list-quests') {
      const lim = isFiniteInt(args.limit) && args.limit > 0 ? Math.min(500, args.limit) : 100
      const items = snap.questsList
        .filter(
          q =>
            !qFilter ||
            String(q.questId).includes(qFilter) ||
            q.title.toLowerCase().includes(qFilter) ||
            (q.region ?? '').toLowerCase().includes(qFilter),
        )
        .slice(0, lim)
        .map(q => ({
          ...q,
          xpReward: typeof q.xpOverride === 'number' ? q.xpOverride : (snap.questXp.xpByLevel[q.level] ?? 1000),
        }))
      return { ok: true, count: items.length, quests: items }
    }

    if (act === 'get-quest') {
      if (!isFiniteInt(args.questId) || args.questId < 1 || args.questId > 999999) {
        return { ok: false, httpStatus: 400, error: 'get-quest requires integer questId in 1..999999' }
      }
      const quest = snap.questsById[args.questId]
      if (!quest) return { ok: false, httpStatus: 404, error: `Quest #${args.questId} not found` }
      return {
        ok: true,
        quest,
        xpReward:
          typeof quest.xpOverride === 'number' ? quest.xpOverride : (snap.questXp.xpByLevel[quest.level] ?? 1000),
      }
    }

    if (act === 'upsert-quest') {
      if (!bridge) return { ok: false, httpStatus: 501, error: 'Desktop editor IPC bridge is unavailable' }
      if (!isFiniteInt(args.questId) || args.questId < 1 || args.questId > 999999) {
        return { ok: false, httpStatus: 400, error: 'upsert-quest requires integer questId in 1..999999' }
      }
      if (!isPlainRecord(args.patch)) {
        return { ok: false, httpStatus: 400, error: 'upsert-quest requires a plain JSON patch object' }
      }
      await bridge.modWorkspaces?.ensureWritable?.()
      const base = snap.questsById[args.questId] ?? {}
      const norm = normalizeModdableQuestRecord({ ...base, ...args.patch, questId: args.questId }, args.questId, true)
      if (!norm) return { ok: false, httpStatus: 400, error: 'Invalid quest payload' }
      const key = String(norm.questId)
      const relPath = buildSparseOverridePath('quests', key)
      const prev = await bridge.readJson<Record<string, unknown>>(relPath).catch(() => null)
      const payload: Record<string, unknown> = { $mode: 'create', ...norm }
      delete payload.isModOverride
      await bridge.writeJson(relPath, payload)
      ctrl.recordDatabaseOverride('quests', key, relPath, prev, payload, { autoRefreshRules: false })
      await ctrl.refreshModdableRulesRegistry()
      return { ok: true, quest: norm, overridePath: relPath, snapshot: ctrl.getSnapshot() }
    }

    if (act === 'revert-quest') {
      if (!bridge) return { ok: false, httpStatus: 501, error: 'Desktop editor IPC bridge is unavailable' }
      if (!isFiniteInt(args.questId) || args.questId < 1 || args.questId > 999999) {
        return { ok: false, httpStatus: 400, error: 'revert-quest requires integer questId in 1..999999' }
      }
      const key = String(args.questId)
      const relPath = buildSparseOverridePath('quests', key)
      const prev = await bridge.readJson<Record<string, unknown>>(relPath).catch(() => null)
      await bridge.deleteFile(relPath, false)
      ctrl.recordDatabaseOverride('quests', key, relPath, prev, null, { autoRefreshRules: false })
      await ctrl.refreshModdableRulesRegistry()
      return { ok: true, revertedQuestId: args.questId, overridePath: relPath }
    }

    if (act === 'set-quest-state') {
      if (!bridge?.studioAuthority) {
        return { ok: false, httpStatus: 501, error: 'Studio Authority bridge is unavailable' }
      }
      if (
        !isFiniteInt(args.questId) ||
        args.questId < 1 ||
        !isFiniteInt(args.state) ||
        args.state < 0 ||
        args.state > 6
      ) {
        return { ok: false, httpStatus: 400, error: 'set-quest-state requires questId >= 1 and integer state in 0..6' }
      }
      const reply = await bridge.studioAuthority({
        type: 'editor:set-quest-state',
        questId: args.questId,
        state: args.state,
        ...(isFiniteInt(args.heroLevel) ? { heroLevel: args.heroLevel } : {}),
        forceRedeem: args.forceRedeem !== false,
      })
      if (!reply.ok) return { ok: false, httpStatus: 422, error: reply.error ?? 'set-quest-state failed' }
      return { ok: true, report: reply.questStateReport, timeline: reply.timeline }
    }

    if (act === 'list-quest-templates') {
      const templates = snap.questTemplatesList.filter(
        t => !qFilter || t.id.toLowerCase().includes(qFilter) || t.name.toLowerCase().includes(qFilter),
      )
      return { ok: true, count: templates.length, templates }
    }

    if (act === 'upsert-quest-template') {
      if (!bridge) return { ok: false, httpStatus: 501, error: 'Desktop editor IPC bridge is unavailable' }
      const rawId = typeof args.templateId === 'string' ? args.templateId.trim() : ''
      if (!rawId || !/^[A-Za-z0-9_-]{1,80}$/.test(rawId) || !isPlainRecord(args.patch)) {
        return { ok: false, httpStatus: 400, error: 'upsert-quest-template requires templateId slug and patch object' }
      }
      await bridge.modWorkspaces?.ensureWritable?.()
      const base = snap.questTemplatesById[rawId] ?? {}
      const norm = normalizeRandomQuestTemplate({ ...base, ...args.patch, id: rawId }, rawId, true)
      if (!norm) return { ok: false, httpStatus: 400, error: 'Invalid quest template payload' }
      const relPath = buildSparseOverridePath('quest-templates', norm.id)
      const prev = await bridge.readJson<Record<string, unknown>>(relPath).catch(() => null)
      const payload: Record<string, unknown> = { $mode: 'create', ...norm }
      delete payload.isModOverride
      await bridge.writeJson(relPath, payload)
      ctrl.recordDatabaseOverride('quest-templates', norm.id, relPath, prev, payload, { autoRefreshRules: false })
      await ctrl.refreshModdableRulesRegistry()
      return { ok: true, template: norm, overridePath: relPath }
    }

    if (act === 'roll-random-quest') {
      const templateId = typeof args.templateId === 'string' ? args.templateId.trim() : undefined
      const rolled = rollProceduralQuestFromTemplate({
        templateId,
        heroLevel: isFiniteInt(args.heroLevel) ? args.heroLevel : 5,
        ...(isFiniteInt(args.questId) && args.questId > 0 && args.questId <= 999999 ? { questId: args.questId } : {}),
        ...(isFiniteInt(args.seed) ? { seed: args.seed } : {}),
        rulesSnapshot: snap,
      })
      if (!rolled) return { ok: false, httpStatus: 404, error: `Quest template "${templateId ?? ''}" not found` }
      let liveReport: unknown = null
      if (args.injectLive === true) {
        if (!bridge?.studioAuthority) {
          return { ok: false, httpStatus: 501, error: 'Studio Authority bridge is required when injectLive is true' }
        }
        await bridge.modWorkspaces?.ensureWritable?.()
        const key = String(rolled.questId)
        const relPath = buildSparseOverridePath('quests', key)
        const prev = await bridge.readJson<Record<string, unknown>>(relPath).catch(() => null)
        const payload: Record<string, unknown> = {
          $mode: 'create',
          questId: rolled.questId,
          title: rolled.title,
          dumbTitle: rolled.dumbTitle,
          description: rolled.description,
          dumbDescription: rolled.dumbDescription,
          region: rolled.region,
          level: rolled.level,
          xpOverride: rolled.xpReward,
          alignmentDelta: rolled.alignmentDelta,
          repeatable: true,
        }
        await bridge.writeJson(relPath, payload)
        ctrl.recordDatabaseOverride('quests', key, relPath, prev, payload, { autoRefreshRules: false })
        await ctrl.refreshModdableRulesRegistry()
        const reply = await bridge.studioAuthority({
          type: 'editor:set-quest-state',
          questId: rolled.questId,
          state: 2,
          forceRedeem: true,
        })
        liveReport = reply?.questStateReport ?? null
      }
      return { ok: true, rolledQuest: rolled, ...(liveReport ? { liveReport } : {}) }
    }

    if (act === 'list-encounters') {
      const encounters = snap.encountersList.filter(
        e => !qFilter || e.id.toLowerCase().includes(qFilter) || e.title.toLowerCase().includes(qFilter),
      )
      return { ok: true, count: encounters.length, rollRules: snap.encounterRollRules, encounters }
    }

    if (act === 'upsert-encounter') {
      if (!bridge) return { ok: false, httpStatus: 501, error: 'Desktop editor IPC bridge is unavailable' }
      const rawId = typeof args.encounterId === 'string' ? args.encounterId.trim() : ''
      if (!rawId || !/^[A-Za-z0-9_-]{1,80}$/.test(rawId) || !isPlainRecord(args.patch)) {
        return { ok: false, httpStatus: 400, error: 'upsert-encounter requires encounterId slug and patch object' }
      }
      await bridge.modWorkspaces?.ensureWritable?.()
      const base = snap.encountersById[rawId] ?? {}
      const norm = normalizeOverlandEncounter({ ...base, ...args.patch, id: rawId }, rawId, true)
      if (!norm) return { ok: false, httpStatus: 400, error: 'Invalid overland encounter payload' }
      const relPath = buildSparseOverridePath('encounters', norm.id)
      const prev = await bridge.readJson<Record<string, unknown>>(relPath).catch(() => null)
      const payload: Record<string, unknown> = { $mode: 'create', ...norm }
      delete payload.isModOverride
      await bridge.writeJson(relPath, payload)
      ctrl.recordDatabaseOverride('encounters', norm.id, relPath, prev, payload, { autoRefreshRules: false })
      await ctrl.refreshModdableRulesRegistry()
      return { ok: true, encounter: norm, overridePath: relPath }
    }

    if (act === 'revert-encounter') {
      if (!bridge) return { ok: false, httpStatus: 501, error: 'Desktop editor IPC bridge is unavailable' }
      const rawId = typeof args.encounterId === 'string' ? args.encounterId.trim() : ''
      if (!rawId || !/^[A-Za-z0-9_-]{1,80}$/.test(rawId)) {
        return { ok: false, httpStatus: 400, error: 'revert-encounter requires encounterId slug' }
      }
      const relPath = buildSparseOverridePath('encounters', rawId)
      const prev = await bridge.readJson<Record<string, unknown>>(relPath).catch(() => null)
      await bridge.deleteFile(relPath, false)
      ctrl.recordDatabaseOverride('encounters', rawId, relPath, prev, null, { autoRefreshRules: false })
      await ctrl.refreshModdableRulesRegistry()
      return { ok: true, revertedEncounterId: rawId, overridePath: relPath }
    }

    if (act === 'simulate-encounter-roll') {
      const dist =
        typeof args.distanceWorld === 'number' && Number.isFinite(args.distanceWorld)
          ? Math.max(0, Math.min(10000, args.distanceWorld))
          : 320
      const story = isFiniteInt(args.storyState) ? args.storyState : 4
      const prowl = isFiniteInt(args.prowlingRanks) ? args.prowlingRanks : 0
      const pe = isFiniteInt(args.perception) ? args.perception : 8
      const trials = isFiniteInt(args.trials) ? args.trials : 200
      const biome =
        args.biome === 'road' || args.biome === 'plains' || args.biome === 'forest' || args.biome === 'mountains'
          ? (args.biome as ModdableTravelTerrain)
          : undefined
      const summary = simulateOverlandEncounterDistribution(
        {
          totalDistanceWorld: dist,
          totalHours: Math.max(2, Math.round(dist * 0.08)),
          storyState: story,
          prowlingRanks: prowl,
          perception: pe,
          wearingMolocheanAmulet: Boolean(args.disguiseEquipped),
          ...(biome ? { biome } : {}),
        },
        trials,
        snap,
      )
      return { ok: true, simulation: summary }
    }

    if (act === 'spawn-encounter') {
      if (!bridge?.studioAuthority) {
        return { ok: false, httpStatus: 501, error: 'Studio Authority bridge is unavailable' }
      }
      const rawId = typeof args.encounterId === 'string' ? args.encounterId.trim() : ''
      if (!rawId) return { ok: false, httpStatus: 400, error: 'spawn-encounter requires encounterId' }
      const tile =
        Array.isArray(args.tile) &&
        args.tile.length === 2 &&
        isNonNegativeInt(args.tile[0]) &&
        isNonNegativeInt(args.tile[1])
          ? ([args.tile[0], args.tile[1]] as const)
          : ctrl.getSnapshot().cursorTile
      const reply = await bridge.studioAuthority({
        type: 'editor:spawn-encounter-preview',
        encounterId: rawId,
        tile,
        provoke: args.provoke !== false,
      })
      if (!reply.ok) return { ok: false, httpStatus: 422, error: reply.error ?? 'spawn-encounter failed' }
      return { ok: true, spawnedEntityIds: reply.spawnedEncounterEntityIds ?? [], timeline: reply.timeline }
    }

    if (act === 'list-overland-locations') {
      return {
        ok: true,
        count: snap.overlandLocationsList.length,
        terrainSpeedFactors: snap.terrainSpeedFactors,
        locations: snap.overlandLocationsList,
      }
    }

    if (act === 'upsert-overland-location') {
      if (!bridge) return { ok: false, httpStatus: 501, error: 'Desktop editor IPC bridge is unavailable' }
      const rawId = typeof args.locationId === 'string' ? args.locationId.trim() : ''
      if (!rawId || !/^[A-Za-z0-9:_-]{1,80}$/.test(rawId) || !isPlainRecord(args.patch)) {
        return { ok: false, httpStatus: 400, error: 'upsert-overland-location requires locationId and patch object' }
      }
      await bridge.modWorkspaces?.ensureWritable?.()
      const base = snap.overlandLocationsById[rawId] ?? {}
      const norm = normalizeOverlandLocation({ ...base, ...args.patch, id: rawId }, rawId, true)
      if (!norm) return { ok: false, httpStatus: 400, error: 'Invalid overland location payload' }
      const relPath = buildSparseOverridePath('overland-locations', norm.id)
      const prev = await bridge.readJson<Record<string, unknown>>(relPath).catch(() => null)
      const payload: Record<string, unknown> = { $mode: 'create', ...norm }
      delete payload.isModOverride
      await bridge.writeJson(relPath, payload)
      ctrl.recordDatabaseOverride('overland-locations', norm.id, relPath, prev, payload, { autoRefreshRules: false })
      await ctrl.refreshModdableRulesRegistry()
      return { ok: true, location: norm, overridePath: relPath }
    }

    return { ok: false, httpStatus: 400, error: `Unsupported quest_encounter action: ${act}` }
  }

  return { ok: false, httpStatus: 404, error: `Unknown WorldEd tool: ${tool}` }
}
