// SPDX-License-Identifier: GPL-3.0-or-later
import Component, { setComponentTemplate } from '@ember/component'
import { action, computed } from '@ember/object'
import {
  buildSafeSpriteThumbnailUrl,
  buildSafeViewBoxCss,
  buildSparseOverridePath,
  getSchemasForEntity,
  humanizeArcanumTileName,
  matchSubMapTransitionRecord,
  type ComponentFieldSchema,
  type EditorController,
  type EditorSelection,
  type EditorStateSnapshot,
  type ModdableSubMapTransitionRecord,
  type NpcAiDecisionExplanation,
} from '@openarcanum/agate/browser'
import template from './layout.hbs'

interface FieldView {
  readonly path: string
  readonly label: string
  readonly kind: ComponentFieldSchema['kind']
  readonly min?: number
  readonly max?: number
  readonly scalarValue: string
  readonly boolValue: boolean
  readonly tuple0: string
  readonly tuple1: string
  readonly tuple2: string
  readonly options: ReadonlyArray<{ readonly value: string; readonly label: string; readonly selected: boolean }>
  readonly flagPills: ReadonlyArray<{ readonly flag: string; readonly checked: boolean }>
  readonly isNumber: boolean
  readonly isString: boolean
  readonly isBoolean: boolean
  readonly isTuple2: boolean
  readonly isTuple3: boolean
  readonly isEnum: boolean
  readonly isFlags: boolean
  readonly isScriptRef: boolean
  readonly isDialogueRef: boolean
  readonly isPrototypeRef: boolean
  readonly isInventoryList: boolean
  readonly isWaypointsList: boolean
  readonly inventoryItems: ReadonlyArray<{
    readonly index: number
    readonly prototypeId: number
    readonly quantity: number
    readonly equipped: boolean
  }>
  readonly waypoints: ReadonlyArray<{ readonly index: number; readonly x: number; readonly y: number }>
}

interface SectionView {
  readonly name: string
  readonly title: string
  readonly expanded: boolean
  readonly fields: readonly FieldView[]
}

function readNestedPath(root: Record<string, unknown>, dotted: string): unknown {
  const parts = dotted.split('.')
  let cur: unknown = root
  for (const p of parts) {
    if (!cur || typeof cur !== 'object') return undefined
    cur = (cur as Record<string, unknown>)[p]
  }
  return cur
}

class WorldedInspectorComponent extends Component {
  tagName = 'div'
  classNames = ['oa-we-inspector-host']

  declare controller: EditorController
  declare selection: EditorSelection | null
  declare snapshot?: EditorStateSnapshot | null
  declare availableMaps: readonly string[]
  declare onOpenScript?: (scriptId: string) => void
  declare onOpenDialogue?: (dialogueId: string) => void
  declare onOpenAiPacket?: (packetId: number) => void
  declare onOpenDbRecord?: (domain: string, recordKey: string) => void

  collapsedSections: Record<string, boolean> = {}
  showRawJson = false
  newInvProto = '6012'
  newInvQty = '1'
  portalTargetMapDraft = ''
  portalTileXDraft = ''
  portalTileYDraft = ''
  portalLabelDraft = ''
  portalEditSeedKey = ''
  portalNotice = ''

  @computed('selection')
  get isEntity(): boolean {
    return this.selection?.kind === 'entity'
  }

  @computed('selection', 'snapshot.selectedAiExplanation')
  get aiExplanation(): NpcAiDecisionExplanation | null {
    if (this.selection?.kind !== 'entity') return null
    return this.snapshot?.selectedAiExplanation ?? null
  }

  @computed('selection', 'snapshot.mapId')
  get matchedPortalTransition(): ModdableSubMapTransitionRecord | null {
    const sel = this.selection
    if (!sel || sel.kind !== 'entity') return null
    const mapId = this.snapshot?.mapId ?? ''
    const probe = {
      id: sel.id,
      sourcePath: sel.id,
      map: { id: mapId },
      base: {
        type: sel.entityType,
        location: { x: sel.tileX, y: sel.tileY },
      },
    }
    return matchSubMapTransitionRecord(probe, mapId)
  }

  @computed('selection', 'matchedPortalTransition')
  get canAuthorPortalTransition(): boolean {
    const sel = this.selection
    if (!sel || sel.kind !== 'entity') return false
    if (this.matchedPortalTransition) return true
    return sel.entityType === 'Portal' || sel.entityType === 'Scenery'
  }

  @computed('selection', 'matchedPortalTransition', 'portalTargetMapDraft', 'portalEditSeedKey')
  get effectivePortalTargetMap(): string {
    const seed = `${this.selection?.id ?? ''}:${this.matchedPortalTransition?.id ?? ''}`
    if (this.portalEditSeedKey === seed && this.portalTargetMapDraft) return this.portalTargetMapDraft
    return this.matchedPortalTransition?.targetMapId ?? this.snapshot?.mapId ?? 'Arcanum1-024-fixed'
  }

  @computed('selection', 'matchedPortalTransition', 'portalTileXDraft', 'portalEditSeedKey')
  get effectivePortalTileX(): string {
    const seed = `${this.selection?.id ?? ''}:${this.matchedPortalTransition?.id ?? ''}`
    if (this.portalEditSeedKey === seed && this.portalTileXDraft !== '') return this.portalTileXDraft
    return String(this.matchedPortalTransition?.tileX ?? 80)
  }

  @computed('selection', 'matchedPortalTransition', 'portalTileYDraft', 'portalEditSeedKey')
  get effectivePortalTileY(): string {
    const seed = `${this.selection?.id ?? ''}:${this.matchedPortalTransition?.id ?? ''}`
    if (this.portalEditSeedKey === seed && this.portalTileYDraft !== '') return this.portalTileYDraft
    return String(this.matchedPortalTransition?.tileY ?? 80)
  }

  @computed('selection', 'matchedPortalTransition', 'portalLabelDraft', 'portalEditSeedKey')
  get effectivePortalLabel(): string {
    const seed = `${this.selection?.id ?? ''}:${this.matchedPortalTransition?.id ?? ''}`
    if (this.portalEditSeedKey === seed && this.portalLabelDraft) return this.portalLabelDraft
    return this.matchedPortalTransition?.label ?? `${this.selection?.label ?? 'Portal'} Destination`
  }

  @computed('selection')
  get isLight(): boolean {
    return this.selection?.kind === 'light'
  }

  @computed('selection')
  get isJumpPoint(): boolean {
    return this.selection?.kind === 'jumppoint'
  }

  @computed('selection')
  get isTileScript(): boolean {
    return this.selection?.kind === 'tilescript'
  }

  @computed('selection')
  get isTile(): boolean {
    return this.selection?.kind === 'tile'
  }

  @computed('selection')
  get selectionThumbStyle(): string {
    return buildSafeViewBoxCss(this.selection?.thumbnailViewBox)
  }

  @computed('selection')
  get tileBlocked(): boolean {
    return Boolean(this.selection?.data?.blocked)
  }

  @computed('selection')
  get tileResourcePath(): string {
    return String(this.selection?.data?.resourcePath ?? '')
  }

  @computed('selection')
  get rawJsonText(): string {
    if (!this.selection) return ''
    return JSON.stringify(this.selection.data, null, 2)
  }

  @computed('selection')
  get lightRgb(): readonly [number, number, number] {
    const rgb = this.selection?.data?.rgb
    if (Array.isArray(rgb) && rgb.length >= 3) {
      return [Number(rgb[0]) || 0, Number(rgb[1]) || 0, Number(rgb[2]) || 0]
    }
    return [255, 224, 160]
  }

  @computed('selection')
  get jumpDestMap(): string {
    return String(this.selection?.data?.destMapId ?? '')
  }

  @computed('selection')
  get jumpDestX(): string {
    const d = this.selection?.data?.dest
    return Array.isArray(d) ? String(d[0] ?? 0) : '0'
  }

  @computed('selection')
  get jumpDestY(): string {
    const d = this.selection?.data?.dest
    return Array.isArray(d) ? String(d[1] ?? 0) : '0'
  }

  @computed('selection')
  get tileScriptId(): string {
    return String(this.selection?.data?.scriptId ?? '00000')
  }

  @computed('selection', 'collapsedSections')
  get componentSections(): readonly SectionView[] {
    const sel = this.selection
    if (!sel || sel.kind !== 'entity') return []
    const subType = sel.entityType ?? 'Scenery'
    const schemas = getSchemasForEntity(subType, sel.data)

    return schemas.map(schema => {
      const expanded = this.collapsedSections[schema.name] !== true
      const fields: FieldView[] = schema.fields.map(f => {
        const val = readNestedPath(sel.data, f.path)
        const tupleArr = Array.isArray(val) ? val : []
        const activeFlags = Array.isArray(val) ? new Set(val.map(x => String(x))) : new Set<string>()
        const invArr =
          f.kind === 'inventory-list' && Array.isArray(val)
            ? val.map((entry, index) => {
                const rec = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>
                return {
                  index,
                  prototypeId: Number(rec.prototypeId ?? rec.prototype ?? 0),
                  quantity: Number(rec.quantity ?? 1),
                  equipped: Boolean(rec.equipped),
                }
              })
            : []
        const wpArr =
          f.kind === 'waypoints-list' && Array.isArray(val)
            ? val
                .filter((pt): pt is [number, number] => Array.isArray(pt) && pt.length >= 2)
                .map((pt, index) => ({ index, x: Number(pt[0]) || 0, y: Number(pt[1]) || 0 }))
            : []

        return {
          path: f.path,
          label: f.label,
          kind: f.kind,
          min: f.min,
          max: f.max,
          scalarValue: val === undefined || val === null ? '' : String(val),
          boolValue: Boolean(val),
          tuple0: String(tupleArr[0] ?? 0),
          tuple1: String(tupleArr[1] ?? 0),
          tuple2: String(tupleArr[2] ?? 0),
          options: (f.options ?? []).map(o => ({
            value: String(o.value),
            label: o.label,
            selected: String(val ?? '') === String(o.value),
          })),
          flagPills: (f.flagOptions ?? []).map(flag => ({
            flag,
            checked: activeFlags.has(flag),
          })),
          isNumber: f.kind === 'number',
          isString: f.kind === 'string',
          isBoolean: f.kind === 'boolean',
          isTuple2: f.kind === 'tuple2',
          isTuple3: f.kind === 'tuple3',
          isEnum: f.kind === 'enum',
          isFlags: f.kind === 'flags',
          isScriptRef: f.kind === 'script-ref',
          isDialogueRef: f.kind === 'dialogue-ref',
          isPrototypeRef: f.kind === 'prototype-ref',
          isInventoryList: f.kind === 'inventory-list',
          isWaypointsList: f.kind === 'waypoints-list',
          inventoryItems: invArr,
          waypoints: wpArr,
        }
      })

      return {
        name: schema.name,
        title: schema.title,
        expanded,
        fields,
      }
    })
  }

  @action
  toggleSection(name: string): void {
    this.set('collapsedSections', {
      ...this.collapsedSections,
      [name]: !this.collapsedSections[name],
    })
  }

  @action
  toggleRawJson(): void {
    this.set('showRawJson', !this.showRawJson)
  }

  @action
  onScalarChange(path: string, isNumeric: boolean, e: Event): void {
    const raw = (e.target as HTMLInputElement | HTMLSelectElement).value
    if (isNumeric) {
      const num = Number(raw)
      if (Number.isFinite(num)) this.controller?.updateSelectedProperty(path, num)
    } else {
      this.controller?.updateSelectedProperty(path, raw)
    }
  }

  @action
  onEnumChange(path: string, e: Event): void {
    const raw = (e.target as HTMLSelectElement).value
    const asNum = Number(raw)
    this.controller?.updateSelectedProperty(path, Number.isFinite(asNum) && raw.trim() !== '' ? asNum : raw)
  }

  @action
  onBoolChange(path: string, e: Event): void {
    this.controller?.updateSelectedProperty(path, (e.target as HTMLInputElement).checked)
  }

  @action
  onTupleChange(path: string, slot: 0 | 1 | 2, len: 2 | 3, e: Event): void {
    if (!this.selection) return
    const cur = readNestedPath(this.selection.data, path)
    const arr = Array.isArray(cur) ? [...cur] : len === 3 ? [0, 0, 0] : [0, 0]
    while (arr.length < len) arr.push(0)
    arr[slot] = Number((e.target as HTMLInputElement).value) || 0
    this.controller?.updateSelectedProperty(path, arr.slice(0, len))
  }

  @action
  onToggleFlag(path: string, flag: string): void {
    if (!this.selection) return
    const cur = readNestedPath(this.selection.data, path)
    const set = new Set<string>(Array.isArray(cur) ? cur.map(x => String(x)) : [])
    if (set.has(flag)) set.delete(flag)
    else set.add(flag)
    this.controller?.updateSelectedProperty(path, [...set])
  }

  @action
  onUpdateNewInvProto(e: Event): void {
    this.set('newInvProto', (e.target as HTMLInputElement).value)
  }

  @action
  onUpdateNewInvQty(e: Event): void {
    this.set('newInvQty', (e.target as HTMLInputElement).value)
  }

  @action
  addInventoryItem(path: string): void {
    if (!this.selection) return
    const protoId = Number.parseInt(this.newInvProto, 10)
    const qty = Math.max(1, Number.parseInt(this.newInvQty, 10) || 1)
    if (!Number.isFinite(protoId) || protoId <= 0) return
    const cur = readNestedPath(this.selection.data, path)
    const list = Array.isArray(cur) ? [...cur] : []
    list.push({ prototypeId: protoId, quantity: qty, equipped: false })
    this.controller?.updateSelectedProperty(path, list)
  }

  @action
  toggleInventoryEquipped(path: string, index: number): void {
    if (!this.selection) return
    const cur = readNestedPath(this.selection.data, path)
    if (!Array.isArray(cur) || !cur[index]) return
    const list = cur.map((item, idx) =>
      idx === index && item && typeof item === 'object'
        ? { ...(item as Record<string, unknown>), equipped: !(item as { equipped?: boolean }).equipped }
        : item,
    )
    this.controller?.updateSelectedProperty(path, list)
  }

  @action
  removeInventoryItem(path: string, index: number): void {
    if (!this.selection) return
    const cur = readNestedPath(this.selection.data, path)
    if (!Array.isArray(cur)) return
    const list = cur.filter((_, idx) => idx !== index)
    this.controller?.updateSelectedProperty(path, list)
  }

  @action
  activateWaypointTool(): void {
    this.controller?.setTool('waypoint-edit')
  }

  @action
  jumpToWaypoint(x: number, y: number): void {
    this.controller?.jumpToTile(x, y)
  }

  @action
  removeWaypoint(path: string, index: number): void {
    if (!this.selection) return
    const cur = readNestedPath(this.selection.data, path)
    if (!Array.isArray(cur)) return
    this.controller?.updateSelectedProperty(
      path,
      cur.filter((_, idx) => idx !== index),
    )
  }

  @action
  jumpToScript(scriptId: string): void {
    const clean = scriptId.trim() || '00001'
    this.onOpenScript?.(clean)
  }

  @action
  jumpToDialogue(dialogueId: string): void {
    const clean = dialogueId.trim() || '01000praetor'
    this.onOpenDialogue?.(clean)
  }

  @action
  openAiTunerForSelection(): void {
    const pktId = this.aiExplanation?.packetId ?? 0
    this.onOpenAiPacket?.(pktId)
  }

  @action
  probePathFromSelection(): void {
    if (!this.selection) return
    this.controller?.setTool('path-los-probe')
    void this.controller?.probePathAndLos(
      [this.selection.tileX, this.selection.tileY],
      [this.selection.tileX + 4, this.selection.tileY],
    )
  }

  @action
  updateLightChannel(channel: 0 | 1 | 2, e: Event): void {
    const rgb: [number, number, number] = [...this.lightRgb]
    rgb[channel] = Math.max(0, Math.min(255, Number.parseInt((e.target as HTMLInputElement).value, 10) || 0))
    this.controller?.updateSelectedProperty('rgb', rgb)
  }

  @action
  updateJumpDestMap(e: Event): void {
    this.controller?.updateSelectedProperty('destMapId', (e.target as HTMLSelectElement | HTMLInputElement).value)
  }

  @action
  updateJumpDestCoord(slot: 0 | 1, e: Event): void {
    const cur = Array.isArray(this.selection?.data?.dest) ? [...(this.selection!.data.dest as number[])] : [0, 0]
    cur[slot] = Math.max(0, Number.parseInt((e.target as HTMLInputElement).value, 10) || 0)
    this.controller?.updateSelectedProperty('dest', [cur[0] ?? 0, cur[1] ?? 0])
  }

  @action
  updateTileScriptId(e: Event): void {
    this.controller?.updateSelectedProperty('scriptId', (e.target as HTMLInputElement).value)
  }

  @action
  duplicateSelected(): void {
    this.controller?.duplicateSelection()
  }

  @action
  rotateSelected(): void {
    this.controller?.rotatePlacementOrSelection(1)
  }

  @action
  deleteSelected(): void {
    this.controller?.deleteSelection()
  }

  @action
  toggleSelectedTileBlocker(): void {
    if (!this.selection || this.selection.kind !== 'tile') return
    this.controller?.toggleBlockerAt(this.selection.tileX, this.selection.tileY)
  }

  @action
  sampleSelectedTileAsBrush(): void {
    if (!this.selection || this.selection.kind !== 'tile') return
    const resPath = String(this.selection.data?.resourcePath ?? '')
    if (!resPath) return
    const rawCode = String(this.selection.data?.name ?? resPath.split('/').pop() ?? resPath)
    const isFacade = resPath.toLowerCase().includes('/facade/')
    const humanized = humanizeArcanumTileName(rawCode, isFacade)
    this.controller?.setSelectedBrush({
      id: resPath,
      name: humanized.title,
      code: rawCode,
      subtitle: humanized.subtitle,
      biome: humanized.biome,
      kind: 'tile',
      resourcePath: resPath,
      thumbnailUrl: buildSafeSpriteThumbnailUrl(resPath),
    })
  }

  private ensurePortalSeedSynced(): void {
    const seed = `${this.selection?.id ?? ''}:${this.matchedPortalTransition?.id ?? ''}`
    if (this.portalEditSeedKey !== seed) {
      this.set('portalEditSeedKey', seed)
      this.set(
        'portalTargetMapDraft',
        this.matchedPortalTransition?.targetMapId ?? this.snapshot?.mapId ?? 'Arcanum1-024-fixed',
      )
      this.set('portalTileXDraft', String(this.matchedPortalTransition?.tileX ?? 80))
      this.set('portalTileYDraft', String(this.matchedPortalTransition?.tileY ?? 80))
      this.set(
        'portalLabelDraft',
        this.matchedPortalTransition?.label ?? `${this.selection?.label ?? 'Portal'} Destination`,
      )
    }
  }

  @action
  updatePortalDraftField(
    field: 'portalTargetMapDraft' | 'portalTileXDraft' | 'portalTileYDraft' | 'portalLabelDraft',
    e: Event,
  ): void {
    this.ensurePortalSeedSynced()
    this.set(field, (e.target as HTMLInputElement).value)
  }

  @action
  async savePortalTransitionOverride(): Promise<void> {
    const sel = this.selection
    const bridge = this.controller?.getDesktopBridge()
    if (!sel || sel.kind !== 'entity' || !bridge) return
    const mapId = this.snapshot?.mapId ?? 'Arcanum1-024-fixed'
    const existing = this.matchedPortalTransition
    const slugMap = mapId
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
    const recordId = existing?.id ?? `mod-portal-${slugMap}-${sel.tileX}-${sel.tileY}`
    const targetMapId = this.effectivePortalTargetMap.trim() || 'Arcanum1-024-fixed'
    const tileX = Math.max(0, Number.parseInt(this.effectivePortalTileX, 10) || 0)
    const tileY = Math.max(0, Number.parseInt(this.effectivePortalTileY, 10) || 0)
    const label = this.effectivePortalLabel.trim() || targetMapId
    const patch: Record<string, unknown> = existing
      ? {
          objectName: sel.label || existing.objectName,
          targetMapId,
          tileX,
          tileY,
          label,
        }
      : {
          $mode: 'create',
          id: recordId,
          order: -10,
          sourcePathTokens: sel.id ? [sel.id.toLowerCase()] : [],
          sourceBoxes: [
            {
              mapId,
              minX: sel.tileX,
              maxX: sel.tileX,
              minY: sel.tileY,
              maxY: sel.tileY,
              ...(sel.entityType ? { entityType: sel.entityType } : {}),
            },
          ],
          objectName: sel.label || 'Portal',
          targetMapId,
          tileX,
          tileY,
          label,
        }
    const relPath = buildSparseOverridePath('transitions', recordId)
    await bridge.modWorkspaces?.ensureWritable().catch(() => {})
    const prev = await bridge.readJson<Record<string, unknown>>(relPath).catch(() => null)
    await bridge.writeJson(relPath, patch)
    this.controller?.recordDatabaseOverride('transitions', recordId, relPath, prev, patch, { autoRefreshRules: false })
    await this.controller?.refreshModdableRulesRegistry()
    if (!this.isDestroying && !this.isDestroyed) {
      this.set('portalNotice', `Saved → ${relPath}`)
    }
  }

  @action
  openPortalInDatabaseStudio(): void {
    const id = this.matchedPortalTransition?.id
    if (id) this.onOpenDbRecord?.('transitions', id)
    else this.onOpenDbRecord?.('transitions', '')
  }
}

setComponentTemplate(template, WorldedInspectorComponent)
export default WorldedInspectorComponent
