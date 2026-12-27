// SPDX-License-Identifier: GPL-3.0-or-later
import type SpriteType from '../dist-types/client/Sprite'
import type SceneType from '../dist-types/client/Scene'
import type ProjectorType from '../dist-types/client/isometric/Projector'
import type SpritesheetType from '../dist-types/client/isometric/Spritesheet'
import type LightLayerType from '../dist-types/client/LightLayer'
import type PixiType from '../dist-types/client/libs/PIXI'

/** Owned atlas and independent endpoint oracle. This exercises the production
 * Sprite and its WebGL filter, not a replacement shader or geometry helper.
 * No retail pixels, Wine oracle, source-table selection or wall lighting parity
 * is claimed by these destination-space alpha and composition checks. */
export async function runWallOcclusionPixelFixture(api: {
  Sprite: typeof SpriteType
  Projector: typeof ProjectorType
  Spritesheet: typeof SpritesheetType
  LightLayer: typeof LightLayerType
  PIXI: typeof PixiType
}) {
  const { PIXI } = api
  const check = (condition: unknown, message: string) => {
    if (!condition) throw new Error(message)
  }
  const canvas = document.querySelector('canvas')
  if (!canvas) throw new Error('Owned wall fixture canvas is absent')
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
  const renderer = app.renderer as import('pixi.js').WebGLRenderer,
    gl = renderer.gl
  check(gl, 'Owned wall fixture requires WebGL')
  const background = new PIXI.Sprite(PIXI.Texture.WHITE)
  background.tint = 0x0000ff
  background.width = 256
  background.height = 256
  app.stage.addChild(background)
  const camera = new PIXI.Container()
  camera.position.set(64, 64)
  app.stage.addChild(camera)
  const sourceCanvas = document.createElement('canvas')
  sourceCanvas.width = 112
  sourceCanvas.height = 24
  const context = sourceCanvas.getContext('2d')
  if (!context) throw new Error('Owned wall fixture cannot author its atlas')
  context.fillStyle = '#ff0000'
  context.fillRect(0, 0, 64, 24)
  context.fillStyle = '#00ff00'
  context.fillRect(0, 0, 4, 24)
  context.clearRect(28, 10, 4, 4)
  // Second frame retains original64x24 coordinates with eight transparent
  // columns and two transparent rows omitted at either edge.
  context.fillStyle = '#ff0000'
  context.fillRect(64, 0, 48, 20)
  context.clearRect(84, 8, 4, 4)
  const source = new PIXI.CanvasSource({ resource: sourceCanvas, scaleMode: 'nearest' })
  const prefix = 'Original/owned/wall-occlusion-pixels/0/North'
  const sheet = new api.Spritesheet(source, {
    frames: {
      [`${prefix}/0`]: { frame: { x: 0, y: 0, w: 64, h: 24 }, center: { x: 0, y: 0 }, trimmed: false },
      [`${prefix}/1`]: {
        frame: { x: 64, y: 0, w: 48, h: 20 },
        sourceSize: { w: 64, h: 24 },
        spriteSourceSize: { x: 8, y: 2 },
        anchor: { x: 0, y: 0 },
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
  const sprite = new api.Sprite(scene as unknown as SceneType)
  const entity = {
    base: { type: 'Wall', flags: { has: () => false } },
    visual: { render: { flags: { has: () => false } } },
  }
  const visual = {
    type: 'Wall',
    rawId: 0x10001000,
    artIdentityVersion: 1,
    resourcePath: 'Original/owned/wall-occlusion-pixels',
    stage: 'North',
    frame: 0,
    palette: 0,
  }
  const previous = globalThis.AGate
  globalThis.AGate = { getDataPath: (value: string) => value } as NonNullable<typeof globalThis.AGate>
  let lighting: LightLayerType | null = null,
    replacement: SpriteType | null = null
  const points: Record<string, { actual: readonly number[]; expected: readonly number[]; tolerance: number }> = {}
  const frame = () => {
    lighting?.update()
    renderer.render({ container: app.stage })
    return renderer.extract.pixels({ target: app.stage, frame: new PIXI.Rectangle(0, 0, 256, 256), resolution: 1 })
  }
  const at = (pixels: ReturnType<typeof frame>, x: number, y: number) =>
    Array.from(pixels.pixels.subarray((y * pixels.width + x) * 4, (y * pixels.width + x) * 4 + 4))
  const expect = (
    name: string,
    pixels: ReturnType<typeof frame>,
    x: number,
    y: number,
    expected: readonly number[],
    tolerance = 1,
  ) => {
    const actual = at(pixels, x, y)
    points[name] = { actual, expected, tolerance }
    check(
      actual.length === 4 && actual.every((value, channel) => Math.abs(value - expected[channel]) <= tolerance),
      `${name} at ${x},${y}: ${JSON.stringify(actual)} != ${JSON.stringify(expected)}`,
    )
  }
  // Primary442520 writes constant64 for both, or horizontal endpoint bytes
  //128/255 (left) and255/128 (right). This oracle does not call the renderer's
  // geometry/filter helpers. Primary526530 adjusts source-clipped corners with
  // inclusive dx+cw-1 and truncation, then521000 interpolates those vertices.
  // The owned width64 makes the float32 slope exact. We allow one byte for
  // WebGL blend rounding, not a native pixel equivalence certificate. Atlas
  // trimming and modern camera zoom preserve the full original64px width.
  const alphaAt = (left: number, right: number, originalX: number, clipStart = 0, clipWidth = 64) => {
    const leftCorner = Math.trunc(left + ((right - left) * clipStart) / 64) & 255
    const rightCorner = Math.trunc(left + ((right - left) * (clipStart + clipWidth - 1)) / 64) & 255
    return (leftCorner + ((rightCorner - leftCorner) * (originalX - clipStart)) / clipWidth) / 255
  }
  const redRamp = (left: number, right: number, originalX: number, clipStart = 0, clipWidth = 64) => {
    const alpha = alphaAt(left, right, originalX, clipStart, clipWidth)
    return [Math.round(255 * alpha), 0, Math.round(255 * (1 - alpha)), 255]
  }
  try {
    sprite.setData(entity)
    await sprite.load(visual)
    sprite.addToScene(camera, 0, 0)
    const originalTexture = sprite.iso.texture,
      originalFrame = [
        originalTexture.frame.x,
        originalTexture.frame.y,
        originalTexture.frame.width,
        originalTexture.frame.height,
      ]
    const originalPose = [sprite.iso.x, sprite.iso.y, sprite.iso.isoX, sprite.iso.isoY, sprite.iso.zIndex]
    let pixels = frame()
    expect('noneRed', pixels, 80, 70, [255, 0, 0, 255], 0)
    expect('noneGreenStripe', pixels, 65, 70, [0, 255, 0, 255], 0)
    expect('noneHole', pixels, 93, 75, [0, 0, 255, 255], 0)

    sprite.setWallOcclusion(2)
    pixels = frame()
    expect('leftTopNearEndpoint', pixels, 68, 64, redRamp(128, 255, 4.5))
    expect('leftBottomNearEndpoint', pixels, 68, 87, redRamp(128, 255, 4.5))
    expect('leftCenter', pixels, 96, 70, redRamp(128, 255, 32.5))
    expect('leftFarEndpoint', pixels, 127, 70, redRamp(128, 255, 63.5))
    expect('leftHole', pixels, 93, 75, [0, 0, 255, 255], 0)
    check(sprite.wallOcclusionPresentation?.supported === true, 'Wall left profile was not admitted')

    sprite.setWallOcclusion(4)
    pixels = frame()
    expect('rightNearEndpoint', pixels, 68, 70, redRamp(255, 128, 4.5))
    expect('rightCenter', pixels, 96, 70, redRamp(255, 128, 32.5))
    expect('rightFarTop', pixels, 127, 64, redRamp(255, 128, 63.5))
    expect('rightFarBottom', pixels, 127, 87, redRamp(255, 128, 63.5))
    sprite.setWallOcclusion(6)
    pixels = frame()
    expect('bothLeft', pixels, 68, 70, [64, 0, 191, 255], 1)
    expect('bothRight', pixels, 127, 70, [64, 0, 191, 255], 1)
    expect('bothHole', pixels, 93, 75, [0, 0, 255, 255], 0)
    check(
      sprite.iso.inlineOcclusion?.kind === 'wall' && !sprite.iso.filters?.length,
      'Inline wall occlusion was not active without per-sprite Filter RTT',
    )
    sprite.setWallOcclusion(0)
    pixels = frame()
    expect('zeroSides', pixels, 80, 70, [255, 0, 0, 255], 0)
    check(
      sprite.iso.inlineOcclusion === null && !sprite.iso.filters?.length,
      'Zero side bits retained inline wall occlusion',
    )

    sprite.setFrame(1)
    sprite.setWallOcclusion(2)
    pixels = frame()
    expect('trimmedOriginalLeftMargin', pixels, 68, 70, [0, 0, 255, 255], 0)
    expect('trimmedFirstPixel', pixels, 72, 70, redRamp(128, 255, 8.5))
    expect('trimmedLastPixel', pixels, 119, 70, redRamp(128, 255, 55.5))
    expect('trimmedTopMargin', pixels, 80, 64, [0, 0, 255, 255], 0)
    expect('trimmedHole', pixels, 93, 75, [0, 0, 255, 255], 0)

    sprite.setFrame(0)
    sprite.iso.scale.set(-1, 1)
    pixels = frame()
    expect('mirrorDestinationLeft', pixels, 1, 70, redRamp(128, 255, 1.5))
    const mirrorRightAlpha = alphaAt(128, 255, 62.5)
    expect('mirrorPaletteStripeRight', pixels, 62, 70, [
      0,
      Math.round(255 * mirrorRightAlpha),
      Math.round(255 * (1 - mirrorRightAlpha)),
      255,
    ])
    expect('mirrorHole', pixels, 34, 75, [0, 0, 255, 255], 0)

    sprite.iso.scale.set(1)
    camera.position.set(128, 128)
    camera.scale.set(2)
    pixels = frame()
    expect('zoomLeft', pixels, 137, 140, redRamp(128, 255, 4.75))
    expect('zoomCenter', pixels, 193, 140, redRamp(128, 255, 32.75))
    expect('zoomRight', pixels, 255, 140, redRamp(128, 255, 63.75))
    expect('zoomHole', pixels, 186, 150, [0, 0, 255, 255], 0)
    camera.scale.set(1)
    camera.position.set(-16, 64)
    pixels = frame()
    expect('leftClippedFirstVisible', pixels, 0, 70, redRamp(128, 255, 16.5, 16, 48))
    expect('leftClippedFarEdge', pixels, 47, 70, redRamp(128, 255, 63.5, 16, 48))
    camera.position.set(230, 64)
    pixels = frame()
    expect('rightClippedFirstRed', pixels, 234, 70, redRamp(128, 255, 4.5, 0, 26))
    expect('rightClippedLastVisible', pixels, 255, 70, redRamp(128, 255, 25.5, 0, 26))

    camera.position.set(64, 64)
    sprite.setWallOcclusion(6)
    lighting = new api.LightLayer({ renderer, viewport: camera, target: sprite.iso, ambient: [128, 255, 255] })
    pixels = frame()
    expect('actualLightMultiplyBoth', pixels, 80, 70, [32, 0, 191, 255], 1)
    expect('actualLightMultiplyHole', pixels, 93, 75, [0, 0, 255, 255], 0)
    check(
      sprite.iso.inlineOcclusion?.kind === 'wall' && sprite.iso.filters?.length === 1,
      'Inline wall occlusion and actual LightLayer filter did not compose',
    )
    sprite.setWallOcclusion(null)
    pixels = frame()
    expect('clearPreservesLightFilter', pixels, 80, 70, [128, 0, 0, 255], 1)
    check(sprite.iso.filters?.length === 1, 'Clearing wall occlusion removed another filter')
    lighting.destroy()
    lighting = null
    pixels = frame()
    expect('clearRestoresFullPalette', pixels, 80, 70, [255, 0, 0, 255], 0)
    check(
      sprite.iso.texture === originalTexture &&
        originalFrame.join() ===
          [
            originalTexture.frame.x,
            originalTexture.frame.y,
            originalTexture.frame.width,
            originalTexture.frame.height,
          ].join(),
      'Wall fading mutated/replaced shared source frame',
    )
    check(
      originalPose.join() === [sprite.iso.x, sprite.iso.y, sprite.iso.isoX, sprite.iso.isoY, sprite.iso.zIndex].join(),
      'Wall fading changed logical pose, hotspot or depth',
    )
    check(sprite.iso.visible && sprite.iso.eventMode === 'static', 'Wall fading changed visibility or picking')
    sprite.iso.destroy()
    check(
      sprite.iso.inlineOcclusion === null && !source.destroyed && !originalTexture.destroyed,
      'Owned sprite destruction affected shared ART resources',
    )
    replacement = new api.Sprite(scene as unknown as SceneType)
    replacement.setData(entity)
    await replacement.load(visual)
    replacement.addToScene(camera, 0, 0)
    pixels = frame()
    expect('secondOwnerSharedTexture', pixels, 80, 70, [255, 0, 0, 255], 0)
    check(replacement.iso.texture === originalTexture, 'Second Sprite failed to retain the same shared texture')
    check(gl.getError() === gl.NO_ERROR, 'Owned wall fixture reported a WebGL error')
    const extension = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      gpu: extension ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      source: 'independently authored red/green atlas with transparent hole and trimmed frame',
      nativeScope:
        'ordinary constant-alpha Wall destination gradient endpoints; WebGL fixture only, no Wine/native pixel equivalence or full wall-lighting claim',
      gradientOracle: {
        sourceWidth: 64,
        inclusiveSourceClip: true,
        originalEndpoints: { left: [128, 255], right: [255, 128], both: [64, 64] },
        unclippedVertices: { left: [128, 253, 253, 128], right: [255, 129, 129, 255] },
        clippedVertices: { left16Width48: [159, 253, 253, 159], left0Width26: [128, 177, 177, 128] },
      },
      stageReadback: true,
      left: true,
      right: true,
      both: true,
      none: true,
      trimmed: true,
      mirrored: true,
      modernCameraZoom: true,
      clipped: true,
      transparentHole: true,
      actualLightLayer: true,
      sharedTextureOwnership: true,
      points,
    }
  } finally {
    lighting?.destroy()
    if (!sprite.iso.destroyed) sprite.iso.destroy()
    if (replacement && !replacement.iso.destroyed) replacement.iso.destroy()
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
