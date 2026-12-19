// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `
    export {default as Scene,createFloorLightRuns} from './@openarcanum/agate/src/client/Scene';
    export {default as LightLayer} from './@openarcanum/agate/src/client/LightLayer';
    export {default as GameMap} from './@openarcanum/agate/src/client/Map';
    export {default as Sector} from './@openarcanum/agate/src/shared/map/Sector';
    export {default as Location} from './@openarcanum/agate/src/shared/Location';
    export {default as PIXI} from './@openarcanum/agate/src/client/libs/PIXI';`,
      resolveDir: root,
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(path.join(__dirname, 'dual-ambient-scene-bundle.cjs'), module)
  compiled.filename = path.join(__dirname, 'dual-ambient-scene-bundle.cjs')
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})

/** Real Pixi Container/Texture/Filter/RenderTexture and production LightLayer.
 * Browser canvas-copy and renderer draw submission are the only I/O seams.
 * This proves source-independent modern composition/lifecycle, not GPU pixels. */
function fixture(t: import('node:test').TestContext) {
  const oldDocument = Object.getOwnPropertyDescriptor(globalThis, 'document')
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      createElement(name: string) {
        assert.equal(name, 'canvas')
        let image: any
        return {
          width: 0,
          height: 0,
          getContext(kind: string) {
            return kind === '2d'
              ? {
                  drawImage(value) {
                    image = value
                  },
                  getImageData() {
                    return { data: image.pixels.slice() }
                  },
                }
              : null
          },
        }
      },
    },
  })
  const renders: any[] = [],
    renderer = {
      type: api.PIXI.RendererType.WEBGL,
      screen: { width: 64, height: 48 },
      render(row) {
        renders.push({ ...row })
      },
    },
    viewport = new api.PIXI.Container()
  const owned: any[] = []
  t.after(() => {
    for (const value of owned.reverse()) if (!value.destroyed) value.destroy()
    viewport.destroy({ children: true })
    if (oldDocument) Object.defineProperty(globalThis, 'document', oldDocument)
    else Reflect.deleteProperty(globalThis, 'document')
  })
  function layer() {
    const value = new api.LightLayer({ renderer, viewport, ambient: [240, 230, 220], indoorAmbient: [10, 20, 30] })
    owned.push(value)
    return value
  }
  function texture() {
    const source = new api.PIXI.TextureSource({
      width: 2,
      height: 2,
      resource: {
        width: 2,
        height: 2,
        pixels: new Uint8ClampedArray(Array.from({ length: 4 }, () => [255, 255, 255, 255]).flat()),
      },
    })
    const value = new api.PIXI.Texture({ source })
    t.after(() => value.destroy(true))
    return value
  }
  return { renderer, renders, viewport, owned, layer, texture }
}
function tile(outdoor: boolean | undefined, zIndex: number, category?: string) {
  const value = new api.PIXI.Container()
  value.zIndex = zIndex
  value.data = {
    data: { type: 'Tile', ...(outdoor === undefined ? {} : { outdoor }), ...(category ? { end: { category } } : {}) },
  }
  return value
}
function flatten(group: any): any[] {
  return group.children.flatMap(child => (child.children.length ? flatten(child) : [child]))
}

test('mixed floor runs retain exact prior depth order, including alternating equal-depth cells', () => {
  const group = new api.PIXI.Container()
  group.sortableChildren = true
  const first = tile(true, 0),
    second = tile(false, 0),
    third = tile(true, 0),
    fourth = tile(false, 0)
  group.addChild(first, second, third, fourth)
  // Use the actual public depth writer with an attached parent, which marks
  // Pixi's sortDirty. Scene.sortGroup then invokes the real _zIndex sorter.
  first.zIndex = 3
  second.zIndex = 1
  third.zIndex = 1
  fourth.zIndex = 2
  api.Scene.prototype.sortGroup.call({}, group)
  const ordered = [...group.children]
  assert.equal(
    ordered.length === 4 &&
      ordered[0] === second &&
      ordered[1] === third &&
      ordered[2] === fourth &&
      ordered[3] === first,
    true,
    'actual Scene depth sorting must precede environment grouping',
  )
  const runs = api.createFloorLightRuns(group)
  assert.deepEqual(
    runs.map(run => run.outdoor),
    [false, true, false, true],
  )
  assert.equal(
    flatten(group).every((child, index) => child === ordered[index]),
    true,
  )
  assert.equal(api.createFloorLightRuns(group) === runs, true)
  assert.equal(group.sortableChildren, false)
  group.destroy({ children: true })
})

test('unknown floor environment rejects before reparenting, while opaque BlackYall stays unlit', () => {
  const group = new api.PIXI.Container(),
    bad = tile(undefined, 0)
  group.addChild(bad)
  assert.throws(() => api.createFloorLightRuns(group), /known tile environment/)
  assert.equal(group.children.length === 1 && group.children[0] === bad && bad.parent === group, true)
  group.destroy({ children: true })
  const voidGroup = new api.PIXI.Container(),
    black = tile(undefined, 0, 'BlackYall')
  voidGroup.addChild(black)
  assert.equal(api.createFloorLightRuns(voidGroup)[0].outdoor, undefined)
  assert.equal(black.filters, undefined)
  voidGroup.destroy({ children: true })
})

test('dual compositions share one actual mask rasterization and resize both viewport buffers', t => {
  const f = fixture(t),
    layer = f.layer(),
    shared = f.texture()
  const a = new api.PIXI.Container(),
    b = new api.PIXI.Container()
  t.after(() => {
    a.destroy()
    b.destroy()
  })
  layer.addTarget(a, 'indoor')
  layer.addTarget(b, 'outdoor')
  assert.equal(a.filters[0] !== b.filters[0], true)
  const handle = layer.createLight({ location: [0, 0], rgb: [32, 32, 32] }, shared, [0, 0])
  layer.update()
  assert.equal(layer.worldLights.children.length, 1)
  assert.equal(f.renders.filter(row => row.container === layer.maskDraw).length, 1)
  assert.equal(
    f.renders.filter(
      row => row.container === layer.compositionSprite || row.container === layer.indoorBuffer.compositionSprite,
    ).length,
    2,
  )
  assert.equal(layer.texture.width, 64)
  assert.equal(layer.indoorBuffer.texture.height, 48)
  f.renderer.screen.width = 80
  f.renderer.screen.height = 60
  layer.update()
  assert.equal(layer.texture.width, 80)
  assert.equal(layer.indoorBuffer.texture.width, 80)
  assert.equal(layer.compositionTexture.height, 60)
  assert.equal(layer.indoorBuffer.compositionTexture.height, 60)
  assert.equal(layer.maskTexture.width, 80)
  handle.destroy()
  assert.equal(shared.destroyed, false)
})

test('the same ordered bright and Dark masks start from each environment independently', t => {
  const f = fixture(t),
    layer = f.layer(),
    shared = f.texture()
  const bright = layer.createLight({ location: [0, 0], rgb: [32, 32, 32] }, shared, [0, 0])
  const dark = layer.createLight({ location: [0, 0], rgb: [100, 100, 100], dark: true }, shared, [0, 0])
  assert.deepEqual(layer.sampleColor([0, 0], 'outdoor'), [155, 155, 152])
  assert.deepEqual(layer.sampleColor([0, 0], 'indoor'), [0, 0, 0])
  layer.setLightOrder([dark, bright])
  assert.deepEqual(layer.sampleColor([0, 0], 'outdoor'), [172, 162, 152])
  assert.deepEqual(layer.sampleColor([0, 0], 'indoor'), [32, 32, 32])
  dark.update({ location: [0, 0], rgb: [100, 100, 100], dark: true, enabled: false })
  assert.deepEqual(layer.sampleColor([0, 0], 'indoor'), [42, 52, 62])
})

function sceneMap() {
  const map = new api.GameMap({ gameEngine: {} }, 'Mixed')
  map.width = map.height = 1
  const sector = new api.Sector(map)
  sector.x = sector.y = 0
  sector.id = '0x0'
  sector.tiles = [
    [
      { type: 'Tile', outdoor: true },
      { type: 'Tile', outdoor: false },
    ],
  ]
  map.sectors.add(sector)
  const scene = Object.create(api.Scene.prototype)
  Object.assign(scene, { activeMap: map, lightLayer: null, authorityObjectLighting: true, authoritativeAmbient: true })
  return { scene, map, sector }
}

test('actual Scene uses current GameMap ground tile for object ambient without moving depth or filters', t => {
  const f = fixture(t),
    layer = f.layer(),
    { scene, map } = sceneMap()
  scene.lightLayer = layer
  const iso = new api.PIXI.Sprite(api.PIXI.Texture.WHITE),
    parent = new api.PIXI.Container(),
    existing = {}
  parent.addChild(iso)
  iso.isoX = iso.isoY = 0
  iso.filters = [existing]
  const entity = {
    map,
    base: { location: new api.Location([0, 0]), type: 'Scenery', flags: { hasAny: () => false } },
    visual: { render: { flags: [] } },
  }
  scene.applyEntityLighting(entity, { iso })
  layer.updateSampledTargets()
  assert.equal(iso.tint, 0xf0e6dc)
  entity.base.location = new api.Location([1, 0])
  layer.updateSampledTargets()
  assert.equal(iso.tint, 0x0a141e)
  assert.equal(iso.parent === parent, true)
  assert.deepEqual(iso.filters, [existing])
  entity.map = new api.GameMap({ gameEngine: {} }, 'Foreign')
  assert.throws(() => layer.updateSampledTargets(), /active ground map/)
  parent.destroy({ children: true })
})

test('Scene preserves DontLight and additive/subtractive/multiply bypass in mixed maps', t => {
  const f = fixture(t),
    layer = f.layer(),
    { scene, map } = sceneMap()
  scene.lightLayer = layer
  for (const flag of ['DontLight', 'BlendAdd', 'BlendSub', 'BlendMul']) {
    const iso = new api.PIXI.Container(),
      existing = {}
    iso.filters = [existing]
    iso.tint = 0x123456
    const entity = {
      map,
      base: { location: new api.Location([0, 0]), type: 'Wall', flags: { hasAny: values => values.includes(flag) } },
      visual: { render: { flags: flag === 'DontLight' ? [] : [flag] } },
    }
    scene.applyEntityLighting(entity, { iso })
    assert.equal(iso.tint, 0x123456)
    assert.deepEqual(iso.filters, [existing])
    iso.destroy()
  }
  assert.equal(layer.targets.size, 0)
  assert.equal(layer.sampledTargets.size, 0)
})

test('authoritative pair attaches a mixed map without Map.lighting and restores roofs on teardown', t => {
  const f = fixture(t),
    { scene, map } = sceneMap()
  map.tileGroup = new api.PIXI.Container()
  const sectorGroup = new api.PIXI.Container()
  sectorGroup.sortableChildren = true
  sectorGroup.addChild(tile(true, 0), tile(false, 1))
  map.tileGroup.addChild(sectorGroup)
  const roof = new api.PIXI.Container()
  roof.tint = 0x808080
  scene.roofLayer = { container: roof, objects: new Map() }
  scene.pixi = { renderer: f.renderer }
  scene.renderer = { viewport: f.viewport }
  const layer = scene.ensureObjectLightLayer(map, { indoor: 0x203040, outdoor: 0x80c0ff })
  f.owned.push(layer)
  assert.equal(map.lighting, undefined)
  assert.equal(layer.targets.size, 2)
  assert.deepEqual(layer.ambientPair, { indoor: 0x203040, outdoor: 0x80c0ff })
  assert.equal(roof.tint, 0x406080)
  layer.setAmbientPair({ indoor: 0x405060, outdoor: 0x204060 })
  assert.equal(roof.tint, 0x102030)
  assert.equal(roof.filters, undefined)
  const targets = [...layer.targets]
  layer.destroy()
  assert.equal(roof.tint, 0x808080)
  assert.equal(
    targets.every(target => target.filters.length === 0),
    true,
  )
  assert.throws(() => layer.setAmbientPair({ indoor: 0, outdoor: 0 }), /context required/)
  map.tileGroup.destroy({ children: true })
  roof.destroy()
})
