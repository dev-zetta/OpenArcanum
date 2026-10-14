import type { Container, Filter as PixiFilter, Texture } from 'pixi.js'
import type { AssetDescriptor } from '../shared/assets/AssetLoader'
import type { VisualClass } from '../shared/entity/components/Visual'
import type { SpritesheetData, Point2Like } from './isometric/GeometryTypes'
interface AtlasDescriptor extends AssetDescriptor { spritesheet?: Spritesheet; stageName?: string }
interface Stage { name: string; spritesheet?: Spritesheet }
type SpritePlacement = 'object' | 'original-ground'
interface SpriteMeta {
  frameRate: number; animated?: boolean; triggerFrame?: number; imageExtension?: string
  /** Original ART format flags, exported with explicitly resolved resources. */
  sourceFlags?: number
  /** Number of physically exported directions; single-rotation ART stores one. */
  stageCount?: number
  /** Original palette IDs, including sparse slots; omitted only for legacy atlases. */
  paletteSlots?: readonly number[]
  /** Explicit ordinary-sprite projection for absent slots; requires declared 0. */
  paletteFallback?: 'zero'
}

function paletteSlot(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 3) {
    throw new Error(`Invalid sprite palette slot: ${String(value)}`)
  }
  return value
}

function selectPalette(visual: VisualClass, metadata: SpriteMeta | null, onlyZero = false, allowFallback = true): number {
  const explicit = visual.palette === undefined ? undefined : paletteSlot(visual.palette)
  const slots = metadata?.paletteSlots
  if (slots !== undefined) {
    if (!Array.isArray(slots) || !slots.length || slots.length > 4) throw new Error('Invalid sprite paletteSlots declaration')
    const present = new Set(Array.from(slots, paletteSlot))
    if (present.size !== slots.length) throw new Error('Duplicate sprite paletteSlots declaration')
  }
  const fallback = metadata?.paletteFallback
  if (fallback !== undefined) {
    if (fallback !== 'zero') throw new Error('Invalid sprite paletteFallback declaration')
    if (slots === undefined || !slots.includes(0)) throw new Error('Sprite paletteFallback requires declared palette slot 0')
  }
  // Roof's legacy variant also carries flip bookkeeping; tile sprites come
  // from the existing global atlas. Neither opts into ordinary palette hints.
  if (onlyZero) {
    if (explicit !== undefined && explicit !== 0) throw new Error('This sprite supports only palette slot 0')
    if (slots !== undefined && !slots.includes(0)) throw new Error('Sprite palette slot 0 is absent from paletteSlots')
    return 0
  }
  if (slots === undefined) {
    // Historical exports contain only palette 0 even when the converted entity
    // hints at another slot. An explicit request must never silently fall back.
    if (explicit !== undefined && explicit !== 0) throw new Error(`Sprite palette slot ${explicit} requires declared paletteSlots`)
    return 0
  }
  const hint = visual.variant === undefined ? 0 : paletteSlot(visual.variant)
  const selected = explicit ?? hint
  if (!slots.includes(selected)) {
    if (fallback === 'zero' && allowFallback) return 0
    throw new Error(`Sprite palette slot ${selected} is absent from paletteSlots`)
  }
  return selected
}

// Converted instances may inherit these values through Prototype's get trap;
// spreading the descriptor would copy only its sparse instance overrides.
// Capture the render contract by reading properties, without circular engine refs.
function snapshotVisual(source: Record<string, unknown>): VisualClass {
  const visual: VisualClass = {}
  for (const key of ['type', 'name', 'category', 'subcat', 'number', 'race', 'gender', 'armor', 'shield', 'weapon',
    'animation', 'version', 'side', 'stage', 'frame', 'rotation', 'part', 'display', 'layer', 'flipped', 'variant', 'palette', 'artIdentityVersion', 'resourcePath', 'rawId']) {
    const value = source[key]
    if (value !== undefined) visual[key] = value
  }
  for (const key of ['start', 'end'] as const) {
    const value = source[key]
    if (value && typeof value === 'object') {
      const transition = value as Record<string, unknown>
      visual[key] = { category: transition.category, version: transition.version }
    }
  }
  visual.stage ??= 'North'
  return visual
}
import { spriteAnimationMetadata, advanceSpriteAnimation } from './SpriteAnimation'
import type Scene from './Scene'
export type Meta = {  }
import Gfx from '../shared/enums/Gfx'
import Math from '../shared/misc/Math'
import IsoSprite from './isometric/Sprite'
import Utils from '../shared/misc/Utils'
import GfxPathBuilder from '../shared/assets/GfxPathBuilder'

import Spritesheet from './isometric/Spritesheet'
import Vec2 from '../shared/misc/Vec2'

export default class Sprite {
  declare meta: VisualClass
  declare portalStateFrame: number | undefined

  declare scene: Scene
  declare totalElapsed: number
  declare flipped: boolean
  declare stageKey: string
  declare frame: number
  declare frameKey: string
  declare frameRate: number
  declare triggerFrame: number | null
  declare path: string
  declare variant: number
  declare animated: boolean
  declare loading: boolean
  declare variants: Record<string, Stage>[]
  declare stages: Record<string, Stage>
  declare data: unknown
  declare offset: Vec2
  declare iso: IsoSprite & { data: Sprite }
  /** Current-playback presentation callback; load/change clears it synchronously.
   * Never use this observer to authorize a gameplay action. */
  declare onTriggerFrame: (() => void) | undefined
  private animationPosition = 0
  private firstAnimationAdvance = false
  private loadRevision = 0
  private visualSource: VisualClass | null = null
  private pendingDirection: string | null = null
  private singleSourceRotation = false
  private readonly placement: SpritePlacement

  private get originalResource(): boolean { return this.meta?.artIdentityVersion === 1 && this.meta.resourcePath !== undefined }
  private get originalGround(): boolean {
    return this.placement === 'original-ground' && this.originalResource && (this.type === Gfx.Types.Tile || this.type === Gfx.Types.Facade)
  }
  private setTexture(texture: Texture | string): void {
    if (this.originalGround && typeof texture !== 'string' && (texture.orig.width !== 78 || texture.orig.height !== 40)) {
      throw new Error('Original ground placement requires the source78x40 frame rectangle')
    }
    this.iso.texture = texture
    // Original tile_draw0x4D6950 uses the same fixed78x40 source/destination
    // rectangle for Tile and Facade. ART frame hotspots are not consulted.
    // Texture changes restore defaultAnchor, so reapply this placement policy.
    if (this.originalGround) this.iso.anchor.set(39 / 78, 39 / 40)
  }
  private get atlasStage(): string {
    if (this.singleSourceRotation) return 'North'
    if (this.originalResource) return String(this.stage)
    return this.type === Gfx.Types.Tile || this.type === Gfx.Types.Wall || this.type === Gfx.Types.Portal ? 'North' : String(this.stage)
  }


                   // stage key

  //meta: Meta

  /**
   *
   * @param scene
   */
  constructor(scene: Scene, placement: SpritePlacement = 'object') {
    this.scene = scene
    this.placement = placement
    this.totalElapsed = 0
    this.animated = false
    this.frameRate = 0
    this.triggerFrame = null
    this.loading = false
    this.frame = 0

    let sprite = new IsoSprite(this.scene.isometric) as IsoSprite & { data: Sprite }
    sprite.data = this

    this.iso = sprite

    this.variants = []
    this.stages = {}
  }

  /**
   *
   * @returns {integer}
   */
  /* get stageLength(): number {
    return this.texture.frameTotal
  }*/

  /**
   *
   * @returns {AssetLoader}
   */
  get assetLoader() {
    return this.scene.assetLoader
  }

  /**
   *
   * @returns {*}
   */
  get spritesheet() {
    const stage = this.atlasStage

    if (!this.stages[stage]) {
      lll(`No stage`, stage, this.stages, this)
      return null
    }

    return this.stages[stage].spritesheet
  }

  /**
   *
   * @returns {number}
   */
  get totalFrames(): number {
    const spritesheet = this.spritesheet
    return spritesheet ? spritesheet.totalFrames : 0
  }

  /**
   *
   * @returns {PIXI.Point}
   */
  getGlobalPosition() {
    let sprite = this.iso

    let position = sprite.getGlobalPosition()
    let bounds = this.iso.getBounds()
    // position.x -= (sprite.width * sprite.anchor.x) / 2
    //position.y -= sprite.height

    return position
  }

  /**
   *
   * @param key
   * @param options
   * @returns {Promise<Spritesheet>}
   */
  async loadSpritesheet(key: string, options: Record<string, unknown>): Promise<Spritesheet> {
    const spritesheet = this.getSpritesheetByKey(key)
    if (spritesheet) {
      return spritesheet
    }

    let descriptor = await this.scene.loadAsset(key, `atlas`, options) as AtlasDescriptor | null | undefined
    // Parallel sprite instances must share the canonical descriptor, including
    // the spritesheet assigned after the image promise resolves.
    descriptor = this.assetLoader.getCachedAsset(key) as AtlasDescriptor | undefined || descriptor

    if (!descriptor) throw new Error(`Missing atlas: ${key}`)
    if (descriptor.spritesheet) {
      return descriptor.spritesheet!
    }

    if (!descriptor.spritesheet) descriptor = Sprite.createSpritesheet(descriptor)
    return descriptor.spritesheet!
  }

  /**
   *
   * @param descriptor
   * @returns {*}
   */
  static createSpritesheet(descriptor: AtlasDescriptor): AtlasDescriptor & { spritesheet: Spritesheet } {
    let spritesheet = Spritesheet.newSpritesheet(
      descriptor.key,
      descriptor.image as ImageBitmap,
      descriptor.meta as SpritesheetData
    )

    descriptor.spritesheet = spritesheet

    delete descriptor.image
    delete descriptor.meta

    return descriptor as AtlasDescriptor & { spritesheet: Spritesheet }
  }

  /**
   *
   * @returns {*}
   */
  get type() {
    return Gfx.Types.get(this.meta.type as string)
  }

  /**
   *
   * @returns {*}
   */
  get stage(): string {
    return this.meta?.stage as string
  }

  /**
   *
   * @param stage
   */
  set stage(stage: string) {
    if (this.meta) this.meta.stage = stage
    this.pendingDirection = stage
    if (this.visualSource) this.visualSource.stage = stage
  }

  /*get frame() {
    return this.meta.frame
  }

  set frame(frame) {
    this.meta.frame = frame
  }*/

  /**
   *
   * @returns {Promise<void>}
   * @param source
   */
  async load(source: Record<string, unknown>, initialFrame?: number): Promise<void> {
    const revision = ++this.loadRevision
    this.onTriggerFrame = undefined
    this.pendingDirection = null
    this.loading = true
    try {
      await this.loadFrames(source, revision, initialFrame)
    } catch (error) {
      if (revision === this.loadRevision) {
        // A replacement observer belongs to that attempted playback, never to
        // the previous asset retained when the replacement cannot be loaded.
        this.onTriggerFrame = undefined
        if (!this.iso.destroyed) throw error
      }
    } finally {
      if (revision === this.loadRevision) this.loading = false
    }
  }

  async loadFrames(source: Record<string, unknown>, revision = this.loadRevision, initialFrame?: number): Promise<void> {
    if (!Utils.isObject(source) || source.type === undefined) throw new Error('Sprite descriptor requires a type')
    // Preserve the caller's live direction field through stage's setter while
    // keeping the loaded asset's identity independent of later source changes.
    const visual = snapshotVisual(source), type = Gfx.Types.get(visual.type as string)
    if (!type) throw new Error(`Unsupported sprite type: ${String(visual.type)}`)
    const path = GfxPathBuilder.build(visual)
    const originalResource = visual.artIdentityVersion === 1 && visual.resourcePath !== undefined
    if (originalResource && (type === Gfx.Types.Wall || type === Gfx.Types.Portal)) {
      const rawId = visual.rawId
      if (typeof rawId !== 'number' || !Number.isSafeInteger(rawId) || rawId < 0 || rawId > 0xffffffff ||
          rawId >>> 28 !== (type === Gfx.Types.Wall ? 1 : 3)) throw new Error('Resolved original Wall/Portal requires its matching rawId')
    }
    let singleSourceRotation = false
    let variant = 0
    const current = () => revision === this.loadRevision && !this.iso.destroyed
    let selectedFrame = initialFrame ?? visual.frame ?? 0
    if (type === Gfx.Types.Portal && this.portalStateFrame !== undefined) selectedFrame = this.portalStateFrame
    const stages: Record<string, Stage> = {}
    let timing = { frameRate: 0, triggerFrame: null as number | null, animated: false }
    let texture: ReturnType<Spritesheet['getTextureByIndex']>
    if (type === Gfx.Types.Tile && visual.resourcePath === undefined) {
      variant = selectPalette(visual, null, true)
      const frameKey = `${path}/${variant}/${visual.stage}/Sprite.gif`
      texture = this.getSpritesheetByKey('tiles')?.textures[frameKey] ?? null
      if (!texture) throw new Error(`Missing tile atlas frame: ${frameKey}`)
    } else {
      const spritePath = `${AGate.getDataPath('Gfx/2D')}/${path}`
      const raw = await this.assetLoader.loadJsonFile(`${spritePath}/Meta.json`) as SpriteMeta | null
      if (!current()) return
      if (!raw) throw new Error(`Missing converted sprite: ${spritePath}/Meta.json`)
      if (raw.stageCount !== undefined && raw.stageCount !== 1 && raw.stageCount !== 8) throw new Error('Invalid sprite stageCount declaration')
      if (raw.sourceFlags !== undefined && (!Number.isInteger(raw.sourceFlags) || raw.sourceFlags < 0 || raw.sourceFlags > 0x3f)) throw new Error('Invalid sprite sourceFlags declaration')
      if (raw.stageCount !== undefined && raw.sourceFlags !== undefined && raw.stageCount !== ((raw.sourceFlags & 1) ? 1 : 8)) throw new Error('Sprite stageCount disagrees with sourceFlags')
      if (originalResource) {
        if (raw.sourceFlags === undefined) throw new Error('Resolved original artwork requires valid sourceFlags')
        if (raw.paletteSlots === undefined) throw new Error('Resolved original artwork requires declared paletteSlots')
      }
      // The original loader aliases absent directions to rotation0. Preserve
      // requested actor direction so a later eight-direction animation uses it.
      singleSourceRotation = raw.stageCount === 1 || (raw.stageCount === undefined && raw.sourceFlags !== undefined && (raw.sourceFlags & 1) !== 0)
      // Validate extension before any image load, including malformed metadata.
      const imageExtension = raw.imageExtension ?? (AGate.Const as { Sprite?: { DefaultExt?: string } })?.Sprite?.DefaultExt ?? 'gif'
      if (!['gif', 'png'].includes(imageExtension)) throw new Error(`Unsupported sprite image extension: ${imageExtension}`)
      // Original source resolvers record a proved palette alias in the final
      // descriptor. Do not invent another alias while loading the atlas.
      variant = selectPalette(visual, raw, type === Gfx.Types.Roof && !originalResource, !originalResource)
      const variantPath = `${spritePath}/${variant}`, keyPrefix = `${path}/${variant}`
      const stageDirs = await this.assetLoader.findDirs(variantPath)
      if (!current()) return
      // ZIP listings are maps; loose exported atlases return directory paths.
      const stageNames = Array.isArray(stageDirs)
        ? stageDirs.map(directory => directory.replace(/\\/g, '/').replace(/\/+$/, '').split('/').at(-1)!)
        : [...stageDirs.keys()]
      for (const stageName of stageNames) {
        const name = String(stageName), assetKey = `${keyPrefix}/${name}`
        const spritesheet = this.getSpritesheetByKey(assetKey) ?? await this.loadSpritesheet(assetKey, {
          texture: `${variantPath}/${name}/Sprite.${imageExtension}`, data: `${variantPath}/${name}/Stage.json`, stageName: name,
        })
        if (!current()) return
        stages[name] = { name, spritesheet }
      }
      // A live direction change during this same object's load remains visible;
      // identity/animation still use the captured descriptor and loaded path.
      if (this.pendingDirection !== null) visual.stage = this.pendingDirection
      else if (source === this.visualSource && source.stage !== undefined) visual.stage = source.stage as string | number
      const direction = singleSourceRotation ? 'North' : originalResource ? String(visual.stage) :
        type === Gfx.Types.Portal || type === Gfx.Types.Wall ? 'North' : String(visual.stage)
      const sheet = stages[direction]?.spritesheet
      if (!sheet) throw new Error(`Missing sprite direction: ${path}/${direction}`)
      timing = spriteAnimationMetadata(raw, sheet.totalFrames)
      // Door state may advance while metadata or atlases are pending. Commit
      // the latest authoritative pose rather than the load's earlier capture.
      if (type === Gfx.Types.Portal && this.portalStateFrame !== undefined) selectedFrame = this.portalStateFrame
      if (!Number.isInteger(selectedFrame) || selectedFrame < 0 || selectedFrame >= sheet.totalFrames) throw new Error(`Invalid sprite frame: ${selectedFrame}`)
      // Every direction may be selected later without another metadata load.
      for (const stage of Object.values(stages)) spriteAnimationMetadata(raw, stage.spritesheet!.totalFrames)
      texture = sheet.getTextureByIndex(selectedFrame)
      if (!texture) throw new Error(`Missing sprite atlas frame: ${path}/${direction}/${selectedFrame}`)
    }
    if (!current()) return
    this.meta = visual; this.visualSource = source
    this.singleSourceRotation = singleSourceRotation
    if (this.pendingDirection !== null) this.visualSource.stage = this.pendingDirection
    this.path = path; this.variant = variant; this.stages = stages; this.variants = []; this.variants[variant] = stages
    this.frameRate = timing.frameRate; this.triggerFrame = timing.triggerFrame; this.animated = timing.animated
    if (type !== Gfx.Types.Portal) this.portalStateFrame = undefined
    this.frame = selectedFrame; this.animationPosition = selectedFrame; this.totalElapsed = 0; this.firstAnimationAdvance = true
    this.setTexture(texture!)
    const keys = this.generateKeys(); this.stageKey = keys.stageKey; this.frameKey = keys.frameKey
  }

  /**
   * Generate sprite key and frame key according to current state
   * @returns {{key: string, frame: string}}
   */
  generateKeys(): { stageKey: string; frameKey: string } {
    let frameKey, stageKey
    let currentPath = `${this.path}/${this.variant}`

    switch (this.type) {
      case Gfx.Types.Tile:
        if (this.meta.resourcePath === undefined) {
          stageKey = `tiles`
          frameKey = `${currentPath}/${this.stage}/Sprite.gif`
        } else {
          stageKey = `${currentPath}/${this.atlasStage}`
          frameKey = `${stageKey}/${this.frame}`
        }
        break
      case Gfx.Types.Wall:
        stageKey = `${currentPath}/${this.atlasStage}`
        frameKey = `${stageKey}/${this.frame}`
        break
      case Gfx.Types.Portal:
        stageKey = `${currentPath}/${this.atlasStage}`
        frameKey = `${stageKey}/${this.frame}`
        break
      default:
        stageKey = `${currentPath}/${this.atlasStage}`
        frameKey = `${stageKey}/${this.frame}`
        break
    }

    return { stageKey, frameKey }
  }

  /**
   *
   * @param data
   */
  setData(data: unknown) {
    this.data = data
  }

  /**
   *
   * @param index
   */
  setFrame(index: number) {
    const spritesheet = this.spritesheet
    if (!spritesheet) return
    if (!Number.isInteger(index) || index < 0 || index >= spritesheet.totalFrames) throw new Error(`Invalid sprite frame: ${index}`)
    const texture = spritesheet.getTextureByIndex(index)
    if (!texture) throw new Error(`Missing sprite frame texture: ${index}`)
    // Authority presentation refreshes the same frame when direction changes.
    // Repainting it must not repeatedly reset the animation's fractional clock.
    if (index !== this.frame) { this.animationPosition = index; this.totalElapsed = 0; this.firstAnimationAdvance = false }
    this.frame = index; this.setTexture(texture)
    const keys = this.generateKeys(); this.stageKey = keys.stageKey; this.frameKey = keys.frameKey
  }

  // Door poses are committed server state, not a looping decoration animation.
  setPortalState(frame: number) {
    if (this.type !== Gfx.Types.Portal || !Number.isInteger(frame) || frame < 0 || frame >= this.totalFrames) {
      throw new Error(`Unsupported portal pose: ${frame}`)
    }
    this.portalStateFrame = frame
    this.totalElapsed = 0
    this.setFrame(frame)
    this.frameKey = this.generateKeys().frameKey
  }

  /**
   *
   * @param key
   */
  setFrameByKey(key: string) {
    let sprite = this.iso
    this.setTexture(key)
    this.frameKey = key
  }

  /**
   *
   * @param stage
   */
  setStage(stage: string) {
    if (stage === this.stage) {
      return
    }

    lll(`Changing to stage ${stage}`)
    this.stage = stage
    //let { stageKey, frameKey } = this.generateKeys()
    //
    //this.stageKey = stageKey

    this.setFrame(this.frame)
  }

  /**
   *
   * @returns {boolean}
   */
  isValid(): boolean {
    return !!this.iso
  }

  /**
   * move sprite, pixel based
   * @param x
   * @param y
   */
  move(x: number, y: number) {
    //let delta = (elapsed % 1001) / 1000;
    let sprite = this.iso

    //lll('iso move', x ,y )
    sprite.isoMove(x, y)
    sprite.postUpdate()
  }

  /**
   *
   * @param x
   * @param y
   */
  setPosition(x: number, y: number) {
    let sprite = this.iso
    sprite.isoX = x
    sprite.isoY = y
    //lll(this.iso.offset)
    sprite.postUpdate()
  }

  /**
   *
   * @param elapsed
   * @param speed
   */
  update(elapsed: number, speed: number = 1.0) {
    if (this.loading || this.iso.destroyed || this.portalStateFrame !== undefined || !this.frameRate) return
    const spritesheet = this.spritesheet
    if (!spritesheet) return
    const next = advanceSpriteAnimation({ position: this.animationPosition, firstAdvance: this.firstAnimationAdvance },
      { frameRate: this.frameRate, animated: this.animated, triggerFrame: this.triggerFrame }, spritesheet.totalFrames, elapsed, speed)
    const texture = spritesheet.getTextureByIndex(next.frame)
    if (!texture) throw new Error(`Missing sprite frame texture: ${next.frame}`)
    this.animationPosition = next.position; this.firstAnimationAdvance = next.firstAdvance
    this.totalElapsed = Math.min(Number.MAX_SAFE_INTEGER, this.totalElapsed + elapsed * speed)
    this.frame = next.frame; this.setTexture(texture)
    const keys = this.generateKeys(); this.stageKey = keys.stageKey; this.frameKey = keys.frameKey
    // Commit presentation before invoking a callback that may seek/change/load.
    if (next.triggered) this.onTriggerFrame?.()
  }

  /**
   *
   * @param mode
   */
  setBlendMode(mode: string) {
    switch (mode) {
      case `BlendAdd`:
        mode = `ADD`
        break
      case `BlendMul`:
        mode = `MULTIPLY`
        break
      default:
        lll(`unknown blend mode`)
        return
    }
    this.iso.setBlendMode(mode)
  }

  /**
   *
   * @param color
   */
  setTint(color: string) {
    this.iso.tint = color
  }

  /**
   *
   * @param data
   * @returns {Promise<void>}
   */
  async change(data: Record<string, unknown>) {
    await this.load(data, 0)
  }

  /**
   *
   * @param name
   */
  setPipeline(name: string) {
    let sprite = this.iso
    throw new Error(`Named pipelines are unsupported by the Pixi renderer: ${name}`)
  }

  /**
   *
   * @param key
   * @returns {*}
   */
  getSpritesheetByKey(key: string): Spritesheet | undefined {
    let descriptor = this.assetLoader.getCachedAsset(key) as AtlasDescriptor | undefined
    if (!descriptor) {
      //lll(`Sprite not in cache!`, key)
      return
    }

    if (!descriptor.spritesheet) {
      //lll(`Spritesheet missing!`, descriptor)
      return
    }

    return descriptor.spritesheet!
  }

  /**
   *
   * @param spritesheet
   */
  setFilter(...args: PixiFilter[]) {
    this.iso.filters = [...args]
  }

  /**
   *
   * @param target - group
   * @param x
   * @param y
   * @param z
   * @param offset
   */
  addToScene(
    target: Container,
    x: number,
    y: number,
    z: number = 0,
    offset: Point2Like | null = null
  ) {
    let hotspotShiftX = 0, hotspotShiftY = 0
    if (this.originalResource && (this.type === Gfx.Types.Wall || this.type === Gfx.Types.Portal)) {
      // Frame_data0x5032B8..0x5032D1 adjusts the requested Wall/Portal
      // rotation's hotspot before mirroring, even when its ART stores North only.
      const requestedRotation = (this.meta.rawId as number) >>> 11 & 7
      if (requestedRotation < 2 || requestedRotation > 5) { hotspotShiftX = -40; hotspotShiftY = 20 }
    }
    const sourceMirror = this.originalResource && this.meta.flipped && this.type !== Gfx.Types.Tile && this.type !== Gfx.Types.Roof && this.type !== Gfx.Types.Facade
    // Rendered objects use frame_data's width-hotX-2 flag mirror. Tile_draw
    // instead blits a fixed78x40 rectangle at location_xy+(1,0), independently
    // of frame_data hotspots; its symmetric source anchor needs no flip offset.
    // Shifted Wall/Portal use +40/-38 X and -20 Y. Roof has its own anchor rule.
    this.offset = new Vec2((offset ? offset.x : 0) + (sourceMirror ? hotspotShiftX + 2 : -hotspotShiftX),
      (offset ? offset.y : 0) - hotspotShiftY)

    //if (this.type === Gfx.Types.Tile)
    //  console.log(x, y, z, offset)

    if (this.type === Gfx.Types.Tile && this.meta.resourcePath === undefined) {
      let { stageKey, frameKey } = this.generateKeys()
      //lll(`tile`, frameKey)
      this.setFrameByKey(frameKey)
    } else {
    }

    let sprite = this.iso
    sprite.addToContainer(target, x, y, z, this.offset)

    sprite.eventMode = 'static'

    if (this.originalResource) {
      // Cached map roots may attach the same sprite again. Reapplication must
      // preserve its orientation rather than repeatedly toggling the sign.
      sprite.scale.x = Math.abs(sprite.scale.x) * (this.meta.flipped && this.type !== Gfx.Types.Facade ? -1 : 1)
      sprite.resetIsoBounds()
    } else if (this.meta.flipped && this.type !== Gfx.Types.Facade) {
      //this.sprite.originX = 0.5;
      sprite.scale.x *= -1
      sprite.resetIsoBounds()
    }
  }

  onResourceLoaded(descriptor: AtlasDescriptor, firstTime?: boolean) {
    // let stageName = Utils.getFileName(descriptor.key)

    let stage = this.stages[descriptor.stageName!]
    if (!stage) {
      lll(`No stage`)
    }

    let spritesheet = this.getSpritesheetByKey(descriptor.key)
    if (firstTime || !spritesheet) {
      //lll('spritesheet', descriptor)
      descriptor = Sprite.createSpritesheet(descriptor)
      spritesheet = descriptor.spritesheet
    }

    // if (this.stageKey == 'Critter/Human/Male/ChainMail/None/Unarmed/Stand/0/South') {
    //   lll('fdfsfdsfsdf', descriptor, spritesheet)
    //}

    stage.spritesheet = spritesheet
    //if (descriptor.stageName === this.stage) {
    this.setFrame(this.frame)
    //}
  }
}
