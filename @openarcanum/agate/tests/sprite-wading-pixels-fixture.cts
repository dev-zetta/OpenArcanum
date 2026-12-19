// SPDX-License-Identifier: GPL-3.0-or-later
import type SpriteType from '../dist-types/client/Sprite'
import type SceneType from '../dist-types/client/Scene'
import type ProjectorType from '../dist-types/client/isometric/Projector'
import type SpritesheetType from '../dist-types/client/isometric/Spritesheet'
import type PixiType from '../dist-types/client/libs/PIXI'

/** Independent owned pixel fixture: no retail bytes, network, authority state
 * or test-time shader replacement. Production Sprite.load, atlas frames,
 * isometric placement, render callback and Wading filter run unchanged. */
export async function runWadingPixelFixture(api: {
  Sprite: typeof SpriteType
  Projector: typeof ProjectorType
  Spritesheet: typeof SpritesheetType
  PIXI: typeof PixiType
}) {
  const { PIXI } = api
  const check = (condition: unknown, message: string) => {
    if (!condition) throw new Error(message)
  }
  const canvas = document.querySelector('canvas')
  if (!canvas) throw new Error('Owned Wading fixture canvas is absent')
  const app = new PIXI.Application()
  await app.init({
    canvas,
    width: 256,
    height: 256,
    autoStart: false,
    backgroundAlpha: 0,
    preference: 'webgl',
    resolution: 1,
    antialias: false,
  })
  app.ticker.stop()
  const renderer = app.renderer as import('pixi.js').WebGLRenderer
  const gl = renderer.gl
  check(gl, 'Owned Wading fixture did not get a WebGL renderer')
  const background = new PIXI.Sprite(PIXI.Texture.WHITE)
  background.tint = 0x0000ff
  background.width = 256
  background.height = 256
  app.stage.addChild(background)
  const camera = new PIXI.Container()
  camera.position.set(64, 64)
  app.stage.addChild(camera)
  const sourceCanvas = document.createElement('canvas')
  sourceCanvas.width = 24
  sourceCanvas.height = 60
  const context = sourceCanvas.getContext('2d')
  if (!context) throw new Error('Owned Wading fixture cannot author its atlas')
  context.fillStyle = '#ff0000'
  context.fillRect(0, 0, 8, 25)
  context.fillStyle = '#00ff00'
  context.fillRect(0, 25, 8, 15)
  context.clearRect(3, 32, 1, 1)
  context.fillStyle = '#ffff00'
  context.fillRect(8, 0, 8, 45)
  context.fillStyle = '#00ffff'
  context.fillRect(8, 45, 8, 15)
  // The last frame omits three transparent rows at each vertical end. Its
  // native full-frame height/hotspot still determine the lower-pass boundary.
  context.fillStyle = '#ff0000'
  context.fillRect(16, 0, 8, 22)
  context.fillStyle = '#00ff00'
  context.fillRect(16, 22, 8, 12)
  const source = new PIXI.CanvasSource({ resource: sourceCanvas, scaleMode: 'nearest' }),
    prefix = 'Original/owned/wading-pixels/0/North'
  const sheet = new api.Spritesheet(source, {
    frames: {
      [`${prefix}/0`]: { frame: { x: 0, y: 0, w: 8, h: 40 }, center: { x: 2, y: 36 }, trimmed: false },
      [`${prefix}/1`]: { frame: { x: 8, y: 0, w: 8, h: 60 }, center: { x: 2, y: 36 }, trimmed: false },
      [`${prefix}/2`]: {
        frame: { x: 16, y: 0, w: 8, h: 34 },
        sourceSize: { w: 8, h: 40 },
        spriteSourceSize: { x: 0, y: 3 },
        anchor: { x: 0.25, y: 0.9 },
      },
    },
  })
  const scene = {
    isometric: {
      projector: new api.Projector({ width: 256, height: 256 } as ConstructorParameters<typeof ProjectorType>[0], 0),
    },
    assetLoader: {
      getCachedAsset: (key: string) => (key === prefix ? { spritesheet: sheet } : undefined),
      async loadJsonFile() {
        return {
          frameRate: 0,
          animated: false,
          stageCount: 1,
          sourceFlags: 1,
          paletteSlots: [0],
          imageExtension: 'png',
        }
      },
      async findDirs() {
        return ['North']
      },
    },
  }
  const sprite = new api.Sprite(scene as unknown as SceneType),
    flags = new Set<string>()
  const entity = { terrainWading: false, base: { type: 'Pc', flags: { has: (value: string) => flags.has(value) } } }
  const previous = globalThis.AGate
  globalThis.AGate = { getDataPath: (value: string) => value } as NonNullable<typeof globalThis.AGate>
  const points: Record<string, readonly number[]> = {}
  const equal = (actual: readonly number[], expected: readonly number[]) =>
    actual.length === expected.length && actual.every((value, index) => Math.abs(value - expected[index]) <= 1)
  const frame = () => {
    renderer.render({ container: app.stage })
    return renderer.extract.pixels({ target: app.stage, frame: new PIXI.Rectangle(0, 0, 256, 256), resolution: 1 })
  }
  const at = (pixels: ReturnType<typeof frame>, x: number, y: number) =>
    Array.from(pixels.pixels.subarray((y * pixels.width + x) * 4, (y * pixels.width + x) * 4 + 4))
  const expect = (name: string, pixels: ReturnType<typeof frame>, x: number, y: number, rgba: readonly number[]) => {
    const value = at(pixels, x, y)
    points[name] = value
    check(equal(value, rgba), `${name} at${x},${y}: ${JSON.stringify(value)} !=${JSON.stringify(rgba)}`)
  }
  try {
    sprite.setData(entity)
    await sprite.load({
      type: 'Critter',
      artIdentityVersion: 1,
      resourcePath: 'Original/owned/wading-pixels',
      stage: 'North',
      frame: 0,
      palette: 0,
    })
    sprite.addToScene(camera, 0, 0)
    const texture = sprite.iso.texture,
      sourceFrame = [texture.frame.x, texture.frame.y, texture.frame.width, texture.frame.height]
    const baselineY = sprite.iso.y,
      depth = sprite.iso.zIndex
    let pixels = frame()
    expect('dryUpper', pixels, 63, 30, [255, 0, 0, 255])
    expect('dryLower', pixels, 63, 60, [0, 255, 0, 255])
    // Change only authoritative instance state. No setPosition/update/explicit
    // terrain refresh occurs: the normal Pixi render callback must observe it.
    entity.terrainWading = true
    pixels = frame()
    expect('wetOldTop', pixels, 63, 30, [0, 0, 255, 255])
    expect('wetUpper', pixels, 63, 45, [255, 0, 0, 255])
    expect('wetBoundaryAbove', pixels, 63, 67, [255, 0, 0, 255])
    expect('wetBoundaryBelow', pixels, 63, 68, [0, 92, 163, 255])
    expect('wetLower', pixels, 63, 75, [0, 92, 163, 255])
    expect('wetSourceHole', pixels, 65, 75, [0, 0, 255, 255])
    check(
      sprite.iso.y === baselineY + 15 && sprite.iso.zIndex === depth,
      'Wading changed depth or failed its fifteen-unit shift',
    )
    check(
      sprite.iso.texture === texture &&
        sourceFrame.join() === [texture.frame.x, texture.frame.y, texture.frame.width, texture.frame.height].join(),
      'Wading mutated/replaced the shared ART frame',
    )
    flags.add('WaterWalking')
    pixels = frame()
    expect('waterWalkingUpper', pixels, 63, 30, [255, 0, 0, 255])
    expect('waterWalkingLower', pixels, 63, 60, [0, 255, 0, 255])
    check(
      entity.terrainWading === true && sprite.iso.y === baselineY,
      'WaterWalking must bypass presentation while retaining Wading state',
    )
    flags.delete('WaterWalking')
    sprite.setFrame(1)
    pixels = frame()
    expect('nextFrameUpper', pixels, 63, 85, [255, 255, 0, 255])
    expect('nextFrameLower', pixels, 63, 95, [0, 92, 255, 255])
    sprite.setFrame(2)
    pixels = frame()
    expect('trimmedUpper', pixels, 63, 47, [255, 0, 0, 255])
    expect('trimmedLower', pixels, 63, 75, [0, 92, 163, 255])
    expect('trimmedTransparentEnd', pixels, 63, 81, [0, 0, 255, 255])
    sprite.setFrame(0)
    sprite.iso.scale.set(-1, 1)
    pixels = frame()
    expect('mirroredLower', pixels, 60, 75, [0, 92, 163, 255])
    expect('mirroredHole', pixels, 62, 75, [0, 0, 255, 255])
    // ART scale changes source sampling but keeps the destination band15.
    sprite.iso.scale.set(2, 2)
    pixels = frame()
    expect('scaledUpper', pixels, 63, 68, [0, 255, 0, 255])
    expect('scaledLower', pixels, 63, 80, [0, 92, 163, 255])
    sprite.iso.scale.set(1)
    camera.scale.set(2)
    camera.position.set(128, 128)
    pixels = frame()
    expect('zoomUpper', pixels, 126, 131, [255, 0, 0, 255])
    expect('zoomLower', pixels, 126, 146, [0, 92, 163, 255])
    // Camera2 scales native15 to30. ART2 above did not scale the band.
    check(
      sprite.iso.presentationOffsetY === 15 && sprite.iso.getGlobalPosition().y === 158,
      'Camera zoom did not scale the complete presentation shift',
    )
    camera.scale.set(1)
    camera.position.set(64, 64)
    entity.terrainWading = false
    pixels = frame()
    expect('restoredDryUpper', pixels, 63, 30, [255, 0, 0, 255])
    expect('restoredDryLower', pixels, 63, 60, [0, 255, 0, 255])
    check(
      sprite.iso.filters?.length === 0 && sprite.iso.texture === texture,
      'Dry restoration retained Wading filter or replaced source',
    )
    check(gl.getError() === gl.NO_ERROR, 'Owned Wading fixture reported a WebGL error')
    const extension = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      gpu: extension ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      source: 'independently authored two-color ART atlas',
      nativeScope: 'ordinary non-Flat scale100/defaultblend/alpha255 sprite pass; no shadows or native pixel oracle',
      stageReadback: true,
      waterWalking: true,
      frameChange: true,
      trimmed: true,
      mirrored: true,
      modernArtScale: true,
      modernCameraZoom: true,
      restoredDry: true,
      points,
    }
  } finally {
    sprite.iso.destroy()
    camera.destroy({ children: true })
    background.destroy()
    for (const [key, texture] of Object.entries(sheet.textures)) {
      PIXI.Cache.remove(key)
      texture.destroy()
    }
    source.destroy()
    app.destroy(false)
    if (previous === undefined) Reflect.deleteProperty(globalThis, 'AGate')
    else globalThis.AGate = previous
  }
}
