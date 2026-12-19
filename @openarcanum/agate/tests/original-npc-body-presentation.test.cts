// SPDX-License-Identifier: GPL-3.0-or-later
// Real Manager/Scene/Sprite/Pixi and owned atlas providers. Captured Source wire
// bodies exercise async acquisition; no Source/queue authority or GPU parity claim.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const fs = require('node:fs/promises') as typeof import('node:fs/promises'),
  os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let runtime: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: [
          "export {snapshotNpcs} from './client/ClientNpcTypes'",
          "export {readOriginalNpcBodyPose,originalNpcBodySelection} from './shared/render/OriginalNpcBodyPose'",
          "export {snapshotVisual} from './client/SpriteVisual'",
          "export {prepareOriginalNpcBodyClips} from './client/OriginalNpcBodyPresentation'",
          "export {default as ClientEngine} from './client/ClientEngine'",
          "export {default as Manager} from './shared/entity/Manager'",
          "export {default as AssetLoader} from './shared/assets/AssetLoader'",
          "export {default as Scene} from './client/Scene';export {default as Sprite} from './client/Sprite';export {default as Isometric} from './client/isometric/Isometric';export {default as Camera} from './client/isometric/Camera';export {default as Spritesheet} from './client/isometric/Spritesheet';export * as PIXI from 'pixi.js'",
        ].join('\n'),
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'original-npc-body-presentation.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  runtime = compiled.exports
})
const ID = 'Owned/Sector/0/0/Npc/healer.json',
  identity = 'a'.repeat(64),
  mutable = (31 << 6) | (7 << 11) | (31 << 14)
function body(frame = 0, action = 12, rotation = 3) {
  return {
    version: 1,
    profile: 'source-npc17102-healing-body-v1',
    contentIdentity: identity,
    currentAid: ((0xd0102010 & ~mutable) | (action << 6) | (rotation << 11) | (frame << 14)) >>> 0,
    screenOffset: [0, 0],
    frameCount: action === 0 ? 1 : 9,
    actionFrame: action === 0 ? 0 : 8,
  }
}
const wire = (value = body()) => ({ id: ID, location: [2, 2], movement: null, sourcePose: null, sourceBody: value })
function deferred() {
  let resolve!: () => void, reject!: (error: Error) => void
  const promise = new Promise<void>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}
const flush = async () => {
  for (let i = 0; i < 30; i++) await Promise.resolve()
}
async function fixture(t: import('node:test').TestContext) {
  const previous = {
      AGate: Object.getOwnPropertyDescriptor(globalThis, 'AGate'),
      lll: Object.getOwnPropertyDescriptor(globalThis, 'lll'),
      lle: Object.getOwnPropertyDescriptor(globalThis, 'lle'),
    },
    directory = await fs.mkdtemp(path.join(os.tmpdir(), 'native-body-owned-atlas-')),
    paths = {
      Stand: 'UniqueNpc/HumanTownsperson/None/Unarmed/Stand',
      Pickpocket: 'UniqueNpc/HumanTownsperson/None/Unarmed/Pickpocket',
    },
    dirs = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest']
  Object.defineProperty(globalThis, 'AGate', {
    configurable: true,
    value: {
      getDataPath: (name: string) => path.join(directory, name),
      getAppPath: (name: string) => (path.isAbsolute(name) ? name : path.join(directory, name)),
      Const: { Sprite: { DefaultExt: 'png' } },
    },
  })
  Object.defineProperty(globalThis, 'lll', { configurable: true, value: () => {} })
  Object.defineProperty(globalThis, 'lle', { configurable: true, value: () => {} })
  const errors: Error[] = [],
    client = Object.create(runtime.ClientEngine.prototype),
    loader = new runtime.AssetLoader(),
    game: any = { events: new EventEmitter(), options: { headless: true, standaloneMode: true }, assetLoader: loader },
    manager = new runtime.Manager(game),
    root = new runtime.PIXI.Container(),
    group = new runtime.PIXI.Container(),
    map: any = {
      id: 'Owned',
      getTile: () => ({ outdoor: true }),
      moveEntity() {},
      objectGroup: group,
      rootGroup: root,
    },
    world: any = { events: game.events, entityManager: manager, maps: new Map([['Owned', map]]) }
  root.addChild(group)
  game.world = world
  map.world = world
  const document = {
    Base: { type: 'Npc', prototype: 17102, location: [2, 2], offset: [0, 0], flags: [] },
    Critter: {},
    Npc: {},
    Visual: {
      classes: {
        current: {
          type: 'UniqueNpc',
          artIdentityVersion: 1,
          rawId: 0xd0102010,
          name: 'HumanTownsperson',
          shield: 'None',
          weapon: 'Unarmed',
          animation: 'Stand',
          stage: 'South',
          frame: 0,
          variant: 1,
        },
      },
      render: { flags: [], scale: 100, alpha: 255 },
    },
  }
  await fs.writeFile(path.join(directory, 'owned-healer'), JSON.stringify(document))
  const textures: any[] = [],
    sources: any[] = [],
    keys: string[] = [],
    requests: string[] = [],
    pending = new Set<ReturnType<typeof deferred>>()
  let held: { suffix: string; gate: ReturnType<typeof deferred> } | undefined
  for (const [animation, frames, fps, trigger] of [
    ['Stand', 1, 6, 0],
    ['Pickpocket', 9, 7, 8],
  ] as const) {
    const clip = path.join(directory, 'Gfx/2D', paths[animation])
    await fs.mkdir(clip, { recursive: true })
    await fs.writeFile(
      path.join(clip, 'Meta.json'),
      JSON.stringify({
        frameRate: fps,
        triggerFrame: trigger,
        animated: frames > 1,
        imageExtension: 'png',
        paletteSlots: [0, 1, 2, 3],
        stageCount: 8,
        sourceFlags: 0,
      }),
    )
    const source = new runtime.PIXI.TextureSource({
      resource: { width: frames * 4, height: 4, pixels: new Uint8ClampedArray(frames * 64) },
      width: frames * 4,
      height: 4,
    })
    sources.push(source)
    for (const direction of dirs) {
      await fs.mkdir(path.join(clip, '1', direction), { recursive: true })
      const key = paths[animation] + '/1/' + direction,
        entries: any = {}
      for (let frame = 0; frame < frames; frame++)
        entries[key + '/' + frame] = { frame: { x: frame * 4, y: 0, w: 4, h: 4 }, trimmed: false }
      const sheet = new runtime.Spritesheet(source, { frames: entries })
      textures.push(...Object.values(sheet.textures))
      keys.push(...Object.keys(entries))
      loader.loadedAssets.set(key, { key, type: 'atlas', spritesheet: sheet })
    }
  }
  const actualJson = loader.loadJsonFile,
    actualDirs = loader.findDirs,
    actualAsset = loader.loadAsset,
    providerCalls: { provider: string; path: string }[] = []
  let blocked = false
  const provider = (name: string, file: string) => {
    providerCalls.push({ provider: name, path: file })
    if (blocked) throw new Error('Hot prepared clip invoked provider ' + name)
  }
  loader.loadJsonFile = async function (file: string) {
    provider('json', file)
    if (file.endsWith('/Meta.json')) requests.push(file)
    if (held && file.endsWith(held.suffix)) {
      const item = held
      held = undefined
      await item.gate.promise
      pending.delete(item.gate)
    }
    return actualJson.call(this, file)
  }
  loader.findDirs = function (file: string, ...args: unknown[]) {
    provider('dirs', file)
    return actualDirs.call(this, file, ...args)
  }
  loader.loadAsset = function (descriptor: any, ...args: unknown[]) {
    provider('atlas', String(descriptor.key))
    return actualAsset.call(this, descriptor, ...args)
  }
  await manager.loadPrototype('17102', 'owned-healer')
  const entity = await manager.newEntity('owned-healer-instance', { Base: { prototype: 17102, location: [2, 2] } })
  entity.sourcePath = ID
  entity.map = map
  const visual = entity.visual.classes.current,
    calls: any[] = [],
    frames: number[] = [],
    updates: number[] = [],
    positions: number[][] = []
  client.gameEngine = game
  client.world = world
  client.options = {}
  client.ready = true
  client.stopped = false
  client.map = map
  client.mapGeneration = 0
  client.npcVisualEpoch = 0
  client.authorityState = { pause: { paused: false } }
  client.authorityReceivedAt = performance.now()
  const scene = new runtime.Scene(client)
  client.scene = scene
  const camera = new runtime.Camera()
  Object.assign(camera, { x: 0, y: 0, width: 800, height: 600 })
  scene.camera = camera
  scene.isometric = new runtime.Isometric(scene)
  scene.renderer = { stop() {} }
  scene.roofLayer = { isInteriorVisible: () => true }
  for (const key of ['npcPoses', 'npcEntities', 'npcDirections', 'npcSpriteLoads', 'scriptSpriteLoads'])
    client[key] = new Map()
  client.onRuntimeError = (error: Error) => errors.push(error)
  const sprite = new runtime.Sprite(scene)
  sprite.setData(entity)
  visual.sprite = sprite
  await sprite.load(visual)
  group.addChild(sprite.iso)
  sprite.iso.offset = { x: 4, y: -2 }
  const change = sprite.change,
    setFrame = sprite.setFrame,
    setPosition = sprite.setPosition,
    update = sprite.update
  sprite.change = async function (selected: any) {
    calls.push(runtime.snapshotVisual(selected))
    return change.call(this, selected)
  }
  sprite.setFrame = function (frame: number) {
    frames.push(frame)
    return setFrame.call(this, frame)
  }
  sprite.setPosition = function (x: number, y: number) {
    positions.push([x, y])
    return setPosition.call(this, x, y)
  }
  sprite.update = function (ms: number) {
    updates.push(ms)
    return update.call(this, ms)
  }
  t.after(async () => {
    try {
      for (const gate of pending) gate.resolve()
      if (!client.stopped) client.stop()
      await flush()
    } finally {
      if (!sprite.iso.destroyed) sprite.iso.destroy({ children: true })
      for (const e of [...manager.entities.values()]) manager.removeEntity(e)
      game.events.removeAllListeners()
      loader.loadedAssets.clear()
      loader.pendingAssets.clear()
      root.destroy({ children: true })
      for (const texture of textures) texture.destroy(false)
      for (const source of sources) source.destroy()
      for (const key of keys) runtime.PIXI.Cache.remove(key)
      for (const [name, descriptor] of Object.entries(previous))
        if (descriptor) Object.defineProperty(globalThis, name, descriptor)
        else Reflect.deleteProperty(globalThis, name)
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  const apply = (value = body()) => client.applyNpcPoses(runtime.snapshotNpcs([wire(value)]), new Map([[ID, entity]]))
  const holdMeta = (animation: 'Stand' | 'Pickpocket') => {
    const gate = deferred()
    pending.add(gate)
    held = { suffix: paths[animation] + '/Meta.json', gate }
    return gate
  }
  const hideRotation = async (animation: 'Stand' | 'Pickpocket', direction: string) => {
    const from = path.join(directory, 'Gfx/2D', paths[animation], '1', direction),
      to = path.join(directory, 'Gfx/2D', paths[animation], 'held-' + direction)
    await fs.rename(from, to)
    return () => fs.rename(to, from)
  }
  const replaceSheet = (animation: 'Stand' | 'Pickpocket', direction: string) => {
    const key = paths[animation] + '/1/' + direction,
      old = loader.loadedAssets.get(key)
    assert.ok(old?.spritesheet)
    const sheet = new runtime.Spritesheet(old.spritesheet.baseTexture, old.spritesheet.data)
    textures.push(...Object.values(sheet.textures))
    loader.loadedAssets.set(key, { ...old, spritesheet: sheet })
    return sheet
  }
  assert.equal(manager.captureEntityAllocation(entity).isCurrent(), true)
  return {
    client,
    entity,
    visual,
    sprite,
    calls,
    frames,
    updates,
    positions,
    errors,
    apply,
    manager,
    requests,
    holdMeta,
    hideRotation,
    providerCalls,
    blockProviders: (value: boolean) => {
      blocked = value
    },
    replaceSheet,
  }
}

test('native body wire copies exact committed frames and rejects foreign words conflicting movement and private queue fields', () => {
  const raw = wire(body(7)),
    [row] = runtime.snapshotNpcs([raw])
  raw.sourceBody.screenOffset[0] = 99
  raw.sourceBody.currentAid = 0
  assert.deepEqual(row.sourceBody.screenOffset, [0, 0])
  assert.equal(runtime.originalNpcBodySelection(row.sourceBody).frame, 7)
  assert.equal(Object.isFrozen(row.sourceBody), true)
  for (const bad of [
    { ...body(), currentAid: 0x28103010 },
    { ...body(), currentAid: 0xd0102011 },
    { ...body(8), frameCount: 8 },
    { ...body(), goal: 33 },
    { ...body(), contentIdentity: 'bad' },
  ])
    assert.throws(() => runtime.snapshotNpcs([wire(bad)]), /NPC body pose/)
  assert.throws(
    () => runtime.snapshotNpcs([{ ...wire(), sourcePose: { screenOffset: [0, 0], direction: 3, animation: null } }]),
    /conflicting body/,
  )
  assert.throws(
    () =>
      runtime.snapshotNpcs([
        { ...wire(), movement: { from: [2, 2], to: [3, 2], elapsedMs: 0, durationMs: 100, mode: 'walk' } },
      ]),
    /conflicting body/,
  )
  let invoked = false
  const accessor: any = { ...body() }
  Object.defineProperty(accessor, 'currentAid', {
    get() {
      invoked = true
      throw Error('not invoked')
    },
  })
  assert.throws(() => runtime.readOriginalNpcBodyPose(accessor), /NPC body pose/)
  assert.equal(invoked, false)
})
test('native body playback changes detached UniqueNpc clips and displays server frames without extrapolating while idle or paused', async t => {
  const f = await fixture(t),
    source = runtime.snapshotVisual(f.visual)
  f.apply(body(5))
  await f.client.npcVisualReady
  assert.equal(f.calls.length, 1)
  assert.equal(f.calls[0].animation, 'Pickpocket')
  assert.equal(f.calls[0].variant, 1)
  assert.equal(
    f.calls[0].authoritativeBodyContentIdentity,
    identity,
    'renderer descriptor capture retains the content cache identity',
  )
  f.apply(body(8, 12, 6))
  await f.client.npcVisualReady
  f.client.updateNpcPresentation(60000)
  assert.equal(f.calls.length, 1, 'new frame/rotation reuses the loaded clip')
  assert.equal(f.sprite.stage, 'West')
  assert.equal(f.frames.at(-1), 8)
  assert.deepEqual(f.updates, [])
  assert.deepEqual(f.positions.at(-1), [80, 84], 'native offset replaces the authored hotspot offset exactly once')
  f.client.authorityState.pause.paused = true
  f.client.updateNpcPresentation(60000)
  assert.equal(f.frames.at(-1), 8)
  assert.deepEqual(f.updates, [])
  f.apply(body(0, 0))
  await f.client.npcVisualReady
  assert.deepEqual(
    f.calls.map(r => r.animation),
    ['Pickpocket', 'Stand'],
  )
  assert.equal(f.frames.at(-1), 0)
  assert.deepEqual(runtime.snapshotVisual(f.visual), source)
  assert.deepEqual(f.errors, [])
})
test('pending native clip loads consume the newest frame and epoch and teardown reject obsolete presentation work', async t => {
  const f = await fixture(t),
    gate = deferred(),
    original = f.sprite.change
  let first = true
  f.sprite.change = async (selected: any) => {
    if (first) {
      first = false
      await gate.promise
    }
    await original.call(f.sprite, selected)
  }
  f.apply(body(2))
  f.apply(body(8, 12, 1))
  f.client.npcVisualEpoch++
  f.apply(body(0, 0, 5))
  gate.resolve()
  await f.client.npcVisualReady
  assert.equal(f.sprite.meta.animation, 'Stand')
  assert.equal(f.sprite.stage, 'SouthWest')
  assert.equal(f.frames.at(-1), 0)
  assert.deepEqual(f.errors, [])
  const late = deferred()
  let reached = false
  f.sprite.change = async () => {
    reached = true
    await late.promise
  }
  f.apply(body(1))
  const pending = f.client.npcVisualReady
  await until(() => reached)
  f.client.stop()
  late.reject(Error('obsolete owned clip'))
  await pending
  assert.deepEqual(f.errors, [])
  assert.equal(f.client.npcSpriteLoads.size, 0)
  assert.equal(Object.hasOwn(f.entity, 'authoritativeNpc'), false)
})
test('body admission refuses an unrelated loaded NPC before map mutation and checks loaded frame metadata', async t => {
  const f = await fixture(t),
    at = [f.entity.base.location.x, f.entity.base.location.y],
    descriptor = Object.getOwnPropertyDescriptor(f.visual, 'rawId')
  Object.defineProperty(f.visual, 'rawId', { value: 0xd0102011, writable: true, configurable: true, enumerable: true })
  try {
    assert.throws(
      () => f.client.applyNpcPoses(runtime.snapshotNpcs([{ ...wire(), location: [9, 9] }]), new Map([[ID, f.entity]])),
      /Source17102 artwork/,
    )
  } finally {
    if (descriptor) Object.defineProperty(f.visual, 'rawId', descriptor)
    else delete f.visual.rawId
  }
  assert.deepEqual([f.entity.base.location.x, f.entity.base.location.y], at)
  assert.equal(f.calls.length, 0)
  f.apply(body(2))
  await f.client.npcVisualReady
  assert.throws(() => f.apply({ ...body(2), frameCount: 10 }), /metadata differs/)
})

// Exact body projections observed from the genuine Native4 Source Server:
// native-owner-healing4-report.json drawObservation.frames (content08059a3b).
const recordedBodies = [
  {
    version: 1,
    profile: 'source-npc17102-healing-body-v1',
    contentIdentity: '08059a3b855ab8512e59171e20eb346c17a02fa679921e8a7946c9c150faa897',
    currentAid: 3490715664,
    screenOffset: [0, 0],
    frameCount: 1,
    actionFrame: 0,
  },
  {
    version: 1,
    profile: 'source-npc17102-healing-body-v1',
    contentIdentity: '08059a3b855ab8512e59171e20eb346c17a02fa679921e8a7946c9c150faa897',
    currentAid: 3490716432,
    screenOffset: [0, 0],
    frameCount: 9,
    actionFrame: 8,
  },
  {
    version: 1,
    profile: 'source-npc17102-healing-body-v1',
    contentIdentity: '08059a3b855ab8512e59171e20eb346c17a02fa679921e8a7946c9c150faa897',
    currentAid: 3490732816,
    screenOffset: [0, 0],
    frameCount: 9,
    actionFrame: 8,
  },
  {
    version: 1,
    profile: 'source-npc17102-healing-body-v1',
    contentIdentity: '08059a3b855ab8512e59171e20eb346c17a02fa679921e8a7946c9c150faa897',
    currentAid: 3490847504,
    screenOffset: [0, 0],
    frameCount: 9,
    actionFrame: 8,
  },
]
async function until(predicate: () => boolean) {
  for (let n = 0; n < 50 && !predicate(); n++) await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(predicate(), true, 'actual provider boundary was reached')
}
test('real Sprite body readiness joins both declared clips once and consumes the latest captured frame after delayed acquisition', async t => {
  const f = await fixture(t),
    source = runtime.snapshotVisual(f.visual),
    gate = f.holdMeta('Pickpocket')
  f.apply(structuredClone(recordedBodies[0]))
  const pending = f.client.npcVisualReady
  await until(() => f.requests.some(p => p.endsWith('/Pickpocket/Meta.json')))
  let done = false
  pending.then(() => {
    done = true
  })
  await flush()
  assert.equal(done, false)
  assert.equal(f.sprite.artworkReady, true, 'current shown Stand is not replaced by asset preparation')
  assert.equal(f.sprite.meta.animation, 'Stand')
  assert.deepEqual(runtime.snapshotVisual(f.visual), source)
  f.apply(structuredClone(recordedBodies[1]))
  f.apply(structuredClone(recordedBodies[2]))
  f.apply(structuredClone(recordedBodies[3]))
  await flush()
  assert.equal(
    f.requests.filter(p => p.endsWith('/Pickpocket/Meta.json')).length,
    1,
    'captured frame/rawId changes must not restart preparation',
  )
  gate.resolve()
  await f.client.npcVisualReady
  assert.equal(f.sprite.artworkReady, true)
  assert.equal(f.sprite.path, 'UniqueNpc/HumanTownsperson/None/Unarmed/Pickpocket')
  assert.equal(f.sprite.frame, 8)
  assert.equal(f.sprite.totalFrames, 9)
  assert.equal(f.sprite.triggerFrame, 8)
  assert.equal(f.calls.length, 1)
  assert.deepEqual(f.errors, [])
  assert.deepEqual(runtime.snapshotVisual(f.visual), source)
  f.client.authorityState.pause.paused = true
  f.client.updateNpcPresentation(60000)
  assert.equal(f.sprite.frame, 8)
  assert.deepEqual(f.updates, [])
  const acquired = f.providerCalls.length
  f.blockProviders(true)
  f.apply(structuredClone(recordedBodies[0]))
  await f.client.npcVisualReady
  assert.equal(f.sprite.path, 'UniqueNpc/HumanTownsperson/None/Unarmed/Stand')
  assert.equal(f.sprite.frame, 0)
  f.apply(structuredClone(recordedBodies[2]))
  await f.client.npcVisualReady
  assert.equal(f.sprite.path, 'UniqueNpc/HumanTownsperson/None/Unarmed/Pickpocket')
  assert.equal(f.sprite.frame, 1)
  assert.equal(f.sprite.meta.rawId, recordedBodies[2].currentAid)
  f.apply(structuredClone(recordedBodies[3]))
  await f.client.npcVisualReady
  assert.equal(f.sprite.frame, 8)
  assert.equal(
    f.providerCalls.length,
    acquired,
    'prepared switches and committed frames use no JSON directory or atlas provider',
  )
  assert.deepEqual(f.errors, [])
})
test('real Sprite preparation refuses failed metadata incomplete directions and stale selectors with genuine retries', async t => {
  const f = await fixture(t),
    restoreRotation = await f.hideRotation('Pickpocket', 'NorthEast'),
    gate = f.holdMeta('Pickpocket')
  f.apply(structuredClone(recordedBodies[0]))
  const pending = f.client.npcVisualReady
  await until(() => f.requests.some(p => p.endsWith('/Pickpocket/Meta.json')))
  const failure = new Error('owned actual metadata failure')
  gate.reject(failure)
  await assert.rejects(pending, error => error === failure)
  assert.equal(f.sprite.meta.animation, 'Stand')
  assert.equal(f.calls.length, 0)
  f.apply(structuredClone(recordedBodies[3]))
  await assert.rejects(f.client.npcVisualReady, /all eight captured directions/)
  assert.equal(f.calls.length, 0)
  await restoreRotation()
  f.apply(structuredClone(recordedBodies[3]))
  await f.client.npcVisualReady
  assert.equal(f.sprite.artworkReady, true)
  assert.equal(f.sprite.frame, 8)
  assert.equal(f.calls.length, 1)
  assert.equal(
    f.errors.some(error => error === failure),
    true,
  )
  const descriptor = Object.getOwnPropertyDescriptor(f.visual, 'rawId'),
    lease = f.manager.captureEntityAllocation(f.entity),
    cached = runtime.prepareOriginalNpcBodyClips(
      f.entity,
      runtime.readOriginalNpcBodyPose(structuredClone(recordedBodies[2])),
      f.sprite,
      () => lease.isCurrent() && f.entity.map === f.client.map && !f.client.stopped,
    )
  Object.defineProperty(f.visual, 'rawId', { value: 0xd0102011, writable: true, configurable: true, enumerable: true })
  try {
    await assert.rejects(cached, /Source17102 artwork/)
  } finally {
    if (descriptor) Object.defineProperty(f.visual, 'rawId', descriptor)
    else Reflect.deleteProperty(f.visual, 'rawId')
  }
  assert.equal(f.sprite.frame, 8, 'cache await must close current Source selectors without changing the shown frame')
  f.apply(structuredClone(recordedBodies[2]))
  await f.client.npcVisualReady
  assert.equal(f.sprite.frame, 1)
  const count = f.requests.length,
    direction = f.sprite.stage,
    sheet = f.replaceSheet('Pickpocket', direction)
  f.apply(structuredClone(recordedBodies[0]))
  await f.client.npcVisualReady
  assert.equal(f.requests.length, count + 2, 'actual sheet identity replacement must reacquire both real clip plans')
  const reacquired = f.providerCalls.length
  f.blockProviders(true)
  f.apply(structuredClone(recordedBodies[2]))
  await f.client.npcVisualReady
  assert.equal(f.sprite.spritesheet === sheet, true, 'bind uses the replacement real canonical sheet')
  assert.equal(f.sprite.frame, 1)
  assert.equal(f.providerCalls.length, reacquired)
})
test('actual Manager retirement during body clip acquisition cannot install or attach obsolete native presentation', async t => {
  const f = await fixture(t),
    gate = f.holdMeta('Pickpocket')
  f.apply(structuredClone(recordedBodies[0]))
  const pending = f.client.npcVisualReady
  await until(() => f.requests.some(p => p.endsWith('/Pickpocket/Meta.json')))
  const lease = f.manager.captureEntityAllocation(f.entity)
  f.manager.removeEntity(f.entity)
  assert.equal(lease.isCurrent(), false)
  gate.resolve()
  await pending
  assert.equal(f.calls.length, 0)
  assert.equal(f.client.npcSpriteLoads.size, 0)
  assert.deepEqual(f.errors, [])
})
