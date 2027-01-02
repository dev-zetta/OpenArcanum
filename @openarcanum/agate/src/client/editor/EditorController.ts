// SPDX-License-Identifier: GPL-3.0-or-later
import Sector, { type Tile } from '../../shared/map/Sector'
import {
  BUILTIN_AI_PACKET_PRESETS,
  buildMergedAiPacketCatalog,
  computeCritterSightFan,
  evaluateWorldClockPhase,
  explainNpcAiDecision,
  probeAStarAndLineOfSight,
  type ArcanumAiPacketRecord,
  type NpcAiDecisionExplanation,
  type PathLosProbeResult,
  type ProbeTileState,
} from '../../shared/editor/AiPacketCatalog'
import {
  buildSafeSpriteThumbnailUrl,
  humanizeArcanumTileName,
  humanizeFallbackResourceName,
  resolveCritterFallbackThumbnail,
} from '../../shared/editor/EditorCatalogHumanizer'
import { solveWallNeighborhood } from '../../shared/editor/WallAutoJunction'
import type {
  StudioAuthorityReply,
  StudioAuthorityRequest,
  StudioLiveActorTelemetry,
  StudioSimMode,
  StudioTimelineSummary,
  StudioWorldClockState,
} from '../../shared/editor/StudioProtocol'
import type { ActiveModDescriptor } from '../../shared/modules/ModuleManifest'
import { buildSparseOverridePath, type SparseOverrideDomain } from '../../shared/modules/DatabaseOverrideMerger'
import {
  listMapPortalTransitions,
  setActiveExtendedRules,
  type ExtendedModdableSparseOverlays,
} from '../../shared/editor/ExtendedModdableRulesCatalog'
import {
  getActiveModdableRules,
  setActiveModdableRules,
  type ModdableRulesSnapshot,
  type ModdableRulesSparseOverlays,
} from '../../shared/editor/QuestEncounterCatalog'
import { EditorCommandStack, type EditorCommand } from './EditorCommandStack'
import { executeEditorAutomationTool } from './EditorAutomationDispatcher'
import {
  EditorOverlayLayer,
  type OverlayGhostPreview,
  type OverlaySightFanInput,
  type OverlayTileProjector,
} from './EditorOverlayLayer'
import {
  createDefaultMapSettings,
  createDefaultViewOptions,
  type EditorContextMenuRequest,
  type EditorDayPhaseKind,
  type EditorDiagnosticIssue,
  type EditorDockId,
  type EditorJumpPointRecord,
  type EditorLightRecord,
  type EditorMapSettings,
  type EditorMarqueeBox,
  type EditorPaletteBrush,
  type EditorProjectionMode,
  type EditorSelection,
  type EditorStateSnapshot,
  type EditorTabId,
  type EditorTileScriptRecord,
  type EditorToolId,
  type EditorViewOptions,
  type EditorWeatherKind,
} from './EditorTypes'

export interface EditorDesktopBridgeLike {
  readJson<T = unknown>(relPath: string): Promise<T | null>
  readMergedSparseDomain?(domain: SparseOverrideDomain): Promise<Record<string, Record<string, unknown>>>
  writeJson(relPath: string, data: unknown): Promise<{ written: boolean; path: string; bytes: number; sha256?: string }>
  readText?(relPath: string): Promise<string | null>
  writeText?(
    relPath: string,
    content: string,
  ): Promise<{ written: boolean; path: string; bytes: number; sha256?: string }>
  deleteFile(relPath: string, recordTombstone?: boolean): Promise<{ deleted: boolean; path: string }>
  listMaps(): Promise<readonly string[]>
  createMap(options: {
    mapId: string
    width: number
    height: number
    baseTile?: { resourcePath: string; name: string; outdoor?: boolean }
  }): Promise<{ mapId: string; width: number; height: number; sectorsWritten: number }>
  listCatalog(category: string, query?: string, limit?: number): Promise<readonly object[]>
  exportOamod(
    outFileName: string,
    options?: { compression?: 'store' | 'deflate' | 'zstd' },
  ): Promise<{
    outPath: string
    entryCount: number
    totalBytes: number
  }>
  studioAuthority?(request: StudioAuthorityRequest): Promise<StudioAuthorityReply>
  modWorkspaces?: {
    ensureWritable(): Promise<ActiveModDescriptor>
    list(): Promise<readonly ActiveModDescriptor[]>
    create(options: {
      id: string
      name: string
      author?: string
      description?: string
      semver?: string
      entryMapId?: string
    }): Promise<ActiveModDescriptor>
    setActive(modId: string | null): Promise<unknown>
    setEnabled(modId: string, enabled: boolean): Promise<readonly ActiveModDescriptor[]>
    reorder(orderedIds: readonly string[]): Promise<readonly ActiveModDescriptor[]>
    exportPackage?(
      modId: string,
      outPath?: string,
    ): Promise<{ outPath: string; entryCount: number; byteLength: number }>
    importPackage?(archivePath: string, unpackToWorkspace?: boolean): Promise<ActiveModDescriptor>
    delete?(modId: string): Promise<readonly ActiveModDescriptor[]>
    pickOamodFile?(): Promise<{ readonly canceled: boolean; readonly filePath: string | null }>
    openModsFolder?(): Promise<{ readonly ok: boolean; readonly path: string; readonly error?: string }>
  }
  modGit?: {
    status(modId?: string): Promise<unknown>
    diff(filepath: string, modId?: string): Promise<unknown>
    commit(message: string, authorName?: string, modId?: string): Promise<unknown>
    log(depth?: number, modId?: string): Promise<unknown>
    createBranch(branch: string, checkout?: boolean, modId?: string): Promise<unknown>
    switchBranch(branch: string, modId?: string): Promise<unknown>
    createTag(tag: string, modId?: string): Promise<unknown>
    restoreFile(filepath: string, ref?: string, modId?: string): Promise<unknown>
    checkoutCommit(oid: string, modId?: string): Promise<unknown>
  }
  modAssets?: {
    importSpriteAtlas(options: {
      readonly category: 'tile' | 'roof' | 'scenery' | 'critter' | 'item' | 'light'
      readonly name: string
      readonly direction?: string
      readonly pngBytes?: Uint8Array
      readonly sourcePngPath?: string
      readonly centerX?: number
      readonly centerY?: number
      readonly deltaX?: number
      readonly deltaY?: number
      readonly frameCount?: number
      readonly frameRate?: number
    }): Promise<unknown>
    importPortrait(options: {
      readonly portraitId: string
      readonly pngBytes?: Uint8Array
      readonly sourcePngPath?: string
      readonly bigPngBytes?: Uint8Array
    }): Promise<unknown>
    importAudio(options: {
      readonly soundId: string
      readonly format: 'ogg' | 'wav'
      readonly audioBytes?: Uint8Array
      readonly sourceAudioPath?: string
      readonly category?: 'sfx' | 'ambient' | 'music' | 'voice'
      readonly volume?: number
    }): Promise<unknown>
  }
}

export interface EditorHostBindings {
  readonly getClient: () => unknown
  readonly getDesktopEditor: () => EditorDesktopBridgeLike | null
  readonly setSpriteHudHidden: (hidden: boolean) => void
  readonly isSpriteHudHidden: () => boolean
  readonly sendBetaCommand?: (type: string, payload?: Record<string, unknown>) => Promise<unknown>
  readonly softReloadApp?: () => Promise<void>
}

interface ActiveClientMapLike {
  readonly id?: string
  readonly name?: string
  readonly getActiveSectors?: () => Sector[]
  readonly loadedSectors?: Map<string, Sector>
  readonly sectors?: {
    readonly get?: (...args: unknown[]) => Sector | null | undefined
    readonly values?: () => Iterable<Sector>
    readonly sectorsInGrid?: Sector[]
  }
  readonly entityManager?: { readonly entities?: Map<string, Record<string, unknown>> }
}

interface LiveClientLike {
  readonly authorityState?: { mapId?: string; actors?: readonly Record<string, unknown>[] }
  readonly pauseState?: { paused?: boolean }
  readonly setPaused?: (paused: boolean) => Promise<unknown>
  readonly map?: ActiveClientMapLike
  readonly world?: {
    readonly activeMap?: ActiveClientMapLike
  }
  readonly scene?: {
    readonly activeMap?: ActiveClientMapLike
    readonly canvas?: HTMLCanvasElement
    readonly pixi?: { readonly stage?: any; readonly screen?: { width: number; height: number } }
    readonly renderer?: { readonly viewport?: any; readonly stage?: any }
    readonly roofLayer?: {
      container?: { visible: boolean }
      patchEditorRoofCells?: (
        sector: any,
        patches: ReadonlyArray<{ rx: number; ry: number; roof: any | null }>,
      ) => Promise<number>
    }
    readonly lightLayer?: { container?: { visible: boolean } }
    readonly tilesContainer?: { visible: boolean }
    readonly entitiesContainer?: { visible: boolean }
    patchEditorSectorTiles?: (
      sectorX: number,
      sectorY: number,
      patches: ReadonlyArray<{
        lx: number
        ly: number
        resourcePath: string
        name: string
        outdoor?: boolean
        blocked?: boolean
      }>,
    ) => Promise<number>
    upsertEditorEntityMarker?: (
      entityId: string,
      spec: {
        subType: string
        label: string
        tileX: number
        tileY: number
        offsetX?: number
        offsetY?: number
        rotation?: number
        resourcePath?: string
      },
    ) => void
    removeEditorEntityMarker?: (entityId: string) => void
    clearEditorEntityMarkers?: () => void
    resolveEditorBrushPreviewTexture?: (spec: {
      readonly kind: string
      readonly subType?: string
      readonly resourcePath?: string
      readonly rotation?: number
      readonly roofPiece?: number
    }) => Promise<import('pixi.js').Texture | null>
    applyEditorMapAtmosphere?: (settings: {
      readonly outdoorAmbientRgb: readonly [number, number, number]
      readonly indoorAmbientRgb: readonly [number, number, number]
      readonly dayPhase: EditorDayPhaseKind
      readonly weather: EditorWeatherKind
      readonly torchLightPreview: boolean
    }) => void
  }
}

const SERIALIZABLE_TILE_KEYS = [
  'type',
  'artIdentityVersion',
  'resourcePath',
  'name',
  'stage',
  'frame',
  'rotation',
  'palette',
  'variant',
  'flipped',
  'originalFlags',
  'outdoor',
  'blocked',
  'sound',
] as const

function sanitizeTileForJson(tile: Tile | Record<string, unknown> | null | undefined): Record<string, unknown> {
  if (!tile || typeof tile !== 'object') {
    return {
      type: 'Tile',
      artIdentityVersion: 1,
      resourcePath: 'Original/tile/drtBlk8a',
      name: 'drtBlk8a',
      stage: 'North',
      frame: 0,
      palette: 0,
      variant: 0,
      flipped: false,
      outdoor: true,
      blocked: false,
    }
  }
  const clean: Record<string, unknown> = {}
  for (const key of SERIALIZABLE_TILE_KEYS) {
    const val = (tile as Record<string, unknown>)[key]
    if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
      clean[key] = val
    }
  }
  if (!clean.type) clean.type = 'Tile'
  if (!clean.resourcePath) clean.resourcePath = 'Original/tile/drtBlk8a'
  if (!clean.name) clean.name = 'drtBlk8a'
  return clean
}

function sanitizePlainJsonValue(val: unknown, depth = 0): unknown {
  if (depth > 8 || val === null || val === undefined) return val ?? null
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') return val
  if (Array.isArray(val)) return val.map(item => sanitizePlainJsonValue(item, depth + 1))
  if (typeof val === 'object') {
    const proto = Object.getPrototypeOf(val)
    if (proto !== Object.prototype && proto !== null) return undefined
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (k === 'location' || k === 'sprite' || k === '__proto__' || k === 'constructor' || k === 'prototype') continue
      const cleaned = sanitizePlainJsonValue(v, depth + 1)
      if (cleaned !== undefined) out[k] = cleaned
    }
    return out
  }
  return undefined
}

function serializeSectorForDisk(sec: Sector): {
  tiles: Record<string, unknown>[][]
  roofs: unknown
  lights: unknown[]
} {
  // Sector.load transposes on-disk rawTiles[tx][ty] into runtime sec.tiles[ty][tx];
  // transpose back to [tx][ty] when persisting Sector.json and strip runtime Location/Entity refs.
  const diskTiles: Record<string, unknown>[][] = Array.from({ length: Sector.Width }, (_, tx) =>
    Array.from({ length: Sector.Height }, (_, ty) => sanitizeTileForJson(sec.tiles?.[ty]?.[tx])),
  )
  const rawRoofs = Array.isArray(sec.roofs) ? sec.roofs : []
  const diskRoofs =
    rawRoofs.length > 0 && rawRoofs.some(Array.isArray)
      ? Array.from({ length: rawRoofs.length }, (_, rx) =>
          Array.from({ length: rawRoofs.length }, (_, ry) =>
            sanitizePlainJsonValue((rawRoofs[ry] as unknown[] | null)?.[rx]),
          ),
        )
      : Array.from({ length: 16 }, () => Array.from({ length: 16 }, () => null))
  const diskLights = Array.isArray(sec.lights)
    ? sec.lights
        .map(light => sanitizePlainJsonValue(light))
        .filter((l): l is Record<string, unknown> => Boolean(l) && typeof l === 'object')
    : []
  return { tiles: diskTiles, roofs: diskRoofs, lights: diskLights }
}

interface PlacedEntityEntry {
  relPath: string
  subType: string
  prototypeId: number
  displayName?: string
  resourcePath?: string
  thumbnailUrl?: string
  thumbnailViewBox?: string
  tileX: number
  tileY: number
  offsetX: number
  offsetY: number
  rotation: number
  isStockOverride: boolean
  doc: Record<string, unknown>
}

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().toUpperCase()
  }
  return 'XXXXXXXX-XXXX-4XXX-YXXX-XXXXXXXXXXXX'.replace(/[XY]/g, c => {
    const r = (Math.random() * 16) | 0
    return (c === 'X' ? r : (r & 0x3) | 0x8).toString(16).toUpperCase()
  })
}

/**
 * Core controller for OpenArcanum's in-game WorldEd Studio mode.
 * Coordinates mode transitions (F4), Play-in-Editor (F5) & <50ms Baseline Reset (Shift+F5),
 * Step 1 Tick (F6), free camera pan/zoom, Isometric vs Top-Down projection, live PixiJS
 * tile/roof/blocker/wall/entity/light/waypoint authoring, coalesced Undo/Redo, loopback
 * AuthorityServer sync, and confined mod-workspace saves.
 */
export class EditorController {
  private readonly bindings: EditorHostBindings
  private readonly commands = new EditorCommandStack(250)
  private readonly overlay = new EditorOverlayLayer()
  private readonly listeners = new Set<(snap: EditorStateSnapshot) => void>()

  private active = false
  private pieActive = false
  private simMode: StudioSimMode = 'paused'
  private hasBaseline = false
  private activeModId: string | null = null
  private activeModName: string | null = null
  private availableMaps: string[] = []
  private mapSettings: EditorMapSettings = createDefaultMapSettings()
  private mapSettingsDirty = false
  private mapSettingsEditVersion = 0
  private mapSettingsLoadEpoch = 0
  private cmdSeq = 0
  private disposed = false
  private ghostBrushTexture: import('pixi.js').Texture | null = null
  private ghostBrushEpoch = 0
  private activeTab: EditorTabId = 'environment'
  private activeDock: EditorDockId = 'none'
  private activeTool: EditorToolId = 'select'
  private projection: EditorProjectionMode = 'isometric'
  private brushSize: 1 | 2 | 3 | 5 = 1
  private roofPiece = 8
  private wallAutoJunction = true
  private placementRotation = 0
  private zoom = 1
  private cursorTile: [number, number] = [0, 0]
  private selectedBrush: EditorPaletteBrush | null = null
  private selection: EditorSelection | null = null
  private multiSelectedIds = new Set<string>()
  private marquee: EditorMarqueeBox | null = null
  private viewOptions: EditorViewOptions = createDefaultViewOptions()
  private statusMessage = 'WorldEd Studio ready [F4]'
  private diagnostics: EditorDiagnosticIssue[] = []
  private contextMenu: EditorContextMenuRequest | null = null

  private jumpPoints: EditorJumpPointRecord[] = []
  private tileScripts: EditorTileScriptRecord[] = []
  private placedLights: EditorLightRecord[] = []
  private placedEntities = new Map<string, PlacedEntityEntry>()
  private deletedEntities = new Map<string, { relPath: string; recordTombstone: boolean }>()
  private modifiedSectors = new Map<string, Sector>()
  private pendingDbOverrides = new Map<
    string,
    { domain: SparseOverrideDomain; recordKey: string; relPath: string; patch: Record<string, unknown> | null }
  >()
  private hudWasHiddenBeforeEditor = false
  private pieSavedCamera: { x: number; y: number; zoom: number } | null = null

  private worldClock: StudioWorldClockState = {
    day: 1,
    hour: 12,
    minute: 0,
    timeScale: 1,
    ...evaluateWorldClockPhase(12, 0),
  }
  private timeline: StudioTimelineSummary | null = null
  private liveActors: StudioLiveActorTelemetry[] = []
  private selectedAiExplanation: NpcAiDecisionExplanation | null = null
  private selectedAiExplanationEntityId: string | null = null
  private rawAiParamsCache: unknown = null
  private aiPacketCatalog: ArcanumAiPacketRecord[] = [...BUILTIN_AI_PACKET_PRESETS]
  private aiPacketOverrides = new Map<number, Record<string, unknown>>()
  private probeStartTile: [number, number] | null = null
  private probeReport: PathLosProbeResult | null = null
  private livePollTimer: ReturnType<typeof setInterval> | null = null
  private livePollInFlight = false
  private livePollEpoch = 0
  private lastTelemetrySignature = ''
  private lastTimelineEventSeq = 0

  private isPainting = false
  private isPanning = false
  private isDraggingEntity = false
  private draggingWaypointIndex: number | null = null
  private isBoxSelecting = false
  private dragStartTile: [number, number] = [0, 0]
  private panLast: [number, number] = [0, 0]
  private strokeId = 0
  private inspectEntityReqSeq = 0

  private boundPointerDown?: (e: MouseEvent) => void
  private boundPointerMove?: (e: MouseEvent) => void
  private boundPointerUp?: (e: MouseEvent) => void
  private boundWheel?: (e: WheelEvent) => void
  private boundContextMenu?: (e: MouseEvent) => void
  private boundKeyDown?: (e: KeyboardEvent) => void

  constructor(bindings: EditorHostBindings) {
    this.bindings = bindings
  }

  onChange(listener: (snap: EditorStateSnapshot) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private emit(): void {
    const snap = this.getSnapshot()
    for (const listener of this.listeners) {
      try {
        listener(snap)
      } catch {
        /* ignore subscriber errors */
      }
    }
    this.redrawOverlay()
  }

  private getClient(): LiveClientLike | null {
    return (this.bindings.getClient() as LiveClientLike | null) ?? null
  }

  getDesktopBridge(): EditorDesktopBridgeLike | null {
    return this.bindings.getDesktopEditor()
  }

  private async sendAuthority(
    req: StudioAuthorityRequest,
    options?: { readonly applyTelemetry?: boolean },
  ): Promise<StudioAuthorityReply | null> {
    const bridge = this.bindings.getDesktopEditor()
    if (!bridge?.studioAuthority) return null
    try {
      const reply = await bridge.studioAuthority(req)
      if (options?.applyTelemetry === false) {
        return reply
      }
      if (reply?.status) {
        this.hasBaseline = reply.status.hasBaseline
        this.simMode = reply.status.simMode
        if (reply.status.worldClock) {
          this.worldClock = reply.status.worldClock
        }
      }
      if (reply?.worldClock) {
        this.worldClock = reply.worldClock
      }
      if (reply?.timeline) {
        this.timeline = reply.timeline
        const events = reply.timeline.events
        if (events.length > 0) {
          this.lastTimelineEventSeq = Math.max(this.lastTimelineEventSeq, events[events.length - 1]!.seq)
        }
      }
      if (reply?.liveActors) {
        this.liveActors = [...reply.liveActors]
      }
      if (reply?.selectedAiExplanation !== undefined) {
        this.selectedAiExplanation = reply.selectedAiExplanation
        this.selectedAiExplanationEntityId =
          req.type === 'studio:poll-live-telemetry' ? (req.selectedEntityId ?? null) : (this.selection?.id ?? null)
      }
      if (reply?.probeReport) {
        this.probeReport = reply.probeReport
      }
      return reply
    } catch {
      return null
    }
  }

  private getActiveMap(): ActiveClientMapLike | null {
    const client = this.getClient()
    return client?.map ?? client?.scene?.activeMap ?? client?.world?.activeMap ?? null
  }

  getMapId(): string {
    const client = this.getClient()
    const map = this.getActiveMap()
    return map?.name || map?.id || client?.authorityState?.mapId || 'Untitled'
  }

  private getMultiSelectTiles(): ReadonlyArray<readonly [number, number]> {
    if (this.multiSelectedIds.size <= 1) return []
    const coords: Array<readonly [number, number]> = []
    for (const id of this.multiSelectedIds) {
      const ent = this.placedEntities.get(id)
      if (ent) coords.push([ent.tileX, ent.tileY])
    }
    return coords
  }

  private getSelectedNpcWaypoints(): ReadonlyArray<readonly [number, number]> {
    if (!this.selection || this.selection.kind !== 'entity') return []
    const npc = this.selection.data.Npc as { waypoints?: unknown } | undefined
    if (!Array.isArray(npc?.waypoints)) return []
    return npc.waypoints
      .filter((pt): pt is [number, number] => Array.isArray(pt) && pt.length >= 2)
      .map(pt => [Number(pt[0]) || 0, Number(pt[1]) || 0] as const)
  }

  getSnapshot(): EditorStateSnapshot {
    const [tx, ty] = this.cursorTile
    const currentEntityId = this.selection?.kind === 'entity' ? (this.selection.id ?? null) : null
    const selectedExplanation =
      currentEntityId && this.selectedAiExplanationEntityId === currentEntityId
        ? (this.selectedAiExplanation ?? this.computeLocalAiExplanation())
        : this.computeLocalAiExplanation()
    return {
      active: this.active,
      pieActive: this.pieActive,
      liveDockedActive: this.active && this.simMode === 'live-docked',
      simMode: this.simMode,
      hasBaseline: this.hasBaseline,
      activeModId: this.activeModId,
      activeModName: this.activeModName,
      mapId: this.getMapId(),
      availableMaps: [...this.availableMaps],
      mapSettings: {
        ...this.mapSettings,
        startLocation: [this.mapSettings.startLocation[0], this.mapSettings.startLocation[1]],
        outdoorAmbientRgb: [
          this.mapSettings.outdoorAmbientRgb[0],
          this.mapSettings.outdoorAmbientRgb[1],
          this.mapSettings.outdoorAmbientRgb[2],
        ],
        indoorAmbientRgb: [
          this.mapSettings.indoorAmbientRgb[0],
          this.mapSettings.indoorAmbientRgb[1],
          this.mapSettings.indoorAmbientRgb[2],
        ],
      },
      activeTab: this.activeTab,
      activeDock: this.activeDock,
      activeTool: this.activeTool,
      projection: this.projection,
      brushSize: this.brushSize,
      roofPiece: this.roofPiece,
      wallAutoJunction: this.wallAutoJunction,
      placementRotation: this.placementRotation,
      zoom: this.zoom,
      cursorTile: [tx, ty],
      cursorSector: [Math.floor(tx / Sector.Width), Math.floor(ty / Sector.Height)],
      selectedBrush: this.selectedBrush,
      selection: this.selection,
      multiSelectTiles: this.getMultiSelectTiles(),
      marquee: this.marquee,
      viewOptions: { ...this.viewOptions },
      canUndo: this.commands.canUndo,
      canRedo: this.commands.canRedo,
      undoLabel: this.commands.undoLabel,
      redoLabel: this.commands.redoLabel,
      dirtyCount: this.commands.dirtyCount,
      dirtyPaths: this.commands.getDirtyPaths(),
      statusMessage: this.statusMessage,
      diagnostics: [...this.diagnostics],
      contextMenu: this.contextMenu,
      worldClock: {
        ...this.worldClock,
        outdoorAmbientRgb: [
          this.worldClock.outdoorAmbientRgb[0],
          this.worldClock.outdoorAmbientRgb[1],
          this.worldClock.outdoorAmbientRgb[2],
        ],
        indoorAmbientRgb: [
          this.worldClock.indoorAmbientRgb[0],
          this.worldClock.indoorAmbientRgb[1],
          this.worldClock.indoorAmbientRgb[2],
        ],
      },
      timeline: this.timeline,
      liveActors: [...this.liveActors],
      selectedAiExplanation: selectedExplanation,
      probeStartTile: this.probeStartTile ? [this.probeStartTile[0], this.probeStartTile[1]] : null,
      probeReport: this.probeReport,
    }
  }

  async refreshWorkspaceMeta(): Promise<void> {
    const bridge = this.bindings.getDesktopEditor()
    if (!bridge) return
    try {
      if (bridge.modWorkspaces) {
        const mod = await bridge.modWorkspaces.ensureWritable()
        this.activeModId = mod.id
        this.activeModName = mod.name
      }
      const maps = await bridge.listMaps()
      this.availableMaps = [...maps]
      await this.loadMapSettingsFromWorkspace()
      await this.loadAiPacketCatalog(false)
    } catch {
      /* optional in browser-only unit fixtures */
    }
    this.emit()
  }

  async loadMapSettingsFromWorkspace(force = false): Promise<EditorMapSettings> {
    if (!force && this.mapSettingsDirty) {
      return this.mapSettings
    }
    const mapId = this.getMapId()
    const loadEpoch = ++this.mapSettingsLoadEpoch
    const startEditVersion = this.mapSettingsEditVersion
    const defaults = createDefaultMapSettings(mapId, this.cursorTile)
    const bridge = this.bindings.getDesktopEditor()
    if (!bridge) {
      this.mapSettings = defaults
      return this.mapSettings
    }
    try {
      const raw = await bridge.readJson<Record<string, unknown>>(`${mapId}/Map.json`)
      if (
        this.disposed ||
        loadEpoch !== this.mapSettingsLoadEpoch ||
        startEditVersion !== this.mapSettingsEditVersion ||
        this.getMapId() !== mapId
      ) {
        return this.mapSettings
      }
      if (raw && typeof raw === 'object') {
        const studio = (raw.worldedStudio && typeof raw.worldedStudio === 'object' ? raw.worldedStudio : raw) as Record<
          string,
          unknown
        >
        const parseRgb = (
          v: unknown,
          fallback: readonly [number, number, number],
        ): readonly [number, number, number] =>
          Array.isArray(v) && v.length >= 3
            ? [
                Math.max(0, Math.min(255, Math.round(Number(v[0]) || 0))),
                Math.max(0, Math.min(255, Math.round(Number(v[1]) || 0))),
                Math.max(0, Math.min(255, Math.round(Number(v[2]) || 0))),
              ]
            : fallback
        const startLoc = Array.isArray(studio.startLocation)
          ? studio.startLocation
          : Array.isArray(raw.startLocation)
            ? raw.startLocation
            : null
        const validPhases = new Set<string>(['dawn', 'day', 'dusk', 'night', 'dungeon'])
        const validWeather = new Set<string>(['clear', 'overcast', 'rain', 'storm', 'fog'])
        this.mapSettings = {
          displayName: typeof studio.displayName === 'string' && studio.displayName.trim() ? studio.displayName : mapId,
          areaId:
            typeof studio.areaId === 'number' && Number.isFinite(studio.areaId)
              ? Math.max(0, Math.trunc(studio.areaId))
              : 0,
          startLocation:
            startLoc && startLoc.length >= 2
              ? [Math.max(0, Math.trunc(Number(startLoc[0]) || 0)), Math.max(0, Math.trunc(Number(startLoc[1]) || 0))]
              : defaults.startLocation,
          outdoorAmbientRgb: parseRgb(studio.outdoorAmbientRgb ?? raw.ambient, defaults.outdoorAmbientRgb),
          indoorAmbientRgb: parseRgb(studio.indoorAmbientRgb ?? raw.indoorAmbient, defaults.indoorAmbientRgb),
          dayPhase:
            typeof studio.dayPhase === 'string' && validPhases.has(studio.dayPhase)
              ? (studio.dayPhase as EditorDayPhaseKind)
              : 'day',
          weather:
            typeof studio.weather === 'string' && validWeather.has(studio.weather)
              ? (studio.weather as EditorWeatherKind)
              : 'clear',
          torchLightPreview: Boolean(studio.torchLightPreview),
          dayNightCycle: studio.dayNightCycle === undefined ? true : Boolean(studio.dayNightCycle),
        }
        return this.mapSettings
      }
    } catch {
      /* fallback to defaults when Map.json has no studio block */
    }
    if (
      !this.disposed &&
      loadEpoch === this.mapSettingsLoadEpoch &&
      startEditVersion === this.mapSettingsEditVersion &&
      this.getMapId() === mapId
    ) {
      this.mapSettings = defaults
    }
    return this.mapSettings
  }

  previewMapSettingsLive(partial: Partial<EditorMapSettings>): void {
    const merged: EditorMapSettings = {
      ...this.mapSettings,
      ...partial,
    }
    this.getClient()?.scene?.applyEditorMapAtmosphere?.({
      outdoorAmbientRgb: merged.outdoorAmbientRgb,
      indoorAmbientRgb: merged.indoorAmbientRgb,
      dayPhase: merged.dayPhase,
      weather: merged.weather,
      torchLightPreview: merged.torchLightPreview,
    })
  }

  updateMapSettings(next: EditorMapSettings): void {
    const mapId = this.getMapId()
    const relPath = `${mapId}/Map.json`
    const prev = structuredClone(this.mapSettings)
    const target: EditorMapSettings = {
      ...structuredClone(next),
      areaId: Math.max(0, Math.trunc(next.areaId || 0)),
    }
    const applyState = (state: EditorMapSettings) => {
      this.mapSettings = structuredClone(state)
      this.mapSettingsEditVersion++
      this.mapSettingsDirty = true
      this.previewMapSettingsLive(this.mapSettings)
      void this.sendAuthority({
        type: 'editor:update-map-settings',
        mapId,
        settings: this.mapSettings as unknown as Record<string, unknown>,
      })
    }
    this.commands.execute({
      id: `map-settings-${Date.now()}-${++this.cmdSeq}`,
      label: `Update Map Settings (${target.displayName})`,
      dirtyPaths: [relPath],
      execute: () => applyState(target),
      undo: () => applyState(prev),
    })
    this.statusMessage = `Updated Map Settings & Lighting (${target.dayPhase} / ${target.weather})`
    this.emit()
  }

  private refreshGhostBrushTexture(): void {
    const brush = this.selectedBrush
    const scene = this.getClient()?.scene
    const epoch = ++this.ghostBrushEpoch
    if (
      !brush ||
      !brush.resourcePath ||
      !scene?.resolveEditorBrushPreviewTexture ||
      (brush.kind !== 'tile' && brush.kind !== 'roof' && brush.kind !== 'prototype')
    ) {
      if (this.ghostBrushTexture !== null) {
        this.ghostBrushTexture = null
        this.redrawOverlay()
      }
      return
    }
    void scene
      .resolveEditorBrushPreviewTexture({
        kind: brush.kind,
        subType: brush.subType,
        resourcePath: brush.resourcePath,
        rotation: this.placementRotation,
        roofPiece: brush.roofPiece ?? this.roofPiece,
      })
      .then(tex => {
        if (this.disposed || epoch !== this.ghostBrushEpoch) return
        this.ghostBrushTexture = tex
        this.redrawOverlay()
      })
      .catch(() => {
        if (this.disposed || epoch !== this.ghostBrushEpoch) return
        this.ghostBrushTexture = null
        this.redrawOverlay()
      })
  }

  async enterEditorMode(): Promise<void> {
    if (this.active) return
    this.stopLiveTelemetryLoop()
    this.active = true
    this.pieActive = false
    this.simMode = 'paused'
    this.hudWasHiddenBeforeEditor = this.bindings.isSpriteHudHidden()
    this.bindings.setSpriteHudHidden(true)

    await this.refreshWorkspaceMeta()
    await this.refreshModdableRulesRegistry().catch(() => {})

    const authReply = await this.sendAuthority({ type: 'studio:set-sim-mode', mode: 'paused' })
    if (!authReply) {
      const client = this.getClient()
      if (client?.setPaused) {
        await client.setPaused(true).catch(() => {})
      }
    } else {
      await this.pollLiveTelemetryOnce(true)
    }

    this.attachToScene()
    this.applyViewOptionsToScene()
    this.statusMessage = `WorldEd Studio active — ${this.getMapId()}${this.activeModName ? ` [${this.activeModName}]` : ''}`
    this.emit()
  }

  async exitEditorMode(): Promise<void> {
    if (!this.active && !this.pieActive) return
    this.stopLiveTelemetryLoop()
    this.active = false
    this.pieActive = false
    this.simMode = 'playtest'
    this.contextMenu = null
    this.marquee = null
    this.draggingWaypointIndex = null
    this.activeDock = 'none'
    this.detachFromScene()
    this.bindings.setSpriteHudHidden(this.hudWasHiddenBeforeEditor)

    const client = this.getClient()
    const vp = client?.scene?.renderer?.viewport
    if (vp) {
      vp.scale?.set?.(1, 1)
      vp.rotation = 0
    }
    await this.sendAuthority({ type: 'studio:set-sim-mode', mode: 'playtest' })
    if (client?.setPaused) {
      await client.setPaused(false).catch(() => {})
    }
    this.statusMessage = 'Exited WorldEd Studio'
    this.emit()
  }

  async toggleEditorMode(): Promise<void> {
    if (this.active || this.pieActive) {
      await this.exitEditorMode()
    } else {
      await this.enterEditorMode()
    }
  }

  async stepSimulationTick(): Promise<void> {
    this.stopLiveTelemetryLoop()
    const reply = await this.sendAuthority({ type: 'studio:set-sim-mode', mode: 'step' })
    await this.pollLiveTelemetryOnce(false)
    this.statusMessage = reply?.ok
      ? `Stepped 1 authoritative tick (rev ${reply.status?.revision ?? 0})`
      : 'Stepped simulation tick'
    this.emit()
  }

  /**
   * Toggles Docked Live-Simulation Mode (`simMode = 'live-docked'`):
   * AuthorityServer ticks live while WorldEd Studio docks, Inspector, Timeline, and AI cones remain interactive.
   */
  async toggleLiveDockedSimulation(forceEnable?: boolean): Promise<StudioSimMode> {
    if (!this.active && !this.pieActive) {
      await this.enterEditorMode()
    }
    if (this.pieActive) {
      await this.stopPlayInEditor(false)
    }
    const enable = forceEnable !== undefined ? forceEnable : this.simMode !== 'live-docked'
    if (enable) {
      if (!this.hasBaseline) {
        await this.sendAuthority({ type: 'studio:snapshot-baseline' })
      }
      this.active = true
      this.pieActive = false
      this.simMode = 'live-docked'
      const reply = await this.sendAuthority({ type: 'studio:set-sim-mode', mode: 'live-docked' })
      if (this.disposed || !this.active || this.simMode !== 'live-docked') {
        this.stopLiveTelemetryLoop()
        return this.simMode
      }
      if (!reply) {
        await this.getClient()
          ?.setPaused?.(false)
          .catch(() => {})
      }
      if (this.disposed || !this.active || this.simMode !== 'live-docked') {
        this.stopLiveTelemetryLoop()
        return this.simMode
      }
      this.startLiveTelemetryLoop()
      await this.pollLiveTelemetryOnce(true)
      this.statusMessage = '⚡ Live Docked Sim active — edit tiles, AI & clock live (Shift+F5 resets baseline)'
    } else {
      this.stopLiveTelemetryLoop()
      this.simMode = 'paused'
      const reply = await this.sendAuthority({ type: 'studio:set-sim-mode', mode: 'paused' })
      if (!reply) {
        await this.getClient()
          ?.setPaused?.(true)
          .catch(() => {})
      }
      await this.pollLiveTelemetryOnce(false)
      this.statusMessage = 'Paused Live Docked Simulation'
    }
    this.emit()
    return this.simMode
  }

  private startLiveTelemetryLoop(): void {
    this.stopLiveTelemetryLoop()
    this.livePollTimer = setInterval(() => {
      if (this.disposed || !this.active || this.simMode !== 'live-docked') {
        this.stopLiveTelemetryLoop()
        return
      }
      void this.pollLiveTelemetryOnce(true)
    }, 100)
  }

  private stopLiveTelemetryLoop(): void {
    this.livePollEpoch++
    if (this.livePollTimer !== null) {
      clearInterval(this.livePollTimer)
      this.livePollTimer = null
    }
    this.livePollInFlight = false
  }

  async refreshLiveTelemetry(): Promise<void> {
    await this.pollLiveTelemetryOnce(false)
  }

  private async pollLiveTelemetryOnce(emitOnDirty: boolean): Promise<void> {
    if (this.livePollInFlight || this.disposed) return
    const bridge = this.bindings.getDesktopEditor()
    if (!bridge?.studioAuthority) return
    const pollEpoch = this.livePollEpoch
    this.livePollInFlight = true
    try {
      const selectedId = this.selection?.kind === 'entity' ? this.selection.id : undefined
      const reply = await this.sendAuthority(
        {
          type: 'studio:poll-live-telemetry',
          selectedEntityId: selectedId,
          centerTile: this.cursorTile,
          radiusTiles: 44,
          sinceEventSeq: this.lastTimelineEventSeq,
        },
        { applyTelemetry: false },
      )
      if (!reply?.ok || this.disposed || pollEpoch !== this.livePollEpoch) return

      if (reply.status) {
        this.hasBaseline = reply.status.hasBaseline
        this.simMode = reply.status.simMode
        if (reply.status.worldClock) this.worldClock = reply.status.worldClock
      }
      if (reply.worldClock) this.worldClock = reply.worldClock
      if (reply.timeline) {
        this.timeline = reply.timeline
        const events = reply.timeline.events
        if (events.length > 0) {
          this.lastTimelineEventSeq = Math.max(this.lastTimelineEventSeq, events[events.length - 1]!.seq)
        }
      }
      if (reply.liveActors) this.liveActors = [...reply.liveActors]
      if (reply.selectedAiExplanation !== undefined) {
        this.selectedAiExplanation = reply.selectedAiExplanation
        this.selectedAiExplanationEntityId = selectedId ?? null
      }

      // Keep selected entity gizmo locked onto live moving NPC coordinates
      if (selectedId && reply.liveActors) {
        const liveSel = reply.liveActors.find(a => a.entityId === selectedId)
        if (liveSel && this.selection?.id === selectedId) {
          this.selection = {
            ...this.selection,
            tileX: liveSel.tile[0],
            tileY: liveSel.tile[1],
            sectorX: Math.floor(liveSel.tile[0] / Sector.Width),
            sectorY: Math.floor(liveSel.tile[1] / Sector.Height),
            rotation: liveSel.rotation,
          }
        }
      }

      const actorSig = this.liveActors
        .slice(0, 24)
        .map(a => `${a.entityId}:${a.tile[0]},${a.tile[1]}:${a.rotation}:${a.hp}:${a.aiIntent}`)
        .join(';')
      const sig = [
        reply.status?.revision ?? 0,
        this.worldClock.clockLabel,
        this.timeline?.keyframeCount ?? 0,
        this.timeline?.currentFrameIndex ?? -1,
        this.selectedAiExplanation?.headlineIntent ?? '',
        actorSig,
      ].join('|')

      if (sig !== this.lastTelemetrySignature) {
        this.lastTelemetrySignature = sig
        if (emitOnDirty) {
          this.emit()
        }
      }
    } finally {
      if (pollEpoch === this.livePollEpoch) {
        this.livePollInFlight = false
      }
    }
  }

  async setWorldClock(hour: number, minute = 0, timeScale?: number): Promise<StudioWorldClockState> {
    const h = ((Math.trunc(hour) % 24) + 24) % 24
    const m = Math.max(0, Math.min(59, Math.trunc(minute)))
    const scale =
      typeof timeScale === 'number' && Number.isFinite(timeScale)
        ? Math.max(0, Math.min(120, timeScale))
        : this.worldClock.timeScale
    const evaluated = evaluateWorldClockPhase(h, m)
    this.worldClock = {
      day: this.worldClock.day,
      hour: h,
      minute: m,
      timeScale: scale,
      ...evaluated,
    }
    this.previewMapSettingsLive({
      outdoorAmbientRgb: evaluated.outdoorAmbientRgb,
      indoorAmbientRgb: evaluated.indoorAmbientRgb,
      dayPhase: evaluated.phase,
    })

    const reply = await this.sendAuthority({
      type: 'studio:set-world-clock',
      hour: h,
      minute: m,
      day: this.worldClock.day,
      timeScale: scale,
    })
    if (reply?.worldClock) {
      this.worldClock = reply.worldClock
    }
    await this.pollLiveTelemetryOnce(false)
    this.statusMessage = `World Clock → ${this.worldClock.clockLabel} (${this.worldClock.phase.toUpperCase()} · Shops ${this.worldClock.shopsOpen ? 'OPEN' : 'CLOSED'})`
    this.emit()
    return this.worldClock
  }

  async refreshTimeline(): Promise<StudioTimelineSummary | null> {
    await this.sendAuthority({ type: 'studio:get-timeline' })
    this.emit()
    return this.timeline
  }

  async scrubTimeline(frameIndex: number): Promise<StudioTimelineSummary | null> {
    const targetIdx = Math.max(0, Math.trunc(frameIndex))
    this.stopLiveTelemetryLoop()
    const reply = await this.sendAuthority({
      type: 'studio:scrub-timeline',
      frameIndex: targetIdx,
    })
    if (reply?.worldClock) {
      this.previewMapSettingsLive({
        outdoorAmbientRgb: reply.worldClock.outdoorAmbientRgb,
        indoorAmbientRgb: reply.worldClock.indoorAmbientRgb,
        dayPhase: reply.worldClock.phase,
      })
    }
    if (this.selection?.kind === 'entity' && this.selection.id && reply?.liveActors) {
      const match = reply.liveActors.find(a => a.entityId === this.selection?.id)
      if (match) {
        this.selection = {
          ...this.selection,
          tileX: match.tile[0],
          tileY: match.tile[1],
          sectorX: Math.floor(match.tile[0] / Sector.Width),
          sectorY: Math.floor(match.tile[1] / Sector.Height),
          rotation: match.rotation,
        }
      }
    }
    this.statusMessage = reply?.ok
      ? `⏪ Scrubbed DVR to frame #${this.timeline?.currentFrameIndex ?? targetIdx} (${this.worldClock.clockLabel}${reply.resetDurationMs !== undefined ? `, ${reply.resetDurationMs} ms` : ''})`
      : `DVR frame #${targetIdx} unavailable`
    this.emit()
    return this.timeline
  }

  async loadAiPacketCatalog(emitAfter = true): Promise<readonly ArcanumAiPacketRecord[]> {
    const bridge = this.bindings.getDesktopEditor()
    if (bridge) {
      try {
        if (!this.rawAiParamsCache) {
          this.rawAiParamsCache = await bridge.readJson('rules/ai_params.json')
        }
        const candidateIds = new Set<number>(BUILTIN_AI_PACKET_PRESETS.map(p => p.id))
        const rawArr = (this.rawAiParamsCache as { ai_params?: unknown } | null)?.ai_params
        if (Array.isArray(rawArr)) {
          for (const item of rawArr) {
            const id = (item as { id?: unknown } | null)?.id
            if (typeof id === 'number' && Number.isInteger(id) && id >= 0 && id <= 4096) {
              candidateIds.add(id)
            }
          }
        }
        const customIdx = await bridge.readJson<{ customIds?: unknown }>('db-overrides/ai-packets/_index.json')
        if (Array.isArray(customIdx?.customIds)) {
          for (const id of customIdx.customIds) {
            if (typeof id === 'number' && Number.isInteger(id) && id >= 0 && id <= 4096) {
              candidateIds.add(id)
            }
          }
        }
        for (const pid of candidateIds) {
          if (this.aiPacketOverrides.has(pid)) continue
          const ov = await bridge.readJson<Record<string, unknown>>(buildSparseOverridePath('ai-packets', String(pid)))
          if (ov && typeof ov === 'object') {
            this.aiPacketOverrides.set(pid, ov)
          }
        }
      } catch {
        /* optional in browser-only unit fixtures */
      }
    }
    this.aiPacketCatalog = buildMergedAiPacketCatalog(this.rawAiParamsCache, this.aiPacketOverrides)
    this.selectedAiExplanation = this.computeLocalAiExplanation()
    if (emitAfter) this.emit()
    return this.aiPacketCatalog
  }

  getAiPacketCatalog(): readonly ArcanumAiPacketRecord[] {
    return this.aiPacketCatalog
  }

  getAiPacketById(packetId: number): ArcanumAiPacketRecord {
    return (
      this.aiPacketCatalog.find(p => p.id === packetId) ??
      BUILTIN_AI_PACKET_PRESETS.find(p => p.id === packetId) ??
      BUILTIN_AI_PACKET_PRESETS[0]!
    )
  }

  async tuneAiPacket(
    packetId: number,
    patch: Partial<ArcanumAiPacketRecord> | Record<string, unknown> | null,
  ): Promise<ArcanumAiPacketRecord> {
    if (!Number.isFinite(packetId) || Math.trunc(packetId) < 0 || Math.trunc(packetId) > 4096) {
      throw new Error('AI Packet ID must be an integer in 0..4096')
    }
    const cleanId = Math.trunc(packetId)
    const relPath = buildSparseOverridePath('ai-packets', String(cleanId))
    const prevPatch = this.aiPacketOverrides.has(cleanId) ? structuredClone(this.aiPacketOverrides.get(cleanId)!) : null
    const cleanedPatchObj =
      patch === null ? null : (sanitizePlainJsonValue(patch) as Record<string, unknown> | undefined)
    const nextPatch =
      patch === null
        ? null
        : {
            ...(prevPatch ?? {}),
            ...(cleanedPatchObj ?? {}),
            id: cleanId,
          }

    let pendingAuth: Promise<StudioAuthorityReply | null> = Promise.resolve(null)
    const applyPacketOverride = (targetPatch: Record<string, unknown> | null) => {
      if (targetPatch === null) {
        this.aiPacketOverrides.delete(cleanId)
      } else {
        this.aiPacketOverrides.set(cleanId, structuredClone(targetPatch))
      }
      this.aiPacketCatalog = buildMergedAiPacketCatalog(this.rawAiParamsCache, this.aiPacketOverrides)
      this.pendingDbOverrides.set(`ai-packets:${cleanId}`, {
        domain: 'ai-packets',
        recordKey: String(cleanId),
        relPath,
        patch: targetPatch,
      })
      const customIds = [...this.aiPacketOverrides.keys()].sort((a, b) => a - b)
      this.pendingDbOverrides.set('ai-packets:_index', {
        domain: 'ai-packets',
        recordKey: '_index',
        relPath: 'db-overrides/ai-packets/_index.json',
        patch: customIds.length > 0 ? { customIds } : null,
      })
      pendingAuth = this.sendAuthority({
        type: 'editor:tune-ai-packet',
        packetId: cleanId,
        patch: targetPatch,
      })
      this.selectedAiExplanation = this.computeLocalAiExplanation()
      if (this.probeStartTile && this.probeReport) {
        this.probeReport = this.computeLocalPathProbe(
          this.probeReport.from,
          this.probeReport.to,
          this.getSelectedNpcCanOpenDoors(),
        )
      }
    }

    this.commands.execute({
      id: `tune-ai-${cleanId}-${Date.now()}-${++this.cmdSeq}`,
      label: nextPatch ? `Tune AI Packet #${cleanId}` : `Reset AI Packet #${cleanId}`,
      dirtyPaths: [relPath],
      execute: () => applyPacketOverride(nextPatch),
      undo: () => applyPacketOverride(prevPatch),
    })
    const authReply = await pendingAuth
    if (authReply && !authReply.ok) {
      this.commands.undo()
      await pendingAuth
      throw new Error(authReply.error ?? `Authority rejected AI Packet #${cleanId}`)
    }

    const updated = this.getAiPacketById(cleanId)
    this.selectedAiExplanation = this.computeLocalAiExplanation()
    this.statusMessage = nextPatch
      ? `Tuned AI Packet #${cleanId} (${updated.name} · D1=${updated.fleeWhenHealthBelowPercent}% · D17=${updated.canOpenDoors ? 'Doors ON' : 'Doors OFF'})`
      : `Reverted AI Packet #${cleanId} to vanilla`
    this.emit()
    return updated
  }

  async runAiSandboxAction(
    action: 'spawn-dummy' | 'provoke' | 'calm',
    entityId?: string,
    tile?: readonly [number, number],
  ): Promise<boolean> {
    const targetEntityId = entityId ?? (this.selection?.kind === 'entity' ? this.selection.id : undefined)
    const targetTile: readonly [number, number] = tile ?? [this.cursorTile[0] + 2, this.cursorTile[1]]
    const reply = await this.sendAuthority({
      type: 'editor:ai-sandbox',
      action,
      entityId: targetEntityId,
      tile: targetTile,
    })
    const ok = Boolean(reply?.ok)
    if (ok) {
      await this.pollLiveTelemetryOnce(false)
      this.statusMessage =
        action === 'spawn-dummy'
          ? `Spawned AI Combat Test Dummy at [${targetTile[0]}, ${targetTile[1]}]`
          : action === 'provoke'
            ? `Provoked ${targetEntityId ?? 'selected NPC'} into live combat evaluation`
            : `Calmed ${targetEntityId ?? 'NPCs'} & cleared encounter hostility`
    } else {
      this.statusMessage = reply?.error ?? `AI sandbox "${action}" requires a connected Studio Authority session`
    }
    this.emit()
    return ok
  }

  private getSelectedNpcPacketId(): number {
    if (!this.selection || this.selection.kind !== 'entity') return 0
    const liveMatch = this.selection.id ? this.liveActors.find(a => a.entityId === this.selection?.id) : undefined
    if (liveMatch) return liveMatch.aiPacketId
    const npc = this.selection.data.Npc as { aiPacket?: unknown; aiData?: unknown } | undefined
    const raw = npc?.aiPacket ?? npc?.aiData ?? 0
    return typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, Math.trunc(raw)) : 0
  }

  private getSelectedNpcCanOpenDoors(): boolean {
    return this.getAiPacketById(this.getSelectedNpcPacketId()).canOpenDoors
  }

  private buildClientObstacleIndex(): Map<string, PlacedEntityEntry[]> {
    const byTile = new Map<string, PlacedEntityEntry[]>()
    for (const [, ent] of this.placedEntities) {
      if (ent.subType !== 'Portal' && ent.subType !== 'Wall') continue
      const k = `${ent.tileX},${ent.tileY}`
      const bucket = byTile.get(k)
      if (bucket) bucket.push(ent)
      else byTile.set(k, [ent])
    }
    return byTile
  }

  private classifyClientTile(
    rawTx: number,
    rawTy: number,
    obstacleIndex?: ReadonlyMap<string, readonly PlacedEntityEntry[]>,
  ): ProbeTileState {
    if (!Number.isFinite(rawTx) || !Number.isFinite(rawTy)) return 'blocked'
    const tx = Math.trunc(rawTx)
    const ty = Math.trunc(rawTy)
    if (tx < 0 || ty < 0) return 'blocked'
    const candidates = obstacleIndex ? (obstacleIndex.get(`${tx},${ty}`) ?? []) : this.placedEntities.values()
    for (const ent of candidates) {
      if (ent.tileX === tx && ent.tileY === ty) {
        if (ent.subType === 'Portal') {
          const portal = ent.doc.Portal as { flags?: unknown; lockDifficulty?: unknown } | undefined
          const flags = Array.isArray(portal?.flags) ? portal.flags.map(String) : []
          const locked = flags.some(f => f.toLowerCase().includes('locked')) || Number(portal?.lockDifficulty ?? 0) > 0
          const open = flags.some(f => f.toLowerCase().includes('open'))
          if (open) return 'walkable'
          return locked ? 'locked-door' : 'unlocked-door'
        }
        if (ent.subType === 'Wall') return 'blocked'
      }
    }
    const sec = this.getSectorAt(tx, ty)
    const tile = sec?.getTile(tx % Sector.Width, ty % Sector.Height)
    if (tile?.blocked) return 'blocked'
    return 'walkable'
  }

  private isClientTileOpaque(
    tx: number,
    ty: number,
    obstacleIndex?: ReadonlyMap<string, readonly PlacedEntityEntry[]>,
  ): boolean {
    const state = this.classifyClientTile(tx, ty, obstacleIndex)
    return state === 'blocked' || state === 'locked-door' || state === 'unlocked-door'
  }

  private computeLocalPathProbe(
    from: readonly [number, number],
    to: readonly [number, number],
    canOpenDoors?: boolean,
  ): PathLosProbeResult {
    const obstacleIndex = this.buildClientObstacleIndex()
    return probeAStarAndLineOfSight({
      from,
      to,
      canOpenDoors: canOpenDoors ?? this.getSelectedNpcCanOpenDoors(),
      classifyTile: (tx, ty) => this.classifyClientTile(tx, ty, obstacleIndex),
      isOpaqueTile: (tx, ty) => this.isClientTileOpaque(tx, ty, obstacleIndex),
    })
  }

  async probePathAndLos(
    from: readonly [number, number],
    to: readonly [number, number],
    canOpenDoors?: boolean,
  ): Promise<PathLosProbeResult> {
    const doors = canOpenDoors ?? this.getSelectedNpcCanOpenDoors()
    this.probeStartTile = [Math.max(0, Math.trunc(from[0])), Math.max(0, Math.trunc(from[1]))]
    const localReport = this.computeLocalPathProbe(this.probeStartTile, to, doors)
    this.probeReport = localReport

    const reply = await this.sendAuthority({
      type: 'editor:probe-path-los',
      from: this.probeStartTile,
      to: [Math.max(0, Math.trunc(to[0])), Math.max(0, Math.trunc(to[1]))],
      canOpenDoors: doors,
    })
    const finalReport = reply?.probeReport ?? localReport
    this.probeReport = finalReport
    this.statusMessage = finalReport.reachable
      ? `🧭 Path [${finalReport.from[0]},${finalReport.from[1]}] → [${finalReport.to[0]},${finalReport.to[1]}]: ${finalReport.pathTiles.length} tiles (cost ${finalReport.pathCost}, doors ${finalReport.doorTilesUsed.length}, LoS ${finalReport.losClear ? 'CLEAR' : 'BLOCKED'})`
      : `🧭 Unreachable [${finalReport.from[0]},${finalReport.from[1]}] → [${finalReport.to[0]},${finalReport.to[1]}] (D17 doors=${finalReport.canOpenDoors ? 'ON' : 'OFF'}, LoS ${finalReport.losClear ? 'CLEAR' : 'BLOCKED'})`
    this.emit()
    return finalReport
  }

  clearPathProbe(): void {
    this.probeStartTile = null
    this.probeReport = null
    this.emit()
  }

  private computeLocalAiExplanation(): NpcAiDecisionExplanation | null {
    const sel = this.selection
    if (!sel || sel.kind !== 'entity') return null
    if (sel.entityType !== 'Npc' && sel.entityType !== 'Critter' && !sel.data.Npc && !sel.data.Critter) {
      return null
    }
    const liveMatch = sel.id ? this.liveActors.find(a => a.entityId === sel.id) : undefined
    const critter = (sel.data.Critter as Record<string, unknown> | undefined) ?? {}
    const npc = (sel.data.Npc as Record<string, unknown> | undefined) ?? {}
    const packetId = liveMatch?.aiPacketId ?? this.getSelectedNpcPacketId()
    const packet = this.getAiPacketById(packetId)

    const parsePt = (v: unknown): readonly [number, number] | null =>
      Array.isArray(v) && v.length >= 2 ? [Math.trunc(Number(v[0]) || 0), Math.trunc(Number(v[1]) || 0)] : null

    return explainNpcAiDecision({
      packet,
      hp: liveMatch?.hp ?? Number(critter.hp ?? 30),
      maxHp: liveMatch?.maxHp ?? Math.max(1, Number(critter.maxHp ?? critter.hp ?? 30)),
      perception: liveMatch?.perception ?? Math.max(1, Number(critter.perception ?? 8)),
      reaction: liveMatch?.reaction ?? Number(npc.reaction ?? 50),
      alignment: liveMatch?.alignment ?? Number(critter.alignment ?? 0),
      hostile: liveMatch?.hostile ?? false,
      hour: this.worldClock.hour,
      minute: this.worldClock.minute,
      tile: [sel.tileX, sel.tileY],
      standpointDay: liveMatch?.standpointDay ?? parsePt(npc.standpointDay),
      standpointNight: liveMatch?.standpointNight ?? parsePt(npc.standpointNight),
      waypointCount: this.getSelectedNpcWaypoints().length,
    })
  }

  private computeSelectedSightFan(): OverlaySightFanInput | null {
    const sel = this.selection
    if (!sel || sel.kind !== 'entity') return null
    if (
      sel.entityType !== 'Npc' &&
      sel.entityType !== 'Critter' &&
      sel.entityType !== 'Pc' &&
      !sel.data.Critter &&
      !sel.data.Npc
    ) {
      return null
    }
    const liveMatch = sel.id ? this.liveActors.find(a => a.entityId === sel.id) : undefined
    const critter = (sel.data.Critter as Record<string, unknown> | undefined) ?? {}
    const npc = (sel.data.Npc as Record<string, unknown> | undefined) ?? {}
    const perception = liveMatch?.perception ?? Math.max(1, Math.min(20, Number(critter.perception ?? 8)))
    const rotation = liveMatch?.rotation ?? sel.rotation ?? 0
    const obstacleIndex = this.buildClientObstacleIndex()
    const fan = computeCritterSightFan({
      originX: sel.tileX,
      originY: sel.tileY,
      rotation,
      perception,
      lightFactor: this.worldClock.lightFactor,
      isOpaqueTile: (tx, ty) => this.isClientTileOpaque(tx, ty, obstacleIndex),
    })
    const parsePt = (v: unknown): readonly [number, number] | null =>
      Array.isArray(v) && v.length >= 2 ? [Math.trunc(Number(v[0]) || 0), Math.trunc(Number(v[1]) || 0)] : null

    return {
      origin: [sel.tileX, sel.tileY],
      boundaryVertices: fan.boundaryVertices,
      hearingRadius: fan.hearingRadius,
      hostile: liveMatch?.hostile ?? false,
      standpointDay: liveMatch?.standpointDay ?? parsePt(npc.standpointDay),
      standpointNight: liveMatch?.standpointNight ?? parsePt(npc.standpointNight),
    }
  }

  setTab(tab: EditorTabId): void {
    this.activeTab = tab
    this.emit()
  }

  setActiveDock(dock: EditorDockId): void {
    this.activeDock = this.activeDock === dock ? 'none' : dock
    this.emit()
  }

  setTool(tool: EditorToolId): void {
    this.activeTool = tool
    this.contextMenu = null
    this.draggingWaypointIndex = null
    this.statusMessage = `Tool: ${tool}`
    this.emit()
  }

  setBrushSize(size: 1 | 2 | 3 | 5): void {
    this.brushSize = size
    this.emit()
  }

  setRoofPiece(piece: number): void {
    this.roofPiece = Math.max(0, Math.min(12, Math.trunc(piece)))
    this.refreshGhostBrushTexture()
    this.emit()
  }

  setWallAutoJunction(enabled: boolean): void {
    this.wallAutoJunction = Boolean(enabled)
    this.statusMessage = `Wall Auto-Junction: ${this.wallAutoJunction ? 'ON' : 'OFF'}`
    this.emit()
  }

  rotatePlacementOrSelection(deltaSteps = 1): void {
    this.placementRotation = (((this.placementRotation + deltaSteps) % 8) + 8) % 8
    if (this.selection?.kind === 'entity' && this.selection.id) {
      const nextRot = ((((this.selection.rotation ?? 0) + deltaSteps) % 8) + 8) % 8
      this.updateSelectedProperty('Base.rotation', nextRot)
      return
    }
    this.statusMessage = `Placement facing: ${this.placementRotation}`
    this.refreshGhostBrushTexture()
    this.emit()
  }

  setSelectedBrush(brush: EditorPaletteBrush | null): void {
    this.selectedBrush = brush
    if (brush) {
      if (brush.kind === 'tile') this.activeTool = 'tile-paint'
      else if (brush.kind === 'roof') this.activeTool = 'roof-paint'
      else if (brush.kind === 'light') this.activeTool = 'light-place'
      else if (brush.kind === 'prototype') {
        this.activeTool = brush.subType === 'Wall' ? 'wall-place' : 'entity-place'
      } else if (brush.kind === 'script') this.activeTool = 'tilescript-place'
      this.statusMessage = `Selected ${brush.kind}: ${brush.name}`
    }
    this.refreshGhostBrushTexture()
    this.emit()
  }

  setProjection(mode: EditorProjectionMode): void {
    this.projection = mode
    const vp = this.getClient()?.scene?.renderer?.viewport
    if (vp) {
      const cx = vp.center?.x
      const cy = vp.center?.y
      if (mode === 'top-down') {
        this.zoom = Math.min(this.zoom, 0.55)
        vp.scale?.set?.(this.zoom, this.zoom * 1.5)
      } else {
        if (this.zoom < 0.6) this.zoom = 1
        vp.scale?.set?.(this.zoom, this.zoom)
      }
      if (typeof vp.moveCenter === 'function' && Number.isFinite(cx) && Number.isFinite(cy)) {
        vp.moveCenter(cx, cy)
      }
    }
    this.statusMessage = `Projection: ${mode}`
    this.emit()
  }

  setZoom(nextZoom: number): void {
    this.zoom = Math.max(0.2, Math.min(4.0, Math.round(nextZoom * 100) / 100))
    const vp = this.getClient()?.scene?.renderer?.viewport
    if (vp) {
      const cx = vp.center?.x
      const cy = vp.center?.y
      const sy = this.projection === 'top-down' ? this.zoom * 1.5 : this.zoom
      vp.scale?.set?.(this.zoom, sy)
      if (typeof vp.moveCenter === 'function' && Number.isFinite(cx) && Number.isFinite(cy)) {
        vp.moveCenter(cx, cy)
      }
    }
    this.emit()
  }

  zoomBy(factor: number): void {
    this.setZoom(this.zoom * factor)
  }

  panBy(screenDx: number, screenDy: number): void {
    const vp = this.getClient()?.scene?.renderer?.viewport
    if (!vp) return
    const scaleX = vp.scale?.x || 1
    const scaleY = vp.scale?.y || 1
    vp.x += screenDx
    vp.y += screenDy
    if (typeof vp.moveCenter === 'function' && Number.isFinite(vp.center?.x)) {
      vp.moveCenter(vp.center.x - screenDx / scaleX, vp.center.y - screenDy / scaleY)
    }
    this.redrawOverlay()
  }

  jumpToTile(tx: number, ty: number): void {
    const pt = this.tileToWorld(tx, ty)
    const vp = this.getClient()?.scene?.renderer?.viewport
    if (vp && typeof vp.moveCenter === 'function') {
      vp.moveCenter(pt.x, pt.y)
    }
    this.cursorTile = [Math.max(0, Math.floor(tx)), Math.max(0, Math.floor(ty))]
    this.statusMessage = `Jumped to tile [${this.cursorTile[0]}, ${this.cursorTile[1]}]`
    this.emit()
  }

  async switchMap(targetMapId: string): Promise<boolean> {
    const clean = targetMapId.trim()
    if (!clean) return false
    const reply = await this.sendAuthority({ type: 'studio:switch-map', mapId: clean })
    this.statusMessage = reply?.ok ? `Switched active map to ${clean}` : `Requested map switch: ${clean}`
    this.emit()
    return Boolean(reply?.ok)
  }

  setViewOption<K extends keyof EditorViewOptions>(key: K, value: EditorViewOptions[K]): void {
    if (!Object.hasOwn(this.viewOptions, key)) return
    this.viewOptions[key] = value
    this.applyViewOptionsToScene()
    this.emit()
  }

  toggleViewOption(key: keyof EditorViewOptions): void {
    if (!Object.hasOwn(this.viewOptions, key)) return
    this.setViewOption(key, !this.viewOptions[key])
  }

  closeContextMenu(): void {
    if (!this.contextMenu) return
    this.contextMenu = null
    this.emit()
  }

  undo(): void {
    this.draggingWaypointIndex = null
    const cmd = this.commands.undo()
    this.statusMessage = cmd ? `Undo: ${cmd.label}` : 'Nothing to undo'
    this.emit()
  }

  redo(): void {
    this.draggingWaypointIndex = null
    const cmd = this.commands.redo()
    this.statusMessage = cmd ? `Redo: ${cmd.label}` : 'Nothing to redo'
    this.emit()
  }

  private getLoadedSectors(): Sector[] {
    const map = this.getActiveMap()
    if (!map) return []
    if (typeof map.getActiveSectors === 'function') return map.getActiveSectors()
    if (map.loadedSectors) return [...map.loadedSectors.values()]
    if (Array.isArray(map.sectors?.sectorsInGrid)) return [...map.sectors!.sectorsInGrid]
    if (typeof map.sectors?.values === 'function') return [...map.sectors.values()]
    return []
  }

  private getSectorAt(tx: number, ty: number): Sector | null {
    const map = this.getActiveMap()
    if (!map) return null
    const sx = Math.floor(tx / Sector.Width)
    const sy = Math.floor(ty / Sector.Height)
    if (map.loadedSectors?.has(Sector.makeId(sx, sy))) {
      return map.loadedSectors.get(Sector.makeId(sx, sy)) ?? null
    }
    const getter = map.sectors?.get
    if (typeof getter === 'function') {
      if (getter.length >= 2) {
        return (getter.call(map.sectors, sx, sy) as Sector | null | undefined) ?? null
      }
      return (
        (getter.call(map.sectors, Sector.makeId(sx, sy)) as Sector | null | undefined) ??
        (getter.call(map.sectors, sx, sy) as Sector | null | undefined) ??
        null
      )
    }
    return null
  }

  private sectorRelPath(sx: number, sy: number): string {
    return `${this.getMapId()}/Sector/${sx}/${sy}/Sector.json`
  }

  private applyTilePatchesLive(
    patches: ReadonlyArray<{ sector: Sector; lx: number; ly: number; tile: Tile; relPath: string }>,
  ): void {
    const bySector = new Map<string, { sector: Sector; items: Array<{ lx: number; ly: number; tile: Tile }> }>()
    for (const p of patches) {
      if (p.sector.tiles?.[p.ly]) p.sector.tiles[p.ly]![p.lx] = { ...p.tile }
      this.modifiedSectors.set(p.relPath, p.sector)
      let bucket = bySector.get(p.sector.id)
      if (!bucket) {
        bucket = { sector: p.sector, items: [] }
        bySector.set(p.sector.id, bucket)
      }
      bucket.items.push({ lx: p.lx, ly: p.ly, tile: p.tile })
    }

    const scene = this.getClient()?.scene
    for (const { sector, items } of bySector.values()) {
      void scene?.patchEditorSectorTiles?.(
        sector.x,
        sector.y,
        items.map(it => ({
          lx: it.lx,
          ly: it.ly,
          resourcePath: String(it.tile.resourcePath ?? 'Original/tile/drtBlk8a'),
          name: String(it.tile.name ?? 'drtBlk8a'),
          outdoor: typeof it.tile.outdoor === 'boolean' ? it.tile.outdoor : undefined,
          blocked: typeof it.tile.blocked === 'boolean' ? it.tile.blocked : undefined,
        })),
      )
      void this.sendAuthority({
        type: 'editor:patch-sector',
        mapId: this.getMapId(),
        sectorX: sector.x,
        sectorY: sector.y,
        tiles: items.map(it => ({ lx: it.lx, ly: it.ly, tile: sanitizeTileForJson(it.tile) })),
      })
    }
  }

  paintTileAt(tx: number, ty: number, mergeKey?: string): void {
    const brush = this.selectedBrush
    const resourcePath = brush?.resourcePath ?? 'Original/tile/drtBlk8a'
    const isFacade = resourcePath.toLowerCase().includes('/facade/')
    const rawCode = brush?.code ?? resourcePath.split('/').pop() ?? 'drtBlk8a'
    const displayLabel = brush?.name ?? humanizeArcanumTileName(rawCode, isFacade).title
    const half = Math.floor(this.brushSize / 2)
    type TileDiff = { key: string; sector: Sector; lx: number; ly: number; prev: Tile; next: Tile; relPath: string }
    const diffMap = new Map<string, TileDiff>()

    for (let dy = -half; dy <= half; dy++) {
      for (let dx = -half; dx <= half; dx++) {
        const x = tx + dx
        const y = ty + dy
        if (x < 0 || y < 0) continue
        const sec = this.getSectorAt(x, y)
        if (!sec) continue
        const lx = x % Sector.Width
        const ly = y % Sector.Height
        const existing = sec.getTile(lx, ly)
        if (!existing) continue
        if (existing.resourcePath === resourcePath && existing.name === rawCode) continue
        const prev = { ...existing }
        const next: Tile = { ...existing, type: isFacade ? 'Facade' : 'Tile', resourcePath, name: rawCode }
        const key = `${sec.x}:${sec.y}:${lx}:${ly}`
        diffMap.set(key, { key, sector: sec, lx, ly, prev, next, relPath: this.sectorRelPath(sec.x, sec.y) })
      }
    }
    if (diffMap.size === 0) return

    const createTileCommand = (
      entries: Map<string, TileDiff>,
    ): EditorCommand & { readonly _diffs: Map<string, TileDiff> } => ({
      id: `tile-${Date.now()}-${Math.random()}`,
      label: `Paint ${displayLabel}`,
      mergeKey,
      dirtyPaths: [...new Set([...entries.values()].map(p => p.relPath))],
      _diffs: entries,
      execute: () => {
        this.applyTilePatchesLive([...entries.values()].map(e => ({ ...e, tile: e.next })))
      },
      undo: () => {
        this.applyTilePatchesLive([...entries.values()].map(e => ({ ...e, tile: e.prev })))
      },
      merge: nextCmd => {
        const other = nextCmd as EditorCommand & { readonly _diffs?: Map<string, TileDiff> }
        if (!mergeKey || other.mergeKey !== mergeKey || !other._diffs) return false
        for (const [k, d] of other._diffs) {
          const existing = entries.get(k)
          if (existing) {
            entries.set(k, { ...existing, next: d.next })
          } else {
            entries.set(k, d)
          }
        }
        return true
      },
    })

    this.commands.execute(createTileCommand(diffMap))
    this.statusMessage = `Painted ${diffMap.size} tile(s) with ${displayLabel} (${rawCode})`
    this.emit()
  }

  paintRoofAt(tx: number, ty: number, erase = false, mergeKey?: string): void {
    const sec = this.getSectorAt(tx, ty)
    if (!sec) return
    const rx = Math.floor((tx % Sector.Width) / 4)
    const ry = Math.floor((ty % Sector.Height) / 4)
    const relPath = this.sectorRelPath(sec.x, sec.y)
    const resourcePath =
      this.selectedBrush?.kind === 'roof' && this.selectedBrush.resourcePath
        ? this.selectedBrush.resourcePath
        : 'Original/roof/BB1'
    const piece = this.selectedBrush?.roofPiece ?? this.roofPiece

    const roofGrid = (Array.isArray(sec.roofs) ? sec.roofs : []) as Array<
      Array<Record<string, unknown> | null> | undefined
    >
    const prevCell = roofGrid[ry]?.[rx] ? structuredClone(roofGrid[ry]![rx]!) : null
    const nextCell = erase
      ? null
      : {
          piece,
          resource: {
            type: 'Roof',
            artIdentityVersion: 1,
            resourcePath,
            frame: piece,
            stage: 'North',
            rotation: 0,
            palette: 0,
            variant: 0,
            flipped: false,
            originalFlags: 0,
          },
        }

    type RoofDiff = {
      key: string
      sector: Sector
      rx: number
      ry: number
      prev: Record<string, unknown> | null
      next: Record<string, unknown> | null
      relPath: string
    }
    const entries = new Map<string, RoofDiff>([
      [
        `${sec.x}:${sec.y}:${rx}:${ry}`,
        { key: `${sec.x}:${sec.y}:${rx}:${ry}`, sector: sec, rx, ry, prev: prevCell, next: nextCell, relPath },
      ],
    ])

    const applyRoofs = (mode: 'next' | 'prev') => {
      const roofLayer = this.getClient()?.scene?.roofLayer
      for (const e of entries.values()) {
        const val = mode === 'next' ? e.next : e.prev
        this.modifiedSectors.set(e.relPath, e.sector)
        void roofLayer?.patchEditorRoofCells?.(e.sector, [{ rx: e.rx, ry: e.ry, roof: val }])
        void this.sendAuthority({
          type: 'editor:patch-sector',
          mapId: this.getMapId(),
          sectorX: e.sector.x,
          sectorY: e.sector.y,
          roofs: [{ rx: e.rx, ry: e.ry, roof: val }],
        })
      }
    }

    const cmd: EditorCommand & { readonly _roofDiffs: Map<string, RoofDiff> } = {
      id: `roof-${Date.now()}-${Math.random()}`,
      label: erase ? 'Erase roof cell' : `Paint roof (${resourcePath.split('/').pop()} #${piece})`,
      mergeKey,
      dirtyPaths: [relPath],
      _roofDiffs: entries,
      execute: () => applyRoofs('next'),
      undo: () => applyRoofs('prev'),
      merge: nextCmd => {
        const other = nextCmd as EditorCommand & { readonly _roofDiffs?: Map<string, RoofDiff> }
        if (!mergeKey || other.mergeKey !== mergeKey || !other._roofDiffs) return false
        for (const [k, d] of other._roofDiffs) {
          const ex = entries.get(k)
          entries.set(k, ex ? { ...ex, next: d.next } : d)
        }
        return true
      },
    }
    this.commands.execute(cmd)
    this.viewOptions.roofs = true
    this.statusMessage = erase
      ? `Erased roof cell [${rx}, ${ry}]`
      : `Painted 4×4 roof cell [${rx}, ${ry}] (piece ${piece})`
    this.emit()
  }

  toggleBlockerAt(tx: number, ty: number, forceValue?: boolean, mergeKey?: string): void {
    const half = Math.floor(this.brushSize / 2)
    type BlockerDiff = { key: string; sector: Sector; lx: number; ly: number; prev: Tile; next: Tile; relPath: string }
    const diffs = new Map<string, BlockerDiff>()

    for (let dy = -half; dy <= half; dy++) {
      for (let dx = -half; dx <= half; dx++) {
        const x = tx + dx
        const y = ty + dy
        if (x < 0 || y < 0) continue
        const sec = this.getSectorAt(x, y)
        if (!sec) continue
        const lx = x % Sector.Width
        const ly = y % Sector.Height
        const existing = sec.getTile(lx, ly)
        if (!existing) continue
        const prevBlocked = Boolean(existing.blocked)
        const nextBlocked = forceValue !== undefined ? forceValue : !prevBlocked
        if (prevBlocked === nextBlocked) continue
        const key = `${sec.x}:${sec.y}:${lx}:${ly}`
        diffs.set(key, {
          key,
          sector: sec,
          lx,
          ly,
          prev: { ...existing, blocked: prevBlocked },
          next: { ...existing, blocked: nextBlocked },
          relPath: this.sectorRelPath(sec.x, sec.y),
        })
      }
    }
    if (diffs.size === 0) return

    const cmd: EditorCommand & { readonly _blockerDiffs: Map<string, BlockerDiff> } = {
      id: `blocker-${Date.now()}`,
      label: 'Paint tile blockers',
      mergeKey,
      dirtyPaths: [...new Set([...diffs.values()].map(p => p.relPath))],
      _blockerDiffs: diffs,
      execute: () => this.applyTilePatchesLive([...diffs.values()].map(d => ({ ...d, tile: d.next }))),
      undo: () => this.applyTilePatchesLive([...diffs.values()].map(d => ({ ...d, tile: d.prev }))),
      merge: nextCmd => {
        const other = nextCmd as EditorCommand & { readonly _blockerDiffs?: Map<string, BlockerDiff> }
        if (!mergeKey || other.mergeKey !== mergeKey || !other._blockerDiffs) return false
        for (const [k, d] of other._blockerDiffs) {
          const ex = diffs.get(k)
          diffs.set(k, ex ? { ...ex, next: d.next } : d)
        }
        return true
      },
    }
    this.commands.execute(cmd)
    this.viewOptions.tileBlockers = true
    this.statusMessage = `Updated tile blocker on ${diffs.size} tile(s)`
    this.emit()
  }

  fillSectorAt(tx: number, ty: number, resourcePath: string, name: string): void {
    const sec = this.getSectorAt(tx, ty)
    if (!sec || !sec.tiles) return
    const rawTileName = resourcePath.split('/').pop() ?? name
    const isFacade = resourcePath.toLowerCase().includes('/facade/')
    const relPath = this.sectorRelPath(sec.x, sec.y)
    const snapshot = sec.tiles.map(row => row.map(t => (t ? { ...t } : t)))

    const applyGrid = (grid: (Tile | null | undefined)[][]) => {
      sec.tiles = grid.map(row => row.map(t => (t ? { ...t } : t)))
      this.modifiedSectors.set(relPath, sec)
      const patches: Array<{ lx: number; ly: number; resourcePath: string; name: string }> = []
      for (let ly = 0; ly < sec.tiles.length; ly++) {
        const row = sec.tiles[ly]
        if (!row) continue
        for (let lx = 0; lx < row.length; lx++) {
          const tile = row[lx]
          if (tile)
            patches.push({
              lx,
              ly,
              resourcePath: String(tile.resourcePath ?? resourcePath),
              name: String(tile.name ?? rawTileName),
            })
        }
      }
      void this.getClient()?.scene?.patchEditorSectorTiles?.(sec.x, sec.y, patches)
    }

    const filled = snapshot.map(row =>
      row.map(t => (t ? { ...t, type: isFacade ? 'Facade' : 'Tile', resourcePath, name: rawTileName } : t)),
    )

    this.commands.execute({
      id: `fill-sector-${sec.id}-${Date.now()}`,
      label: `Fill sector [${sec.x},${sec.y}] with ${name}`,
      dirtyPaths: [relPath],
      execute: () => applyGrid(filled),
      undo: () => applyGrid(snapshot),
    })
    this.statusMessage = `Filled sector [${sec.x}, ${sec.y}] with ${name}`
    this.emit()
  }

  private hasWallAtTile(tx: number, ty: number): boolean {
    for (const ent of this.placedEntities.values()) {
      if (ent.subType === 'Wall' && ent.tileX === tx && ent.tileY === ty) return true
    }
    const sec = this.getSectorAt(tx, ty)
    if (sec?.entities) {
      for (const [id, ent] of sec.entities) {
        if (this.deletedEntities.has(id)) continue
        const base = (ent as { base?: { type?: string; location?: { x: number; y: number } } })?.base
        if (base?.type === 'Wall' && base.location?.x === tx && base.location?.y === ty) return true
      }
    }
    return false
  }

  private syncPlacedEntityVisualAndAuthority(uuid: string, entry: PlacedEntityEntry): void {
    const label = entry.displayName
      ? `${entry.displayName} (#${entry.prototypeId})`
      : `${entry.subType} #${entry.prototypeId}`
    this.getClient()?.scene?.upsertEditorEntityMarker?.(uuid, {
      subType: entry.subType,
      label,
      tileX: entry.tileX,
      tileY: entry.tileY,
      offsetX: entry.offsetX,
      offsetY: entry.offsetY,
      rotation: entry.rotation,
      resourcePath: entry.resourcePath,
    })
    void this.sendAuthority({
      type: 'editor:spawn-entity',
      entityId: uuid,
      subType: entry.subType,
      prototypeId: entry.prototypeId,
      tile: [entry.tileX, entry.tileY],
      offset: [entry.offsetX, entry.offsetY],
      rotation: entry.rotation,
      doc: entry.doc,
    })
  }

  placeEntityAt(tx: number, ty: number, brush?: EditorPaletteBrush | null): void {
    const target = brush ?? this.selectedBrush
    if (!target || target.kind !== 'prototype') {
      this.statusMessage = 'Select a prototype from the palette first'
      this.emit()
      return
    }
    const subType = target.subType ?? 'Scenery'
    if (subType === 'Wall' && this.hasWallAtTile(tx, ty)) return

    const sx = Math.floor(tx / Sector.Width)
    const sy = Math.floor(ty / Sector.Height)
    const uuid = makeUuid()
    const baseProtoId = target.prototypeId ?? 0
    let rotation = this.placementRotation
    const protoId = baseProtoId
    let junctionRole: string | undefined

    if (subType === 'Wall' && this.wallAutoJunction) {
      const simulatedHasWall = (x: number, y: number) => (x === tx && y === ty) || this.hasWallAtTile(x, y)
      const solved = solveWallNeighborhood([[tx, ty]], simulatedHasWall)
      const center = solved.find(s => s.tile[0] === tx && s.tile[1] === ty)
      if (center) {
        rotation = center.junction.rotation
        junctionRole = center.junction.role
      }
    }

    const relPath = `${this.getMapId()}/Sector/${sx}/${sy}/${subType}/${uuid}.json`
    const doc: Record<string, unknown> = {
      Base: {
        id: uuid,
        type: subType,
        prototype: protoId,
        location: [tx, ty],
        offset: [0, 0],
        rotation,
        flags: [],
      },
      ...(junctionRole ? { Wall: { styleId: target.name, junctionRole } } : {}),
    }

    const friendlyName = target.name && !target.name.startsWith(`${subType} #`) ? target.name : undefined
    const entryLabel = friendlyName
      ? `${friendlyName} (#${protoId || uuid.slice(0, 6)})`
      : `${subType} #${protoId || uuid.slice(0, 6)}`
    const entry: PlacedEntityEntry = {
      relPath,
      subType,
      prototypeId: protoId,
      displayName: friendlyName,
      resourcePath: target.resourcePath,
      thumbnailUrl: target.thumbnailUrl ?? buildSafeSpriteThumbnailUrl(target.resourcePath),
      thumbnailViewBox: target.thumbnailViewBox,
      tileX: tx,
      tileY: ty,
      offsetX: 0,
      offsetY: 0,
      rotation,
      isStockOverride: false,
      doc,
    }

    this.commands.execute({
      id: `place-entity-${uuid}`,
      label: `Place ${entryLabel}`,
      dirtyPaths: [relPath],
      execute: () => {
        this.placedEntities.set(uuid, entry)
        this.deletedEntities.delete(uuid)
        if (subType === 'Wall' && this.wallAutoJunction) {
          this.refreshNeighborWallJunctions(tx, ty)
        }
        this.syncPlacedEntityVisualAndAuthority(uuid, entry)
        this.multiSelectedIds.clear()
        this.multiSelectedIds.add(uuid)
        this.selection = {
          kind: 'entity',
          id: uuid,
          selectedIds: [uuid],
          label: entryLabel,
          entityType: subType,
          tileX: tx,
          tileY: ty,
          sectorX: sx,
          sectorY: sy,
          rotation,
          thumbnailUrl: entry.thumbnailUrl,
          thumbnailViewBox: entry.thumbnailViewBox,
          data: this.safeCloneDoc(entry.doc),
        }
      },
      undo: () => {
        this.placedEntities.delete(uuid)
        this.getClient()?.scene?.removeEditorEntityMarker?.(uuid)
        void this.sendAuthority({ type: 'editor:delete-entities', entityIds: [uuid] })
        if (subType === 'Wall' && this.wallAutoJunction) {
          this.refreshNeighborWallJunctions(tx, ty)
        }
        if (this.selection?.id === uuid) this.selection = null
      },
    })
    this.statusMessage = `Placed ${subType} at [${tx}, ${ty}]`
    this.emit()
  }

  private refreshNeighborWallJunctions(tx: number, ty: number): void {
    const solved = solveWallNeighborhood([[tx, ty]], (x, y) => this.hasWallAtTile(x, y))
    for (const item of solved) {
      for (const [id, ent] of this.placedEntities) {
        if (ent.subType === 'Wall' && ent.tileX === item.tile[0] && ent.tileY === item.tile[1]) {
          ent.rotation = item.junction.rotation
          ;(ent.doc.Base as Record<string, unknown>).rotation = item.junction.rotation
          ent.doc.Wall = { ...(ent.doc.Wall as Record<string, unknown> | undefined), junctionRole: item.junction.role }
          this.syncPlacedEntityVisualAndAuthority(id, ent)
        }
      }
    }
  }

  moveSelectedEntitiesBy(dx: number, dy: number, mergeKey?: string): void {
    if (dx === 0 && dy === 0) return
    const ids =
      this.multiSelectedIds.size > 0
        ? [...this.multiSelectedIds]
        : this.selection?.kind === 'entity' && this.selection.id
          ? [this.selection.id]
          : []
    if (ids.length === 0) return

    type MoveItem = {
      id: string
      entry: PlacedEntityEntry
      from: [number, number]
      to: [number, number]
      oldPath: string
      newPath: string
    }
    const moves: MoveItem[] = []
    for (const id of ids) {
      let entry = this.placedEntities.get(id)
      if (!entry && this.selection?.id === id) {
        entry = this.promoteSelectionToPlacedOverride()
      }
      if (!entry) continue
      const toX = Math.max(0, entry.tileX + dx)
      const toY = Math.max(0, entry.tileY + dy)
      const newSx = Math.floor(toX / Sector.Width)
      const newSy = Math.floor(toY / Sector.Height)
      const newPath = `${this.getMapId()}/Sector/${newSx}/${newSy}/${entry.subType}/${id}.json`
      moves.push({
        id,
        entry,
        from: [entry.tileX, entry.tileY],
        to: [toX, toY],
        oldPath: entry.relPath,
        newPath,
      })
    }
    if (moves.length === 0) return

    const applyMoves = (dir: 'to' | 'from') => {
      for (const m of moves) {
        const [x, y] = dir === 'to' ? m.to : m.from
        m.entry.tileX = x
        m.entry.tileY = y
        m.entry.relPath = dir === 'to' ? m.newPath : m.oldPath
        if (m.entry.doc.Base && typeof m.entry.doc.Base === 'object') {
          ;(m.entry.doc.Base as Record<string, unknown>).location = [x, y]
        }
        this.syncPlacedEntityVisualAndAuthority(m.id, m.entry)
        if (this.selection?.id === m.id) {
          this.selection = {
            ...this.selection,
            tileX: x,
            tileY: y,
            sectorX: Math.floor(x / Sector.Width),
            sectorY: Math.floor(y / Sector.Height),
            data: structuredClone(m.entry.doc),
          }
        }
      }
    }

    const cmd: EditorCommand & { _moves: MoveItem[] } = {
      id: `move-${Date.now()}`,
      label: `Move ${moves.length} object(s)`,
      mergeKey,
      dirtyPaths: [...new Set(moves.flatMap(m => [m.oldPath, m.newPath]))],
      _moves: moves,
      execute: () => applyMoves('to'),
      undo: () => applyMoves('from'),
      merge: nextCmd => {
        const other = nextCmd as EditorCommand & { _moves?: MoveItem[] }
        if (!mergeKey || other.mergeKey !== mergeKey || !other._moves) return false
        for (const om of other._moves) {
          const ex = moves.find(m => m.id === om.id)
          if (ex) {
            ex.to = om.to
            ex.newPath = om.newPath
          }
        }
        return true
      },
    }
    this.commands.execute(cmd)
    this.statusMessage = `Moved ${moves.length} object(s) to [${moves[0]!.to[0]}, ${moves[0]!.to[1]}]`
    this.emit()
  }

  duplicateSelection(): void {
    if (!this.selection || this.selection.kind !== 'entity') return
    const src = this.selection.data
    const base = (src.Base as Record<string, unknown> | undefined) ?? {}
    const subType = this.selection.entityType ?? String(base.type ?? 'Scenery')
    const protoId = Number(base.prototype ?? 0)
    const tx = this.selection.tileX + 1
    const ty = this.selection.tileY
    const sx = Math.floor(tx / Sector.Width)
    const sy = Math.floor(ty / Sector.Height)
    const uuid = makeUuid()
    const relPath = `${this.getMapId()}/Sector/${sx}/${sy}/${subType}/${uuid}.json`
    const clonedDoc = structuredClone(src)
    clonedDoc.Base = {
      ...(clonedDoc.Base as Record<string, unknown> | undefined),
      id: uuid,
      location: [tx, ty],
    }
    const sourcePlaced = this.selection.id ? this.placedEntities.get(this.selection.id) : undefined
    const dupLabel = sourcePlaced?.displayName
      ? `${sourcePlaced.displayName} (#${protoId} Copy)`
      : `${subType} #${protoId} (Copy)`
    const entry: PlacedEntityEntry = {
      relPath,
      subType,
      prototypeId: protoId,
      displayName: sourcePlaced?.displayName,
      resourcePath: sourcePlaced?.resourcePath,
      thumbnailUrl: sourcePlaced?.thumbnailUrl ?? this.selection.thumbnailUrl,
      thumbnailViewBox: sourcePlaced?.thumbnailViewBox ?? this.selection.thumbnailViewBox,
      tileX: tx,
      tileY: ty,
      offsetX: 0,
      offsetY: 0,
      rotation: this.selection.rotation ?? 0,
      isStockOverride: false,
      doc: clonedDoc,
    }
    this.commands.execute({
      id: `dup-${uuid}`,
      label: `Duplicate ${this.selection.label}`,
      dirtyPaths: [relPath],
      execute: () => {
        this.placedEntities.set(uuid, entry)
        this.syncPlacedEntityVisualAndAuthority(uuid, entry)
        this.multiSelectedIds.clear()
        this.multiSelectedIds.add(uuid)
        this.selection = {
          kind: 'entity',
          id: uuid,
          selectedIds: [uuid],
          label: dupLabel,
          entityType: subType,
          tileX: tx,
          tileY: ty,
          sectorX: sx,
          sectorY: sy,
          rotation: entry.rotation,
          thumbnailUrl: entry.thumbnailUrl,
          thumbnailViewBox: entry.thumbnailViewBox,
          data: structuredClone(clonedDoc),
        }
      },
      undo: () => {
        this.placedEntities.delete(uuid)
        this.getClient()?.scene?.removeEditorEntityMarker?.(uuid)
        void this.sendAuthority({ type: 'editor:delete-entities', entityIds: [uuid] })
        if (this.selection?.id === uuid) this.selection = null
      },
    })
    this.statusMessage = `Duplicated ${subType} to [${tx}, ${ty}]`
    this.emit()
  }

  private promoteSelectionToPlacedOverride(): PlacedEntityEntry | undefined {
    const sel = this.selection
    if (!sel || sel.kind !== 'entity' || !sel.id) return undefined
    const existing = this.placedEntities.get(sel.id)
    if (existing) return existing
    const subType = sel.entityType ?? 'Scenery'
    const base = (sel.data.Base as Record<string, unknown> | undefined) ?? {}
    const relPath = `${this.getMapId()}/Sector/${sel.sectorX}/${sel.sectorY}/${subType}/${sel.id}.json`
    const entry: PlacedEntityEntry = {
      relPath,
      subType,
      prototypeId: Number(base.prototype ?? 0),
      tileX: sel.tileX,
      tileY: sel.tileY,
      offsetX: Array.isArray(base.offset) ? Number(base.offset[0] ?? 0) : 0,
      offsetY: Array.isArray(base.offset) ? Number(base.offset[1] ?? 0) : 0,
      rotation: sel.rotation ?? Number(base.rotation ?? 0),
      isStockOverride: true,
      doc: structuredClone(sel.data),
    }
    this.placedEntities.set(sel.id, entry)
    return entry
  }

  findWaypointVertexAtTile(tx: number, ty: number): number {
    const current = this.getSelectedNpcWaypoints()
    for (let i = 0; i < current.length; i++) {
      const [wx, wy] = current[i]!
      if (Math.abs(wx - tx) <= 1 && Math.abs(wy - ty) <= 1) return i
    }
    return -1
  }

  moveWaypointVertex(index: number, toX: number, toY: number, mergeKey?: string): void {
    if (!this.selection || this.selection.kind !== 'entity' || !this.selection.id) return
    const current = this.getSelectedNpcWaypoints().map(pt => [pt[0], pt[1]] as [number, number])
    if (index < 0 || index >= current.length) return
    const prevPt: [number, number] = [current[index]![0], current[index]![1]]
    if (prevPt[0] === toX && prevPt[1] === toY) return

    const entityId = this.selection.id
    let entry = this.placedEntities.get(entityId)
    if (!entry) entry = this.promoteSelectionToPlacedOverride()
    if (!entry) return

    const applyPoints = (pts: ReadonlyArray<readonly [number, number]>) => {
      const cloned = pts.map(p => [p[0], p[1]])
      const npcObj = (entry!.doc.Npc && typeof entry!.doc.Npc === 'object' ? entry!.doc.Npc : {}) as Record<
        string,
        unknown
      >
      npcObj.waypoints = cloned
      entry!.doc.Npc = npcObj
      if (this.selection?.id === entityId) {
        this.selection = {
          ...this.selection,
          data: structuredClone(entry!.doc),
        }
      }
      void this.sendAuthority({
        type: 'editor:update-navigation',
        mapId: this.getMapId(),
        waypoints: { entityId, points: cloned.map(p => [p[0]!, p[1]!] as const) },
      })
    }

    const beforePts = current.map(p => [p[0], p[1]] as const)
    const afterPts = current.map((p, idx) => (idx === index ? ([toX, toY] as const) : ([p[0], p[1]] as const)))

    const cmd: EditorCommand & { _afterPts: ReadonlyArray<readonly [number, number]>; label: string } = {
      id: `move-wp-${entityId}-${index}-${Date.now()}-${++this.cmdSeq}`,
      label: `Move waypoint #${index + 1} to [${toX}, ${toY}]`,
      mergeKey,
      dirtyPaths: [entry.relPath],
      _afterPts: afterPts,
      execute: () => applyPoints(cmd._afterPts),
      undo: () => applyPoints(beforePts),
      merge: nextCmd => {
        const other = nextCmd as EditorCommand & { _afterPts?: ReadonlyArray<readonly [number, number]> }
        if (!mergeKey || other.mergeKey !== mergeKey || !other._afterPts) return false
        cmd._afterPts = other._afterPts
        cmd.label = other.label
        return true
      },
    }
    this.commands.execute(cmd)
    this.statusMessage = `Moved waypoint #${index + 1} to [${toX}, ${toY}]`
    this.emit()
  }

  toggleWaypointAt(tx: number, ty: number): void {
    if (!this.selection || this.selection.kind !== 'entity') {
      this.statusMessage = 'Select an NPC first to edit patrol waypoints'
      this.emit()
      return
    }
    const current = [...this.getSelectedNpcWaypoints()]
    const existingIdx = current.findIndex(([wx, wy]) => wx === tx && wy === ty)
    if (existingIdx !== -1) {
      current.splice(existingIdx, 1)
    } else {
      current.push([tx, ty])
    }
    this.updateSelectedProperty(
      'Npc.waypoints',
      current.map(pt => [pt[0], pt[1]]),
    )
    if (this.selection.id) {
      void this.sendAuthority({
        type: 'editor:update-navigation',
        mapId: this.getMapId(),
        waypoints: { entityId: this.selection.id, points: current },
      })
    }
    this.statusMessage =
      existingIdx !== -1
        ? `Removed waypoint [${tx}, ${ty}] (${current.length} total)`
        : `Added waypoint #${current.length} at [${tx}, ${ty}]`
    this.emit()
  }

  placeLightAt(tx: number, ty: number, rgb: readonly [number, number, number] = [255, 224, 160]): void {
    const sec = this.getSectorAt(tx, ty)
    const sx = Math.floor(tx / Sector.Width)
    const sy = Math.floor(ty / Sector.Height)
    const relPath = this.sectorRelPath(sx, sy)
    const id = `light-${makeUuid().slice(0, 8)}`
    const record: EditorLightRecord = {
      id,
      location: [tx, ty],
      offset: [0, 0],
      rgb,
      flags: 0,
      resourcePath: this.selectedBrush?.resourcePath ?? 'Original/light/largelight',
    }
    const secLight = {
      resource: {
        type: 'Light',
        artIdentityVersion: 1,
        resourcePath: record.resourcePath,
        frame: 0,
        stage: 'North',
        rotation: 0,
        palette: 0,
        variant: 0,
        flipped: false,
        originalFlags: 0,
      },
      location: [tx, ty],
      offset: [0, 0],
      flags: 0,
      rgb: [...rgb],
      color: `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 1)`,
      tintColor: ((rgb[0] & 0xff) << 16) | ((rgb[1] & 0xff) << 8) | (rgb[2] & 0xff),
    }

    this.commands.execute({
      id: `place-light-${id}`,
      label: `Place light at [${tx}, ${ty}]`,
      dirtyPaths: [relPath],
      execute: () => {
        this.placedLights.push(record)
        if (sec) {
          sec.lights = Array.isArray(sec.lights) ? [...sec.lights, secLight] : [secLight]
          this.modifiedSectors.set(relPath, sec)
          void this.sendAuthority({
            type: 'editor:patch-sector',
            mapId: this.getMapId(),
            sectorX: sx,
            sectorY: sy,
            lights: sec.lights,
          })
        }
        this.selection = {
          kind: 'light',
          id,
          label: `Light @ [${tx}, ${ty}]`,
          tileX: tx,
          tileY: ty,
          sectorX: sx,
          sectorY: sy,
          data: { ...record },
        }
      },
      undo: () => {
        this.placedLights = this.placedLights.filter(l => l.id !== id)
        if (sec && Array.isArray(sec.lights)) {
          sec.lights = sec.lights.filter(l => l !== secLight)
          this.modifiedSectors.set(relPath, sec)
        }
        if (this.selection?.id === id) this.selection = null
      },
    })
    this.statusMessage = `Placed light at [${tx}, ${ty}]`
    this.emit()
  }

  placeJumpPointAt(tx: number, ty: number, destMapId?: string, dest?: readonly [number, number]): void {
    const id = `jmp-${makeUuid().slice(0, 8)}`
    const record: EditorJumpPointRecord = {
      id,
      source: [tx, ty],
      destMapId: destMapId ?? this.getMapId(),
      dest: dest ?? [tx, ty],
      flags: 0,
    }
    const relPath = `rules/EditorJumpPoints.${this.getMapId()}.json`

    this.commands.execute({
      id: `place-jmp-${id}`,
      label: `Place jump point at [${tx}, ${ty}]`,
      dirtyPaths: [relPath],
      execute: () => {
        this.jumpPoints = [...this.jumpPoints, record]
        this.selection = {
          kind: 'jumppoint',
          id,
          label: `Jump Point → ${record.destMapId} [${record.dest[0]},${record.dest[1]}]`,
          tileX: tx,
          tileY: ty,
          sectorX: Math.floor(tx / Sector.Width),
          sectorY: Math.floor(ty / Sector.Height),
          data: { ...record },
        }
      },
      undo: () => {
        this.jumpPoints = this.jumpPoints.filter(j => j.id !== id)
        if (this.selection?.id === id) this.selection = null
      },
    })
    this.statusMessage = `Placed jump point at [${tx}, ${ty}]`
    this.emit()
  }

  placeTileScriptAt(tx: number, ty: number, scriptId = '00000'): void {
    const id = `ts-${makeUuid().slice(0, 8)}`
    const record: EditorTileScriptRecord = { id, tile: [tx, ty], scriptId, flags: 0 }
    const relPath = `rules/EditorTileScripts.${this.getMapId()}.json`

    this.commands.execute({
      id: `place-ts-${id}`,
      label: `Attach tile script ${scriptId}`,
      dirtyPaths: [relPath],
      execute: () => {
        this.tileScripts = [...this.tileScripts, record]
        this.selection = {
          kind: 'tilescript',
          id,
          label: `Tile Script ${scriptId} @ [${tx},${ty}]`,
          tileX: tx,
          tileY: ty,
          sectorX: Math.floor(tx / Sector.Width),
          sectorY: Math.floor(ty / Sector.Height),
          data: { ...record },
        }
      },
      undo: () => {
        this.tileScripts = this.tileScripts.filter(t => t.id !== id)
        if (this.selection?.id === id) this.selection = null
      },
    })
    this.statusMessage = `Attached tile script ${scriptId} at [${tx}, ${ty}]`
    this.emit()
  }

  updateSelectedProperty(pathKey: string, value: unknown): void {
    const sel = this.selection
    if (!sel) return
    const prevData = structuredClone(sel.data)
    const nextData = structuredClone(sel.data)

    const keys = pathKey.split('.')
    let cursor: Record<string, unknown> = nextData
    for (let i = 0; i < keys.length - 1; i++) {
      const k = keys[i]!
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') return
      if (!cursor[k] || typeof cursor[k] !== 'object' || Array.isArray(cursor[k])) cursor[k] = {}
      cursor = cursor[k] as Record<string, unknown>
    }
    const leaf = keys[keys.length - 1]!
    if (leaf === '__proto__' || leaf === 'constructor' || leaf === 'prototype') return
    cursor[leaf] = value

    const entityEntry =
      sel.kind === 'entity'
        ? ((sel.id ? this.placedEntities.get(sel.id) : undefined) ?? this.promoteSelectionToPlacedOverride())
        : undefined
    const dirtyPath =
      entityEntry?.relPath ??
      (sel.kind === 'jumppoint'
        ? `rules/EditorJumpPoints.${this.getMapId()}.json`
        : sel.kind === 'tilescript'
          ? `rules/EditorTileScripts.${this.getMapId()}.json`
          : this.sectorRelPath(sel.sectorX, sel.sectorY))

    this.commands.execute({
      id: `prop-${sel.id ?? 'sel'}-${Date.now()}`,
      label: `Edit ${pathKey}`,
      dirtyPaths: [dirtyPath],
      execute: () => {
        if (entityEntry && sel.id) {
          entityEntry.doc = structuredClone(nextData)
          const base = nextData.Base as
            | { location?: [number, number]; offset?: [number, number]; rotation?: number }
            | undefined
          if (Array.isArray(base?.location) && base.location.length >= 2) {
            entityEntry.tileX = Math.max(0, Math.floor(Number(base.location[0])))
            entityEntry.tileY = Math.max(0, Math.floor(Number(base.location[1])))
          }
          if (Array.isArray(base?.offset) && base.offset.length >= 2) {
            entityEntry.offsetX = Math.trunc(Number(base.offset[0]))
            entityEntry.offsetY = Math.trunc(Number(base.offset[1]))
          }
          if (typeof base?.rotation === 'number') {
            entityEntry.rotation = ((Math.trunc(base.rotation) % 8) + 8) % 8
          }
          this.syncPlacedEntityVisualAndAuthority(sel.id, entityEntry)
          void this.sendAuthority({ type: 'editor:update-entity-components', entityId: sel.id, patch: nextData })
        } else if (sel.kind === 'jumppoint' && sel.id) {
          this.jumpPoints = this.jumpPoints.map(j =>
            j.id === sel.id ? (nextData as unknown as EditorJumpPointRecord) : j,
          )
        } else if (sel.kind === 'tilescript' && sel.id) {
          this.tileScripts = this.tileScripts.map(t =>
            t.id === sel.id ? (nextData as unknown as EditorTileScriptRecord) : t,
          )
        } else if (sel.kind === 'light' && sel.id) {
          this.placedLights = this.placedLights.map(l =>
            l.id === sel.id ? (nextData as unknown as EditorLightRecord) : l,
          )
        }
        this.selection = {
          ...sel,
          tileX: entityEntry ? entityEntry.tileX : sel.tileX,
          tileY: entityEntry ? entityEntry.tileY : sel.tileY,
          rotation: entityEntry ? entityEntry.rotation : sel.rotation,
          data: structuredClone(nextData),
        }
      },
      undo: () => {
        if (entityEntry && sel.id) {
          entityEntry.doc = structuredClone(prevData)
          this.syncPlacedEntityVisualAndAuthority(sel.id, entityEntry)
          void this.sendAuthority({ type: 'editor:update-entity-components', entityId: sel.id, patch: prevData })
        }
        this.selection = { ...sel, data: structuredClone(prevData) }
      },
    })
    this.statusMessage = `Updated ${pathKey}`
    this.emit()
  }

  recordDatabaseOverride(
    domain: SparseOverrideDomain,
    recordKey: string,
    relPath: string,
    prevPatch: Record<string, unknown> | null,
    nextPatch: Record<string, unknown> | null,
    options?: { readonly autoRefreshRules?: boolean },
  ): void {
    const canonicalKey = recordKey.trim().replaceAll(':', '__')
    const key = `${domain}:${canonicalKey}`
    const isModdableRulesDomain =
      domain !== 'prototypes' &&
      domain !== 'descriptions' &&
      domain !== 'inven-source' &&
      domain !== 'areas' &&
      domain !== 'sound-schemes' &&
      domain !== 'ai-packets'
    let initialCall = true
    this.commands.execute({
      id: `db-${key}-${Date.now()}`,
      label: nextPatch ? `Override ${domain}/${recordKey}` : `Revert ${domain}/${recordKey} to vanilla`,
      dirtyPaths: [relPath],
      execute: () => {
        const shouldRefresh = isModdableRulesDomain && (!initialCall || options?.autoRefreshRules !== false)
        initialCall = false
        this.pendingDbOverrides.set(key, { domain, recordKey: canonicalKey, relPath, patch: nextPatch })
        void this.sendAuthority({ type: 'editor:apply-db-override', domain, recordKey: canonicalKey, patch: nextPatch })
        if (shouldRefresh) void this.refreshModdableRulesRegistry()
      },
      undo: () => {
        this.pendingDbOverrides.set(key, { domain, recordKey: canonicalKey, relPath, patch: prevPatch })
        void this.sendAuthority({ type: 'editor:apply-db-override', domain, recordKey: canonicalKey, patch: prevPatch })
        if (isModdableRulesDomain) void this.refreshModdableRulesRegistry()
      },
    })
    this.statusMessage = nextPatch ? `Queued sparse override: ${relPath}` : `Reverted override: ${relPath}`
    this.emit()
  }

  private rulesRefreshSeq = 0

  /**
   * Reloads externalized `rules/*.json` + multi-mod `db-overrides/<domain>/*.json`
   * + pending Studio overrides into both the Renderer and AuthorityServer registries.
   */
  async refreshModdableRulesRegistry(): Promise<ModdableRulesSnapshot> {
    const seq = ++this.rulesRefreshSeq
    const bridge = this.getDesktopBridge()
    const readRule = async (rel: string): Promise<unknown> => {
      try {
        return (await bridge?.readJson(rel)) ?? undefined
      } catch {
        return undefined
      }
    }
    const readDomainMap = async (domain: SparseOverrideDomain): Promise<Map<string, Record<string, unknown>>> => {
      const m = new Map<string, Record<string, unknown>>()
      try {
        if (bridge?.readMergedSparseDomain) {
          const obj = await bridge.readMergedSparseDomain(domain)
          if (obj && typeof obj === 'object') {
            for (const [k, v] of Object.entries(obj)) {
              const ck = k.replaceAll(':', '__')
              if (ck === '__proto__' || ck === 'constructor' || ck === 'prototype') continue
              if (v && typeof v === 'object' && !Array.isArray(v)) m.set(ck, v)
            }
          }
        }
      } catch {
        /* ignore */
      }
      for (const item of this.pendingDbOverrides.values()) {
        if (item.domain !== domain) continue
        if (item.patch === null) m.delete(item.recordKey)
        else m.set(item.recordKey, item.patch)
      }
      return m
    }

    const [
      questXp,
      quests,
      followerMorality,
      randomQuestTemplates,
      overlandLocations,
      overlandEncounters,
      characterCreation,
      levelProgression,
      skillTrainingAndSchemes,
      paganAltars,
      companions,
      spells,
      schematics,
      combatAndConsumables,
      submapTransitions,
      fastTravelRoutes,
      storyEntityGates,
      cutscenes,
    ] = await Promise.all([
      readRule('rules/quest_xp.json'),
      readRule('rules/quests.json'),
      readRule('rules/follower_morality.json'),
      readRule('rules/random_quest_templates.json'),
      readRule('rules/overland_locations.json'),
      readRule('rules/overland_encounters.json'),
      readRule('rules/character_creation.json'),
      readRule('rules/level_progression.json'),
      readRule('rules/skill_training_and_schemes.json'),
      readRule('rules/pagan_altars.json'),
      readRule('rules/companions.json'),
      readRule('rules/spells.json'),
      readRule('rules/schematics.json'),
      readRule('rules/combat_and_consumables.json'),
      readRule('rules/submap_transitions.json'),
      readRule('rules/fast_travel_routes.json'),
      readRule('rules/story_entity_gates.json'),
      readRule('rules/cutscenes.json'),
    ])
    const [
      spQuests,
      spTemplates,
      spLocations,
      spEncounters,
      spMorality,
      spBackgrounds,
      spStartingShop,
      spAutoSchemes,
      spTrainers,
      spAltars,
      spCompanions,
      spSpells,
      spSchematics,
      spWeaponProfiles,
      spCraftedDevices,
      spConsumables,
      spTransitions,
      spFastTravel,
      spStoryGates,
    ] = await Promise.all([
      readDomainMap('quests'),
      readDomainMap('quest-templates'),
      readDomainMap('overland-locations'),
      readDomainMap('encounters'),
      readDomainMap('follower-morality'),
      readDomainMap('backgrounds'),
      readDomainMap('starting-shop'),
      readDomainMap('auto-schemes'),
      readDomainMap('trainers'),
      readDomainMap('altars'),
      readDomainMap('companions'),
      readDomainMap('spells'),
      readDomainMap('schematics'),
      readDomainMap('weapon-profiles'),
      readDomainMap('crafted-devices'),
      readDomainMap('consumables'),
      readDomainMap('transitions'),
      readDomainMap('fast-travel'),
      readDomainMap('story-gates'),
    ])
    if (seq !== this.rulesRefreshSeq) {
      return getActiveModdableRules()
    }
    const sparse: ModdableRulesSparseOverlays = {
      quests: spQuests,
      questTemplates: spTemplates,
      overlandLocations: spLocations,
      encounters: spEncounters,
      followerMorality: spMorality,
    }
    const extSparse: ExtendedModdableSparseOverlays = {
      backgrounds: spBackgrounds,
      startingShop: spStartingShop,
      autoSchemes: spAutoSchemes,
      trainers: spTrainers,
      altars: spAltars,
      companions: spCompanions,
      spells: spSpells,
      schematics: spSchematics,
      weaponProfiles: spWeaponProfiles,
      craftedDevices: spCraftedDevices,
      consumables: spConsumables,
      transitions: spTransitions,
      fastTravel: spFastTravel,
      storyGates: spStoryGates,
    }
    const bundleOverrides = {
      ...(questXp ? { questXp } : {}),
      ...(quests ? { quests } : {}),
      ...(followerMorality ? { followerMorality } : {}),
      ...(randomQuestTemplates ? { randomQuestTemplates } : {}),
      ...(overlandLocations ? { overlandLocations } : {}),
      ...(overlandEncounters ? { overlandEncounters } : {}),
      ...(characterCreation ? { characterCreation } : {}),
      ...(levelProgression ? { levelProgression } : {}),
      ...(skillTrainingAndSchemes ? { skillTrainingAndSchemes } : {}),
      ...(paganAltars ? { paganAltars } : {}),
      ...(companions ? { companions } : {}),
      ...(spells ? { spells } : {}),
      ...(schematics ? { schematics } : {}),
      ...(combatAndConsumables ? { combatAndConsumables } : {}),
      ...(submapTransitions ? { submapTransitions } : {}),
      ...(fastTravelRoutes ? { fastTravelRoutes } : {}),
      ...(storyEntityGates ? { storyEntityGates } : {}),
      ...(cutscenes ? { cutscenes } : {}),
    }
    const snap = setActiveModdableRules(bundleOverrides, sparse, false)
    setActiveExtendedRules(bundleOverrides, extSparse, false)
    await this.sendAuthority({
      type: 'editor:reload-moddable-rules',
      sparseOverrides: {
        quests: Object.fromEntries(spQuests.entries()),
        'quest-templates': Object.fromEntries(spTemplates.entries()),
        'overland-locations': Object.fromEntries(spLocations.entries()),
        encounters: Object.fromEntries(spEncounters.entries()),
        'follower-morality': Object.fromEntries(spMorality.entries()),
        backgrounds: Object.fromEntries(spBackgrounds.entries()),
        'starting-shop': Object.fromEntries(spStartingShop.entries()),
        'auto-schemes': Object.fromEntries(spAutoSchemes.entries()),
        trainers: Object.fromEntries(spTrainers.entries()),
        altars: Object.fromEntries(spAltars.entries()),
        companions: Object.fromEntries(spCompanions.entries()),
        spells: Object.fromEntries(spSpells.entries()),
        schematics: Object.fromEntries(spSchematics.entries()),
        'weapon-profiles': Object.fromEntries(spWeaponProfiles.entries()),
        'crafted-devices': Object.fromEntries(spCraftedDevices.entries()),
        consumables: Object.fromEntries(spConsumables.entries()),
        transitions: Object.fromEntries(spTransitions.entries()),
        'fast-travel': Object.fromEntries(spFastTravel.entries()),
        'story-gates': Object.fromEntries(spStoryGates.entries()),
      },
    })
    if (seq !== this.rulesRefreshSeq) {
      return getActiveModdableRules()
    }
    this.emit()
    return snap
  }

  deleteSelection(): void {
    this.draggingWaypointIndex = null
    const sel = this.selection
    if (!sel || !sel.id) return
    const id = sel.id

    if (sel.kind === 'entity') {
      const existingPlaced = this.placedEntities.get(id)
      const subType = existingPlaced?.subType ?? sel.entityType ?? 'Scenery'
      const relPath =
        existingPlaced?.relPath ?? `${this.getMapId()}/Sector/${sel.sectorX}/${sel.sectorY}/${subType}/${id}.json`
      const isStock = !existingPlaced || existingPlaced.isStockOverride

      this.commands.execute({
        id: `del-entity-${id}`,
        label: `Delete ${sel.label}`,
        dirtyPaths: [relPath],
        execute: () => {
          this.placedEntities.delete(id)
          this.deletedEntities.set(id, { relPath, recordTombstone: isStock })
          this.multiSelectedIds.delete(id)
          this.getClient()?.scene?.removeEditorEntityMarker?.(id)
          void this.sendAuthority({ type: 'editor:delete-entities', entityIds: [id] })
          this.selection = null
        },
        undo: () => {
          if (existingPlaced) {
            this.placedEntities.set(id, existingPlaced)
            this.syncPlacedEntityVisualAndAuthority(id, existingPlaced)
          }
          this.deletedEntities.delete(id)
          this.selection = sel
        },
      })
      this.statusMessage = `Deleted ${sel.label}`
      this.emit()
      return
    }

    if (sel.kind === 'jumppoint') {
      const prev = this.jumpPoints.find(j => j.id === id)
      if (!prev) return
      const relPath = `rules/EditorJumpPoints.${this.getMapId()}.json`
      this.commands.execute({
        id: `del-jmp-${id}`,
        label: 'Delete jump point',
        dirtyPaths: [relPath],
        execute: () => {
          this.jumpPoints = this.jumpPoints.filter(j => j.id !== id)
          this.selection = null
        },
        undo: () => {
          this.jumpPoints = [...this.jumpPoints, prev]
          this.selection = sel
        },
      })
      this.emit()
      return
    }

    if (sel.kind === 'tilescript') {
      const prev = this.tileScripts.find(t => t.id === id)
      if (!prev) return
      const relPath = `rules/EditorTileScripts.${this.getMapId()}.json`
      this.commands.execute({
        id: `del-ts-${id}`,
        label: 'Delete tile script',
        dirtyPaths: [relPath],
        execute: () => {
          this.tileScripts = this.tileScripts.filter(t => t.id !== id)
          this.selection = null
        },
        undo: () => {
          this.tileScripts = [...this.tileScripts, prev]
          this.selection = sel
        },
      })
      this.emit()
    }
  }

  async saveDirty(): Promise<{ savedFiles: number; skippedFiles: number }> {
    const bridge = this.bindings.getDesktopEditor()
    if (!bridge) {
      this.statusMessage = 'Save requires the OpenArcanum Electron desktop host'
      this.emit()
      return { savedFiles: 0, skippedFiles: 0 }
    }

    if (bridge.modWorkspaces) {
      const mod = await bridge.modWorkspaces.ensureWritable()
      this.activeModId = mod.id
      this.activeModName = mod.name
    }

    let savedFiles = 0
    let skippedFiles = 0

    for (const [relPath, sec] of this.modifiedSectors) {
      const res = await bridge.writeJson(relPath, serializeSectorForDisk(sec))
      if (res.written) savedFiles++
      else skippedFiles++
    }

    for (const [, entry] of this.placedEntities) {
      const res = await bridge.writeJson(entry.relPath, entry.doc)
      if (res.written) savedFiles++
      else skippedFiles++
    }

    for (const [, delInfo] of this.deletedEntities) {
      const res = await bridge.deleteFile(delInfo.relPath, delInfo.recordTombstone)
      if (res.deleted || delInfo.recordTombstone) savedFiles++
    }

    for (const [, dbOv] of this.pendingDbOverrides) {
      if (dbOv.patch === null) {
        const res = await bridge.deleteFile(dbOv.relPath, false)
        if (res.deleted) savedFiles++
      } else {
        const res = await bridge.writeJson(dbOv.relPath, dbOv.patch)
        if (res.written) savedFiles++
        else skippedFiles++
      }
    }

    if (this.jumpPoints.length > 0) {
      const res = await bridge.writeJson(`rules/EditorJumpPoints.${this.getMapId()}.json`, {
        mapId: this.getMapId(),
        jumpPoints: this.jumpPoints,
      })
      if (res.written) savedFiles++
      else skippedFiles++
    }

    if (this.tileScripts.length > 0) {
      const res = await bridge.writeJson(`rules/EditorTileScripts.${this.getMapId()}.json`, {
        mapId: this.getMapId(),
        tileScripts: this.tileScripts,
      })
      if (res.written) savedFiles++
      else skippedFiles++
    }

    if (this.mapSettingsDirty) {
      const savedVersion = this.mapSettingsEditVersion
      const settingsSnapshot = structuredClone(this.mapSettings)
      const mapRelPath = `${this.getMapId()}/Map.json`
      const existingMapDoc = (await bridge.readJson<Record<string, unknown>>(mapRelPath)) ?? {
        name: this.getMapId(),
        width: 2,
        height: 2,
      }
      const res = await bridge.writeJson(mapRelPath, {
        ...existingMapDoc,
        startLocation: [settingsSnapshot.startLocation[0], settingsSnapshot.startLocation[1]],
        ambient: [...settingsSnapshot.outdoorAmbientRgb],
        indoorAmbient: [...settingsSnapshot.indoorAmbientRgb],
        worldedStudio: {
          ...settingsSnapshot,
          startLocation: [settingsSnapshot.startLocation[0], settingsSnapshot.startLocation[1]],
          outdoorAmbientRgb: [...settingsSnapshot.outdoorAmbientRgb],
          indoorAmbientRgb: [...settingsSnapshot.indoorAmbientRgb],
        },
      })
      if (res.written) savedFiles++
      else skippedFiles++
      if (this.mapSettingsEditVersion === savedVersion) {
        this.mapSettingsDirty = false
      }
    }

    this.modifiedSectors.clear()
    this.deletedEntities.clear()
    this.pendingDbOverrides.clear()
    this.commands.clearDirty()
    this.statusMessage = `Saved ${savedFiles} file(s) to ${this.activeModName ?? 'mod workspace'} (${skippedFiles} unchanged)`
    this.emit()
    return { savedFiles, skippedFiles }
  }

  async exportOamod(fileName: string): Promise<{ outPath: string; entryCount: number } | null> {
    const bridge = this.bindings.getDesktopEditor()
    if (!bridge) return null
    await this.saveDirty()
    const res = await bridge.exportOamod(fileName, { compression: 'zstd' })
    this.statusMessage = `Exported ${res.entryCount} entries → ${res.outPath}`
    this.emit()
    return { outPath: res.outPath, entryCount: res.entryCount }
  }

  async createNewMap(mapId: string, width: number, height: number): Promise<boolean> {
    const bridge = this.bindings.getDesktopEditor()
    if (!bridge) return false
    const res = await bridge.createMap({ mapId, width, height })
    await this.refreshWorkspaceMeta()
    await this.refreshModdableRulesRegistry().catch(() => {})
    this.statusMessage = `Created map "${res.mapId}" (${res.width}×${res.height} sectors)`
    this.emit()
    return true
  }

  async startPlayInEditor(): Promise<void> {
    if (!this.active) return
    this.stopLiveTelemetryLoop()
    if (this.commands.dirtyCount > 0) {
      await this.saveDirty()
    }
    await this.sendAuthority({ type: 'studio:snapshot-baseline' })

    const vp = this.getClient()?.scene?.renderer?.viewport
    if (vp) {
      this.pieSavedCamera = { x: vp.center?.x ?? 0, y: vp.center?.y ?? 0, zoom: this.zoom }
      vp.scale?.set?.(1, 1)
    }
    this.active = false
    this.pieActive = true
    this.simMode = 'playtest'
    this.detachFromScene()
    this.bindings.setSpriteHudHidden(false)

    const authReply = await this.sendAuthority({ type: 'studio:set-sim-mode', mode: 'playtest' })
    if (!authReply) {
      const client = this.getClient()
      if (client?.setPaused) {
        await client.setPaused(false).catch(() => {})
      }
    }
    this.statusMessage = 'Playtest active (Shift+F5 to reset baseline & return to Studio)'
    this.emit()
  }

  async stopPlayInEditor(resetToBaseline = true): Promise<void> {
    if (!this.pieActive && !resetToBaseline) return
    this.stopLiveTelemetryLoop()
    let resetMs: number | undefined
    if (resetToBaseline) {
      const reply = await this.sendAuthority({ type: 'studio:reset-baseline' })
      resetMs = reply?.resetDurationMs
    }
    const wasPie = this.pieActive
    this.pieActive = false
    this.simMode = 'paused'
    if (!this.active) {
      await this.enterEditorMode()
    } else {
      await this.sendAuthority({ type: 'studio:set-sim-mode', mode: 'paused' })
      await this.pollLiveTelemetryOnce(false)
    }
    const vp = this.getClient()?.scene?.renderer?.viewport
    if (wasPie && vp && this.pieSavedCamera) {
      this.setZoom(this.pieSavedCamera.zoom)
      if (typeof vp.moveCenter === 'function') {
        vp.moveCenter(this.pieSavedCamera.x, this.pieSavedCamera.y)
      }
    }
    this.statusMessage =
      resetMs !== undefined ? `Restored authored baseline in ${resetMs} ms` : 'Returned to WorldEd Studio from Playtest'
    this.emit()
  }

  runDiagnostic(
    tool: 'bad-art' | 'duplicates' | 'blocked-containers' | 'useable-scenery' | 'check-waypoints',
  ): readonly EditorDiagnosticIssue[] {
    const issues: EditorDiagnosticIssue[] = []
    const sectors = this.getLoadedSectors()

    if (tool === 'bad-art') {
      for (const sec of sectors) {
        for (let ly = 0; ly < (sec.tiles?.length ?? 0); ly++) {
          const row = sec.tiles[ly]
          if (!row) continue
          for (let lx = 0; lx < row.length; lx++) {
            const tile = row[lx]
            if (tile && !tile.resourcePath) {
              issues.push({
                severity: 'warn',
                tool,
                message: `Tile missing resourcePath at [${sec.x * 64 + lx}, ${sec.y * 64 + ly}]`,
                tileX: sec.x * 64 + lx,
                tileY: sec.y * 64 + ly,
              })
              if (issues.length >= 50) break
            }
          }
          if (issues.length >= 50) break
        }
      }
      if (issues.length === 0) {
        issues.push({
          severity: 'info',
          tool,
          message: `Checked ${sectors.length} loaded sector(s): no bad tile art found.`,
        })
      }
    } else if (tool === 'duplicates') {
      const seen = new Map<string, number>()
      for (const sec of sectors) {
        for (const [id, ent] of sec.entities ?? []) {
          const base = (ent as unknown as { base?: { location?: { x: number; y: number }; prototype?: number } })?.base
          const loc = base?.location
          if (!loc) continue
          const key = `${loc.x},${loc.y},${base?.prototype ?? 'x'}`
          const count = (seen.get(key) ?? 0) + 1
          seen.set(key, count)
          if (count === 2) {
            issues.push({
              severity: 'warn',
              tool,
              message: `Duplicate prototype stacked at [${loc.x}, ${loc.y}] (${id})`,
              tileX: loc.x,
              tileY: loc.y,
              entityId: id,
            })
          }
        }
      }
      if (issues.length === 0) {
        issues.push({ severity: 'info', tool, message: 'No duplicate stacked entities found in loaded sectors.' })
      }
    } else if (tool === 'blocked-containers') {
      for (const sec of sectors) {
        for (const [id, ent] of sec.entities ?? []) {
          const base = (ent as { base?: { type?: string; location?: { x: number; y: number } } })?.base
          if (base?.type !== 'Container' || !base.location) continue
          const t = sec.getTile(base.location.x % 64, base.location.y % 64)
          if (t?.blocked) {
            issues.push({
              severity: 'warn',
              tool,
              message: `Container ${id} sits on blocked tile [${base.location.x}, ${base.location.y}]`,
              tileX: base.location.x,
              tileY: base.location.y,
              entityId: id,
            })
          }
        }
      }
      if (issues.length === 0) {
        issues.push({ severity: 'info', tool, message: 'No blocked containers found in loaded sectors.' })
      }
    } else if (tool === 'useable-scenery') {
      for (const sec of sectors) {
        for (const [id, ent] of sec.entities ?? []) {
          const base = (ent as { base?: { type?: string; location?: { x: number; y: number }; scripts?: unknown[] } })
            ?.base
          if (base?.type === 'Scenery' && Array.isArray(base.scripts) && base.scripts.length > 0 && base.location) {
            issues.push({
              severity: 'info',
              tool,
              message: `Useable scenery ${id} at [${base.location.x}, ${base.location.y}]`,
              tileX: base.location.x,
              tileY: base.location.y,
              entityId: id,
            })
          }
        }
      }
      if (issues.length === 0) {
        issues.push({ severity: 'info', tool, message: 'No scripted scenery found in loaded sectors.' })
      }
    } else if (tool === 'check-waypoints') {
      let broken = 0
      for (const [id, ent] of this.placedEntities) {
        const wps = (ent.doc.Npc as { waypoints?: [number, number][] } | undefined)?.waypoints ?? []
        for (const [wx, wy] of wps) {
          const sec = this.getSectorAt(wx, wy)
          if (sec?.getTile(wx % 64, wy % 64)?.blocked) {
            broken++
            issues.push({
              severity: 'warn',
              tool,
              message: `NPC ${id.slice(0, 8)} has waypoint on blocked tile [${wx}, ${wy}]`,
              tileX: wx,
              tileY: wy,
              entityId: id,
            })
          }
        }
      }
      if (broken === 0) {
        issues.push({
          severity: 'info',
          tool,
          message: `Waypoint audit complete across ${sectors.length} loaded sector(s): 0 blocked waypoints.`,
        })
      }
    }

    this.diagnostics = issues
    this.statusMessage = `Tools → ${tool}: ${issues.length} result(s)`
    this.emit()
    return issues
  }

  tileToWorld(tx: number, ty: number): { x: number; y: number } {
    return {
      x: (tx - ty) * Sector.TileWidthHalf,
      y: (tx + ty) * Sector.TileHeightHalf,
    }
  }

  screenToTile(clientX: number, clientY: number): [number, number] {
    const client = this.getClient()
    const canvas = client?.scene?.canvas
    const vp = client?.scene?.renderer?.viewport
    if (!canvas || !vp) return this.cursorTile

    const rect = canvas.getBoundingClientRect()
    const sx = clientX - rect.left
    const sy = clientY - rect.top
    const world = typeof vp.toWorld === 'function' ? vp.toWorld(sx, sy) : { x: sx, y: sy }
    const wx = Number(world.x) || 0
    const wy = Number(world.y) || 0
    const a = wx / Sector.TileWidthHalf
    const b = wy / Sector.TileHeightHalf
    const tx = Math.max(0, Math.round((a + b) / 2))
    const ty = Math.max(0, Math.round((b - a) / 2))
    return [tx, ty]
  }

  private safeCloneDoc<T>(value: T): T {
    try {
      return structuredClone(value)
    } catch {
      return JSON.parse(JSON.stringify(value)) as T
    }
  }

  async executeAutomationTool(tool: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
    return executeEditorAutomationTool(this, tool, args)
  }

  selectEntityById(entityId: string): boolean {
    const trimmed = entityId.trim()
    if (!trimmed) return false

    const placed = this.placedEntities.get(trimmed)
    if (placed) {
      this.draggingWaypointIndex = null
      this.multiSelectedIds.clear()
      this.multiSelectedIds.add(trimmed)
      const sx = Math.floor(placed.tileX / Sector.Width)
      const sy = Math.floor(placed.tileY / Sector.Height)
      const lbl = placed.displayName
        ? `${placed.displayName} (#${placed.prototypeId})`
        : `${placed.subType} #${placed.prototypeId} (${trimmed.slice(0, 8)})`
      this.selection = {
        kind: 'entity',
        id: trimmed,
        selectedIds: [trimmed],
        label: lbl,
        entityType: placed.subType,
        tileX: placed.tileX,
        tileY: placed.tileY,
        sectorX: sx,
        sectorY: sy,
        rotation: placed.rotation,
        thumbnailUrl: placed.thumbnailUrl,
        thumbnailViewBox: placed.thumbnailViewBox,
        data: this.safeCloneDoc(placed.doc),
      }
      this.selectedAiExplanation = this.computeLocalAiExplanation()
      this.emit()
      return true
    }

    const rawEntities = this.getActiveMap()?.entityManager?.entities
    if (rawEntities && !this.deletedEntities.has(trimmed)) {
      let foundEnt: unknown
      if (rawEntities instanceof Map) {
        foundEnt = rawEntities.get(trimmed)
      } else {
        for (const [id, ent] of rawEntities as Iterable<[string, unknown]>) {
          if (id === trimmed) {
            foundEnt = ent
            break
          }
        }
      }
      if (foundEnt) {
        const typedEnt = foundEnt as {
          instanceData?: Record<string, unknown>
          base?: { location?: { x: number; y: number }; type?: string; prototype?: number; rotation?: number }
          visual?: { classes?: { current?: { resourcePath?: string; race?: string; gender?: string } } }
          critter?: { stats?: { race?: string; gender?: string } }
        }
        const locX = typedEnt.base?.location?.x ?? 0
        const locY = typedEnt.base?.location?.y ?? 0
        const eType = typedEnt.base?.type ?? 'Entity'
        const proto = typedEnt.base?.prototype
        const rot = typedEnt.base?.rotation ?? 0
        const curVis = typedEnt.visual?.classes?.current
        const resPath = typeof curVis?.resourcePath === 'string' ? curVis.resourcePath : undefined
        const race = curVis?.race ?? typedEnt.critter?.stats?.race
        const gender = curVis?.gender ?? typedEnt.critter?.stats?.gender
        this.draggingWaypointIndex = null
        this.multiSelectedIds.clear()
        this.multiSelectedIds.add(trimmed)
        const stockThumb =
          buildSafeSpriteThumbnailUrl(resPath) ??
          (eType === 'Npc' || eType === 'Pc' ? resolveCritterFallbackThumbnail(race, gender) : undefined)
        const stockTitle = resPath
          ? `${humanizeFallbackResourceName(resPath, eType, proto)} (#${proto ?? trimmed.slice(0, 6)})`
          : `${eType} #${proto ?? trimmed.slice(0, 8)}`
        this.selection = {
          kind: 'entity',
          id: trimmed,
          selectedIds: [trimmed],
          label: stockTitle,
          entityType: eType,
          tileX: locX,
          tileY: locY,
          sectorX: Math.floor(locX / Sector.Width),
          sectorY: Math.floor(locY / Sector.Height),
          rotation: rot,
          thumbnailUrl: stockThumb,
          data: typedEnt.instanceData
            ? this.safeCloneDoc(typedEnt.instanceData)
            : {
                Base: {
                  id: trimmed,
                  type: eType,
                  prototype: proto,
                  location: [locX, locY],
                  offset: [0, 0],
                  rotation: rot,
                  flags: [],
                },
              },
        }
        const reqSeq = ++this.inspectEntityReqSeq
        const reqMapId = this.getMapId()
        void this.sendAuthority({ type: 'editor:inspect-entity', entityId: trimmed }).then(reply => {
          if (
            this.disposed ||
            reqSeq !== this.inspectEntityReqSeq ||
            this.getMapId() !== reqMapId ||
            !reply?.ok ||
            !reply.entity ||
            this.selection?.id !== trimmed
          ) {
            return
          }
          this.selection = {
            ...this.selection,
            rotation: reply.entity.rotation,
            data: this.safeCloneDoc(reply.entity.doc),
          }
          this.selectedAiExplanation = this.computeLocalAiExplanation()
          this.emit()
        })
        this.selectedAiExplanation = this.computeLocalAiExplanation()
        this.emit()
        return true
      }
    }
    return false
  }

  selectAtTile(rawTx: number, rawTy: number, additive = false): void {
    const tx = Math.max(0, Math.floor(Number.isFinite(rawTx) ? rawTx : 0))
    const ty = Math.max(0, Math.floor(Number.isFinite(rawTy) ? rawTy : 0))
    this.draggingWaypointIndex = null
    this.selectedAiExplanation = null
    const sx = Math.floor(tx / Sector.Width)
    const sy = Math.floor(ty / Sector.Height)
    if (!additive) this.multiSelectedIds.clear()

    for (const [uuid, entry] of this.placedEntities) {
      if (entry.tileX === tx && entry.tileY === ty) {
        this.multiSelectedIds.add(uuid)
        const lbl = entry.displayName
          ? `${entry.displayName} (#${entry.prototypeId})`
          : `${entry.subType} #${entry.prototypeId} (${uuid.slice(0, 8)})`
        this.selection = {
          kind: 'entity',
          id: uuid,
          selectedIds: [...this.multiSelectedIds],
          label: lbl,
          entityType: entry.subType,
          tileX: tx,
          tileY: ty,
          sectorX: sx,
          sectorY: sy,
          rotation: entry.rotation,
          thumbnailUrl: entry.thumbnailUrl,
          thumbnailViewBox: entry.thumbnailViewBox,
          data: this.safeCloneDoc(entry.doc),
        }
        this.emit()
        return
      }
    }

    const jp = this.jumpPoints.find(j => j.source[0] === tx && j.source[1] === ty)
    if (jp) {
      this.selection = {
        kind: 'jumppoint',
        id: jp.id,
        label: `Jump Point → ${jp.destMapId}`,
        tileX: tx,
        tileY: ty,
        sectorX: sx,
        sectorY: sy,
        data: { ...jp },
      }
      this.emit()
      return
    }

    const ts = this.tileScripts.find(t => t.tile[0] === tx && t.tile[1] === ty)
    if (ts) {
      this.selection = {
        kind: 'tilescript',
        id: ts.id,
        label: `Tile Script ${ts.scriptId}`,
        tileX: tx,
        tileY: ty,
        sectorX: sx,
        sectorY: sy,
        data: { ...ts },
      }
      this.emit()
      return
    }

    const sec = this.getSectorAt(tx, ty)
    const mapEntities = this.getActiveMap()?.entityManager?.entities as Iterable<[string, unknown]> | undefined
    const candidateSources: Array<Iterable<[string, unknown]>> = []
    if (sec?.entities) candidateSources.push(sec.entities as unknown as Iterable<[string, unknown]>)
    if (mapEntities) candidateSources.push(mapEntities)

    let bestMatch: {
      id: string
      dist: number
      locX: number
      locY: number
      type: string
      prototype?: number
      rotation: number
      resourcePath?: string
      race?: string
      gender?: string
      instDoc?: Record<string, unknown>
    } | null = null

    for (const source of candidateSources) {
      for (const [id, ent] of source) {
        if (this.deletedEntities.has(id)) continue
        const typedEnt = ent as {
          instanceData?: Record<string, unknown>
          base?: { location?: { x: number; y: number }; type?: string; prototype?: number; rotation?: number }
          visual?: { classes?: { current?: { resourcePath?: string; race?: string; gender?: string } } }
          critter?: { stats?: { race?: string; gender?: string } }
        }
        const base = typedEnt?.base
        if (!base?.location) continue
        const dist = Math.hypot(base.location.x - tx, base.location.y - ty)
        if (dist <= 2.25 && (!bestMatch || dist < bestMatch.dist)) {
          const curVis = typedEnt.visual?.classes?.current
          bestMatch = {
            id,
            dist,
            locX: base.location.x,
            locY: base.location.y,
            type: base.type ?? 'Entity',
            prototype: base.prototype,
            rotation: base.rotation ?? 0,
            resourcePath: typeof curVis?.resourcePath === 'string' ? curVis.resourcePath : undefined,
            race: curVis?.race ?? typedEnt.critter?.stats?.race,
            gender: curVis?.gender ?? typedEnt.critter?.stats?.gender,
            instDoc: typedEnt.instanceData,
          }
        }
      }
    }

    if (bestMatch) {
      const matchId = bestMatch.id
      this.multiSelectedIds.add(matchId)
      const stockThumb =
        buildSafeSpriteThumbnailUrl(bestMatch.resourcePath) ??
        (bestMatch.type === 'Npc' || bestMatch.type === 'Pc'
          ? resolveCritterFallbackThumbnail(bestMatch.race, bestMatch.gender)
          : undefined)
      const stockTitle = bestMatch.resourcePath
        ? `${humanizeFallbackResourceName(bestMatch.resourcePath, bestMatch.type, bestMatch.prototype)} (#${bestMatch.prototype ?? matchId.slice(0, 6)})`
        : `${bestMatch.type} #${bestMatch.prototype ?? matchId.slice(0, 8)}`
      this.selection = {
        kind: 'entity',
        id: matchId,
        selectedIds: [...this.multiSelectedIds],
        label: stockTitle,
        entityType: bestMatch.type,
        tileX: bestMatch.locX,
        tileY: bestMatch.locY,
        sectorX: Math.floor(bestMatch.locX / Sector.Width),
        sectorY: Math.floor(bestMatch.locY / Sector.Height),
        rotation: bestMatch.rotation,
        thumbnailUrl: stockThumb,
        data: bestMatch.instDoc
          ? this.safeCloneDoc(bestMatch.instDoc)
          : {
              Base: {
                id: matchId,
                type: bestMatch.type,
                prototype: bestMatch.prototype,
                location: [bestMatch.locX, bestMatch.locY],
                offset: [0, 0],
                rotation: bestMatch.rotation,
                flags: [],
              },
            },
      }
      const reqSeq = ++this.inspectEntityReqSeq
      const reqMapId = this.getMapId()
      void this.sendAuthority({ type: 'editor:inspect-entity', entityId: matchId }).then(reply => {
        if (
          this.disposed ||
          reqSeq !== this.inspectEntityReqSeq ||
          this.getMapId() !== reqMapId ||
          !reply?.ok ||
          !reply.entity ||
          this.selection?.id !== matchId
        ) {
          return
        }
        this.selection = {
          ...this.selection,
          rotation: reply.entity.rotation,
          data: this.safeCloneDoc(reply.entity.doc),
        }
        this.selectedAiExplanation = this.computeLocalAiExplanation()
        this.emit()
      })
      this.selectedAiExplanation = this.computeLocalAiExplanation()
      this.emit()
      return
    }

    const tile = sec?.getTile(
      ((tx % Sector.Width) + Sector.Width) % Sector.Width,
      ((ty % Sector.Height) + Sector.Height) % Sector.Height,
    )
    const rawTileName = String(tile?.name ?? 'empty')
    const isFacadeTile = Boolean(tile?.resourcePath && String(tile.resourcePath).toLowerCase().includes('/facade/'))
    const humanizedTile = rawTileName !== 'empty' ? humanizeArcanumTileName(rawTileName, isFacadeTile) : null
    this.selection = {
      kind: 'tile',
      label: humanizedTile ? `${humanizedTile.title} (${rawTileName})` : `Tile [${tx}, ${ty}] (${rawTileName})`,
      tileX: tx,
      tileY: ty,
      sectorX: sx,
      sectorY: sy,
      thumbnailUrl: buildSafeSpriteThumbnailUrl(tile?.resourcePath),
      data: tile ? sanitizeTileForJson(tile) : { blocked: false, outdoor: true },
    }
    this.emit()
  }

  private completeBoxSelect(box: EditorMarqueeBox): void {
    const [x0, y0] = this.screenToTile(box.startScreen[0], box.startScreen[1])
    const [x1, y1] = this.screenToTile(box.endScreen[0], box.endScreen[1])
    const minX = Math.min(x0, x1)
    const maxX = Math.max(x0, x1)
    const minY = Math.min(y0, y1)
    const maxY = Math.max(y0, y1)
    this.multiSelectedIds.clear()
    let primary: EditorSelection | null = null

    for (const [uuid, ent] of this.placedEntities) {
      if (ent.tileX >= minX && ent.tileX <= maxX && ent.tileY >= minY && ent.tileY <= maxY) {
        this.multiSelectedIds.add(uuid)
        if (!primary) {
          primary = {
            kind: 'entity',
            id: uuid,
            label: `${ent.subType} #${ent.prototypeId}`,
            entityType: ent.subType,
            tileX: ent.tileX,
            tileY: ent.tileY,
            sectorX: Math.floor(ent.tileX / Sector.Width),
            sectorY: Math.floor(ent.tileY / Sector.Height),
            rotation: ent.rotation,
            data: structuredClone(ent.doc),
          }
        }
      }
    }
    if (primary) {
      this.selection = {
        ...primary,
        selectedIds: [...this.multiSelectedIds],
        label: this.multiSelectedIds.size > 1 ? `${this.multiSelectedIds.size} objects selected` : primary.label,
      }
      this.statusMessage = `Selected ${this.multiSelectedIds.size} object(s)`
    }
  }

  private applyToolAt(tx: number, ty: number, mergeKey?: string, shiftKey = false): void {
    switch (this.activeTool) {
      case 'select':
        this.selectAtTile(tx, ty, shiftKey)
        break
      case 'tile-paint':
        this.paintTileAt(tx, ty, mergeKey)
        break
      case 'roof-paint':
        this.paintRoofAt(tx, ty, shiftKey, mergeKey)
        break
      case 'blocker-paint':
        this.toggleBlockerAt(tx, ty, !shiftKey, mergeKey)
        break
      case 'entity-place':
      case 'wall-place':
        this.placeEntityAt(tx, ty)
        break
      case 'light-place':
        this.placeLightAt(tx, ty)
        break
      case 'jumppoint-place':
        this.placeJumpPointAt(tx, ty)
        break
      case 'tilescript-place':
        this.placeTileScriptAt(tx, ty, this.selectedBrush?.id ?? '00000')
        break
      case 'waypoint-edit':
        this.toggleWaypointAt(tx, ty)
        break
      case 'path-los-probe':
        if (!this.probeStartTile || shiftKey) {
          this.probeStartTile = [tx, ty]
          this.probeReport = null
          this.statusMessage = `🧭 Probe start set at [${tx}, ${ty}] — click destination tile (Shift+click resets start)`
          this.emit()
        } else {
          void this.probePathAndLos(this.probeStartTile, [tx, ty])
        }
        break
      case 'delete':
        this.selectAtTile(tx, ty)
        this.deleteSelection()
        break
      case 'eyedropper': {
        const sec = this.getSectorAt(tx, ty)
        const tile = sec?.getTile(tx % Sector.Width, ty % Sector.Height)
        if (tile && typeof tile.resourcePath === 'string') {
          const rawCode = String(tile.name ?? tile.resourcePath.split('/').pop() ?? tile.resourcePath)
          const isFacade = tile.resourcePath.toLowerCase().includes('/facade/')
          const humanized = humanizeArcanumTileName(rawCode, isFacade)
          this.setSelectedBrush({
            id: tile.resourcePath,
            name: humanized.title,
            code: rawCode,
            subtitle: humanized.subtitle,
            biome: humanized.biome,
            kind: 'tile',
            resourcePath: tile.resourcePath,
            thumbnailUrl: buildSafeSpriteThumbnailUrl(tile.resourcePath),
          })
        }
        break
      }
      default:
        this.selectAtTile(tx, ty, shiftKey)
        break
    }
  }

  private applyViewOptionsToScene(): void {
    const scene = this.getClient()?.scene
    if (!scene) return
    if (scene.roofLayer?.container) scene.roofLayer.container.visible = this.viewOptions.roofs
    if (scene.lightLayer?.container) scene.lightLayer.container.visible = this.viewOptions.ambientLighting
    if (scene.tilesContainer) scene.tilesContainer.visible = this.viewOptions.tiles
    if (scene.entitiesContainer) {
      scene.entitiesContainer.visible =
        this.viewOptions.scenery || this.viewOptions.critters || this.viewOptions.items || this.viewOptions.walls
    }
    this.redrawOverlay()
  }

  redrawOverlay(): void {
    if (!this.active) return
    const client = this.getClient()
    const screen = client?.scene?.pixi?.screen
    const sectors = this.getLoadedSectors()
    const projector: OverlayTileProjector = {
      tileToWorld: (tx, ty) => this.tileToWorld(tx, ty),
    }
    const showGhost =
      this.ghostBrushTexture !== null &&
      (this.activeTool === 'tile-paint' ||
        this.activeTool === 'roof-paint' ||
        this.activeTool === 'wall-place' ||
        this.activeTool === 'entity-place')
    const ghostPreview: OverlayGhostPreview | null = showGhost
      ? {
          texture: this.ghostBrushTexture!,
          tileX: this.cursorTile[0],
          tileY: this.cursorTile[1],
          isGroundTile: this.activeTool === 'tile-paint',
          isRoof: this.activeTool === 'roof-paint',
          flipped: false,
        }
      : null
    this.overlay.redraw(projector, {
      view: this.viewOptions,
      activeTool: this.activeTool,
      cursorTile: this.cursorTile,
      brushSize: this.brushSize,
      placementRotation: this.placementRotation,
      selection: this.selection,
      multiSelectTiles: this.getMultiSelectTiles(),
      marquee: this.marquee,
      activeWaypoints: this.getSelectedNpcWaypoints(),
      draggingWaypointIndex: this.draggingWaypointIndex,
      ghostPreview,
      selectedSightFan: this.computeSelectedSightFan(),
      liveActors: this.liveActors,
      probeStartTile: this.probeStartTile,
      probeReport: this.probeReport,
      loadedSectors: sectors,
      jumpPoints: this.jumpPoints,
      portalTransitions: this.viewOptions.jumpPoints ? this.getNearbyPortalTransitionBadges() : undefined,
      tileScripts: this.tileScripts,
      extraLights: this.placedLights,
      viewportSize: [
        screen?.width ?? (typeof window !== 'undefined' ? window.innerWidth : 1280),
        screen?.height ?? (typeof window !== 'undefined' ? window.innerHeight : 720),
      ],
    })
  }

  private getNearbyPortalTransitionBadges(): ReadonlyArray<{
    readonly tile: readonly [number, number]
    readonly label: string
    readonly isModOverride?: boolean
  }> {
    const mapId = this.getMapId()
    if (!mapId) return []
    const cx = this.selection?.tileX ?? this.cursorTile[0]
    const cy = this.selection?.tileY ?? this.cursorTile[1]
    const out: Array<{
      readonly tile: readonly [number, number]
      readonly label: string
      readonly isModOverride?: boolean
      readonly dist: number
    }> = []
    for (const tr of listMapPortalTransitions(mapId)) {
      for (const box of tr.sourceBoxes) {
        if (box.mapId !== mapId) continue
        const tx = Math.round((box.minX + box.maxX) / 2)
        const ty = Math.round((box.minY + box.maxY) / 2)
        const dist = Math.abs(tx - cx) + Math.abs(ty - cy)
        if (dist <= 96) {
          out.push({
            tile: [tx, ty],
            label: `${tr.objectName} → ${tr.targetMapId} (${tr.tileX},${tr.tileY})`,
            isModOverride: tr.isModOverride,
            dist,
          })
          break
        }
      }
    }
    out.sort((a, b) => a.dist - b.dist)
    return out.slice(0, 24)
  }

  private isTextInputFocused(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement
    ) {
      return true
    }
    if (target.isContentEditable || target.closest('.cm-editor')) return true
    return false
  }

  private isEditorChromeTarget(target: EventTarget | null): boolean {
    if (!(target instanceof Element)) return false
    return Boolean(
      target.closest(
        '[data-worlded-menubar], [data-worlded-palette], [data-worlded-inspector], [data-worlded-studio-dock], [data-worlded-timeline], [data-worlded-statusbar], .oa-worlded-modal-backdrop, .oa-worlded-context-menu, [data-worlded-pie], .oa-dev-toolbar, .jsPanel',
      ),
    )
  }

  private attachToScene(): void {
    const client = this.getClient()
    const vp = client?.scene?.renderer?.viewport
    const stage = client?.scene?.pixi?.stage
    if (vp && stage) {
      this.overlay.attach(vp, stage)
    }

    this.boundPointerDown = (e: MouseEvent) => {
      if (!this.active) return
      if (this.isEditorChromeTarget(e.target)) return
      e.stopPropagation()
      this.contextMenu = null
      if (e.button === 1 || (e.button === 0 && e.altKey)) {
        this.isPanning = true
        this.panLast = [e.clientX, e.clientY]
        return
      }
      if (e.button === 0) {
        const [tx, ty] = this.screenToTile(e.clientX, e.clientY)
        this.cursorTile = [tx, ty]
        this.strokeId++

        if (
          (this.activeTool === 'waypoint-edit' || this.activeTool === 'select') &&
          this.selection?.kind === 'entity'
        ) {
          const hitWp = this.findWaypointVertexAtTile(tx, ty)
          if (hitWp !== -1) {
            if (e.shiftKey) {
              const exact = this.getSelectedNpcWaypoints()[hitWp]!
              this.toggleWaypointAt(exact[0], exact[1])
            } else {
              this.draggingWaypointIndex = hitWp
              this.emit()
            }
            return
          }
        }

        if (this.activeTool === 'select') {
          if (
            !e.shiftKey &&
            this.selection?.kind === 'entity' &&
            this.selection.tileX === tx &&
            this.selection.tileY === ty
          ) {
            this.isDraggingEntity = true
            this.dragStartTile = [tx, ty]
            return
          }
          if (e.shiftKey) {
            this.isBoxSelecting = true
            this.marquee = { startScreen: [e.clientX, e.clientY], endScreen: [e.clientX, e.clientY] }
            this.emit()
            return
          }
        }

        this.isPainting =
          this.activeTool === 'tile-paint' ||
          this.activeTool === 'roof-paint' ||
          this.activeTool === 'blocker-paint' ||
          this.activeTool === 'wall-place'
        this.applyToolAt(tx, ty, this.isPainting ? `stroke-${this.strokeId}` : undefined, e.shiftKey)
      }
    }

    this.boundPointerMove = (e: MouseEvent) => {
      if (!this.active) return
      if (this.isPanning) {
        const dx = e.clientX - this.panLast[0]
        const dy = e.clientY - this.panLast[1]
        this.panLast = [e.clientX, e.clientY]
        this.panBy(dx, dy)
        return
      }
      if (this.isBoxSelecting && this.marquee) {
        this.marquee = { startScreen: this.marquee.startScreen, endScreen: [e.clientX, e.clientY] }
        this.emit()
        return
      }
      const [tx, ty] = this.screenToTile(e.clientX, e.clientY)
      if (tx !== this.cursorTile[0] || ty !== this.cursorTile[1]) {
        this.cursorTile = [tx, ty]
        if (this.draggingWaypointIndex !== null) {
          this.moveWaypointVertex(this.draggingWaypointIndex, tx, ty, `wp-drag-${this.strokeId}`)
        } else if (this.isDraggingEntity) {
          const dx = tx - this.dragStartTile[0]
          const dy = ty - this.dragStartTile[1]
          this.dragStartTile = [tx, ty]
          this.moveSelectedEntitiesBy(dx, dy, `drag-${this.strokeId}`)
        } else if (this.isPainting) {
          this.applyToolAt(tx, ty, `stroke-${this.strokeId}`, e.shiftKey)
        } else if (this.activeTool === 'path-los-probe' && this.probeStartTile) {
          this.probeReport = this.computeLocalPathProbe(this.probeStartTile, [tx, ty])
          this.emit()
        } else {
          this.emit()
        }
      }
    }

    this.boundPointerUp = () => {
      if (this.isBoxSelecting && this.marquee) {
        this.completeBoxSelect(this.marquee)
        this.marquee = null
        this.emit()
      }
      this.isPainting = false
      this.isPanning = false
      this.isDraggingEntity = false
      if (this.draggingWaypointIndex !== null) {
        this.draggingWaypointIndex = null
        this.emit()
      }
      this.isBoxSelecting = false
    }

    this.boundWheel = (e: WheelEvent) => {
      if (!this.active) return
      if (this.isEditorChromeTarget(e.target)) return
      e.preventDefault()
      e.stopPropagation()
      if (e.altKey) {
        this.rotatePlacementOrSelection(e.deltaY < 0 ? 1 : -1)
        return
      }
      this.zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15)
    }

    this.boundContextMenu = (e: MouseEvent) => {
      if (!this.active) return
      if (this.isEditorChromeTarget(e.target)) return
      e.preventDefault()
      e.stopPropagation()
      const [tx, ty] = this.screenToTile(e.clientX, e.clientY)
      this.cursorTile = [tx, ty]
      this.selectAtTile(tx, ty)
      const sel = this.selection
      this.contextMenu = {
        screenX: e.clientX,
        screenY: e.clientY,
        tileX: tx,
        tileY: ty,
        sectorX: Math.floor(tx / Sector.Width),
        sectorY: Math.floor(ty / Sector.Height),
        targetKind: sel?.kind ?? 'tile',
        targetId: sel?.id,
        targetEntityType: sel?.entityType,
        targetLabel: sel?.label,
      }
      this.emit()
    }

    this.boundKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F5' && e.shiftKey && (this.pieActive || this.active)) {
        e.preventDefault()
        void this.stopPlayInEditor(true)
        return
      }
      if (!this.active) return
      if (this.isTextInputFocused(e.target)) return

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) this.redo()
        else this.undo()
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        this.redo()
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        void this.saveDirty()
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault()
        this.duplicateSelection()
        return
      }
      if (e.key === 'F5' && !e.shiftKey) {
        e.preventDefault()
        void this.startPlayInEditor()
        return
      }
      if (e.key === 'F6') {
        e.preventDefault()
        void this.stepSimulationTick()
        return
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        this.deleteSelection()
        return
      }
      const panStep = e.shiftKey ? 180 : 64
      switch (e.key.toLowerCase()) {
        case 'w':
        case 'arrowup':
          this.panBy(0, panStep)
          break
        case 's':
        case 'arrowdown':
          this.panBy(0, -panStep)
          break
        case 'a':
        case 'arrowleft':
          this.panBy(panStep, 0)
          break
        case 'd':
        case 'arrowright':
          this.panBy(-panStep, 0)
          break
        case 'r':
          this.rotatePlacementOrSelection(e.shiftKey ? -1 : 1)
          break
        case 'v':
          this.setTool('select')
          break
        case 'b':
          this.setTool('tile-paint')
          break
        case 'g':
          this.setTool('roof-paint')
          break
        case 'k':
          this.setTool('blocker-paint')
          break
        case 'p':
          this.setTool('entity-place')
          break
        case 'l':
          this.setTool('light-place')
          break
        case 'j':
          this.setTool('jumppoint-place')
          break
        case 'i':
          this.setTool('eyedropper')
          break
        case '+':
        case '=':
          this.zoomBy(1.2)
          break
        case '-':
          this.zoomBy(1 / 1.2)
          break
        case 'escape':
          if (this.contextMenu) this.closeContextMenu()
          else if (this.activeDock !== 'none') this.setActiveDock('none')
          break
      }
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('mousedown', this.boundPointerDown, true)
      window.addEventListener('mousemove', this.boundPointerMove, true)
      window.addEventListener('mouseup', this.boundPointerUp, true)
      window.addEventListener('wheel', this.boundWheel, { capture: true, passive: false })
      window.addEventListener('contextmenu', this.boundContextMenu, true)
      window.addEventListener('keydown', this.boundKeyDown)
    }
  }

  private detachFromScene(): void {
    this.overlay.detach()
    if (typeof window !== 'undefined') {
      if (this.boundPointerDown) window.removeEventListener('mousedown', this.boundPointerDown, true)
      if (this.boundPointerMove) window.removeEventListener('mousemove', this.boundPointerMove, true)
      if (this.boundPointerUp) window.removeEventListener('mouseup', this.boundPointerUp, true)
      if (this.boundWheel) window.removeEventListener('wheel', this.boundWheel, true)
      if (this.boundContextMenu) window.removeEventListener('contextmenu', this.boundContextMenu, true)
      if (this.boundKeyDown) window.removeEventListener('keydown', this.boundKeyDown)
    }
    this.boundPointerDown = undefined
    this.boundPointerMove = undefined
    this.boundPointerUp = undefined
    this.boundWheel = undefined
    this.boundContextMenu = undefined
    this.boundKeyDown = undefined
  }

  dispose(): void {
    this.disposed = true
    this.stopLiveTelemetryLoop()
    this.ghostBrushTexture = null
    this.detachFromScene()
    this.getClient()?.scene?.clearEditorEntityMarkers?.()
    this.overlay.dispose()
    this.listeners.clear()
  }
}
