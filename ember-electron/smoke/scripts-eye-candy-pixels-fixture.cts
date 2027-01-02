// SPDX-License-Identifier: GPL-3.0-or-later
import type PIXIType from '../../@openarcanum/agate/src/client/libs/PIXI'
import type ControllerType from '../../@openarcanum/agate/src/client/ClientScriptEyeCandy'
import type { createScriptEyeCandyResourceLoader as LoaderType } from '../../@openarcanum/agate/src/client/ClientScriptEyeCandyResources'
import type { createScriptEyeCandySpriteGroups as GroupsType } from '../../@openarcanum/agate/src/client/ClientScriptEyeCandySprites'
import type { loadOriginalScriptEyeCandyContent as ContentType } from '../../@openarcanum/agate/src/server/authority/OriginalScriptEyeCandyContent'
import type { ScriptEyeCandyFixtures } from '../../@openarcanum/agate/tests/fixtures/original-script-eye-candy.cts'

/** Genuine independently authored raw ART/MES catalog → server derivation
 * validation → exact-byte client loader → actual controller/Pixi ADD sprites.
 * Pixel constants below come from the raw authored palette/indices, not a
 * production geometry/color helper. Native backend/Wine parity is separate. */
export async function runScriptEyeCandyPixelFixture(api: {
  PIXI: typeof PIXIType
  Controller: typeof ControllerType
  createLoader: typeof LoaderType
  createGroups: typeof GroupsType
  loadContent: typeof ContentType
  createFixture: ScriptEyeCandyFixtures['createScriptEyeCandyFixture']
}) {
  const { PIXI } = api,
    check = (value: unknown, detail: string) => {
      if (!value) throw new Error(detail)
    }
  const canvas = document.querySelector('canvas')
  if (!canvas) throw new Error('Owned EyeCandy canvas missing')
  const app = new PIXI.Application()
  await app.init({
    canvas,
    width: 128,
    height: 96,
    autoStart: false,
    backgroundAlpha: 0,
    preference: 'webgl',
    resolution: 1,
    antialias: false,
  })
  app.ticker.stop()
  const renderer = app.renderer as import('pixi.js').WebGLRenderer,
    gl = renderer.gl
  check(gl, 'Owned EyeCandy requires WebGL')
  app.stage.eventMode = 'static'
  const root = new PIXI.Container()
  root.eventMode = 'passive'
  root.sortableChildren = true
  app.stage.addChild(root)
  const background = new PIXI.Sprite(PIXI.Texture.WHITE)
  background.tint = 0x0a0a0a
  background.width = 128
  background.height = 96
  background.eventMode = 'none'
  root.addChild(background)
  const hitTarget = new PIXI.Container()
  hitTarget.eventMode = 'static'
  hitTarget.hitArea = new PIXI.Rectangle(0, 0, 128, 96)
  root.addChild(hitTarget)
  const bodyGroup = new PIXI.Container()
  bodyGroup.tint = 0
  bodyGroup.alpha = 0.1
  const body = new PIXI.Sprite(PIXI.Texture.WHITE)
  body.width = 2
  body.height = 2
  body.position.set(24, 24)
  bodyGroup.addChild(body)
  root.addChild(bodyGroup)
  body.eventMode = 'none'
  const groups = api.createGroups(root),
    source = api.createFixture({ palette1: true }),
    content = await api.loadContent(source.document, source.reader)
  const catalog = content.projection(),
    state = (animationMs: number) => ({
      version: 1,
      catalog,
      animationMs,
      actors: [{ id: 'actor', incarnation: 'allocation-1' }],
    })
  let current = true,
    now = 0,
    sequence = 0,
    releases = 0,
    loaded = 0
  let pose = { x: 24, y: 24, depth: 24, scale: 8, visible: true }
  const errors: string[] = [],
    ownedTextures: import('pixi.js').Texture[] = [],
    ownedSources: import('pixi.js').TextureSource[] = [],
    allocation = {},
    loader = api.createLoader({
      async loadFile(path) {
        return source.files.get(path) ?? null
      },
    })
  const controller = new api.Controller({
    epoch: 1,
    mapId: 'Owned',
    mapEpoch: 1,
    isCurrent: () => current,
    actor: () => ({ allocation, isCurrent: () => current, pose: () => pose }),
    async load(definition, layer, rotation, signal) {
      const lease = await loader(definition, layer, rotation, signal)
      loaded++
      ownedTextures.push(...lease.frames.map(frame => frame.texture))
      ownedSources.push(...lease.frames.map(frame => frame.texture.source))
      return {
        ...lease,
        release() {
          releases++
          lease.release()
        },
      }
    },
    create: (kind, slot) => groups.create(kind, slot),
    fault: error => errors.push(error instanceof Error ? error.message : 'unknown error'),
  })
  controller.synchronize(state(0), 1)
  const play = async (definitionId: number) => {
    controller.accept({
      version: 1,
      epoch: 1,
      mapId: 'Owned',
      mapEpoch: 1,
      sequence: ++sequence,
      revision: 1,
      effectId: `owned-effect-${sequence}`,
      definitionId,
      catalogIdentity: catalog.identity,
      actorId: 'actor',
      actorIncarnation: 'allocation-1',
      rotation: 0,
      beginAnimationMs: now,
    })
    await controller.settled()
    check(!errors.length, errors.join('; '))
  }
  const advance = (animationMs: number) => {
    now = animationMs
    controller.advance(now)
  }
  const draw = () => {
    renderer.render({ container: app.stage, clear: true })
    return renderer.extract.pixels({ target: app.stage, frame: new PIXI.Rectangle(0, 0, 128, 96), resolution: 1 })
  }
  const points: Record<string, { actual: number[]; expected: readonly number[]; tolerance: number }> = {}
  const expect = (
    name: string,
    pixels: ReturnType<typeof draw>,
    x: number,
    y: number,
    expected: readonly number[],
    tolerance = 1,
  ) => {
    const actual = Array.from(pixels.pixels.subarray((y * pixels.width + x) * 4, (y * pixels.width + x) * 4 + 4))
    points[name] = { actual, expected, tolerance }
    check(
      actual.length === 4 && actual.every((value, channel) => Math.abs(value - expected[channel]!) <= tolerance),
      `${name}: ${actual} != ${expected}`,
    )
  }
  try {
    await play(35)
    let pixels = draw()
    // Raw palette1 index1=0x7799bb. Frame0 is2x1, hotspot[-2,1],
    // indices[1,0]. Actor800% gives dest[40,16,16,8].
    expect('sourcePaletteAndFixedScale', pixels, 41, 17, [129, 163, 197, 255])
    expect('transparentColorKey', pixels, 49, 17, [10, 10, 10, 255])
    // EventSystem sets this exact root on real pointer delivery; exercise its
    // actual boundary query over the rendered graph without fabricating a hit.
    renderer.events.rootBoundary.rootTarget = app.stage
    check(renderer.events.rootBoundary.hitTest(41, 17) === hitTarget, 'Effect intercepted a real Pixi hit test')
    check(
      groups.fore.children.every(sprite => sprite.eventMode === 'none' && sprite.blendMode === 'add'),
      'Effects are not noninteractive ADD sprites',
    )
    advance(65)
    pixels = draw()
    expect('frameZeroFullInterval', pixels, 41, 17, [129, 163, 197, 255])
    advance(66)
    pixels = draw()
    // Frame1 is1x3, hotspot[0,0], indices[2,1,2]; palette index2=445566.
    expect('frameOneTop', pixels, 25, 25, [78, 95, 112, 255])
    expect('frameOneCenter', pixels, 25, 33, [129, 163, 197, 255])
    expect('oldFrameRectangleCleared', pixels, 41, 17, [10, 10, 10, 255])
    advance(131)
    pixels = draw()
    expect('lastFrameFullInterval', pixels, 25, 33, [129, 163, 197, 255])
    advance(132)
    pixels = draw()
    expect('sourceDurationExpiry', pixels, 25, 33, [10, 10, 10, 255])
    check(
      controller.snapshot().effects.length === 0 && releases === 1,
      'First source goal did not expire/release exactly once',
    )
    await play(37)
    pixels = draw()
    expect('foreAndBackAddWithoutAmbientOrBodyAlpha', pixels, 41, 17, [248, 255, 255, 255])
    check(groups.back.zIndex === 600000000 && groups.fore.zIndex === 700000000, 'Source global layer groups changed')
    pose = { ...pose, x: 48, y: 40 }
    body.position.set(48, 40)
    controller.advance(now)
    pixels = draw()
    expect('currentActorPoseFollow', pixels, 65, 33, [248, 255, 255, 255])
    expect('oldActorPoseCleared', pixels, 41, 17, [10, 10, 10, 255])
    check(pose.x === 48 && pose.y === 40, 'ART motion mutated actor pose')
    advance(264)
    check(
      controller.snapshot().effects.length === 0 &&
        groups.fore.children.length === 0 &&
        groups.back.children.length === 0 &&
        releases === 3,
      'Paired foreground/background source goal did not expire and release together',
    )
    await play(38)
    pixels = draw()
    // Source50% × actor800% gives400%; hotspot[-2,1]→[-8,4].
    expect('sourceHalfScale', pixels, 57, 37, [248, 255, 255, 255])
    expect('halfScaleTransparentKey', pixels, 61, 37, [10, 10, 10, 255])
    const before = loaded
    for (let i = 0; i < 7; i++) await play(35)
    check(
      controller.snapshot().effects.length === 7 && loaded === before + 6,
      'Seven-slot limit evicted or allocated an eighth goal',
    )
    check(
      controller
        .snapshot()
        .effects.map(effect => effect.slots[0]!.index)
        .join(',') === '0,1,2,3,4,5,6',
      'First-free foreground slots changed',
    )
    controller.dispose()
    groups.dispose()
    pixels = draw()
    expect('disposeRemovesEveryEffect', pixels, 57, 37, [10, 10, 10, 255])
    check(
      ownedTextures.length > 0 &&
        ownedTextures.every(texture => texture.destroyed) &&
        ownedSources.every(source => source.destroyed),
      'Private animation frames/atlases leaked',
    )
    check(
      !PIXI.Texture.WHITE.destroyed && !body.destroyed && body.parent === bodyGroup,
      'Effect cleanup destroyed shared/body artwork',
    )
    check(errors.length === 0 && gl.getError() === gl.NO_ERROR, 'EyeCandy had an application/WebGL fault')
    const extension = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      gpu: extension ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      stageReadback: true,
      sourceCatalog: true,
      sourcePaletteFallback: false,
      sourcePalette1: true,
      frameZero: true,
      lastFrameFullInterval: true,
      pairedExpiry: true,
      sourceSlotCapacity: true,
      actorFollow: true,
      noArtMotion: true,
      independentAmbientAndAlpha: true,
      fixedHalfScale: true,
      noninteractiveHitTest: true,
      ownedAtlasDisposal: true,
      noSharedTextureDestruction: true,
      loaded,
      releases,
      points,
      model:
        'source-selected goal cadence/slots and F32 geometry with explicit nearest-even modern controlword policy; native driver/Wine raster parity unclaimed',
    }
  } finally {
    current = false
    controller.dispose()
    groups.dispose()
    root.destroy({ children: true })
    app.destroy(false)
  }
}
