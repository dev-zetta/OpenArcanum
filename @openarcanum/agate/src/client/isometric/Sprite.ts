import type * as Pixi from 'pixi.js'
import type Spritesheet from './Spritesheet'
import type { PhysicsScene } from './physics/Types'
import type Body from './physics/Body'
import type { Point2Like } from './GeometryTypes'
import type Projector from './Projector'

import PIXI from '../libs/PIXI'
import {
  ARCANUM_SPRITE_PIPE_NAME,
  ensureArcanumOcclusionBatcherRegistered,
  inlineOcclusionEquals,
  type InlineSpriteOcclusion,
} from '../render/ArcanumOcclusionBatcher'
import Isometric from './Isometric'
import Point3 from './Point3'
import Cube from './Cube'
import Math from './Math'
import Utils from './Utils'

import Point2 from './Point2'

/**
 * @class Sprite
 *
 * @classdesc
 * Create a new `IsoSprite` object. IsoSprites are extended versions of standard Sprites that are suitable for axonometric positioning.
 *
 * IsoSprites are simply Sprites that have three new position properties (isoX, isoY and isoZ) and ask the instance of Projector what their position should be in a 2D scene whenever these properties are changed.
 * The IsoSprites retain their 2D position property to prevent any problems and allow you to interact with them as you would a normal Sprite. The upside of this simplicity is that things should behave predictably for those already used to Phaser.
 *
 * @constructor
 * @extends Phaser.Sprite
 * @param {Phaser.Scene} game - A reference to the currently running scene.
 * @param {number} x - The x coordinate (in 3D space) to position the IsoSprite at.
 * @param {number} y - The y coordinate (in 3D space) to position the IsoSprite at.
 * @param {number} z - The z coordinate (in 3D space) to position the IsoSprite at.
 * @param {string|Phaser.RenderTexture|Phaser.BitmapData|PIXI.Texture} key - This is the image or texture used by the IsoSprite during rendering. It can be a string which is a reference to the Cache entry, or an instance of a RenderTexture or PIXI.Texture.
 * @param {string|number} frame - If this IsoSprite is using part of a sprite sheet or texture atlas you can specify the exact frame to use by giving a string or numeric index.
 */

const kPresentationOffsetY = Symbol('presentationOffsetY')
const kInlineOcclusion = Symbol('inlineOcclusion')
const kOcclusionRev = Symbol('occlusionRev')
const kOcclusionCache = Symbol('occlusionCache')
const kGroundCullingOwner = Symbol('groundCullingOwner')

interface OcclusionDirtyCache {
  rev: number
  sx: number
  sy: number
  sw: number
  sh: number
  a: number
  b: number
  c: number
  d: number
  tx: number
  ty: number
}
const kCullSaved = Symbol('cullSaved')
const kCullManager = Symbol('cullManager')
const kStaticSectorFloorGroup = Symbol('staticSectorFloorGroup')
let groundCullingMutationEpoch = 1

export default class IsoSprite extends PIXI.Sprite {
  override readonly renderPipeId = ARCANUM_SPRITE_PIPE_NAME
  declare zIndex: number
  declare isometric: Isometric
  declare offset: Point2Like
  declare body?: Body
  declare scene: PhysicsScene

  declare type: string
  declare _isoPosition: Point3
  declare displayOrigin: Point2
  declare snap: number
  declare _depth: number
  declare _depthChanged: boolean
  declare _isoPositionChanged: boolean
  declare _isoBoundsChanged: boolean
  declare _isoBounds: Cube;
  [kPresentationOffsetY] = 0;
  [kInlineOcclusion]: InlineSpriteOcclusion | null = null;
  [kOcclusionRev] = 0;
  [kOcclusionCache]: OcclusionDirtyCache | null = null;
  [kGroundCullingOwner]: unknown = null;
  [kCullSaved]: unknown = null;
  [kCullManager]: object | null = null

  static _bindGroundCullingOwner(iso: IsoSprite, owner: unknown): void {
    const prev = iso[kGroundCullingOwner] as { placement?: string } | null
    const next = owner as { placement?: string } | null
    iso[kGroundCullingOwner] = owner
    if (prev?.placement === 'original-ground' || next?.placement === 'original-ground') {
      groundCullingMutationEpoch++
    }
  }
  static _bumpGroundCullingEpoch(): void {
    groundCullingMutationEpoch++
  }
  static _getGroundCullingEpoch(): number {
    return groundCullingMutationEpoch
  }
  static _markStaticSectorFloorGroup(group: Pixi.Container): void {
    ;(group as unknown as Record<symbol, boolean>)[kStaticSectorFloorGroup] = true
  }
  static _isStaticSectorFloorGroup(group: Pixi.Container): boolean {
    return (group as unknown as Record<symbol, boolean>)[kStaticSectorFloorGroup] === true
  }
  static _getGroundCullingOwner(iso: IsoSprite): unknown {
    return iso[kGroundCullingOwner]
  }
  static _isZeroPresentationOffset(iso: IsoSprite): boolean {
    return iso[kPresentationOffsetY] === 0
  }
  static _getCullSaved(iso: IsoSprite, manager: object): unknown {
    return iso[kCullManager] === manager ? iso[kCullSaved] : null
  }
  static _setCullSaved(iso: IsoSprite, manager: object, saved: unknown): void {
    iso[kCullManager] = saved === null ? null : manager
    iso[kCullSaved] = saved
  }

  /** Artwork displacement only. Ground contact, source offsets and depth keep
   * their logical values (native Wading's 43DFD0 rectangle adjustment). */
  get presentationOffsetY(): number {
    return this[kPresentationOffsetY]
  }
  get inlineOcclusion(): InlineSpriteOcclusion | null {
    return this[kInlineOcclusion]
  }
  setInlineOcclusion(value: InlineSpriteOcclusion | null): void {
    if (this.destroyed) {
      this[kInlineOcclusion] = null
      this[kOcclusionCache] = null
      return
    }
    if (inlineOcclusionEquals(this[kInlineOcclusion], value)) return
    this[kInlineOcclusion] = value
    this[kOcclusionRev]++
    if ((this[kGroundCullingOwner] as { placement?: string } | null)?.placement === 'original-ground') {
      groundCullingMutationEpoch++
    }
    this.onViewUpdate()
  }
  clearInlineOcclusionOnDestroy(): void {
    this[kInlineOcclusion] = null
    this[kOcclusionCache] = null
  }
  markOcclusionRenderDirty(screen?: {
    readonly x: number
    readonly y: number
    readonly width: number
    readonly height: number
  }): void {
    if (this.destroyed || this[kInlineOcclusion] === null) return
    const wt = this.worldTransform
    const sx = screen?.x ?? 0
    const sy = screen?.y ?? 0
    const sw = screen?.width ?? 0
    const sh = screen?.height ?? 0
    const rev = this[kOcclusionRev]
    const c = this[kOcclusionCache]
    if (
      c !== null &&
      c.rev === rev &&
      c.sx === sx &&
      c.sy === sy &&
      c.sw === sw &&
      c.sh === sh &&
      c.a === wt.a &&
      c.b === wt.b &&
      c.c === wt.c &&
      c.d === wt.d &&
      c.tx === wt.tx &&
      c.ty === wt.ty
    ) {
      return
    }
    if (c === null) {
      this[kOcclusionCache] = {
        rev,
        sx,
        sy,
        sw,
        sh,
        a: wt.a,
        b: wt.b,
        c: wt.c,
        d: wt.d,
        tx: wt.tx,
        ty: wt.ty,
      }
    } else {
      c.rev = rev
      c.sx = sx
      c.sy = sy
      c.sw = sw
      c.sh = sh
      c.a = wt.a
      c.b = wt.b
      c.c = wt.c
      c.d = wt.d
      c.tx = wt.tx
      c.ty = wt.ty
    }
    this.onViewUpdate()
  }
  setPresentationOffsetY(value: number): void {
    if (!Number.isFinite(value)) throw new Error('Invalid sprite presentation offset')
    if (value === this[kPresentationOffsetY]) return
    this[kPresentationOffsetY] = value
    groundCullingMutationEpoch++
    this._isoPositionChanged = true
    this._project()
  }

  /**
   * @property {number} type - The const type of this object.
   * @readonly
   */

  /**
   * @property {Point3} _isoPosition - Internal 3D position.
   * @private
   */

  /**
   * @property {number} snap - Snap this IsoSprite's position to the specified value; handy for keeping pixel art snapped to whole pixels.
   * @default
   */

  /**
   * @property {number} _depth - Internal cached depth value.
   * @readonly
   * @private
   */

  /**
   * @property {boolean} _depthChanged - Internal invalidation control for depth management.
   * @readonly
   * @private
   */

  /**
   * @property {boolean} _isoPositionChanged - Internal invalidation control for positioning.
   * @readonly
   * @private
   */

  /**
   * @property {boolean} _isoBoundsChanged - Internal invalidation control for isometric bounds.
   * @readonly
   * @private
   */

  /**
   * @property {Cube} _isoBounds - Internal derived 3D bounds.
   * @private
   */

  get z() {
    return this.zIndex
  }

  set z(value) {
    lll(`setting z`, value)
    this.zIndex = value
  }

  constructor(isometric: Isometric) {
    ensureArcanumOcclusionBatcherRegistered()
    super()
    this.isometric = isometric
    this.type = Isometric.ISOSPRITE
    // Authoritative replicas can receive a logical pose and be reparented
    // while their atlas is still loading, before Scene.addEntity attaches them.
    // Placement belongs to this sprite's lifetime, independently of texture or
    // display-tree initialization in addToContainer.
    this._isoPosition = new Point3()
    this.offset = new Point2()
    this.snap = 0
    this._depth = 0
    this._depthChanged = true
    this._isoPositionChanged = true
    this._isoBoundsChanged = true
    this._isoBounds = new Cube()
  }

  setFrameImage(spritesheet: Spritesheet, key: string) {
    this.texture = spritesheet.textures[key]
  }

  get projector(): Projector {
    return this.isometric.projector
  }

  get texture(): Pixi.Texture {
    return super.texture
  }

  set texture(texture: Pixi.Texture | string) {
    const resolved = typeof texture === 'string' ? PIXI.Cache.get<Pixi.Texture>(texture) : texture
    if (!resolved && typeof texture === 'string') lll('Texture not in cache!', texture)
    super.texture = resolved || PIXI.Texture.EMPTY
    if (this.anchor && resolved?.defaultAnchor) this.anchor.copyFrom(resolved.defaultAnchor)
  }

  setTexture(key: Pixi.Texture | string) {
    this.texture = key
  }

  /**
   *
   * @param container
   * @param x
   * @param y
   * @param z
   * @param key
   * @param frame
   * @param offset
   */
  addToContainer(container: Pixi.Container, x: number, y: number, z: number, offset: Point2Like = new Point2()) {
    if (typeof offset === `undefined`) {
      offset = new Point2()
    }

    this.offset = offset
    //this.anchor = {x: 0.0, y: 0.0};
    //z = 10000 - ((y * 64) + x)

    /*if (
      this.texture.textureCacheIds[0] !==
      `Tile/BlackYall/Base/0/A/0/North/Sprite.gif`
    ) {
      console.log(this.texture)
    }*/

    /*if (false) {
      let pos = { x: this.frame.centerX, y: this.frame.centerY }
      if (offset != null) {
        pos.x -= offset[0]
        pos.y -= offset[1]
      }

      this.displayOrigin.x = pos.x
      this.displayOrigin.y = pos.y
    } else {
      if (offset != null) {
        offset = this.projector.unprojectAbsolute({
          x: offset[0],
          y: offset[1]
        })

        x += offset.x
        y += offset.y
      }

      //this.displayOrigin.x = this.frame.centerX
      //this.displayOrigin.y = this.frame.centerY
    }*/

    this._isoPosition = new Point3(x, y, z)
    this.snap = 0
    //this._depth = 0;
    this._depthChanged = true
    this._isoPositionChanged = true
    this._isoBoundsChanged = true

    this._project()
    this._isoBounds = this.resetIsoBounds()

    container.addChild(this)
  }

  /**
   * Internal function called by the World postUpdate cycle.
   *
   * @method IsoSprite#postUpdate
   * @memberof IsoSprite
   */
  postUpdate() {
    //super.postUpdate();
    this._project()
  }

  /**
   * Internal function that performs the axonometric projection from 3D to 2D space.
   * @method IsoSprite#_project
   * @memberof IsoSprite
   * @private
   */
  _project() {
    if (!this._isoPositionChanged) {
      return
    }

    const pos = this.projector.project(this._isoPosition, this.offset)

    if (this.snap > 0) {
      this._setPosition(Utils.snapTo(pos.x, this.snap, 0, false), Utils.snapTo(pos.y, this.snap, 0, false))
    } else {
      this._setPosition(pos.x, pos.y)
    }

    this._isoPositionChanged = false
    this._depthChanged = this._isoBoundsChanged = true
  }

  _setPosition(x: number, y: number, z = 0) {
    this.x = Math.round(x)
    this.y = Math.round(y) + this[kPresentationOffsetY]
    //this.z = z

    this.updateDepth()
  }

  resetIsoBounds() {
    if (typeof this._isoBounds === `undefined`) {
      this._isoBounds = new Cube()
    }

    const asx = Math.abs(this.scale.x)
    const asy = Math.abs(this.scale.y)

    const bounds = this._isoBounds

    /*let x =
      this.scale.x < 0
        ? this.frame.width - this.displayOrigin.x
        : this.displayOrigin.x

    let anchor = { x: x / this.width, y: this.displayOrigin.y / this.height }*/

    const anchor = this.anchor

    if (false) {
      bounds.widthX = Math.round(Math.abs(this.width) * 0.5) * asx
      bounds.widthY = Math.round(Math.abs(this.width) * 0.5) * asx
      bounds.height = Math.round(Math.abs(this.height) - Math.abs(this.width) * 0.5) * asy

      bounds.x = this.isoX + bounds.widthX * -anchor.x + bounds.widthX * 0.5
      bounds.y = this.isoY + bounds.widthY * anchor.x - bounds.widthY * 0.5
      bounds.z = this.isoZ - Math.abs(this.height) * (1 - anchor.y) + Math.abs(this.width * 0.5)
    } else {
      const tileWidth = Math.abs(this.width) * this.projector._transform[0]
      const tileHeight = Math.abs(this.width) * this.projector._transform[1] //* Math.tan(this.scene.iso.projectionAngle);

      bounds.widthX = Math.round(Math.sqrt(Math.pow(tileWidth, 2) + Math.pow(tileHeight, 2)) * 0.5) * asx
      bounds.widthY = bounds.widthX //Math.round(Math.sqrt(Math.pow(tileWidth, 2) + Math.pow(tileHeight, 2)) * 0.5) * asx;
      bounds.height = Math.round(Math.abs(this.height) - tileHeight) * asy

      bounds.x = this.isoX + bounds.widthX * -anchor.x + bounds.widthX * 0.5 - bounds.widthX * anchor.y
      bounds.y = this.isoY + bounds.widthY * anchor.x - bounds.widthY * 0.5 - bounds.widthY * anchor.y
      bounds.z = this.isoZ - bounds.height * (1 - anchor.y)
    }

    return bounds
  }

  /**
   * The axonometric position of the IsoSprite on the x axis. Increasing the x coordinate will move the object down and to the right on the screen.
   *
   * @name Sprite#isoX
   * @property {number} isoX - The axonometric position of the IsoSprite on the x axis.
   */
  get isoX() {
    return this._isoPosition.x
  }

  set isoX(value) {
    this._isoPosition.x = value
    this._depthChanged = this._isoPositionChanged = this._isoBoundsChanged = true
    if (this.body) {
      this.body._reset = true
    }
  }

  /**
   * The axonometric position of the IsoSprite on the y axis. Increasing the y coordinate will move the object down and to the left on the screen.
   *
   * @name Sprite#isoY
   * @property {number} isoY - The axonometric position of the IsoSprite on the y axis.
   */
  get isoY() {
    return this._isoPosition.y
  }

  set isoY(value) {
    this._isoPosition.y = value
    this._depthChanged = this._isoPositionChanged = this._isoBoundsChanged = true
    if (this.body) {
      this.body._reset = true
    }
  }

  /**
   * The axonometric position of the IsoSprite on the z axis. Increasing the z coordinate will move the object directly upwards on the screen.
   *
   * @name Sprite#isoZ
   * @property {number} isoZ - The axonometric position of the IsoSprite on the z axis.
   */
  get isoZ(): number {
    return this._isoPosition.z
  }

  set isoZ(value: number) {
    this._isoPosition.z = value
    this._depthChanged = this._isoPositionChanged = this._isoBoundsChanged = true
    if (this.body) {
      this.body._reset = true
    }
  }

  /**
   * A Point3 object representing the axonometric position of the IsoSprite.
   *
   * @name Sprite#isoPosition
   * @property {Point3} isoPosition - The axonometric position of the IsoSprite.
   * @readonly
   */
  get isoPosition() {
    return this._isoPosition
  }

  /**
   *
   * @param position
   */
  set isoPosition(position: Point3) {
    this._isoPosition = position
    this._depthChanged = this._isoPositionChanged = this._isoBoundsChanged = true
    if (this.body) {
      this.body._reset = true
    }
  }

  isoMove(x: number, y: number) {
    this._isoPosition.add(x, y, 0)
    //lll('isssss', x, y, this._isoPosition)
    this._depthChanged = this._isoPositionChanged = this._isoBoundsChanged = true
    if (this.body) {
      this.body._reset = true
    }
  }

  /**
   * A Cube object representing the derived boundsof the IsoSprite.
   *
   * @name Sprite#isoBounds
   * @property {Point3} isoBounds - The derived 3D bounds of the IsoSprite.
   * @readonly
   */
  get isoBounds() {
    if (this._isoBoundsChanged || !this._isoBounds) {
      this.resetIsoBounds()
      this._isoBoundsChanged = false
    }
    return this._isoBounds
  }

  /**
   * The non-unit distance of the IsoSprite from the 'front' of the scene. Used to correctly depth sort a group of IsoSprites.
   *
   * @name Sprite#depth
   * @property {number} depth - A calculated value used for depth sorting.
   * @readonly
   */
  get isoDepth() {
    if (this._depthChanged === true) {
      this.updateDepth()
    }

    return this.z
  }

  set isoDepth(_depth: number) {}

  updateDepth() {
    // Authentic Arcanum.exe render order:
    // 1. object_render (0x0043B390) scans visible sectors strictly by (tileY, tileX)
    //    and assigns OF_FLAT objects to a lower Z-band below standing non-flat objects.
    // 2. Tile-list insertion (0x004F20A0 / 0x004F2230) orders Flat Scenery.UnderAll
    //    below ordinary Flat objects, places Wall before Portal on the same tile, and
    //    keys Wall/Portal by rotation (2..5 foreground +19, else background -20) rather
    //    than screen offset.
    // 3. Scene.ts shifts NorthWest/NorthEast Wall & Portal isoX/isoY by -40 for sprite
    //    anchoring, so depth must use the entity's unshifted logical tile (location.x/y).
    const wrapper = (
      this as IsoSprite & {
        data?: {
          stage?: string
          meta?: { rawId?: number; side?: number }
          data?: {
            base?: {
              type?: string
              location?: { x?: number; y?: number }
              offset?: { x?: number; y?: number }
              flags?: { has?(flag: string): boolean }
            }
            scenery?: { flags?: { has?(flag: string): boolean } }
          }
        }
      }
    ).data
    const entity = wrapper?.data
    const entityType = entity?.base?.type
    const isWallOrPortal = entityType === 'Wall' || entityType === 'Portal'

    let tileX = this._isoPosition.x / 40
    let tileY = this._isoPosition.y / 40
    if (
      isWallOrPortal &&
      typeof entity?.base?.location?.x === 'number' &&
      Number.isFinite(entity.base.location.x) &&
      typeof entity?.base?.location?.y === 'number' &&
      Number.isFinite(entity.base.location.y)
    ) {
      tileX = entity.base.location.x
      tileY = entity.base.location.y
    }

    const row = Math.round(tileY)
    const col = Math.round(tileX)
    const fracX = tileX - col
    const fracY = tileY - row

    let subTileOffset = 0
    if (isWallOrPortal) {
      let foregroundWall = false
      const rawId = wrapper?.meta?.rawId
      if (typeof rawId === 'number' && Number.isFinite(rawId)) {
        const rotation = (rawId >>> 11) & 7
        foregroundWall = rotation >= 2 && rotation <= 5
      } else if (typeof wrapper?.meta?.side === 'number') {
        foregroundWall = wrapper.meta.side >= 2 && wrapper.meta.side <= 5
      } else if (typeof wrapper?.stage === 'string') {
        foregroundWall =
          wrapper.stage === 'East' ||
          wrapper.stage === 'SouthEast' ||
          wrapper.stage === 'South' ||
          wrapper.stage === 'SouthWest'
      }
      subTileOffset = (foregroundWall ? 19 : -20) * 4 + (entityType === 'Wall' ? -0.5 : 0.5)
    } else {
      const rawOffsetY =
        typeof entity?.base?.offset?.y === 'number' && Number.isFinite(entity.base.offset.y)
          ? entity.base.offset.y
          : this.offset
            ? this.offset.y
            : 0
      const effectiveY = rawOffsetY + (fracX + fracY) * 20
      subTileOffset = Math.max(-450, Math.min(450, effectiveY * 4))
    }

    let depth = row * 10_000_000 + col * 1_000 + subTileOffset
    if (entity?.base?.flags?.has?.('Flat') === true) {
      const underAll = entityType === 'Scenery' && entity.scenery?.flags?.has?.('UnderAll') === true
      depth -= underAll ? 200_000_000_000 : 100_000_000_000
    }
    this.zIndex = depth
    this._depthChanged = false
  }

  debug(color = 0x00aa00) {
    if (!this.isoBounds) {
      return
    }

    color = color || 0x00aa00

    const corners = this.isoBounds.getCorners()

    const camera = this.scene.cameras.main
    const posX = -camera.x
    const posY = -camera.y

    const graphics = this.scene.add.graphics({ x: 0, y: 0 })

    graphics.lineStyle(1, color)

    const points: Point2Like[] = corners.map(p => {
      const newPos = this.projector.project(p)
      //newPos.x += posX;
      //newPos.y += posY;
      return newPos
    })

    graphics.beginPath()
    graphics.moveTo(points[0].x, points[0].y)
    graphics.lineTo(points[1].x, points[1].y)
    graphics.lineTo(points[3].x, points[3].y)
    graphics.lineTo(points[2].x, points[2].y)
    graphics.lineTo(points[6].x, points[6].y)
    graphics.lineTo(points[4].x, points[4].y)
    graphics.lineTo(points[5].x, points[5].y)
    graphics.lineTo(points[1].x, points[1].y)
    graphics.lineTo(points[0].x, points[0].y)
    graphics.lineTo(points[4].x, points[4].y)
    graphics.moveTo(points[0].x, points[0].y)
    graphics.lineTo(points[2].x, points[2].y)
    graphics.moveTo(points[3].x, points[3].y)
    graphics.lineTo(points[7].x, points[7].y)
    graphics.lineTo(points[6].x, points[6].y)
    graphics.moveTo(points[7].x, points[7].y)
    graphics.lineTo(points[5].x, points[5].y)
    graphics.closePath()

    graphics.strokePath()
  }

  setBlendMode(mode: string) {
    /*
        NORMAL:         0,
    ADD:            1,
    MULTIPLY:       2,
    SCREEN:         3,
    OVERLAY:        4,
    DARKEN:         5,
    LIGHTEN:        6,
    COLOR_DODGE:    7,
    COLOR_BURN:     8,
    HARD_LIGHT:     9,
    SOFT_LIGHT:     10,
    DIFFERENCE:     11,
    EXCLUSION:      12,
    HUE:            13,
    SATURATION:     14,
    COLOR:          15,
    LUMINOSITY:     16,
    NORMAL_NPM:     17,
    ADD_NPM:        18,
    SCREEN_NPM:     19,
    NONE:           20,

    SRC_OVER:       0,
    SRC_IN:         21,
    SRC_OUT:        22,
    SRC_ATOP:       23,
    DST_OVER:       24,
    DST_IN:         25,
    DST_OUT:        26,
    DST_ATOP:       27,
    ERASE:          26,
    SUBTRACT:       28,
    */

    this.blendMode = mode.toLowerCase() as Pixi.BLEND_MODES
  }
}
