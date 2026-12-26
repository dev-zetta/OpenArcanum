// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, after, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')

let api: any
let restoreAdapter: (() => void) | undefined

before(async () => {
  const root = path.resolve(__dirname, '../../..')
  const { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export { default as LightLayer } from './client/LightLayer'",
        "export { default as ClientViewportCulling } from './client/ClientViewportCulling'",
        "export { default as Sprite, canCullSceneSprite } from './client/Sprite'",
        "export { default as Spritesheet } from './client/isometric/Spritesheet'",
        "export { default as Isometric } from './client/isometric/Isometric'",
        "export { default as RenderSystem } from './shared/entity/systems/Render'",
        "export { default as PIXI } from './client/libs/PIXI'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'p3-p4-lighting-culling-and-render-gating-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(`${__filename}.bundle.cjs`, module)
  compiled.filename = `${__filename}.bundle.cjs`
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
  const adapter = api.PIXI.DOMAdapter.get()
  api.PIXI.DOMAdapter.set({
    ...adapter,
    createCanvas: () => ({
      width: 0,
      height: 0,
      getContext: () => ({
        drawImage() {},
        getImageData: (_x: number, _y: number, w: number, h: number) => ({
          data: new Uint8ClampedArray(Math.max(1, w * h * 4)).fill(200),
        }),
      }),
    }),
  })
  restoreAdapter = () => api.PIXI.DOMAdapter.set(adapter)
})

after(() => restoreAdapter?.())

test('P3: LightLayer.update() skips redundant RenderTexture passes on stationary frames while updating moving sampled targets', () => {
  const previousDoc = Object.getOwnPropertyDescriptor(globalThis, 'document')
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      createElement() {
        let img: any
        return {
          width: 0,
          height: 0,
          getContext() {
            return {
              drawImage(v: any) {
                img = v
              },
              getImageData() {
                return { data: img.pixels.slice() }
              },
            }
          },
        }
      },
    },
  })

  let rttRenderCalls = 0
  const screen = { x: 0, y: 0, width: 800, height: 600 }
  const matrix = new api.PIXI.Matrix(1, 0, 0, 1, 0, 0)
  const fakeRenderer = {
    type: api.PIXI.RendererType.WEBGPU,
    screen,
    render() {
      rttRenderCalls++
    },
  }
  const fakeViewport = {
    getGlobalTransform: () => matrix,
  }

  const pixels = new Uint8ClampedArray(4 * 4 * 4).fill(255)
  const maskSource = new api.PIXI.TextureSource({ resource: { width: 4, height: 4, pixels }, width: 4, height: 4 })
  const maskTex = new api.PIXI.Texture({ source: maskSource })
  const layer = new api.LightLayer({
    renderer: fakeRenderer,
    viewport: fakeViewport,
    ambient: [40, 50, 60],
    indoorAmbient: [15, 20, 25],
  })

  try {
    const lightHandle = layer.createLight(
      { location: [0, 0], offset: [0, 0], rgb: [120, 100, 80], enabled: true, dark: false },
      maskTex,
      [2, 2],
    )
    let samplePos = { x: 0, y: 0 }
    const movingActor = new api.PIXI.Sprite(maskTex)
    movingActor.tint = 0xffffff
    layer.addSampledTarget(movingActor, () => samplePos, 'outdoor')

    // 1. Initial update rasterizes dual-ambient base (2) + 1 mask (1) + 2 compositions (2) + 2 copy-backs (2) = 7 RTT passes
    layer.update()
    const firstPassCount = rttRenderCalls
    assert.ok(firstPassCount >= 5, `Expected initial RTT passes, got ${firstPassCount}`)
    assert.equal(layer.diagnostics.rttRendered, 1)
    assert.equal(layer.diagnostics.rttSkipped, 0)
    const litTintAtOrigin = movingActor.tint

    // 2. Stationary camera & unchanged lights: 0 RTT passes, but moving sampled actor still updates its tint!
    samplePos = { x: 500, y: 500 }
    layer.update()
    assert.equal(rttRenderCalls, firstPassCount, 'Stationary camera/lights must execute 0 offscreen RTT passes')
    assert.equal(layer.diagnostics.rttRendered, 1)
    assert.equal(layer.diagnostics.rttSkipped, 1)
    assert.notEqual(
      movingActor.tint,
      litTintAtOrigin,
      'Moving sampled target must still refresh tint on skipped RTT frame',
    )

    // 3. Camera pan invalidates RTT cache
    matrix.tx = -64
    layer.update()
    const afterPanCalls = rttRenderCalls
    assert.ok(afterPanCalls > firstPassCount, 'Camera pan must re-rasterize screen-space lightmap RTTs')
    assert.equal(layer.diagnostics.rttRendered, 2)

    // 4. Light color update invalidates RTT cache via revision++
    lightHandle.update({ location: [0, 0], offset: [0, 0], rgb: [200, 180, 160], enabled: true, dark: false })
    layer.update()
    const afterHandleUpdateCalls = rttRenderCalls
    assert.ok(afterHandleUpdateCalls > afterPanCalls, 'Light mutation must re-rasterize lightmap RTTs')
    assert.equal(layer.diagnostics.rttRendered, 3)

    // 5. Direct PixiSprite mutation on addLight() return value also invalidates RTT cache
    const legacySprite = layer.addLight({ location: [1, 1], offset: [0, 0], rgb: [90, 90, 90] }, maskTex, [2, 2])
    assert.ok(legacySprite, 'Expected addLight() to return owned PixiSprite')
    layer.update()
    const afterAddLightCalls = rttRenderCalls
    assert.equal(layer.diagnostics.rttRendered, 4)

    layer.update()
    assert.equal(rttRenderCalls, afterAddLightCalls, 'Unchanged legacy light sprite must skip RTT passes')
    assert.equal(layer.diagnostics.rttSkipped, 2)

    legacySprite.position.x += 24
    layer.update()
    const afterDirectMoveCalls = rttRenderCalls
    assert.ok(afterDirectMoveCalls > afterAddLightCalls, 'Direct sprite.position mutation must re-rasterize RTTs')
    assert.equal(layer.diagnostics.rttRendered, 5)

    legacySprite.visible = false
    layer.update()
    assert.ok(rttRenderCalls > afterDirectMoveCalls, 'Direct sprite.visible mutation must re-rasterize RTTs')
    assert.equal(layer.diagnostics.rttRendered, 6)

    movingActor.destroy()
  } finally {
    layer.destroy()
    maskTex.destroy(true)
    if (previousDoc) Object.defineProperty(globalThis, 'document', previousDoc)
    else Reflect.deleteProperty(globalThis, 'document')
  }
})

test('P4a+P4b: static object/wall/roof Sprites omit idle onRender hooks and frustum-cull cleanly until occlusion or wading activates', async () => {
  const previousAGate = (globalThis as any).AGate
  ;(globalThis as any).AGate = { getDataPath: (v: string) => v }

  const source = new api.PIXI.TextureSource({ width: 64, height: 64 })
  const sheet = new api.Spritesheet(source, {
    frames: {
      'Original/wall/TestCullWall/0/North/0': {
        frame: { x: 0, y: 0, w: 32, h: 48 },
        center: { x: 16, y: 40 },
        trimmed: false,
      },
    },
  })
  const fakeScene: any = {
    isometric: new api.Isometric({ camera: { width: 800, height: 600 } }),
    assetLoader: {
      getCachedAsset: (k: string) => (k === 'Original/wall/TestCullWall/0/North' ? { spritesheet: sheet } : undefined),
      async loadJsonFile() {
        return {
          frameRate: 8,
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

  const rootGroup = new api.PIXI.Container()
  const objectGroup = new api.PIXI.Container()
  rootGroup.addChild(objectGroup)
  const culling = new api.ClientViewportCulling()
  const screen = { x: 0, y: 0, width: 200, height: 200 }

  const onScreenWall = new api.Sprite(fakeScene)
  const offScreenWall = new api.Sprite(fakeScene)
  const critterSprite = new api.Sprite(fakeScene)

  const visual = {
    type: 'Wall',
    artIdentityVersion: 1,
    resourcePath: 'Original/wall/TestCullWall',
    rawId: 0x10000000,
    stage: 'North',
    frame: 0,
    palette: 0,
  }

  try {
    await onScreenWall.load(visual)
    await offScreenWall.load(visual)
    await critterSprite.load(visual)

    const wallEntityA = { base: { type: 'Wall', flags: { has: () => false } } }
    const wallEntityB = { base: { type: 'Wall', flags: { has: () => false } } }
    const npcEntity = { terrainWading: false, base: { type: 'Npc', flags: { has: () => false } } }

    onScreenWall.setData(wallEntityA)
    offScreenWall.setData(wallEntityB)
    critterSprite.setData(npcEntity)

    assert.equal(onScreenWall.iso.onRender, null, 'Static Wall must not register an idle per-frame onRender callback')
    assert.equal(
      offScreenWall.iso.onRender,
      null,
      'Off-screen Wall must not register an idle per-frame onRender callback',
    )
    assert.notEqual(critterSprite.iso.onRender, null, 'Critter Npc/Pc must retain onRender for paused wading updates')

    objectGroup.addChild(onScreenWall.iso, offScreenWall.iso, critterSprite.iso)
    onScreenWall.iso.position.set(80, 100)
    offScreenWall.iso.position.set(900, 900)
    critterSprite.iso.position.set(900, 900)

    culling.frame(rootGroup, screen)
    assert.equal(onScreenWall.iso.cullable, true)
    assert.equal(onScreenWall.iso.culled, false, 'On-screen static Wall stays unculled')
    assert.equal(offScreenWall.iso.cullable, true)
    assert.equal(offScreenWall.iso.culled, true, 'Off-screen static Wall is frustum-culled from Pixi batch submission')
    assert.equal(critterSprite.iso.culled, false, 'Critter with active onRender hook stays conservatively unculled')

    // Activating wall occlusion attaches onRender and immediately retires culling flags
    offScreenWall.setWallOcclusion(2)
    assert.notEqual(offScreenWall.iso.onRender, null)
    culling.frame(rootGroup, screen)
    assert.equal(offScreenWall.iso.cullable, false)
    assert.equal(offScreenWall.iso.culled, false)

    // Clearing wall occlusion detaches onRender and resumes frustum culling
    offScreenWall.setWallOcclusion(null)
    assert.equal(offScreenWall.iso.onRender, null)
    culling.frame(rootGroup, screen)
    assert.equal(offScreenWall.iso.cullable, true)
    assert.equal(offScreenWall.iso.culled, true)

    // Activating and clearing roof occlusion also attaches/detaches onRender cleanly
    offScreenWall.setRoofOcclusion({
      aid: 0xa0001000,
      corners: [255, 64, 64, 255],
    })
    assert.notEqual(offScreenWall.iso.onRender, null)
    culling.frame(rootGroup, screen)
    assert.equal(offScreenWall.iso.cullable, false)
    assert.equal(offScreenWall.iso.culled, false)

    offScreenWall.setRoofOcclusion(null)
    assert.equal(offScreenWall.iso.onRender, null)
    culling.frame(rootGroup, screen)
    assert.equal(offScreenWall.iso.cullable, true)
    assert.equal(offScreenWall.iso.culled, true)
  } finally {
    culling.clear()
    onScreenWall.iso.destroy()
    offScreenWall.iso.destroy()
    critterSprite.iso.destroy()
    rootGroup.destroy({ children: true })
    for (const [k, tex] of Object.entries(sheet.textures) as [string, any][]) {
      api.PIXI.Cache.remove(k)
      tex.destroy()
    }
    source.destroy()
    if (previousAGate === undefined) delete (globalThis as any).AGate
    else (globalThis as any).AGate = previousAGate
  }
})

test('P4c: Render ECS system ticks 1-frame static Scenery props with zero Component Proxy traps after initial advance while animating multi-frame Scenery', async () => {
  const previousAGate = (globalThis as any).AGate
  ;(globalThis as any).AGate = { getDataPath: (v: string) => v }

  const source = new api.PIXI.TextureSource({ width: 96, height: 32 })
  const staticSheet = new api.Spritesheet(source, {
    frames: {
      'Original/scenery/StaticLamp/0/North/0': {
        frame: { x: 0, y: 0, w: 32, h: 32 },
        center: { x: 16, y: 16 },
        trimmed: false,
      },
    },
  })
  const animSheet = new api.Spritesheet(source, {
    frames: {
      'Original/scenery/TorchFlame/0/North/0': {
        frame: { x: 0, y: 0, w: 32, h: 32 },
        center: { x: 16, y: 16 },
        trimmed: false,
      },
      'Original/scenery/TorchFlame/0/North/1': {
        frame: { x: 32, y: 0, w: 32, h: 32 },
        center: { x: 16, y: 16 },
        trimmed: false,
      },
      'Original/scenery/TorchFlame/0/North/2': {
        frame: { x: 64, y: 0, w: 32, h: 32 },
        center: { x: 16, y: 16 },
        trimmed: false,
      },
    },
  })

  const fakeScene: any = {
    isometric: new api.Isometric({ camera: { width: 800, height: 600 } }),
    assetLoader: {
      getCachedAsset: (k: string) => {
        if (k === 'Original/scenery/StaticLamp/0/North') return { spritesheet: staticSheet }
        if (k === 'Original/scenery/TorchFlame/0/North') return { spritesheet: animSheet }
        return undefined
      },
      async loadJsonFile() {
        return {
          frameRate: 10,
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

  const staticSprite = new api.Sprite(fakeScene)
  const animSprite = new api.Sprite(fakeScene)

  try {
    await staticSprite.load({
      type: 'Scenery',
      artIdentityVersion: 1,
      resourcePath: 'Original/scenery/StaticLamp',
      stage: 'North',
      frame: 0,
      palette: 0,
    })
    await animSprite.load({
      type: 'Scenery',
      artIdentityVersion: 1,
      resourcePath: 'Original/scenery/TorchFlame',
      stage: 'North',
      frame: 0,
      palette: 0,
    })

    let componentProxyReads = 0
    const activeFlags = new Set<string>()
    const rawFlags = {
      has(flag: string) {
        return activeFlags.has(flag)
      },
    }
    const baseComponentProxy = new Proxy(
      { type: 'Scenery', flags: rawFlags },
      {
        get(target, prop, receiver) {
          componentProxyReads++
          return Reflect.get(target, prop, receiver)
        },
      },
    )
    const visualComponentProxy = new Proxy(
      { classes: { current: { sprite: staticSprite } } },
      {
        get(target, prop, receiver) {
          componentProxyReads++
          return Reflect.get(target, prop, receiver)
        },
      },
    )
    const staticEntity: any = {
      id: 'lamp-1',
      base: baseComponentProxy,
      visual: visualComponentProxy,
    }
    const animEntity: any = {
      id: 'torch-1',
      base: { type: 'Scenery', flags: { has: () => false } },
      visual: { classes: { current: { sprite: animSprite } } },
    }

    const renderSys = new api.RenderSystem({ gameEngine: {} })
    renderSys.entities.set(staticEntity.id, staticEntity)
    renderSys.entities.set(animEntity.id, animEntity)

    // Frame 1 populates cache and clears firstAnimationAdvance
    renderSys.updateAll(100)
    const readsAfterFrame1 = componentProxyReads
    assert.ok(readsAfterFrame1 > 0)

    // Frames 2..20 (19 more steps -> 20 total steps of 100ms @ 10 fps -> frame 20 % 3 === 2)
    for (let i = 0; i < 19; i++) {
      renderSys.updateAll(100)
    }
    assert.equal(
      componentProxyReads,
      readsAfterFrame1,
      'Subsequent frames must execute 0 Component Proxy getter traps on 1-frame static props',
    )
    assert.equal(staticSprite.totalElapsed, 2000)
    assert.equal(animSprite.frame, 2, 'Multi-frame Scenery must continue looping automatically')

    // Toggling scriptOff or Off/Destroyed flags after caching must stop advancing totalElapsed
    staticEntity.scriptOff = true
    renderSys.updateAll(100)
    assert.equal(staticSprite.totalElapsed, 2000, 'scriptOff must stop static prop tick even when cached')
    staticEntity.scriptOff = undefined

    activeFlags.add('Off')
    renderSys.updateAll(100)
    assert.equal(staticSprite.totalElapsed, 2000, 'base.flags Off must stop static prop tick even when cached')
    activeFlags.clear()

    activeFlags.add('Destroyed')
    renderSys.updateAll(100)
    assert.equal(staticSprite.totalElapsed, 2000, 'base.flags Destroyed must stop static prop tick even when cached')
    activeFlags.clear()

    renderSys.updateAll(100)
    assert.equal(staticSprite.totalElapsed, 2100, 'Clearing Off/Destroyed resumes static prop tick')
  } finally {
    staticSprite.iso.destroy()
    animSprite.iso.destroy()
    for (const sheet of [staticSheet, animSheet]) {
      for (const [k, tex] of Object.entries(sheet.textures) as [string, any][]) {
        api.PIXI.Cache.remove(k)
        tex.destroy()
      }
    }
    source.destroy()
    if (previousAGate === undefined) delete (globalThis as any).AGate
    else (globalThis as any).AGate = previousAGate
  }
})
