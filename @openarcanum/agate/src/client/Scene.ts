import type { Application, Container, Renderer as PixiAppRenderer, Texture } from 'pixi.js'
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
import { DynamicShadowLayer } from './render/DynamicShadowLayer'
import { SteampunkParticleLayer } from './render/SteampunkParticleLayer'
import { WaterReflectionDecalLayer } from './render/WaterReflectionDecalLayer'
import { LightOcclusionGrid } from './render/LightOcclusionGrid'
import {
  CLIENT_PRESENTATION_ENHANCED,
  resolveClientPresentationProfile,
  type ClientPresentationProfile,
} from '../shared/ModernizationProfiles'
import {
  WeatherAtmosphereOverlay,
  type AtmospherePhaseKind,
  type AtmosphereWeatherKind,
} from './render/WeatherAtmosphereShader'
import { invalidateWorldPropAtlasOverride } from './WorldPropAtlasRuntime'
import { GroundTileAtlasManager, SectorFloorMesh, type InstancedGroundTelemetry } from './render/InstancedGroundFloor'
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

export interface SceneBreakdownSnapshot {
  readonly totalNodes: number
  readonly activeNodes: number
  readonly culledNodes: number
  readonly disabledNodes: number
  readonly tileGroupChildren: number
  readonly instancedSectorCount: number
  readonly instancedTileCount: number
  readonly objectGroupChildren: number
  readonly roofCellCount: number
  readonly roofSpriteCount: number
  readonly activeFilterContainers: number
  readonly activeFiltersTotal: number
}

export interface FrameTimingSnapshot {
  readonly samples: number
  readonly meanMs: number
  readonly p50Ms: number
  readonly p95Ms: number
  readonly approxFps: number
}

const hookedGpuObjects = new WeakSet<object>()

function enableOptionalWebGpuTimestampQuery(): void {
  if (typeof navigator === 'undefined' || !navigator.gpu || hookedGpuObjects.has(navigator.gpu)) return
  const gpu = navigator.gpu
  const origRequestAdapter = gpu.requestAdapter.bind(gpu)
  hookedGpuObjects.add(gpu)
  gpu.requestAdapter = async (options?: GPURequestAdapterOptions): Promise<GPUAdapter | null> => {
    const adapter = await origRequestAdapter(options)
    if (adapter && !hookedGpuObjects.has(adapter) && adapter.features.has('timestamp-query')) {
      const origRequestDevice = adapter.requestDevice.bind(adapter)
      hookedGpuObjects.add(adapter)
      adapter.requestDevice = (descriptor?: GPUDeviceDescriptor): Promise<GPUDevice> => {
        const features = new Set<GPUFeatureName>(descriptor?.requiredFeatures ?? [])
        features.add('timestamp-query')
        return origRequestDevice({ ...descriptor, requiredFeatures: [...features] })
      }
    }
    return adapter
  }
}

export default class Scene {
  declare frameCount: number
  currentProfileFrameId: number | undefined = undefined
  private readonly frameIntervalRing = new Float64Array(120)
  private frameIntervalWriteIndex = 0
  private frameIntervalSampleCount = 0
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
  declare sectors: Map<string, Record<string, unknown>>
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
  private sectorFloorMeshes = new WeakMap<Sector, SectorFloorMesh>()
  private groundAtlasManager: GroundTileAtlasManager | null = null
  private parkedFloorSectors: Sector[] = []
  private evictedSectorObjects = new WeakMap<Sector, Container[]>()
  private pendingPostRenderTextureGc = false
  private mapLoadEpoch = 0
  private lastDualAmbientPair?: LightProjectionAmbient
  wallOcclusion: WallOcclusion | null = null
  private roofOcclusionContent: RoofOcclusionContent | null = null
  private roofOcclusionWorld: GameWorld | null = null
  private authorityObjectLighting = false
  private authoritativeAmbient = false
  private dynamicWorldLighting = false
  private lightingPreset: 'enhanced' | 'classic' = 'enhanced'
  private clientPresentationProfile: ClientPresentationProfile = CLIENT_PRESENTATION_ENHANCED
  private dynamicShadowLayer: DynamicShadowLayer | null = null
  private waterReflectionLayer: WaterReflectionDecalLayer | null = null
  private steampunkParticleLayer: SteampunkParticleLayer | null = null
  private currentHeroAptitude = 0
  private lightOcclusionGrid: LightOcclusionGrid | null = null
  private emissiveBloomContainer: Container | null = null
  private lastLightFlickerMs = 0
  private currentWorldHour = 10
  private currentWorldMinute = 0
  private currentWorldWeather: AtmosphereWeatherKind = 'clear'
  private currentWorldUnderground = false
  private currentTorchActive = false
  private heroPresenceLight: Light | null = null
  private lastHeroLightEnabled: boolean | null = null
  private lastHeroLightTorch = false
  private lastHeroLightX = Number.NaN
  private lastHeroLightY = Number.NaN
  private readonly culledEnhancedEntities: Entity[] = []
  private lastWorldClockLightingKey = ''
  private cachedRadialLightTexture: Texture | null = null
  private cachedBloomOrbTexture: Texture | null = null
  private dynamicLights: Array<{
    readonly handle: Light
    readonly mode: 'outdoor' | 'indoor' | 'night-lamp' | 'always-on'
    readonly flickerMode: 'fire' | 'gas-lamp' | 'steady'
    readonly phaseSeed: number
    readonly baseRgb: readonly [number, number, number]
    readonly dark: boolean
    readonly flameSprite?: Sprite
    readonly bloomSprite?: InstanceType<typeof PIXI.Sprite>
    readonly location: readonly [number, number]
    readonly offset: readonly [number, number]
    enabled: boolean
    lastR?: number
    lastG?: number
    lastB?: number
  }> = []
  private transientLights: Array<{
    readonly handle: Light
    readonly bloomSprite?: InstanceType<typeof PIXI.Sprite>
    readonly baseRgb: readonly [number, number, number]
    readonly location: readonly [number, number]
    readonly offset: readonly [number, number]
    readonly startedAtMs: number
    readonly durationMs: number
  }> = []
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
    this.updateEnhancedVisualEffects(time)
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
      this.currentProfileFrameId = frame
      if (rawInterval > 0 && rawInterval < 1000) {
        this.frameIntervalRing[this.frameIntervalWriteIndex] = rawInterval
        this.frameIntervalWriteIndex = (this.frameIntervalWriteIndex + 1) % this.frameIntervalRing.length
        if (this.frameIntervalSampleCount < this.frameIntervalRing.length) {
          this.frameIntervalSampleCount += 1
        }
      }
      const span = rendererProfile.begin('renderer', 'Scene update')
      try {
        if (frame !== undefined) rendererProfile.counter('renderer', 'Frame interval', rawInterval, 'ms')
        const pixiGc = this.pendingPostRenderTextureGc
          ? (this.pixi?.renderer as unknown as { gc?: { now?: number; maxUnusedTime: number; run?: () => void } })?.gc
          : undefined
        const prevGcNow = typeof pixiGc?.now === 'number' ? pixiGc.now : 0
        this.update(timestamp, dt)
        if (this.pendingPostRenderTextureGc) {
          const curGcNow = typeof pixiGc?.now === 'number' ? pixiGc.now : 0
          const frameGapMs = curGcNow - prevGcNow
          if (!pixiGc || typeof pixiGc.run !== 'function') {
            this.pendingPostRenderTextureGc = false
          } else if (prevGcNow <= 0 || frameGapMs > 4) {
            this.pendingPostRenderTextureGc = false
            const prevMaxUnused = pixiGc.maxUnusedTime
            // Active textures rendered in `this.update()` were stamped with `_gcLastUsed = curGcNow`,
            // whereas unreferenced textures from the evicted region have `_gcLastUsed <= prevGcNow`.
            // Midpoint cutoff keeps 100% of current-frame textures alive while evicting stale region pages.
            const renderElapsedMs = Math.max(0, performance.now() - curGcNow)
            pixiGc.maxUnusedTime = prevGcNow > 0 ? renderElapsedMs + frameGapMs * 0.5 : renderElapsedMs + 16
            try {
              pixiGc.run()
            } finally {
              pixiGc.maxUnusedTime = prevMaxUnused
            }
          }
        }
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
        this.currentProfileFrameId = undefined
      }
    }

    this.frameRequest = global.requestAnimationFrame(renderLoop)
  }

  stop() {
    this.stopped = true
    if (this.frameRequest) global.cancelAnimationFrame(this.frameRequest)
    this.groundAtlasManager?.dispose()
    this.groundAtlasManager = null
    this.renderer?.stop()
  }

  useInstancedGroundFloor(): boolean {
    return this.client?.options?.regionalGroundAtlases === true && this.client?.options?.instancedGroundMesh !== false
  }

  getSectorFloorMesh(sector: Sector): SectorFloorMesh | undefined {
    return this.sectorFloorMeshes?.get(sector)
  }

  hasInstancedSectorFloor(sector: Sector): boolean {
    const floorMesh = this.sectorFloorMeshes?.get(sector)
    return Boolean(floorMesh && !floorMesh.container.destroyed && floorMesh.container.parent)
  }

  getInstancedSectorTileCount(sector: Sector): number {
    return this.sectorFloorMeshes?.get(sector)?.renderedTileCount ?? 0
  }

  getFrameTimingSnapshot(): FrameTimingSnapshot {
    const count = this.frameIntervalSampleCount
    if (count === 0) {
      return { samples: 0, meanMs: 0, p50Ms: 0, p95Ms: 0, approxFps: 0 }
    }
    const slice = Array.from(this.frameIntervalRing.subarray(0, count)).sort((a, b) => a - b)
    const sum = slice.reduce((acc, v) => acc + v, 0)
    const meanMs = sum / count
    const p50Ms = slice[Math.min(count - 1, Math.floor(count * 0.5))]!
    const p95Ms = slice[Math.min(count - 1, Math.floor(count * 0.95))]!
    return {
      samples: count,
      meanMs: Number(meanMs.toFixed(3)),
      p50Ms: Number(p50Ms.toFixed(3)),
      p95Ms: Number(p95Ms.toFixed(3)),
      approxFps: meanMs > 0 ? Number((1000 / meanMs).toFixed(1)) : 0,
    }
  }

  collectSceneBreakdown(): SceneBreakdownSnapshot {
    let totalNodes = 0
    let activeNodes = 0
    let culledNodes = 0
    let activeFilterContainers = 0
    let activeFiltersTotal = 0
    const walk = (node: Container | null | undefined, parentVisible: boolean, parentCulled: boolean): void => {
      if (!node || node.destroyed) return
      totalNodes += 1
      const selfEnabled = parentVisible && node.visible !== false && node.renderable !== false
      const isCulled = selfEnabled && (parentCulled || node.culled === true)
      const isVisible = selfEnabled && !isCulled
      if (isVisible) activeNodes += 1
      else if (isCulled) culledNodes += 1
      const filters = node.filters
      if (isVisible && filters) {
        const len = Array.isArray(filters) ? filters.length : 1
        if (len > 0) {
          activeFilterContainers += 1
          activeFiltersTotal += len
        }
      }
      const children = node.children
      if (Array.isArray(children)) {
        for (let i = 0; i < children.length; i += 1) {
          walk(children[i] as Container, selfEnabled, isCulled)
        }
      }
    }
    walk(this.pixi?.stage, true, false)
    const map = this.activeMap
    let instancedSectorCount = 0
    let instancedTileCount = 0
    if (map && typeof map.getActiveSectors === 'function') {
      for (const sector of map.getActiveSectors()) {
        if (this.hasInstancedSectorFloor(sector)) {
          instancedSectorCount += 1
          instancedTileCount += this.getInstancedSectorTileCount(sector)
        }
      }
    }
    return {
      totalNodes,
      activeNodes,
      culledNodes,
      disabledNodes: Math.max(0, totalNodes - activeNodes - culledNodes),
      tileGroupChildren: map?.tileGroup?.children?.length ?? 0,
      instancedSectorCount,
      instancedTileCount,
      objectGroupChildren: map?.objectGroup?.children?.length ?? 0,
      roofCellCount: this.roofLayer?.cells?.size ?? 0,
      roofSpriteCount: this.roofLayer?.objects?.size ?? 0,
      activeFilterContainers,
      activeFiltersTotal,
    }
  }

  getGroundAtlasTelemetry(): InstancedGroundTelemetry | null {
    return this.groundAtlasManager?.getTelemetry() ?? null
  }

  invalidateEditorTileArtwork(resourcePath: string): void {
    this.groundAtlasManager?.invalidateModTileOverride(resourcePath)
    invalidateWorldPropAtlasOverride(resourcePath)
  }

  syncInstancedGroundLighting(): void {
    if (!this.groundAtlasManager) return
    const layer = this.lightLayer
    if (!layer || layer.destroyed) {
      this.groundAtlasManager.syncLighting(null)
      return
    }
    this.groundAtlasManager.syncLighting({
      mode: layer.dualAmbient ? 2 : 1,
      screenWidth: layer.texture.width,
      screenHeight: layer.texture.height,
      outdoorSource: layer.texture.source,
      indoorSource: (layer.indoorTexture ?? layer.texture).source,
    })
  }

  pickInstancedGroundTile(worldX: number, worldY: number): { data: { data: RenderedTile } } | null {
    if (!this.useInstancedGroundFloor()) return null
    const map = this.activeMap
    if (!map || !Number.isFinite(worldX) || !Number.isFinite(worldY)) return null
    const gx = Math.round(worldX / 80 + worldY / 40)
    const gy = Math.round(worldY / 40 - worldX / 80)
    if (gx < 0 || gy < 0) return null
    const sx = Math.floor(gx / Sector.Width)
    const sy = Math.floor(gy / Sector.Height)
    const sector = map.sectors?.get(sx, sy)
    if (!sector || !this.renderedFloorSectors?.has(sector)) return null
    const floorMesh = this.sectorFloorMeshes?.get(sector)
    if (!floorMesh || floorMesh.container.destroyed || !floorMesh.container.parent) return null
    const lx = gx - sx * Sector.Width
    const ly = gy - sy * Sector.Height
    if (floorMesh.isLocalTileHiddenByRoof(lx, ly)) return null
    const tile = sector.getTile(lx, ly) as unknown as RenderedTile | undefined
    if (!tile || !tile.type) return null
    return { data: { data: tile } }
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

    enableOptionalWebGpuTimestampQuery()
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

    const stage = this.renderer.stage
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

    const tiles = new Sprite(this)

    const dataUrl = AGate.getDataPath(`Gfx/2D`)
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
    const center = this.iso.projectXY({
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
    const visualComponent = entity.visual
    if (visualComponent) {
      const visualClasses = visualComponent.classes

      for (const className of ['current']) {
        if (className.charAt(0) === '_') {
          // TODO: Hack. Use function to check if prop is private
          continue
        }

        const visualClass = visualClasses[className] || visualClasses.normal
        if (!visualClass) continue
        if (GfxPathBuilder.build(visualClass).includes('undefined')) continue
        if (visualClass.sprite) {
          sprites.push(visualClass.sprite.whenReady())
          continue
        }

        const sprite = new Sprite(this)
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
    const center = location.worldToScreen()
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
    const shader = this.renderer.getShader(name)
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

    const container = new PIXI.Container()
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
    const loadMapSpan = rendererProfile.begin('lifecycle', 'Load map')
    try {
      return await this.addMapInternal(map)
    } finally {
      rendererProfile.end(loadMapSpan)
    }
  }

  private async addMapInternal(map: GameMap) {
    lll(`Placing to scene: ${map.path}`)
    this.mapRoofs ||= new Map()
    this.renderedSectors ||= new WeakSet()
    if (this.activeMap && this.activeMap !== map) {
      this.editorBrushTextureCache.clear()
      this.retireMap(this.activeMap, this.client.player)
    }
    const preserveDualAmbient =
      this.activeMap === map && this.lightLayer?.dualAmbient ? this.lastDualAmbientPair : undefined
    if (this.lightLayer) this.lightLayer.destroy()
    this.lightLayer = null
    this.heroPresenceLight = null
    this.lastHeroLightEnabled = null
    this.lastHeroLightX = Number.NaN
    this.lastHeroLightY = Number.NaN
    this.culledEnhancedEntities.length = 0
    this.dynamicLights = []
    this.transientLights = []
    this.clearEmissiveBloomSprites()
    this.dynamicWorldLighting = false
    this.lastWorldClockLightingKey = ''
    this.activeMap = map
    if (!map.rootGroup || map.rootGroup.destroyed) {
      map.rootGroup = this.newGroup()
      map.litGroup = this.newGroup(map.rootGroup)
      map.tileGroup = this.newGroup(map.litGroup)
      if (!this.waterReflectionLayer || this.waterReflectionLayer.container.destroyed) {
        this.waterReflectionLayer?.destroy()
        this.waterReflectionLayer = new WaterReflectionDecalLayer()
      }
      this.waterReflectionLayer.setEnabled(
        this.clientPresentationProfile.waterReflections && !this.authoritativeAmbient,
      )
      map.litGroup.addChild(this.waterReflectionLayer.container)
      if (!this.dynamicShadowLayer || this.dynamicShadowLayer.container.destroyed) {
        this.dynamicShadowLayer = new DynamicShadowLayer()
      }
      this.dynamicShadowLayer.setEnabled(this.lightingPreset === 'enhanced' && !this.authoritativeAmbient)
      map.litGroup.addChild(this.dynamicShadowLayer.container)
      map.objectGroup = this.newGroup(map.litGroup)
      if (!this.steampunkParticleLayer || this.steampunkParticleLayer.container.destroyed) {
        this.steampunkParticleLayer?.destroy()
        this.steampunkParticleLayer = new SteampunkParticleLayer()
      }
      this.steampunkParticleLayer.setEnabled(
        this.clientPresentationProfile.steampunkParticles && !this.authoritativeAmbient,
      )
      map.litGroup.addChild(this.steampunkParticleLayer.container)
      if (!this.emissiveBloomContainer || this.emissiveBloomContainer.destroyed) {
        this.emissiveBloomContainer = new PIXI.Container()
        this.emissiveBloomContainer.label = 'emissive-hdr-bloom'
        this.emissiveBloomContainer.eventMode = 'none'
        this.emissiveBloomContainer.interactiveChildren = false
      }
      this.emissiveBloomContainer.visible = this.lightingPreset === 'enhanced' && !this.authoritativeAmbient
      map.litGroup.addChild(this.emissiveBloomContainer)
      if (
        this.roofOcclusionContent &&
        (this.roofOcclusionWorld !== map.world ||
          this.client.world !== map.world ||
          this.gameEngine.world !== map.world)
      )
        throw new Error('Roof occlusion world expired')
      this.mapRoofs.set(map, new RoofLayer(this, map, this.roofOcclusionContent))
    } else {
      this.renderer.stage.addChild(map.rootGroup)
      if (map.litGroup && !map.litGroup.destroyed) {
        const objIdx = map.objectGroup ? map.litGroup.children.indexOf(map.objectGroup) : -1
        if (this.waterReflectionLayer && !this.waterReflectionLayer.container.destroyed) {
          this.waterReflectionLayer.setEnabled(
            this.clientPresentationProfile.waterReflections && !this.authoritativeAmbient,
          )
          if (this.waterReflectionLayer.container.parent !== map.litGroup) {
            if (objIdx >= 0) map.litGroup.addChildAt(this.waterReflectionLayer.container, objIdx)
            else map.litGroup.addChild(this.waterReflectionLayer.container)
          }
        }
        if (this.dynamicShadowLayer && !this.dynamicShadowLayer.container.destroyed) {
          this.dynamicShadowLayer.setEnabled(this.lightingPreset === 'enhanced' && !this.authoritativeAmbient)
          if (this.dynamicShadowLayer.container.parent !== map.litGroup) {
            const curObjIdx = map.objectGroup ? map.litGroup.children.indexOf(map.objectGroup) : -1
            if (curObjIdx >= 0) map.litGroup.addChildAt(this.dynamicShadowLayer.container, curObjIdx)
            else map.litGroup.addChild(this.dynamicShadowLayer.container)
          }
        }
        if (this.steampunkParticleLayer && !this.steampunkParticleLayer.container.destroyed) {
          this.steampunkParticleLayer.setEnabled(
            this.clientPresentationProfile.steampunkParticles && !this.authoritativeAmbient,
          )
          if (this.steampunkParticleLayer.container.parent !== map.litGroup) {
            map.litGroup.addChild(this.steampunkParticleLayer.container)
          }
        }
        if (this.emissiveBloomContainer && !this.emissiveBloomContainer.destroyed) {
          this.emissiveBloomContainer.visible = this.lightingPreset === 'enhanced' && !this.authoritativeAmbient
          if (this.emissiveBloomContainer.parent !== map.litGroup) {
            map.litGroup.addChild(this.emissiveBloomContainer)
          }
        }
      }
    }
    map.rootGroup.visible = true
    map.rootGroup.eventMode = 'passive'
    if (!this.mapRoofs.has(map)) {
      this.mapRoofs.set(map, new RoofLayer(this, map, this.roofOcclusionContent))
    }
    this.roofLayer = this.mapRoofs.get(map)!
    this.roofLayer.lastLocation = null
    const loadEpoch = ++this.mapLoadEpoch

    const sectors = map.getActiveSectors()

    this.renderedFloorSectors ||= new WeakSet()
    this.sectorFloorGroups ||= new WeakMap()
    this.parkedFloorSectors ||= []
    this.evictedSectorObjects ||= new WeakMap()
    const activeSet = new Set(sectors)
    const isStreamedMap =
      (map as unknown as { isOverlandStreamed?: () => boolean }).isOverlandStreamed?.() === true ||
      map.width * map.height > 256
    const MAX_PARKED_FLOOR_SECTORS = isStreamedMap ? 9 : 36
    const allLoaded = (map as unknown as { loadedSectors?: Map<string, Sector> }).loadedSectors
    let evictedFloor = false
    let evictedStreamedSector = false
    if (allLoaded) {
      for (const loaded of allLoaded.values()) {
        if (!activeSet.has(loaded)) {
          if (this.renderedFloorSectors.has(loaded)) {
            const floorGroup = this.sectorFloorGroups.get(loaded)
            if (floorGroup && !floorGroup.destroyed && floorGroup.parent) {
              floorGroup.removeFromParent()
              this.sectorFloorMeshes?.get(loaded)?.park()
              evictedFloor = true
            }
            if (!this.parkedFloorSectors.includes(loaded)) {
              this.parkedFloorSectors.push(loaded)
            }
          }
          if (isStreamedMap) {
            if (this.roofLayer.evictSector(loaded as unknown as RoofSector, this.client.player?.id)) {
              evictedStreamedSector = true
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
              if (
                ent === this.client.player ||
                (ent as unknown as { __clientFollowerControlled?: boolean }).__clientFollowerControlled === true
              )
                continue
              ;(ent as unknown as { __sectorEvicted?: boolean }).__sectorEvicted = true
              const iso = (ent.visual?.classes?.current?.sprite ?? ent.visual?.classes?.normal?.sprite)?.iso
              if (iso && !iso.destroyed && iso.parent === map.objectGroup) {
                iso.removeFromParent()
                detached.push(iso)
              }
            }
            this.evictedSectorObjects.set(loaded, detached)
            evictedStreamedSector = true
          }
        }
      }
      while (this.parkedFloorSectors.length > MAX_PARKED_FLOOR_SECTORS) {
        const oldest = this.parkedFloorSectors.shift()!
        if (activeSet.has(oldest)) continue
        if (this.renderedFloorSectors.has(oldest)) {
          this.sectorFloorMeshes?.get(oldest)?.destroy()
          this.sectorFloorMeshes?.delete(oldest)
          const oldGroup = this.sectorFloorGroups.get(oldest)
          if (oldGroup && !oldGroup.destroyed) oldGroup.destroy({ children: true })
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
    const sortGroups = []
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
    for (const sector of sectors) {
      const parkedIdx = this.parkedFloorSectors.indexOf(sector)
      if (parkedIdx !== -1) this.parkedFloorSectors.splice(parkedIdx, 1)
      if (this.renderedSectors.has(sector)) {
        if (this.renderedFloorSectors.has(sector)) {
          const existingFloor = this.sectorFloorGroups.get(sector)
          if (existingFloor && !existingFloor.destroyed) {
            if (!existingFloor.parent) {
              const floorMesh = this.sectorFloorMeshes?.get(sector)
              await floorMesh?.unpark()
              if (this.stopped || this.mapLoadEpoch !== loadEpoch) return
              if (!existingFloor.destroyed && (!floorMesh || (!floorMesh.isDestroyed && !floorMesh.isParked))) {
                map.tileGroup.addChild(existingFloor)
                this.roofLayer.registerSectorFloorGround(sector as unknown as RoofSector)
              }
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
        if (!this.roofLayer.hasLoadedSector(sector as unknown as RoofSector)) {
          await this.roofLayer.addSector(sector as unknown as RoofSector)
        }
        for (const ent of sector.entities.values()) {
          if ((ent as unknown as { __sectorEvicted?: boolean }).__sectorEvicted) {
            ;(ent as unknown as { __sectorEvicted?: boolean }).__sectorEvicted = false
          }
          if (
            ent.ground !== false &&
            !(ent.scriptOff ?? ent.base.flags.has('Off')) &&
            !ent.base.flags.has('Destroyed') &&
            (ent.ground === true || !ent.base.flags.hasAny(['Inventory']))
          ) {
            const spr = ent.visual?.classes?.current?.sprite ?? ent.visual?.classes?.normal?.sprite
            if (spr && !spr.iso.destroyed) {
              this.roofLayer.trackEntity(ent, spr)
            }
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
    if (this.stopped || this.mapLoadEpoch !== loadEpoch) return
    this.wallOcclusion?.activate(map)
    this.groundAtlasManager?.pruneUnusedFacadeSheets()
    if (evictedStreamedSector) {
      // Defer aggressive texture GC until after the first rendered frame of the new region so
      // newly loaded region textures are touched by prerender() and NOT double-uploaded.
      this.pendingPostRenderTextureGc = true
    } else {
      const gcAfterLoad = (this.pixi?.renderer as unknown as { gc?: { run?: () => void } })?.gc
      if (gcAfterLoad && typeof gcAfterLoad.run === 'function') {
        gcAfterLoad.run()
      }
    }
    // Keep frustum-culled nodes separate from disabledNodes so MicroProfiler's
    // shadowed-disabled-geometry detector flags only genuinely hidden/retained nodes.
    const breakdown = this.collectSceneBreakdown()
    this.renderer?.recordSceneInventory?.({
      totalNodes: breakdown.totalNodes,
      activeNodes: breakdown.activeNodes,
      disabledNodes: breakdown.disabledNodes,
    })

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
    this.heroPresenceLight = null
    this.lastHeroLightEnabled = null
    this.lastHeroLightX = Number.NaN
    this.lastHeroLightY = Number.NaN
    this.culledEnhancedEntities.length = 0
    this.dynamicLights = []
    this.transientLights = []
    this.clearEmissiveBloomSprites()
    this.dynamicShadowLayer?.clear()
    this.waterReflectionLayer?.clear()
    this.steampunkParticleLayer?.clear()
    this.lightOcclusionGrid?.clearCache()
    this.dynamicWorldLighting = false
    this.lastWorldClockLightingKey = ''
    this.lastDualAmbientPair = undefined
    this.groundAtlasManager?.syncLighting(null)
    const loadedSectors = (map as unknown as { loadedSectors?: Map<string, Sector> }).loadedSectors
    if (loadedSectors) {
      const retiredSet = new Set(loadedSectors.values())
      this.parkedFloorSectors = (this.parkedFloorSectors || []).filter(s => !retiredSet.has(s))
      for (const sector of retiredSet) {
        this.sectorFloorMeshes?.get(sector)?.destroy()
        this.sectorFloorMeshes?.delete(sector)
        const retiredGroup = this.sectorFloorGroups?.get(sector)
        if (retiredGroup && !retiredGroup.destroyed) retiredGroup.destroy({ children: true })
        this.sectorFloorGroups?.delete(sector)
        this.renderedFloorSectors?.delete(sector)
        sector.inspectTiles((tile: unknown) => {
          if (tile && typeof tile === 'object' && 'sprite' in tile) {
            delete (tile as { sprite?: unknown }).sprite
          }
        })
      }
    }
    if (map.tileGroup && !map.tileGroup.destroyed) {
      for (const child of [...map.tileGroup.children]) {
        child.destroy({ children: true })
      }
    }
    this.groundAtlasManager?.pruneUnusedFacadeSheets()
    this.mapRoofs.get(map)?.clearFloorGround()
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
    if (lighting?.constant !== true) {
      await this.setupDynamicWorldLighting(map, sectors)
      return
    }
    const environments = new Set<boolean | undefined>()
    for (const sector of sectors) {
      sector.inspectTiles((input: unknown) => {
        const tile = input as RenderedTile & { end?: { category?: string } }
        if (!tile?.type || (tile.type === 'Tile' && tile.end?.category === 'BlackYall')) return
        environments.add(tile.outdoor)
      })
    }
    // One filter can model one ambient environment. Mixed maps need separate
    // indoor/outdoor light buffers; use dual-ambient dynamic lighting when the map
    // declares a retail light scheme, otherwise preserve strict legacy behavior.
    if (environments.size !== 1 || ![true, false].includes([...environments][0]!)) {
      const hasLightScheme = Boolean((map as unknown as { mapInfo?: { lightScheme?: number } }).mapInfo?.lightScheme)
      if (hasLightScheme) {
        await this.setupDynamicWorldLighting(map, sectors)
      }
      return
    }
    const ambient = lightRGB(environments.has(true) ? lighting.outdoor : lighting.indoor)
    const outdoor = lightRGB(lighting.outdoor)
    this.lightLayer?.destroy()
    this.lightLayer = new LightLayer({
      renderer: this.pixi.renderer,
      viewport: this.renderer.viewport,
      ...(this.useInstancedGroundFloor() ? {} : { target: map.tileGroup }),
      ambient,
    })
    this.syncInstancedGroundLighting()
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
    const instancedFloor = this.useInstancedGroundFloor()
    const targets = instancedFloor ? [] : map.tileGroup.children.flatMap(group => [...createFloorLightRuns(group)])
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
      // 3. Subtle hero night-readability / torch presence light so player & immediate nearby NPCs
    // remain crisp and readable even in unlit wilderness on OLED/Mini-LED HDR monitors.
      if (!this.authoritativeAmbient) {
        const radialTex = this.getRadialLightTexture()
        const pLoc = this.client.player?.base?.location
        if (radialTex && pLoc && Number.isFinite(pLoc.x) && Number.isFinite(pLoc.y)) {
          const heroNight = this.currentWorldUnderground || this.currentWorldHour >= 19 || this.currentWorldHour < 6
          const heroRgb: readonly [number, number, number] = this.currentTorchActive
            ? [238, 192, 124]
            : [58, 62, 74]
          try {
            this.heroPresenceLight = layer.createLight(
              {
                location: [pLoc.x, pLoc.y],
                offset: [0, 0],
                rgb: [...heroRgb],
                enabled: heroNight && (this.currentTorchActive || this.lightingPreset === 'enhanced'),
                dark: false,
              },
              radialTex,
              { x: 224, y: 112 },
            )
          } catch {
            this.heroPresenceLight = null
          }
        }
      }

    layer.update()
      this.syncInstancedGroundLighting()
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
    if (!map || entity.map !== map) {
      if (this.dynamicWorldLighting && !this.authoritativeAmbient) return 'outdoor'
      throw new Error('Object lighting requires the active ground map')
    }
    const tile = map.getTile(location.x, location.y)
    if (typeof tile?.outdoor !== 'boolean') {
      if (this.dynamicWorldLighting && !this.authoritativeAmbient) return 'outdoor'
      throw new Error('Object lighting requires a known ground tile environment')
    }
    return tile.outdoor ? 'outdoor' : 'indoor'
  }

  /**
   * Retail Arcanum 1.0.7.4 `Rules/Lighting Default.mes` 24-hour ambient color table
   * with smooth per-minute linear interpolation and subtle weather modulation.
   */
  private evaluateRetailAmbientRgb(
    hour: number,
    minute: number,
    isUnderground: boolean,
    weather: AtmosphereWeatherKind,
  ): {
    readonly outdoor: readonly [number, number, number]
    readonly indoor: readonly [number, number, number]
  } {
    if (isUnderground) {
      const floor = this.lightingPreset === 'enhanced' ? ([96, 100, 116] as const) : ([78, 82, 98] as const)
      return {
        outdoor: floor,
        indoor: floor,
      }
    }
    // Retail Arcanum 1.0.7.4 Rules/Lighting Default.mes keyframes; in 'enhanced' mode,
    // lift the CRT-era night floor slightly ((74,80,98) -> (92,98,116)) and extend golden dusk
    // smoothly to 20:30 so OLED/Mini-LED HDR monitors do not crush dark midtones into pitch black.
    const enhanced = this.lightingPreset === 'enhanced'
    const keyframes: ReadonlyArray<readonly [number, number, number, number]> = enhanced
      ? [
          [0, 92, 98, 116],
          [4.5, 92, 98, 116],
          [6, 218, 190, 224],
          [9, 255, 255, 246],
          [12, 255, 255, 255],
          [15, 255, 255, 246],
          [18, 250, 208, 172],
          [19.25, 198, 170, 154],
          [20.5, 96, 102, 120],
          [24, 96, 102, 120],
        ]
      : [
          [0, 74, 80, 98],
          [4, 74, 80, 98],
          [6, 213, 182, 222],
          [9, 255, 255, 246],
          [12, 255, 255, 255],
          [15, 255, 255, 246],
          [18, 246, 186, 148],
          [20, 74, 80, 98],
          [24, 74, 80, 98],
        ]
    const frac = (((hour % 24) + 24) % 24) + Math.max(0, Math.min(59, minute)) / 60
    let k0 = keyframes[0]!
    let k1 = keyframes[keyframes.length - 1]!
    for (let i = 0; i < keyframes.length - 1; i++) {
      if (frac >= keyframes[i]![0] && frac <= keyframes[i + 1]![0]) {
        k0 = keyframes[i]!
        k1 = keyframes[i + 1]!
        break
      }
    }
    const span = Math.max(0.0001, k1[0] - k0[0])
    const t = Math.max(0, Math.min(1, (frac - k0[0]) / span))
    let r = Math.round(k0[1] + (k1[1] - k0[1]) * t)
    let g = Math.round(k0[2] + (k1[2] - k0[2]) * t)
    let b = Math.round(k0[3] + (k1[3] - k0[3]) * t)

    // Subtle weather tint modulation for overcast / rain / storm / fog
    if (weather === 'overcast') {
      r = Math.round(r * 0.88)
      g = Math.round(g * 0.9)
      b = Math.round(Math.min(255, b * 0.95))
    } else if (weather === 'rain') {
      r = Math.round(r * 0.82)
      g = Math.round(g * 0.86)
      b = Math.round(Math.min(255, b * 0.96))
    } else if (weather === 'storm') {
      r = Math.round(r * 0.68)
      g = Math.round(g * 0.74)
      b = Math.round(Math.min(255, b * 0.88))
    } else if (weather === 'fog') {
      r = Math.round(r * 0.9 + 14)
      g = Math.round(g * 0.92 + 16)
      b = Math.round(Math.min(255, b * 0.95 + 18))
    }

    const clamp = (n: number) => Math.max(0, Math.min(255, n))
    return {
      outdoor: [clamp(r), clamp(g), clamp(b)],
      indoor: [108, 108, 118],
    }
  }

  /**
   * Shared `448x224` 2:1 isometric elliptical ground light texture matching retail
   * Arcanum's `Disk5x5` / `largelight` (`450x225`) street-lamp & lantern light pools.
   */
  private getRadialLightTexture(): Texture | null {
    if (this.cachedRadialLightTexture && !this.cachedRadialLightTexture.destroyed) {
      return this.cachedRadialLightTexture
    }
    if (typeof document === 'undefined') return null
    const width = 448
    const height = 224
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (
      !ctx ||
      typeof ctx.save !== 'function' ||
      typeof ctx.createRadialGradient !== 'function' ||
      typeof ctx.fillRect !== 'function'
    ) {
      return null
    }
    const halfW = width / 2
    ctx.save()
    ctx.scale(1, 0.5)
    const grad = ctx.createRadialGradient(halfW, halfW, 12, halfW, halfW, halfW)
    grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)')
    grad.addColorStop(0.24, 'rgba(255, 255, 255, 0.94)')
    grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.54)')
    grad.addColorStop(0.8, 'rgba(255, 255, 255, 0.20)')
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, width, width)
    ctx.restore()
    const tex = PIXI.Texture.from(canvas)
    this.cachedRadialLightTexture = tex
    return tex
  }

  /**
   * Circular `128x128` lantern-head bulb glow texture with a blazing white-gold inner core
   * matching retail Arcanum's `lamp1p_light` street-lamp glass bulb radiance.
   */
  private getBloomOrbTexture(): Texture | null {
    if (this.cachedBloomOrbTexture && !this.cachedBloomOrbTexture.destroyed) {
      return this.cachedBloomOrbTexture
    }
    if (typeof document === 'undefined') return null
    const size = 128
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx || typeof ctx.createRadialGradient !== 'function' || typeof ctx.fillRect !== 'function') return null
    const half = size / 2
    const grad = ctx.createRadialGradient(half, half, 2, half, half, half)
    grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)')
    grad.addColorStop(0.16, 'rgba(255, 252, 236, 0.95)')
    grad.addColorStop(0.42, 'rgba(255, 232, 178, 0.44)')
    grad.addColorStop(0.75, 'rgba(255, 205, 130, 0.12)')
    grad.addColorStop(1, 'rgba(255, 195, 110, 0.0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)
    const tex = PIXI.Texture.from(canvas)
    this.cachedBloomOrbTexture = tex
    return tex
  }

  private async setupDynamicWorldLighting(map: GameMap, sectors: Sector[]): Promise<void> {
    if (this.authoritativeAmbient || this.activeMap !== map || !map.tileGroup) return
    const mapId = String((map as unknown as { id?: string }).id ?? '')
    const hasLightScheme = Boolean((map as unknown as { mapInfo?: { lightScheme?: number } }).mapInfo?.lightScheme)
    const isRetailWorld = hasLightScheme || mapId === 'Arcanum1-024-fixed' || map.width * map.height > 64
    if (!isRetailWorld) return

    const { outdoor, indoor } = this.evaluateRetailAmbientRgb(
      this.currentWorldHour,
      this.currentWorldMinute,
      this.currentWorldUnderground,
      this.currentWorldWeather,
    )
    const pair: LightProjectionAmbient = {
      outdoor: (outdoor[0] << 16) | (outdoor[1] << 8) | outdoor[2],
      indoor: (indoor[0] << 16) | (indoor[1] << 8) | indoor[2],
    }

    this.lightLayer?.destroy()
    this.lightLayer = null
    this.heroPresenceLight = null
    this.dynamicLights = []

    const instancedFloor = this.useInstancedGroundFloor()
    const targets = instancedFloor ? [] : map.tileGroup.children.flatMap(group => [...createFloorLightRuns(group)])
    const layer = new LightLayer({
      renderer: this.pixi.renderer,
      viewport: this.renderer.viewport,
      ambient: [...outdoor],
      indoorAmbient: [...indoor],
    })
    for (const run of targets) {
      if (run.outdoor !== undefined) layer.addTarget(run.target, run.outdoor ? 'outdoor' : 'indoor')
    }
    if (this.roofLayer?.container && !this.roofLayer.container.destroyed) {
      layer.addOutdoorAmbientTarget(this.roofLayer.container)
    }
    this.lightLayer = layer
    this.dynamicWorldLighting = true
    this.lastDualAmbientPair = pair
    for (const { entity, sprite } of this.roofLayer.objects.values()) {
      this.applyEntityLighting(entity, sprite)
    }
    // Also register outdoor critters (player, followers, patrolling NPCs) and props not under roofs
    // so they brighten naturally to full color when walking into street-lamp and torch pools.
    const allEntitiesForLighting = this.client.world?.entityManager?.entities
    if (allEntitiesForLighting) {
      for (const ent of allEntitiesForLighting.values()) {
        if (ent.map !== map) continue
        const cur = ent.visual?.classes?.current as { sprite?: Sprite } | undefined
        if (cur?.sprite?.iso && !cur.sprite.iso.destroyed) {
          try {
            this.applyEntityLighting(ent, cur.sprite)
          } catch {
            // Already registered via roofLayer.objects or filtered target
          }
        }
      }
    }

    const nightLampsOn = this.currentWorldUnderground || this.currentWorldHour >= 18 || this.currentWorldHour < 7
    const radialTex = this.getRadialLightTexture()
    const orbTex = this.getBloomOrbTexture() ?? radialTex
    this.clearEmissiveBloomSprites()
    if (!this.lightOcclusionGrid) {
      this.lightOcclusionGrid = new LightOcclusionGrid()
    }
    this.lightOcclusionGrid.rebuild(this.client.world?.entityManager?.entities?.values(), map)
    const useRaymarch = this.lightingPreset === 'enhanced' && !this.authoritativeAmbient
    const seenPositions = new Set<string>()
    const MAX_DYNAMIC_LIGHTS = 128

    // 1. Sector static lights (from Sector.json)
    if (radialTex && !this.authorityObjectLighting) {
      for (const sector of sectors) {
        if (this.dynamicLights.length >= MAX_DYNAMIC_LIGHTS) break
        for (const light of (sector.lights || []) as unknown as MapLight[]) {
          if (this.dynamicLights.length >= MAX_DYNAMIC_LIGHTS) break
          const flags = typeof light.flags === 'number' ? light.flags : 0
          if ((flags & 0x01) !== 0) continue // off
          if ((flags & 0x02) !== 0) continue // dark shadow mask
          const loc = light.location as { x?: number; y?: number } | [number, number] | undefined
          const lx = Array.isArray(loc) ? Number(loc[0] ?? 0) : Number(loc?.x ?? 0)
          const ly = Array.isArray(loc) ? Number(loc[1] ?? 0) : Number(loc?.y ?? 0)
          if (!Number.isFinite(lx) || !Number.isFinite(ly)) continue
          const posKey = `${Math.round(lx)},${Math.round(ly)}`
          if (seenPositions.has(posKey)) continue
          seenPositions.add(posKey)

          const off = light.offset as { x?: number; y?: number } | [number, number] | undefined
          const ox = Array.isArray(off) ? Number(off[0] ?? 0) : Number(off?.x ?? 0)
          const oy = Array.isArray(off) ? Number(off[1] ?? 0) : Number(off?.y ?? 0)
          const tile = map.getTile(Math.round(lx), Math.round(ly))
          const isOutdoorTile = tile?.outdoor !== false

          const mode: 'outdoor' | 'indoor' | 'night-lamp' | 'always-on' =
            (flags & 0x10) !== 0
              ? 'outdoor'
              : (flags & 0x08) !== 0
                ? 'indoor'
                : isOutdoorTile
                  ? 'night-lamp'
                  : 'always-on'
          const rawRgb =
            Array.isArray(light.rgb) && light.rgb.length >= 3
              ? ([Number(light.rgb[0]) || 255, Number(light.rgb[1]) || 210, Number(light.rgb[2]) || 130] as const)
              : ([255, 204, 128] as const)
          const activeRgb = mode === 'outdoor' ? outdoor : mode === 'indoor' ? indoor : rawRgb
          const enabled = mode === 'night-lamp' ? nightLampsOn : true

          try {
            const lightTex = (useRaymarch ? this.lightOcclusionGrid.getRaymarchedMask(lx, ly) : null) ?? radialTex
            const maskCenter = lightTex === radialTex ? { x: 224, y: 112 } : { x: 192, y: 96 }
            const handle = layer.createLight(
              {
                location: [lx, ly],
                offset: [ox, oy],
                rgb: [...activeRgb],
                enabled,
                dark: false,
              },
              lightTex,
              maskCenter,
            )
            this.dynamicLights.push({
              handle,
              mode,
              flickerMode: mode === 'night-lamp' ? 'gas-lamp' : 'steady',
              phaseSeed: (lx * 13.7 + ly * 7.3) % 62.83,
              baseRgb: rawRgb,
              dark: false,
              location: [lx, ly],
              offset: [ox, oy],
              enabled,
            })
          } catch {
            // Skip malformed light coordinates safely
          }
        }
      }
    }

    // 2. Scenery street lamps, hanging lanterns, torches, campfires & candles
    if (radialTex && !this.authorityObjectLighting) {
      const entities = this.client.world?.entityManager?.entities
      if (entities) {
        for (const ent of entities.values()) {
          if (this.dynamicLights.length >= MAX_DYNAMIC_LIGHTS) break
          if (ent.map !== map || String(ent.base?.type) !== 'Scenery') continue
          const cur = ent.visual?.classes?.current as { resourcePath?: string; sprite?: Sprite } | undefined
          const rp = String(cur?.resourcePath ?? '')
          const vLight = (ent.visual as unknown as { light?: { flags?: number; aid?: number; color?: number } })?.light
          const vFlags = vLight?.flags ?? 0
          if ((vFlags & 0x02) !== 0) continue // skip tree shadows (dark flag)

          const isStreetLampOrLantern =
            /StreetLamp|WTlampp|lamp\d*p|LanternHang|LanternBarrel|TorchFlame|Glow001/i.test(rp)
          const isAlwaysFire = /CampFire|CandleStand|Brazier|FirePit/i.test(rp)
          const isFlameOverlay = /TorchFlame|lamp\d*p[_-]?(?:light|low-glow)|Glow001/i.test(rp)
          if (!isStreetLampOrLantern && !isAlwaysFire) continue

          const loc = ent.base?.location
          if (!loc || !Number.isFinite(loc.x) || !Number.isFinite(loc.y)) continue
          const posKey = `${Math.round(loc.x)},${Math.round(loc.y)}`
          const tile = map.getTile(Math.round(loc.x), Math.round(loc.y))
          const isOutdoorTile = tile?.outdoor !== false
          const mode: 'night-lamp' | 'always-on' = isAlwaysFire || !isOutdoorTile ? 'always-on' : 'night-lamp'
          const enabled = mode === 'night-lamp' ? nightLampsOn : true

          if (isFlameOverlay && cur?.sprite?.iso && !cur.sprite.iso.destroyed) {
            cur.sprite.iso.visible = enabled
          }

          const isTallStreetLamp = /StreetLamp|WTlampp|lamp\d*p/i.test(rp) && !isFlameOverlay
          const colorInt =
            typeof vLight?.color === 'number' && vLight.color > 0 && vLight.color < 0xffffff
              ? vLight.color
              : isTallStreetLamp
                ? 0xfff5d6
                : 0xffdc9a
          // Ensure street-lamp & lantern RGB stays bright incandescent white-gold (never dim/dark-tinted)
          const baseRgb: readonly [number, number, number] = [
            Math.max(isTallStreetLamp ? 250 : 235, (colorInt >> 16) & 255),
            Math.max(isTallStreetLamp ? 240 : 205, (colorInt >> 8) & 255),
            Math.max(isTallStreetLamp ? 205 : 145, colorInt & 255),
          ]
          const groundOffset: readonly [number, number] = isTallStreetLamp ? [0, 0] : [0, -14]
          const flickerMode: 'fire' | 'gas-lamp' | 'steady' =
            /TorchFlame|CampFire|Brazier|FirePit|CandleStand/i.test(rp) ? 'fire' : 'gas-lamp'

          // Place the emissive bulb halo directly inside the physical lamp/lantern head
          // (skip standalone Glow001 / lamp1p_light overlays so no duplicate orb lands on the ground!)
          const isoSprite = cur?.sprite?.iso
          const bulbWorldX =
            isoSprite && !isoSprite.destroyed && Number.isFinite(isoSprite.position.x)
              ? isoSprite.position.x
              : 40 * (loc.x - loc.y)
          const bulbWorldY =
            isoSprite && !isoSprite.destroyed && Number.isFinite(isoSprite.position.y)
              ? isoSprite.position.y + (isTallStreetLamp ? -118 : -26)
              : 20 * (loc.x + loc.y) + (isTallStreetLamp ? -118 : -26)
          const shouldAttachBloom = !/lamp\d*p[_-]?(?:light|low-glow)|Glow001/i.test(rp)
          const bloomSprite =
            orbTex && shouldAttachBloom
              ? this.createEmissiveBloomSpriteWorld(
                  bulbWorldX,
                  bulbWorldY,
                  isTallStreetLamp ? [255, 252, 232] : baseRgb,
                  enabled,
                  orbTex,
                  isTallStreetLamp ? 0.92 : 0.62,
                  isTallStreetLamp ? 0.56 : 0.46,
                )
              : undefined

          if (seenPositions.has(posKey)) {
            // Sector.json already created the ground light pool at this tile; attach our physical
            // lantern-head bulb bloom & flame overlay to that existing dynamic light entry!
            const existing = this.dynamicLights.find(
              d => Math.round(d.location[0]) === Math.round(loc.x) && Math.round(d.location[1]) === Math.round(loc.y),
            ) as { bloomSprite?: InstanceType<typeof PIXI.Sprite>; flameSprite?: Sprite } | undefined
            if (existing) {
              if (bloomSprite && !existing.bloomSprite) existing.bloomSprite = bloomSprite
              if (isFlameOverlay && cur?.sprite && !existing.flameSprite) existing.flameSprite = cur.sprite
            }
            continue
          }
          seenPositions.add(posKey)

          try {
            const lightTex =
              (useRaymarch ? this.lightOcclusionGrid.getRaymarchedMask(loc.x, loc.y) : null) ?? radialTex
            const maskCenter = lightTex === radialTex ? { x: 224, y: 112 } : { x: 192, y: 96 }
            const handle = layer.createLight(
              {
                location: [loc.x, loc.y],
                offset: [...groundOffset],
                rgb: [...baseRgb],
                enabled,
                dark: false,
              },
              lightTex,
              maskCenter,
            )
            this.dynamicLights.push({
              handle,
              mode,
              flickerMode,
              phaseSeed: (loc.x * 17.3 + loc.y * 11.1) % 62.83,
              baseRgb,
              dark: false,
              flameSprite: isFlameOverlay ? cur?.sprite : undefined,
              bloomSprite,
              location: [loc.x, loc.y],
              offset: groundOffset,
              enabled,
            })
          } catch {
            // Skip malformed scenery light
          }
        }
      }
    }

    // 3. Subtle hero night-readability / torch presence light so player & immediate nearby NPCs
    // remain crisp and readable even in unlit wilderness on OLED/Mini-LED HDR monitors.
    const pLoc = this.client.player?.base?.location
    if (radialTex && pLoc && Number.isFinite(pLoc.x) && Number.isFinite(pLoc.y)) {
      const heroNight = this.currentWorldUnderground || this.currentWorldHour >= 19 || this.currentWorldHour < 6
      const heroRgb: readonly [number, number, number] = this.currentTorchActive
        ? [238, 192, 124]
        : [58, 62, 74]
      try {
        this.heroPresenceLight = layer.createLight(
          {
            location: [pLoc.x, pLoc.y],
            offset: [0, 0],
            rgb: [...heroRgb],
            enabled: heroNight && (this.currentTorchActive || this.lightingPreset === 'enhanced'),
            dark: false,
          },
          radialTex,
          { x: 224, y: 112 },
        )
      } catch {
        this.heroPresenceLight = null
      }
    }

    layer.update()
    this.syncInstancedGroundLighting()
    this.syncGroundReliefUniforms()
  }

  private clearEmissiveBloomSprites(): void {
    if (!this.emissiveBloomContainer || this.emissiveBloomContainer.destroyed) return
    const removed = this.emissiveBloomContainer.removeChildren()
    for (const child of removed) {
      if (!child.destroyed) child.destroy()
    }
  }

  private createEmissiveBloomSprite(
    tileX: number,
    tileY: number,
    offsetX: number,
    offsetY: number,
    rgb: readonly [number, number, number],
    visible: boolean,
    tex: Texture,
    alpha: number,
    scale: number,
  ): InstanceType<typeof PIXI.Sprite> | undefined {
    return this.createEmissiveBloomSpriteWorld(
      40 * (tileX - tileY) + offsetX,
      20 * (tileX + tileY) + offsetY,
      rgb,
      visible,
      tex,
      alpha,
      scale,
    )
  }

  private createEmissiveBloomSpriteWorld(
    worldX: number,
    worldY: number,
    rgb: readonly [number, number, number],
    visible: boolean,
    tex: Texture,
    alpha: number,
    scale: number,
  ): InstanceType<typeof PIXI.Sprite> | undefined {
    if (!this.emissiveBloomContainer || this.emissiveBloomContainer.destroyed) return undefined
    const sp = new PIXI.Sprite(tex)
    sp.anchor.set(0.5, 0.5)
    sp.position.set(worldX, worldY)
    sp.tint = (rgb[0] << 16) | (rgb[1] << 8) | rgb[2]
    sp.blendMode = 'add'
    sp.alpha = alpha
    sp.scale.set(scale, scale)
    sp.visible = visible && this.lightingPreset === 'enhanced'
    sp.eventMode = 'none'
    this.emissiveBloomContainer.addChild(sp)
    return sp
  }

  private syncGroundReliefUniforms(): void {
    if (!this.groundAtlasManager) return
    if (this.lightingPreset !== 'enhanced' || this.authoritativeAmbient) {
      this.groundAtlasManager.syncReliefLighting([0, 0, 1], 0)
      return
    }
    const frac = (((this.currentWorldHour % 24) + 24) % 24) + this.currentWorldMinute / 60
    const isDay = frac >= 5.5 && frac <= 19.5 && !this.currentWorldUnderground
    const t = isDay ? Math.max(0, Math.min(1, (frac - 5.5) / 14.0)) : 0.5
    const sunX = isDay ? -0.75 + t * 1.5 : 0.35
    const sunY = isDay ? -0.45 : -0.35
    const sunZ = isDay ? 0.55 + Math.sin(t * Math.PI) * 0.4 : 0.72
    const wetBoost = this.currentWorldWeather === 'rain' || this.currentWorldWeather === 'storm' ? 0.46 : 0.34
    const strength = isDay ? wetBoost : 0.24
    this.groundAtlasManager.syncReliefLighting([sunX, sunY, sunZ], strength)
  }

  /**
   * Synchronizes the active map's dual-ambient WebGPU `LightLayer` and hourly street lamps / torches
   * with the authoritative world clock (`hour`, `minute`) and active outdoor weather.
   */
  syncWorldClockLighting(options: {
    readonly hour: number
    readonly minute: number
    readonly weather?: AtmosphereWeatherKind
    readonly isUnderground?: boolean
    readonly torchActive?: boolean
  }): void {
    const hour = ((Math.trunc(options.hour) % 24) + 24) % 24
    const minute = Math.max(0, Math.min(59, Math.trunc(options.minute)))
    const weather: AtmosphereWeatherKind = options.weather ?? 'clear'
    const isUnderground = Boolean(options.isUnderground)
    const torchActive = Boolean(options.torchActive)

    this.currentWorldHour = hour
    this.currentWorldMinute = minute
    this.currentWorldWeather = weather
    this.currentWorldUnderground = isUnderground
    this.currentTorchActive = torchActive

    if (this.authoritativeAmbient) return
    const key = `${hour}:${minute}:${weather}:${isUnderground ? 1 : 0}:${torchActive ? 1 : 0}:${this.dynamicLights.length}`
    if (key === this.lastWorldClockLightingKey && this.lightLayer && !this.lightLayer.destroyed) return
    this.lastWorldClockLightingKey = key

    if (!this.lightLayer && this.activeMap) {
      void this.setupDynamicWorldLighting(this.activeMap, this.activeMap.getActiveSectors())
      return
    }
    if (!this.lightLayer || this.lightLayer.destroyed) return

    const { outdoor, indoor } = this.evaluateRetailAmbientRgb(hour, minute, isUnderground, weather)
    const outdoorPacked = (outdoor[0] << 16) | (outdoor[1] << 8) | outdoor[2]
    const indoorPacked = (indoor[0] << 16) | (indoor[1] << 8) | indoor[2]
    if (this.lightLayer.dualAmbient) {
      this.lightLayer.setAmbientPair({ outdoor: outdoorPacked, indoor: indoorPacked })
      this.lastDualAmbientPair = { outdoor: outdoorPacked, indoor: indoorPacked }
    } else {
      this.lightLayer.setAmbient([...outdoor])
    }

    const nightLampsOn = isUnderground || hour >= 18 || hour < 7
    for (const entry of this.dynamicLights) {
      const nextEnabled = entry.mode === 'night-lamp' ? nightLampsOn : true
      const nextRgb = entry.mode === 'outdoor' ? outdoor : entry.mode === 'indoor' ? indoor : entry.baseRgb
      if (entry.flameSprite?.iso && !entry.flameSprite.iso.destroyed) {
        entry.flameSprite.iso.visible = nextEnabled
      }
      if (entry.bloomSprite && !entry.bloomSprite.destroyed) {
        entry.bloomSprite.visible = nextEnabled && this.lightingPreset === 'enhanced'
      }
      if (nextEnabled !== entry.enabled || entry.mode === 'outdoor' || entry.mode === 'indoor') {
        entry.enabled = nextEnabled
        try {
          entry.handle.update({
            location: [...entry.location],
            offset: [...entry.offset],
            rgb: [...nextRgb],
            enabled: nextEnabled,
            dark: entry.dark,
          })
        } catch {
          // Light handle retired on sector unload
        }
      }
    }

    this.lightLayer.update()
    this.syncInstancedGroundLighting()
    this.syncGroundReliefUniforms()
  }

  setLightingPreset(preset: 'enhanced' | 'classic'): void {
    const next = preset === 'classic' ? 'classic' : 'enhanced'
    const changed = this.lightingPreset !== next
    this.lightingPreset = next
    const enhanced = this.lightingPreset === 'enhanced' && !this.authoritativeAmbient
    this.dynamicShadowLayer?.setEnabled(enhanced)
    if (this.emissiveBloomContainer && !this.emissiveBloomContainer.destroyed) {
      this.emissiveBloomContainer.visible = enhanced
    }
    this.syncGroundReliefUniforms()
    if (changed && this.dynamicWorldLighting && !this.authoritativeAmbient && this.activeMap) {
      void this.setupDynamicWorldLighting(this.activeMap, [...this.activeMap.getActiveSectors()])
    }
  }

  getLightingPreset(): 'enhanced' | 'classic' {
    return this.lightingPreset
  }

  setClientPresentationProfile(
    patch: Partial<ClientPresentationProfile> | 'enhanced-hd2d' | 'classic-1074',
  ): ClientPresentationProfile {
    this.clientPresentationProfile = resolveClientPresentationProfile(patch, this.clientPresentationProfile)
    this.setLightingPreset(this.clientPresentationProfile.lightingAndShadows ? 'enhanced' : 'classic')
    this.waterReflectionLayer?.setEnabled(
      this.clientPresentationProfile.waterReflections && !this.authoritativeAmbient,
    )
    this.steampunkParticleLayer?.setEnabled(
      this.clientPresentationProfile.steampunkParticles && !this.authoritativeAmbient,
    )
    if (this.renderer?.viewport) {
      if (!this.clientPresentationProfile.cameraZoomEnabled) {
        this.renderer.viewport.setZoom?.(1, true)
        this.renderer.viewport.clampZoom?.({ minScale: 1.0, maxScale: 1.0 })
      } else {
        this.renderer.viewport.clampZoom?.({ minScale: 0.75, maxScale: 2.0 })
      }
    }
    return this.clientPresentationProfile
  }

  setHeroAptitude(aptitude: number): void {
    this.currentHeroAptitude = Number.isFinite(aptitude) ? Math.max(-100, Math.min(100, Math.trunc(aptitude))) : 0
  }

  getClientPresentationProfile(): ClientPresentationProfile {
    return this.clientPresentationProfile
  }

  /**
   * Spawns a brief additive dynamic point light on `LightLayer` for spell impacts,
   * fireballs, lightning bolts, healing bursts, and firearm muzzle flashes.
   */
  spawnTransientPointLight(options: {
    readonly tileX: number
    readonly tileY: number
    readonly rgb: readonly [number, number, number]
    readonly durationMs?: number
    readonly offsetY?: number
  }): void {
    if (this.lightingPreset !== 'enhanced' || this.authoritativeAmbient) return
    if (!this.lightLayer || this.lightLayer.destroyed) return
    if (this.transientLights.length >= 16) return
    const radialTex = this.getRadialLightTexture()
    if (!radialTex) return
    const durationMs = Math.max(120, Math.min(2000, Math.round(options.durationMs ?? 450)))
    const location: readonly [number, number] = [options.tileX, options.tileY]
    const offset: readonly [number, number] = [0, options.offsetY ?? -24]
    const baseRgb: readonly [number, number, number] = [
      Math.max(0, Math.min(255, Math.round(options.rgb[0]))),
      Math.max(0, Math.min(255, Math.round(options.rgb[1]))),
      Math.max(0, Math.min(255, Math.round(options.rgb[2]))),
    ]
    try {
      const handle = this.lightLayer.createLight(
        {
          location: [...location],
          offset: [...offset],
          rgb: [...baseRgb],
          enabled: true,
          dark: false,
        },
        radialTex,
        { x: 224, y: 112 },
      )
      const orbTex = this.getBloomOrbTexture() ?? radialTex
      const bloomSprite = this.createEmissiveBloomSprite(
        options.tileX,
        options.tileY,
        0,
        options.offsetY ?? -28,
        baseRgb,
        true,
        orbTex,
        0.72,
        0.85,
      )
      this.transientLights.push({
        handle,
        bloomSprite,
        baseRgb,
        location,
        offset,
        startedAtMs: performance.now(),
        durationMs,
      })
    } catch {
      // Ignore transient light errors if layer is clearing
    }
  }

  private updateEnhancedVisualEffects(timeMs: number): void {
    if (this.authoritativeAmbient || !this.activeMap) return
    const span = rendererProfile.begin('renderer', 'Enhanced visual effects')
    try {
      const enhanced = this.lightingPreset === 'enhanced'
      const reflEnabled = this.clientPresentationProfile.waterReflections
      const partEnabled = this.clientPresentationProfile.steampunkParticles

      const playerIso = (
        this.client.player?.visual?.classes?.current as { sprite?: Sprite } | undefined
      )?.sprite?.iso
      const pLoc = this.client.player?.base?.location
      const centerX =
        playerIso && !playerIso.destroyed && Number.isFinite(playerIso.position.x)
          ? playerIso.position.x
          : pLoc
            ? (pLoc.x - pLoc.y) * 40
            : (this.renderer?.viewport?.center?.x ?? 0)
      const centerY =
        playerIso && !playerIso.destroyed && Number.isFinite(playerIso.position.y)
          ? playerIso.position.y
          : pLoc
            ? (pLoc.x + pLoc.y) * 20
            : (this.renderer?.viewport?.center?.y ?? 0)

      // Single zero-allocation viewport-culled pass over active sector objects (`roofLayer.objects` + player)
      // avoiding continent-wide `world.entityManager.entities` scans and `entity.visual` ECS Proxy traps!
      const culled = this.culledEnhancedEntities
      culled.length = 0
      const wantEntityScan =
        (enhanced && Boolean(this.dynamicShadowLayer)) ||
        (reflEnabled && Boolean(this.waterReflectionLayer)) ||
        (partEnabled && Boolean(this.steampunkParticleLayer))
      if (wantEntityScan) {
        const activeMap = this.activeMap
        const roofObjects = this.roofLayer?.objects
        const player = this.client.player
        let includedPlayer = false
        if (roofObjects && roofObjects.size > 0) {
          for (const entry of roofObjects.values()) {
            const iso = entry.sprite?.iso
            if (!iso || iso.destroyed || !iso.visible) continue
            if (Math.abs(iso.position.x - centerX) > 1160 || Math.abs(iso.position.y - centerY) > 800) continue
            const ent = entry.entity
            if (ent.map !== activeMap) continue
            if (ent === player) includedPlayer = true
            culled.push(ent)
          }
        } else {
          // Fallback for standalone maps without roofLayer.objects populated
          for (const sector of activeMap.getActiveSectors()) {
            for (const ent of sector.entities.values()) {
              if (ent.map !== activeMap) continue
              const iso = (ent.visual?.classes?.current as { sprite?: Sprite } | undefined)?.sprite?.iso
              if (!iso || iso.destroyed || !iso.visible) continue
              if (Math.abs(iso.position.x - centerX) > 1160 || Math.abs(iso.position.y - centerY) > 800) continue
              if (ent === player) includedPlayer = true
              culled.push(ent)
            }
          }
        }
        if (!includedPlayer && player && player.map === activeMap && playerIso && !playerIso.destroyed && playerIso.visible) {
          culled.push(player)
        }
      }

      // 1. Update dynamic time-of-day sprite cast shadows
      if (this.dynamicShadowLayer) {
        this.dynamicShadowLayer.setEnabled(enhanced)
        if (enhanced) {
          this.dynamicShadowLayer.update({
            entities: culled,
            map: this.activeMap,
            centerWorldX: centerX,
            centerWorldY: centerY,
            hour: this.currentWorldHour,
            minute: this.currentWorldMinute,
            weather: this.currentWorldWeather,
            isUnderground: this.currentWorldUnderground,
          })
        }
      }

      // 1b. Update planar water / rain-puddle reflections, wading ripples & footprints
      if (this.waterReflectionLayer) {
        this.waterReflectionLayer.setEnabled(reflEnabled)
        if (reflEnabled) {
          this.waterReflectionLayer.update({
            timeMs,
            entities: culled,
            map: this.activeMap,
            centerWorldX: centerX,
            centerWorldY: centerY,
            weather: this.currentWorldWeather,
            isUnderground: this.currentWorldUnderground,
          })
        }
      }

      // 1c. Update steampunk chimney/engine particles, dust motes, breath vapor & aptitude sparks
      if (this.steampunkParticleLayer) {
        this.steampunkParticleLayer.setEnabled(partEnabled)
        if (partEnabled) {
          this.steampunkParticleLayer.update({
            timeMs,
            entities: culled,
            map: this.activeMap,
            centerWorldX: centerX,
            centerWorldY: centerY,
            hour: this.currentWorldHour,
            weather: this.currentWorldWeather,
            isUnderground: this.currentWorldUnderground,
            heroAptitude: this.currentHeroAptitude,
          })
        }
      }

      // 2. Animate visible flickering fire/gas lights (~10 Hz with deadband) & fading transient spell lights
      if (!enhanced || !this.lightLayer || this.lightLayer.destroyed) return
      const nowMs = Number.isFinite(timeMs) && timeMs > 0 ? timeMs : performance.now()

      // Keep hero night-readability / torch light tracking the player ONLY when its state or position changed
      if (this.heroPresenceLight && pLoc && Number.isFinite(pLoc.x) && Number.isFinite(pLoc.y)) {
        const heroNight = this.currentWorldUnderground || this.currentWorldHour >= 19 || this.currentWorldHour < 6
        const heroEnabled = heroNight && (this.currentTorchActive || enhanced)
        const posChanged = heroEnabled && (pLoc.x !== this.lastHeroLightX || pLoc.y !== this.lastHeroLightY)
        const stateChanged =
          heroEnabled !== this.lastHeroLightEnabled ||
          (heroEnabled && this.currentTorchActive !== this.lastHeroLightTorch)
        if (stateChanged || posChanged) {
          const heroRgb: readonly [number, number, number] = this.currentTorchActive
            ? [238, 192, 124]
            : [58, 62, 74]
          try {
            this.heroPresenceLight.update({
              location: [pLoc.x, pLoc.y],
              offset: [0, 0],
              rgb: heroRgb,
              enabled: heroEnabled,
              dark: false,
            })
            this.lastHeroLightEnabled = heroEnabled
            this.lastHeroLightTorch = this.currentTorchActive
            this.lastHeroLightX = pLoc.x
            this.lastHeroLightY = pLoc.y
          } catch {
            this.heroPresenceLight = null
          }
        }
      }

      if (this.transientLights.length > 0) {
        const perfNow = performance.now()
        for (let i = this.transientLights.length - 1; i >= 0; i--) {
          const tl = this.transientLights[i]!
          const progress = (perfNow - tl.startedAtMs) / tl.durationMs
          if (progress >= 1) {
            try {
              const h = tl.handle as unknown as { remove?: () => void; destroy?: () => void }
              if (typeof h.remove === 'function') h.remove()
              else h.destroy?.()
            } catch {
              // Already removed
            }
            if (tl.bloomSprite && !tl.bloomSprite.destroyed) {
              tl.bloomSprite.removeFromParent()
              tl.bloomSprite.destroy()
            }
            this.transientLights.splice(i, 1)
            continue
          }
          const falloff = (1 - progress) * (1 - progress)
          if (tl.bloomSprite && !tl.bloomSprite.destroyed) {
            tl.bloomSprite.alpha = 0.52 * falloff
          }
          try {
            tl.handle.update({
              location: tl.location,
              offset: tl.offset,
              rgb: [
                Math.round(tl.baseRgb[0] * falloff),
                Math.round(tl.baseRgb[1] * falloff),
                Math.round(tl.baseRgb[2] * falloff),
              ],
              enabled: true,
              dark: false,
            })
          } catch {
            this.transientLights.splice(i, 1)
          }
        }
      }

      if (nowMs - this.lastLightFlickerMs < 100) return
      this.lastLightFlickerMs = nowMs
      const tSec = nowMs * 0.001

      for (let i = 0; i < this.dynamicLights.length; i++) {
        const entry = this.dynamicLights[i]!
        if (!entry.enabled || entry.flickerMode === 'steady') continue
        const lx = 40 * (entry.location[0] - entry.location[1]) + entry.offset[0]
        const ly = 20 * (entry.location[0] + entry.location[1]) + entry.offset[1]
        if (Math.abs(lx - centerX) > 1080 || Math.abs(ly - centerY) > 780) continue
        const wave =
          entry.flickerMode === 'fire'
            ? 0.92 + 0.09 * Math.sin(tSec * 9.7 + entry.phaseSeed) * Math.cos(tSec * 5.3 + entry.phaseSeed * 0.7)
            : 0.98 + 0.035 * Math.sin(tSec * 4.1 + entry.phaseSeed)
        const nextR = Math.max(0, Math.min(255, Math.round(entry.baseRgb[0] * wave)))
        const nextG = Math.max(0, Math.min(255, Math.round(entry.baseRgb[1] * wave)))
        const nextB = Math.max(
          0,
          Math.min(255, Math.round(entry.baseRgb[2] * (entry.flickerMode === 'fire' ? wave * 0.96 : wave))),
        )
        if (entry.bloomSprite && !entry.bloomSprite.destroyed) {
          entry.bloomSprite.alpha = (entry.flickerMode === 'fire' ? 0.65 : 0.88) * wave
        }
        if (
          entry.lastR !== undefined &&
          Math.abs(nextR - entry.lastR) < 4 &&
          Math.abs(nextG - (entry.lastG ?? nextG)) < 4 &&
          Math.abs(nextB - (entry.lastB ?? nextB)) < 4
        ) {
          continue
        }
        entry.lastR = nextR
        entry.lastG = nextG
        entry.lastB = nextB
        try {
          entry.handle.update({
            location: entry.location,
            offset: entry.offset,
            rgb: [nextR, nextG, nextB],
            enabled: true,
            dark: entry.dark,
          })
        } catch {
          // Skip retired light handle
        }
      }
      // Note: Do NOT call `this.lightLayer.update()` here before `this.renderer.update(time, delta)`!
      // `PixiRenderer.update` runs `viewport.update(dt)` and then calls `lightLayer.update()` once with the final camera matrix.
    } finally {
      rendererProfile.end(span)
    }
  }

  getDynamicLightingDiagnostics(): {
    readonly active: boolean
    readonly lightingPreset: 'enhanced' | 'classic'
    readonly activeShadows: number
    readonly transientLights: number
    readonly hour: number
    readonly minute: number
    readonly weather: AtmosphereWeatherKind
    readonly outdoorRgb: readonly [number, number, number]
    readonly indoorRgb: readonly [number, number, number]
    readonly nightLampsOn: boolean
    readonly totalDynamicLights: number
    readonly nightLampCount: number
    readonly lampsLitCount: number
  } {
    const { outdoor, indoor } = this.evaluateRetailAmbientRgb(
      this.currentWorldHour,
      this.currentWorldMinute,
      this.currentWorldUnderground,
      this.currentWorldWeather,
    )
    const nightLamps = this.dynamicLights.filter(l => l.mode === 'night-lamp')
    return {
      active: Boolean(this.lightLayer && !this.lightLayer.destroyed && this.dynamicWorldLighting),
      lightingPreset: this.lightingPreset,
      activeShadows: this.dynamicShadowLayer?.getActiveShadowCount() ?? 0,
      transientLights: this.transientLights.length,
      hour: this.currentWorldHour,
      minute: this.currentWorldMinute,
      weather: this.currentWorldWeather,
      outdoorRgb: outdoor,
      indoorRgb: indoor,
      nightLampsOn: this.currentWorldUnderground || this.currentWorldHour >= 18 || this.currentWorldHour < 7,
      totalDynamicLights: this.dynamicLights.length,
      nightLampCount: nightLamps.length,
      lampsLitCount: this.dynamicLights.filter(l => l.enabled).length,
    }
  }

  private wallLightPosition(entity: Entity, sprite: Sprite): { x: number; y: number } {
    const loc = entity?.base?.location
    if (loc && Number.isFinite(loc.x) && Number.isFinite(loc.y)) {
      const meta = sprite?.meta as { rawId?: unknown; side?: unknown } | undefined
      const cur = entity.visual?.classes?.current as { rawId?: unknown; side?: unknown } | undefined
      const rawId = meta?.rawId ?? cur?.rawId
      const sideCandidate =
        typeof rawId === 'number' && Number.isFinite(rawId) ? (rawId >>> 11) & 7 : (meta?.side ?? cur?.side)
      if (typeof sideCandidate === 'number' && sideCandidate >= 0 && sideCandidate <= 7) {
        const quadrant = Math.floor(sideCandidate / 2)
        return {
          x: 40 * (loc.x - loc.y) + (quadrant < 2 ? 20 : -20),
          y: 20 * (loc.x + loc.y) + (quadrant === 1 || quadrant === 2 ? 10 : -10),
        }
      }
      return {
        x: 40 * (loc.x - loc.y),
        y: 20 * (loc.x + loc.y),
      }
    }
    const iso = sprite?.iso
    if (iso && Number.isFinite(iso.isoX) && Number.isFinite(iso.isoY)) {
      return {
        x: iso.isoX - iso.isoY,
        y: (iso.isoX + iso.isoY) / 2,
      }
    }
    return { x: 0, y: 0 }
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
        // In Enhanced mode (`lightingPreset === 'enhanced'`), sample each 1-tile wall segment via
        // `addSampledTarget` on both dynamic-world maps and constant-ambient dungeons instead of attaching
        // an individual Pixi `FilterPipe` per wall sprite (eliminating 160+ offscreen RTT passes per frame).
        if (this.lightingPreset === 'enhanced' && !this.authoritativeAmbient) {
          this.lightLayer.addSampledTarget(sprite.iso, () => this.wallLightPosition(entity, sprite), selected)
        } else {
          this.lightLayer.addTarget(sprite.iso, selected)
        }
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
    if (this.useInstancedGroundFloor()) {
      if (!this.groundAtlasManager) {
        this.groundAtlasManager = new GroundTileAtlasManager(this.assetLoader)
      }
      target.eventMode = 'none'
      target.sortableChildren = false
      const floorMesh = await SectorFloorMesh.build(sector, this.groundAtlasManager, target)
      this.sectorFloorMeshes ||= new WeakMap()
      this.sectorFloorMeshes.set(sector, floorMesh)
      this.sectorFloorGroups ||= new WeakMap()
      this.sectorFloorGroups.set(sector, floorMesh.container)
      return floorMesh.container
    }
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

  private editorOverlaySprites = new Map<string, Container>()

  /**
   * Live-patches floor tiles inside a rendered sector for WorldEd Studio without
   * tearing down or flickering the map. Reloads individual tile Sprite textures in place.
   */
  async patchEditorSectorTiles(
    sectorX: number,
    sectorY: number,
    patches: ReadonlyArray<{
      readonly lx: number
      readonly ly: number
      readonly resourcePath: string
      readonly name: string
      readonly outdoor?: boolean
      readonly blocked?: boolean
    }>,
  ): Promise<number> {
    const map = this.activeMap
    if (!map) return 0
    const sector = map.sectors?.get(sectorX, sectorY)
    if (!sector || !sector.tiles) return 0

    let updated = 0
    const loads: Promise<unknown>[] = []
    const floorMesh = this.sectorFloorMeshes?.get(sector)
    const meshPatches: Array<{
      lx: number
      ly: number
      resourcePath: string
      outdoor?: boolean
      flipped?: boolean
      isFacade?: boolean
      frame?: number
    }> = []
    for (const p of patches) {
      if (p.ly < 0 || p.ly >= Sector.Height || p.lx < 0 || p.lx >= Sector.Width) continue
      const tile = sector.getTile(p.lx, p.ly) as (RenderedTile & Record<string, unknown>) | undefined
      if (!tile) continue
      tile.resourcePath = p.resourcePath
      tile.name = p.name
      if (tile.resource && typeof tile.resource === 'object') {
        tile.resource = { ...tile.resource, resourcePath: p.resourcePath, name: p.name }
      } else if (typeof (tile as Record<string, unknown>).resource === 'string') {
        ;(tile as Record<string, unknown>).resource = p.resourcePath
      }
      if (p.outdoor !== undefined) tile.outdoor = p.outdoor
      if (p.blocked !== undefined) tile.blocked = p.blocked
      if (floorMesh) {
        meshPatches.push({
          lx: p.lx,
          ly: p.ly,
          resourcePath: p.resourcePath,
          outdoor: tile.outdoor,
          flipped: Boolean(tile.flipped),
          isFacade: tile.type === 'Facade',
          frame: typeof tile.frame === 'number' && Number.isInteger(tile.frame) && tile.frame >= 0 ? tile.frame : 0,
        })
      } else if (tile.sprite && typeof tile.sprite.load === 'function') {
        loads.push(tile.sprite.load(tile as unknown as Record<string, unknown>).catch(() => {}))
      }
      updated++
    }
    if (floorMesh && meshPatches.length > 0) {
      await floorMesh.patchTiles(meshPatches)
    }
    if (loads.length > 0) {
      await Promise.all(loads)
    }
    return updated
  }

  private readonly editorBrushTextureCache = new Map<string, Promise<import('pixi.js').Texture | null>>()

  /**
   * Resolves a preview texture for WorldEd Studio's translucent cursor ghost brush
   * without duplicating GPU texture loads on pointer move.
   */
  resolveEditorBrushPreviewTexture(spec: {
    readonly kind: string
    readonly subType?: string
    readonly resourcePath?: string
    readonly rotation?: number
    readonly roofPiece?: number
  }): Promise<import('pixi.js').Texture | null> {
    const resourcePath = spec.resourcePath?.trim()
    if (!resourcePath) return Promise.resolve(null)
    const rotNames = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest']
    const stageName = rotNames[(((spec.rotation ?? 0) % 8) + 8) % 8] ?? 'North'
    const typeName =
      spec.kind === 'tile'
        ? resourcePath.toLowerCase().includes('/facade/')
          ? 'Facade'
          : 'Tile'
        : spec.kind === 'roof'
          ? 'Roof'
          : spec.subType === 'Wall'
            ? 'Wall'
            : spec.subType === 'Portal'
              ? 'Portal'
              : spec.subType === 'Npc'
                ? 'Critter'
                : spec.subType === 'Container'
                  ? 'Container'
                  : spec.subType === 'Scenery' || spec.subType === 'Trap'
                    ? 'Scenery'
                    : 'Item'
    const frameIndex = spec.kind === 'roof' ? Math.max(0, Math.min(12, spec.roofPiece ?? 0)) : 0
    const cacheKey = `${typeName}|${resourcePath}|${stageName}|${frameIndex}`
    const cached = this.editorBrushTextureCache.get(cacheKey)
    if (cached) return cached

    const loadPromise = (async (): Promise<import('pixi.js').Texture | null> => {
      let temp: Sprite | null = null
      try {
        temp = new Sprite(this)
        const rawId =
          typeName === 'Wall'
            ? (0x10000000 | (((spec.rotation ?? 0) & 7) << 11)) >>> 0
            : typeName === 'Portal'
              ? (0x30000000 | (((spec.rotation ?? 0) & 7) << 11)) >>> 0
              : typeName === 'Roof'
                ? 0xa0000000
                : undefined
        const monsterParts = resourcePath.startsWith('Monster/') ? resourcePath.split('/') : null
        if (monsterParts && monsterParts.length === 6) {
          await temp.load(
            {
              type: 'Monster',
              name: monsterParts[1],
              armor: monsterParts[2],
              shield: monsterParts[3],
              weapon: monsterParts[4],
              animation: monsterParts[5],
              stage: stageName,
              frame: frameIndex,
              variant: 0,
            },
            frameIndex,
          )
        } else {
          await temp.load(
            {
              type: typeName,
              artIdentityVersion: 1,
              resourcePath,
              stage:
                typeName === 'Wall' ||
                typeName === 'Portal' ||
                typeName === 'Roof' ||
                typeName === 'Tile' ||
                typeName === 'Facade'
                  ? 'North'
                  : stageName,
              frame: frameIndex,
              palette: 0,
              ...(rawId !== undefined ? { rawId } : {}),
            },
            frameIndex,
          )
        }
        const tex = temp.iso.texture
        const valid = tex && tex !== PIXI.Texture.EMPTY ? tex : null
        if (!valid) this.editorBrushTextureCache.delete(cacheKey)
        return valid
      } catch {
        this.editorBrushTextureCache.delete(cacheKey)
        return null
      } finally {
        if (temp && !temp.iso.destroyed) temp.iso.destroy()
      }
    })()
    if (this.editorBrushTextureCache.size >= 256) {
      const oldestKey = this.editorBrushTextureCache.keys().next().value
      if (oldestKey !== undefined) this.editorBrushTextureCache.delete(oldestKey)
    }
    this.editorBrushTextureCache.set(cacheKey, loadPromise)
    return loadPromise
  }

  clearEditorBrushTextureCache(): void {
    this.editorBrushTextureCache.clear()
  }

  /**
   * Live-updates ambient outdoor/indoor map lighting and procedural WebGPU weather atmosphere
   * in WorldEd Studio's Map Settings & Lighting Wizard.
   */
  applyEditorMapAtmosphere(settings: {
    readonly outdoorAmbientRgb: readonly [number, number, number]
    readonly indoorAmbientRgb: readonly [number, number, number]
    readonly dayPhase: AtmospherePhaseKind
    readonly weather: AtmosphereWeatherKind
    readonly torchLightPreview: boolean
  }): void {
    const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v)))
    const outR = clampByte(settings.outdoorAmbientRgb[0])
    const outG = clampByte(settings.outdoorAmbientRgb[1])
    const outB = clampByte(settings.outdoorAmbientRgb[2])
    const inR = clampByte(settings.indoorAmbientRgb[0])
    const inG = clampByte(settings.indoorAmbientRgb[1])
    const inB = clampByte(settings.indoorAmbientRgb[2])

    if (this.lightLayer && !this.lightLayer.destroyed) {
      if (this.lightLayer.dualAmbient) {
        this.lightLayer.setAmbientPair({
          outdoor: (outR << 16) | (outG << 8) | outB,
          indoor: (inR << 16) | (inG << 8) | inB,
        })
      } else {
        this.lightLayer.setAmbient([outR, outG, outB])
      }
      this.lightLayer.update()
      this.syncInstancedGroundLighting()
    }

    const overlay = this.ensureWeatherOverlay()
    if (overlay) {
      const screen = this.pixi?.screen
      overlay.configure({
        phase: settings.dayPhase,
        weather: settings.weather,
        torchActive: settings.torchLightPreview,
        screenWidth: screen?.width ?? 800,
        screenHeight: screen?.height ?? 600,
      })
    }
  }

  /**
   * Renders or moves a live isometric WorldEd entity marker/sprite inside `activeMap.objectGroup`
   * immediately upon placement, drag-move, or rotation in Studio Mode.
   */
  upsertEditorEntityMarker(
    entityId: string,
    spec: {
      readonly subType: string
      readonly label: string
      readonly tileX: number
      readonly tileY: number
      readonly offsetX?: number
      readonly offsetY?: number
      readonly rotation?: number
      readonly resourcePath?: string
    },
  ): void {
    const map = this.activeMap
    const targetGroup = map?.objectGroup ?? this.renderer?.stage
    if (!targetGroup) return

    type TaggedMarker = Container & {
      _gfx?: InstanceType<typeof PIXI.Graphics>
      _label?: InstanceType<typeof PIXI.Text>
      _artKey?: string
      _artPreview?: InstanceType<typeof PIXI.Sprite>
    }

    let marker = this.editorOverlaySprites.get(entityId) as TaggedMarker | undefined
    if (!marker || marker.destroyed) {
      marker = new PIXI.Container() as TaggedMarker
      marker.label = `worlded-entity-${entityId}`
      marker.eventMode = 'none'
      const gfx = new PIXI.Graphics()
      marker.addChild(gfx)
      marker._gfx = gfx
      const txt = new PIXI.Text({
        text: spec.label,
        style: {
          fontFamily: 'monospace',
          fontSize: 11,
          fill: 0xfef08a,
          stroke: { color: 0x0f172a, width: 3 },
        },
      })
      txt.anchor.set(0.5, 1.4)
      marker.addChild(txt)
      marker._label = txt
      targetGroup.addChild(marker)
      this.editorOverlaySprites.set(entityId, marker)
    } else if (marker.parent !== targetGroup) {
      targetGroup.addChild(marker)
    }

    const paletteByType: Record<string, number> = {
      Npc: 0x22c55e,
      Wall: 0x94a3b8,
      Portal: 0xf59e0b,
      Container: 0xa855f7,
      Trap: 0xef4444,
      Scenery: 0x14b8a6,
    }
    const color = paletteByType[spec.subType] ?? 0x38bdf8
    const gfx = marker._gfx
    if (gfx && !gfx.destroyed) {
      gfx.clear()
      // Isometric footprint + vertical pillar + facing indicator
      gfx.moveTo(0, -14)
      gfx.lineTo(28, 0)
      gfx.lineTo(0, 14)
      gfx.lineTo(-28, 0)
      gfx.closePath()
      gfx.fill({ color, alpha: 0.42 })
      gfx.stroke({ color: 0xffffff, width: 1.5, alpha: 0.9 })
      gfx.rect(-8, -34, 16, 30)
      gfx.fill({ color, alpha: 0.72 })
      gfx.stroke({ color: 0xf8fafc, width: 1.2, alpha: 0.95 })
      const rotRad = (((spec.rotation ?? 0) % 8) * Math.PI) / 4 - Math.PI / 2
      gfx.moveTo(0, 0)
      gfx.lineTo(Math.cos(rotRad) * 24, Math.sin(rotRad) * 14)
      gfx.stroke({ color: 0xfef08a, width: 2.2, alpha: 1 })
    }
    const labelNode = marker._label
    if (labelNode && !labelNode.destroyed && labelNode.text !== spec.label) {
      labelNode.text = spec.label
    }

    const wx = (spec.tileX - spec.tileY) * Sector.TileWidthHalf + (spec.offsetX ?? 0)
    const wy = (spec.tileX + spec.tileY) * Sector.TileHeightHalf + (spec.offsetY ?? 0)
    marker.position.set(wx, wy)
    marker.zIndex = (spec.tileX + spec.tileY) * 100 + 50

    if (spec.resourcePath) {
      const tagged = marker
      const nextKey = `${spec.subType}|${spec.resourcePath}|${spec.rotation ?? 0}`
      if (tagged._artKey !== nextKey) {
        tagged._artKey = nextKey
        void this.resolveEditorBrushPreviewTexture({
          kind: 'prototype',
          subType: spec.subType,
          resourcePath: spec.resourcePath,
          rotation: spec.rotation ?? 0,
        })
          .then(tex => {
            if (!tex || marker.destroyed || tagged._artKey !== nextKey) return
            if (!tagged._artPreview || tagged._artPreview.destroyed) {
              const art = new PIXI.Sprite(tex)
              art.eventMode = 'none'
              marker.addChildAt(art, Math.min(1, marker.children.length))
              tagged._artPreview = art
            } else {
              tagged._artPreview.texture = tex
            }
            const anchor = tex.defaultAnchor ?? { x: 0.5, y: 0.72 }
            tagged._artPreview.anchor.set(anchor.x, anchor.y)
            if (tagged._gfx && !tagged._gfx.destroyed) {
              tagged._gfx.clear()
              tagged._gfx.moveTo(0, -14)
              tagged._gfx.lineTo(28, 0)
              tagged._gfx.lineTo(0, 14)
              tagged._gfx.lineTo(-28, 0)
              tagged._gfx.closePath()
              tagged._gfx.fill({ color, alpha: 0.22 })
              tagged._gfx.stroke({ color: 0xffffff, width: 1.2, alpha: 0.65 })
            }
          })
          .catch(() => {})
      }
    }

    if (targetGroup.sortableChildren) targetGroup.sortChildren()
  }

  removeEditorEntityMarker(entityId: string): void {
    const marker = this.editorOverlaySprites.get(entityId)
    if (marker) {
      if (!marker.destroyed) marker.destroy({ children: true })
      this.editorOverlaySprites.delete(entityId)
    }
  }

  clearEditorEntityMarkers(): void {
    for (const marker of this.editorOverlaySprites.values()) {
      if (!marker.destroyed) marker.destroy({ children: true })
    }
    this.editorOverlaySprites.clear()
  }

  async addSector(sector: Sector, target: Container, objectGroup: Container, deferSort = false) {
    if (!sector.tiles) {
      lll(`Invalid sector`)
      return
    }

    const tileGroup = await this.addSectorFloorTiles(sector, target)

    if (sector.lights && this.client.options.standaloneMode !== true) {
      for (const light of sector.lights as unknown as MapLight[]) {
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
    const existingPreloadedSprite = preloaded
      ? (entity.visual?.classes?.current?.sprite ?? entity.visual?.classes?.normal?.sprite)
      : undefined
    if (!existingPreloadedSprite || !existingPreloadedSprite.artworkReady || existingPreloadedSprite.loading) {
      await this.onNewEntity(entity)
    }
    // A newer authoritative lifecycle can arrive while artwork is loading.
    if (!current() || excluded()) return
    if (entity.map && this.client.map && entity.map !== this.client.map) return

    const baseComponent = entity.base
    const location = baseComponent.location

    const visualComponent = entity.visual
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

    const sprite = visualClass.sprite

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
    const offset = baseComponent.offset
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
    const renderComponent = visualComponent.render
    if (renderComponent) {
      // The legacy converter stores opacity as an unsigned byte.
      if (typeof renderComponent.alpha === 'number' && Number.isFinite(renderComponent.alpha)) {
        sprite.iso.alpha = Math.max(0, Math.min(255, renderComponent.alpha)) / 255
      }

      // Process render flags
      if (renderComponent.flags) {
        //lll('render flags', renderComponent)
        const flags = renderComponent.flags

        for (const flag of flags) {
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

    const lightComponent = visualComponent.light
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
      const shader = this.renderer.getShader('GlowFilter')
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

    const pos = this.isometric.projector.unprojectAbsolute({
      x: location.x,
      y: location.y,
    })

    if (light.offset) {
      pos.x += light.offset.x
      pos.y += light.offset.y
    }

    const color = Scene.stringToColor(light.color as string)

    const resultLight = new Light()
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
      const rafId = (container as Container & { _rafId?: number })._rafId
      if (rafId !== undefined && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId)
      }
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
      const avatarCache = avatar as Container & {
        _lastAlive?: boolean
        _lastHpBarW?: number
        _targetX?: number
        _targetY?: number
        _rafId?: number
      }
      if (avatarCache._targetX === undefined || avatarCache._targetY === undefined) {
        avatar.position.set(projected.x, projected.y)
        avatarCache._targetX = projected.x
        avatarCache._targetY = projected.y
      } else if (avatarCache._targetX !== projected.x || avatarCache._targetY !== projected.y) {
        avatarCache._targetX = projected.x
        avatarCache._targetY = projected.y
        const distPx = Math.hypot(projected.x - avatar.position.x, projected.y - avatar.position.y)
        if (distPx > 360 || typeof requestAnimationFrame !== 'function') {
          if (avatarCache._rafId !== undefined && typeof cancelAnimationFrame === 'function') {
            cancelAnimationFrame(avatarCache._rafId)
            avatarCache._rafId = undefined
          }
          avatar.position.set(projected.x, projected.y)
        } else if (avatarCache._rafId === undefined) {
          let lastTs = performance.now()
          const stepTween = (now: number) => {
            if (!avatar || avatar.destroyed) {
              avatarCache._rafId = undefined
              return
            }
            const dt = Math.min(50, Math.max(1, now - lastTs))
            lastTs = now
            const tx = avatarCache._targetX ?? projected.x
            const ty = avatarCache._targetY ?? projected.y
            const dx = tx - avatar.position.x
            const dy = ty - avatar.position.y
            if (Math.hypot(dx, dy) <= 0.75) {
              avatar.position.set(tx, ty)
              avatarCache._rafId = undefined
              return
            }
            const alpha = 1 - Math.exp(-dt / 85)
            avatar.position.set(avatar.position.x + dx * alpha, avatar.position.y + dy * alpha)
            avatarCache._rafId = requestAnimationFrame(stepTween)
          }
          avatarCache._rafId = requestAnimationFrame(stepTween)
        }
      }
      avatar.alpha = member.prowling ? 0.45 : 1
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
        const rafId = (avatar as Container & { _rafId?: number })._rafId
        if (rafId !== undefined && typeof cancelAnimationFrame === 'function') {
          cancelAnimationFrame(rafId)
        }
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

  destroyEnhancedVisualLayers(): void {
    this.waterReflectionLayer?.destroy()
    this.waterReflectionLayer = null
    this.steampunkParticleLayer?.destroy()
    this.steampunkParticleLayer = null
  }

  static stringToColor(value: string | number | null | undefined): number | undefined {
    if (typeof value === 'number' && Number.isFinite(value)) return value >>> 0
    if (typeof value !== 'string') return undefined
    if (value.startsWith(`rgba`) || value.startsWith(`rgb`)) {
      const text = value.substring(value.indexOf(`(`) + 1, value.indexOf(`)`) - 1)
      const values = text.split(`,`)

      const r = Utils.parseInt(values[0])
      const g = Utils.parseInt(values[1])
      const b = Utils.parseInt(values[2])
      const a = values.length > 3 ? Utils.parseInt(values[3]) : 255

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
