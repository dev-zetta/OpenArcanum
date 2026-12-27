// SPDX-License-Identifier: GPL-3.0-or-later
import type SpriteType from '../dist-types/client/Sprite'
import type SceneType from '../dist-types/client/Scene'
import type ProjectorType from '../dist-types/client/isometric/Projector'
import type SpritesheetType from '../dist-types/client/isometric/Spritesheet'
import type LightLayerType from '../dist-types/client/LightLayer'
import type PixiType from '../dist-types/client/libs/PIXI'

/** Entirely owned atlas/shade inputs. Production Sprite.setRoofOcclusion and
 * WebGL stage readback are exercised; the oracle never calls production alpha
 * helpers. This checks the declared WebGL profile, not Wine/D3D pixel parity. */
export async function runRoofOcclusionPixelFixture(api: {
  Sprite: typeof SpriteType
  Projector: typeof ProjectorType
  Spritesheet: typeof SpritesheetType
  LightLayer: typeof LightLayerType
  PIXI: typeof PixiType
}) {
  const { PIXI } = api
  const check = (value: unknown, message: string) => {
    if (!value) throw new Error(message)
  }
  const canvas = document.querySelector('canvas')
  if (!canvas) throw Error('Owned roof canvas absent')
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
  check(gl, 'Owned roof fixture requires WebGL')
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
  sourceCanvas.height = 32
  const context = sourceCanvas.getContext('2d')
  if (!context) throw Error('Owned roof atlas canvas unavailable')
  context.fillStyle = '#ff0000'
  context.fillRect(0, 0, 64, 32)
  context.fillStyle = '#00ff00'
  context.fillRect(0, 0, 4, 32)
  context.clearRect(28, 12, 4, 4)
  context.fillStyle = '#ff0000'
  context.fillRect(64, 0, 48, 24)
  context.clearRect(84, 8, 4, 4)
  const source = new PIXI.CanvasSource({ resource: sourceCanvas, scaleMode: 'nearest' })
  const prefix = 'Original/owned/roof-occlusion-pixels/0/North'
  const sheet = new api.Spritesheet(source, {
    frames: {
      [`${prefix}/0`]: { frame: { x: 0, y: 0, w: 64, h: 32 }, center: { x: 0, y: 0 }, trimmed: false },
      [`${prefix}/1`]: {
        frame: { x: 64, y: 0, w: 48, h: 24 },
        sourceSize: { w: 64, h: 32 },
        spriteSourceSize: { x: 8, y: 4 },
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
  const visual = {
    type: 'Roof',
    rawId: 0xa0000000,
    artIdentityVersion: 1,
    resourcePath: 'Original/owned/roof-occlusion-pixels',
    stage: 'North',
    frame: 0,
    palette: 0,
  }
  const sprite = new api.Sprite(scene as unknown as SceneType),
    previous = globalThis.AGate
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
      actual.length === 4 && actual.every((v, c) => Math.abs(v - expected[c]) <= tolerance),
      `${name} at ${x},${y}: ${JSON.stringify(actual)} != ${JSON.stringify(expected)}`,
    )
  }
  const roofAid = (piece: number, flags = 0x1000) =>
    (0xa0000000 | ((piece < 9 ? piece : piece - 9) << 14) | (piece >= 9 ? 1 : 0) | flags) >>> 0
  // Independent integer quotient oracle. Width64 and source-byte endpoints
  // make the native remaining divisions exactly binary. The inclusive final
  // source sample is clipX+clipWidth-1; GPU vertices span the full clip width.
  const nativePair = (a: number, b: number, clipX = 0, clipWidth = 64) => {
    const value = (x: number) => Number((BigInt(a) * 64n + BigInt(b - a) * BigInt(x)) / 64n) & 255
    return [value(clipX), value(clipX + clipWidth - 1)] as const
  }
  const color = (pair: readonly number[], originalX: number, clipX = 0, clipWidth = 64, green = false) => {
    const alpha = (pair[0] + ((pair[1] - pair[0]) * (originalX - clipX)) / clipWidth) / 255
    return [
      green ? 0 : Math.round(255 * alpha),
      green ? Math.round(255 * alpha) : 0,
      Math.round(255 * (1 - alpha)),
      255,
    ]
  }
  // Owned F/P/T values distinguish every source arrangement while retaining
  // exact power-of-two arithmetic. These are not retail roofshade.mes values.
  const f = 240,
    p = 96,
    t = 0
  const arrangements: readonly (readonly number[])[] = [
    [t, p, p, t],
    [p, f, p, t],
    [t, p, f, p],
    [p, f, f, p],
    [p, p, t, t],
    [f, f, p, p],
    [p, p, f, f],
    [t, t, p, p],
    [f, f, f, f],
    [p, t, t, p],
    [f, p, t, p],
    [p, t, p, f],
    [f, p, p, f],
  ]
  const set = (piece: number, corners: readonly number[] = arrangements[piece]) =>
    sprite.setRoofOcclusion({ aid: roofAid(piece), corners })
  try {
    sprite.setData({ type: 'Roof', roof: {} })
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
    expect('baselineRed', pixels, 80, 70, [255, 0, 0, 255], 0)
    expect('baselineStripe', pixels, 65, 70, [0, 255, 0, 255], 0)
    expect('baselineHole', pixels, 93, 77, [0, 0, 255, 255], 0)
    for (let n = 0; n < 13; n++) {
      set(n)
      pixels = frame()
      const expected = nativePair(arrangements[n][0], arrangements[n][1])
      expect(`piece${n}Top`, pixels, 80, 64, color(expected, 16.5))
      expect(`piece${n}BottomCollapse`, pixels, 80, 95, color(expected, 16.5))
      expect(`piece${n}Right`, pixels, 127, 70, color(expected, 63.5))
      expect(`piece${n}Hole`, pixels, 93, 77, [0, 0, 255, 255], 0)
      check(sprite.roofOcclusionPresentation?.supported === true, 'Ordinary roof arrangement was rejected')
    }
    check(
      sprite.iso.inlineOcclusion?.kind === 'roof' && !sprite.iso.filters?.length,
      'Inline roof occlusion missing or unexpectedly installed Filter RTT',
    )
    sprite.setRoofOcclusion({ aid: roofAid(1, 0), corners: arrangements[1] })
    pixels = frame()
    expect('noFadeRemovesFilter', pixels, 80, 70, [255, 0, 0, 255], 0)
    check(
      sprite.iso.inlineOcclusion === null && !sprite.iso.filters?.length,
      'Nonfaded roof retained inline roof occlusion',
    )

    set(1)
    sprite.setFrame(1)
    pixels = frame()
    const pair = nativePair(p, f)
    expect('trimTransparentLeft', pixels, 68, 70, [0, 0, 255, 255], 0)
    expect('trimFirstSourcePixel', pixels, 72, 70, color(pair, 8.5))
    expect('trimLastSourcePixel', pixels, 119, 70, color(pair, 55.5))
    expect('trimTransparentTop', pixels, 80, 64, [0, 0, 255, 255], 0)
    expect('trimHole', pixels, 93, 77, [0, 0, 255, 255], 0)

    sprite.setFrame(0)
    sprite.iso.scale.set(-1, 1)
    pixels = frame()
    expect('mirrorDestinationLeft', pixels, 1, 70, color(pair, 1.5))
    expect('mirrorStripeDestinationRight', pixels, 62, 70, color(pair, 62.5, 0, 64, true))
    expect('mirrorHole', pixels, 34, 77, [0, 0, 255, 255], 0)
    sprite.iso.scale.set(1)
    camera.position.set(-16, 64)
    pixels = frame()
    expect('leftClipSourceCoordinates', pixels, 0, 70, color(nativePair(p, f, 16, 48), 16.5, 16, 48))
    expect('leftClipInclusiveLast', pixels, 47, 70, color(nativePair(p, f, 16, 48), 63.5, 16, 48))
    camera.position.set(230, 64)
    pixels = frame()
    expect('rightClipFirstRed', pixels, 234, 70, color(nativePair(p, f, 0, 26), 4.5, 0, 26))
    expect('rightClipInclusiveLast', pixels, 255, 70, color(nativePair(p, f, 0, 26), 25.5, 0, 26))

    // This is piece1 under an independently owned F255/P0/T255 shade source.
    // At sourceY1: vL=255/32, vR=f32(uint32(-255)/32)=134217720;
    // L=7.96875; R=f32(255+134217720)=134217968. Native inclusive
    // right sample63 truncates to132120812 (low byte236). Left byte7.
    // These literal corners also catch signed subtraction and bilinear fixes.
    set(1, [0, 255, 0, 255])
    camera.position.set(64, -1)
    pixels = frame()
    const wrappedTop = [7, 236]
    expect('topClipUnsignedVerticalLeft', pixels, 68, 0, color(wrappedTop, 4.5))
    expect('topClipUnsignedVerticalRight', pixels, 127, 0, color(wrappedTop, 63.5))
    expect('topClipBottomRepeatsTop', pixels, 68, 30, color(wrappedTop, 4.5))
    expect('topClipBottomRightRepeatsTop', pixels, 127, 30, color(wrappedTop, 63.5))
    camera.position.set(64, 240)
    pixels = frame()
    expect('bottomClipDoesNotReadHeightTop', pixels, 80, 240, color(nativePair(0, 255), 16.5))
    expect('bottomClipDoesNotReadHeightBottom', pixels, 80, 255, color(nativePair(0, 255), 16.5))

    camera.position.set(64, 64)
    set(1, [128, 128, 128, 128])
    lighting = new api.LightLayer({ renderer, viewport: camera, target: sprite.iso, ambient: [128, 255, 255] })
    pixels = frame()
    expect('actualLightComposesRoof', pixels, 80, 70, [64, 0, 127, 255], 1)
    expect('lightPreservesHole', pixels, 93, 77, [0, 0, 255, 255], 0)
    check(
      sprite.iso.inlineOcclusion?.kind === 'roof' && sprite.iso.filters?.length === 1,
      'Inline roof occlusion did not preserve actual LightLayer filter ownership',
    )
    sprite.setRoofOcclusion(null)
    pixels = frame()
    expect('clearLeavesLight', pixels, 80, 70, [128, 0, 0, 255], 1)
    check(sprite.iso.filters?.length === 1, 'Clearing roof fade removed another filter')
    lighting.destroy()
    lighting = null
    pixels = frame()
    expect('clearFullSourceColor', pixels, 80, 70, [255, 0, 0, 255], 0)

    set(1)
    sprite.iso.scale.set(1, -1)
    pixels = frame()
    check(
      sprite.roofOcclusionPresentation?.reason === 'transform' &&
        sprite.iso.inlineOcclusion === null &&
        !sprite.iso.filters?.length,
      'Unsupported negativeY retained/admitted roof fade',
    )
    expect('negativeYBaseline', pixels, 80, 50, [255, 0, 0, 255], 0)
    sprite.iso.scale.set(1)
    sprite.iso.rotation = Math.PI
    pixels = frame()
    check(
      sprite.roofOcclusionPresentation?.reason === 'transform' &&
        sprite.iso.inlineOcclusion === null &&
        !sprite.iso.filters?.length,
      'Unsupported half-turn retained/admitted roof fade',
    )
    expect('halfTurnBaseline', pixels, 48, 50, [255, 0, 0, 255], 0)
    sprite.iso.rotation = 0
    pixels = frame()
    expect('transformRestoreFilter', pixels, 80, 70, color(pair, 16.5))
    sprite.setRoofOcclusion(null)
    pixels = frame()
    check(
      sprite.iso.texture === originalTexture &&
        originalFrame.join() ===
          [
            originalTexture.frame.x,
            originalTexture.frame.y,
            originalTexture.frame.width,
            originalTexture.frame.height,
          ].join(),
      'Roof fade changed shared ART/frame',
    )
    check(
      originalPose.join() === [sprite.iso.x, sprite.iso.y, sprite.iso.isoX, sprite.iso.isoY, sprite.iso.zIndex].join(),
      'Roof fade changed pose/hotspot/depth',
    )
    check(sprite.iso.visible && sprite.iso.eventMode === 'static', 'Roof fade changed picking/visibility')
    sprite.iso.destroy()
    check(
      sprite.iso.inlineOcclusion === null && !source.destroyed && !originalTexture.destroyed,
      'Roof sprite disposal destroyed shared source',
    )
    replacement = new api.Sprite(scene as unknown as SceneType)
    replacement.setData({ type: 'Roof', roof: {} })
    await replacement.load(visual)
    replacement.addToScene(camera, 0, 0)
    pixels = frame()
    expect('secondOwnerBaseline', pixels, 80, 70, [255, 0, 0, 255], 0)
    check(replacement.iso.texture === originalTexture, 'Second roof owner lost shared texture identity')
    check(gl.getError() === gl.NO_ERROR, 'Owned roof fixture produced a WebGL error')
    const extension = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      gpu: extension ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      stageReadback: true,
      source: 'Owned red/green64x32 atlas, transparent hole, trimmed frame and independent shade bytes',
      nativeScope:
        'Normal accelerated roof ART corner inputs and526530 clipping arithmetic under declared WebGL raster profile; no Wine/D3D pixel or x87control-word parity',
      arrangements: 13,
      sourceWidth: 64,
      sourceHeight: 32,
      inclusiveSourceClip: true,
      collapsedBottom: true,
      unsignedVerticalTopClip: { sourceCorners: [0, 255, 0, 255], dy: 1, expectedVertices: [7, 236, 236, 7] },
      trimmed: true,
      mirrored: true,
      leftRightClipped: true,
      topBottomClipped: true,
      actualLightLayer: true,
      unsupportedYRejected: true,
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
