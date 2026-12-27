// SPDX-License-Identifier: GPL-3.0-or-later
import Component, { setComponentTemplate } from '@ember/component'
import { action, computed } from '@ember/object'
import type {
  EditorController,
  EditorDayPhaseKind,
  EditorDockId,
  EditorMapSettings,
  EditorPaletteBrush,
  EditorStateSnapshot,
  EditorTabId,
  EditorToolId,
  EditorViewOptions,
  EditorWeatherKind,
} from '@openarcanum/agate/browser'
import template from './layout.hbs'

interface CatalogItemView {
  readonly id: string
  readonly name: string
  readonly category: string
  readonly subType?: string
  readonly prototypeId?: number
  readonly resourcePath?: string
  readonly path?: string
  readonly kind: EditorPaletteBrush['kind']
}

class WorldEditorComponent extends Component {
  tagName = 'div'
  classNames = ['oa-worlded-root']
  attributeBindings = ['dataWorldEd:data-oa-worlded']
  dataWorldEd = 'true'

  declare controller: EditorController

  snapshot: EditorStateSnapshot | null = null
  openMenu: 'file' | 'edit' | 'view' | 'tools' | 'studio' | null = null
  catalogQuery = ''
  catalogItems: readonly CatalogItemView[] = []
  catalogLoading = false
  catalogCategory = 'tiles'
  jumpX = '0'
  jumpY = '0'
  inspectorCollapsed = false
  requestedScriptId: string | null = null
  requestedDialogueId: string | null = null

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

  didInsertElement(): this {
    super.didInsertElement()
    if (this.controller) {
      this.set('snapshot', this.controller.getSnapshot())
      this.#unsubscribe = this.controller.onChange(next => {
        if (!this.isDestroying && !this.isDestroyed) {
          this.set('snapshot', next)
          if (next.active && this.catalogItems.length === 0 && !this.catalogLoading) {
            void this.loadCatalogForTab(next.activeTab)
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
  @computed('snapshot.activeDock') get isDockAssets(): boolean {
    return this.snapshot?.activeDock === 'assets'
  }
  @computed('snapshot.activeDock') get isDockGit(): boolean {
    return this.snapshot?.activeDock === 'git'
  }
  @computed('snapshot.activeDock') get isDockMods(): boolean {
    return this.snapshot?.activeDock === 'mods'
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
    this.set('catalogCategory', category)
    this.set('catalogLoading', true)
    try {
      const raw = await bridge.listCatalog(category as never, this.catalogQuery, 120)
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
      if (!this.isDestroying && !this.isDestroyed) {
        this.set(
          'catalogItems',
          (raw as readonly Record<string, unknown>[]).map(item => ({
            id: String(item.id),
            name: String(item.name),
            category: String(item.category),
            subType: typeof item.subType === 'string' ? item.subType : undefined,
            prototypeId: typeof item.prototypeId === 'number' ? item.prototypeId : undefined,
            resourcePath: typeof item.resourcePath === 'string' ? item.resourcePath : undefined,
            path: typeof item.path === 'string' ? item.path : undefined,
            kind,
          })),
        )
      }
    } catch {
      if (!this.isDestroying && !this.isDestroyed) this.set('catalogItems', [])
    } finally {
      if (!this.isDestroying && !this.isDestroyed) this.set('catalogLoading', false)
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
    void this.loadCatalogForTab(this.snapshot?.activeTab ?? 'environment', category)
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
    this.controller?.setRoofPiece(Number.parseInt((e.target as HTMLInputElement).value, 10) || 0)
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
      kind: item.kind,
      subType: item.subType,
      prototypeId: item.prototypeId,
      resourcePath: item.resourcePath,
      path: item.path,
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
