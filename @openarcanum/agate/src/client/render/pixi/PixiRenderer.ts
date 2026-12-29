import ClientViewportCulling from '../../ClientViewportCulling'
import type { Sprite, Container, Filter, FederatedEvent, FederatedPointerEvent } from 'pixi.js'
interface RenderObject {
  id: string
  position: { x: number; y: number }
  angle: number
  hasComponent(component: typeof PixiRenderableComponent): boolean
  getComponent(component: typeof PixiRenderableComponent): PixiRenderableComponent
}
interface DisplayObject extends Container {
  data?: unknown
}
import type ClientEngine from '../../ClientEngine'

import PIXI from '../../libs/PIXI'
import BaseRenderer from '../BaseRenderer'
import PixiRenderableComponent from './PixiRenderableComponent'
import type { SceneResourceInventory } from '@zetta-app/microprofiler'
import { rendererProfile } from '../../../shared/profiler/runtime'
import ProfilerGpuTimer, { type GpuDiagnosticsTelemetrySnapshot } from './ProfilerGpuTimer'

/**
 * Pixi Renderer
 */
export default class PixiRenderer extends BaseRenderer {
  private readonly viewportCulling = new ClientViewportCulling()
  private readonly profilerGpu = new ProfilerGpuTimer()
  private lastInventoryProfileSession: string | undefined
  private readonly postRenderListeners = new Set<(canvas: HTMLCanvasElement, resolution: number) => void>()
  getGpuDiagnosticsSnapshot(): GpuDiagnosticsTelemetrySnapshot {
    return this.profilerGpu.getTelemetrySnapshot()
  }
  recordSceneInventory(inventory: SceneResourceInventory, frameId?: number): void {
    this.profilerGpu.recordSceneInventory(inventory, frameId)
  }
  clearViewportCulling(): void {
    this.viewportCulling.clear()
  }
  stop(): void {
    this.postRenderListeners.clear()
    this.profilerGpu.dispose()
    this.clearViewportCulling()
    super.stop()
  }
  addPostRenderListener(listener: (canvas: HTMLCanvasElement, resolution: number) => void): () => void {
    this.postRenderListeners.add(listener)
    return () => {
      this.postRenderListeners.delete(listener)
    }
  }
  private notifyPostRender(): void {
    if (this.postRenderListeners.size === 0) return
    const canvas = this.clientEngine.scene?.canvas
    if (!canvas) return
    const resolution = this.renderer.resolution || 1
    for (const listener of this.postRenderListeners) {
      listener(canvas, resolution)
    }
  }
  renderCurrentStageForObservers(): void {
    if (!this.isReady || this.stopped || this.postRenderListeners.size === 0) return
    const scene = this.clientEngine.scene
    this.viewport.update(0)
    if (scene.roofLayer) scene.roofLayer.updateVisibility(this.clientEngine.player?.base.location)
    this.viewportCulling.frame(this.clientEngine.map?.rootGroup, this.pixi.screen)
    if (scene.lightLayer) scene.lightLayer.update()
    scene.syncInstancedGroundLighting?.()
    this.renderer.render({ container: this.pixi.stage })
    this.notifyPostRender()
  }
  declare sprites: Record<string, Sprite>
  declare isReady: boolean
  declare stopped: boolean
  declare viewport: InstanceType<typeof PIXI.Viewport>
  declare layers: { base: InstanceType<typeof PIXI.Container> }

  constructor(clientEngine: ClientEngine) {
    super(clientEngine)
    this.sprites = {}
    this.isReady = false

    this.stopped = false
  }

  get stage() {
    return this.viewport
  }

  get pixi() {
    return this.clientEngine.scene.pixi
  }

  get renderer() {
    return this.pixi.renderer
  }

  /**
   *
   * @returns {Promise}
   */
  async init(): Promise<boolean | void> {
    await super.init()
    this.profilerGpu.attachRenderer(this.renderer)

    this.viewport = new PIXI.Viewport({
      screenWidth: window.innerWidth,
      screenHeight: window.innerHeight,
      worldWidth: 1000,
      worldHeight: 1000,

      events: this.renderer.events,
      // AGate advances the viewport from its own render scheduler.
      noTicker: true,
    })

    this.pixi.stage.addChild(this.viewport)

    // Viewport filters movement and pinch gestures; raw Pixi pointertap also
    // fires after a drag. Cancel/outside/leave releases are not gameplay clicks.
    this.viewport.on(
      'clicked',
      ({ event, world }: { event: FederatedEvent; world?: { readonly x: number; readonly y: number } }) => {
        if (event.type === 'pointerup' && event.target) {
          if (
            (event.target === this.viewport || event.target === this.pixi?.stage) &&
            world &&
            typeof this.clientEngine.scene?.pickInstancedGroundTile === 'function'
          ) {
            const picked = this.clientEngine.scene.pickInstancedGroundTile(world.x, world.y)
            if (picked) {
              this.onDisplayObjectClick(picked as unknown as DisplayObject)
              return
            }
          }
          this.onDisplayObjectClick(event.target)
        }
      },
    )
    this.viewport.on('pointerover', (event: FederatedPointerEvent) => {
      if (event.target) this.onDisplayObjectHover(event.target)
    })
    this.viewport.on('pointerout', () => this.onDisplayObjectHover(null))

    this.viewport.drag().pinch().wheel().decelerate().clampZoom({ minScale: 0.75, maxScale: 2.0 })

    // default layers
    this.layers = {
      base: new PIXI.Container(),
    }

    this.stage.addChild(this.layers.base)

    //container.setParent(parent)
    this.isReady = true
    return true
  }

  /**
   *
   * @param t
   * @param dt
   */
  draw(t: number, dt: number) {
    super.draw(t, dt)

    if (!this.isReady) {
      lll(`not ready`)
      return // assets might not have been loaded yet
    }

    for (const objId in this.sprites) {
      if (!Object.hasOwn(this.sprites, objId)) continue
      const objData = (this.gameEngine.world as unknown as { objects: Record<string, RenderObject> }).objects[objId]
      const sprite = this.sprites[objId]

      if (objData) {
        sprite.x = objData.position.x
        sprite.y = objData.position.y
        sprite.rotation = (objData.angle * Math.PI) / 180
      }
    }

    const scene = this.clientEngine.scene
    if (scene.roofLayer) scene.roofLayer.updateVisibility(this.clientEngine.player?.base.location)
    const culling = rendererProfile.begin('renderer', 'Viewport and culling')
    try {
      this.viewport.update(dt)
      this.viewportCulling.frame(this.clientEngine.map?.rootGroup, this.pixi.screen)
    } finally {
      rendererProfile.end(culling)
    }
    if (scene.lightLayer) scene.lightLayer.update()
    scene.syncInstancedGroundLighting?.()
    const floatingMap = this.clientEngine.map
    if (floatingMap?.rootGroup && typeof this.clientEngine.renderOriginalFloatingSpeech === 'function')
      this.clientEngine.renderOriginalFloatingSpeech(Math.floor(performance.now()) >>> 0, {
        world: floatingMap.rootGroup,
        width: this.pixi.screen.width,
        height: this.pixi.screen.height,
        zoomPolicy: 'screen-pixel-fixed',
      })
    const frameId = this.clientEngine.scene?.currentProfileFrameId
    if (rendererProfile.recording && this.lastInventoryProfileSession !== rendererProfile.session) {
      this.lastInventoryProfileSession = rendererProfile.session
      const breakdown = this.clientEngine.scene?.collectSceneBreakdown?.()
      if (breakdown) {
        // Keep frustum-culled nodes separate from disabledNodes so MicroProfiler's
        // shadowed-disabled-geometry detector flags only genuinely hidden/retained nodes.
        this.profilerGpu.recordSceneInventory(
          {
            totalNodes: breakdown.totalNodes,
            activeNodes: breakdown.activeNodes,
            disabledNodes: breakdown.disabledNodes,
          },
          frameId,
        )
      }
    } else if (!rendererProfile.recording) {
      this.lastInventoryProfileSession = undefined
    }
    const submit = rendererProfile.begin('renderer', 'Pixi draw submission')
    try {
      this.profilerGpu.beginFrame(this.renderer)
      this.renderer.render({ container: this.pixi.stage })
    } finally {
      this.profilerGpu.endFrame(frameId)
      rendererProfile.end(submit)
    }
    this.notifyPostRender()
  }

  /**
   *
   * @param obj
   */
  addObject(input: unknown) {
    const obj = input as RenderObject
    if (obj.hasComponent(PixiRenderableComponent)) {
      const renderable = obj.getComponent(PixiRenderableComponent)
      const sprite = (this.sprites[obj.id] = renderable.createRenderable()!)
      sprite.anchor.set(0.5, 0.5)
      sprite.position.set(obj.position.x, obj.position.y)
      this.layers.base.addChild(sprite)
    }
  }

  /**
   *
   * @param obj
   */
  removeObject(input: unknown) {
    const obj = input as RenderObject
    if (obj.hasComponent(PixiRenderableComponent)) {
      const sprite = this.sprites[obj.id]
      if (sprite) {
        this.sprites[obj.id].destroy()
        delete this.sprites[obj.id]
      }
    }
  }

  /**
   *
   * @param time
   * @param delta
   */
  update(time: number, delta: number) {
    this.draw(time, delta)
  }

  /**
   *
   * @returns {Promise<void>}
   */
  async start() {
    await super.start()
  }

  /**
   *
   * @param object
   */
  onDisplayObjectClick(object: DisplayObject) {}

  onDisplayObjectHover(object: DisplayObject | null) {}

  newFilter(name: string, options?: unknown): Filter {
    const FilterType = Reflect.get(PIXI.Filters2, name) as (new (options?: unknown) => Filter) | undefined
    if (!FilterType) throw new Error(`Unknown Pixi filter: ${name}`)
    return new FilterType(options)
  }
}
