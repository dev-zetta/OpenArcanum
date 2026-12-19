const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    absWorkingDir: root,
    stdin: {
      contents: `export {default as Controller} from './@openarcanum/agate/src/client/ClientScriptEyeCandy';
    export * from './@openarcanum/agate/src/shared/render/ScriptEyeCandy';
    export * from './@openarcanum/agate/src/client/ClientScriptEyeCandySprites';
    export {Container,Texture} from 'pixi.js';`,
      resolveDir: root,
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(path.join(__dirname, 'script-eye-candy-client.cjs'), module)
  compiled.filename = path.join(__dirname, 'script-eye-candy-client.cjs')
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function catalog(back = true, frameCount = 3, fps = 15) {
  const layer = (kind: string) => {
    const resourcePath = `Original/eye_candy/Owned_${kind}`,
      prefix = `Gfx/2D/${resourcePath}`
    return {
      kind,
      resourcePath,
      sourceHash: '1'.repeat(64),
      metaPath: prefix + '/Meta.json',
      metaHash: '2'.repeat(64),
      stages: [
        {
          rotation: 0,
          palette: 1,
          stagePath: prefix + '/1/North/Stage.json',
          stageHash: '3'.repeat(64),
          texturePath: prefix + '/1/North/Sprite.png',
          textureHash: '4'.repeat(64),
        },
      ],
    }
  }
  return {
    version: 1,
    identity: 'a'.repeat(64),
    definitions: [
      {
        id: 35,
        identity: 'b'.repeat(64),
        scalePercent: 50,
        blend: 'add',
        fps,
        frameCount,
        layers: [layer('fore'), ...(back ? [layer('back')] : [])],
      },
    ],
  }
}
function fixture(options: { back?: boolean; frameCount?: number; fps?: number; deferred?: boolean } = {}) {
  const definition = catalog(options.back ?? true, options.frameCount ?? 3, options.fps ?? 15)
  let current = true,
    actorCurrent = true,
    attached = true,
    releases = 0,
    destroys = 0,
    loads = 0
  let pose = { x: 10, y: 20, depth: 30, scale: 1, visible: true }
  const trace: { kind: string; slot: number; frame: number; pose: unknown; scale: number }[] = [],
    faults: unknown[] = [],
    waiters: (() => void)[] = []
  const allocation = {},
    binding = { allocation, isCurrent: () => actorCurrent, pose: () => pose }
  const controller = new api.Controller({
    epoch: 3,
    mapId: 'Owned',
    mapEpoch: 2,
    isCurrent: () => current,
    actor: () => (attached ? binding : null),
    async load(def, layer) {
      loads++
      if (options.deferred) await new Promise<void>(resolve => waiters.push(resolve))
      return {
        sourceHash: layer.sourceHash,
        frames: Array.from({ length: def.frameCount }, (_, index) => ({
          texture: { destroyed: false, source: { destroyed: false }, index },
          width: 2,
          height: 3,
          hotspot: [1, 2],
        })),
        release() {
          releases++
        },
      }
    },
    create(kind: string, slot: number) {
      return {
        update(frame, p, scale: number) {
          trace.push({ kind, slot, frame: frame.texture.index, pose: { ...p }, scale })
        },
        destroy() {
          destroys++
        },
      }
    },
    fault(error) {
      faults.push(error)
    },
  })
  const state = (time = 0, actors = [{ id: 'actor', incarnation: 'lease-1' }]) => ({
    version: 1,
    catalog: definition,
    animationMs: time,
    actors,
  })
  controller.synchronize(state(), 1)
  const event = (sequence = 1, extras = {}) => ({
    version: 1,
    epoch: 3,
    mapId: 'Owned',
    mapEpoch: 2,
    sequence,
    revision: 1,
    effectId: `effect-${sequence}`,
    definitionId: 35,
    catalogIdentity: definition.identity,
    actorId: 'actor',
    actorIncarnation: 'lease-1',
    rotation: 7,
    beginAnimationMs: 0,
    ...extras,
  })
  return {
    controller,
    event,
    state,
    trace,
    faults,
    waiters,
    counts: () => ({ releases, destroys, loads }),
    pose: next => {
      pose = next
    },
    detach: () => {
      attached = false
    },
    attach: () => {
      attached = true
    },
    retire: () => {
      actorCurrent = false
    },
    stale: () => {
      current = false
    },
  }
}
test('strict catalog/event projection detaches and rejects accessors, unknown fields and unsafe paths', () => {
  const raw = catalog(),
    parsed = api.readScriptEyeCandyCatalog(raw)
  raw.definitions[0]!.scalePercent = 100
  assert.equal(parsed.definitions[0].scalePercent, 50)
  assert.equal(Object.isFrozen(parsed.definitions[0].layers[0].stages), true)
  for (const change of [
    value => {
      value.extra = 1
    },
    value => {
      value.definitions[0].layers[0].resourcePath = 'Original/../secret'
    },
    value => {
      Object.defineProperty(value, 'identity', {
        get() {
          assert.fail('getter called')
        },
      })
    },
    value => {
      delete value.definitions[0].layers[0].stages[0]
    },
  ]) {
    const value = catalog()
    change(value)
    assert.throws(() => api.readScriptEyeCandyCatalog(value), { code: 'INVALID_SCRIPT_EYE_CANDY' })
  }
})
test('source cadence retains the last frame for a complete interval and clears both layers together', async () => {
  const f = fixture()
  f.controller.accept(f.event())
  await f.controller.settled()
  assert.deepEqual(
    f.trace
      .filter(row => row.frame === 0)
      .map(row => row.kind)
      .slice(-2),
    ['fore', 'back'],
  )
  f.controller.advance(131)
  assert.equal(f.controller.snapshot().effects[0].frame, 1)
  f.controller.advance(132)
  assert.equal(f.controller.snapshot().effects[0].frame, 2)
  f.controller.advance(197)
  assert.equal(f.controller.snapshot().effects.length, 1)
  f.controller.advance(198)
  assert.equal(f.controller.snapshot().effects.length, 0)
  assert.deepEqual(f.counts(), { releases: 2, destroys: 2, loads: 2 })
  assert.equal(f.faults.length, 0)
})
test('foreground and background suppliers publish together after the slower layer is ready', {
  timeout: 5000,
}, async () => {
  const f = fixture({ deferred: true })
  f.controller.accept(f.event())
  f.waiters[0]!()
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(f.counts().loads, 2)
  assert.equal(f.trace.length, 0)
  assert.deepEqual(
    f.controller.snapshot().effects[0].slots.map(slot => slot.ready),
    [false, false],
  )
  f.waiters[1]!()
  await f.controller.settled()
  assert.deepEqual(
    f.controller.snapshot().effects[0].slots.map(slot => slot.ready),
    [true, true],
  )
  assert.deepEqual(
    f.trace.map(row => row.kind),
    ['fore', 'back'],
  )
})
test('actor-resolution retirement cannot allocate or resurrect an effect after disposal', () => {
  const f = fixture()
  f.controller.host.actor = () => {
    f.controller.dispose()
    return { allocation: {}, isCurrent: () => true, pose: () => ({ x: 0, y: 0, depth: 0, scale: 1, visible: true }) }
  }
  f.controller.accept(f.event())
  assert.equal(f.controller.snapshot().disposed, true)
  assert.equal(f.controller.snapshot().effects.length, 0)
  assert.equal(f.counts().loads, 0)
})
test('actual selected source lengths use N times floor(1000/fps), not generic looping', async () => {
  for (const [frameCount, fps, duration] of [
    [25, 15, 1650],
    [13, 15, 858],
    [32, 30, 1056],
    [31, 15, 2046],
  ] as const) {
    const f = fixture({ back: false, frameCount, fps })
    f.controller.accept(f.event())
    await f.controller.settled()
    f.controller.advance(duration - 1)
    assert.equal(f.controller.snapshot().effects[0].frame, frameCount - 1)
    f.controller.advance(duration)
    assert.equal(f.controller.snapshot().effects.length, 0)
  }
})
test('seven source foreground slots never evict and released first slot is reused', async () => {
  const f = fixture()
  for (let sequence = 1; sequence <= 8; sequence++) f.controller.accept(f.event(sequence))
  await f.controller.settled()
  assert.deepEqual(
    f.controller.snapshot().effects.map(row => row.slots[0].index),
    [0, 1, 2, 3, 4, 5, 6],
  )
  assert.equal(f.counts().loads, 14)
  f.controller.advance(198)
  f.controller.accept(f.event(9, { beginAnimationMs: 198 }))
  await f.controller.settled()
  assert.equal(f.controller.snapshot().effects[0].slots[0].index, 0)
})
test('captured facing stays fixed while actual actor pose and scale are sampled each update', async () => {
  const f = fixture()
  f.controller.accept(f.event())
  await f.controller.settled()
  f.pose({ x: 200, y: 400, depth: 300, scale: 2, visible: false })
  f.controller.advance(66)
  assert.deepEqual(f.trace.at(-1), {
    kind: 'back',
    slot: 0,
    frame: 1,
    pose: { x: 200, y: 400, depth: 300, scale: 2, visible: false },
    scale: 50,
  })
})
test('future revision waits for its actor snapshot and resource attachment without changing begin clock', async () => {
  const f = fixture()
  f.detach()
  f.controller.accept(f.event(1, { revision: 2 }))
  assert.equal(f.counts().loads, 0)
  f.controller.synchronize(f.state(66), 2)
  assert.equal(f.counts().loads, 0)
  f.attach()
  f.controller.advance(132)
  await f.controller.settled()
  assert.equal(f.controller.snapshot().effects[0].frame, 2)
})
test('expired pending events never allocate late resources', () => {
  const f = fixture()
  f.detach()
  f.controller.accept(f.event())
  f.controller.advance(198)
  f.attach()
  f.controller.advance(199)
  assert.equal(f.controller.snapshot().pending, 0)
  assert.equal(f.counts().loads, 0)
})
test('exact duplicate event is idempotent and conflicting reused sequence faults', async () => {
  const f = fixture()
  assert.equal(f.controller.accept(f.event()), true)
  assert.equal(f.controller.accept(f.event()), false)
  assert.throws(() => f.controller.accept(f.event(1, { rotation: 1 })), /sequence reused/)
  await f.controller.settled()
  assert.equal(f.counts().loads, 2)
})
test('stale epoch/map contexts and removed incarnation cannot attach effects to a reused public ID', async () => {
  const f = fixture()
  for (const extra of [{ epoch: 2 }, { mapId: 'Other' }, { mapEpoch: 1 }])
    assert.equal(f.controller.accept(f.event(1, extra)), false)
  f.controller.accept(f.event())
  await f.controller.settled()
  f.controller.synchronize(f.state(0, [{ id: 'actor', incarnation: 'lease-2' }]), 2)
  assert.equal(f.controller.snapshot().effects.length, 0)
  assert.equal(f.counts().releases, 2)
})
test('late asynchronous load after disposal is released without creating a sprite or reviving slots', {
  timeout: 5000,
}, async () => {
  const f = fixture({ deferred: true })
  f.controller.accept(f.event())
  f.controller.dispose()
  assert.equal(f.waiters.length, 2)
  for (const release of f.waiters.splice(0)) release()
  await f.controller.settled()
  assert.deepEqual(f.counts(), { loads: 2, releases: 2, destroys: 0 })
  assert.equal(f.trace.length, 0)
  assert.equal(f.faults.length, 0)
  assert.equal(f.controller.snapshot().disposed, true)
  assert.equal(f.controller.snapshot().effects.length, 0)
})
test('late resource cleanup failure remains on its retired controller and cannot fault a replacement host', {
  timeout: 5000,
}, async t => {
  const f = fixture({ deferred: true }),
    original = f.controller.host.load
  f.controller.host.load = async (...args) => {
    const loaded = await original(...args)
    return {
      ...loaded,
      release() {
        loaded.release()
        throw new Error('owned release failed')
      },
    }
  }
  f.controller.accept(f.event())
  f.controller.dispose()
  const replacement = fixture()
  t.after(() => replacement.controller.dispose())
  replacement.controller.accept(replacement.event())
  assert.equal(f.waiters.length, 2)
  for (const release of f.waiters.splice(0)) release()
  await Promise.all([f.controller.settled(), replacement.controller.settled()])
  assert.deepEqual(f.counts(), { loads: 2, releases: 2, destroys: 0 })
  assert.match(f.controller.snapshot().error, /late-resource cleanup failed/)
  assert.equal(f.faults.length, 0)
  assert.equal(f.trace.length, 0)
  assert.equal(f.controller.snapshot().effects.length, 0)
  assert.equal(replacement.faults.length, 0)
  assert.equal(replacement.controller.snapshot().error, null)
  assert.deepEqual(
    replacement.trace.map(row => row.kind),
    ['fore', 'back'],
  )
})
test('lease expiry during decode releases its completed bytes and cancels the paired layer', {
  timeout: 5000,
}, async () => {
  const f = fixture({ deferred: true })
  f.controller.accept(f.event())
  f.retire()
  assert.equal(f.waiters.length, 2)
  for (const release of f.waiters.splice(0)) release()
  await f.controller.settled()
  assert.deepEqual(f.counts(), { loads: 2, releases: 2, destroys: 0 })
  assert.equal(f.controller.snapshot().effects.length, 0)
  assert.equal(f.trace.length, 0)
  assert.equal(f.faults.length, 0)
})
test('catalog identity reuse with changed geometry is rejected even with later revisions', () => {
  const f = fixture(),
    next = f.state()
  next.catalog.definitions[0]!.frameCount = 20
  assert.throws(() => f.controller.synchronize(next, 2), /catalog changed/)
})
test('real Pixi overlay groups are ADD, noninteractive and destroy only their own display objects', () => {
  const parent = new api.Container(),
    groups = api.createScriptEyeCandySpriteGroups(parent),
    texture = api.Texture.EMPTY
  const drawable = groups.create('fore', 2)
  drawable.update(
    { texture, width: 1, height: 1, hotspot: [2, -3] },
    { x: 100, y: 200, depth: 10, scale: 2, visible: true },
    50,
  )
  const sprite = groups.fore.children[0]
  assert.deepEqual(
    {
      x: sprite.x,
      y: sprite.y,
      scale: sprite.scale.x,
      z: sprite.zIndex,
      event: sprite.eventMode,
      blend: sprite.blendMode,
    },
    { x: 98, y: 203, scale: 1, z: 84, event: 'none', blend: 'add' },
  )
  assert.equal(groups.back.zIndex < groups.fore.zIndex, true)
  drawable.destroy()
  groups.dispose()
  groups.dispose()
  assert.equal(texture.destroyed, false)
  assert.equal(parent.children.length, 0)
})
test('source geometry combines integer percentages then rounds F32 dimensions and negative hotspots independently', () => {
  const pose = { x: 100.25, y: 200.5, depth: 0, scale: 1, visible: true }
  assert.deepEqual(api.scriptEyeCandyFrameGeometry({ width: 7, height: 5, hotspot: [-7, -5] }, pose, 50), {
    x: 104.25,
    y: 202.5,
    width: 4,
    height: 2,
  })
  // 99*50/100 truncates to49 before the F32 multiplication, not49.5%.
  assert.deepEqual(
    api.scriptEyeCandyFrameGeometry({ width: 101, height: 101, hotspot: [-1, 1] }, { ...pose, scale: 0.99 }, 50),
    { x: 100.25, y: 200.5, width: 49, height: 49 },
  )
  assert.throws(
    () => api.scriptEyeCandyFrameGeometry({ width: 7, height: 5, hotspot: [0, 0] }, { ...pose, scale: 0.333 }, 50),
    /source geometry/,
  )
})
test('real Pixi attachment reentrancy cannot return a resurrected retired drawable', () => {
  const parent = new api.Container(),
    groups = api.createScriptEyeCandySpriteGroups(parent)
  groups.fore.on('childAdded', () => groups.dispose())
  assert.throws(() => groups.create('fore', 0), /superseded/)
  assert.equal(groups.disposed, true)
})
