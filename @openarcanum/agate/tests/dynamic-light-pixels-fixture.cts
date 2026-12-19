// SPDX-License-Identifier: GPL-3.0-or-later
import type PixiType from '../dist-types/client/libs/PIXI'
import type LightLayerType from '../dist-types/client/LightLayer'
import type ClientObjectLightsType from '../dist-types/client/ClientObjectLights'
import type { createLightProjectionResource as resourceFactory } from '../dist-types/shared/render/LightProjection'

/** Actual production resource/adapter/filter path with independently authored
 * pixels. The CPU direct-point rule supplies expectations. Applying it to each
 * floor pixel is a modern model, not a native buffered40x20/Wine parity claim. */
export async function runDynamicLightPixelFixture(api: {
  PIXI: typeof PixiType
  LightLayer: typeof LightLayerType
  ClientObjectLights: typeof ClientObjectLightsType
  createLightProjectionResource: typeof resourceFactory
}) {
  const { PIXI } = api
  const check = (value: unknown, message: string) => {
    if (!value) throw new Error(message)
  }
  const canvas = document.querySelector('canvas')
  if (!canvas) throw new Error('Owned dynamic-light canvas missing')
  const app = new PIXI.Application()
  await app.init({
    canvas,
    width: 192,
    height: 128,
    autoStart: false,
    backgroundAlpha: 0,
    preference: 'webgl',
    resolution: 1,
    antialias: false,
  })
  app.ticker.stop()
  const renderer = app.renderer as import('pixi.js').WebGLRenderer,
    gl = renderer.gl
  check(gl, 'Owned dynamic lights require WebGL')
  const viewport = new PIXI.Container(),
    floor = new PIXI.Container(),
    objects = new PIXI.Container()
  app.stage.addChild(viewport)
  viewport.addChild(floor, objects)
  const art = document.createElement('canvas')
  art.width = 64
  art.height = 40
  const context = art.getContext('2d')
  if (!context) throw new Error('Owned dynamic lights need canvas pixels')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, 64, 40)
  context.clearRect(12, 8, 1, 1)
  context.clearRect(14, 8, 1, 1)
  context.fillStyle = 'rgba(255,255,255,0.5)'
  context.fillRect(14, 8, 1, 1)
  context.fillStyle = 'rgb(200,120,80)'
  context.fillRect(12, 10, 1, 1)
  const artTexture = PIXI.Texture.from(art),
    artwork = new PIXI.Sprite(artTexture)
  artwork.position.set(8, 8)
  floor.addChild(artwork)
  const sampled = new PIXI.Sprite(PIXI.Texture.WHITE),
    unrelated = new PIXI.AlphaFilter({ alpha: 1 })
  sampled.position.set(80, 8)
  sampled.width = 8
  sampled.height = 8
  sampled.filters = [unrelated]
  objects.addChild(sampled)
  const originalOrder = viewport.children.slice()
  const layer = new api.LightLayer({ renderer, viewport, target: floor, ambient: [100, 100, 100] })
  layer.addSampledTarget(sampled, () => ({ x: 18, y: 18 }))
  const maskCanvas = document.createElement('canvas')
  maskCanvas.width = 24
  maskCanvas.height = 8
  const masks = maskCanvas.getContext('2d')
  if (!masks) throw new Error('Owned dynamic mask canvas unavailable')
  masks.fillStyle = '#ffffff'
  masks.fillRect(0, 0, 8, 8)
  masks.fillStyle = 'rgb(128,128,128)'
  masks.fillRect(0, 0, 1, 1)
  masks.clearRect(1, 1, 1, 1)
  masks.fillStyle = 'rgb(64,64,64)'
  masks.fillRect(8, 0, 8, 8)
  // A Tile0 mask is a colored palette sample, never a scalar red/index ramp.
  masks.fillStyle = 'rgb(85,136,204)'
  masks.fillRect(16, 0, 8, 8)
  masks.clearRect(17, 1, 1, 1)
  const source = new PIXI.CanvasSource({ resource: maskCanvas, scaleMode: 'nearest' })
  const textures = [0, 1, 2].map(
    index =>
      new PIXI.Texture({ source, frame: new PIXI.Rectangle(index * 8, 0, 8, 8), orig: new PIXI.Rectangle(0, 0, 8, 8) }),
  )
  const SOURCE = 'a'.repeat(64),
    META = 'b'.repeat(64),
    STAGE = 'c'.repeat(64),
    ATLAS = 'd'.repeat(64)
  const resources = textures.slice(0, 2).map((_, frame) =>
    api.createLightProjectionResource({
      descriptor: {
        type: 'Light',
        artIdentityVersion: 1,
        rawId: (0x90000000 | (frame << 12)) >>> 0,
        resourcePath: 'Original/owned/dynamic-light-mask',
        stage: 'North',
        frame,
        palette: 0,
      },
      sourceHash: SOURCE,
      metaHash: META,
      stageHash: STAGE,
      atlasHash: ATLAS,
    }),
  )
  const tileZero = api.createLightProjectionResource({
    descriptor: {
      type: 'Tile',
      artIdentityVersion: 1,
      rawId: 0,
      resourcePath: 'Original/tile/ownbse0a',
      stage: 'North',
      frame: 0,
      palette: 0,
    },
    sourceHash: SOURCE,
    metaHash: META,
    stageHash: STAGE,
    atlasHash: ATLAS,
  })
  const resourceTextures = new Map([
    [resources[0]!.key, textures[0]!],
    [resources[1]!.key, textures[1]!],
    [tileZero.key, textures[2]!],
  ])
  const released: string[] = []
  const adapter = new api.ClientObjectLights({
    layer,
    epoch: 1,
    mapId: 'Owned',
    isCurrent: () => !layer.destroyed,
    async loadResource(resource) {
      return {
        texture: resourceTextures.get(resource.key)!,
        hotspot: [0, 0] as const,
        sourceHash: resource.sourceHash,
        atlasHash: resource.atlasHash,
        release() {
          released.push(resource.key)
        },
      }
    },
  })
  const points: Record<string, { actual: readonly number[]; expected: readonly number[]; tolerance: number }> = {}
  const draw = () => {
    layer.update()
    renderer.render({ container: app.stage, clear: true })
    return renderer.extract.pixels({ target: app.stage, frame: new PIXI.Rectangle(0, 0, 192, 128), resolution: 1 })
  }
  const at = (pixels: ReturnType<typeof draw>, x: number, y: number) =>
    Array.from(pixels.pixels.subarray((y * pixels.width + x) * 4, (y * pixels.width + x) * 4 + 4))
  const expect = (
    name: string,
    pixels: ReturnType<typeof draw>,
    x: number,
    y: number,
    expected: readonly number[],
    tolerance = 1,
  ) => {
    const actual = at(pixels, x, y)
    points[name] = { actual, expected, tolerance }
    check(
      actual.length === 4 && actual.every((value, channel) => Math.abs(value - expected[channel]!) <= tolerance),
      `${name}: ${actual} != ${expected}`,
    )
  }
  const emitter = (
    id: string,
    asset = resources[0]!,
    dark = false,
    enabled = true,
    offsetX = -24,
    rgb = [200, 200, 200],
  ) => ({
    id,
    resource: asset.key,
    location: [1, 0] as const,
    offset: [offsetX, -4] as const,
    rgb: rgb as [number, number, number],
    enabled,
    dark,
  })
  const projection = (revision: number, rows: ReturnType<typeof emitter>[], asset = resources[0]!) => ({
    version: 1 as const,
    epoch: 1,
    mapId: 'Owned',
    revision,
    resources: rows.length ? [asset] : [],
    emitters: rows,
  })
  try {
    let pixels = draw()
    expect('ambient', pixels, 18, 18, [100, 100, 100, 255])
    const initialHalfAlpha = at(pixels, 22, 16)[3]!
    check(
      await adapter.apply(
        projection(1, [emitter('bright'), emitter('dark', resources[0], true, true, -24, [150, 150, 150])]),
      ),
      'First projection not accepted',
    )
    const originalNodes = layer.worldLights.children.slice()
    pixels = draw()
    expect('brightThenDark', pixels, 18, 18, [105, 105, 105, 255])
    expect('sampledBrightThenDark', pixels, 81, 9, [105, 105, 105, 255])
    expect('perMaskTruncation', pixels, 16, 16, [125, 125, 125, 255])
    expect('maskTransparentHole', pixels, 17, 17, [100, 100, 100, 255])
    expect('artTransparentHole', pixels, 20, 16, [0, 0, 0, 0], 0)
    expect('coloredArt', pixels, 20, 18, [82, 49, 33, 255])
    check(at(pixels, 22, 16)[3] === initialHalfAlpha, 'Light composition changed artwork alpha')
    check(
      await adapter.apply(
        projection(2, [emitter('dark', resources[0], true, true, -24, [150, 150, 150]), emitter('bright')]),
      ),
      'Reordered projection not accepted',
    )
    pixels = draw()
    expect('darkThenBright', pixels, 18, 18, [200, 200, 200, 255])
    expect('sampledDarkThenBright', pixels, 81, 9, [200, 200, 200, 255])
    check(
      layer.worldLights.children[0] === originalNodes[1] && layer.worldLights.children[1] === originalNodes[0],
      'Owned order did not change with source order',
    )
    check(
      await adapter.apply(
        projection(3, [emitter('bright'), emitter('dark', resources[0], true, false, -24, [150, 150, 150])]),
      ),
      'Off projection not accepted',
    )
    pixels = draw()
    expect('offDark', pixels, 18, 18, [255, 255, 255, 255])
    check(
      await adapter.apply(
        projection(4, [
          emitter('bright', resources[0], false, true, -8),
          emitter('dark', resources[0], true, true, -8, [150, 150, 150]),
        ]),
      ),
      'Moved projection not accepted',
    )
    pixels = draw()
    expect('oldPositionReturnsAmbient', pixels, 18, 18, [100, 100, 100, 255])
    expect('newPositionHasLight', pixels, 34, 18, [105, 105, 105, 255])
    expect('stationaryObjectResampled', pixels, 81, 9, [100, 100, 100, 255])
    check(
      await adapter.apply(
        projection(
          5,
          [
            emitter('bright', resources[1], false, true, -8),
            emitter('dark', resources[1], true, true, -8, [150, 150, 150]),
          ],
          resources[1],
        ),
      ),
      'ART frame projection not accepted',
    )
    pixels = draw()
    expect('authoritativeFrame', pixels, 34, 18, [113, 113, 113, 255])
    check(
      layer.worldLights.children.every(node => originalNodes.includes(node)),
      'Frame/pose changes replaced owned nodes',
    )
    check(released.length === 1 && released[0] === resources[0]!.key, 'Superseded frame lease did not release once')
    check(await adapter.apply(projection(6, [])), 'Removal projection not accepted')
    pixels = draw()
    expect('removedMask', pixels, 34, 18, [100, 100, 100, 255])
    check(
      originalNodes.every(node => node.destroyed) && layer.worldLights.children.length === 0,
      'Removed masks retained nodes',
    )
    const five = ['base', 'overlay0', 'overlay1', 'overlay2', 'overlay3'].map(id =>
      emitter(id, resources[0], false, true, -8, [10, 0, 0]),
    )
    check(await adapter.apply(projection(7, five)), 'Five-slot projection not accepted')
    pixels = draw()
    expect('basePlusFourMasks', pixels, 34, 18, [150, 100, 100, 255])
    check(
      await adapter.apply(
        projection(8, [emitter('literal-zero', tileZero, false, true, -24, [64, 128, 255])], tileZero),
      ),
      'Colored Tile0 projection not accepted',
    )
    pixels = draw()
    // Independently: floor([85,136,204] * [64,128,255] /255)=[21,68,204],
    // followed by ordered per-channel saturation against ambient[100,100,100].
    expect('literalZeroColoredPalette', pixels, 18, 18, [121, 168, 255, 255])
    expect('literalZeroSampledObject', pixels, 81, 9, [121, 168, 255, 255])
    expect('literalZeroTransparentKey', pixels, 17, 17, [100, 100, 100, 255])
    check(await adapter.apply(projection(9, five)), 'Restored five-slot projection not accepted')
    viewport.position.set(4, 6)
    viewport.scale.set(2)
    pixels = draw()
    expect('cameraZoomAndTranslation', pixels, 72, 42, [150, 100, 100, 255])
    check(
      viewport.children.every((child, index) => child === originalOrder[index]),
      'Light work changed floor/object parent order',
    )
    check(
      sampled.filters?.length === 1 && sampled.filters[0] === unrelated,
      'Sampled light replaced unrelated object filter',
    )
    check(
      !textures.some(texture => texture.destroyed) && !source.destroyed,
      'Mask replacement destroyed shared source texture',
    )
    adapter.dispose()
    pixels = draw()
    expect('disposedMasks', pixels, 72, 42, [100, 100, 100, 255])
    check(adapter.snapshot().disposed && layer.worldLights.children.length === 0, 'Adapter disposal leaked GPU nodes')
    check(gl.getError() === gl.NO_ERROR, 'Owned dynamic lights reported a WebGL error')
    const extension = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      gpu: extension ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      stageReadback: true,
      orderedDark: true,
      noncommutativePermutations: true,
      authoritativeFrame: true,
      fiveSlots: true,
      movement: true,
      coloredTileZero: true,
      disabled: true,
      removed: true,
      disposed: true,
      alphaPreserved: true,
      sharedTextureOwnership: true,
      existingFilterAndDepthPreserved: true,
      modernCamera: true,
      model:
        'verified direct-point clamp rule applied to modern full-resolution floor masks; native buffered40x20 combine and Wine pixel parity unclaimed',
      points,
    }
  } finally {
    adapter.dispose()
    layer.destroy()
    unrelated.destroy()
    viewport.destroy({ children: true })
    for (const texture of textures) texture.destroy()
    source.destroy()
    artTexture.destroy(true)
    app.destroy(false)
  }
}
