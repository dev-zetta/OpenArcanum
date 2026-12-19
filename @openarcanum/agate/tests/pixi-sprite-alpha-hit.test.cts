// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: any

before(async () => {
  // A single genuine class graph includes Pixi's Container event extensions.
  // No WebGL renderer, browser, world, asset loader or custom picker is created.
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `import 'pixi.js/events';
    export {default as Sprite} from './client/Sprite';
    export {default as Isometric} from './client/isometric/Isometric';
    export {default as Camera} from './client/isometric/Camera';
    export {default as Spritesheet} from './client/isometric/Spritesheet';
    export {default as PIXI} from './client/libs/PIXI';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'sprite-alpha-tests.ts',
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

function fixture(t: import('node:test').TestContext) {
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document')
  let copies = 0
  // Supply only the browser's decoded-image -> CPU RGBA canvas copy. The
  // production sourcePixels/texturePixel/helper and EventBoundary remain real.
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      createElement(name: string) {
        assert.equal(name, 'canvas')
        let image: { width: number; height: number; pixels: Uint8ClampedArray } | undefined
        return {
          width: 0,
          height: 0,
          getContext(kind: string) {
            assert.equal(kind, '2d')
            return {
              drawImage(value: typeof image) {
                copies++
                image = value
              },
              getImageData(x: number, y: number, width: number, height: number) {
                assert.deepEqual([x, y, width, height], [0, 0, image!.width, image!.height])
                return { data: image!.pixels.slice() }
              },
            }
          },
        }
      },
    },
  })
  const stage = new api.PIXI.Container()
  stage.eventMode = 'static'
  stage.enableRenderGroup()
  // A plain underlying interactive scene target isolates pass-through. The
  // foreground Sprite, placement, transforms, pixels and EventBoundary are real.
  const backdrop = new api.PIXI.Container()
  backdrop.eventMode = 'static'
  backdrop.hitArea = new api.PIXI.Rectangle(-1000, -1000, 2000, 2000)
  stage.addChild(backdrop)
  const camera = new api.Camera()
  Object.assign(camera, { x: 0, y: 0, width: 800, height: 600 })
  const scene: any = { camera }
  scene.isometric = new api.Isometric(scene)
  const boundary = new api.PIXI.EventBoundary(stage),
    textures: any[] = [],
    sources: any[] = [],
    cacheKeys: string[] = []
  function frame() {
    stage.updateLocalTransform()
    api.PIXI.updateRenderGroupTransforms(stage.renderGroup, true)
  }
  function source(width = 4, height = 4, holes: [number, number][] = [[1, 1]]) {
    const pixels = new Uint8ClampedArray(width * height * 4)
    for (let i = 0; i < pixels.length; i += 4) pixels.set([90, 130, 170, 255], i)
    for (const [x, y] of holes) pixels[(y * width + x) * 4 + 3] = 0
    const value = new api.PIXI.TextureSource({ resource: { width, height, pixels }, width, height })
    sources.push(value)
    return value
  }
  function texture(
    options: { source?: any; frame?: number[]; orig?: number[]; trim?: number[]; anchor?: number[] } = {},
  ) {
    const owner = options.source ?? source(),
      rect = (v: number[]) => new api.PIXI.Rectangle(...v)
    const value = new api.PIXI.Texture({
      source: owner,
      ...(options.frame ? { frame: rect(options.frame) } : {}),
      ...(options.orig ? { orig: rect(options.orig) } : {}),
      ...(options.trim ? { trim: rect(options.trim) } : {}),
      ...(options.anchor ? { defaultAnchor: { x: options.anchor[0], y: options.anchor[1] } } : {}),
    })
    textures.push(value)
    return value
  }
  function sprite(type: string, art?: any, flipped = false) {
    const value = new api.Sprite(scene)
    value.meta = {
      type,
      stage: 'North',
      frame: 0,
      artIdentityVersion: 1,
      resourcePath: 'Original/' + type.toLowerCase() + '/alpha-fixture',
      flipped,
      rawId: type === 'Wall' ? 0x10000000 : type === 'Portal' ? 0x30000400 : 0,
    }
    if (art) value.iso.texture = art
    value.addToScene(stage, 0, 0, 0, { x: 100, y: 100 })
    return value
  }
  function pick(value: any, x: number, y: number) {
    frame()
    const point = value.iso.toGlobal(new api.PIXI.Point(x, y))
    return boundary.hitTest(point.x, point.y)
  }
  function expectHit(value: any, x: number, y: number, expected: any, message: string) {
    assert.equal(pick(value, x, y) === expected, true, message)
  }
  t.after(() => {
    stage.destroy({ children: true })
    for (const key of cacheKeys) api.PIXI.Cache.remove(key)
    for (const art of textures) art.destroy()
    for (const owner of sources) owner.destroy()
    if (previousDocument) Object.defineProperty(globalThis, 'document', previousDocument)
    else Reflect.deleteProperty(globalThis, 'document')
  })
  return {
    stage,
    backdrop,
    boundary,
    source,
    texture,
    sprite,
    pick,
    expectHit,
    textures,
    sources,
    cacheKeys,
    copies: () => copies,
  }
}

test('real Wall attachment passes transparent ART pixels and keeps opaque NoBlock artwork selectable', {
  timeout: 10000,
}, t => {
  const f = fixture(t),
    wall = f.sprite('Wall', f.texture())
  wall.setData({ base: { type: 'Wall', flags: new Set(['NoBlock']) } })
  assert.equal(!!wall.iso.hitArea, true, 'production attachment installs the pixel area')
  f.expectHit(wall, 1.5, 1.5, f.backdrop, 'transparent wall texel reveals the real underlying target')
  f.expectHit(wall, 0.5, 0.5, wall.iso, 'NoBlock does not discard an opaque wall hit')
  assert.equal(wall.data.base.flags.has('NoBlock'), true, 'picking does not mutate source flags')
})

test('real Portal attachment passes transparent padding and retains opaque door pixels', { timeout: 10000 }, t => {
  const f = fixture(t),
    portal = f.sprite('Portal', f.texture())
  f.expectHit(portal, 1.5, 1.5, f.backdrop, 'transparent portal texel reveals the underlying target')
  f.expectHit(portal, 0.5, 0.5, portal.iso, 'opaque portal remains selectable')
})

test('the same installed area follows genuine Portal frame replacement and reuses decoded source pixels', {
  timeout: 10000,
}, t => {
  const f = fixture(t),
    owner = f.source(8, 4, [
      [1, 1],
      [6, 1],
    ])
  const sheet = new api.Spritesheet(owner, {
    frames: {
      'alpha-portal/0/North/0': { frame: { x: 0, y: 0, w: 4, h: 4 }, trimmed: false },
      'alpha-portal/0/North/1': { frame: { x: 4, y: 0, w: 4, h: 4 }, trimmed: false },
    },
  })
  for (const [key, art] of Object.entries(sheet.textures)) {
    f.cacheKeys.push(key)
    f.textures.push(art)
  }
  const portal = f.sprite('Portal', sheet.textures['alpha-portal/0/North/0'])
  portal.path = 'alpha-portal'
  portal.variant = 0
  portal.stages.North = { name: 'North', spritesheet: sheet }
  const area = portal.iso.hitArea
  f.expectHit(portal, 1.5, 1.5, f.backdrop, 'closed-frame hole')
  f.expectHit(portal, 2.5, 1.5, portal.iso, 'closed-frame opaque pixel')
  portal.setPortalState(1)
  assert.equal(portal.frameKey, 'alpha-portal/0/North/1', 'real frame key follows the fixture path/palette/stage')
  assert.equal(
    portal.iso.texture === sheet.textures['alpha-portal/0/North/1'],
    true,
    'real portal setter installs the requested atlas frame',
  )
  assert.equal(portal.iso.hitArea === area, true, 'frame changes retain the dynamic installed area')
  f.expectHit(portal, 1.5, 1.5, portal.iso, 'new frame replaces the former hole')
  f.expectHit(portal, 2.5, 1.5, f.backdrop, 'new frame hole is not resurrected by stale pixels')
  assert.equal(f.copies(), 1, 'both real frame rectangles share one decoded-source read')
})

test('trim and original hotspot are applied by the real texture and boundary transforms', { timeout: 10000 }, t => {
  const f = fixture(t),
    owner = f.source(6, 5, [[2, 2]])
  const wall = f.sprite(
    'Wall',
    f.texture({ source: owner, frame: [1, 1, 3, 3], orig: [0, 0, 6, 5], trim: [2, 1, 3, 3], anchor: [0.5, 0.4] }),
  )
  // Local texel: (1.5 + trim2 - anchor3, 1.5 + trim1 - anchor2).
  f.expectHit(wall, 0.5, 0.5, f.backdrop, 'trimmed atlas hole uses the current anchor')
  f.expectHit(wall, -0.5, -0.5, wall.iso, 'trimmed opaque pixel keeps its original hotspot')
  f.expectHit(wall, -2.5, -0.5, f.backdrop, 'outside the trimmed frame is not a rectangular hit')
})

test('mirrored source artwork preserves alpha picking through the actual negative-scale boundary transform', {
  timeout: 10000,
}, t => {
  const f = fixture(t),
    portal = f.sprite('Portal', f.texture({ anchor: [0.75, 0.5] }), true)
  assert.equal(portal.iso.scale.x, -1, 'real original attachment applies mirroring')
  f.expectHit(portal, -1.5, -0.5, f.backdrop, 'mirrored hole follows the sprite local coordinate')
  f.expectHit(portal, -2.5, -1.5, portal.iso, 'mirrored opaque pixel remains selectable')
})

test('transparent Tile diamond and Critter padding do not intercept the underlying scene object', {
  timeout: 10000,
}, t => {
  const f = fixture(t)
  for (const type of ['Tile', 'Critter']) {
    const sprite = f.sprite(
      type,
      f.texture({
        source: f.source(4, 4, [
          [0, 0],
          [3, 0],
          [0, 3],
          [3, 3],
        ]),
      }),
    )
    f.expectHit(sprite, 0.5, 0.5, f.backdrop, type + ' transparent corner passes through')
    f.expectHit(sprite, 1.5, 1.5, sprite.iso, type + ' opaque center remains the exact target')
    sprite.iso.destroy()
  }
})

test('an attached Texture.EMPTY sprite is non-pickable and its existing area starts using a later decoded atlas', {
  timeout: 10000,
}, t => {
  const f = fixture(t),
    sprite = f.sprite('Critter'),
    area = sprite.iso.hitArea
  assert.equal(sprite.iso.texture === api.PIXI.Texture.EMPTY, true, 'genuine fresh IsoSprite uses EMPTY')
  f.expectHit(sprite, 0.5, 0.5, f.backdrop, 'unloaded artwork does not grant a rectangular hit or decode error')
  assert.equal(f.copies(), 0, 'EMPTY never attempts decoded-image acquisition')
  sprite.iso.texture = f.texture()
  assert.equal(sprite.iso.hitArea === area, true, 'late atlas retains the attachment area')
  f.expectHit(sprite, 0.5, 0.5, sprite.iso, 'actual late opaque texel becomes selectable')
  f.expectHit(sprite, 1.5, 1.5, f.backdrop, 'actual late transparent texel remains non-pickable')
})

test('a non-EMPTY texture without decoded source pixels retains the explicit unsupported-resource failure', {
  timeout: 10000,
}, t => {
  const f = fixture(t),
    owner = new api.PIXI.TextureSource({ width: 4, height: 4 })
  f.sources.push(owner)
  const sprite = f.sprite('Wall', f.texture({ source: owner }))
  assert.throws(() => f.pick(sprite, 0.5, 0.5), /Pixel sampling requires a decoded image texture/)
})

test('actual boundary prunes outside normal and trimmed frames without acquiring decoded source pixels', {
  timeout: 10000,
}, t => {
  const f = fixture(t),
    plain = f.sprite('Critter', f.texture())
  for (const [x, y] of [
    [-0.01, 0.5],
    [4, 0.5],
    [0.5, -0.01],
    [0.5, 4],
  ])
    f.expectHit(plain, x, y, f.backdrop, 'outside the exact untrimmed frame passes through')
  assert.equal(f.copies(), 0, 'off-frame boundary traversal performs no CPU source copy')
  f.expectHit(plain, 0.5, 0.5, plain.iso, 'inside opaque pixel still selects actual sprite')
  assert.equal(f.copies(), 1, 'the first in-frame query acquires this source exactly once')
  plain.iso.destroy()
  const baseline = f.copies(),
    owner = f.source(6, 5, [[2, 2]])
  const trimmed = f.sprite(
    'Wall',
    f.texture({ source: owner, frame: [1, 1, 3, 3], orig: [0, 0, 6, 5], trim: [2, 1, 3, 3], anchor: [0.5, 0.4] }),
  )
  for (const [x, y] of [
    [-1.01, -0.5],
    [2, -0.5],
    [-0.5, -1.01],
    [-0.5, 2],
    [-2.5, -1.5],
  ])
    f.expectHit(trimmed, x, y, f.backdrop, 'outside trimmed frame uses trim and original anchor')
  assert.equal(f.copies() - baseline, 0, 'trimmed off-frame and corner queries never copy that source')
  f.expectHit(trimmed, -0.5, -0.5, trimmed.iso, 'trimmed inside pixel retains actual source alpha')
  assert.equal(f.copies() - baseline, 1, 'first trimmed in-frame query copies its source once')
})
