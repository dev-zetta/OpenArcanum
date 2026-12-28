import type { Container, Filter as PixiFilter, Texture } from 'pixi.js'
import type { AssetDescriptor } from '../shared/assets/AssetLoader'
import type { VisualClass } from '../shared/entity/components/Visual'
import { snapshotVisual } from './SpriteVisual'
import type { SpritesheetData, Point2Like } from './isometric/GeometryTypes'
interface AtlasDescriptor extends AssetDescriptor {
  spritesheet?: Spritesheet
  stageName?: string
}
interface Stage {
  name: string
  spritesheet?: Spritesheet
}
interface PreparedSpriteClip {
  readonly scene: Scene
  readonly loader: Sprite['assetLoader']
  readonly path: string
  readonly variant: number
  readonly metadata: Readonly<SpriteMeta>
  readonly stages: Readonly<Record<string, Stage>>
}
type SpritePlacement = 'object' | 'original-ground'
interface SpriteMeta {
  frameRate: number
  animated?: boolean
  triggerFrame?: number
  imageExtension?: string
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

function selectPalette(
  visual: VisualClass,
  metadata: SpriteMeta | null,
  onlyZero = false,
  allowFallback = true,
): number {
  const explicit = visual.palette === undefined ? undefined : paletteSlot(visual.palette)
  const slots = metadata?.paletteSlots
  if (slots !== undefined) {
    if (!Array.isArray(slots) || !slots.length || slots.length > 4)
      throw new Error('Invalid sprite paletteSlots declaration')
    const present = new Set(Array.from(slots, paletteSlot))
    if (present.size !== slots.length) throw new Error('Duplicate sprite paletteSlots declaration')
  }
  const fallback = metadata?.paletteFallback
  if (fallback !== undefined) {
    if (fallback !== 'zero') throw new Error('Invalid sprite paletteFallback declaration')
    if (slots === undefined || !slots.includes(0))
      throw new Error('Sprite paletteFallback requires declared palette slot 0')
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
    if (explicit !== undefined && explicit !== 0)
      throw new Error(`Sprite palette slot ${explicit} requires declared paletteSlots`)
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

import { spriteAnimationMetadata, advanceSpriteAnimation } from './SpriteAnimation'
import type Scene from './Scene'
export type Meta = {}
import Gfx from '../shared/enums/Gfx'
import Math from '../shared/misc/Math'
import IsoSprite from './isometric/Sprite'
import PIXI from './libs/PIXI'
import Utils from '../shared/misc/Utils'
import GfxPathBuilder from '../shared/assets/GfxPathBuilder'
import { tryLoadUnifiedActorAtlasClip } from './ActorAtlasRuntime'
import { tryLoadUnifiedWorldAtlasClip } from './WorldPropAtlasRuntime'

import Spritesheet from './isometric/Spritesheet'
import Vec2 from '../shared/misc/Vec2'
import { effectiveWading } from '../shared/entity/EntityTerrain'
import { createAlphaHitArea } from './AlphaHitArea'
import { nativeWadingGeometry, NativeWadingFilter } from './render/NativeWading'
import type { NativeWadingGeometry } from './render/NativeWading'
import { nativeWallOcclusionGeometry } from './render/NativeWallOcclusion'
import type { NativeWallOcclusionGeometry, WallOcclusionSides } from './render/NativeWallOcclusion'
import { nativeRoofOcclusionGeometry } from './render/NativeRoofOcclusion'
import type { NativeRoofOcclusionGeometry, NativeRoofOcclusionInput } from './render/NativeRoofOcclusion'

const kSpriteMeta = Symbol('spriteMeta')
const kSpriteData = Symbol('spriteData')
const kSpriteIso = Symbol('spriteIso')
const kCullMetaRef = Symbol('cullMetaRef')
const kCullDataRef = Symbol('cullDataRef')
const kRenderHook = Symbol('renderHook')

import type AssetLoader from '../shared/assets/AssetLoader'

const spriteMetaCache = new WeakMap<AssetLoader, Map<string, Promise<SpriteMeta | null>>>()
const spriteStageDirsCache = new WeakMap<AssetLoader, Map<string, Promise<readonly string[]>>>()

function loadCachedSpriteMeta(loader: AssetLoader, metaPath: string): Promise<SpriteMeta | null> {
  if (!(loader.loadedAssets instanceof Map)) {
    return loader.loadJsonFile(metaPath) as Promise<SpriteMeta | null>
  }
  let map = spriteMetaCache.get(loader)
  if (!map) {
    map = new Map()
    spriteMetaCache.set(loader, map)
  }
  let pending = map.get(metaPath)
  if (!pending) {
    pending = (loader.loadJsonFile(metaPath) as Promise<SpriteMeta | null>).then(
      res => {
        if (!res) map!.delete(metaPath)
        return res
      },
      err => {
        map!.delete(metaPath)
        throw err
      },
    )
    map.set(metaPath, pending)
  }
  return pending
}

function loadCachedStageNames(loader: AssetLoader, variantPath: string): Promise<readonly string[]> {
  if (!(loader.loadedAssets instanceof Map)) {
    return loader
      .findDirs(variantPath)
      .then(stageDirs =>
        Array.isArray(stageDirs)
          ? stageDirs.map(directory => directory.replace(/\\/g, '/').replace(/\/+$/, '').split('/').at(-1)!)
          : [...stageDirs.keys()],
      )
  }
  let map = spriteStageDirsCache.get(loader)
  if (!map) {
    map = new Map()
    spriteStageDirsCache.set(loader, map)
  }
  let pending = map.get(variantPath)
  if (!pending) {
    pending = loader.findDirs(variantPath).then(
      stageDirs =>
        Array.isArray(stageDirs)
          ? stageDirs.map(directory => directory.replace(/\\/g, '/').replace(/\/+$/, '').split('/').at(-1)!)
          : [...stageDirs.keys()],
      err => {
        map!.delete(variantPath)
        throw err
      },
    )
    map.set(variantPath, pending)
  }
  return pending
}

export default class Sprite {
  [kSpriteMeta]!: VisualClass;
  [kSpriteData]: unknown = undefined;
  [kSpriteIso]!: IsoSprite & { data: Sprite };
  [kCullMetaRef]: object | null = null;
  [kCullDataRef]: object | null = null;
  [kRenderHook]: ((renderer?: unknown) => void) | null = null
  private _isSingleFrameStage = false

  private isWadingCapableData(): boolean {
    if (this.placement === 'original-ground') return false
    const data = this[kSpriteData]
    if (!data || typeof data !== 'object') return false
    try {
      const base = (data as { base?: { type?: unknown } }).base
      if (!base || typeof base !== 'object') return false
      const type = base.type
      return type === 'Pc' || type === 'Npc'
    } catch {
      return false
    }
  }

  private ensureRenderHook(): void {
    if (this[kSpriteIso].destroyed) return
    this[kRenderHook] ??= (renderer?: unknown) => {
      this.refreshTerrainPresentation()
      this.refreshWallOcclusionPresentation()
      this.refreshRoofOcclusionPresentation()
      if (
        this[kSpriteIso].inlineOcclusion !== null &&
        renderer !== null &&
        typeof renderer === 'object' &&
        'screen' in renderer
      ) {
        const screen = (renderer as { screen?: { x: number; y: number; width: number; height: number } }).screen
        this[kSpriteIso].markOcclusionRenderDirty(screen)
      }
    }
    if (this[kSpriteIso].onRender === null) {
      this[kSpriteIso].onRender = this[kRenderHook]
      if (this.placement === 'original-ground') IsoSprite._bumpGroundCullingEpoch()
    }
  }

  private syncRenderHook(): void {
    if (this[kSpriteIso].destroyed || this.placement === 'original-ground') return
    const needed =
      this.wallSideFlags !== null || this.roofInput !== null || this.wadingFilter !== null || this.isWadingCapableData()
    if (needed) {
      this.ensureRenderHook()
    } else if (this[kRenderHook] !== null && this[kSpriteIso].onRender === this[kRenderHook]) {
      this[kSpriteIso].onRender = null
    }
  }
  get meta(): VisualClass {
    return this[kSpriteMeta]
  }
  set meta(value: VisualClass) {
    this[kSpriteMeta] = value
    const t = value && typeof value === 'object' ? Object.getOwnPropertyDescriptor(value, 'type')?.value : undefined
    this[kCullMetaRef] = t === 'Tile' || t === 'Facade' ? value : null
    if (this.placement === 'original-ground') IsoSprite._bumpGroundCullingEpoch()
  }
  get data(): unknown {
    return this[kSpriteData]
  }
  set data(value: unknown) {
    this[kSpriteData] = value
    let valid = false
    if (value && typeof value === 'object') {
      const t = Object.getOwnPropertyDescriptor(value, 'type')?.value
      if (t === 'Tile' || t === 'Facade') {
        valid = true
        let level = 0
        for (let cur: object | null = value; cur; cur = Object.getPrototypeOf(cur)) {
          if (++level > 64 || Object.hasOwn(cur, 'base') || Object.hasOwn(cur, 'visual')) {
            valid = false
            break
          }
        }
      }
    }
    this[kCullDataRef] = valid ? (value as object) : null
    if (this.placement === 'original-ground') IsoSprite._bumpGroundCullingEpoch()
    else if (this[kSpriteIso]) this.syncRenderHook()
  }
  get iso(): IsoSprite & { data: Sprite } {
    return this[kSpriteIso]
  }
  set iso(value: IsoSprite & { data: Sprite }) {
    this[kSpriteIso] = value
  }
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
  declare offset: Vec2
  /** Current-playback presentation callback; load/change clears it synchronously.
   * Never use this observer to authorize a gameplay action. */
  declare onTriggerFrame: (() => void) | undefined
  private animationPosition = 0
  private firstAnimationAdvance = false
  private loadRevision = 0
  private loadTask: Promise<void> | null = null
  private loadedRevision: number | null = null
  private visualSource: VisualClass | null = null
  private pendingDirection: string | null = null
  private singleSourceRotation = false
  private readonly placement: SpritePlacement
  private wadingFilter: NativeWadingFilter | null = null
  private terrainPlan: NativeWadingGeometry | null = null
  private wallSideFlags: WallOcclusionSides | null = null
  private wallPlan: NativeWallOcclusionGeometry | null = null
  private roofInput: NativeRoofOcclusionInput | null = null
  private roofPlan: NativeRoofOcclusionGeometry | null = null
  #loadedClip: PreparedSpriteClip | null = null
  #preparedClips = new Map<string, PreparedSpriteClip>()
  /** Bounded presentation diagnostic; unsupported modes retain baseline art. */
  get terrainPresentation(): NativeWadingGeometry | null {
    return this.terrainPlan
  }
  get wallOcclusionPresentation(): NativeWallOcclusionGeometry | null {
    return this.wallPlan
  }
  get roofOcclusionPresentation(): NativeRoofOcclusionGeometry | null {
    return this.roofPlan
  }

  private syncInlineOcclusion(): void {
    if (this.iso.destroyed) return
    if (this.wallPlan?.supported && this.wallSideFlags) {
      this.iso.setInlineOcclusion({
        kind: 'wall',
        alphaLeft: globalThis.Math.round(this.wallPlan.alphaLeft * 255),
        alphaRight: globalThis.Math.round(this.wallPlan.alphaRight * 255),
      })
      return
    }
    if (this.roofPlan?.supported && this.roofPlan.fade && !this.roofPlan.fill) {
      this.iso.setInlineOcclusion({
        kind: 'roof',
        corners: this.roofPlan.corners,
      })
      return
    }
    this.iso.setInlineOcclusion(null)
  }

  setRoofOcclusion(presentation: NativeRoofOcclusionInput | null): void {
    if (presentation !== null) {
      nativeRoofOcclusionGeometry(presentation)
    }
    this.roofInput =
      presentation === null
        ? null
        : Object.freeze({ aid: presentation.aid, corners: Object.freeze([...presentation.corners]) })
    this.syncRenderHook()
    this.refreshRoofOcclusionPresentation()
  }
  refreshRoofOcclusionPresentation(): void {
    if (this.iso.destroyed) return
    this.roofPlan = null
    // Floor tiles and ordinary objects have no roof input. Resolve ancestry
    // only for an active effect; inline batcher attributes avoid per-sprite Filter RTTs.
    if (this.roofInput) {
      let blendMode = 'normal',
        found = false,
        axisAligned = true
      for (let target: Container | null = this.iso; target; target = target.parent) {
        if (!found && target.blendMode !== 'inherit') {
          blendMode = target.blendMode
          found = true
        }
        if (
          ![target.rotation, target.scale.x, target.scale.y, target.skew.x, target.skew.y].every(Number.isFinite) ||
          globalThis.Math.abs(globalThis.Math.sin(target.rotation)) > 1e-8 ||
          globalThis.Math.cos(target.rotation) < 0 ||
          target.skew.x !== 0 ||
          target.skew.y !== 0 ||
          target.scale.x === 0 ||
          target.scale.y <= 0
        )
          axisAligned = false
      }
      this.roofPlan = nativeRoofOcclusionGeometry({ ...this.roofInput, blendMode, alpha: this.iso.alpha, axisAligned })
    }
    this.syncInlineOcclusion()
  }

  /** The client-world occlusion controller owns these transient side bits.
   * Converted flags, serialized alpha, sprite picking and shared ART stay intact. */
  setWallOcclusion(sideFlags: WallOcclusionSides | null): void {
    if (sideFlags !== null && ![0, 2, 4, 6].includes(sideFlags)) throw new Error('Invalid wall occlusion sides')
    this.wallSideFlags = sideFlags
    this.syncRenderHook()
    this.refreshWallOcclusionPresentation()
    this.refreshRoofOcclusionPresentation()
  }

  refreshWallOcclusionPresentation(): void {
    if (this.iso.destroyed) return
    const entity = this.data as {
      base?: { type?: string; flags?: { has(flag: string): boolean } }
      visual?: { render?: { flags?: { has(flag: string): boolean } } }
    } | null
    this.wallPlan = null
    if (this.wallSideFlags !== null && entity?.base?.type === 'Wall') {
      let blendMode = 'normal',
        blendFound = false,
        axisAligned = true
      for (let target: Container | null = this.iso; target; target = target.parent) {
        if (!blendFound && target.blendMode !== 'inherit') {
          blendMode = target.blendMode
          blendFound = true
        }
        if (
          ![target.rotation, target.scale.x, target.scale.y, target.skew.x, target.skew.y].every(Number.isFinite) ||
          globalThis.Math.abs(globalThis.Math.sin(target.rotation)) > 1e-8 ||
          target.skew.x !== 0 ||
          target.skew.y !== 0 ||
          target.scale.x === 0 ||
          target.scale.y === 0
        )
          axisAligned = false
      }
      const flags = entity.base.flags,
        renderFlags = entity.visual?.render?.flags
      this.wallPlan = nativeWallOcclusionGeometry({
        sideFlags: this.wallSideFlags,
        blendMode,
        alpha: this.iso.alpha,
        axisAligned,
        specialColor:
          ['Frozen', 'AnimatedDead', 'Stoned', 'Invisible', 'Translucent'].some(flag => flags?.has(flag)) ||
          [
            'BlendAlphaAverage',
            'BlendAlphaConstant',
            'BlendAlphaSource',
            'BlendAlphaLerpX',
            'BlendAlphaLerpY',
            'BlendAlphaLerpBoth',
            'BlendAlphaStippleS',
            'BlendAlphaStippleD',
          ].some(flag => renderFlags?.has(flag)),
      })
    }
    this.syncInlineOcclusion()
  }

  /** Read the instance override at render time too: paused authority snapshots
   * can change terrain without an animation tick or a changed logical pose. */
  /** Private constructor-role certificate for floor-art GPU culling. It
   * grants no entity, Source role or metadata/provider permission. */
  static markStaticSectorFloorGroup(group: Container): void {
    IsoSprite._markStaticSectorFloorGroup(group)
  }
  static bumpGroundCullingEpoch(): void {
    IsoSprite._bumpGroundCullingEpoch()
  }
  static isOriginalGroundCullingSprite(iso: IsoSprite): boolean {
    const owner = IsoSprite._getGroundCullingOwner(iso) as Sprite | null
    if (
      !owner ||
      owner.placement !== 'original-ground' ||
      iso.destroyed ||
      owner[kSpriteIso] !== iso ||
      (iso as unknown as { _onRender: unknown })._onRender !== null ||
      !IsoSprite._isZeroPresentationOffset(iso) ||
      iso.setPresentationOffsetY !== groundCullingSetOffset ||
      owner.refreshTerrainPresentation !== groundCullingTerrain ||
      owner.refreshWallOcclusionPresentation !== groundCullingWall ||
      owner.refreshRoofOcclusionPresentation !== groundCullingRoof ||
      owner.wallSideFlags !== null ||
      owner.roofInput !== null ||
      owner.wadingFilter !== null ||
      iso.inlineOcclusion !== null
    )
      return false
    const metadata = owner[kSpriteMeta],
      data = owner[kSpriteData]
    if (
      !metadata ||
      owner[kCullMetaRef] !== metadata ||
      (metadata.type !== 'Tile' && metadata.type !== 'Facade') ||
      !data ||
      typeof data !== 'object' ||
      owner[kCullDataRef] !== data
    )
      return false
    const dataType = (data as { type?: unknown }).type
    if ((dataType !== 'Tile' && dataType !== 'Facade') || 'base' in data || 'visual' in data) return false
    return true
  }
  static isCullableSceneSprite(iso: IsoSprite): boolean {
    const owner = IsoSprite._getGroundCullingOwner(iso) as Sprite | null
    if (!owner || iso.destroyed || owner[kSpriteIso] !== iso) return false
    if (owner.placement === 'original-ground') {
      return Sprite.isOriginalGroundCullingSprite(iso)
    }
    if (
      (iso as unknown as { _onRender: unknown })._onRender !== null ||
      !IsoSprite._isZeroPresentationOffset(iso) ||
      iso.setPresentationOffsetY !== groundCullingSetOffset ||
      owner.wallSideFlags !== null ||
      owner.roofInput !== null ||
      iso.inlineOcclusion !== null ||
      (owner.terrainPlan?.offsetY ?? 0) !== 0
    ) {
      return false
    }
    const tex = iso.texture
    return Boolean(tex && tex !== PIXI.Texture.EMPTY && tex.orig.width > 0 && tex.orig.height > 0)
  }
  refreshTerrainPresentation(): void {
    if (this.iso.destroyed) return
    const entity = this.data as {
      terrainWading?: boolean
      base?: { type?: string; flags?: { has(flag: string): boolean } }
    } | null
    const base = entity?.base
    const critter = base?.type === 'Pc' || base?.type === 'Npc'
    let geometry: NativeWadingGeometry | null = null
    if (critter && base.flags && this.meta) {
      // Pixi refreshes groupBlendMode after onRender. Read live ancestry only
      // when wading geometry is needed, including while authority is paused.
      let blendMode = 'normal'
      for (let target: Container | null = this.iso; target; target = target.parent) {
        if (target.blendMode !== 'inherit') {
          blendMode = target.blendMode
          break
        }
      }
      geometry = nativeWadingGeometry({
        height: this.iso.texture.orig.height,
        artScaleY: this.iso.scale.y,
        wading: effectiveWading({ terrainWading: entity!.terrainWading, base: { flags: base.flags } }),
        waterWalking: base.flags.has('WaterWalking'),
        flat: base.flags.has('Flat'),
        blendMode,
        alpha: this.iso.alpha,
      })
    }
    this.terrainPlan = geometry
    this.iso.setPresentationOffsetY(geometry?.offsetY ?? 0)
    if (geometry?.offsetY) {
      this.wadingFilter ??= new NativeWadingFilter(this.iso)
      this.wadingFilter.setGeometry(geometry)
      const filters = this.iso.filters || []
      if (filters[0] !== this.wadingFilter)
        this.iso.filters = [this.wadingFilter, ...filters.filter(filter => filter !== this.wadingFilter)]
    } else if (this.wadingFilter && this.iso.filters?.includes(this.wadingFilter)) {
      this.iso.filters = this.iso.filters.filter(filter => filter !== this.wadingFilter)
    }
  }

  private get originalResource(): boolean {
    return this.meta?.artIdentityVersion === 1 && this.meta.resourcePath !== undefined
  }
  private get originalGround(): boolean {
    return (
      this.placement === 'original-ground' &&
      this.originalResource &&
      (this.type === Gfx.Types.Tile || this.type === Gfx.Types.Facade)
    )
  }
  private setTexture(texture: Texture | string): void {
    if (
      this.originalGround &&
      typeof texture !== 'string' &&
      (texture.orig.width !== 78 ||
        (texture.orig.height !== 40 && !(this.type === Gfx.Types.Facade && texture.orig.height === 39)))
    ) {
      throw new Error('Original ground placement requires the source78x40 frame rectangle')
    }
    this.iso.texture = texture
    // Original tile_draw0x4D6950 uses the same fixed top-left origin for Tile
    // and Facade (including 78x39 ElfBridge1/DarkElf-Bridge1 frame 43).
    // ART frame hotspots are not consulted; reapply after texture changes.
    if (this.originalGround) {
      const origH = typeof texture !== 'string' && texture.orig.height > 0 ? texture.orig.height : 40
      this.iso.anchor.set(39 / 78, 39 / origH)
    }
    this.refreshTerrainPresentation()
    this.refreshWallOcclusionPresentation()
    this.refreshRoofOcclusionPresentation()
  }
  private get atlasStage(): string {
    if (this.singleSourceRotation) return 'North'
    if (this.originalResource) return String(this.stage)
    return this.type === Gfx.Types.Tile || this.type === Gfx.Types.Wall || this.type === Gfx.Types.Portal
      ? 'North'
      : String(this.stage)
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

    const sprite = new IsoSprite(this.scene.isometric) as IsoSprite & { data: Sprite }
    sprite.data = this

    this.iso = sprite
    // Bind owner for safe O(1) frustum culling; attach per-frame `onRender` hooks only on demand
    // (critter wading or active wall/roof occlusion) so thousands of static city walls, roofs, and
    // props stay out of PixiJS RenderGroup._onRenderContainers and remain frustum-cullable.
    IsoSprite._bindGroundCullingOwner(sprite, this)
    sprite.on('destroyed', () => {
      this.#loadedClip = null
      this.#preparedClips.clear()
      IsoSprite._bindGroundCullingOwner(sprite, null)
      sprite.clearInlineOcclusionOnDestroy()
      this.wadingFilter?.destroy()
      this.wadingFilter = null
    })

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
    const sprite = this.iso

    const position = sprite.getGlobalPosition()
    const bounds = this.iso.getBounds()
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

    let descriptor = (await this.scene.loadAsset(key, `atlas`, options)) as AtlasDescriptor | null | undefined
    // Parallel sprite instances must share the canonical descriptor, including
    // the spritesheet assigned after the image promise resolves.
    descriptor = (this.assetLoader.getCachedAsset(key) as AtlasDescriptor | undefined) || descriptor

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
    const spritesheet = Spritesheet.newSpritesheet(
      descriptor.key,
      descriptor.image as HTMLImageElement | ImageBitmap,
      descriptor.meta as SpritesheetData,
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
    return this.meta ? Gfx.Types.get(this.meta.type as string) : undefined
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
    this._isSingleFrameStage = false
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
  load(source: Record<string, unknown>, initialFrame?: number, acquisitionCurrent?: () => boolean): Promise<void> {
    const revision = ++this.loadRevision
    this.onTriggerFrame = undefined
    this.pendingDirection = null
    this.loading = true
    // Publish the current task BEFORE invoking a provider. loadFrames still
    // captures its source and starts acquisition synchronously, as before.
    let resolve!: () => void, reject!: (error: unknown) => void
    const task = new Promise<void>((yes, no) => {
      resolve = yes
      reject = no
    })
    this.loadTask = task
    this.loadVersion(source, revision, initialFrame, acquisitionCurrent).then(resolve, reject)
    return task
  }

  private async loadVersion(
    source: Record<string, unknown>,
    revision: number,
    initialFrame?: number,
    acquisitionCurrent?: () => boolean,
  ): Promise<void> {
    try {
      await this.loadFrames(source, revision, initialFrame, acquisitionCurrent)
      if (
        revision === this.loadRevision &&
        !this.iso.destroyed &&
        (acquisitionCurrent === undefined || acquisitionCurrent() === true)
      )
        this.loadedRevision = revision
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

  /** No guessed type/texture while the latest acquisition is pending or failed.
   * A previously completed texture may remain visible during change(), but it
   * cannot authorize a new Scene attachment until the current load completes. */
  get artworkReady(): boolean {
    return (
      !this.iso.destroyed &&
      !this.loading &&
      this.meta !== undefined &&
      (this.loadTask === null || this.loadedRevision === this.loadRevision)
    )
  }

  async whenReady(): Promise<boolean> {
    for (;;) {
      if (this.iso.destroyed) return false
      const task = this.loadTask,
        revision = this.loadRevision
      if (!task) return this.artworkReady
      try {
        await task
      } catch (error) {
        if (this.iso.destroyed) return false
        if (task === this.loadTask && revision === this.loadRevision) throw error
      }
      if (this.iso.destroyed) return false
      if (task === this.loadTask && revision === this.loadRevision) return this.artworkReady
    }
  }

  private preparedClipCurrent(clip: PreparedSpriteClip): boolean {
    if (this.scene !== clip.scene || this.assetLoader !== clip.loader) return false
    for (const [name, stage] of Object.entries(clip.stages)) {
      const sheet = stage.spritesheet
      if (
        !sheet ||
        this.getSpritesheetByKey(`${clip.path}/${clip.variant}/${name}`) !== sheet ||
        sheet.baseTexture.destroyed ||
        Object.values(sheet.textures).some(texture => texture.destroyed)
      )
        return false
    }
    return true
  }

  /** Retain only a real completed load from this Scene/AssetLoader. This is
   * asset materialization, not an entity or authoritative pose capability. */
  retainPreparedClip(prepared: Sprite, contentIdentity: string): void {
    const clip = prepared.#loadedClip
    if (!/^[a-f0-9]{64}$/.test(contentIdentity) || !prepared.artworkReady || !clip || !this.preparedClipCurrent(clip))
      throw new Error('Prepared Sprite clip is no longer current')
    this.#preparedClips.set(`${contentIdentity}|${clip.path}`, clip)
  }

  hasPreparedClip(source: Record<string, unknown>, contentIdentity: string): boolean {
    const visual = snapshotVisual(source),
      key = `${contentIdentity}|${GfxPathBuilder.build(visual)}`,
      clip = this.#preparedClips.get(key)
    if (!clip) return false
    if (!this.preparedClipCurrent(clip) || selectPalette(visual, clip.metadata) !== clip.variant) {
      this.#preparedClips.delete(key)
      return false
    }
    return true
  }

  async loadFrames(
    source: Record<string, unknown>,
    revision = this.loadRevision,
    initialFrame?: number,
    acquisitionCurrent?: () => boolean,
  ): Promise<void> {
    if (!Utils.isObject(source) || source.type === undefined) throw new Error('Sprite descriptor requires a type')
    // Preserve the caller's live direction field through stage's setter while
    // keeping the loaded asset's identity independent of later source changes.
    const visual = snapshotVisual(source),
      type = Gfx.Types.get(visual.type as string)
    if (!type) throw new Error(`Unsupported sprite type: ${String(visual.type)}`)
    const path = GfxPathBuilder.build(visual)
    const originalResource = visual.artIdentityVersion === 1 && visual.resourcePath !== undefined
    if (originalResource && (type === Gfx.Types.Wall || type === Gfx.Types.Portal)) {
      const rawId = visual.rawId
      if (
        typeof rawId !== 'number' ||
        !Number.isSafeInteger(rawId) ||
        rawId < 0 ||
        rawId > 0xffffffff ||
        rawId >>> 28 !== (type === Gfx.Types.Wall ? 1 : 3)
      )
        throw new Error('Resolved original Wall/Portal requires its matching rawId')
    }
    let singleSourceRotation = false
    let variant = 0
    const current = () =>
      revision === this.loadRevision &&
      !this.iso.destroyed &&
      (acquisitionCurrent === undefined || acquisitionCurrent() === true)
    let selectedFrame = initialFrame ?? visual.frame ?? 0
    if (type === Gfx.Types.Portal && this.portalStateFrame !== undefined) selectedFrame = this.portalStateFrame
    const stages: Record<string, Stage> = {}
    let materialized: PreparedSpriteClip | null = null
    let timing = { frameRate: 0, triggerFrame: null as number | null, animated: false }
    let texture: ReturnType<Spritesheet['getTextureByIndex']>
    if (type === Gfx.Types.Tile && visual.resourcePath === undefined) {
      variant = selectPalette(visual, null, true)
      const frameKey = `${path}/${variant}/${visual.stage}/Sprite.gif`
      texture = this.getSpritesheetByKey('tiles')?.textures[frameKey] ?? null
      if (!texture) throw new Error(`Missing tile atlas frame: ${frameKey}`)
    } else {
      const spritePath = `${AGate.getDataPath('Gfx/2D')}/${path}`
      const preparedKey =
          typeof visual.authoritativeBodyContentIdentity === 'string'
            ? `${visual.authoritativeBodyContentIdentity}|${path}`
            : null,
        prepared = preparedKey === null ? undefined : this.#preparedClips.get(preparedKey)
      if (prepared && !this.preparedClipCurrent(prepared)) {
        this.#preparedClips.delete(preparedKey!)
        throw new Error('Prepared Sprite clip was invalidated before binding')
      }
      const unifiedActorPromise =
        !prepared &&
        visual.resourcePath === undefined &&
        (type === Gfx.Types.Critter || type === Gfx.Types.Monster || type === Gfx.Types.UniqueNpc)
          ? tryLoadUnifiedActorAtlasClip(this.assetLoader, path, visual, originalResource)
          : null
      const unifiedActor = unifiedActorPromise ? await unifiedActorPromise : null
      if (!current()) return
      const unifiedWorldPromise =
        !prepared &&
        !unifiedActor &&
        (type === Gfx.Types.Wall ||
          type === Gfx.Types.Scenery ||
          type === Gfx.Types.Roof ||
          type === Gfx.Types.Portal ||
          type === Gfx.Types.Item ||
          type === Gfx.Types.Container)
          ? tryLoadUnifiedWorldAtlasClip(this.assetLoader, path, visual, originalResource, type === Gfx.Types.Roof)
          : null
      const unifiedWorld = unifiedWorldPromise ? await unifiedWorldPromise : null
      if (!current()) return
      if (unifiedActor) {
        singleSourceRotation = unifiedActor.singleSourceRotation
        variant = unifiedActor.variant
        for (const [dirName, entry] of Object.entries(unifiedActor.stages)) {
          stages[dirName] = entry
        }
        if (this.pendingDirection !== null) visual.stage = this.pendingDirection
        else if (source === this.visualSource && source.stage !== undefined)
          visual.stage = source.stage as string | number
        const direction = singleSourceRotation ? 'North' : String(visual.stage)
        const sheet = stages[direction]?.spritesheet
        if (!sheet) throw new Error(`Missing sprite direction: ${path}/${direction}`)
        timing = spriteAnimationMetadata(unifiedActor.metadata, sheet.totalFrames)
        if (!Number.isInteger(selectedFrame) || selectedFrame < 0)
          throw new Error(`Invalid sprite frame: ${selectedFrame}`)
        if (selectedFrame >= sheet.totalFrames) selectedFrame = sheet.totalFrames - 1
        for (const stage of Object.values(stages)) {
          spriteAnimationMetadata(unifiedActor.metadata, stage.spritesheet!.totalFrames)
        }
        texture = sheet.getTextureByIndex(selectedFrame)
        if (!texture) throw new Error(`Missing sprite atlas frame: ${path}/${direction}/${selectedFrame}`)
        const metadata = Object.freeze({
          ...unifiedActor.metadata,
          paletteSlots: Object.freeze([...unifiedActor.metadata.paletteSlots]),
        })
        const capturedStages = Object.freeze(
          Object.fromEntries(Object.entries(stages).map(([name, stage]) => [name, Object.freeze({ ...stage })])),
        )
        materialized = Object.freeze({
          scene: this.scene,
          loader: this.assetLoader,
          path,
          variant,
          metadata,
          stages: capturedStages,
        })
      } else if (unifiedWorld) {
        singleSourceRotation = unifiedWorld.singleSourceRotation
        variant = unifiedWorld.variant
        for (const [dirName, entry] of Object.entries(unifiedWorld.stages)) {
          stages[dirName] = entry
        }
        if (this.pendingDirection !== null) visual.stage = this.pendingDirection
        else if (source === this.visualSource && source.stage !== undefined)
          visual.stage = source.stage as string | number
        const direction = singleSourceRotation
          ? 'North'
          : originalResource
            ? String(visual.stage)
            : type === Gfx.Types.Portal || type === Gfx.Types.Wall
              ? 'North'
              : String(visual.stage)
        const sheet = stages[direction]?.spritesheet
        if (!sheet) throw new Error(`Missing sprite direction: ${path}/${direction}`)
        timing = spriteAnimationMetadata(unifiedWorld.metadata, sheet.totalFrames)
        if (type === Gfx.Types.Portal && this.portalStateFrame !== undefined) selectedFrame = this.portalStateFrame
        if (!Number.isInteger(selectedFrame) || selectedFrame < 0 || selectedFrame >= sheet.totalFrames)
          throw new Error(`Invalid sprite frame: ${selectedFrame}`)
        for (const stage of Object.values(stages)) {
          spriteAnimationMetadata(unifiedWorld.metadata, stage.spritesheet!.totalFrames)
        }
        texture = sheet.getTextureByIndex(selectedFrame)
        if (!texture) throw new Error(`Missing sprite atlas frame: ${path}/${direction}/${selectedFrame}`)
        const metadata = Object.freeze({
          ...unifiedWorld.metadata,
          ...(unifiedWorld.metadata.paletteSlots
            ? { paletteSlots: Object.freeze([...unifiedWorld.metadata.paletteSlots]) }
            : {}),
        })
        const capturedStages = Object.freeze(
          Object.fromEntries(Object.entries(stages).map(([name, stage]) => [name, Object.freeze({ ...stage })])),
        )
        materialized = Object.freeze({
          scene: this.scene,
          loader: this.assetLoader,
          path,
          variant,
          metadata,
          stages: capturedStages,
        })
      } else {
        const raw = prepared
          ? prepared.metadata
          : await loadCachedSpriteMeta(this.assetLoader, `${spritePath}/Meta.json`)
        if (!current()) return
        if (!raw) throw new Error(`Missing converted sprite: ${spritePath}/Meta.json`)
        if (raw.stageCount !== undefined && raw.stageCount !== 1 && raw.stageCount !== 8)
          throw new Error('Invalid sprite stageCount declaration')
        if (
          raw.sourceFlags !== undefined &&
          (!Number.isInteger(raw.sourceFlags) || raw.sourceFlags < 0 || raw.sourceFlags > 0x3f)
        )
          throw new Error('Invalid sprite sourceFlags declaration')
        if (
          raw.stageCount !== undefined &&
          raw.sourceFlags !== undefined &&
          raw.stageCount !== (raw.sourceFlags & 1 ? 1 : 8)
        )
          throw new Error('Sprite stageCount disagrees with sourceFlags')
        if (originalResource) {
          if (raw.sourceFlags === undefined) throw new Error('Resolved original artwork requires valid sourceFlags')
          if (raw.paletteSlots === undefined)
            throw new Error('Resolved original artwork requires declared paletteSlots')
        }
        // The original loader aliases absent directions to rotation0. Preserve
        // requested actor direction so a later eight-direction animation uses it.
        singleSourceRotation =
          raw.stageCount === 1 ||
          (raw.stageCount === undefined && raw.sourceFlags !== undefined && (raw.sourceFlags & 1) !== 0)
        // Validate extension before any image load, including malformed metadata.
        const imageExtension =
          raw.imageExtension ?? (AGate.Const as { Sprite?: { DefaultExt?: string } })?.Sprite?.DefaultExt ?? 'gif'
        if (!['gif', 'png'].includes(imageExtension))
          throw new Error(`Unsupported sprite image extension: ${imageExtension}`)
        // Original source resolvers record a proved palette alias in the final
        // descriptor. Do not invent another alias while loading the atlas.
        variant = selectPalette(visual, raw, type === Gfx.Types.Roof && !originalResource, !originalResource)
        const variantPath = `${spritePath}/${variant}`,
          keyPrefix = `${path}/${variant}`
        if (prepared && variant !== prepared.variant) {
          this.#preparedClips.delete(preparedKey!)
          throw new Error('Prepared Sprite palette changed before binding')
        }
        const stageNames = prepared
          ? Object.keys(prepared.stages)
          : await loadCachedStageNames(this.assetLoader, variantPath)
        if (!current()) return
        const loadedStages = await Promise.all(
          stageNames.map(async stageName => {
            const name = String(stageName),
              assetKey = `${keyPrefix}/${name}`
            const spritesheet =
              prepared?.stages[name]?.spritesheet ??
              this.getSpritesheetByKey(assetKey) ??
              (await this.loadSpritesheet(assetKey, {
                texture: `${variantPath}/${name}/Sprite.${imageExtension}`,
                data: `${variantPath}/${name}/Stage.json`,
                stageName: name,
              }))
            return { name, spritesheet }
          }),
        )
        if (!current()) return
        for (const entry of loadedStages) {
          stages[entry.name] = entry
        }
        // A live direction change during this same object's load remains visible;
        // identity/animation still use the captured descriptor and loaded path.
        if (this.pendingDirection !== null) visual.stage = this.pendingDirection
        else if (source === this.visualSource && source.stage !== undefined)
          visual.stage = source.stage as string | number
        const direction = singleSourceRotation
          ? 'North'
          : originalResource
            ? String(visual.stage)
            : type === Gfx.Types.Portal || type === Gfx.Types.Wall
              ? 'North'
              : String(visual.stage)
        const sheet = stages[direction]?.spritesheet
        if (!sheet) throw new Error(`Missing sprite direction: ${path}/${direction}`)
        timing = spriteAnimationMetadata(raw, sheet.totalFrames)
        // Door state may advance while metadata or atlases are pending. Commit
        // the latest authoritative pose rather than the load's earlier capture.
        if (type === Gfx.Types.Portal && this.portalStateFrame !== undefined) selectedFrame = this.portalStateFrame
        if (!Number.isInteger(selectedFrame) || selectedFrame < 0 || selectedFrame >= sheet.totalFrames)
          throw new Error(`Invalid sprite frame: ${selectedFrame}`)
        // Every direction may be selected later without another metadata load.
        for (const stage of Object.values(stages)) spriteAnimationMetadata(raw, stage.spritesheet!.totalFrames)
        texture = sheet.getTextureByIndex(selectedFrame)
        if (!texture) throw new Error(`Missing sprite atlas frame: ${path}/${direction}/${selectedFrame}`)
        const metadata = Object.freeze({
            ...raw,
            ...(raw.paletteSlots ? { paletteSlots: Object.freeze([...raw.paletteSlots]) } : {}),
          }),
          capturedStages = Object.freeze(
            Object.fromEntries(Object.entries(stages).map(([name, stage]) => [name, Object.freeze({ ...stage })])),
          )
        materialized =
          prepared ??
          Object.freeze({
            scene: this.scene,
            loader: this.assetLoader,
            path,
            variant,
            metadata,
            stages: capturedStages,
          })
      }
    }
    if (!current()) return
    this.#loadedClip = materialized
    this.meta = visual
    this.visualSource = source
    this.singleSourceRotation = singleSourceRotation
    if (this.pendingDirection !== null) this.visualSource.stage = this.pendingDirection
    this.path = path
    this.variant = variant
    this.stages = stages
    this.variants = []
    this.variants[variant] = stages
    this.frameRate = timing.frameRate
    this.triggerFrame = timing.triggerFrame
    this.animated = timing.animated
    if (type !== Gfx.Types.Portal) {
      this.portalStateFrame = undefined
    } else if (this.portalStateFrame === undefined) {
      this.portalStateFrame = selectedFrame
    }
    this.frame = selectedFrame
    this.animationPosition = selectedFrame
    this.totalElapsed = 0
    this.firstAnimationAdvance = true
    this.setTexture(texture!)
    const keys = this.generateKeys()
    this.stageKey = keys.stageKey
    this.frameKey = keys.frameKey
    this._isSingleFrameStage = (this.spritesheet?.totalFrames ?? 0) === 1
  }

  /**
   * Generate sprite key and frame key according to current state
   * @returns {{key: string, frame: string}}
   */
  generateKeys(): { stageKey: string; frameKey: string } {
    let frameKey, stageKey
    const currentPath = `${this.path}/${this.variant}`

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
    if (this.type === Gfx.Types.Portal && this.totalFrames > 1 && data && typeof data === 'object') {
      const rec = data as {
        portalOpen?: boolean
        portal?: { flags?: { has?: (flag: string) => boolean } }
      }
      const startsOpen = rec.portalOpen === true || rec.portal?.flags?.has?.('Open') === true
      if (startsOpen && (this.portalStateFrame === undefined || this.portalStateFrame === 0)) {
        const rot = this.meta?.rotation ?? 0
        const openFrame =
          this.totalFrames <= 2 ? 1 : rot === 0 || rot === 6 ? Math.min(this.totalFrames - 1, 6) : Math.min(this.totalFrames - 1, 3)
        this.setPortalState(openFrame)
      }
    }
    this.iso.updateDepth()
    this.syncRenderHook()
    this.refreshTerrainPresentation()
    this.refreshWallOcclusionPresentation()
    this.refreshRoofOcclusionPresentation()
  }

  /**
   *
   * @param index
   */
  setFrame(index: number) {
    const spritesheet = this.spritesheet
    if (!spritesheet) return
    if (!Number.isInteger(index) || index < 0 || index >= spritesheet.totalFrames)
      throw new Error(`Invalid sprite frame: ${index}`)
    const texture = spritesheet.getTextureByIndex(index)
    if (!texture) throw new Error(`Missing sprite frame texture: ${index}`)
    // Authority presentation refreshes the same frame when direction changes.
    // Repainting it must not repeatedly reset the animation's fractional clock.
    if (index !== this.frame) {
      this.animationPosition = index
      this.totalElapsed = 0
      this.firstAnimationAdvance = false
    }
    this.frame = index
    this._isSingleFrameStage = spritesheet.totalFrames === 1
    if (this.iso.texture !== texture) this.setTexture(texture)
    const keys = this.generateKeys()
    this.stageKey = keys.stageKey
    this.frameKey = keys.frameKey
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
    const sprite = this.iso
    this.setTexture(key)
    this._isSingleFrameStage = false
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
    if (!this.stages?.[stage]) {
      return
    }

    lll(`Changing to stage ${stage}`)
    this.stage = stage
    const sheet = this.spritesheet
    if (sheet && sheet.totalFrames > 0) {
      const clamped = Math.min(this.frame, sheet.totalFrames - 1)
      this.setFrame(clamped)
    }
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
    const sprite = this.iso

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
    const sprite = this.iso
    sprite.isoX = x
    sprite.isoY = y
    //lll(this.iso.offset)
    sprite.postUpdate()
  }

  /**
   * Zero-Proxy-trap fast path for 1-frame static `Scenery`, `Container`, and `Portal` props after
   * their initial frame advance. Preserves exact `totalElapsed` accumulation and `portalStateFrame`
   * / `visible === false` early-outs without reading ECS Component Proxies every frame.
   */
  tryFastStaticTick(elapsed: number): boolean {
    if (
      this.loading ||
      this.iso.destroyed ||
      this.firstAnimationAdvance ||
      (this.triggerFrame !== null && this.onTriggerFrame !== undefined) ||
      !this.stageKey ||
      !Number.isFinite(elapsed) ||
      elapsed < 0
    ) {
      return false
    }
    const sheet = this.spritesheet
    if (!sheet || sheet.totalFrames !== 1) {
      this._isSingleFrameStage = false
      return false
    }
    this._isSingleFrameStage = true
    if (this.portalStateFrame !== undefined || !this.frameRate || this.iso.visible === false) {
      return true
    }
    this.totalElapsed = Math.min(Number.MAX_SAFE_INTEGER, this.totalElapsed + elapsed)
    return true
  }

  /**
   *
   * @param elapsed
   * @param speed
   */
  update(elapsed: number, speed: number = 1.0, loopOverride?: boolean) {
    if (
      this.loading ||
      this.iso.destroyed ||
      this.portalStateFrame !== undefined ||
      this.type === Gfx.Types.Portal ||
      this.type === Gfx.Types.Container ||
      !this.frameRate
    )
      return
    const spritesheet = this.spritesheet
    if (!spritesheet) return
    if (
      spritesheet.totalFrames === 1 &&
      !this.firstAnimationAdvance &&
      (this.triggerFrame === null || !this.onTriggerFrame) &&
      this.stageKey &&
      Number.isFinite(elapsed) &&
      elapsed >= 0 &&
      Number.isFinite(speed) &&
      speed >= 0
    ) {
      this.totalElapsed = Math.min(Number.MAX_SAFE_INTEGER, this.totalElapsed + elapsed * speed)
      return
    }
    let defaultLoop = this.animated
    if (!defaultLoop && spritesheet.totalFrames > 1) {
      if (this.type === Gfx.Types.Scenery) {
        const sceneryFlags = (
          this.data as { scenery?: { flags?: { has?: (flag: string) => boolean } } } | null
        )?.scenery?.flags
        if (sceneryFlags?.has?.('NoAutoAnimate')) return
        defaultLoop = true
      } else if (this.type === Gfx.Types.Critter) {
        const animName = this.meta?.animation
        if (animName === 'Stand' || animName === 'Walk' || animName === 'Run' || animName === 'StealthWalk') {
          defaultLoop = true
        }
      }
    }
    const animated = loopOverride ?? defaultLoop
    const next = advanceSpriteAnimation(
      { position: this.animationPosition, firstAdvance: this.firstAnimationAdvance },
      { frameRate: this.frameRate, animated, triggerFrame: this.triggerFrame },
      spritesheet.totalFrames,
      elapsed,
      speed,
    )
    const texture = spritesheet.getTextureByIndex(next.frame)
    if (!texture) throw new Error(`Missing sprite frame texture: ${next.frame}`)
    this.animationPosition = next.position
    this.firstAnimationAdvance = next.firstAdvance
    this.totalElapsed = Math.min(Number.MAX_SAFE_INTEGER, this.totalElapsed + elapsed * speed)
    const frameChanged = next.frame !== this.frame
    this.frame = next.frame
    if (this.iso.texture !== texture) this.setTexture(texture)
    if (frameChanged || !this.stageKey) {
      const keys = this.generateKeys()
      this.stageKey = keys.stageKey
      this.frameKey = keys.frameKey
    }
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
    const sprite = this.iso
    throw new Error(`Named pipelines are unsupported by the Pixi renderer: ${name}`)
  }

  /**
   *
   * @param key
   * @returns {*}
   */
  getSpritesheetByKey(key: string): Spritesheet | undefined {
    const descriptor = this.assetLoader.getCachedAsset(key) as AtlasDescriptor | undefined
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
    this.iso.filters = [
      ...new Set([...(this.wadingFilter && this.iso.presentationOffsetY ? [this.wadingFilter] : []), ...args]),
    ]
  }

  /**
   *
   * @param target - group
   * @param x
   * @param y
   * @param z
   * @param offset
   */
  addToScene(target: Container, x: number, y: number, z: number = 0, offset: Point2Like | null = null) {
    let hotspotShiftX = 0,
      hotspotShiftY = 0
    if (this.originalResource && (this.type === Gfx.Types.Wall || this.type === Gfx.Types.Portal)) {
      // Frame_data0x5032B8..0x5032D1 adjusts the requested Wall/Portal
      // rotation's hotspot before mirroring, even when its ART stores North only.
      const requestedRotation = ((this.meta.rawId as number) >>> 11) & 7
      if (requestedRotation < 2 || requestedRotation > 5) {
        hotspotShiftX = -40
        hotspotShiftY = 20
      }
    }
    const sourceMirror =
      this.originalResource &&
      this.meta.flipped &&
      this.type !== Gfx.Types.Tile &&
      this.type !== Gfx.Types.Roof &&
      this.type !== Gfx.Types.Facade
    // Rendered objects use frame_data's width-hotX-2 flag mirror. Tile_draw
    // instead blits a fixed78x40 rectangle at location_xy+(1,0), independently
    // of frame_data hotspots; its symmetric source anchor needs no flip offset.
    // Shifted Wall/Portal use +40/-38 X and -20 Y. Roof has its own anchor rule.
    this.offset = new Vec2(
      (offset ? offset.x : 0) + (sourceMirror ? hotspotShiftX + 2 : -hotspotShiftX),
      (offset ? offset.y : 0) - hotspotShiftY,
    )

    //if (this.type === Gfx.Types.Tile)
    //  console.log(x, y, z, offset)

    if (this.type === Gfx.Types.Tile && this.meta.resourcePath === undefined) {
      const { stageKey, frameKey } = this.generateKeys()
      //lll(`tile`, frameKey)
      this.setFrameByKey(frameKey)
    } else {
    }

    const sprite = this.iso
    sprite.addToContainer(target, x, y, z, this.offset)

    sprite.eventMode = 'static'
    // World ART is picked at its current source pixels. Transparent frame
    // padding must reveal sprites below; opaque NoBlock artwork still picks.
    sprite.hitArea = createAlphaHitArea(sprite)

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

    const stage = this.stages[descriptor.stageName!]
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

const groundCullingTerrain = Sprite.prototype.refreshTerrainPresentation,
  groundCullingWall = Sprite.prototype.refreshWallOcclusionPresentation,
  groundCullingRoof = Sprite.prototype.refreshRoofOcclusionPresentation,
  groundCullingSetOffset = IsoSprite.prototype.setPresentationOffsetY,
  groundCullingRead = Sprite.isOriginalGroundCullingSprite,
  sceneCullingRead = Sprite.isCullableSceneSprite
/** Exact known floor callback only. Unknown hooks/data remain uncullable. */
export function canCullOriginalGroundSprite(iso: IsoSprite): boolean {
  return groundCullingRead(iso)
}
/** Admits verified original-ground floor sprites and callback-free static object sprites. */
export function canCullSceneSprite(iso: IsoSprite): boolean {
  return sceneCullingRead(iso)
}
