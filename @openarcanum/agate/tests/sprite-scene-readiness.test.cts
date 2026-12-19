// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine Manager/Scene/Sprite/Pixi with owned delayed atlas metadata. No retail
// data, Server role, gameplay native proof or GPU pixel claim is manufactured.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: any,
  serial = 0
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as Scene} from './client/Scene';export {default as Sprite} from './client/Sprite';export {default as ClientEngine} from './client/ClientEngine';export {default as Manager} from './shared/entity/Manager';export {default as Isometric} from './client/isometric/Isometric';export {default as Camera} from './client/isometric/Camera';export {default as Spritesheet} from './client/isometric/Spritesheet';export * as PIXI from 'pixi.js';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      loader: 'ts',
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
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const flush = async () => {
  for (let i = 0; i < 30; i++) await Promise.resolve()
}
function observed<T>(promise: Promise<T>) {
  const state: { done: boolean; error?: unknown } = { done: false }
  const handled = promise.then(
    value => {
      state.done = true
      return value
    },
    error => {
      state.done = true
      state.error = error
      throw error
    },
  )
  handled.catch(() => {})
  return { state, promise: handled }
}
async function fixture() {
  const previous = {
    AGate: Object.getOwnPropertyDescriptor(globalThis, 'AGate'),
    lll: Object.getOwnPropertyDescriptor(globalThis, 'lll'),
    lle: Object.getOwnPropertyDescriptor(globalThis, 'lle'),
  }
  Object.defineProperty(globalThis, 'AGate', {
    configurable: true,
    value: {
      getDataPath: (name: string) => name,
      getAppPath: (name: string) => name,
      Const: { Sprite: { DefaultExt: 'png' } },
    },
  })
  Object.defineProperty(globalThis, 'lll', { configurable: true, value: () => {} })
  Object.defineProperty(globalThis, 'lle', { configurable: true, value: () => {} })
  const events = new EventEmitter(),
    requests: { path: string; resolve: (value?: unknown) => void; reject: (error: unknown) => void }[] = [],
    source = new api.PIXI.TextureSource({
      resource: { width: 4, height: 4, pixels: new Uint8ClampedArray(64) },
      width: 4,
      height: 4,
    }),
    key = 'owned-readiness-' + ++serial,
    sheet = new api.Spritesheet(source, {
      frames: { [key + '/0']: { frame: { x: 0, y: 0, w: 4, h: 4 }, trimmed: false } },
    }),
    document = {
      Base: { type: 'Npc', prototype: 990002, location: [1, 2], offset: [0, 0], flags: [] },
      Critter: {},
      Npc: {},
      Visual: {
        classes: {
          current: {
            type: 'Critter',
            race: 'Human',
            gender: 'Male',
            armor: 'Underwear',
            shield: 'None',
            weapon: 'Unarmed',
            animation: 'Stand',
            stage: 'SouthEast',
            frame: 0,
          },
        },
        render: { flags: [], alpha: 255, scale: 100 },
      },
    }
  const loader = {
    async loadJsonFile(file: string) {
      if (file === 'owned-prototype') return structuredClone(document)
      if (file.endsWith('/Meta.json'))
        return new Promise((yes, no) =>
          requests.push({
            path: file,
            resolve: value => yes(value ?? { frameRate: 0, animated: false, imageExtension: 'png' }),
            reject: no,
          }),
        )
      throw new Error('Unexpected owned JSON ' + file)
    },
    async findDirs() {
      return new Map([
        ['North', new Map()],
        ['SouthEast', new Map()],
      ])
    },
    getCachedAsset() {
      return { spritesheet: sheet }
    },
  }
  const game: any = { events, options: { headless: true, standaloneMode: true }, assetLoader: loader },
    manager = new api.Manager(game)
  await manager.loadPrototype('990002', 'owned-prototype')
  const entity = await manager.newEntity('owned-npc', { Base: { prototype: 990002 } })
  entity.sourcePath = 'Owned/Npc/owned-npc.json'
  const root = new api.PIXI.Container(),
    targetA = new api.PIXI.Container(),
    targetB = new api.PIXI.Container()
  root.addChild(targetA, targetB)
  const map: any = { id: 'Owned', objectGroup: targetA, rootGroup: root },
    world: any = { events, entityManager: manager, maps: new Map([['Owned', map]]) }
  map.world = world
  entity.map = map
  game.world = world
  const client = Object.create(api.ClientEngine.prototype),
    errors: unknown[] = []
  Object.assign(client, {
    gameEngine: game,
    options: game.options,
    world,
    map,
    stopped: false,
    ready: true,
    npcSpriteLoads: new Map(),
    npcEntities: new Map([[entity.sourcePath, entity]]),
    npcPoses: new Map([
      [entity.sourcePath, { id: entity.sourcePath, location: [1, 2], movement: null, sourcePose: null }],
    ]),
    npcDirections: new Map([[entity.sourcePath, 'North']]),
    npcVisualEpoch: 1,
    authorityState: { pause: { paused: false } },
    onRuntimeError: (error: unknown) => errors.push(error),
  })
  const scene = new api.Scene(client)
  client.scene = scene
  const camera = new api.Camera()
  Object.assign(camera, { x: 0, y: 0, width: 800, height: 600 })
  scene.camera = camera
  scene.isometric = new api.Isometric(scene)
  const sprites: any[] = []
  const remember = () => {
    const sprite = entity.visual?.classes.current?.sprite
    if (sprite && !sprites.includes(sprite)) sprites.push(sprite)
    return sprite
  }
  async function dispose() {
    client.stopped = true
    for (const request of requests.splice(0)) request.resolve()
    await flush()
    for (const sprite of sprites) if (!sprite.iso.destroyed) sprite.iso.destroy({ children: true })
    for (const actor of [...manager.entities.values()]) manager.removeEntity(actor)
    root.destroy({ children: true })
    for (const texture of Object.values(sheet.textures) as any[]) texture.destroy(false)
    source.destroy()
    api.PIXI.Cache.remove(key + '/0')
    events.removeAllListeners()
    for (const [name, descriptor] of Object.entries(previous))
      if (descriptor) Object.defineProperty(globalThis, name, descriptor)
      else Reflect.deleteProperty(globalThis, name)
  }
  return { client, scene, manager, entity, map, targetA, targetB, root, requests, errors, remember, dispose }
}

test('two real Scene attachments wait for one initial Sprite acquisition before reading type or attaching', async () => {
  const f = await fixture()
  try {
    const a = observed(f.scene.addEntity(f.entity, f.targetA)),
      sprite = f.remember(),
      b = observed(f.scene.addEntity(f.entity, f.targetB))
    assert.equal(f.requests.length, 1)
    assert.equal(sprite.meta, undefined)
    await flush()
    assert.equal(a.state.done || b.state.done, false)
    assert.equal(f.targetA.children.length + f.targetB.children.length, 0)
    f.requests[0].resolve()
    await Promise.all([a.promise, b.promise])
    assert.equal(sprite.artworkReady, true)
    assert.equal(await sprite.whenReady(), true)
    assert.equal(sprite.type.key, 'Critter')
    assert.equal(f.entity.visual.classes.current.sprite === sprite, true)
    assert.equal(f.targetA.children.length + f.targetB.children.length, 1)
  } finally {
    await f.dispose()
  }
})
test('obsolete P1 completion cannot release either original or later Scene caller before latest P2 completes', async () => {
  const f = await fixture()
  try {
    const a = observed(f.scene.addEntity(f.entity, f.targetA)),
      sprite = f.remember(),
      b = observed(f.scene.addEntity(f.entity, f.targetB)),
      visual = f.entity.visual.classes.current
    visual.stage = 'North'
    const replacement = observed(sprite.change(visual))
    assert.equal(f.requests.length, 2)
    f.requests[0].resolve()
    await flush()
    assert.equal(a.state.done || b.state.done || replacement.state.done, false)
    assert.equal(sprite.meta, undefined)
    assert.equal(f.targetA.children.length + f.targetB.children.length, 0)
    f.requests[1].resolve()
    await Promise.all([a.promise, b.promise, replacement.promise])
    assert.equal(sprite.artworkReady, true)
    assert.equal(sprite.stage, 'North')
    assert.equal(f.targetA.children.length + f.targetB.children.length, 1)
  } finally {
    await f.dispose()
  }
})
test('actual queueNpcAnimation waits initial P1 then both Scene callers wait the latest queued native pose P2', async () => {
  const f = await fixture()
  try {
    const a = observed(f.scene.addEntity(f.entity, f.targetA)),
      sprite = f.remember()
    f.client.queueNpcAnimation(f.entity)
    const task = f.client.npcSpriteLoads.get(f.entity),
      b = observed(f.scene.addEntity(f.entity, f.targetB))
    await flush()
    assert.equal(f.requests.length, 1, 'initial loading alone must not start another pose load')
    f.requests[0].resolve()
    await flush()
    assert.equal(f.requests.length, 2, 'current announced North pose still starts its genuine replacement')
    assert.equal(a.state.done || b.state.done, false)
    assert.equal(sprite.loading, true)
    assert.equal(f.targetA.children.length + f.targetB.children.length, 0)
    f.requests[1].resolve()
    await Promise.all([a.promise, b.promise, task])
    assert.equal(sprite.stage, 'North')
    assert.equal(sprite.artworkReady, true)
    assert.equal(f.errors.length, 0)
  } finally {
    await f.dispose()
  }
})
test('failed current replacement rejects every waiter despite retained older valid metadata and pixels', async () => {
  const f = await fixture()
  try {
    const initial = f.scene.addEntity(f.entity, f.targetA),
      sprite = f.remember()
    f.requests[0].resolve()
    await initial
    const old = sprite.meta,
      failure = new Error('owned latest metadata failed'),
      visual = f.entity.visual.classes.current
    visual.stage = 'North'
    const replacement = observed(sprite.change(visual)),
      a = observed(f.scene.addEntity(f.entity, f.targetB)),
      b = observed(f.scene.addEntity(f.entity, f.targetB)),
      ready = observed(sprite.whenReady())
    f.requests[1].reject(failure)
    for (const value of [replacement.promise, a.promise, b.promise, ready.promise])
      await assert.rejects(value, error => error === failure)
    assert.equal(sprite.meta === old, true)
    assert.equal(sprite.artworkReady, false)
    assert.equal(f.targetB.children.length, 0)
    assert.equal(sprite.iso.parent === f.targetA, true)
  } finally {
    await f.dispose()
  }
})
test('destroyed artwork, actual Manager pooled reuse and map drift cannot attach a delayed original Sprite', async () => {
  for (const mode of ['destroyed', 'pooled', 'map']) {
    const f = await fixture()
    try {
      const a = observed(f.scene.addEntity(f.entity, f.targetA)),
        sprite = f.remember(),
        b = observed(f.scene.addEntity(f.entity, f.targetB))
      if (mode === 'destroyed') sprite.iso.destroy({ children: true })
      if (mode === 'pooled') {
        const old = f.entity
        f.manager.removeEntity(old)
        const next = await f.manager.newEntity('owned-npc', { Base: { prototype: 990002 } })
        next.sourcePath = old.sourcePath
        next.map = f.map
        assert.equal(next === old, true, 'uses actual Manager pooled entity reuse')
      }
      if (mode === 'map') f.entity.map = { id: 'another' }
      f.requests[0].resolve()
      await Promise.all([a.promise, b.promise])
      assert.equal(f.targetA.children.length + f.targetB.children.length, 0, mode)
    } finally {
      await f.dispose()
    }
  }
})
