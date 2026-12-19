const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')

let LightLayer, Light, PIXI
const textures: any[] = [],
  layers: any[] = []
let previousDocument: PropertyDescriptor | undefined
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
    export {default as LightLayer} from './@openarcanum/agate/src/client/LightLayer';
    export {default as Light} from './@openarcanum/agate/src/client/Light';
    export {default as PIXI} from './@openarcanum/agate/src/client/libs/PIXI';`,
      resolveDir: root,
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(path.join(__dirname, 'dynamic-light-bundle.cjs'), module)
  compiled.filename = path.join(__dirname, 'dynamic-light-bundle.cjs')
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  ;({ LightLayer, Light, PIXI } = compiled.exports)
})
afterEach(async () => {
  for (const layer of layers.splice(0)) layer.destroy()
  for (const texture of textures.splice(0)) texture.destroy(true)
  if (previousDocument) Object.defineProperty(globalThis, 'document', previousDocument)
  else Reflect.deleteProperty(globalThis, 'document')
  previousDocument = undefined
  await new Promise<void>(resolve => setImmediate(resolve))
})

// Actual Pixi nodes/textures run in Node. Only the browser canvas copy used by
// TexturePixels is supplied here; readback/WebGL acceptance is a separate test.
function fixture() {
  if (layers.length === 0) {
    previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document')
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: {
        createElement(name: string) {
          assert.equal(name, 'canvas')
          let image: { pixels: Uint8ClampedArray; fail?: boolean } | undefined
          return {
            width: 0,
            height: 0,
            getContext() {
              return {
                drawImage(value) {
                  if (value.fail) throw new Error('owned mask decode failed')
                  image = value
                },
                getImageData() {
                  return { data: image!.pixels.slice() }
                },
              }
            },
          }
        },
      },
    })
  }
  const layer = Object.create(LightLayer.prototype)
  Object.assign(layer, {
    ownedLights: new Map(),
    worldLights: new PIXI.Container(),
    maskPixels: new Map(),
    ambient: [16, 24, 32],
    revision: 0,
    targets: new Set(),
    sampledTargets: new Map(),
    skipped: [],
    destroyed: false,
    filter: { destroy() {} },
    lightMapSprite: { destroy() {} },
    lightScene: { destroy() {} },
    texture: { destroy() {} },
  })
  layers.push(layer)
  return layer
}
function texture(color = [255, 255, 255, 255], options: { fail?: boolean; trim?: boolean } = {}) {
  const width = options.trim ? 4 : 2,
    height = width,
    pixels = new Uint8ClampedArray(width * height * 4)
  for (let index = 0; index < pixels.length; index += 4) pixels.set(color, index)
  const source = new PIXI.TextureSource({ resource: { width, height, pixels, fail: options.fail }, width, height })
  const value = options.trim
    ? new PIXI.Texture({
        source,
        frame: new PIXI.Rectangle(1, 1, 2, 2),
        orig: new PIXI.Rectangle(0, 0, 4, 4),
        trim: new PIXI.Rectangle(1, 1, 2, 2),
      })
    : new PIXI.Texture({ source })
  textures.push(value)
  return value
}
function state(rgb = [100, 120, 140], location = [0, 0], offset = [0, 0], enabled = true, dark = false) {
  return { location, offset, rgb, enabled, dark }
}

test('owned masks capture input scalars and original position/hotspot without retaining mutable DTOs', () => {
  const layer = fixture(),
    shared = texture(),
    input = state(),
    handle = layer.createLight(input, shared, [1, 1])
  assert.equal(handle.destroyed, false)
  assert.deepEqual(handle.snapshot, {
    position: { x: 0, y: 0 },
    hotspot: { x: 1, y: 1 },
    rgb: [100, 120, 140],
    enabled: true,
    dark: false,
    frame: { x: 0, y: 0, width: 2, height: 2 },
    original: { width: 2, height: 2 },
  })
  input.rgb[0] = 0
  input.location[0] = 99
  input.offset[0] = 99
  assert.equal(handle.snapshot.rgb[0], 100)
  assert.equal(handle.snapshot.position.x, 0)
  assert.equal(
    Object.isFrozen(handle.snapshot) &&
      Object.isFrozen(handle.snapshot.rgb) &&
      Object.isFrozen(handle.snapshot.position),
    true,
  )
  assert.equal(layer.worldLights.children.length, 1)
  assert.equal(layer.worldLights.children[0].texture === shared, true)
})

test('moving and recoloring a light invalidates an otherwise stationary sampled target', () => {
  const layer = fixture(),
    shared = texture(),
    target = new PIXI.Sprite(shared)
  target.tint = 0xffffff
  layer.addSampledTarget(target, () => ({ x: 0, y: 0 }))
  const handle = layer.createLight(state(), shared, [0, 0])
  layer.updateSampledTargets()
  assert.equal(target.tint, 0x7490ac)
  const revision = layer.revision
  handle.update(state([40, 50, 60]))
  assert.equal(layer.revision, revision + 1)
  layer.updateSampledTargets()
  assert.equal(target.tint, 0x384a5c)
  handle.update(state([40, 50, 60], [1, 0]))
  layer.updateSampledTargets()
  assert.equal(target.tint, 0x101820)
  assert.deepEqual(handle.snapshot.position, { x: 40, y: 20 })
  target.destroy()
})

test('frame/trim/hotspot replacements update both the actual node and CPU mask sampling', () => {
  const layer = fixture(),
    shared = texture(),
    replacement = texture([128, 128, 128, 255], { trim: true })
  const handle = layer.createLight(state(), shared, [0, 0]),
    first = handle.snapshot
  const node = layer.worldLights.children[0]
  handle.update(state([100, 120, 140], [0, 0], [30, 40]), replacement, [2, 2])
  assert.equal(layer.worldLights.children[0] === node && node.texture === replacement, true)
  assert.deepEqual(layer.sampleColor({ x: 29, y: 39 }), [66, 84, 102])
  assert.deepEqual(layer.sampleColor({ x: 28, y: 39 }), [16, 24, 32])
  assert.deepEqual(handle.snapshot.hotspot, { x: 2, y: 2 })
  assert.deepEqual(handle.snapshot.original, { width: 4, height: 4 })
  assert.deepEqual(first.original, { width: 2, height: 2 })
  assert.equal(shared.destroyed, false)
})

test('disabled masks stop both GPU contribution and CPU samples while retaining their owned node', () => {
  const layer = fixture(),
    shared = texture(),
    handle = layer.createLight(state(), shared, [0, 0])
  const node = layer.worldLights.children[0]
  handle.update(state([100, 120, 140], [0, 0], [0, 0], false))
  assert.equal(node.visible, false)
  assert.equal(layer.maskPixels.size, 0)
  assert.deepEqual(layer.sampleColor({ x: 0, y: 0 }), [16, 24, 32])
  handle.update(state())
  assert.equal(layer.worldLights.children[0] === node && node.visible, true)
  assert.deepEqual(layer.sampleColor({ x: 0, y: 0 }), [116, 144, 172])
})

test('foreign and retired handles cannot mutate a replacement resource', () => {
  const first = fixture(),
    second = fixture(),
    shared = texture(),
    handle = first.createLight(state(), shared, [0, 0])
  assert.throws(() => second.updateLight(handle, state()), /Foreign or retired/)
  assert.throws(() => second.removeLight(handle), /Foreign or retired/)
  handle.destroy()
  handle.destroy()
  const replacement = first.createLight(state([1, 2, 3]), shared, [0, 0])
  assert.equal(handle.destroyed, true)
  assert.throws(() => handle.update(state()), /retired/)
  assert.throws(() => handle.snapshot, /retired/)
  assert.throws(() => first.updateLight(handle, state()), /Foreign or retired/)
  assert.equal(replacement.destroyed, false)
  assert.deepEqual(replacement.snapshot.rgb, [1, 2, 3])
  assert.equal(shared.destroyed, false)
})

test('bad pose/color/enable/frame decode leaves the old mask and sample revision intact', () => {
  const layer = fixture(),
    shared = texture(),
    handle = layer.createLight(state(), shared, [0, 0])
  const before = handle.snapshot,
    revision = layer.revision,
    node = layer.worldLights.children[0]
  for (const value of [
    { ...state(), rgb: [1, 2, 256] },
    { ...state(), location: [Infinity, 0] },
    { ...state(), rgb: new Array(3) },
    { ...state(), location: [Number.MAX_VALUE, 0] },
    { ...state(), enabled: 1 },
    { ...state(), dark: 1 },
  ])
    assert.throws(() => handle.update(value))
  assert.throws(
    () => handle.update(state(), texture([255, 255, 255, 255], { fail: true }), [0, 0]),
    /owned mask decode failed/,
  )
  assert.equal(handle.snapshot === before, true)
  assert.equal(layer.revision, revision)
  assert.equal(node.texture === shared, true)
  assert.equal(node.visible, true)
  assert.deepEqual(layer.sampleColor({ x: 0, y: 0 }), [116, 144, 172])
})

test('five independent resources share ART safely and clear retires every retained handle', () => {
  const layer = fixture(),
    shared = texture(),
    handles = Array.from({ length: 5 }, (_, index) => layer.createLight(state([index + 1, 0, 0]), shared, [0, 0]))
  assert.equal(layer.worldLights.children.length, 5)
  handles[2].destroy()
  assert.equal(layer.worldLights.children.length, 4)
  assert.equal(handles[0].destroyed || handles[1].destroyed || handles[3].destroyed || handles[4].destroyed, false)
  layer.clear()
  assert.equal(
    handles.every(handle => handle.destroyed),
    true,
  )
  assert.equal(layer.worldLights.children.length, 0)
  assert.equal(layer.maskPixels.size, 0)
  assert.equal(shared.destroyed || shared.source.destroyed, false)
})

test('destroy restores sampled tints and removes only the owned filter before retiring nodes', () => {
  const layer = fixture(),
    shared = texture(),
    target = new PIXI.Sprite(shared),
    unrelated = {}
  target.tint = 0xabcdef
  target.filters = [unrelated]
  layer.addSampledTarget(target, () => ({ x: 0, y: 0 }))
  const filtered = { filters: [unrelated], destroyed: false }
  layer.addTarget(filtered)
  const handle = layer.createLight(state(), shared, [0, 0])
  layer.updateSampledTargets()
  assert.notEqual(target.tint, 0xabcdef)
  layer.destroy()
  layer.destroy()
  assert.equal(target.tint, 0xabcdef)
  assert.deepEqual(target.filters, [unrelated])
  assert.deepEqual(filtered.filters, [unrelated])
  assert.equal(handle.destroyed, true)
  assert.equal(shared.destroyed || shared.source.destroyed, false)
  assert.throws(() => layer.createLight(state(), shared), /destroyed LightLayer/)
  assert.throws(() => handle.update(state()), /retired/)
  target.destroy()
})

test('the static zero-flag API still returns its existing node and rejects unsupported flags', () => {
  const layer = fixture(),
    shared = texture(),
    node = layer.addLight({ ...state(), flags: 0 }, shared, [1, 1])
  assert.equal(layer.worldLights.children[0] === node, true)
  assert.equal(layer.addLight({ ...state(), flags: 4 }, shared), null)
  assert.equal(layer.skipped.length, 1)
  layer.clear()
  assert.equal(node.destroyed, true)
  assert.equal(shared.destroyed, false)
  assert.equal(new Light().destroyed, true)
})

test('clear retires all handles before callbacks and blocks reentrant mask allocation', () => {
  const layer = fixture(),
    shared = texture(),
    first = layer.createLight(state(), shared, [0, 0]),
    second = layer.createLight(state(), shared, [0, 0])
  let observed = false
  layer.worldLights.children[0].on('destroyed', () => {
    observed = first.destroyed && second.destroyed
    assert.throws(() => layer.createLight(state(), shared, [0, 0]), /clearing/)
    layer.clear()
  })
  layer.clear()
  assert.equal(observed, true)
  assert.equal(layer.worldLights.children.length, 0)
  assert.equal(layer.maskPixels.size, 0)
  assert.equal(shared.destroyed || shared.source.destroyed, false)
  const replacement = layer.createLight(state(), shared, [0, 0])
  assert.equal(replacement.destroyed, false)
})

test('a real Pixi childAdded callback that clears the layer cannot resurrect creation', () => {
  const layer = fixture(),
    shared = texture()
  layer.worldLights.once('childAdded', () => layer.clear())
  assert.throws(() => layer.createLight(state(), shared, [0, 0]), /superseded/)
  assert.equal(layer.worldLights.children.length, 0)
  assert.equal(layer.maskPixels.size, 0)
  assert.equal(layer.ownedLights.size, 0)
  assert.equal(shared.destroyed || shared.source.destroyed, false)
  const next = layer.createLight(state(), shared, [0, 0])
  assert.equal(next.destroyed, false)
})

test('a Pixi texture view callback that retires a light cannot resurrect its update', () => {
  const layer = fixture(),
    shared = texture(),
    replacement = texture([128, 128, 128, 255])
  const handle = layer.createLight(state(), shared, [0, 0]),
    node = layer.worldLights.children[0]
  const original = node.onViewUpdate
  let observed = false
  node.onViewUpdate = function () {
    original.call(this)
    if (!observed) {
      observed = true
      handle.destroy()
    }
  }
  assert.throws(() => handle.update(state(), replacement, [0, 0]), /superseded|destroyed/)
  assert.equal(observed, true)
  assert.equal(handle.destroyed, true)
  assert.equal(layer.worldLights.children.length, 0)
  assert.equal(layer.maskPixels.size, 0)
  assert.equal(layer.ownedLights.size, 0)
  assert.equal(shared.destroyed || replacement.destroyed, false)
})

test('direct-point Dark subtraction and bright saturation follow explicit source order', () => {
  const layer = fixture(),
    shared = texture()
  layer.ambient = [100, 100, 100]
  const bright = layer.createLight(state([200, 200, 200]), shared, [0, 0])
  const dark = layer.createLight(state([150, 150, 150], [0, 0], [0, 0], true, true), shared, [0, 0])
  assert.deepEqual(layer.sampleColor([0, 0]), [105, 105, 105])
  layer.setLightOrder([dark, bright])
  assert.deepEqual(layer.sampleColor([0, 0]), [200, 200, 200])
  assert.equal(layer.worldLights.children[0] === layer.ownedLights.get(dark).sprite, true)
  dark.update(state([150, 150, 150], [0, 0], [0, 0], false, true))
  assert.deepEqual(layer.sampleColor([0, 0]), [255, 255, 255])
  assert.equal(dark.snapshot.dark, true)
  assert.equal(dark.snapshot.enabled, false)
})

test('mask order rejects partial/duplicate/foreign unions before changing owned order', () => {
  const layer = fixture(),
    foreign = fixture(),
    shared = texture()
  const first = layer.createLight(state(), shared, [0, 0]),
    second = layer.createLight(state(), shared, [0, 0]),
    other = foreign.createLight(state(), shared, [0, 0])
  const revision = layer.revision,
    before = layer.worldLights.children.slice()
  assert.throws(() => layer.setLightOrder([first]), /Exact owned/)
  assert.throws(() => layer.setLightOrder([first, first]), /Exact owned/)
  assert.throws(() => layer.setLightOrder([first, other]), /Foreign or retired/)
  assert.equal(layer.revision, revision)
  assert.equal(
    layer.worldLights.children.every((node, index) => node === before[index]),
    true,
  )
  layer.setLightOrder([second, first])
  assert.equal(layer.worldLights.children[0] === before[1], true)
})
