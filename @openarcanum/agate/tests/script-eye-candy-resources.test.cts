const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let loaderFactory, preparedFactory, Controller
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    absWorkingDir: root,
    stdin: {
      contents:
        "export * from './@openarcanum/agate/src/client/ClientScriptEyeCandyResources'; export {default as Controller} from './@openarcanum/agate/src/client/ClientSpellEyeCandy';",
      resolveDir: root,
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(path.join(__dirname, 'script-eye-candy-resources.cjs'), module)
  compiled.filename = path.join(__dirname, 'script-eye-candy-resources.cjs')
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  loaderFactory = compiled.exports.createScriptEyeCandyResourceLoader
  preparedFactory = compiled.exports.createPreparedSpellEyeCandyResources
  Controller = compiled.exports.Controller
})
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
function fixture() {
  const resourcePath = 'Original/eye_candy/Owned_F',
    prefix = 'Gfx/2D/' + resourcePath
  const meta = {
    imageExtension: 'png',
    frameCount: 2,
    frameRate: 15,
    stageCount: 1,
    paletteSlots: [0],
    animated: false,
  }
  const row = (x: number, center: number) => ({
    frame: { x, y: 0, w: 2, h: 3 },
    center: { x: center, y: -5 },
    delta: { x: 200, y: -100 },
    sourceSize: { w: 2, h: 3 },
    trimmed: false,
    rotated: false,
  })
  const stage = {
    frames: { [resourcePath + '/0/North/0']: row(0, 1), [resourcePath + '/0/North/1']: row(2, 4) },
    meta: { image: 'Sprite.png', size: { w: 4, h: 3 }, scale: '1' },
  }
  const files = new Map<string, Buffer>([
    [prefix + '/Meta.json', Buffer.from(JSON.stringify(meta))],
    [prefix + '/0/North/Stage.json', Buffer.from(JSON.stringify(stage))],
    [prefix + '/0/North/Sprite.png', Buffer.from('owned pinned PNG')],
  ])
  const layer = {
    kind: 'fore',
    resourcePath,
    sourceHash: 'a'.repeat(64),
    metaPath: prefix + '/Meta.json',
    metaHash: hash(files.get(prefix + '/Meta.json')!),
    stages: [
      {
        rotation: 0,
        palette: 0,
        stagePath: prefix + '/0/North/Stage.json',
        stageHash: hash(files.get(prefix + '/0/North/Stage.json')!),
        texturePath: prefix + '/0/North/Sprite.png',
        textureHash: hash(files.get(prefix + '/0/North/Sprite.png')!),
      },
    ],
  }
  const definition = {
    id: 35,
    identity: 'b'.repeat(64),
    scalePercent: 100,
    blend: 'add',
    fps: 15,
    frameCount: 2,
    layers: [layer],
  }
  let decodeCount = 0,
    atlasDisposals = 0,
    frameDisposals = 0
  const rectangles: unknown[] = [],
    decode = async () => {
      decodeCount++
      return {
        width: 4,
        height: 3,
        frame(rectangle) {
          rectangles.push(rectangle)
          return {
            destroyed: false,
            source: { destroyed: false },
            destroy(source: boolean) {
              assert.equal(source, false)
              frameDisposals++
            },
          }
        },
        dispose() {
          atlasDisposals++
        },
      }
    }
  const filesHost = {
      async loadFile(name: string) {
        return files.get(name) ?? null
      },
    },
    loader = loaderFactory(filesHost, decode)
  return {
    files,
    filesHost,
    definition,
    layer,
    meta,
    stage,
    loader,
    decode,
    rectangles,
    counts: () => ({ decodeCount, atlasDisposals, frameDisposals }),
    replaceStage() {
      const bytes = Buffer.from(JSON.stringify(stage))
      files.set(layer.stages[0]!.stagePath, bytes)
      layer.stages[0]!.stageHash = hash(bytes)
    },
  }
}
test('exact pinned whole animation preserves hotspots but does not apply source ART motion', async () => {
  const f = fixture(),
    loaded = await f.loader(f.definition, f.layer, 7, new AbortController().signal)
  assert.deepEqual(
    loaded.frames.map(frame => ({ width: frame.width, height: frame.height, hotspot: frame.hotspot })),
    [
      { width: 2, height: 3, hotspot: [1, -5] },
      { width: 2, height: 3, hotspot: [4, -5] },
    ],
  )
  assert.equal(Object.hasOwn(loaded.frames[0], 'delta'), false)
  assert.equal(loaded.sourceHash, f.layer.sourceHash)
  loaded.release()
  loaded.release()
  assert.deepEqual(f.counts(), { decodeCount: 1, atlasDisposals: 1, frameDisposals: 2 })
})
test('all three derived supplier hashes are checked before GPU decode', async () => {
  for (const name of ['Meta.json', 'Stage.json', 'Sprite.png']) {
    const f = fixture(),
      key = [...f.files.keys()].find(key => key.endsWith(name))!
    f.files.set(key, Buffer.from('changed bytes'))
    await assert.rejects(f.loader(f.definition, f.layer, 0, new AbortController().signal), /content digest differs/)
    assert.equal(f.counts().decodeCount, 0)
  }
})
test('intrinsic typed-array storage is copied without invoking shadowed length or iterators', async () => {
  const f = fixture(),
    bytes = Uint8Array.from(f.files.get(f.layer.metaPath)!),
    view = bytes as Uint8Array & { length: number }
  let observed = 0
  for (const key of ['length', 'byteLength', Symbol.iterator])
    Object.defineProperty(view, key, {
      get() {
        observed++
        throw new Error('untrusted view property invoked')
      },
    })
  const load = loaderFactory(
    {
      async loadFile(name: string) {
        return name === f.layer.metaPath ? view : (f.files.get(name) ?? null)
      },
    },
    f.decode,
  )
  const result = await load(f.definition, f.layer, 0, new AbortController().signal)
  assert.equal(observed, 0)
  assert.equal(result.frames.length, 2)
  result.release()
})
test('oversized byte views and UTF8 strings reject before copying/iterating or decoding', async () => {
  const f = fixture(),
    view = new Uint8Array(2 * 1024 * 1024 + 1)
  let observed = 0
  Object.defineProperty(view, Symbol.iterator, {
    get() {
      observed++
      throw new Error('oversized view iterated')
    },
  })
  for (const input of [view, 'x'.repeat(2 * 1024 * 1024 + 1)]) {
    const load = loaderFactory(
      {
        async loadFile() {
          return input
        },
      },
      f.decode,
    )
    await assert.rejects(load(f.definition, f.layer, 0, new AbortController().signal), /oversized supplier/)
  }
  assert.equal(observed, 0)
  assert.equal(f.counts().decodeCount, 0)
})
test('missing source frame, altered crop and malformed hotspot reject before GPU ownership', async () => {
  for (const modify of [
    stage => {
      delete stage.frames['Original/eye_candy/Owned_F/0/North/1']
    },
    stage => {
      stage.frames['Original/eye_candy/Owned_F/0/North/1'].frame.x = 4
    },
    stage => {
      stage.frames['Original/eye_candy/Owned_F/0/North/0'].center.x = 0.5
    },
  ]) {
    const f = fixture()
    modify(f.stage)
    f.replaceStage()
    await assert.rejects(
      f.loader(f.definition, f.layer, 0, new AbortController().signal),
      /metadata differs|geometry differs/,
    )
    assert.equal(f.counts().decodeCount, 0)
  }
})
test('Meta.animated false never disables the source MES-driven animation', async () => {
  const f = fixture(),
    loaded = await f.loader(f.definition, f.layer, 0, new AbortController().signal)
  assert.equal(loaded.frames.length, 2)
  loaded.release()
})
test('abort during image decode retires the private atlas and creates no frame', async () => {
  const f = fixture(),
    abort = new AbortController()
  let disposed = 0,
    frames = 0
  const load = loaderFactory(f.filesHost, async () => {
    abort.abort()
    return {
      width: 4,
      height: 3,
      frame() {
        frames++
        assert.fail('late frame allocated')
      },
      dispose() {
        disposed++
      },
    }
  })
  await assert.rejects(load(f.definition, f.layer, 0, abort.signal), /superseded/)
  assert.deepEqual({ disposed, frames }, { disposed: 1, frames: 0 })
})
test('partial texture allocation failure releases earlier frames and the atlas', async () => {
  const f = fixture()
  let disposed = 0,
    destroyed = 0,
    calls = 0
  const load = loaderFactory(f.filesHost, async () => ({
    width: 4,
    height: 3,
    frame() {
      if (++calls === 2) throw new Error('owned frame allocation failed')
      return {
        destroyed: false,
        source: { destroyed: false },
        destroy() {
          destroyed++
        },
      }
    },
    dispose() {
      disposed++
    },
  }))
  await assert.rejects(load(f.definition, f.layer, 0, new AbortController().signal), /owned frame allocation failed/)
  assert.deepEqual({ disposed, destroyed }, { disposed: 1, destroyed: 1 })
})
test('decoded dimension mismatch releases atlas before any frame allocation', async () => {
  const f = fixture()
  let disposed = 0
  const load = loaderFactory(f.filesHost, async () => ({
    width: 3,
    height: 3,
    frame() {
      assert.fail('bad atlas frame allocated')
    },
    dispose() {
      disposed++
    },
  }))
  await assert.rejects(load(f.definition, f.layer, 0, new AbortController().signal), /dimensions differ/)
  assert.equal(disposed, 1)
})

function selected(f: ReturnType<typeof fixture>, paired = false) {
  const definition = { ...f.definition, id: 902, layers: [f.layer, ...(paired ? [{ ...f.layer, kind: 'back' }] : [])] }
  return { version: 1, identity: 'c'.repeat(64), definitions: [definition] }
}
test('selected902 preparation precedes play and cloned snapshots borrow immutable frames without another cold decode', async () => {
  const f = fixture(),
    catalog = selected(f, true),
    scope = preparedFactory(f.filesHost, catalog, f.decode)
  await scope.ready
  assert.equal(f.counts().decodeCount, 2, 'both base layers are prepared before any effect exists')
  const draws: any[] = [],
    faults: any[] = [],
    controller = new Controller({
      epoch: 1,
      mapId: 'Owned',
      isCurrent: () => true,
      actor: () => ({
        allocation: {},
        isCurrent: () => true,
        pose: () => ({ x: 0, y: 0, depth: 0, scale: 1, visible: true }),
      }),
      load: scope.load,
      create(kind: string) {
        return {
          update(frame: any) {
            draws.push({ kind, hotspot: frame.hotspot })
          },
          destroy() {},
        }
      },
      fault(error: any) {
        faults.push(error)
      },
    })
  controller.synchronize(
    { version: 1, catalog: structuredClone(catalog), animationMs: 0, actors: [{ id: '0', incarnation: 'one' }] },
    1,
  )
  controller.accept({
    version: 1,
    epoch: 1,
    mapId: 'Owned',
    sequence: 1,
    revision: 1,
    effectId: 'warm',
    definitionId: 902,
    catalogIdentity: catalog.identity,
    actorId: '0',
    actorIncarnation: 'one',
    rotation: 7,
    beginAnimationMs: 0,
  })
  await controller.settled()
  assert.deepEqual(
    controller.snapshot().effects[0].slots.map((row: any) => row.ready),
    [true, true],
  )
  assert.equal(f.counts().decodeCount, 2)
  assert.deepEqual(
    draws.map(row => row.kind),
    ['fore', 'back'],
  )
  controller.advance(131)
  assert.equal(controller.snapshot().effects[0].frame, 1)
  controller.advance(132)
  assert.equal(
    controller.snapshot().effects.length,
    0,
    'preparation never restarts or extends the132ms authority lifetime',
  )
  assert.deepEqual(f.counts(), { decodeCount: 2, atlasDisposals: 0, frameDisposals: 0 })
  controller.dispose()
  scope.dispose()
  scope.dispose()
  assert.deepEqual(f.counts(), { decodeCount: 2, atlasDisposals: 2, frameDisposals: 4 })
  assert.equal(faults.length, 0)
})
test('prepared reuse requires full admitted definition plus member layer and bounded physical rotation', async () => {
  const f = fixture(),
    catalog = selected(f),
    scope = preparedFactory(f.filesHost, catalog, f.decode)
  await scope.ready
  const definition = structuredClone(catalog.definitions[0]),
    signal = new AbortController().signal
  const first = await scope.load(definition, definition.layers[0], 7, signal),
    second = await scope.load(definition, definition.layers[0], 0, signal)
  assert.equal(
    first.frames === second.frames,
    true,
    'one stored rotation aliases requested directions without redecoding',
  )
  for (const mutate of [
    (row: any) => row.frameCount++,
    (row: any) => (row.scalePercent = 50),
    (row: any) => (row.layers[0].metaHash = 'd'.repeat(64)),
  ]) {
    const wrong = structuredClone(definition)
    mutate(wrong)
    await assert.rejects(scope.load(wrong, wrong.layers[0], 0, signal), /prepared definition differs/)
  }
  await assert.rejects(scope.load(definition, { ...definition.layers[0] }, 0, signal), /layer selector/)
  await assert.rejects(scope.load(definition, definition.layers[0], 8, signal), /layer selector/)
  assert.equal(f.counts().decodeCount, 1)
  first.release()
  first.release()
  second.release()
  scope.dispose()
  assert.deepEqual(f.counts(), { decodeCount: 1, atlasDisposals: 1, frameDisposals: 2 })
})
test('aborted effect borrow does not abort shared preparation and dispose retains a still borrowed base until its last release', async () => {
  const f = fixture(),
    catalog = selected(f)
  let finish!: (value: any) => void,
    disposed = 0,
    frames = 0
  const scope = preparedFactory(
      f.filesHost,
      catalog,
      () =>
        new Promise(resolve => {
          finish = resolve
        }),
    ),
    abort = new AbortController(),
    definition = catalog.definitions[0]
  const rejected = assert.rejects(scope.load(definition, definition.layers[0], 0, abort.signal), /superseded/)
  abort.abort()
  await new Promise<void>(resolve => setImmediate(resolve))
  finish({
    width: 4,
    height: 3,
    frame() {
      return {
        destroyed: false,
        source: { destroyed: false },
        destroy() {
          frames++
        },
      }
    },
    dispose() {
      disposed++
    },
  })
  await scope.ready
  await rejected
  const held = await scope.load(definition, definition.layers[0], 0, new AbortController().signal)
  scope.dispose()
  scope.dispose()
  assert.deepEqual({ disposed, frames }, { disposed: 0, frames: 0 })
  await assert.rejects(scope.load(definition, definition.layers[0], 0, new AbortController().signal), /retired/)
  held.release()
  held.release()
  assert.deepEqual({ disposed, frames }, { disposed: 1, frames: 2 })
})
test('context disposal during decode releases its late atlas once and cannot produce borrowed frames', async () => {
  const f = fixture(),
    catalog = selected(f)
  let finish!: (value: any) => void,
    disposed = 0,
    frames = 0
  const scope = preparedFactory(
    f.filesHost,
    catalog,
    () =>
      new Promise(resolve => {
        finish = resolve
      }),
  )
  const ready = assert.rejects(scope.ready, /superseded/)
  await new Promise<void>(resolve => setImmediate(resolve))
  scope.dispose()
  finish({
    width: 4,
    height: 3,
    frame() {
      frames++
      assert.fail('late frame')
    },
    dispose() {
      disposed++
    },
  })
  await ready
  assert.deepEqual({ disposed, frames }, { disposed: 1, frames: 0 })
  scope.dispose()
  const fresh = preparedFactory(f.filesHost, catalog, f.decode)
  await fresh.ready
  fresh.dispose()
  assert.equal(f.counts().atlasDisposals, 1)
})
test('a nonselected script load keeps independent original leases and cleanup remains exact once under reentrancy and errors', async () => {
  const f = fixture(),
    catalog = selected(f),
    scope = preparedFactory(f.filesHost, catalog, f.decode)
  await scope.ready
  const old = await scope.load(f.definition, f.layer, 0, new AbortController().signal)
  assert.equal(f.counts().decodeCount, 2)
  old.release()
  assert.equal(f.counts().atlasDisposals, 1)
  scope.dispose()
  assert.equal(f.counts().atlasDisposals, 2)
  let owner: any,
    frames = 0,
    atlases = 0
  owner = preparedFactory(f.filesHost, catalog, async () => ({
    width: 4,
    height: 3,
    frame() {
      return {
        destroyed: false,
        source: { destroyed: false },
        destroy() {
          frames++
          owner.dispose()
          if (frames === 1) throw Error('frame cleanup failure')
        },
      }
    },
    dispose() {
      atlases++
      owner.dispose()
    },
  }))
  await owner.ready
  assert.throws(() => owner.dispose(), /cleanup failed/)
  owner.dispose()
  assert.deepEqual({ frames, atlases }, { frames: 2, atlases: 1 })
})

test('multi-rotation902 retains the original demand loader instead of eagerly retaining sixteen atlases', async () => {
  const f = fixture(),
    directions = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest'],
    first = f.layer.stages[0]!
  f.meta.stageCount = 8
  const bytes = Buffer.from(JSON.stringify(f.meta))
  f.files.set(f.layer.metaPath, bytes)
  f.layer.metaHash = hash(bytes)
  f.layer.stages = directions.map((direction, rotation) =>
    rotation === 0
      ? first
      : {
          rotation,
          palette: 0,
          stagePath: `Gfx/2D/${f.layer.resourcePath}/0/${direction}/Stage.json`,
          stageHash: 'd'.repeat(64),
          texturePath: `Gfx/2D/${f.layer.resourcePath}/0/${direction}/Sprite.png`,
          textureHash: 'e'.repeat(64),
        },
  )
  const catalog = selected(f),
    scope = preparedFactory(f.filesHost, catalog, f.decode)
  await scope.ready
  assert.equal(f.counts().decodeCount, 0, 'even a valid eight-direction catalog performs no eager decode')
  const value = await scope.load(
    catalog.definitions[0],
    catalog.definitions[0].layers[0],
    0,
    new AbortController().signal,
  )
  assert.equal(f.counts().decodeCount, 1)
  value.release()
  scope.dispose()
  assert.deepEqual(f.counts(), { decodeCount: 1, atlasDisposals: 1, frameDisposals: 2 })
})

test('failed preparation of one paired layer releases the successful sibling without a partial retained cache', async () => {
  const f = fixture(),
    catalog = selected(f, true)
  let calls = 0
  const scope = preparedFactory(f.filesHost, catalog, async () => {
    if (++calls === 2) throw Error('paired decode failure')
    return f.decode()
  })
  await assert.rejects(scope.ready, /paired decode failure/)
  scope.dispose()
  assert.equal(calls, 2)
  assert.deepEqual(f.counts(), { decodeCount: 1, atlasDisposals: 1, frameDisposals: 2 })
})
