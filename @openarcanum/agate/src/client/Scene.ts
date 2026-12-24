import type { Application, Container, Renderer as PixiAppRenderer } from 'pixi.js'
import { rendererProfile } from '../shared/profiler/runtime'
import type { AssetDescriptor, AssetTarget } from '../shared/assets/AssetLoader'
import type Projector from './isometric/Projector'
import type { Point2Like } from './isometric/GeometryTypes'
import type { RenderedTile, RoofSector } from './RenderTypes'
import type { LightDefinition, LightEnvironment } from './LightLayer'
import type { LightProjectionAmbient } from '../shared/render/LightProjection'
import { errorMessage } from './SessionTypes'
type ClientSector = Sector & { staticGroup?: Container }
interface MapLight extends LightDefinition {
  resource?: import('./RenderTypes').ArtResource
  color?: string
  offset?: { x: number; y: number }
  location: Location
}
import type ClientEngine from './ClientEngine'
import type GameMap from './Map'
import type Entity from '../shared/entity/Entity'
import type EventEmitter from '../shared/misc/EventEmitter'
import type GameEngine from '../shared/GameEngine'
import type AssetLoader from '../shared/assets/AssetLoader'

import PIXI from './libs/PIXI'

import Isometric from './isometric/Isometric'
import Point3 from './isometric/Point3'

import Sector from '../shared/map/Sector'
import Location from '../shared/Location'
import Utils from '../shared/misc/Utils'
import GfxPathBuilder from '../shared/assets/GfxPathBuilder'
import Light from './Light'
import Sprite from './Sprite'
import RoofLayer from './RoofLayer'
import { SpellVfxManager } from './render/SpellVfxShaders'
import { WeatherAtmosphereOverlay } from './render/WeatherAtmosphereShader'
import LightLayer, { lightRGB } from './LightLayer'
import objectLightPosition from './ObjectLightPosition'
import WallOcclusion, { type WallOcclusionContent } from './WallOcclusion'
import type { RoofOcclusionContent } from './RoofOcclusion'
import type GameWorld from '../shared/GameWorld'
import { readPositionPresentationLocation } from '../shared/render/PositionPresentation'

import Gfx from '../shared/enums/Gfx'

import Renderer from './Renderer'
import Camera from './Camera'
import Vec2 from '../shared/misc/Vec2'

const ShaderTest = `outline`
const ShaderTest2 = `test`

interface FloorLightRun {
  readonly target: Container
  readonly outdoor: boolean | undefined
}
const floorLightRuns = new WeakMap<Container, readonly FloorLightRun[]>()
/** Split only the already depth-sorted, immutable floor roster into contiguous
 * environment runs. Flattened order stays exact; object depth is untouched. */
export function createFloorLightRuns(group: Container): readonly FloorLightRun[] {
  const previous = floorLightRuns.get(group)
  if (previous) {
    if (
      group.children.length !== previous.length ||
      previous.some((run, index) => group.children[index] !== run.target)
    )
      throw new Error('Floor lighting roster changed')
    return previous
  }
  const choices = new Map<Container, boolean | undefined>()
  for (const child of group.children) {
    const tile = (child as Container & { data?: { data?: RenderedTile & { end?: { category?: string } } } }).data?.data
    if (!tile || (typeof tile.outdoor !== 'boolean' && tile.end?.category !== 'BlackYall'))
      throw new Error('Floor lighting requires a known tile environment')
    choices.set(child, tile.outdoor)
  }
  group.sortChildren()
  const ordered = [...group.children],
    result: FloorLightRun[] = []
  group.removeChildren()
  group.sortableChildren = false
  for (const child of ordered) {
    const outdoor = choices.get(child)
    let run = result[result.length - 1]
    if (!run || run.outdoor !== outdoor) {
      const target = new PIXI.Container()
      target.sortableChildren = false
      group.addChild(target)
      run = Object.freeze({ target, outdoor })
      result.push(run)
    }
    run.target.addChild(child)
  }
  const frozen = Object.freeze(result)
  floorLightRuns.set(group, frozen)
  return frozen
}
function ambientRGB(value: number): [number, number, number] {
  return lightRGB([value >>> 16, (value >>> 8) & 255, value & 255])
}

const sourceOrderedGroups = new WeakSet<Container>()
/** Original sector_object_list0x4F20A0 puts Flat before non-Flat on the
 * same tile, and Flat Scenery.UnderAll before other Flat objects. Preserve
 * unrelated depth slots: this is not a new global floor/render layer. */
function sortSameTileFlatObjects(group: Container): void {
  const tiles = new Map<string, { index: number; child: Container; rank: number }[]>()
  for (const [index, child] of group.children.entries()) {
    const entity = (child as Container & { data?: { data?: Entity } }).data?.data
    const location = entity?.base?.location
    if (!location || !Number.isSafeInteger(location.x) || !Number.isSafeInteger(location.y)) continue
    const flat = entity.base.flags.has('Flat')
    const underAll = flat && entity.base.type === 'Scenery' && entity.scenery?.flags.has('UnderAll')
    const key = `${location.x},${location.y}`,
      entries = tiles.get(key) || []
    entries.push({ index, child, rank: underAll ? 0 : flat ? 1 : 2 })
    tiles.set(key, entries)
  }
  for (const entries of tiles.values()) {
    if (entries.length < 2 || entries.every(entry => entry.rank === entries[0]!.rank)) continue
    const ordered = [...entries].sort((a, b) => a.rank - b.rank)
    entries.forEach((entry, index) => {
      const expected = ordered[index]!.child,
        current = group.children[entry.index]!
      // Pixi's swap API invalidates cached render instructions without marking
      // depth sorting dirty again or moving unrelated children out of slots.
      if (current !== expected) group.swapChildren(current, expected)
    })
  }
}

export default class Scene {
  declare frameCount: number
  declare error: unknown
  declare frameRequest: number | undefined
  declare cursorPos: InstanceType<typeof Point3>
  declare mapReady: Promise<void>
  declare lightLayer: InstanceType<typeof LightLayer> | null
  declare roofLayer: InstanceType<typeof RoofLayer>

  declare customLoader: boolean
  declare gameEngine: GameEngine
  declare client: ClientEngine
  declare renderer: Renderer
  declare sectors: Map<String, Record<string, unknown>>
  declare canvas: HTMLCanvasElement
  declare stats: { lastFrameTime: number | null; lastUpdateTime: number | null }
  declare stopped: boolean
  declare pixi: Application<PixiAppRenderer>
  declare camera: Camera
  declare isometric: Isometric
  declare iso: Projector
  private activeMap?: GameMap
  private mapRoofs = new Map<GameMap, RoofLayer>()
  private renderedSectors = new WeakSet<Sector>()
  private renderedFloorSectors = new WeakSet<Sector>()
  private sectorFloorGroups = new WeakMap<Sector, Container>()
  private parkedFloorSectors: Sector[] = []
  private evictedSectorObjects = new WeakMap<Sector, Container[]>()
  private lastDualAmbientPair?: LightProjectionAmbient
  wallOcclusion: WallOcclusion | null = null
  private roofOcclusionContent: RoofOcclusionContent | null = null
  private roofOcclusionWorld: GameWorld | null = null
  private authorityObjectLighting = false
  private authoritativeAmbient = false
  private positionPresentationOwned = false
  private positionCameraAnchor: Readonly<{ mapId: string; location: readonly [number, number] }> | null = null

  /** An admitted ordered host replaces only the modern per-frame PC polling.
   * Rendering still applies the already-owned roof/wall presentation normally. */
  configurePositionPresentation(owned: boolean): void {
    if (typeof owned !== 'boolean') throw new Error('Invalid position presentation ownership')
    this.positionPresentationOwned = owned
    this.positionCameraAnchor = null
  }

  private capturedPresentationMap(mapId: string): GameMap {
    const map = this.activeMap,
      world = this.client.world
    if (
      !this.positionPresentationOwned ||
      !map ||
      map.id !== mapId ||
      this.client.map !== map ||
      !world ||
      this.gameEngine.world !== world ||
      map.world !== world ||
      world.maps.get(mapId) !== map
    )
      throw new Error('Captured position presentation map is not active and canonical')
    return map
  }

  refreshPositionRoof(mapId: string, location: readonly [number, number]): void {
    const map = this.capturedPresentationMap(mapId)
    const point = readPositionPresentationLocation(location),
      roof = this.roofLayer
    if (!roof || roof.map !== map || !roof.snapshot().native)
      throw new Error('Captured roof stage requires its admitted source profile')
    roof.refreshPosition(point)
    roof.updateVisibility(new Location(point[0], point[1]))
  }

  refreshPositionWall(mapId: string, location: readonly [number, number]): void {
    const map = this.capturedPresentationMap(mapId)
    const point = readPositionPresentationLocation(location),
      wall = this.wallOcclusion,
      roof = this.roofLayer
    if (!roof || roof.map !== map || !roof.snapshot().native)
      throw new Error('Captured wall stage lost its active source roof layer')
    if (!wall || wall.snapshot().mapId !== mapId || !wall.refresh(point))
      throw new Error('Captured wall stage requires its admitted active source profile')
    const state = wall.snapshot()
    if (state.error) throw new Error(state.error)
    // Wall FADE transitions can change roof coverage at the same LOCATION.
    if (this.roofLayer !== roof) throw new Error('Captured wall stage lost its active roof layer')
    roof.updateVisibility(new Location(point[0], point[1]))
  }

  /** Native0040E8E0 stores LOCATION globals. This is the corresponding captured
   * anchor state; it does not claim the native viewport moved immediately. */
  capturePositionCamera(mapId: string, location: readonly [number, number]): void {
    this.capturedPresentationMap(mapId)
    this.positionCameraAnchor = Object.freeze({ mapId, location: readPositionPresentationLocation(location) })
  }
  positionCameraAnchorSnapshot() {
    return this.positionCameraAnchor
  }

  /** Explicit modern viewport policy, separate from the native anchor setter. */
  centerViewportOnPositionAnchor(): void {
    const anchor = this.positionCameraAnchor
    if (!anchor) throw new Error('No captured position camera anchor')
    this.capturedPresentationMap(anchor.mapId)
    this.setCameraLocation(new Location(anchor.location[0], anchor.location[1]))
  }

  /** An admitted authority profile supplies the complete ordered mask union,
   * including SEC lights. Do not add a second legacy copy of those masks. */
  configureObjectLights(enabled: boolean, authoritativeAmbient = false): void {
    this.authorityObjectLighting = enabled
    this.authoritativeAmbient = enabled && authoritativeAmbient
  }

  /** Visual profiles belong to one world. Cached geometry may survive map
   * travel, but its transient roof state must not retain a retired world. */
  configureRoofOcclusion(content: RoofOcclusionContent | null, world: GameWorld): void {
    this.disposeRoofOcclusion()
    this.roofOcclusionContent = content
    this.roofOcclusionWorld = world
  }

  disposeRoofOcclusion(): void {
    for (const layer of this.mapRoofs?.values() || []) layer.dispose()
    this.mapRoofs?.clear()
    this.roofLayer = undefined!
    this.roofOcclusionContent = null
    this.roofOcclusionWorld = null
  }

  configureWallOcclusion(content: WallOcclusionContent | null, world: GameWorld): void {
    this.wallOcclusion?.dispose()
    this.wallOcclusion = content ? new WallOcclusion(this, content, world) : null
  }

  /** Explicit captured-location seam for a future ordered refresh host. The
   * current client calls it with committed PC pose before each rendered frame. */
  refreshWallOcclusion(location: Location | readonly [number, number]): void {
    this.wallOcclusion?.refresh(
      Array.isArray(location)
        ? (location as readonly [number, number])
        : [(location as Location).x, (location as Location).y],
    )
  }

  /**
   *
   * @param client
   */
  constructor(client: ClientEngine) {
    //super({ key: `default`})
    this.client = client
    this.gameEngine = client.gameEngine

    //this.renderToTexture = true
    this.customLoader = true
    this.sectors = new Map()
    this.stopped = true
    this.frameCount = 0
    this.error = null

    this.events.on(`Map:Loading`, this.onMapLoading, this)
    this.events.on(`Map:Loaded`, this.onMapLoaded, this)
    // this.gameEngine.events.on(`client.started`, super.start, this)

    this.events.on(`Sector:Loading`, this.onSectorLoading, this)
    this.events.on(`Sector:Loaded`, this.onSectorLoaded, this)

    //this.events.on('Map:NewEntity', this.onNewEntity, this)
    this.events.on('World:NewEntity', this.onNewDynamicEntity, this)

    //this.events.on('Player:Joined', this.onPlayerJoined, this)
    this.events.on(`Object:Click`, this.onObjectClick, this)
  }

  /**
   *
   * @returns {AssetLoader}
   */
  get assetLoader(): AssetLoader {
    return this.gameEngine.assetLoader
  }

  /**
   *
   * @returns {EventEmitter}
   */
  get events(): EventEmitter {
    return this.gameEngine.events
  }

  /**
   *
   * @param time
   * @param delta
   */
  update(time: number, delta: number) {
    //let pos = this.input.activePointer.positionToCamera(this.cameras.main)
    //this.iso.unproject(pos, this.cursorPos)
    /*if (!Utils.isUndefined(this.cameraControls)) {
      this.cameraControls.update(delta)
    }

    if (this.debugText) {
      let cam = this.cameras.main
      let cur = this.input.activePointer

      this.debugText.setValue([
        //`Cam: ${cam.scrollX}:${cam.scrollY}`,
        //`Cur: ${cur.x}:${cur.y}`,
        //`Pos: ${pos.x}:${pos.y}`,
        `Tile: ${Math.floor(this.cursorPos.x / 40)}:${Math.floor(
          this.cursorPos.y / 40
        )}`

        //`FPS: ${this.time.fps}`
      ])
    } else {
      this.debugText = this.client.guiManager.findWidget(`debugText`)
    }*/

    const player = this.client.player
    if (!this.positionPresentationOwned && player?.map === this.activeMap && player?.base?.location) {
      // Preserve the native presentation stage order. This frame-driven host
      // still differs from the original queued, captured-LOCATION dispatcher.
      this.roofLayer?.refreshPosition(player.base.location)
      this.refreshWallOcclusion(player.base.location)
    }
    this.renderer.update(time, delta)
  }

  /**
   *
   * @returns {Promise<void>}
   */
  async start() {
    if (!this.stopped) return
    this.stopped = false
    this.stats = {
      lastFrameTime: null,
      lastUpdateTime: null,
    }

    await this.renderer.start()

    const renderLoop = (timestamp: number) => {
      if (this.stopped) {
        this.renderer.stop()
        return
      }

      this.frameRequest = global.requestAnimationFrame(renderLoop)

      // Start a fresh clock after startup/resume; asset-loading or paused time
      // must not be counted as movement on the first frame.
      if (this.stats.lastFrameTime === null) {
        this.stats.lastFrameTime = timestamp
        this.stats.lastUpdateTime = timestamp
        return
      }
      const rawInterval = Math.max(0, timestamp - this.stats.lastUpdateTime!)
      const dt = Math.min(100, rawInterval)

      const frame = rendererProfile.startFrame()
      const span = rendererProfile.begin('renderer', 'Scene update')
      try {
        if (frame !== undefined) rendererProfile.counter('renderer', 'Frame interval', rawInterval, 'ms')
        this.update(timestamp, dt)
        this.stats.lastUpdateTime = timestamp
        this.stats.lastFrameTime = timestamp
        this.frameCount++
      } catch (error) {
        this.error = errorMessage(error)
        this.stop()
        this.client.onRuntimeError(error)
        return
      } finally {
        rendererProfile.end(span)
        rendererProfile.endFrame(frame)
      }
    }

    this.frameRequest = global.requestAnimationFrame(renderLoop)
  }

  stop() {
    this.stopped = true
    if (this.frameRequest) global.cancelAnimationFrame(this.frameRequest)
    this.renderer?.stop()
  }

  /**
   *
   */
  preload() {
    lll(`Preloading scene...`)

    //this.scene.loadAsset('tile', 'image', {texture: 'assets/tile.png'});

    this.events.emit(`Scene:Preloaded`)
  }

  /**
   *
   */
  async create(canvas: HTMLCanvasElement) {
    lll(`Creating scene...`)

    // This is used to set a game canvas-based offset for the 0, 0, 0 isometric coordinate - by default
    // this point would be at screen coordinates 0, 0 (top left) which is usually undesirable.
    this.canvas = canvas

    // let contextCreationConfig = {
    //   alpha: false,
    //   depth: true,
    //   antialias: true,
    //   premultipliedAlpha: true,
    //   stencil: true,
    //   preserveDrawingBuffer: false,
    //   failIfMajorPerformanceCaveat: false,
    //   powerPreference: `default`
    // }
    //
    // let myCustomContext = canvas.getContext(`webgl2`, contextCreationConfig)

    this.pixi = new PIXI.Application()
    await this.pixi.init({
      ...this.client.getWindowRect(),
      autoStart: false,
      canvas,
      backgroundAlpha: 0,
      preference: 'webgpu',
      gcActive: true,
      gcMaxUnusedTime: 10_000,
      gcFrequency: 4_000,
      resolution: window.devicePixelRatio || 1,
      resizeTo: window,
    })

    this.pixi.ticker.stop()

    // create the renderer
    this.renderer = new Renderer(this.client)
    await this.renderer.init()

    this.camera = new Camera(this.renderer.viewport)

    let stage = this.renderer.stage
    stage.eventMode = 'static'

    this.resizeViewport(this.pixi.screen.width, this.pixi.screen.height)
    this.pixi.renderer.on('resize', (width: number, height: number) => {
      this.resizeViewport(width, height)
    })

    //this.isoGroup = this.add.group()
    this.cursorPos = new Point3()
    this.isometric = new Isometric(this, Isometric.ISOMETRIC)

    /*
    this.lights.enable().setAmbientColor(0x333333)

    let light = this.lights
      .addLight(180, 80, 200)
      .setColor(0xffffff)
      .setIntensity(20)

    this.input.on(`pointermove`, function(pointer) {
      light.x = pointer.worldX
      light.y = pointer.worldY
    })*/

    await this.loadAssets()
    this.events.emit(`Scene:Created`)
  }

  /**
   *
   * @param key
   * @param type
   * @param options
   * @param target
   * @returns {Promise<Object>}
   */
  async loadAsset(
    key: string,
    type: string,
    options: Record<string, unknown>,
    target?: AssetTarget | null,
  ): Promise<AssetDescriptor | null> {
    return this.client.loadAsset(key, type, options, target)
  }

  /**
   *
   * @returns {Promise<void>}
   */
  async loadAssets() {
    // The regional converter supplies individually addressed ground atlases.
    // Older map packages preload their aggregate Tile sheet here.
    if (this.client.options.regionalGroundAtlases === true) return
    //this.setCameraShader('gamma')
    //this.setCameraShader(ShaderTest2)

    let tiles = new Sprite(this)

    let dataUrl = AGate.getDataPath(`Gfx/2D`)
    await tiles.loadSpritesheet(`tiles`, {
      texture: `${dataUrl}/Tile/tiles.png`,
      data: `${dataUrl}/Tile/tiles.json`,
    })
  }

  /**
   *
   * @param map
   */
  onMapLoading(map: GameMap) {
    lll(`Scene: onMapLoading`)
  }

  /**
   *
   * @param map
   */
  onMapLoaded(map: GameMap) {
    lll(`Scene: onMapLoaded`)

    //
    let center = this.iso.projectXY({
      x: (map.width * 40) / 2,
      z: 0,
      y: (map.height * 40) / 2,
    })

    //this.player = this.add.sprite(center.x, center.y, 'pointer');
    //this.player.setDepth(1);

    if (this.client.deferMapAttachment || (this.client.map && this.client.map !== map)) return
    this.setCameraLocation(map.getCenterLocation())

    this.mapReady = this.addMap(map)
  }

  /**
   *
   * @param sector
   * @returns {Promise<void>}
   */
  onSectorLoading(sector: Sector) {}

  /**
   *
   * @param sector
   * @returns {Promise<void>}
   */
  onSectorLoaded(sector: Sector) {
    // Atlas readiness is awaited by addSector, rather than fire-and-forget
    // EventEmitter callbacks while the world is still loading.
  }

  /**
   *
   *
   * @param entity
   * @returns {Promise<void>}
   */
  async onNewEntity(entity: Entity) {
    if (entity.base?.type === 'Trap') return []
    const sprites: Promise<unknown>[] = []
    let visualComponent = entity.visual
    if (visualComponent) {
      let visualClasses = visualComponent.classes

      for (let className of ['current']) {
        if (className.charAt(0) === '_') {
          // TODO: Hack. Use function to check if prop is private
          continue
        }

        let visualClass = visualClasses[className] || visualClasses.normal
        if (!visualClass) continue
        if (GfxPathBuilder.build(visualClass).includes('undefined')) continue
        if (visualClass.sprite) {
          sprites.push(visualClass.sprite.whenReady())
          continue
        }

        let sprite = new Sprite(this)
        sprite.setData(entity)
        visualClass.sprite = sprite

        const initial = sprite.load(visualClass)
        // Both the original and later callers follow the latest version. An
        // obsolete initial load may resolve before its replacement is ready.
        sprites.push(
          initial.then(
            () => sprite.whenReady(),
            () => sprite.whenReady(),
          ),
        )

        //lll(`loaded visual`, entity.base.type)
      }
    }

    return Promise.all(sprites)
  }

  /**
   *
   * @param pointer
   * @param gameObject
   */
  onObjectClick(gameObject: Record<string, unknown>) {
    // Selection must not mutate the source art with the old debug tint.
    //gameObject.setPipeline(ShaderTest)
  }

  /**
   *
   * @param player
   * @param map
   * @returns {Promise<void>}
   */
  async onNewDynamicEntity(entity: Entity) {
    if (this.client.deferMapAttachment || (entity.map && this.client.map && entity.map !== this.client.map)) return
    await this.onNewEntity(entity)
    if (this.client.stopped) return

    // const {location} = entity.base
    // const sector = entity.world.getSector(location.sectorX, location.sectorY)
    //
    // const resources = this.getSectorResources(sector.id)

    this.addEntity(entity, this.renderer.stage)

    //this.sortGroup(map.rootGroup)
  }

  /**
   *
   * @param location
   */
  setCameraLocation(location: Location) {
    let center = location.worldToScreen()
    //center.x += cam.width / 2;
    //center.y += cam.height / 2;

    //cam.setSize(800, 800)
    //cam.setViewport(-50000, -50000, 100000, 100000)

    this.renderer.stage.moveCenter(center.x, center.y)
  }

  /**
   *
   * @param width
   * @param height
   */
  resizeViewport(width: number, height: number) {
    this.renderer?.viewport?.resize(width, height)
  }

  /**
   *
   * @param name
   */
  setCameraShader(name: string) {
    let shader = this.renderer.getShader(name)
    if (!shader) {
      return false
    }

    //pipeline.setFloat1('brightPassThreshold', 0.1)

    this.renderer.bindShader(shader)
  }

  /**
   *
   * @param tiles
   */
  highlightTiles(tiles: Array<{ x: number; y: number }>) {
    return
  }

  /**
   *
   * @param parent
   * @returns {Container}
   */
  newGroup(parent?: Container) {
    if (!parent) {
      parent = this.renderer.stage
    }

    let container = new PIXI.Container()
    container.sortableChildren = true
    //container.interactive = true
    parent!.addChild(container)

    return container
  }

  /**
   *
   * @param group
   */
  sortGroup(group: Container) {
    if (!sourceOrderedGroups.has(group)) {
      const depthSort = group.sortChildren
      // Pixi may re-sort after any later zIndex change. Apply source tile order
      // after every such sort, not only during the initial map insertion.
      group.sortChildren = function () {
        depthSort.call(this)
        sortSameTileFlatObjects(this)
      }
      sourceOrderedGroups.add(group)
    }
    group.sortChildren()
  }

  /**
   *
   * @param map
   * @param target
   */
  async addMap(map: GameMap) {
    lll(`Placing to scene: ${map.path}`)
    this.mapRoofs ||= new Map()
    this.renderedSectors ||= new WeakSet()
    if (this.activeMap && this.activeMap !== map) this.retireMap(this.activeMap, this.client.player)
    const preserveDualAmbient =
      this.activeMap === map && this.lightLayer?.dualAmbient ? this.lastDualAmbientPair : undefined
    if (this.lightLayer) this.lightLayer.destroy()
    this.lightLayer = null
    this.activeMap = map
    if (!map.rootGroup || map.rootGroup.destroyed) {
      map.rootGroup = this.newGroup()
      map.litGroup = this.newGroup(map.rootGroup)
      map.tileGroup = this.newGroup(map.litGroup)
      map.objectGroup = this.newGroup(map.litGroup)
      if (
        this.roofOcclusionContent &&
        (this.roofOcclusionWorld !== map.world ||
          this.client.world !== map.world ||
          this.gameEngine.world !== map.world)
      )
        throw new Error('Roof occlusion world expired')
      this.mapRoofs.set(map, new RoofLayer(this, map, this.roofOcclusionContent))
    } else this.renderer.stage.addChild(map.rootGroup)
    map.rootGroup.visible = true
    map.rootGroup.eventMode = 'passive'
    if (!this.mapRoofs.has(map)) {
      this.mapRoofs.set(map, new RoofLayer(this, map, this.roofOcclusionContent))
    }
    this.roofLayer = this.mapRoofs.get(map)!
    this.roofLayer.lastLocation = null

    let sectors = map.getActiveSectors()

    this.renderedFloorSectors ||= new WeakSet()
    this.sectorFloorGroups ||= new WeakMap()
    this.parkedFloorSectors ||= []
    this.evictedSectorObjects ||= new WeakMap()
    const MAX_PARKED_FLOOR_SECTORS = 36
    const activeSet = new Set(sectors)
    const isStreamedMap =
      (map as unknown as { isOverlandStreamed?: () => boolean }).isOverlandStreamed?.() === true ||
      map.width * map.height > 256
    const allLoaded = (map as unknown as { loadedSectors?: Map<string, Sector> }).loadedSectors
    let evictedFloor = false
    if (allLoaded) {
      for (const loaded of allLoaded.values()) {
        if (!activeSet.has(loaded)) {
          if (this.renderedFloorSectors.has(loaded)) {
            const floorGroup = this.sectorFloorGroups.get(loaded)
            if (floorGroup && !floorGroup.destroyed && floorGroup.parent) {
              floorGroup.removeFromParent()
              evictedFloor = true
            }
            if (!this.parkedFloorSectors.includes(loaded)) {
              this.parkedFloorSectors.push(loaded)
            }
          }
          if (
            isStreamedMap &&
            this.renderedSectors.has(loaded) &&
            !this.evictedSectorObjects.has(loaded) &&
            map.objectGroup
          ) {
            const detached: Container[] = []
            for (const ent of loaded.entities.values()) {
              if (ent === this.client.player) continue
              ;(ent as unknown as { __sectorEvicted?: boolean }).__sectorEvicted = true
              const iso = (ent.visual?.classes?.current?.sprite ?? ent.visual?.classes?.normal?.sprite)?.iso
              if (iso && !iso.destroyed && iso.parent === map.objectGroup) {
                iso.removeFromParent()
                detached.push(iso)
              }
            }
            this.evictedSectorObjects.set(loaded, detached)
          }
        }
      }
      while (this.parkedFloorSectors.length > MAX_PARKED_FLOOR_SECTORS) {
        const oldest = this.parkedFloorSectors.shift()!
        if (activeSet.has(oldest)) continue
        if (this.renderedFloorSectors.has(oldest)) {
          this.sectorFloorGroups.get(oldest)?.destroy({ children: true })
          this.sectorFloorGroups.delete(oldest)
          this.renderedFloorSectors.delete(oldest)
          oldest.inspectTiles((tile: unknown) => {
            if (tile && typeof tile === 'object' && 'sprite' in tile) {
              delete (tile as { sprite?: unknown }).sprite
            }
          })
          evictedFloor = true
        }
      }
    }
    if (evictedFloor) {
      this.roofLayer.clearFloorGround()
      for (const active of sectors) {
        if (this.renderedFloorSectors.has(active)) {
          const fg = this.sectorFloorGroups.get(active)
          if (fg && !fg.destroyed && fg.parent === map.tileGroup) {
            this.roofLayer.registerSectorFloorGround(active as unknown as RoofSector)
          }
        }
      }
    }
    let sortGroups = []
    let needsObjectSort = false
    const unrenderedSectors = sectors.filter(sector => !this.renderedSectors.has(sector))
    if (unrenderedSectors.length > 1) {
      // Pre-warm entity artwork across all 9 new sectors concurrently so addSector attaches from warm cache.
      await Promise.all(
        unrenderedSectors.flatMap(sector =>
          Array.from(sector.entities.values()).map(entity => {
            if (
              entity.ground === false ||
              (entity.scriptOff ?? entity.base.flags.has('Off')) ||
              entity.base.flags.has('Destroyed') ||
              (entity.ground !== true && entity.base.flags.hasAny(['Inventory']))
            )
              return undefined
            return this.onNewEntity(entity)
          }),
        ),
      )
    }
    for (let sector of sectors) {
      const parkedIdx = this.parkedFloorSectors.indexOf(sector)
      if (parkedIdx !== -1) this.parkedFloorSectors.splice(parkedIdx, 1)
      if (this.renderedSectors.has(sector)) {
        if (this.renderedFloorSectors.has(sector)) {
          const existingFloor = this.sectorFloorGroups.get(sector)
          if (existingFloor && !existingFloor.destroyed) {
            if (!existingFloor.parent) {
              map.tileGroup.addChild(existingFloor)
              this.roofLayer.registerSectorFloorGround(sector as unknown as RoofSector)
            }
          } else {
            this.renderedFloorSectors.delete(sector)
          }
        }
        if (!this.renderedFloorSectors.has(sector)) {
          const rebuilt = await this.addSectorFloorTiles(sector, map.tileGroup)
          const existingRes = this.sectors.get(sector.id)
          if (existingRes && rebuilt) existingRes.tileGroup = rebuilt
          this.roofLayer.registerSectorFloorGround(sector as unknown as RoofSector)
          this.renderedFloorSectors.add(sector)
        }
        for (const ent of sector.entities.values()) {
          if ((ent as unknown as { __sectorEvicted?: boolean }).__sectorEvicted) {
            ;(ent as unknown as { __sectorEvicted?: boolean }).__sectorEvicted = false
          }
        }
        const parked = this.evictedSectorObjects.get(sector)
        if (parked && map.objectGroup) {
          for (const iso of parked) {
            if (!iso.destroyed && !iso.parent) {
              map.objectGroup.addChild(iso)
              needsObjectSort = true
            }
          }
          this.evictedSectorObjects.delete(sector)
        }
        continue
      }
      await this.addSector(sector, map.tileGroup, map.objectGroup, true)
      await this.roofLayer.addSector(sector as unknown as RoofSector)
      this.renderedSectors.add(sector)
      this.renderedFloorSectors.add(sector)
      needsObjectSort = true
      sortGroups.push((sector as ClientSector).staticGroup)
    }
    if (needsObjectSort && map.objectGroup) {
      this.sortGroup(map.objectGroup)
    }
    await this.addMapLighting(map, sectors)
    if (!this.lightLayer && preserveDualAmbient && this.authorityObjectLighting && this.authoritativeAmbient) {
      this.ensureObjectLightLayer(map, preserveDualAmbient)
    }
    this.wallOcclusion?.activate(map)
    const gcAfterLoad = (this.pixi?.renderer as unknown as { gc?: { maxUnusedTime: number; run?: () => void } })?.gc
    if (gcAfterLoad && typeof gcAfterLoad.run === 'function') {
      gcAfterLoad.run()
    }

    /*for (let col = 0; col < map.height; col++) {
      for (let row = 0; row < map.width; row++) {
        let sector = map.sectors[col][row]

        if (sector) {
          this.addSector(sector, map.rootGroup)
          sortGroups.push((sector as ClientSector).staticGroup)
        }
      }
    }*/

    //sortGroups(sortGroups)

    // map.rootGroup = rootGroup
  }

  /** Retain cached geometry and shared atlas textures for a later visit. */
  retireMap(map: GameMap, player?: Entity): void {
    this.renderer.clearViewportCulling()
    this.wallOcclusion?.reset()
    player?.visual?.classes.current?.sprite?.iso.removeFromParent()
    if (this.lightLayer) this.lightLayer.destroy()
    this.lightLayer = null
    this.lastDualAmbientPair = undefined
    if (map.tileGroup && !map.tileGroup.destroyed) {
      for (const child of [...map.tileGroup.children]) {
        child.destroy({ children: true })
      }
    }
    this.mapRoofs.get(map)?.clearFloorGround()
    const loadedSectors = (map as unknown as { loadedSectors?: Map<string, Sector> }).loadedSectors
    if (loadedSectors) {
      const retiredSet = new Set(loadedSectors.values())
      this.parkedFloorSectors = (this.parkedFloorSectors || []).filter(s => !retiredSet.has(s))
      for (const sector of retiredSet) {
        this.sectorFloorGroups?.get(sector)?.destroy({ children: true })
        this.sectorFloorGroups?.delete(sector)
        this.renderedFloorSectors?.delete(sector)
        sector.inspectTiles((tile: unknown) => {
          if (tile && typeof tile === 'object' && 'sprite' in tile) {
            delete (tile as { sprite?: unknown }).sprite
          }
        })
      }
    }
    if (map.rootGroup) {
      map.rootGroup.visible = false
      map.rootGroup.eventMode = 'none'
      map.rootGroup.removeFromParent()
    }
    if (this.activeMap === map) this.activeMap = undefined
    const gc = (this.pixi?.renderer as unknown as { gc?: { maxUnusedTime: number; run?: () => void } })?.gc
    if (gc && typeof gc.run === 'function') {
      const prev = gc.maxUnusedTime
      gc.maxUnusedTime = 0
      try {
        gc.run()
      } finally {
        gc.maxUnusedTime = prev
      }
    }
  }

  async addMapLighting(map: GameMap, sectors: Sector[]) {
    // Source schemes arrive as a resolved authoritative pair. No local table,
    // calendar or invented constant fallback is used while that frame loads.
    if (this.authoritativeAmbient) return
    // Only use recovered, verified constant ambient data. Older archives have
    // neither valid Light ART descriptors nor an ambient scheme.
    const lighting = map.lighting as { constant?: boolean; outdoor: unknown; indoor: unknown } | null
    if (lighting?.constant !== true) return
    const environments = new Set<boolean | undefined>()
    for (const sector of sectors) {
      sector.inspectTiles((input: unknown) => {
        const tile = input as RenderedTile & { end?: { category?: string } }
        if (!tile?.type || (tile.type === 'Tile' && tile.end?.category === 'BlackYall')) return
        environments.add(tile.outdoor)
      })
    }
    // One filter can model one ambient environment. Mixed maps need separate
    // indoor/outdoor light buffers; leave them unlit rather than tinting them
    // with the wrong ambient or guessing which roof/wall they belong to.
    if (environments.size !== 1 || ![true, false].includes([...environments][0]!)) return
    const ambient = lightRGB(environments.has(true) ? lighting.outdoor : lighting.indoor)
    const outdoor = lightRGB(lighting.outdoor)
    this.lightLayer?.destroy()
    this.lightLayer = new LightLayer({
      renderer: this.pixi.renderer,
      viewport: this.renderer.viewport,
      target: map.tileGroup,
      ambient,
    })
    const [r, g, b] = outdoor
    this.roofLayer.container.tint = (r << 16) | (g << 8) | b
    for (const { entity, sprite } of this.roofLayer.objects.values()) {
      this.applyEntityLighting(entity, sprite)
    }
    if (this.authorityObjectLighting) return
    for (const sector of sectors) {
      for (const light of (sector.lights || []) as unknown as MapLight[]) {
        if (light.resource?.type !== 'Light') {
          this.lightLayer.skip(light, 'Missing recovered original Light ART descriptor')
          continue
        }
        if (light.flags) {
          this.lightLayer.skip(light, 'Unsupported static light flags')
          continue
        }
        const mask = new Sprite(this)
        await mask.load(light.resource)
        this.lightLayer.addLight(light, mask.iso.texture)
        mask.iso.destroy()
      }
    }
  }

  /** Source maps may have no converted constant Map.lighting. Attach the
   * dual environment renderer only from the validated active projection. */
  ensureObjectLightLayer(map: GameMap, pair: LightProjectionAmbient): LightLayer {
    if (!this.authorityObjectLighting || !this.authoritativeAmbient || this.activeMap !== map || !map.tileGroup)
      throw new Error('Authoritative ambient map context is unavailable')
    if (this.lightLayer?.dualAmbient) return this.lightLayer
    const targets = map.tileGroup.children.flatMap(group => [...createFloorLightRuns(group)])
    const indoor = ambientRGB(pair.indoor),
      outdoor = ambientRGB(pair.outdoor)
    this.lightLayer?.destroy()
    this.lightLayer = null
    const layer = new LightLayer({
      renderer: this.pixi.renderer,
      viewport: this.renderer.viewport,
      ambient: outdoor,
      indoorAmbient: indoor,
    })
    try {
      for (const run of targets)
        if (run.outdoor !== undefined) layer.addTarget(run.target, run.outdoor ? 'outdoor' : 'indoor')
      layer.addOutdoorAmbientTarget(this.roofLayer.container)
      this.lightLayer = layer
      this.lastDualAmbientPair = pair
      for (const { entity, sprite } of this.roofLayer.objects.values()) this.applyEntityLighting(entity, sprite)
      layer.update()
      return layer
    } catch (error) {
      this.lightLayer = null
      layer.destroy()
      throw error
    }
  }

  private objectLightEnvironment(entity: Entity): LightEnvironment {
    const map = this.activeMap,
      location = entity.base.location
    if (!map || entity.map !== map) throw new Error('Object lighting requires the active ground map')
    const tile = map.getTile(location.x, location.y)
    if (typeof tile?.outdoor !== 'boolean') throw new Error('Object lighting requires a known ground tile environment')
    return tile.outdoor ? 'outdoor' : 'indoor'
  }

  applyEntityLighting(entity: Entity, sprite: Sprite) {
    // Unlit and original blend effects bypass illumination while remaining in
    // the same depth-sorted object container, so walls can still cover them.
    const blends = Array.from(entity.visual?.render?.flags || [])
    if (
      this.lightLayer &&
      !entity.base.flags.hasAny(['DontLight']) &&
      !blends.some(flag => ['BlendAdd', 'BlendMul', 'BlendSub'].includes(flag))
    ) {
      const selected = this.lightLayer.dualAmbient ? () => this.objectLightEnvironment(entity) : 'outdoor'
      if (String(entity.base.type) === 'Wall') {
        this.lightLayer.addTarget(sprite.iso, selected)
      } else {
        this.lightLayer.addSampledTarget(sprite.iso, () => objectLightPosition(entity, sprite), selected)
      }
    }
  }

  /**
   *
   * @param sector
   * @param resources
   */
  setSectorResource(sector: Sector, resources: Record<string, unknown>) {
    this.sectors.set(sector.id, resources)
  }

  /**
   *
   * @param id
   * @returns {Object}
   */
  getSectorResources(id: string): Record<string, unknown> | undefined {
    return this.sectors.get(id)
  }

  /**
   *
   * @param sector
   * @param target
   */
  private async addSectorFloorTiles(sector: Sector, target: Container) {
    if (!sector.tiles) return
    const tileGroup = this.newGroup(target)
    const offset = new Vec2(0, Sector.TileHeightHalf - 1)
    const entries: Array<{ tile: RenderedTile; sprite: Sprite; key: string }> = []
    const uniqueReps: Array<{ tile: RenderedTile; sprite: Sprite }> = []
    const seenKeys = new Set<string>()
    for (let y = 0; y < Sector.Height; y++) {
      for (let x = 0; x < Sector.Width; x++) {
        const tile = sector.getTile(x, y) as unknown as RenderedTile | undefined
        if (!tile || !tile.type) continue
        const sprite = new Sprite(this, 'original-ground')
        tile.sprite = sprite
        const tileRec = tile as unknown as Record<string, unknown>
        const key =
          typeof tileRec.resource === 'string'
            ? tileRec.resource
            : `${String(tileRec.type)}:${JSON.stringify(tileRec.start)}:${JSON.stringify(tileRec.end)}`
        entries.push({ tile, sprite, key })
        if (!seenKeys.has(key)) {
          seenKeys.add(key)
          uniqueReps.push({ tile, sprite })
        }
      }
    }
    // Warm each unique floor tile atlas ONCE concurrently so Sprite.createSpritesheet
    // builds exactly one GPU texture per unique tile art, then bind all 4,096 tiles from cache.
    await Promise.all(uniqueReps.map(({ tile, sprite }) => sprite.load(tile as unknown as Record<string, unknown>)))
    const repSet = new Set(uniqueReps.map(r => r.sprite))
    await Promise.all(
      entries
        .filter(e => !repSet.has(e.sprite))
        .map(({ tile, sprite }) => sprite.load(tile as unknown as Record<string, unknown>)),
    )
    for (const { tile, sprite } of entries) {
      this.addSprite(
        sprite,
        tileGroup,
        tile.location.x * Sector.TileWidthHalf,
        tile.location.y * Sector.TileWidthHalf,
        0,
        offset,
      )
      sprite.setData(tile)
    }
    Sprite.markStaticSectorFloorGroup(tileGroup)
    this.sectorFloorGroups ||= new WeakMap()
    this.sectorFloorGroups.set(sector, tileGroup)
    return tileGroup
  }

  async addSector(sector: Sector, target: Container, objectGroup: Container, deferSort = false) {
    if (!sector.tiles) {
      lll(`Invalid sector`)
      return
    }

    const tileGroup = await this.addSectorFloorTiles(sector, target)

    if (sector.lights && this.client.options.standaloneMode !== true) {
      for (let light of sector.lights as unknown as MapLight[]) {
        this.addLight(light, this)
      }
    }

    // Add static objects
    const staticGroup = objectGroup || this.newGroup(target)
    //target.add(this.staticGroup);

    const entities = Array.from(sector.entities.values())
    await Promise.all(
      entities.map(entity => {
        if (
          entity.ground === false ||
          (entity.scriptOff ?? entity.base.flags.has('Off')) ||
          entity.base.flags.has('Destroyed') ||
          (entity.ground !== true && entity.base.flags.hasAny(['Inventory']))
        )
          return
        return this.onNewEntity(entity)
      }),
    )
    // A doorway and its portal may have identical depth. The original draws
    // the wall first. Reorder only those same-tile slots, preserving unrelated
    // source order and letting the normal depth sort handle different rows.
    const doorwaySlots = new Map<string, number[]>()
    entities.forEach((entity, index) => {
      if (!['Wall', 'Portal'].includes(String(entity.base.type))) return
      const { x, y } = entity.base.location
      const key = `${x},${y}`
      if (!doorwaySlots.has(key)) doorwaySlots.set(key, [])
      doorwaySlots.get(key)!.push(index)
    })
    for (const slots of doorwaySlots.values()) {
      const ordered = slots
        .map(index => entities[index])
        .sort((a, b) => Number(String(a.base.type) === 'Portal') - Number(String(b.base.type) === 'Portal'))
      slots.forEach((index, i) => {
        entities[index] = ordered[i]
      })
    }
    // Load atlases concurrently, then insert in source order. Pixi preserves
    // insertion order for equal depths; network/disk timing must not decide
    // whether a wall or its decoration is drawn first.
    for (const entity of entities) await this.addEntity(entity, staticGroup, true)

    // Sort objects
    //target.scene.sortGroup(this.staticGroup);

    if (!deferSort) {
      this.sortGroup(staticGroup)
    }

    this.setSectorResource(sector, {
      tileGroup,
      staticGroup,
    })
  }

  /**
   *
   * @param entity
   * @param target
   */
  async addEntity(entity: Entity, target: Container, preloaded = false) {
    const activeMap = this.client.map,
      originalWorld = this.client.world,
      manager = entity.manager,
      allocation = manager.captureEntityAllocation(entity),
      originalBase = entity.base,
      originalVisual = entity.visual,
      originalMap = entity.map
    const current = () =>
      allocation.isCurrent() &&
      entity.manager === manager &&
      entity.base === originalBase &&
      entity.visual === originalVisual &&
      entity.map === originalMap &&
      this.client.world === originalWorld &&
      this.client.map === activeMap &&
      !this.client.stopped &&
      !target.destroyed
    // Inventory objects carry the owner's world location. They are retained in
    // the ECS, but their ground graphics must not be displayed on the floor.
    const excluded = () =>
      entity.ground === false ||
      (entity.scriptOff ?? entity.base.flags.has('Off')) ||
      entity.base.flags.has('Destroyed') ||
      (entity.ground !== true && entity.base.flags.has('Inventory'))
    if (excluded()) return
    const existingPreloadedSprite =
      preloaded ? (entity.visual?.classes?.current?.sprite ?? entity.visual?.classes?.normal?.sprite) : undefined
    if (!existingPreloadedSprite || !existingPreloadedSprite.artworkReady || existingPreloadedSprite.loading) {
      await this.onNewEntity(entity)
    }
    // A newer authoritative lifecycle can arrive while artwork is loading.
    if (!current() || excluded()) return
    if (entity.map && this.client.map && entity.map !== this.client.map) return

    let baseComponent = entity.base
    let location = baseComponent.location

    let visualComponent = entity.visual
    if (!visualComponent || !visualComponent.classes) {
      return
    }

    let visualClass = visualComponent.classes.current
    if (visualClass === undefined) {
      visualClass = visualComponent.classes.normal
    }

    if (visualClass === undefined) {
      lll(`No visual`, entity)
      return
    }

    let sprite = visualClass.sprite

    if (sprite === undefined || sprite === null) {
      lll(`No sprite`, entity)
      return
    }

    // A replacement can start in a microtask between onNewEntity's resolution
    // and this continuation. Rejoin it before reading type or inserting pixels.
    if (!sprite.artworkReady || sprite.loading) {
      for (;;) {
        if (!(await sprite.whenReady())) return
        if (
          !current() ||
          excluded() ||
          (visualComponent.classes.current !== visualClass && visualComponent.classes.normal !== visualClass) ||
          visualClass.sprite !== sprite
        )
          return
        if (sprite.artworkReady) break
      }
    } else if (
      !current() ||
      excluded() ||
      (visualComponent.classes.current !== visualClass && visualComponent.classes.normal !== visualClass) ||
      visualClass.sprite !== sprite
    ) {
      return
    }
    if (sprite.iso.destroyed) return
    let offset = baseComponent.offset
    let x = location.x * Sector.TileHeight
    let y = location.y * Sector.TileHeight

    if (sprite.type === Gfx.Types.Wall) {
      //lll('entity offset', offset)
      switch (
        sprite.stage // Counter clockwise
      ) {
        case `NorthEast`:
          // South east, indoor (Up right)
          //x += 20; //(Sector.TileWidth / 2) - 1
          y -= Sector.TileWidthHalf //(Sector.TileHeight / 2)
          //x -= 1
          break
        case `SouthEast`:
          // South west, outdoor
          //x -= 20;
          //offset.y -= 40;
          break
        case `SouthWest`:
          // South east, outdoor (Down left)
          //offset.x -= 20;
          //offset.y -= 20;
          break

        case `NorthWest`:
          // South west, indoor (Up left)
          x -= Sector.TileWidthHalf //(Sector.TileWidth / 2) + 1
          //y -= 1
          //y -= 20; //(Sector.TileHeight / 2)
          break
      }
    } else if (sprite.type === Gfx.Types.Portal) {
      switch (
        sprite.meta.side // Counter clockwise
      ) {
        case 1:
          // South east, indoor (Up right)
          //x += 40; //(Sector.TileWidth / 2) - 1
          y -= Sector.TileHeight //(Sector.TileHeight / 2)
          break
        case 3:
          // South west, outdoor
          //x -= 20;
          //y -= 40;
          break
        case 5:
          // South east, outdoor (Down left)
          //x -= 20;
          //y -= 20;
          break

        case 7:
          // South west, indoor (Up left)
          x -= Sector.TileHeight //(Sector.TileWidth / 2) + 1
          //y -= 20; //(Sector.TileHeight / 2)
          break
      }
    } else {
    }

    this.addSprite(sprite, target, x, y, 0 /*position.y / 64 + position.x*/, offset)
    if (!current() || sprite.iso.destroyed) {
      if (!sprite.iso.destroyed && sprite.iso.parent === target) sprite.iso.removeFromParent()
      return
    }
    sprite.setData(entity)
    if (this.roofLayer) this.roofLayer.trackEntity(entity, sprite)

    // Process render components
    let renderComponent = visualComponent.render
    if (renderComponent) {
      // The legacy converter stores opacity as an unsigned byte.
      if (typeof renderComponent.alpha === 'number' && Number.isFinite(renderComponent.alpha)) {
        sprite.iso.alpha = Math.max(0, Math.min(255, renderComponent.alpha)) / 255
      }

      // Process render flags
      if (renderComponent.flags) {
        //lll('render flags', renderComponent)
        let flags = renderComponent.flags

        for (let flag of flags) {
          switch (flag) {
            case `BlendAdd`:
            case `BlendMul`:
              sprite.setBlendMode(flag)
              break
          }
        }
      }
    }
    if (this.lightLayer) this.applyEntityLighting(entity, sprite)

    let lightComponent = visualComponent.light
    if (lightComponent) {
      if (lightComponent.color) {
        //sprite.setTint(color);

        entity.light = this.addLight(lightComponent, this, baseComponent.location)
      }
    }

    if (
      this.client.options.standaloneMode !== true &&
      (sprite.type === Gfx.Types.Critter || sprite.type === Gfx.Types.UniqueNpc)
    ) {
      let shader = this.renderer.getShader('GlowFilter')
      if (shader) {
        // shader.uniforms.thickness = 4
        // shader.uniforms.shadowDirection = [0.4, 0.5];
        // shader.uniforms.floorY = 129
        shader.padding = 50
      }

      sprite.setFilter(shader)
    }
  }

  /**
   *
   * @param sprite
   * @param target
   * @param x
   * @param y
   * @param z
   * @param offset
   */
  addSprite(sprite: Sprite, target: Container, x: number, y: number, z: number = 0, offset: Point2Like | null = null) {
    // lll('adding sprite to scene')

    sprite.addToScene(target, x, y, z, offset)
  }

  /**
   *
   * @param light
   * @param target
   * @param location
   */
  addLight(
    light: { location?: Location; offset?: Point2Like; color?: string | number },
    target: object,
    location: Location | null | undefined = null,
  ) {
    if (!location) {
      location = light.location
    }

    if (!location) {
      lle(`wrong light`)
      return null
    }

    let pos = this.isometric.projector.unprojectAbsolute({
      x: location.x,
      y: location.y,
    })

    if (light.offset) {
      pos.x += light.offset.x
      pos.y += light.offset.y
    }

    let color = Scene.stringToColor(light.color as string)

    let resultLight = new Light()
    //let light2 = this.lights.addLight(pos.x, pos.y, 200, 0xffffff, 200.0)

    //resultLight.instance =light2
    //light2.setIntensity(1.5)
    //light2.setColor(color)

    //lll(`light`, resultLight, location, pos)
    return resultLight
  }

  remotePartyLayer?: Container
  vfx?: SpellVfxManager
  weatherOverlay?: WeatherAtmosphereOverlay

  ensureVfx(): SpellVfxManager | null {
    const parent = this.client?.map?.rootGroup ?? this.renderer?.viewport
    if (!parent || parent.destroyed) return null
    if (!this.vfx || this.vfx.container.destroyed) {
      this.vfx = new SpellVfxManager(parent)
    } else if (this.vfx.container.parent !== parent) {
      parent.addChild(this.vfx.container)
    }
    return this.vfx
  }

  ensureWeatherOverlay(): WeatherAtmosphereOverlay | null {
    const stage = this.pixi?.stage
    if (!stage || stage.destroyed) return null
    if (!this.weatherOverlay || this.weatherOverlay.mesh.destroyed) {
      this.weatherOverlay = new WeatherAtmosphereOverlay(stage)
    }
    return this.weatherOverlay
  }
  readonly remotePartyAvatars = new Map<string, Container>()

  disposeRemotePartyAvatars(): void {
    for (const container of this.remotePartyAvatars.values()) {
      container.parent?.removeChild(container)
      container.destroy({ children: true })
    }
    this.remotePartyAvatars.clear()
    if (this.remotePartyLayer) {
      this.remotePartyLayer.parent?.removeChild(this.remotePartyLayer)
      this.remotePartyLayer.destroy({ children: true })
      this.remotePartyLayer = undefined
    }
  }

  syncRemotePartyAvatars(
    partyActors: readonly {
      readonly actorId: string
      readonly displayName: string
      readonly mapId: string
      readonly location: readonly [number, number]
      readonly hp: number
      readonly maxHp: number
      readonly prowling: boolean
      readonly alive: boolean
    }[],
    localActorId: string,
    currentMapId: string,
    onSelectActor?: (
      actorId: string,
      displayName: string,
      hp: number,
      maxHp: number,
      location: readonly [number, number],
    ) => void,
  ): void {
    const parent = this.client?.map?.rootGroup ?? this.pixi?.stage
    if (!parent || parent.destroyed) return
    if (!this.remotePartyLayer || this.remotePartyLayer.destroyed) {
      this.remotePartyLayer = new PIXI.Container()
      this.remotePartyLayer.zIndex = 9500
      parent.addChild(this.remotePartyLayer)
    } else if (this.remotePartyLayer.parent !== parent) {
      parent.addChild(this.remotePartyLayer)
    }

    const activeIds = new Set<string>()
    for (const member of partyActors) {
      if (member.actorId === localActorId || member.mapId !== currentMapId) continue
      activeIds.add(member.actorId)
      const projected = this.iso.projectXY({
        x: member.location[0] * 40,
        z: 0,
        y: member.location[1] * 40,
      })
      let avatar = this.remotePartyAvatars.get(member.actorId)
      if (!avatar || avatar.destroyed) {
        avatar = new PIXI.Container()
        avatar.eventMode = 'static'
        avatar.cursor = 'pointer'
        const token = new PIXI.Graphics()
        token.label = 'token'
        const hpBar = new PIXI.Graphics()
        hpBar.label = 'hpBar'
        const label = new PIXI.Text({
          text: member.displayName,
          style: { fontFamily: 'Georgia, serif', fontSize: 12, fill: 0xf4e4c1, stroke: { color: 0x1b120b, width: 3 } },
        })
        label.label = 'name'
        label.anchor.set(0.5, 1)
        label.position.set(0, -28)
        avatar.addChild(token, hpBar, label)
        avatar.on('pointertap', () => {
          onSelectActor?.(member.actorId, member.displayName, member.hp, member.maxHp, member.location)
        })
        this.remotePartyLayer.addChild(avatar)
        this.remotePartyAvatars.set(member.actorId, avatar)
      }
      avatar.position.set(projected.x, projected.y)
      avatar.alpha = member.prowling ? 0.45 : 1
      const avatarCache = avatar as Container & { _lastAlive?: boolean; _lastHpBarW?: number }
      const token = avatar.getChildByLabel('token') as InstanceType<typeof PIXI.Graphics> | null
      if (token && avatarCache._lastAlive !== member.alive) {
        avatarCache._lastAlive = member.alive
        token.clear()
        token
          .poly([0, -20, 14, -6, 0, 8, -14, -6])
          .fill({ color: member.alive ? 0x2c6eb5 : 0x5c2020, alpha: 0.9 })
          .stroke({ color: 0xd4af37, width: 2 })
      }
      const hpBar = avatar.getChildByLabel('hpBar') as InstanceType<typeof PIXI.Graphics> | null
      if (hpBar) {
        const pct = Math.max(0, Math.min(1, member.maxHp > 0 ? member.hp / member.maxHp : 0))
        const barW = Math.round(30 * pct)
        if (avatarCache._lastHpBarW !== barW) {
          avatarCache._lastHpBarW = barW
          hpBar.clear()
          hpBar.rect(-16, -25, 32, 4).fill({ color: 0x1a120d })
          hpBar.rect(-15, -24, barW, 2).fill({ color: pct > 0.35 ? 0x4ca64c : 0xc0392b })
        }
      }
      const label = avatar.getChildByLabel('name') as InstanceType<typeof PIXI.Text> | null
      if (label && label.text !== member.displayName) label.text = member.displayName
    }

    for (const [id, avatar] of this.remotePartyAvatars) {
      if (!activeIds.has(id)) {
        avatar.parent?.removeChild(avatar)
        avatar.destroy({ children: true })
        this.remotePartyAvatars.delete(id)
      }
    }
  }

  /**
   *
   * @param groups
   */
  sortGroups(groups: Parameters<Projector['topologicalSort']>[0]) {
    this.iso.topologicalSort(groups)
  }

  static stringToColor(value: string): number | undefined {
    if (value.startsWith(`rgba`) || value.startsWith(`rgb`)) {
      let text = value.substring(value.indexOf(`(`) + 1, value.indexOf(`)`) - 1)
      let values = text.split(`,`)

      let r = Utils.parseInt(values[0])
      let g = Utils.parseInt(values[1])
      let b = Utils.parseInt(values[2])
      let a = values.length > 3 ? Utils.parseInt(values[3]) : 255

      //console.log(r, g, b, a);

      return 0 //Phaser.Display.Color.GetColor32(r, g, b, a)

      /*var result = (/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?))?\s*\)$/).exec(rgb.toLowerCase());

      if (result)
      {
        var r = parseInt(result[1], 10);
        var g = parseInt(result[2], 10);
        var b = parseInt(result[3], 10);
        var a = (result[4] !== undefined) ? parseFloat(result[4]) : 1;

        color.setTo(r, g, b, a * 255);
      }*/
    }
  }
}
