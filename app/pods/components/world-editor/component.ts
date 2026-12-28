// SPDX-License-Identifier: GPL-3.0-or-later
import Component, { setComponentTemplate } from '@ember/component'
import { action, computed } from '@ember/object'
import {
  ARCANUM_ROOF_PIECE_OPTIONS,
  ARCANUM_ROTATION_LABELS,
  buildSafeViewBoxCss,
  type EditorController,
  type EditorDayPhaseKind,
  type EditorDockId,
  type EditorMapSettings,
  type EditorPaletteBrush,
  type EditorStateSnapshot,
  type EditorTabId,
  type EditorToolId,
  type EditorViewOptions,
  type EditorWeatherKind,
  type StudioTimelineEventPin,
} from '@openarcanum/agate/browser'
import template from './layout.hbs'

interface FilterChipView {
  readonly id: string
  readonly label: string
  readonly active: boolean
}

interface CatalogItemView {
  readonly id: string
  readonly name: string
  readonly code?: string
  readonly subtitle?: string
  readonly biome?: string
  readonly category: string
  readonly subType?: string
  readonly prototypeId?: number
  readonly resourcePath?: string
  readonly path?: string
  readonly thumbnailUrl?: string
  readonly thumbnailViewBox?: string
  readonly thumbStyle: string
  readonly isSelected: boolean
  readonly kind: EditorPaletteBrush['kind']
}

const TILE_BIOME_FILTERS: ReadonlyArray<{ readonly id: string; readonly label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'grass', label: 'Grass' },
  { id: 'dirt', label: 'Dirt' },
  { id: 'stone', label: 'Stone' },
  { id: 'wood', label: 'Wood' },
  { id: 'indoor', label: 'Indoor' },
  { id: 'water', label: 'Water' },
  { id: 'snow-sand', label: 'Snow/Sand' },
  { id: 'facade', label: 'Facades' },
]

const ITEM_SUBTYPE_FILTERS: ReadonlyArray<{ readonly id: string; readonly label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'Weapon', label: 'Weapons' },
  { id: 'Armor', label: 'Armor' },
  { id: 'Ammo', label: 'Ammo' },
  { id: 'Scroll', label: 'Scrolls' },
  { id: 'Food', label: 'Food/Potions' },
  { id: 'Key', label: 'Keys' },
  { id: 'Written', label: 'Books/Notes' },
  { id: 'Gold', label: 'Coins' },
  { id: 'Generic', label: 'Tech/Misc' },
]

class WorldEditorComponent extends Component {
  tagName = 'div'
  classNames = ['oa-worlded-root']
  classNameBindings = [
    'paletteCollapsed:is-left-collapsed',
    'inspectorCollapsed:is-right-collapsed',
    'timelineOpen:has-timeline-open',
  ]
  attributeBindings = ['dataWorldEd:data-oa-worlded']
  dataWorldEd = 'true'

  declare controller: EditorController

  snapshot: EditorStateSnapshot | null = null
  openMenu: 'file' | 'edit' | 'view' | 'tools' | 'studio' | null = null
  catalogQuery = ''
  catalogBiomeFilter = 'all'
  catalogViewMode: 'grid' | 'list' = 'grid'
  rawCatalogItems: readonly Omit<CatalogItemView, 'isSelected'>[] = []
  catalogLoading = false
  catalogCategory = 'tiles'
  jumpX = '0'
  jumpY = '0'
  paletteCollapsed = false
  inspectorCollapsed = false
  timelineOpen = true
  timelineMode: 'schedule' | 'dvr' = 'schedule'
  requestedScriptId: string | null = null
  requestedDialogueId: string | null = null
  requestedAiPacketId: number | null = null
  requestedDbDomain: string | null = null
  requestedDbKey: string | null = null
  roofPieceOptions = ARCANUM_ROOF_PIECE_OPTIONS

  // Inline modals
  showNewMapModal = false
  newMapName = 'CustomMap'
  newMapWidth = '2'
  newMapHeight = '2'
  showExportModal = false
  exportName = 'my-worlded-patch'
  showMapSettingsModal = false
  mapDisplayName = 'Untitled'
  mapAreaId = '0'
  mapStartX = '0'
  mapStartY = '0'
  mapOutdoorHex = '#ffffff'
  mapIndoorHex = '#beb6a8'
  mapDayPhase: EditorDayPhaseKind = 'day'
  mapWeather: EditorWeatherKind = 'clear'
  mapTorchPreview = false
  mapDayNightCycle = true

  #unsubscribe?: () => void
  #onDocClick?: (e: MouseEvent) => void
  #catalogLoadSeq = 0
  #catalogInitializedScope = ''

  didInsertElement(): this {
    super.didInsertElement()
    if (this.controller) {
      this.set('snapshot', this.controller.getSnapshot())
      this.#unsubscribe = this.controller.onChange(next => {
        if (!this.isDestroying && !this.isDestroyed) {
          this.set('snapshot', next)
          if (next.active) {
            const scopeKey = `${next.mapId}|${next.activeModId ?? ''}`
            if (this.#catalogInitializedScope !== scopeKey) {
              this.#catalogInitializedScope = scopeKey
              void this.loadCatalogForTab(next.activeTab)
            }
          } else {
            this.#catalogInitializedScope = ''
          }
        }
      })
    }
    this.#onDocClick = (e: MouseEvent) => {
      if (!this.openMenu) return
      const target = e.target as HTMLElement | null
      if (target?.closest('.oa-worlded-menubar')) return
      if (!this.isDestroying && !this.isDestroyed) this.set('openMenu', null)
    }
    document.addEventListener('click', this.#onDocClick)
    return this
  }

  willDestroyElement(): this {
    this.#unsubscribe?.()
    this.#unsubscribe = undefined
    if (this.#onDocClick) {
      document.removeEventListener('click', this.#onDocClick)
      this.#onDocClick = undefined
    }
    return super.willDestroyElement()
  }

  @computed('snapshot.active') get isActive(): boolean {
    return Boolean(this.snapshot?.active)
  }
  @computed('snapshot.pieActive') get isPieActive(): boolean {
    return Boolean(this.snapshot?.pieActive)
  }
  @computed('snapshot.zoom') get zoomPercent(): number {
    return Math.round((this.snapshot?.zoom ?? 1) * 100)
  }
  @computed('snapshot.projection') get isIsometric(): boolean {
    return (this.snapshot?.projection ?? 'isometric') === 'isometric'
  }
  @computed('snapshot.projection') get isTopDown(): boolean {
    return this.snapshot?.projection === 'top-down'
  }
  @computed('snapshot.activeTab') get isTabEdit(): boolean {
    return this.snapshot?.activeTab === 'edit'
  }
  @computed('snapshot.activeTab') get isTabBuild(): boolean {
    return this.snapshot?.activeTab === 'build'
  }
  @computed('snapshot.activeTab') get isTabEnvironment(): boolean {
    return this.snapshot?.activeTab === 'environment'
  }
  @computed('snapshot.activeTab') get isTabItems(): boolean {
    return this.snapshot?.activeTab === 'items'
  }
  @computed('snapshot.activeTab') get isTabCritters(): boolean {
    return this.snapshot?.activeTab === 'critters'
  }
  @computed('snapshot.activeTool') get isRoofTool(): boolean {
    return this.snapshot?.activeTool === 'roof-paint'
  }
  @computed('snapshot.activeTool') get isWallTool(): boolean {
    return this.snapshot?.activeTool === 'wall-place'
  }
  @computed('snapshot.activeTool') get isSelectTool(): boolean {
    return this.snapshot?.activeTool === 'select'
  }
  @computed('snapshot.activeTool') get isDeleteTool(): boolean {
    return this.snapshot?.activeTool === 'delete'
  }
  @computed('snapshot.activeTool') get isTileScriptTool(): boolean {
    return this.snapshot?.activeTool === 'tilescript-place'
  }
  @computed('snapshot.activeTool') get isJumpPointTool(): boolean {
    return this.snapshot?.activeTool === 'jumppoint-place'
  }
  @computed('snapshot.activeTool') get isBlockerTool(): boolean {
    return this.snapshot?.activeTool === 'blocker-paint'
  }
  @computed('snapshot.activeTool') get isEyedropperTool(): boolean {
    return this.snapshot?.activeTool === 'eyedropper'
  }
  @computed('snapshot.activeTool') get isEntityPlaceTool(): boolean {
    return this.snapshot?.activeTool === 'entity-place'
  }
  @computed('snapshot.activeTool') get isWaypointTool(): boolean {
    return this.snapshot?.activeTool === 'waypoint-edit'
  }
  @computed('snapshot.activeTool') get isPathProbeTool(): boolean {
    return this.snapshot?.activeTool === 'path-los-probe'
  }

  @computed('catalogCategory') get isCatTiles(): boolean {
    return this.catalogCategory === 'tiles'
  }
  @computed('catalogCategory') get isCatScenery(): boolean {
    return this.catalogCategory === 'scenery'
  }
  @computed('catalogCategory') get isCatContainers(): boolean {
    return this.catalogCategory === 'containers'
  }
  @computed('catalogCategory') get isCatLights(): boolean {
    return this.snapshot?.activeTool === 'light-place' || this.catalogCategory === 'lights'
  }
  @computed('catalogCategory') get isCatWalls(): boolean {
    return this.catalogCategory === 'walls'
  }
  @computed('catalogCategory') get isCatRoofs(): boolean {
    return this.catalogCategory === 'roofs'
  }
  @computed('catalogCategory') get isCatPortals(): boolean {
    return this.catalogCategory === 'portals'
  }
  @computed('catalogCategory') get isCatTraps(): boolean {
    return this.catalogCategory === 'traps'
  }

  @computed('snapshot.brushSize') get isBrush1(): boolean {
    return (this.snapshot?.brushSize ?? 1) === 1
  }
  @computed('snapshot.brushSize') get isBrush2(): boolean {
    return this.snapshot?.brushSize === 2
  }
  @computed('snapshot.brushSize') get isBrush3(): boolean {
    return this.snapshot?.brushSize === 3
  }
  @computed('snapshot.brushSize') get isBrush5(): boolean {
    return this.snapshot?.brushSize === 5
  }

  @computed('snapshot.placementRotation') get placementCompassLabel(): string {
    const rot = (((this.snapshot?.placementRotation ?? 0) % 8) + 8) % 8
    const shortLabels = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
    return shortLabels[rot] ?? ARCANUM_ROTATION_LABELS[rot] ?? String(rot)
  }

  @computed('snapshot.selectedBrush') get activeBrushThumbStyle(): string {
    return buildSafeViewBoxCss(this.snapshot?.selectedBrush?.thumbnailViewBox)
  }

  @computed('catalogViewMode', 'catalogCategory') get isVisualGridMode(): boolean {
    if (this.catalogCategory === 'scripts') return false
    return this.catalogViewMode === 'grid'
  }

  @computed('catalogCategory', 'catalogBiomeFilter') get filterChips(): readonly FilterChipView[] {
    if (this.catalogCategory === 'tiles') {
      return TILE_BIOME_FILTERS.map(f => ({ ...f, active: this.catalogBiomeFilter === f.id }))
    }
    if (this.catalogCategory === 'items') {
      return ITEM_SUBTYPE_FILTERS.map(f => ({ ...f, active: this.catalogBiomeFilter === f.id }))
    }
    return []
  }

  @computed('rawCatalogItems', 'catalogBiomeFilter', 'catalogCategory', 'snapshot.selectedBrush')
  get catalogItems(): readonly CatalogItemView[] {
    const selectedId = this.snapshot?.selectedBrush?.id
    const filter = this.catalogBiomeFilter
    return this.rawCatalogItems
      .filter(it => {
        if (!filter || filter === 'all') return true
        if (this.catalogCategory === 'tiles') return it.biome === filter
        if (this.catalogCategory === 'items') return it.subType === filter
        return true
      })
      .map(it => ({
        ...it,
        isSelected: Boolean(selectedId && it.id === selectedId),
      }))
  }

  @computed('openMenu') get isFileMenuOpen(): boolean {
    return this.openMenu === 'file'
  }
  @computed('openMenu') get isEditMenuOpen(): boolean {
    return this.openMenu === 'edit'
  }
  @computed('openMenu') get isViewMenuOpen(): boolean {
    return this.openMenu === 'view'
  }
  @computed('openMenu') get isToolsMenuOpen(): boolean {
    return this.openMenu === 'tools'
  }
  @computed('openMenu') get isStudioMenuOpen(): boolean {
    return this.openMenu === 'studio'
  }

  @computed('snapshot.activeDock') get isDockDb(): boolean {
    return this.snapshot?.activeDock === 'database'
  }
  @computed('snapshot.activeDock') get isDockScripts(): boolean {
    return this.snapshot?.activeDock === 'scripts'
  }
  @computed('snapshot.activeDock') get isDockDialogues(): boolean {
    return this.snapshot?.activeDock === 'dialogues'
  }
  @computed('snapshot.activeDock') get isDockQuests(): boolean {
    return this.snapshot?.activeDock === 'quests'
  }
  @computed('snapshot.activeDock') get isDockAi(): boolean {
    return this.snapshot?.activeDock === 'ai'
  }
  @computed('snapshot.activeDock') get isDockAssets(): boolean {
    return this.snapshot?.activeDock === 'assets'
  }
  @computed('snapshot.activeDock') get isDockGit(): boolean {
    return this.snapshot?.activeDock === 'git'
  }
  @computed('snapshot.activeDock') get isDockMods(): boolean {
    return this.snapshot?.activeDock === 'mods'
  }

  @computed('timelineMode') get isTimelineSchedule(): boolean {
    return this.timelineMode === 'schedule'
  }
  @computed('timelineMode') get isTimelineDvr(): boolean {
    return this.timelineMode === 'dvr'
  }
  @computed('snapshot.worldClock') get worldClockTotalMinutes(): number {
    const wc = this.snapshot?.worldClock
    return (wc?.hour ?? 12) * 60 + (wc?.minute ?? 0)
  }
  @computed('snapshot.worldClock') get isTimeScale1(): boolean {
    return (this.snapshot?.worldClock?.timeScale ?? 1) <= 1.5
  }
  @computed('snapshot.worldClock') get isTimeScale10(): boolean {
    const ts = this.snapshot?.worldClock?.timeScale ?? 1
    return ts > 1.5 && ts <= 20
  }
  @computed('snapshot.worldClock') get isTimeScale60(): boolean {
    return (this.snapshot?.worldClock?.timeScale ?? 1) > 20
  }
  @computed('snapshot.timeline') get hasDvrFrames(): boolean {
    return (this.snapshot?.timeline?.keyframeCount ?? 0) > 0
  }
  @computed('snapshot.timeline') get dvrTotalFrames(): number {
    return this.snapshot?.timeline?.keyframeCount ?? 0
  }
  @computed('snapshot.timeline') get dvrMaxIndex(): number {
    return Math.max(0, (this.snapshot?.timeline?.keyframeCount ?? 1) - 1)
  }
  @computed('snapshot.timeline') get dvrCurrentIndex(): number {
    const tl = this.snapshot?.timeline
    if (!tl || tl.keyframeCount <= 0) return 0
    return Math.max(0, Math.min(tl.keyframeCount - 1, tl.currentFrameIndex))
  }
  @computed('snapshot.timeline') get dvrCurrentNumber(): number {
    const tl = this.snapshot?.timeline
    if (!tl || tl.keyframeCount <= 0) return 0
    return this.dvrCurrentIndex + 1
  }
  @computed('snapshot.timeline') get dvrMemoryLabel(): string {
    const bytes = this.snapshot?.timeline?.totalBytes ?? 0
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`
    return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`
  }
  @computed('snapshot.timeline') get dvrRecentEvents(): readonly StudioTimelineEventPin[] {
    const events = this.snapshot?.timeline?.events ?? []
    return events.slice(-8)
  }

  @computed('snapshot.contextMenu')
  get contextMenuStyle(): string {
    const cm = this.snapshot?.contextMenu
    if (!cm) return ''
    return `left:${Math.max(8, cm.screenX)}px;top:${Math.max(34, cm.screenY)}px;`
  }

  private async loadCatalogForTab(tab: EditorTabId, overrideCategory?: string): Promise<void> {
    const bridge = this.controller?.getDesktopBridge() ?? window.openArcanumDesktop?.editor
    if (!bridge) return
    const defaultCat: Record<EditorTabId, string> = {
      edit: 'scripts',
      build: 'walls',
      environment: 'tiles',
      items: 'items',
      critters: 'critters',
    }
    const category = overrideCategory ?? defaultCat[tab] ?? 'tiles'
    if (category !== this.catalogCategory) {
      this.set('catalogBiomeFilter', 'all')
    }
    const loadSeq = ++this.#catalogLoadSeq
    this.set('catalogCategory', category)
    this.set('catalogLoading', true)
    try {
      const filterPrefix =
        this.catalogBiomeFilter !== 'all'
          ? category === 'tiles'
            ? `biome:${this.catalogBiomeFilter}`
            : category === 'items'
              ? `subtype:${this.catalogBiomeFilter}`
              : ''
          : ''
      const effectiveQuery = `${filterPrefix} ${this.catalogQuery}`.trim()
      const raw = await bridge.listCatalog(category as never, effectiveQuery, 180)
      if (this.isDestroying || this.isDestroyed || loadSeq !== this.#catalogLoadSeq) return
      const kind: EditorPaletteBrush['kind'] =
        category === 'tiles'
          ? 'tile'
          : category === 'roofs'
            ? 'roof'
            : category === 'lights'
              ? 'light'
              : category === 'scripts'
                ? 'script'
                : 'prototype'
      this.set(
        'rawCatalogItems',
        (raw as readonly Record<string, unknown>[]).map(item => {
          const thumbnailViewBox = typeof item.thumbnailViewBox === 'string' ? item.thumbnailViewBox : undefined
          return {
            id: String(item.id),
            name: String(item.name),
            code: typeof item.code === 'string' ? item.code : undefined,
            subtitle: typeof item.subtitle === 'string' ? item.subtitle : undefined,
            biome: typeof item.biome === 'string' ? item.biome : undefined,
            category: String(item.category),
            subType: typeof item.subType === 'string' ? item.subType : undefined,
            prototypeId: typeof item.prototypeId === 'number' ? item.prototypeId : undefined,
            resourcePath: typeof item.resourcePath === 'string' ? item.resourcePath : undefined,
            path: typeof item.path === 'string' ? item.path : undefined,
            thumbnailUrl: typeof item.thumbnailUrl === 'string' ? item.thumbnailUrl : undefined,
            thumbnailViewBox,
            thumbStyle: buildSafeViewBoxCss(thumbnailViewBox),
            kind,
          }
        }),
      )
    } catch {
      if (!this.isDestroying && !this.isDestroyed && loadSeq === this.#catalogLoadSeq) {
        this.set('rawCatalogItems', [])
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed && loadSeq === this.#catalogLoadSeq) {
        this.set('catalogLoading', false)
      }
    }
  }

  @action
  stopPropagation(e: Event): void {
    e.stopPropagation()
  }

  @action
  toggleMenu(menu: 'file' | 'edit' | 'view' | 'tools' | 'studio', e?: Event): void {
    e?.stopPropagation()
    this.set('openMenu', this.openMenu === menu ? null : menu)
  }

  @action
  toggleDock(dock: EditorDockId): void {
    this.set('openMenu', null)
    this.controller?.setActiveDock(dock)
  }

  @action
  openScriptInDock(scriptId: string): void {
    this.set('requestedScriptId', scriptId)
    if (this.snapshot?.activeDock !== 'scripts') {
      this.controller?.setActiveDock('scripts')
    }
  }

  @action
  openDialogueInDock(dialogueId: string): void {
    this.set('requestedDialogueId', dialogueId)
    if (this.snapshot?.activeDock !== 'dialogues') {
      this.controller?.setActiveDock('dialogues')
    }
  }

  @action
  openAiPacketInDock(packetId: number): void {
    this.set('requestedAiPacketId', packetId)
    if (this.snapshot?.activeDock !== 'ai') {
      this.controller?.setActiveDock('ai')
    }
  }

  @action
  openDbRecordInDock(domain: string, recordKey: string): void {
    this.set('requestedDbDomain', domain)
    this.set('requestedDbKey', recordKey)
    if (this.snapshot?.activeDock !== 'database') {
      this.controller?.setActiveDock('database')
    }
  }

  @action
  toggleTimelineBar(): void {
    this.set('openMenu', null)
    this.set('timelineOpen', !this.timelineOpen)
  }

  @action
  setTimelineMode(mode: 'schedule' | 'dvr'): void {
    this.set('timelineMode', mode)
    if (mode === 'dvr') {
      void this.controller?.refreshTimeline()
    }
  }

  @action
  toggleLiveSim(): void {
    this.set('openMenu', null)
    void this.controller?.toggleLiveDockedSimulation()
  }

  @action
  onScrubWorldClock(e: Event): void {
    const rawMin = Number.parseInt((e.target as HTMLInputElement).value, 10)
    if (!Number.isFinite(rawMin)) return
    const clamped = Math.max(0, Math.min(1439, rawMin))
    const hour = Math.floor(clamped / 60)
    const minute = clamped % 60
    void this.controller?.setWorldClock(hour, minute)
  }

  @action
  jumpWorldClock(hour: number, minute = 0): void {
    void this.controller?.setWorldClock(hour, minute)
  }

  @action
  setClockTimeScale(scale: number): void {
    const wc = this.snapshot?.worldClock
    void this.controller?.setWorldClock(wc?.hour ?? 12, wc?.minute ?? 0, scale)
  }

  @action
  onScrubDvrFrame(e: Event): void {
    const idx = Number.parseInt((e.target as HTMLInputElement).value, 10)
    if (Number.isFinite(idx)) {
      void this.controller?.scrubTimeline(idx)
    }
  }

  @action
  jumpToDvrEvent(pin: StudioTimelineEventPin): void {
    void this.controller?.scrubTimeline(pin.frameIndex)
    if (pin.tile) {
      this.controller?.jumpToTile(pin.tile[0], pin.tile[1])
    }
  }

  @action
  clearPathProbe(): void {
    this.controller?.clearPathProbe()
  }

  @action
  onSwitchMapSelect(e: Event): void {
    const val = (e.target as HTMLSelectElement).value
    if (val) void this.controller?.switchMap(val)
  }

  @action
  selectTab(tab: EditorTabId): void {
    this.controller?.setTab(tab)
    void this.loadCatalogForTab(tab)
  }

  @action
  selectCategory(category: string): void {
    if (category === 'roofs') this.controller?.setTool('roof-paint')
    else if (category === 'tiles') this.controller?.setTool('tile-paint')
    else if (category === 'walls') this.controller?.setTool('wall-place')
    else if (category === 'lights') this.controller?.setTool('light-place')
    else this.controller?.setTool('entity-place')
    void this.loadCatalogForTab(this.snapshot?.activeTab ?? 'environment', category)
  }

  @action
  setCatalogViewMode(mode: 'grid' | 'list'): void {
    this.set('catalogViewMode', mode)
  }

  @action
  selectBiomeFilter(filterId: string): void {
    this.set('catalogBiomeFilter', filterId)
    void this.loadCatalogForTab(this.snapshot?.activeTab ?? 'environment', this.catalogCategory)
  }

  @action
  clearCatalogSearch(): void {
    this.set('catalogQuery', '')
    this.set('catalogBiomeFilter', 'all')
    void this.loadCatalogForTab(this.snapshot?.activeTab ?? 'environment', this.catalogCategory)
  }

  @action
  clearActiveBrush(): void {
    this.controller?.setSelectedBrush(null)
    this.controller?.setTool('select')
  }

  @action
  togglePalette(): void {
    this.set('paletteCollapsed', !this.paletteCollapsed)
  }

  @action
  selectTool(tool: EditorToolId): void {
    this.controller?.setTool(tool)
  }

  @action
  setBrushSize(size: 1 | 2 | 3 | 5): void {
    this.controller?.setBrushSize(size)
  }

  @action
  onChangeRoofPiece(e: Event): void {
    const val = Number.parseInt((e.target as HTMLInputElement | HTMLSelectElement).value, 10)
    this.controller?.setRoofPiece(Number.isFinite(val) ? val : 8)
  }

  @action
  onToggleWallAutoJunction(): void {
    this.controller?.setWallAutoJunction(!this.snapshot?.wallAutoJunction)
  }

  @action
  rotateFacing(): void {
    this.controller?.rotatePlacementOrSelection(1)
  }

  @action
  pickCatalogItem(item: CatalogItemView): void {
    this.controller?.setSelectedBrush({
      id: item.id,
      name: item.name,
      code: item.code,
      subtitle: item.subtitle,
      biome: item.biome,
      kind: item.kind,
      subType: item.subType,
      prototypeId: item.prototypeId,
      resourcePath: item.resourcePath,
      path: item.path,
      thumbnailUrl: item.thumbnailUrl,
      thumbnailViewBox: item.thumbnailViewBox,
    })
  }

  @action
  onCatalogSearch(e: Event): void {
    const val = (e.target as HTMLInputElement).value
    this.set('catalogQuery', val)
    void this.loadCatalogForTab(this.snapshot?.activeTab ?? 'environment', this.catalogCategory)
  }

  @action
  setProjection(mode: 'isometric' | 'top-down'): void {
    this.controller?.setProjection(mode)
    this.set('openMenu', null)
  }

  @action
  zoomIn(): void {
    this.controller?.zoomBy(1.25)
    this.set('openMenu', null)
  }

  @action
  zoomOut(): void {
    this.controller?.zoomBy(1 / 1.25)
    this.set('openMenu', null)
  }

  @action
  toggleViewOption(key: keyof EditorViewOptions): void {
    this.controller?.toggleViewOption(key)
  }

  @action
  undo(): void {
    this.controller?.undo()
    this.set('openMenu', null)
  }

  @action
  redo(): void {
    this.controller?.redo()
    this.set('openMenu', null)
  }

  @action
  duplicateSelection(): void {
    this.controller?.duplicateSelection()
    this.set('openMenu', null)
  }

  @action
  deleteSelection(): void {
    this.controller?.deleteSelection()
    this.set('openMenu', null)
  }

  @action
  saveDirty(): void {
    this.set('openMenu', null)
    void this.controller?.saveDirty()
  }

  @action
  exitEditor(): void {
    this.set('openMenu', null)
    void this.controller?.exitEditorMode()
  }

  @action
  stepTick(): void {
    this.set('openMenu', null)
    void this.controller?.stepSimulationTick()
  }

  @action
  startPie(): void {
    this.set('openMenu', null)
    void this.controller?.startPlayInEditor()
  }

  @action
  stopPie(): void {
    void this.controller?.stopPlayInEditor(true)
  }

  @action
  resetBaselineNow(): void {
    this.set('openMenu', null)
    void this.controller?.stopPlayInEditor(true)
  }

  @action
  onJumpXInput(e: Event): void {
    this.set('jumpX', (e.target as HTMLInputElement).value)
  }

  @action
  onJumpYInput(e: Event): void {
    this.set('jumpY', (e.target as HTMLInputElement).value)
  }

  @action
  jumpToLocation(): void {
    const x = Number.parseInt(this.jumpX, 10)
    const y = Number.parseInt(this.jumpY, 10)
    if (Number.isFinite(x) && Number.isFinite(y)) {
      this.controller?.jumpToTile(x, y)
    }
  }

  @action
  jumpToTileCoords(tx?: number, ty?: number): void {
    if (typeof tx === 'number' && typeof ty === 'number') {
      this.controller?.jumpToTile(tx, ty)
    }
  }

  @action
  runDiagnostic(tool: 'bad-art' | 'duplicates' | 'blocked-containers' | 'useable-scenery' | 'check-waypoints'): void {
    this.set('openMenu', null)
    this.controller?.runDiagnostic(tool)
  }

  @action
  fillCurrentSector(): void {
    this.set('openMenu', null)
    const snap = this.snapshot
    if (!snap) return
    const brush = snap.selectedBrush
    this.controller?.fillSectorAt(
      snap.cursorTile[0],
      snap.cursorTile[1],
      brush?.resourcePath ?? 'Original/tile/drtBlk8a',
      brush?.name ?? 'drtBlk8a',
    )
    this.controller?.closeContextMenu()
  }

  @action
  contextToggleBlocker(): void {
    const cm = this.snapshot?.contextMenu
    if (!cm) return
    this.controller?.toggleBlockerAt(cm.tileX, cm.tileY)
    this.controller?.closeContextMenu()
  }

  @action
  contextPlaceLight(): void {
    const cm = this.snapshot?.contextMenu
    if (!cm) return
    this.controller?.placeLightAt(cm.tileX, cm.tileY)
    this.controller?.closeContextMenu()
  }

  @action
  contextPlaceJumpPoint(): void {
    const cm = this.snapshot?.contextMenu
    if (!cm) return
    this.controller?.placeJumpPointAt(cm.tileX, cm.tileY)
    this.controller?.closeContextMenu()
  }

  @action
  contextPlaceTileScript(): void {
    const cm = this.snapshot?.contextMenu
    if (!cm) return
    this.controller?.placeTileScriptAt(cm.tileX, cm.tileY)
    this.controller?.closeContextMenu()
  }

  @action
  contextDuplicate(): void {
    this.controller?.duplicateSelection()
    this.controller?.closeContextMenu()
  }

  @action
  contextDelete(): void {
    this.controller?.deleteSelection()
    this.controller?.closeContextMenu()
  }

  @action
  toggleInspector(): void {
    this.set('inspectorCollapsed', !this.inspectorCollapsed)
  }

  @action
  openNewMapModal(): void {
    this.set('openMenu', null)
    this.set('showNewMapModal', true)
  }

  @action
  closeNewMapModal(): void {
    this.set('showNewMapModal', false)
  }

  @action
  updateNewMapField(field: 'newMapName' | 'newMapWidth' | 'newMapHeight', e: Event): void {
    this.set(field, (e.target as HTMLInputElement).value)
  }

  @action
  async confirmCreateMap(): Promise<void> {
    const w = Number.parseInt(this.newMapWidth, 10) || 2
    const h = Number.parseInt(this.newMapHeight, 10) || 2
    await this.controller?.createNewMap(this.newMapName, w, h)
    this.set('showNewMapModal', false)
  }

  @action
  openExportModal(): void {
    this.set('openMenu', null)
    this.set('showExportModal', true)
  }

  @action
  closeExportModal(): void {
    this.set('showExportModal', false)
  }

  @action
  updateExportName(e: Event): void {
    this.set('exportName', (e.target as HTMLInputElement).value)
  }

  @action
  async confirmExportOamod(): Promise<void> {
    await this.controller?.exportOamod(this.exportName)
    this.set('showExportModal', false)
  }

  private static rgbToHex(rgb: readonly [number, number, number]): string {
    const h = (n: number) =>
      Math.max(0, Math.min(255, Math.round(n)))
        .toString(16)
        .padStart(2, '0')
    return `#${h(rgb[0])}${h(rgb[1])}${h(rgb[2])}`
  }

  private static hexToRgb(hex: string): [number, number, number] {
    const clean = hex.replace(/^#/, '')
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [255, 255, 255]
    return [
      Number.parseInt(clean.slice(0, 2), 16),
      Number.parseInt(clean.slice(2, 4), 16),
      Number.parseInt(clean.slice(4, 6), 16),
    ]
  }

  private buildPendingMapSettings(): EditorMapSettings {
    return {
      displayName: this.mapDisplayName.trim() || this.snapshot?.mapId || 'Untitled',
      areaId: Math.max(0, Number.parseInt(this.mapAreaId, 10) || 0),
      startLocation: [
        Math.max(0, Number.parseInt(this.mapStartX, 10) || 0),
        Math.max(0, Number.parseInt(this.mapStartY, 10) || 0),
      ],
      outdoorAmbientRgb: WorldEditorComponent.hexToRgb(this.mapOutdoorHex),
      indoorAmbientRgb: WorldEditorComponent.hexToRgb(this.mapIndoorHex),
      dayPhase: this.mapDayPhase,
      weather: this.mapWeather,
      torchLightPreview: this.mapTorchPreview,
      dayNightCycle: this.mapDayNightCycle,
    }
  }

  @action
  openMapSettingsModal(): void {
    this.set('openMenu', null)
    const ms = this.snapshot?.mapSettings
    if (ms) {
      this.set('mapDisplayName', ms.displayName)
      this.set('mapAreaId', String(ms.areaId))
      this.set('mapStartX', String(ms.startLocation[0]))
      this.set('mapStartY', String(ms.startLocation[1]))
      this.set('mapOutdoorHex', WorldEditorComponent.rgbToHex(ms.outdoorAmbientRgb))
      this.set('mapIndoorHex', WorldEditorComponent.rgbToHex(ms.indoorAmbientRgb))
      this.set('mapDayPhase', ms.dayPhase)
      this.set('mapWeather', ms.weather)
      this.set('mapTorchPreview', ms.torchLightPreview)
      this.set('mapDayNightCycle', ms.dayNightCycle)
    }
    this.set('showMapSettingsModal', true)
  }

  @action
  closeMapSettingsModal(): void {
    if (this.snapshot?.mapSettings) {
      this.controller?.previewMapSettingsLive(this.snapshot.mapSettings)
    }
    this.set('showMapSettingsModal', false)
  }

  @action
  updateMapSettingsField(
    field:
      | 'mapDisplayName'
      | 'mapAreaId'
      | 'mapStartX'
      | 'mapStartY'
      | 'mapOutdoorHex'
      | 'mapIndoorHex'
      | 'mapDayPhase'
      | 'mapWeather',
    e: Event,
  ): void {
    const val = (e.target as HTMLInputElement | HTMLSelectElement).value
    if (field === 'mapDayPhase') {
      if (val === 'dawn' || val === 'day' || val === 'dusk' || val === 'night' || val === 'dungeon') {
        this.set('mapDayPhase', val)
      }
    } else if (field === 'mapWeather') {
      if (val === 'clear' || val === 'overcast' || val === 'rain' || val === 'storm' || val === 'fog') {
        this.set('mapWeather', val)
      }
    } else {
      this.set(field, val)
    }
    this.controller?.previewMapSettingsLive(this.buildPendingMapSettings())
  }

  @action
  toggleMapSettingsBool(field: 'mapTorchPreview' | 'mapDayNightCycle', e: Event): void {
    this.set(field, (e.target as HTMLInputElement).checked)
    this.controller?.previewMapSettingsLive(this.buildPendingMapSettings())
  }

  @action
  setStartLocationFromCursor(): void {
    const cur = this.snapshot?.cursorTile ?? [0, 0]
    this.set('mapStartX', String(cur[0]))
    this.set('mapStartY', String(cur[1]))
  }

  @action
  applyLightingPreset(preset: 'noon' | 'dusk' | 'midnight-rain' | 'storm' | 'fog' | 'dungeon'): void {
    if (preset === 'noon') {
      this.set('mapOutdoorHex', '#ffffff')
      this.set('mapIndoorHex', '#c8c0b4')
      this.set('mapDayPhase', 'day')
      this.set('mapWeather', 'clear')
      this.set('mapTorchPreview', false)
    } else if (preset === 'dusk') {
      this.set('mapOutdoorHex', '#f4a261')
      this.set('mapIndoorHex', '#b08968')
      this.set('mapDayPhase', 'dusk')
      this.set('mapWeather', 'clear')
      this.set('mapTorchPreview', false)
    } else if (preset === 'midnight-rain') {
      this.set('mapOutdoorHex', '#4a628a')
      this.set('mapIndoorHex', '#7f6a52')
      this.set('mapDayPhase', 'night')
      this.set('mapWeather', 'rain')
      this.set('mapTorchPreview', true)
    } else if (preset === 'storm') {
      this.set('mapOutdoorHex', '#3b4d6b')
      this.set('mapIndoorHex', '#6e5d4f')
      this.set('mapDayPhase', 'night')
      this.set('mapWeather', 'storm')
      this.set('mapTorchPreview', true)
    } else if (preset === 'fog') {
      this.set('mapOutdoorHex', '#9eb3c2')
      this.set('mapIndoorHex', '#8d99ae')
      this.set('mapDayPhase', 'dawn')
      this.set('mapWeather', 'fog')
      this.set('mapTorchPreview', false)
    } else {
      this.set('mapOutdoorHex', '#2b2523')
      this.set('mapIndoorHex', '#3d312a')
      this.set('mapDayPhase', 'dungeon')
      this.set('mapWeather', 'clear')
      this.set('mapTorchPreview', true)
    }
    this.controller?.previewMapSettingsLive(this.buildPendingMapSettings())
  }

  @action
  confirmMapSettings(): void {
    this.controller?.updateMapSettings(this.buildPendingMapSettings())
    this.set('showMapSettingsModal', false)
  }
}

setComponentTemplate(template, WorldEditorComponent)
export default WorldEditorComponent
