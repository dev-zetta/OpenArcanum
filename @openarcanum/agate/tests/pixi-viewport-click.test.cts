const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: any

before(async () => {
  // One bundle keeps the production Viewport, Container and federated event
  // classes identical. No WebGL renderer, browser or gameplay world is created.
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `import 'pixi.js/events';
    export {default as Renderer} from './client/Renderer';
    export {default as PIXI} from './client/libs/PIXI';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'viewport-click-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = (Module as any)._nodeModulePaths(root)
  ;(compiled as any)._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})

async function fixture(t: import('node:test').TestContext, broad = false) {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document')
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { innerWidth: 800, innerHeight: 600 } })
  Object.defineProperty(globalThis, 'document', { configurable: true, value: {} })
  const events = new EventEmitter(),
    clicks: string[] = [],
    hovers: (string | null)[] = []
  events.on('Object:Click', value => clicks.push(value?.kind ?? 'missing-data'))
  events.on('Object:Hover', value => hovers.push(value?.kind ?? null))
  const wheelHandlers = new Set<unknown>()
  const domElement = {
    addEventListener(name: string, listener: unknown) {
      if (name === 'wheel') wheelHandlers.add(listener)
    },
    removeEventListener(name: string, listener: unknown) {
      if (name === 'wheel') wheelHandlers.delete(listener)
    },
  }
  const stage = new api.PIXI.Container()
  stage.eventMode = 'static'
  stage.enableRenderGroup()
  const client = {
    gameEngine: { events },
    scene: {
      pixi: {
        stage,
        renderer: {
          events: {
            domElement,
            mapPositionToPoint(point: any, x: number, y: number) {
              point.set(x, y)
            },
          },
        },
      },
    },
  }
  const renderer = new api.Renderer(client)
  // Shader acquisition is unrelated I/O; production renderer initialization,
  // Viewport plugins, event boundary and object dispatch remain genuine.
  renderer.loadShaders = async () => {}
  t.after(() => {
    stage.destroy({ children: true })
    assert.equal(wheelHandlers.size, 0, 'the genuine viewport removes its wheel listener')
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow)
    else Reflect.deleteProperty(globalThis, 'window')
    if (previousDocument) Object.defineProperty(globalThis, 'document', previousDocument)
    else Reflect.deleteProperty(globalThis, 'document')
  })
  await renderer.init()
  const viewport = renderer.viewport
  const tile = new api.PIXI.Container()
  tile.eventMode = 'static'
  tile.data = { kind: 'tile' }
  tile.hitArea = broad ? new api.PIXI.Rectangle(-1000, -1000, 4000, 4000) : new api.PIXI.Rectangle(0, 0, 100, 100)
  renderer.layers.base.addChild(tile)
  const entity = new api.PIXI.Container()
  entity.eventMode = 'static'
  entity.data = { kind: 'entity' }
  entity.hitArea = new api.PIXI.Rectangle(0, 0, 100, 100)
  entity.position.set(200, 0)
  if (!broad) renderer.layers.base.addChild(entity)
  const boundary = new api.PIXI.EventBoundary(stage)
  let rawTaps = 0
  const filteredTypes: string[] = []
  viewport.on('pointertap', () => rawTaps++)
  viewport.on('clicked', ({ event }: any) => filteredTypes.push(event.type))
  // Run Pixi's actual transform phase without a GPU. Hit testing reads the
  // rendered world transforms, including the viewport's preceding drag.
  function frame() {
    stage.updateLocalTransform()
    api.PIXI.updateRenderGroupTransforms(stage.renderGroup, true)
  }
  function event(type: string, x: number, y: number, pointerType = 'mouse', pointerId = 1) {
    const value = new api.PIXI.FederatedPointerEvent(boundary)
    value.type = type
    value.pointerType = pointerType
    value.pointerId = pointerId
    value.button = 0
    value.buttons = type === 'pointerup' || type === 'pointerupoutside' || type === 'pointercancel' ? 0 : 1
    value.global.set(x, y)
    value.client.set(x, y)
    value.screen.set(x, y)
    value.nativeEvent = { preventDefault() {}, stopPropagation() {} }
    return value
  }
  function send(type: string, x: number, y: number, pointerType = 'mouse', pointerId = 1) {
    frame()
    boundary.mapEvent(event(type, x, y, pointerType, pointerId))
    frame()
  }
  function cancel(x: number, y: number) {
    // This installed Pixi boundary has no upstream pointercancel mapper. Use
    // its real dispatcher to exercise the Viewport's real cancel listener;
    // no classifier or Viewport handler is replaced or called directly.
    frame()
    const value = event('pointercancel', x, y)
    value.target = boundary.hitTest(x, y)
    boundary.dispatchEvent(value)
    frame()
  }
  frame()
  assert.equal(viewport instanceof api.PIXI.Container, true, 'one consistent Pixi class graph')
  assert.equal(boundary.hitTest(20, 20) === tile, true, 'the genuine boundary selects the data-bearing tile')
  return {
    renderer,
    viewport,
    boundary,
    clicks,
    hovers,
    filteredTypes,
    send,
    cancel,
    rawTaps: () => rawTaps,
    tile,
    entity,
  }
}

test('ordinary same-object floor and entity clicks dispatch once and retain hover', { timeout: 10000 }, async t => {
  const f = await fixture(t)
  f.send('pointermove', 20, 20)
  f.send('pointerdown', 20, 20)
  f.send('pointerup', 20, 20)
  assert.deepEqual(f.clicks, ['tile'])
  assert.equal(f.rawTaps(), 1, 'real Pixi also generated its raw tap')
  f.send('pointermove', 220, 20)
  f.send('pointerdown', 220, 20)
  f.send('pointerup', 220, 20)
  assert.deepEqual(f.clicks, ['tile', 'entity'])
  assert.equal(f.hovers.includes('tile') && f.hovers.includes('entity'), true, 'existing hover handlers remain active')
  assert.deepEqual(f.filteredTypes, ['pointerup', 'pointerup'])
})

test('sub-threshold movement remains a click but movement at the real threshold is a drag', {
  timeout: 10000,
}, async t => {
  const f = await fixture(t, true)
  assert.equal(f.viewport.threshold, 5)
  f.send('pointerdown', 100, 100)
  f.send('pointermove', 104, 103)
  f.send('pointerup', 104, 103)
  assert.deepEqual(f.clicks, ['tile'])
  f.send('pointerdown', 100, 100)
  f.send('pointermove', 105, 100)
  f.send('pointerup', 105, 100)
  assert.deepEqual(f.clicks, ['tile'], 'the second gesture is not a gameplay click')
  assert.equal(f.viewport.x, 5, 'the real drag plugin moved the viewport')
})

test('a large coalesced drag follows the same target and emits raw pointertap without gameplay click', {
  timeout: 10000,
}, async t => {
  const f = await fixture(t, true)
  f.send('pointerdown', 100, 100)
  for (const [x, y] of [
    [148, 134],
    [292, 235],
    [484, 370],
  ])
    f.send('pointermove', x, y)
  assert.equal(f.boundary.hitTest(484, 370) === f.tile, true, 'the original tile follows the dragged viewport')
  f.send('pointerup', 484, 370)
  assert.deepEqual([f.viewport.x, f.viewport.y], [384, 270])
  assert.equal(f.rawTaps(), 1, 'this reproduces the raw Pixi tap despite the genuine drag')
  assert.deepEqual(f.clicks, [], 'a viewport drag must not dispatch Object:Click')
  assert.deepEqual(f.filteredTypes, [])
})

test('stationary release outside never becomes a gameplay click', { timeout: 10000 }, async t => {
  const f = await fixture(t, true)
  f.send('pointerdown', 100, 100)
  f.send('pointerupoutside', 1500, 1500)
  assert.deepEqual(f.clicks, [])
  assert.equal(
    f.filteredTypes.includes('pointerupoutside'),
    true,
    'the real viewport can classify the stationary outside release as clicked',
  )
})

test('stationary cancellation never dispatches even when the viewport emits clicked', { timeout: 10000 }, async t => {
  const f = await fixture(t, true)
  f.send('pointerdown', 100, 100)
  f.cancel(100, 100)
  assert.deepEqual(f.filteredTypes, ['pointercancel'])
  assert.deepEqual(f.clicks, [])
})

test('stationary pointerleave never dispatches gameplay and ordinary re-entry still clicks', {
  timeout: 10000,
}, async t => {
  const f = await fixture(t, true)
  f.send('pointermove', 100, 100)
  f.send('pointerdown', 100, 100)
  f.send('pointerleave', 100, 100)
  assert.equal(f.filteredTypes.includes('pointerleave'), true)
  assert.deepEqual(f.clicks, [])
  f.send('pointermove', 100, 100)
  f.send('pointerdown', 100, 100)
  f.send('pointerup', 100, 100)
  assert.deepEqual(f.clicks, ['tile'])
})

test('a real two-pointer pinch never dispatches gameplay on either release', { timeout: 10000 }, async t => {
  const f = await fixture(t, true)
  f.send('pointerdown', 100, 100, 'touch', 11)
  f.send('pointerdown', 200, 100, 'touch', 12)
  f.send('pointermove', 100, 100, 'touch', 11)
  f.send('pointermove', 200, 100, 'touch', 12)
  f.send('pointermove', 240, 100, 'touch', 12)
  assert.equal(f.viewport.scale.x > 1, true, 'the genuine pinch plugin changed scale')
  f.send('pointerup', 100, 100, 'touch', 11)
  f.send('pointerup', 240, 100, 'touch', 12)
  assert.deepEqual(f.clicks, [])
  assert.deepEqual(f.filteredTypes, [])
})
