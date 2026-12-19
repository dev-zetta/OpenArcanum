// SPDX-License-Identifier: GPL-3.0-or-later
import type SpriteType from '../dist-types/client/Sprite'
import type SceneType from '../dist-types/client/Scene'
import type ProjectorType from '../dist-types/client/isometric/Projector'
import type SpritesheetType from '../dist-types/client/isometric/Spritesheet'
import type PixiType from '../dist-types/client/libs/PIXI'
import type * as WadingType from '../dist-types/client/render/NativeWading'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, after, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api: {
  Sprite: typeof SpriteType
  Projector: typeof ProjectorType
  Spritesheet: typeof SpritesheetType
  PIXI: typeof PixiType
} & typeof WadingType
let restoreAdapter: () => void
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: [
        "export {default as Sprite} from './client/Sprite'",
        "export {default as Projector} from './client/isometric/Projector'",
        "export {default as Spritesheet} from './client/isometric/Spritesheet'",
        "export {default as PIXI} from './client/libs/PIXI'",
        "export * from './client/render/NativeWading'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-sprite-wading.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
  const adapter = api.PIXI.DOMAdapter.get()
  // These tests inspect real Pixi transforms/filter ownership without a GPU.
  // Only shader-precision discovery is absent; actual pixels use the separate
  // owned Sprite Wading browser fixture and a real WebGL stage readback.
  api.PIXI.DOMAdapter.set({
    ...adapter,
    createCanvas: (() => ({ getContext: () => null })) as unknown as typeof adapter.createCanvas,
  })
  restoreAdapter = () => api.PIXI.DOMAdapter.set(adapter)
})
after(() => restoreAdapter?.())

function fixture() {
  const source = new api.PIXI.TextureSource({ width: 32, height: 60 }),
    prefix = 'Original/owned/wading/0/North'
  const sheet = new api.Spritesheet(source, {
    frames: {
      [`${prefix}/0`]: { frame: { x: 0, y: 0, w: 16, h: 40 }, center: { x: 5, y: 36 }, trimmed: false },
      [`${prefix}/1`]: { frame: { x: 16, y: 0, w: 16, h: 60 }, center: { x: 7, y: 52 }, trimmed: false },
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
          frameRate: 6,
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
    group = new api.PIXI.Container(),
    flags = new Set<string>()
  const entity = { terrainWading: false, base: { type: 'Npc', flags: { has: (flag: string) => flags.has(flag) } } }
  const visual = {
    type: 'Critter',
    artIdentityVersion: 1,
    resourcePath: 'Original/owned/wading',
    stage: 'North',
    frame: 0,
    palette: 0,
  }
  const previous = globalThis.AGate
  globalThis.AGate = { getDataPath: (value: string) => value } as NonNullable<typeof globalThis.AGate>
  sprite.setData(entity)
  const frame = () => sprite.refreshTerrainPresentation()
  return {
    source,
    sheet,
    sprite,
    group,
    flags,
    entity,
    visual,
    frame,
    dispose() {
      sprite.iso.destroy()
      group.destroy()
      for (const [key, texture] of Object.entries(sheet.textures)) {
        api.PIXI.Cache.remove(key)
        texture.destroy()
      }
      source.destroy()
      if (previous === undefined) Reflect.deleteProperty(globalThis, 'AGate')
      else globalThis.AGate = previous
    },
  }
}

test('verified ordinary Wading has fixed destination depth independent of ART scale and WaterWalking bypasses it', () => {
  const plan = (artScaleY: number, waterWalking = false) =>
    api.nativeWadingGeometry({ height: 60, artScaleY, wading: true, waterWalking })
  assert.deepEqual([plan(1).offsetY, plan(1).waterline, plan(1).alpha], [15, 0.75, 92 / 255])
  assert.deepEqual([plan(2).offsetY, plan(2).waterline], [15, 0.875])
  assert.deepEqual([plan(0.5).offsetY, plan(0.5).waterline], [15, 0.5])
  assert.deepEqual([plan(1, true).offsetY, plan(1, true).waterline, plan(1, true).alpha], [0, 1, 1])
  assert.equal(Object.isFrozen(plan(1)), true)
})

test('unsupported native passes retain a bounded baseline plan rather than approximate or throw per render', () => {
  for (const [extra, reason] of [
    [{ flat: true }, 'flat'],
    [{ blendMode: 'add' }, 'blend-mode'],
    [{ alpha: 0.5 }, 'constant-alpha'],
    [{ height: 14 }, 'short-frame'],
    [{ artScaleY: -1 }, 'vertical-scale'],
  ] as const) {
    const value = api.nativeWadingGeometry({ height: 40, artScaleY: 1, wading: true, waterWalking: false, ...extra })
    assert.deepEqual(
      [value.supported, value.reason, value.offsetY, value.waterline, value.alpha],
      [false, reason, 0, 1, 1],
    )
  }
  assert.throws(
    () => api.nativeWadingGeometry({ height: NaN, artScaleY: 1, wading: true, waterWalking: false }),
    /Invalid Wading/,
  )
})

test('real Sprite wet/dry updates preserve logical pose, source offset, depth, texture and hotspot', async () => {
  const f = fixture()
  try {
    await f.sprite.load(f.visual)
    f.sprite.addToScene(f.group, 40, 80, 0, { x: 3, y: -4 })
    const iso = f.sprite.iso,
      texture = iso.texture,
      offset = iso.offset,
      anchor = [iso.anchor.x, iso.anchor.y],
      depth = iso.zIndex,
      dry = [iso.x, iso.y]
    f.entity.terrainWading = true
    f.frame()
    assert.deepEqual([iso.x, iso.y], [dry[0], dry[1] + 15])
    assert.deepEqual([iso.isoX, iso.isoY], [40, 80])
    assert.equal(iso.offset === offset, true)
    assert.deepEqual([offset.x, offset.y], [3, -4])
    assert.equal(iso.zIndex, depth)
    assert.equal(iso.texture === texture, true)
    assert.deepEqual([iso.anchor.x, iso.anchor.y], anchor)
    assert.equal(f.sprite.terrainPresentation?.supported, true)
    assert.equal(iso.filters?.length, 1)
    f.sprite.setPosition(80, 120)
    assert.deepEqual([iso.isoX, iso.isoY], [80, 120])
    assert.equal(iso.presentationOffsetY, 15)
    f.entity.terrainWading = false
    f.frame()
    assert.equal(iso.presentationOffsetY, 0)
    assert.equal(iso.filters?.length, 0)
    f.sprite.setPosition(40, 80)
    assert.deepEqual([iso.x, iso.y], dry)
  } finally {
    f.dispose()
  }
})

test('real render callback sees same-pose Wading, WaterWalking and source fallback without animation advance', async () => {
  const f = fixture()
  try {
    await f.sprite.load(f.visual)
    f.sprite.addToScene(f.group, 0, 0)
    const onRender = f.sprite.iso.onRender!
    const renderer = {} as Parameters<NonNullable<typeof onRender>>[0]
    f.entity.terrainWading = true
    onRender(renderer)
    assert.equal(f.sprite.iso.presentationOffsetY, 15)
    f.flags.add('WaterWalking')
    onRender(renderer)
    assert.equal(f.sprite.iso.presentationOffsetY, 0)
    f.flags.delete('WaterWalking')
    f.flags.add('Wading')
    Reflect.deleteProperty(f.entity, 'terrainWading')
    onRender(renderer)
    assert.equal(f.sprite.iso.presentationOffsetY, 15)
    assert.equal(f.flags.has('Wading'), true)
    f.entity.terrainWading = false
    onRender(renderer)
    assert.equal(f.sprite.iso.presentationOffsetY, 0)
    assert.equal(f.flags.has('Wading'), true)
  } finally {
    f.dispose()
  }
})

test('frame changes refresh cutoff while flip, camera zoom and ART scale retain independent geometry', async () => {
  const f = fixture()
  try {
    await f.sprite.load(f.visual)
    f.sprite.addToScene(f.group, 40, 80)
    f.entity.terrainWading = true
    f.frame()
    assert.equal(f.sprite.terrainPresentation?.waterline, 1 - 15 / 40)
    f.sprite.setFrame(1)
    assert.equal(f.sprite.terrainPresentation?.waterline, 0.75)
    assert.equal(f.sprite.iso.texture === f.sheet.getTextureByIndex(1), true)
    f.sprite.iso.scale.set(-2, 2)
    f.frame()
    assert.equal(f.sprite.terrainPresentation?.waterline, 0.875)
    assert.equal(f.sprite.iso.presentationOffsetY, 15)
    assert.equal(f.sprite.iso.scale.x, -2)
    f.group.scale.set(2)
    f.frame()
    assert.equal(f.sprite.terrainPresentation?.waterline, 0.875)
    assert.equal(f.sprite.iso.presentationOffsetY, 15)
    assert.equal(f.sprite.iso.getGlobalPosition().y, f.sprite.iso.y * 2)
  } finally {
    f.dispose()
  }
})

test('Wading composes and removes only its owned filter and destruction keeps shared source resources alive', async () => {
  const f = fixture()
  try {
    await f.sprite.load(f.visual)
    f.sprite.addToScene(f.group, 0, 0)
    const other = new api.PIXI.AlphaFilter({ alpha: 1 })
    f.sprite.setFilter(other)
    f.entity.terrainWading = true
    f.frame()
    const owned = f.sprite.iso.filters![0]
    assert.equal(f.sprite.iso.filters![1] === other, true)
    f.sprite.setFilter(other)
    assert.equal(f.sprite.iso.filters![0] === owned, true)
    assert.equal(f.sprite.iso.filters!.length, 2)
    f.entity.terrainWading = false
    f.frame()
    assert.equal(f.sprite.iso.filters![0] === other, true)
    assert.equal(f.sprite.iso.filters!.length, 1)
    f.entity.terrainWading = true
    f.frame()
    assert.equal(f.sprite.iso.filters![0] === owned, true)
    f.sprite.iso.destroy()
    assert.equal(owned.glProgram, null)
    assert.equal(other.glProgram !== null, true)
    assert.equal(f.source.destroyed, false)
    assert.equal(f.sheet.getTextureByIndex(0)!.destroyed, false)
    other.destroy()
  } finally {
    f.dispose()
  }
})

test('wet unsupported flags restore dry geometry and original filters without losing the source state', async () => {
  const f = fixture()
  try {
    await f.sprite.load(f.visual)
    f.sprite.addToScene(f.group, 0, 0)
    const dryY = f.sprite.iso.y
    f.entity.terrainWading = true
    f.frame()
    assert.equal(f.sprite.iso.y, dryY + 15)
    f.flags.add('Flat')
    f.frame()
    assert.deepEqual(
      [f.sprite.iso.y, f.sprite.terrainPresentation?.supported, f.sprite.terrainPresentation?.reason],
      [dryY, false, 'flat'],
    )
    assert.equal(f.entity.terrainWading, true)
    assert.equal(f.sprite.iso.filters?.length, 0)
    f.flags.delete('Flat')
    f.frame()
    assert.equal(f.sprite.iso.y, dryY + 15)
    f.sprite.iso.alpha = 0.5
    f.frame()
    assert.equal(f.sprite.terrainPresentation?.reason, 'constant-alpha')
    assert.equal(f.sprite.iso.alpha, 0.5)
    f.sprite.iso.alpha = 1
    assert.equal(f.sprite.iso.blendMode, 'inherit')
    // Pixi's public mode reports local 'inherit', even for ordinary objects.
    // Resolve its current ancestor chain instead of cached groupBlendMode,
    // which is not updated until after the render callback.
    f.group.blendMode = 'add'
    f.frame()
    assert.equal(f.sprite.terrainPresentation?.reason, 'blend-mode')
    assert.equal(f.sprite.iso.y, dryY)
    f.group.blendMode = 'normal'
    f.frame()
    assert.equal(f.sprite.terrainPresentation?.supported, true)
    assert.equal(f.sprite.iso.y, dryY + 15)
  } finally {
    f.dispose()
  }
})
