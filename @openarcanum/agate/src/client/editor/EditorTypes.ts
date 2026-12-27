// SPDX-License-Identifier: GPL-3.0-or-later
import type { NpcAiDecisionExplanation, PathLosProbeResult } from '../../shared/editor/AiPacketCatalog'
import type {
  StudioLiveActorTelemetry,
  StudioSimMode,
  StudioTimelineSummary,
  StudioWorldClockState,
} from '../../shared/editor/StudioProtocol'

export type EditorTabId = 'edit' | 'build' | 'environment' | 'items' | 'critters'

export type EditorDockId = 'none' | 'database' | 'scripts' | 'dialogues' | 'quests' | 'ai' | 'assets' | 'git' | 'mods'

export type EditorToolId =
  | 'select'
  | 'delete'
  | 'tile-paint'
  | 'roof-paint'
  | 'blocker-paint'
  | 'wall-place'
  | 'entity-place'
  | 'light-place'
  | 'jumppoint-place'
  | 'tilescript-place'
  | 'waypoint-edit'
  | 'path-los-probe'
  | 'eyedropper'

export type EditorProjectionMode = 'isometric' | 'top-down'

export type EditorWeatherKind = 'clear' | 'overcast' | 'rain' | 'storm' | 'fog'

export type EditorDayPhaseKind = 'dawn' | 'day' | 'dusk' | 'night' | 'dungeon'

export interface EditorMapSettings {
  readonly displayName: string
  readonly areaId: number
  readonly startLocation: readonly [number, number]
  readonly outdoorAmbientRgb: readonly [number, number, number]
  readonly indoorAmbientRgb: readonly [number, number, number]
  readonly dayPhase: EditorDayPhaseKind
  readonly weather: EditorWeatherKind
  readonly torchLightPreview: boolean
  readonly dayNightCycle: boolean
}

export function createDefaultMapSettings(
  mapId = 'Untitled',
  startLocation: readonly [number, number] = [0, 0],
): EditorMapSettings {
  return {
    displayName: mapId,
    areaId: 0,
    startLocation: [startLocation[0], startLocation[1]],
    outdoorAmbientRgb: [255, 255, 255],
    indoorAmbientRgb: [190, 182, 168],
    dayPhase: 'day',
    weather: 'clear',
    torchLightPreview: false,
    dayNightCycle: true,
  }
}

export interface EditorViewOptions {
  tiles: boolean
  roofs: boolean
  scenery: boolean
  portals: boolean
  walls: boolean
  items: boolean
  lights: boolean
  critters: boolean
  shadows: boolean
  sounds: boolean
  jumpPoints: boolean
  tileScripts: boolean
  waypoints: boolean
  tileBlockers: boolean
  sectorGrid: boolean
  tileGrid: boolean
  roofGrid: boolean
  gameWindowFrame: boolean
  centerCrosshair: boolean
  ambientLighting: boolean
  aiCones: boolean
  aiIntentBadges: boolean
}

export interface EditorPaletteBrush {
  readonly id: string
  readonly name: string
  readonly code?: string
  readonly subtitle?: string
  readonly biome?: string
  readonly kind: 'tile' | 'roof' | 'prototype' | 'light' | 'script'
  readonly subType?: string
  readonly prototypeId?: number
  readonly resourcePath?: string
  readonly path?: string
  readonly roofPiece?: number
  readonly thumbnailUrl?: string
  readonly thumbnailViewBox?: string
}

export interface EditorJumpPointRecord {
  readonly id: string
  readonly source: readonly [number, number]
  readonly destMapId: string
  readonly dest: readonly [number, number]
  readonly flags: number
}

export interface EditorTileScriptRecord {
  readonly id: string
  readonly tile: readonly [number, number]
  readonly scriptId: string
  readonly flags: number
}

export interface EditorLightRecord {
  readonly id: string
  readonly location: readonly [number, number]
  readonly offset: readonly [number, number]
  readonly rgb: readonly [number, number, number]
  readonly flags: number
  readonly resourcePath: string
}

export interface EditorSelection {
  readonly kind: 'entity' | 'tile' | 'roof' | 'light' | 'jumppoint' | 'tilescript'
  readonly id?: string
  readonly selectedIds?: readonly string[]
  readonly label: string
  readonly entityType?: string
  readonly tileX: number
  readonly tileY: number
  readonly sectorX: number
  readonly sectorY: number
  readonly rotation?: number
  readonly thumbnailUrl?: string
  readonly thumbnailViewBox?: string
  readonly data: Record<string, unknown>
}

export interface EditorMarqueeBox {
  readonly startScreen: readonly [number, number]
  readonly endScreen: readonly [number, number]
}

export interface EditorContextMenuRequest {
  readonly screenX: number
  readonly screenY: number
  readonly tileX: number
  readonly tileY: number
  readonly sectorX: number
  readonly sectorY: number
  readonly targetKind: 'entity' | 'roof' | 'light' | 'jumppoint' | 'tilescript' | 'tile'
  readonly targetId?: string
  readonly targetEntityType?: string
  readonly targetLabel?: string
}

export interface EditorDiagnosticIssue {
  readonly severity: 'info' | 'warn' | 'error'
  readonly tool: string
  readonly message: string
  readonly tileX?: number
  readonly tileY?: number
  readonly entityId?: string
}

export interface EditorStateSnapshot {
  readonly active: boolean
  readonly pieActive: boolean
  readonly liveDockedActive: boolean
  readonly simMode: StudioSimMode
  readonly hasBaseline: boolean
  readonly activeModId: string | null
  readonly activeModName: string | null
  readonly mapId: string
  readonly availableMaps: readonly string[]
  readonly mapSettings: Readonly<EditorMapSettings>
  readonly activeTab: EditorTabId
  readonly activeDock: EditorDockId
  readonly activeTool: EditorToolId
  readonly projection: EditorProjectionMode
  readonly brushSize: 1 | 2 | 3 | 5
  readonly roofPiece: number
  readonly wallAutoJunction: boolean
  readonly placementRotation: number
  readonly zoom: number
  readonly cursorTile: readonly [number, number]
  readonly cursorSector: readonly [number, number]
  readonly selectedBrush: EditorPaletteBrush | null
  readonly selection: EditorSelection | null
  readonly multiSelectTiles: ReadonlyArray<readonly [number, number]>
  readonly marquee: EditorMarqueeBox | null
  readonly viewOptions: Readonly<EditorViewOptions>
  readonly canUndo: boolean
  readonly canRedo: boolean
  readonly undoLabel: string | null
  readonly redoLabel: string | null
  readonly dirtyCount: number
  readonly dirtyPaths: readonly string[]
  readonly statusMessage: string
  readonly diagnostics: readonly EditorDiagnosticIssue[]
  readonly contextMenu: EditorContextMenuRequest | null
  readonly worldClock: Readonly<StudioWorldClockState>
  readonly timeline: Readonly<StudioTimelineSummary> | null
  readonly liveActors: readonly StudioLiveActorTelemetry[]
  readonly selectedAiExplanation: Readonly<NpcAiDecisionExplanation> | null
  readonly probeStartTile: readonly [number, number] | null
  readonly probeReport: Readonly<PathLosProbeResult> | null
}

export function createDefaultViewOptions(): EditorViewOptions {
  return {
    tiles: true,
    roofs: true,
    scenery: true,
    portals: true,
    walls: true,
    items: true,
    lights: true,
    critters: true,
    shadows: true,
    sounds: false,
    jumpPoints: true,
    tileScripts: true,
    waypoints: true,
    tileBlockers: false,
    sectorGrid: true,
    tileGrid: false,
    roofGrid: false,
    gameWindowFrame: false,
    centerCrosshair: false,
    ambientLighting: true,
    aiCones: true,
    aiIntentBadges: true,
  }
}
