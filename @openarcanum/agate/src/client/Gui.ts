import type GameEngine from '../shared/GameEngine'
import type Entity from '../shared/entity/Entity'
import type { AssetDescriptor } from '../shared/assets/AssetLoader'
import type { SpritesheetData } from './isometric/GeometryTypes'
interface DebugGui {
  destroy(): void
  addFolder(name: string): DebugGui
  add(object: object, key: string): unknown
}
interface GuiWidget {
  hide(): void
  show(): void
  getId?(): string
  isHidden?(): boolean
  widget?: { id?: string | null; name?: string | null; visible?: boolean | null }
  children?: Map<string, GuiWidget>
  get(key: 'widget.id'): string
  get(key: 'widget.visible'): boolean
  bringToBack(): void
  bringToFront(): void
  createChild(options: { id: string; type: string; position: number[]; value: string; options: object }): unknown
  getChild(id: string): GuiWidget | undefined
  update(entity: Entity): void
}
interface GuiFrame {
  left: number
  top: number
  width: number
  height: number
}
/* global AGate */

import Utils from '../shared/misc/Utils'
import Sprite, { type GuiSpriteFrame } from './GuiSprite'

export interface GuiItemIconMeta {
  readonly index: number
  readonly source: string
  readonly url: string
  readonly assetUrl: string
  readonly width: number
  readonly height: number
}

export interface GuiPortraitMeta {
  readonly id: string
  readonly url: string
  readonly assetUrl: string
  readonly width: number
  readonly height: number
  readonly big: boolean
}

function normalizeGuiKey(raw: string): string {
  return raw.replace(/[-_\s]/g, '').toLowerCase()
}

let DatConfig = {
  Entity: {
    exclude: [`systems`, `ecs`, `map`],
  },
}

class Manager {
  private scriptHiddenWidgets = new WeakMap<GuiWidget, boolean>()
  declare gameEngine: GameEngine
  declare sprites: Map<string, Sprite>
  private normalizedSprites = new Map<string, Sprite>()
  private inventoryItemIcons = new Map<number, GuiItemIconMeta>()
  private schematicIcons = new Map<number, GuiItemIconMeta>()
  private portraits = new Map<string, GuiPortraitMeta>()
  declare widgets: Map<string, GuiWidget>
  declare currentWindow: GuiWidget | undefined
  declare rootWidget: GuiWidget | undefined
  declare mouseElement: HTMLElement | null | undefined
  declare datGui: DebugGui

  /**
   *
   * @param engine
   */
  constructor(gameEngine: GameEngine) {
    this.gameEngine = gameEngine
    this.sprites = new Map()

    this.widgets = new Map()
  }

  /**
   *
   * @returns {Promise<void>}
   */
  async loadAssets() {
    const assetPath = AGate.getAppPath('gui')
    const assetLoader = this.gameEngine.assetLoader

    const guiMeta = (await assetLoader.loadJsonFile(`${assetPath}/gui-images.json`)) as Record<string, unknown>

    for (const [key, entry] of Object.entries(guiMeta)) {
      let sprite: Sprite
      if (Array.isArray(entry)) {
        sprite = new Sprite(key, entry as GuiSpriteFrame[])
      } else if (
        entry &&
        typeof entry === 'object' &&
        'url' in entry &&
        typeof (entry as { url: unknown }).url === 'string'
      ) {
        const typed = entry as { url: string; frames?: GuiSpriteFrame[] }
        const fullUrl = typed.url.includes('://') ? typed.url : AGate.getAppUrl(typed.url)
        sprite = new Sprite(key, typed.frames ?? [], fullUrl)
      } else {
        continue
      }
      this.sprites.set(key, sprite)
      this.normalizedSprites.set(normalizeGuiKey(key), sprite)
    }

    try {
      const iconsPath = `${assetPath}/item-icons.json`
      const iconCatalog = (await assetLoader.loadJsonFile(iconsPath)) as {
        inventory?: Record<string, { index: number; source: string; url: string; width: number; height: number }>
        schematics?: Record<string, { index: number; source: string; url: string; width: number; height: number }>
      }
      if (iconCatalog?.inventory) {
        for (const item of Object.values(iconCatalog.inventory)) {
          if (item && typeof item.index === 'number' && typeof item.url === 'string') {
            this.inventoryItemIcons.set(item.index, {
              ...item,
              assetUrl: item.url.includes('://') ? item.url : AGate.getAppUrl(item.url),
            })
          }
        }
      }
      if (iconCatalog?.schematics) {
        for (const item of Object.values(iconCatalog.schematics)) {
          if (item && typeof item.index === 'number' && typeof item.url === 'string') {
            this.schematicIcons.set(item.index, {
              ...item,
              assetUrl: item.url.includes('://') ? item.url : AGate.getAppUrl(item.url),
            })
          }
        }
      }
    } catch {
      // Optional item-icons catalog
    }

    try {
      const portraitsPath = `${assetPath}/portraits.json`
      const rawPortraits = (await assetLoader.loadJsonFile(portraitsPath)) as Record<
        string,
        { id: string; url: string; width: number; height: number; big: boolean }
      >
      if (rawPortraits && typeof rawPortraits === 'object') {
        for (const p of Object.values(rawPortraits)) {
          if (p && typeof p.id === 'string' && typeof p.url === 'string') {
            const meta: GuiPortraitMeta = {
              ...p,
              assetUrl: p.url.includes('://') ? p.url : AGate.getAppUrl(p.url),
            }
            this.portraits.set(p.id.toLowerCase(), meta)
            this.portraits.set(normalizeGuiKey(p.id), meta)
          }
        }
      }
    } catch {
      // Optional portraits catalog
    }
  }

  /**
   *
   * @returns {Promise<void>}
   */
  async generateAssets() {
    let targetPath = AGate.getAppPath(`gui`)
    let targetCss = `${targetPath}/gui-images.css`

    if (Utils.isFileExist(targetCss)) {
      return
    }

    let assetLoader = this.gameEngine.assetLoader
    let guiPath = AGate.getAppPath(`Interface`)

    let files = (await assetLoader.findFiles(guiPath, `.json`)) as string[]

    const descriptors: AssetDescriptor[] = []
    for (let i = 0; i < files.length; i++) {
      let jsonFile = files[i]

      let dotPos = jsonFile.lastIndexOf(`.`)
      let imageFile = jsonFile.substr(0, dotPos)

      let slashPos = jsonFile.lastIndexOf(`/`)
      let key = jsonFile.substring(slashPos + 1, dotPos)

      descriptors.push({
        key,
        type: `atlas`,
        texture: Utils.isFileExist(`${imageFile}.gif`) ? `${imageFile}.gif` : `${imageFile}.png`,
        data: jsonFile,
        output: `base64`,
      })
    }

    let json: Record<string, GuiFrame[]> = {}
    let css = ``

    await assetLoader.loadAssets(descriptors, (descriptor: AssetDescriptor) => {
      // generate css
      let className = Utils.kebabCase(descriptor.key)
      css += `.${className} {background-image: url('${descriptor.image}');}\n`

      // generate json
      let frames = [] as unknown as GuiFrame[] & Record<string, GuiFrame>
      let jsonFrames = (descriptor.meta as SpritesheetData).frames
      for (let key in jsonFrames) {
        let jsonFrame = jsonFrames[key][`frame`]

        let index = key.substr(key.lastIndexOf(`/`) + 1)

        frames[index] = {
          left: jsonFrame.x,
          top: jsonFrame.y,
          width: jsonFrame.w,
          height: jsonFrame.h,
        }
      }

      json[descriptor.key] = frames
    })

    await assetLoader.saveTextFile(targetCss, css)
    await assetLoader.saveJsonFile(`${targetPath}/gui-images.json`, json)
  }

  /*loadImage(path) {
    let assetLoader = this.engine.assetLoader
    assetLoader.loadAsset({
      key,
      type: `atlas`,
      texture: [`${path}.gif`, `${path}.png`],
      data: jsonFile,
      output: `base64`
    })
  }*/

  /**
   *
   * @param key
   * @returns {*}
   */
  getSprite(key: string): Sprite | undefined {
    if (!key) return undefined
    const exact = this.sprites.get(key)
    if (exact) return exact
    if (key.includes('://')) {
      const sprite = Sprite.fromUrl(key)
      this.sprites.set(key, sprite)
      return sprite
    }
    const normalized = this.normalizedSprites.get(normalizeGuiKey(key))
    if (normalized) {
      this.sprites.set(key, normalized)
      return normalized
    }
    return undefined
  }

  getItemIcon(index: number): GuiItemIconMeta | undefined {
    return this.inventoryItemIcons.get(index)
  }

  getSchematicIcon(index: number): GuiItemIconMeta | undefined {
    return this.schematicIcons.get(index)
  }

  getPortrait(id: string): GuiPortraitMeta | undefined {
    if (!id) return undefined
    return this.portraits.get(id.toLowerCase()) ?? this.portraits.get(normalizeGuiKey(id))
  }

  listPortraits(): readonly GuiPortraitMeta[] {
    const unique = new Map<string, GuiPortraitMeta>()
    for (const p of this.portraits.values()) unique.set(p.id, p)
    return [...unique.values()].sort((a, b) => a.id.localeCompare(b.id))
  }

  listSprites(): readonly string[] {
    return [...this.normalizedSprites.keys()].sort()
  }

  /**
   *
   * @returns {Map|Map<any, any>}
   */
  getWidgets() {
    return this.widgets
  }

  /**
   *
   * @param widget
   */
  private readonly widgetLookupCache = new Map<string, GuiWidget>()

  addWidget(widget: GuiWidget) {
    const id =
      (typeof widget.getId === 'function' ? widget.getId() : '') ||
      widget.widget?.name ||
      widget.widget?.id ||
      widget.get('widget.id')
    if (!id) return
    console.debug(`Adding widget ${id}`)
    this.widgets.set(id, widget)
    this.widgetLookupCache.clear()
  }

  /**
   *
   * @param id
   * @param children
   * @returns {null}
   */
  findWidget(id: string, children: Map<string, GuiWidget> | null = null): GuiWidget | null {
    if (!id) return null
    if (children === null) {
      const cached = this.widgetLookupCache.get(id)
      if (cached !== undefined) {
        const state = cached as unknown as { isDestroyed?: boolean; isDestroying?: boolean }
        if (!state.isDestroyed && !state.isDestroying) {
          return cached
        }
        this.widgetLookupCache.delete(id)
      }
    }
    const map = children ?? this.widgets

    const exact = map.get(id)
    if (exact) {
      if (children === null) this.widgetLookupCache.set(id, exact)
      return exact
    }

    if (id.includes('.')) {
      const parts = id.split('.')
      let current: GuiWidget | null | undefined = map.get(parts[0]!)
      if (!current) current = this.findWidget(parts[0]!, map)
      for (let i = 1; current && i < parts.length; i++) {
        const part = parts[i]!
        current = current.children?.get(part) ?? (current.children ? this.findWidget(part, current.children) : null)
      }
      if (current) {
        if (children === null) this.widgetLookupCache.set(id, current)
        return current
      }
    }

    for (const [, value] of map) {
      if (value.widget?.id === id || value.widget?.name === id) {
        if (children === null) this.widgetLookupCache.set(id, value)
        return value
      }
      if (!value.children) continue
      const nested = this.findWidget(id, value.children)
      if (nested) {
        if (children === null) this.widgetLookupCache.set(id, nested)
        return nested
      }
    }

    return null
  }

  /**
   *
   * @param window
   */
  bringWindowTop(window: GuiWidget) {
    if (this.currentWindow) {
      this.currentWindow.bringToBack()
    }

    window.bringToFront()

    this.currentWindow = window
  }

  /**
   *
   * @returns {*}
   */
  getRootWidget() {
    return this.rootWidget
  }

  /**
   *
   * @param widget
   */
  setRootWidget(widget: GuiWidget) {
    this.rootWidget = widget
  }

  /**
   *
   * @returns {jQuery|HTMLElement|*}
   */
  getMouseElement() {
    if (!this.mouseElement) {
      this.mouseElement = document.getElementById(`mouse-pointer`)
    }

    return this.mouseElement
  }

  /**
   *
   * @param event
   */
  onMouseMove(event: MouseEvent) {
    let element = this.getMouseElement()

    element!.style.top = `${event.pageY}px`
    element!.style.left = `${event.pageX}px`
  }

  /**
   *
   * @param key
   * @param index
   */
  setMouseSprite(key: string, _index = 0) {
    const sprite = this.getSprite(key)
    if (!sprite || !sprite.url || typeof document === 'undefined') return
    document.body.style.cursor = `url("${sprite.url}") 0 0, auto`
  }

  /**
   *
   * @param object
   * @param parent
   * @param maxDepth
   */
  addDatGui(object: object, parent?: DebugGui, maxDepth = 3) {
    if (!object) {
      return
    }

    if (Utils.isNil(parent)) {
      if (!Utils.isNil(this.datGui)) {
        this.datGui.destroy()
      }

      // dat.gui requires a DOM; loading the engine in Node must not create one.
      const dat = require(`dat.gui`)
      this.datGui = new dat.GUI()
    }

    //this.datGui.add(this, 'renderToTexture')
    parent = parent || this.datGui

    //parent.open();

    for (let key in object) {
      if (key.charAt(0) === `_` || key === `client`) {
        continue
      }

      let value = (object as Record<string, unknown>)[key]
      if (Utils.isNil(value)) {
        continue
      }

      if (value && typeof value === 'object') {
        if (maxDepth > 0) {
          let folder = parent.addFolder(key)
          this.addDatGui(value, folder, maxDepth - 1)
        }
      } else if (Utils.isArray(value)) {
      } else {
        if (!Utils.isFunction(value)) {
          parent.add(object, key)
        }
      }
    }
  }

  addEntityBubble(entity: Entity) {
    let dialogWin = this.findWidget('dialogWin')
    if (!dialogWin || !entity.visual) return

    let { classes } = entity.visual
    if (!classes) {
      return
    }

    let { sprite } = classes.current
    if (!sprite) {
      return
    }

    let position = sprite.getGlobalPosition()

    dialogWin.createChild({
      id: entity.id,
      type: `dialog-bubble`,
      position: [position.x, position.y],
      value: `${entity.id}`,
      options: {},
    })
  }

  setEntityVisibility(entity: Entity, visible: boolean): void {
    const widget = this.findWidget('dialogWin')?.getChild(entity.id)
    if (!widget) return
    if (!visible) {
      if (!this.scriptHiddenWidgets.has(widget)) this.scriptHiddenWidgets.set(widget, widget.get('widget.visible'))
      widget.hide()
    } else if (this.scriptHiddenWidgets.has(widget)) {
      if (this.scriptHiddenWidgets.get(widget)) widget.show()
      else widget.hide()
      this.scriptHiddenWidgets.delete(widget)
    }
  }

  updateEntityBubble(entity: Entity) {
    let dialogWin = this.findWidget('dialogWin')
    if (!dialogWin) {
      return
    }
    let widget = dialogWin.getChild(entity.id)
    if (!widget) {
      return
    }

    widget.update(entity)
  }
}

export default Manager
