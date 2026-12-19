// SPDX-License-Identifier: GPL-3.0-or-later
// Announced native PC presentation only. Owned Manager/Render and controlled
// sprite load promises exercise the real client methods; no Server producer,
// gameplay motion, retail assets or native raster parity is claimed.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { critterTerrain, registerClientCritter, bindClientCritterWorld } =
  require('./fixtures/client-critter-frame.cts') as import('./fixtures/client-critter-frame.cjs').ClientCritterFrameFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export {isActorMoving} from './client/SessionTypes'",
          "export {default as ClientEngine} from './client/ClientEngine'",
          "export {default as AuthorityClient} from './client/network/AuthorityClient'",
          "export {readActorSourcePose,readNpcSourcePose,snapshotNpcs} from './client/ClientNpcTypes'",
          "export {readOriginalSourcePose} from './shared/render/OriginalSourcePose'",
          "export {default as Manager} from './shared/entity/Manager'",
          "export {default as Prototype} from './shared/entity/Prototype'",
          "export {default as Location} from './shared/Location'",
          "export {default as Flags} from './shared/Flags'",
          "export {default as Render} from './shared/entity/systems/Render'",
          "export {default as Sprite} from './client/Sprite'",
          "export {default as Spritesheet} from './client/isometric/Spritesheet'",
          "export {default as Projector} from './client/isometric/Projector'",
          "export * as PIXI from 'pixi.js'",
          "export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol'",
        ].join('\n'),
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
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T
function pose(frame = 2, direction = 1, screenOffset = [7, -3], mode = 'walk'): any {
  return { direction, screenOffset, animation: { mode, frame, frameDurationMs: 100, elapsedFrameMs: 29 } }
}
function snapshot(revision = 1, sourcePose?: any, options: Record<string, any> = {}): any {
  const actor: any = {
    id: '0',
    location: options.location ?? [2, 2],
    movement: options.movement ?? null,
    lastCommand: null,
  }
  if (sourcePose !== undefined) actor.sourcePose = sourcePose
  return {
    version: api.AUTHORITY_PROTOCOL_VERSION,
    revision,
    mutationRevision: revision,
    scriptEpoch: options.epoch ?? 1,
    mapId: 'Owned',
    actors: [actor],
    npcs: [],
    scriptObjects: [],
    scriptTargets: [],
    critterTerrain: critterTerrain('0'),
    managedNpcs: { version: 1, objects: [] },
    generatedNpcs: { version: 1, templates: [], objects: [] },
    nativeItems: { version: 1, templates: [], objects: [] },
    nativeContainers: { version: 1, templates: [], objects: [] },
    itemLifecycle: { version: 1, objects: [] },
    pause: { supported: true, paused: options.paused ?? false },
  }
}
function network(t: import('node:test').TestContext) {
  const accepted: any[] = [],
    errors: Error[] = [],
    client = new api.AuthorityClient(
      { protocolVersion: api.AUTHORITY_PROTOCOL_VERSION, url: 'http://127.0.0.1', token: 'owned' },
      { onSnapshot: (value: any) => accepted.push(value), onError: (error: Error) => errors.push(error) },
    )
  t.after(() => client.close())
  return { client, accepted, errors }
}
function replica(t: import('node:test').TestContext) {
  const events = new EventEmitter(),
    game: any = { events, options: { headless: true, standaloneMode: true } },
    manager = new api.Manager(game),
    world: any = { events, entityManager: manager, stepCount: 0, getDynamicEntities: () => manager.entities },
    crossings: number[][][] = [],
    positions: number[][] = [],
    frames: number[] = [],
    ticks: number[] = [],
    changes: string[][] = [],
    visuals: { animation: string; weapon: unknown; shield: unknown }[] = [],
    waiters: (() => void)[] = []
  let delay = false
  const sprite: any = {
    iso: { isoX: 80, isoY: 80, offset: { x: 6, y: -3 } },
    frame: 0,
    totalFrames: 10,
    frameRate: 17,
    loading: false,
    stage: 'South',
    setPosition(x: number, y: number) {
      this.iso.isoX = x
      this.iso.isoY = y
      positions.push([x, y])
    },
    setFrame(frame: number) {
      assert.equal(frame >= 0 && frame < this.totalFrames, true, 'loaded controlled frame bound')
      this.frame = frame
      frames.push(frame)
    },
    async change(visual: any) {
      visuals.push({ animation: visual.animation, weapon: visual.weapon, shield: visual.shield })
      changes.push([visual.animation, String(visual.stage)])
      this.loading = true
      if (delay) await new Promise<void>(resolve => waiters.push(resolve))
      this.loading = false
      this.frame = 0
      this.stage = String(visual.stage)
    },
    update(elapsed: number) {
      ticks.push(elapsed)
      this.frame = (this.frame + 1) % this.totalFrames
    },
  }
  const map: any = {
    id: 'Owned',
    width: 1,
    height: 1,
    getTile: (x: number, y: number) =>
      x >= 0 && y >= 0 && x < 64 && y < 64 ? { type: 'Grass', outdoor: true } : undefined,
    moveEntity(_actor: any, from: any, to: any) {
      crossings.push([
        [from.x, from.y],
        [to.x, to.y],
      ])
    },
  }
  world.maps = new Map([['Owned', map]])
  bindClientCritterWorld(manager, world, [map])
  const player = registerClientCritter(api, manager, {
      id: '0',
      sourcePath: '16086.json',
      map,
      base: { type: 'Pc', location: new api.Location(2, 2), offset: { x: 13, y: -9 }, flags: new api.Flags() },
      visual: { classes: { current: { type: 'Critter', animation: 'Stand', stage: 'South', sprite } } },
    }),
    render = new api.Render(game, manager)
  manager.addSystem(render)
  const client = Object.create(api.ClientEngine.prototype),
    errors: unknown[] = []
  Object.assign(client, {
    gameEngine: game,
    options: game.options,
    world,
    map,
    player,
    ready: true,
    stopped: false,
    scriptEpoch: 1,
    authority: { close() {}, snapshot: null },
    scene: { roofLayer: { isInteriorVisible: () => true }, stop() {} },
    guiManager: { updateEntityBubble() {}, setEntityVisibility() {} },
    onRuntimeError: (error: unknown) => errors.push(error),
  })
  const apply = (value: any) => {
      client.authority.snapshot = value
      client.applyAuthoritySnapshot(value)
    },
    settle = async () => {
      await client.authorityVisualReady
      await client.npcVisualReady
    }
  t.after(async () => {
    delay = false
    for (const ready of waiters.splice(0)) ready()
    client.stop()
    await client.authorityVisualReady
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
    manager.removeSystem('Render')
    events.removeAllListeners()
  })
  return {
    client,
    manager,
    world,
    map,
    player,
    sprite,
    render,
    crossings,
    positions,
    frames,
    ticks,
    changes,
    visuals,
    errors,
    apply,
    settle,
    delay(value = true) {
      delay = value
    },
    release() {
      const next = waiters.shift()
      assert.equal(typeof next, 'function')
      next!()
    },
    get pending() {
      return waiters.length
    },
  }
}

test('PC and NPC share one strict native pose value contract with detached frozen frames and signed offsets', () => {
  const raw = pose(),
    pc = api.readActorSourcePose({ sourcePose: raw, movement: null }),
    npc = api.readNpcSourcePose(raw)
  assert.deepEqual(pc, npc)
  assert.equal(Object.isFrozen(pc), true)
  assert.equal(Object.isFrozen(pc.animation), true)
  assert.equal(Object.isFrozen(pc.screenOffset), true)
  raw.screenOffset[0] = 99
  raw.animation.frame = 9
  assert.deepEqual(pc.screenOffset, [7, -3])
  assert.equal(pc.animation.frame, 2)
  for (const change of [
    (v: any) => (v.direction = 8),
    (v: any) => (v.screenOffset[0] = 2147483648),
    (v: any) => delete v.screenOffset[0],
    (v: any) => (v.animation.frame = 32),
    (v: any) => (v.animation.frameDurationMs = 29),
    (v: any) => (v.animation.elapsedFrameMs = 100),
    (v: any) => (v.animation.mode = 'fly'),
    (v: any) => (v.extra = true),
  ]) {
    const value = pose()
    change(value)
    assert.throws(() => api.readOriginalSourcePose(value), /source pose/)
  }
  let calls = 0
  const accessor = pose()
  Object.defineProperty(accessor, 'animation', {
    get() {
      calls++
      throw Error('unreached pose getter')
    },
  })
  assert.throws(() => api.readOriginalSourcePose(accessor), /source pose/)
  assert.equal(calls, 0)
})
test('actual transport accepts optional PC source pose while absent or null preserves ordinary movement', t => {
  const f = network(t),
    raw = snapshot(1, pose())
  f.client.receiveSnapshot(raw)
  assert.equal(f.client.closed, false)
  assert.equal(f.accepted.length, 1)
  raw.actors[0].sourcePose.animation.frame = 8
  assert.equal(f.client.snapshot.actors[0].sourcePose.animation.frame, 2)
  f.client.receiveSnapshot(
    snapshot(2, null, {
      movement: {
        commandId: 1,
        path: [
          [2, 2],
          [3, 2],
        ],
        index: 0,
        elapsedMs: 20,
        durationMs: 1000,
        progress: 0.02,
      },
    }),
  )
  assert.equal(f.client.closed, false)
  assert.equal(f.client.snapshot.actors[0].sourcePose, null)
  f.client.receiveSnapshot(snapshot(3))
  assert.equal(Object.hasOwn(f.client.snapshot.actors[0], 'sourcePose'), false)
  assert.deepEqual(f.errors, [])
})
test('PC strike pose is detached and rejects conflicting authoritative animation channels', () => {
  const raw = {
      direction: 2,
      screenOffset: [0, 0],
      animation: null,
      attack: { animation: 'AttackLow', frame: 4, weapon: 1 },
    },
    parsed = api.readOriginalSourcePose(raw)
  assert.deepEqual(parsed.attack, { animation: 'AttackLow', frame: 4, weapon: 1 })
  assert.equal(Object.isFrozen(parsed.attack), true)
  raw.attack.frame = 0
  assert.equal(parsed.attack.frame, 4)
  for (const change of [
    (v: any) => (v.attack.frame = 32),
    (v: any) => (v.attack.weapon = 0),
    (v: any) => (v.attack.animation = 'Run'),
    (v: any) => (v.animation = { mode: 'walk', frame: 0, frameDurationMs: 100, elapsedFrameMs: 0 }),
    (v: any) => (v.stand = { frame: 0, weapon: 1 }),
  ]) {
    const value = clone(raw)
    change(value)
    assert.throws(() => api.readOriginalSourcePose(value), /source pose/)
  }
})
test('transport and real client render selected unarmed strike frames without local animation ticking', async t => {
  const f = replica(t),
    n = network(t),
    strike = (animation: string, frame: number) => ({
      direction: 2,
      screenOffset: [0, 0],
      animation: null,
      attack: { animation, frame, weapon: 1 },
    })
  n.client.receiveSnapshot(snapshot(1, strike('Attack', 3)))
  assert.equal(n.client.closed, false)
  f.apply(n.client.snapshot)
  await f.settle()
  assert.equal(f.player.visual.classes.current.animation, 'Attack')
  assert.equal(f.sprite.frame, 3)
  assert.equal(f.visuals.at(-1)?.weapon, 'Default')
  assert.deepEqual(f.ticks, [])
  f.apply(snapshot(2, strike('AttackLow', 4)))
  await f.settle()
  assert.equal(f.player.visual.classes.current.animation, 'AttackLow')
  assert.equal(f.sprite.frame, 4)
  f.apply(snapshot(3, strike('Stand', 0)))
  await f.settle()
  assert.equal(f.player.visual.classes.current.animation, 'Stand')
  assert.equal(f.sprite.frame, 0)
  assert.deepEqual(f.errors, [])
  assert.deepEqual(n.errors, [])
})
test('a dagger strike selects its own artwork and keeps the authoritative frame', async t => {
  const f = replica(t),
    n = network(t),
    strike = (weapon: number) => ({
      direction: 2,
      screenOffset: [0, 0],
      animation: null,
      attack: { animation: 'Attack', frame: 3, weapon },
    })
  f.apply(snapshot(1, strike(1)))
  await f.settle()
  assert.equal(f.visuals.at(-1)?.weapon, 'Default')
  n.client.receiveSnapshot(snapshot(2, strike(2)))
  assert.equal(n.client.closed, false)
  f.apply(n.client.snapshot)
  await f.settle()
  assert.equal(f.visuals.at(-1)?.weapon, 'Dagger')
  assert.equal(f.sprite.frame, 3)
  assert.deepEqual(f.ticks, [])
  assert.deepEqual(f.errors, [])
  assert.deepEqual(n.errors, [])
  const invalid = strike(2)
  invalid.attack.animation = 'Stand'
  assert.throws(() => api.readOriginalSourcePose(invalid), /source pose/)
})
test('Vault frames cross a tile with exact server offsets and return to Walk without local ticking', async t => {
  const f = replica(t),
    n = network(t)
  f.apply(snapshot(1, pose(2, 3, [20, 10], 'walk')))
  await f.settle()
  n.client.receiveSnapshot(snapshot(2, pose(2, 3, [20, 10], 'vault')))
  assert.equal(n.client.closed, false)
  f.apply(n.client.snapshot)
  await f.settle()
  assert.equal(f.player.visual.classes.current.animation, 'Vault')
  assert.equal(f.sprite.frame, 2)
  assert.equal(f.visuals.at(-1)?.weapon, 'Unarmed')
  assert.equal(f.visuals.at(-1)?.shield, 'None')
  const before = f.positions.at(-1)!
  f.apply(snapshot(3, pose(2, 3, [-20, -10], 'vault'), { location: [3, 2] }))
  await f.settle()
  assert.deepEqual(f.positions.at(-1), before, 'native crossing preserves the screen point')
  f.client.step(60000, 60000)
  assert.equal(f.sprite.frame, 2)
  assert.deepEqual(f.ticks, [])
  f.apply(snapshot(4, pose(0, 3, [10, 5], 'walk'), { location: [3, 2] }))
  await f.settle()
  assert.equal(f.player.visual.classes.current.animation, 'Walk')
  assert.equal(f.sprite.frame, 0)
  assert.deepEqual(f.crossings, [
    [
      [2, 2],
      [3, 2],
    ],
  ])
  assert.deepEqual(f.errors, [])
  assert.deepEqual(n.errors, [])
})
test('transport rejects conflicting interpolation malformed native frames and inherited or accessor pose grants before delivery', t => {
  for (const kind of ['movement', 'frame', 'inherited', 'getter']) {
    const f = network(t),
      raw = snapshot(1, pose())
    let calls = 0
    if (kind === 'movement') raw.actors[0].movement = { commandId: 1 }
    if (kind === 'frame') raw.actors[0].sourcePose.animation.frame = -1
    if (kind === 'inherited') {
      delete raw.actors[0].sourcePose
      Object.setPrototypeOf(raw.actors[0], { sourcePose: pose() })
    }
    if (kind === 'getter')
      Object.defineProperty(raw.actors[0], 'sourcePose', {
        get() {
          calls++
          throw Error('unreached actor getter')
        },
      })
    f.client.receiveSnapshot(raw)
    assert.equal(f.client.closed, true, kind)
    assert.equal(f.accepted.length, 0)
    assert.equal(f.errors.length, 1)
    assert.equal(calls, 0)
  }
})
test('source PC rendering uses exact native frame direction and offset instead of stale path interpolation or authored offset twice', async t => {
  const f = replica(t)
  f.client.authorityLastPath = [
    [2, 2],
    [63, 63],
  ]
  const raw = snapshot(1, pose(5, 0, [-7, 3]))
  f.apply(raw)
  await f.settle()
  assert.equal(f.player.authoritativeSourcePose, true)
  assert.equal(f.player.visual.classes.current.animation, 'Walk')
  assert.equal(f.sprite.stage, 'North')
  assert.equal(f.sprite.frame, 5)
  assert.deepEqual(f.positions.at(-1), [79.5, 92.5])
  assert.deepEqual([f.player.base.location.x, f.player.base.location.y], [2, 2])
  assert.deepEqual([f.player.base.offset.x, f.player.base.offset.y], [13, -9])
  assert.deepEqual(f.crossings, [])
  raw.actors[0].sourcePose.screenOffset[0] = 999
  f.client.updateAuthorityPresentation()
  assert.deepEqual(f.positions.at(-1), [79.5, 92.5])
  f.apply(snapshot(2, pose(6, 2, [-9, 5]), { location: [3, 2] }))
  await f.settle()
  assert.deepEqual(f.crossings, [
    [
      [2, 2],
      [3, 2],
    ],
  ])
  assert.equal(f.sprite.frame, 6)
  assert.equal(f.sprite.stage, 'East')
  assert.deepEqual(f.errors, [])
})
test('real Manager Render cannot advance an announced PC frame across long local gaps and legacy resumes after source pose removal', async t => {
  const f = replica(t)
  f.apply(snapshot(1, pose(4)))
  await f.settle()
  f.client.authorityReceivedAt = performance.now() - 60000
  f.client.step(60000, 60000)
  f.client.step(120000, 60000)
  assert.equal(f.sprite.frame, 4)
  assert.deepEqual(f.ticks, [])
  assert.deepEqual([f.player.base.location.x, f.player.base.location.y], [2, 2])
  f.apply(snapshot(2, pose(4), { paused: true }))
  await f.settle()
  f.client.step(180000, 60000)
  assert.equal(f.sprite.frame, 4)
  assert.deepEqual(f.ticks, [])
  f.apply(
    snapshot(3, null, {
      movement: {
        commandId: 1,
        path: [
          [2, 2],
          [3, 2],
        ],
        index: 0,
        elapsedMs: 375,
        durationMs: 1000,
        progress: 0.375,
      },
    }),
  )
  await f.settle()
  assert.equal(f.player.authoritativeSourcePose, undefined)
  f.client.authorityReceivedAt = performance.now() - 60000
  f.client.updateAuthorityPresentation()
  assert.deepEqual(f.positions.at(-1), [101, 80], 'ordinary segment retains its 150ms extrapolation cap')
  f.manager.update(190000, 25)
  assert.deepEqual(f.ticks, [25])
})
test('latest authoritative source frame wins during delayed artwork and repeated same-gait snapshots do not reload an atlas', async t => {
  const f = replica(t)
  f.delay()
  f.apply(snapshot(1, pose(1, 0)))
  assert.equal(f.pending, 1)
  f.apply(snapshot(2, pose(7, 3)))
  assert.equal(f.pending, 1)
  f.release()
  await f.settle()
  assert.equal(f.changes.length, 1)
  assert.equal(f.sprite.frame, 7)
  assert.equal(f.sprite.stage, 'SouthEast')
  f.apply(snapshot(3, pose(8, 6)))
  await f.settle()
  assert.equal(f.changes.length, 1)
  assert.equal(f.sprite.frame, 8)
  assert.equal(f.sprite.stage, 'West')
  assert.deepEqual(f.errors, [])
})
test('new source epoch and later legacy clear reconcile delayed artwork using current state without stale source installation', async t => {
  const f = replica(t)
  f.delay()
  f.apply(snapshot(1, pose(1)))
  f.apply(snapshot(2, { direction: 7, screenOffset: [0, 0], animation: null }, { epoch: 2 }))
  f.release()
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(f.pending, 1, 'new epoch requests the current Stand asset after old Walk completes')
  f.delay(false)
  f.release()
  await f.settle()
  assert.equal(f.sprite.frame, 0)
  assert.equal(f.sprite.stage, 'NorthWest')
  assert.equal(f.player.visual.classes.current.animation, 'Stand')
  f.apply(snapshot(3, undefined, { epoch: 2 }))
  await f.settle()
  assert.equal(f.player.authoritativeSourcePose, undefined)
  assert.deepEqual(f.positions.at(-1), [80, 80])
  assert.deepEqual(f.errors, [])
})
test('invalid PC pose is rejected before occupancy mutation and an announced frame outside the loaded clip never wraps', async t => {
  const f = replica(t)
  f.apply(snapshot())
  await f.settle()
  const bad = snapshot(2, pose(32), { location: [3, 2] })
  assert.throws(() => f.apply(bad), /source pose/)
  assert.deepEqual(f.crossings, [])
  f.player.visual.classes.current.resourcePath = 'Original/owned-locked-stand'
  assert.throws(() => f.apply(snapshot(3, pose(), { location: [3, 2] })), /requires dynamic Critter artwork/)
  assert.deepEqual(f.crossings, [])
  delete f.player.visual.classes.current.resourcePath
  f.apply(snapshot(4, pose(3)))
  await f.settle()
  f.sprite.totalFrames = 3
  assert.throws(() => f.client.updateAuthorityPresentation(), /outside the loaded player clip/)
})
test('real Sprite resolves dynamic Walk and Run Meta stage and frame textures while source raw AID remains SouthStand', async t => {
  const f = replica(t),
    directions = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest'],
    resource = 'Critter/Human/Male/Underwear/None/Unarmed',
    source = new api.PIXI.TextureSource({ width: 10, height: 1 }),
    sheets = new Map<string, any>(),
    reads: string[] = []
  for (const animation of ['Stand', 'Walk', 'Run'])
    for (const direction of directions) {
      const key = `${resource}/${animation}/0/${direction}`,
        frames: Record<string, unknown> = {}
      for (let frame = 0; frame < (animation === 'Stand' ? 1 : 10); frame++)
        frames[`${key}/${frame}`] = { frame: { x: frame, y: 0, w: 1, h: 1 }, trimmed: false }
      sheets.set(key, new api.Spritesheet(source, { frames }))
    }
  const prior = Reflect.get(globalThis, 'AGate')
  Reflect.set(globalThis, 'AGate', { getDataPath: (value: string) => value })
  const projector = new api.Projector({ width: 800, height: 600 }, 0),
    scene: any = {
      isometric: { projector },
      assetLoader: {
        getCachedAsset: (key: string) => (sheets.has(key) ? { spritesheet: sheets.get(key) } : undefined),
        async loadJsonFile(name: string) {
          reads.push(name)
          return {
            frameRate: name.includes('/Run/') ? 20 : name.includes('/Walk/') ? 17 : 0,
            animated: !name.includes('/Stand/'),
            imageExtension: 'png',
            paletteSlots: [0],
            stageCount: 8,
            sourceFlags: 2,
          }
        },
        async findDirs() {
          return directions
        },
      },
    },
    sprite = new api.Sprite(scene),
    visual = f.player.visual.classes.current
  Object.assign(visual, {
    sprite,
    type: 'Critter',
    artIdentityVersion: 1,
    race: 'Human',
    gender: 'Male',
    armor: 'Underwear',
    shield: 'None',
    weapon: 'Unarmed',
    animation: 'Stand',
    stage: 'South',
    variant: 0,
    rawId: 0x28002000,
  })
  Object.assign(sprite.iso.offset, { x: 6, y: -3 })
  try {
    await sprite.load(visual)
    f.apply(snapshot(1, pose(5, 0, [-7, 3])))
    await f.settle()
    assert.equal(sprite.path, resource + '/Walk')
    assert.equal(reads.includes('Gfx/2D/' + resource + '/Walk/Meta.json'), true)
    assert.equal(sprite.generateKeys().stageKey, resource + '/Walk/0/North')
    assert.equal(sprite.iso.texture === sheets.get(resource + '/Walk/0/North').getTextureByIndex(5), true)
    assert.deepEqual([sprite.iso.x, sprite.iso.y], [-7, 83], 'actual projector applies the source screen offset once')
    assert.equal(visual.rawId, 0x28002000)
    f.apply(snapshot(2, pose(6, 6, [0, 0], 'run')))
    await f.settle()
    assert.equal(sprite.path, resource + '/Run')
    assert.equal(reads.includes('Gfx/2D/' + resource + '/Run/Meta.json'), true)
    assert.equal(sprite.generateKeys().stageKey, resource + '/Run/0/West')
    assert.equal(sprite.iso.texture === sheets.get(resource + '/Run/0/West').getTextureByIndex(6), true)
    assert.equal(visual.rawId, 0x28002000)
    assert.deepEqual(f.errors, [])
  } finally {
    sprite.iso.destroy()
    for (const sheet of sheets.values())
      for (const [key, texture] of Object.entries(sheet.textures) as [string, { destroy(): void }][]) {
        api.PIXI.Cache.remove(key)
        texture.destroy()
      }
    source.destroy()
    if (prior === undefined) Reflect.deleteProperty(globalThis, 'AGate')
    else Reflect.set(globalThis, 'AGate', prior)
  }
})
test('client stop and genuine pooled Entity reinitialization remove the presentation-only native pose marker', async t => {
  const f = replica(t)
  f.apply(snapshot(1, pose()))
  await f.settle()
  assert.equal(f.player.authoritativeSourcePose, true)
  f.client.stop()
  assert.equal(f.player.authoritativeSourcePose, undefined)
  f.player.authoritativeSourcePose = true
  f.manager.removeEntity(f.player)
  f.manager.removeSystem('Render')
  const allocation = f.manager.stageEntity('replacement', { Base: { type: 'Pc', prototype: 990001 } }),
    transaction = f.manager.prepareStagedEntities([allocation])
  transaction.apply()
  transaction.publish()
  assert.equal(allocation.entity === f.player, true, 'owned pool reuses the released Entity')
  assert.equal(allocation.entity.authoritativeSourcePose, undefined)
})

test('validated native Walk and Run keep mutation inspection and pause guards active while Stand stays idle and knowledge reads remain available', async t => {
  assert.equal(api.isActorMoving(), false)
  assert.equal(api.isActorMoving({ movement: null }), false)
  assert.equal(api.isActorMoving({ movement: { commandId: 7 } }), true, 'legacy movement keeps its existing meaning')
  for (const mode of ['walk', 'run'])
    for (const paused of [false, true]) {
      const f = replica(t)
      let moves = 0
      f.client.authority.move = async () => {
        moves++
        throw Error('source motion must block this RPC')
      }
      f.apply(snapshot(1, { direction: 1, screenOffset: [7, -3], animation: null }, { paused }))
      await f.settle()
      assert.equal(f.client.pauseState.moving, false)
      assert.doesNotThrow(() => f.client.assertAuthorityCommandReady({ allowPaused: true }))
      f.client.interactionState = {
        kind: 'container',
        targetId: 'owned-container',
        inspected: true,
        revision: 2,
        canTake: true,
        canPut: true,
      }
      f.apply(snapshot(2, { direction: 1, screenOffset: [7, -3], animation: null }, { paused }))
      await f.settle()
      assert.equal(f.client.interactionState.inspected, true, 'Stand offset alone does not clear an inspection')
      f.client.interactionState.revision = 3
      f.apply(snapshot(3, pose(2, 1, [7, -3], mode), { paused }))
      await f.settle()
      assert.equal(f.client.authorityState.actors[0].movement, null)
      assert.equal(f.client.movement, undefined)
      assert.equal(f.client.pauseState.moving, true, 'paused active native animation is still moving')
      assert.equal(f.client.interactionState, null, 'source motion retires the existing private inspection')
      assert.throws(() => f.client.assertAuthorityCommandReady({ allowPaused: true }), { code: 'BUSY' })
      if (!paused) await assert.rejects(f.client.moveAuthoritativePlayer([3, 3]), { code: 'BUSY' })
      assert.equal(moves, 0)
      assert.equal(f.client.examineReadReady(), true)
      assert.equal(f.client.townmapReadReady(), true)
      f.apply(snapshot(4, { direction: 1, screenOffset: [7, -3], animation: null }, { paused }))
      await f.settle()
      assert.equal(f.client.pauseState.moving, false)
      assert.doesNotThrow(() => f.client.assertAuthorityCommandReady({ allowPaused: true }))
    }
})
export type {}

test('stationary source Stand frames are detached and reject movement conflicts and accessor weapon grants', () => {
  const raw = { direction: 0, screenOffset: [0, 0], animation: null, stand: { frame: 1, weapon: 1 } },
    value = api.readActorSourcePose({ sourcePose: raw, movement: null })
  assert.deepEqual(value.stand, { frame: 1, weapon: 1 })
  assert.equal(Object.isFrozen(value.stand), true)
  raw.stand.frame = 4
  assert.equal(value.stand.frame, 1)
  for (const change of [
    (v: any) => (v.stand.frame = -1),
    (v: any) => (v.stand.frame = 32),
    (v: any) => (v.stand.weapon = 0),
    (v: any) => (v.stand.extra = true),
    (v: any) => (v.animation = pose().animation),
  ]) {
    const v = clone(raw)
    change(v)
    assert.throws(() => api.readOriginalSourcePose(v), /source pose/)
  }
  let calls = 0
  const v = clone(raw)
  Object.defineProperty(v.stand, 'weapon', {
    get() {
      calls++
      throw Error('unreached')
    },
  })
  assert.throws(() => api.readOriginalSourcePose(v), /source pose/)
  assert.equal(calls, 0)
})
test('real Sprite projects committed Default Stand frames without altering equipment or starting locomotion and restores Unarmed', async t => {
  const f = replica(t),
    directions = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest'],
    body = 'Critter/Human/Male/Underwear/None',
    source = new api.PIXI.TextureSource({ width: 10, height: 1 }),
    sheets = new Map<string, any>(),
    reads: string[] = []
  for (const [weapon, animation, count] of [
    ['Unarmed', 'Stand', 1],
    ['Unarmed', 'Walk', 10],
    ['Default', 'Stand', 5],
    ['Default', 'Stunned', 8],
  ] as const)
    for (const direction of directions) {
      const key = `${body}/${weapon}/${animation}/0/${direction}`,
        frames: Record<string, unknown> = {}
      for (let frame = 0; frame < count; frame++)
        frames[`${key}/${frame}`] = { frame: { x: frame, y: 0, w: 1, h: 1 }, trimmed: false }
      sheets.set(key, new api.Spritesheet(source, { frames }))
    }
  const prior = Reflect.get(globalThis, 'AGate')
  Reflect.set(globalThis, 'AGate', { getDataPath: (value: string) => value })
  const projector = new api.Projector({ width: 800, height: 600 }, 0),
    scene: any = {
      isometric: { projector },
      assetLoader: {
        getCachedAsset: (key: string) => (sheets.has(key) ? { spritesheet: sheets.get(key) } : undefined),
        async loadJsonFile(name: string) {
          reads.push(name)
          return {
            frameRate: 5,
            animated: name.includes('/Walk/'),
            imageExtension: 'png',
            paletteSlots: [0],
            stageCount: 8,
            sourceFlags: name.includes('/Walk/') ? 2 : 0,
          }
        },
        async findDirs() {
          return directions
        },
      },
    },
    sprite = new api.Sprite(scene),
    visual = f.player.visual.classes.current
  Object.assign(visual, {
    sprite,
    type: 'Critter',
    artIdentityVersion: 1,
    race: 'Human',
    gender: 'Male',
    armor: 'Underwear',
    shield: 'None',
    weapon: 'Unarmed',
    animation: 'Stand',
    stage: 'South',
    variant: 0,
    rawId: 0x28002000,
  })
  try {
    await sprite.load(visual)
    const stand = (frame: number) => ({
      direction: 0,
      screenOffset: [0, 0],
      animation: null,
      stand: { frame, weapon: 1 },
    })
    f.apply(snapshot(1, stand(1)))
    await f.settle()
    const key = body + '/Default/Stand/0/North'
    assert.equal(sprite.path, body + '/Default/Stand')
    assert.equal(sprite.iso.texture === sheets.get(key).getTextureByIndex(1), true)
    assert.equal(visual.weapon, 'Unarmed')
    assert.equal(visual.rawId, 0x28002000)
    assert.equal(f.player.authoritativeSourcePose, true)
    f.apply(snapshot(2, stand(4)))
    await f.settle()
    assert.equal(sprite.iso.texture === sheets.get(key).getTextureByIndex(4), true)
    assert.equal(
      reads.filter(p => p.includes('/Default/Stand/Meta.json')).length,
      1,
      'committed frame changes do not reload the atlas',
    )
    f.manager.update(60000)
    assert.equal(
      sprite.iso.texture === sheets.get(key).getTextureByIndex(4),
      true,
      'local Render cannot extrapolate the idle frame',
    )
    f.apply(snapshot(3, { direction: 0, screenOffset: [0, 0], animation: null, stunned: { frame: 3, weapon: 1 } }))
    await f.settle()
    assert.equal(sprite.path, body + '/Default/Stunned')
    const stunKey = body + '/Default/Stunned/0/North'
    assert.equal(sprite.iso.texture === sheets.get(stunKey).getTextureByIndex(3), true)
    assert.equal(visual.weapon, 'Unarmed')
    assert.equal(visual.rawId, 0x28002000)
    f.apply(snapshot(4, { direction: 0, screenOffset: [0, 0], animation: null, stunned: { frame: 7, weapon: 1 } }))
    await f.settle()
    assert.equal(sprite.iso.texture === sheets.get(stunKey).getTextureByIndex(7), true)
    f.manager.update(60000)
    assert.equal(
      sprite.iso.texture === sheets.get(stunKey).getTextureByIndex(7),
      true,
      'stun never advances on the client clock',
    )
    assert.equal(reads.filter(p => p.includes('/Default/Stunned/Meta.json')).length, 1)
    f.apply(snapshot(5, pose(2, 0, [0, 0])))
    await f.settle()
    assert.equal(sprite.path, body + '/Unarmed/Walk')
    assert.equal(visual.weapon, 'Unarmed')
    assert.deepEqual(f.errors, [])
  } finally {
    sprite.iso.destroy()
    for (const sheet of sheets.values())
      for (const [key, texture] of Object.entries(sheet.textures) as [string, { destroy(): void }][]) {
        api.PIXI.Cache.remove(key)
        texture.destroy()
      }
    source.destroy()
    if (prior === undefined) Reflect.deleteProperty(globalThis, 'AGate')
    else Reflect.set(globalThis, 'AGate', prior)
  }
})

test('stationary stun frame projection is detached and refuses idle movement and accessor conflicts', () => {
  const raw = { direction: 0, screenOffset: [0, 0], animation: null, stunned: { frame: 7, weapon: 1 } },
    value = api.readOriginalSourcePose(raw)
  assert.deepEqual(value.stunned, { frame: 7, weapon: 1 })
  assert.equal(Object.isFrozen(value.stunned), true)
  raw.stunned.frame = 2
  assert.equal(value.stunned.frame, 7)
  for (const change of [
    (v: any) => (v.stunned.frame = -1),
    (v: any) => (v.stunned.frame = 32),
    (v: any) => (v.stunned.weapon = 0),
    (v: any) => (v.animation = pose().animation),
    (v: any) => (v.stand = { frame: 0, weapon: 1 }),
    (v: any) => (v.stunned.extra = true),
  ]) {
    const v = clone(raw)
    change(v)
    assert.throws(() => api.readOriginalSourcePose(v), /source pose/)
  }
  let calls = 0
  const v = clone(raw)
  Object.defineProperty(v.stunned, 'frame', {
    get() {
      calls++
      throw Error('unreached')
    },
  })
  assert.throws(() => api.readOriginalSourcePose(v), /source pose/)
  assert.equal(calls, 0)
})

function deathPose(animation = 'FallDown', frame = 2, direction = 4): any {
  return { direction, screenOffset: [0, 0], animation: null, death: { animation, frame, weapon: 0 } }
}
test('death source poses require one exclusive stationary variant and freeze their own frame without coercion', () => {
  for (const name of ['FallDown', 'Decapitation', 'BlownOut', 'SeveredLeg']) {
    const raw = deathPose(name),
      value = api.readOriginalSourcePose(raw)
    assert.equal(value.death.animation, name)
    assert.equal(value.death.frame, 2)
    assert.equal(value.death.weapon, 0)
    assert.equal(Object.isFrozen(value.death), true)
    raw.death.frame = 9
    assert.equal(value.death.frame, 2)
  }
  for (const change of [
    (v: any) => (v.death.weapon = 1),
    (v: any) => (v.death.animation = 'Stand'),
    (v: any) => (v.death.frame = 32),
    (v: any) => (v.death.frame = -1),
    (v: any) => (v.animation = pose().animation),
    (v: any) => (v.stand = { frame: 0, weapon: 1 }),
    (v: any) => (v.stunned = { frame: 0, weapon: 1 }),
    (v: any) => (v.death.extra = true),
  ]) {
    const value = deathPose()
    change(value)
    assert.throws(() => api.readOriginalSourcePose(value), /source pose/)
  }
  let reads = 0
  const value = deathPose()
  Object.defineProperty(value.death, 'animation', {
    get() {
      reads++
      throw Error('unreached death animation getter')
    },
  })
  assert.throws(() => api.readOriginalSourcePose(value), /source pose/)
  assert.equal(reads, 0)
})
test('actual transport and client select every death variant with Unarmed artwork and preserve the exact server frame while paused', async t => {
  const net = network(t),
    f = replica(t)
  f.player.visual.classes.current.weapon = 'Dagger'
  f.player.visual.classes.current.shield = 'Shield'
  let revision = 0
  for (const name of ['FallDown', 'Decapitation', 'BlownOut', 'SeveredLeg']) {
    const raw = snapshot(++revision, deathPose(name, 5))
    net.client.receiveSnapshot(raw)
    assert.equal(net.client.closed, false)
    f.apply(net.client.snapshot)
    await f.settle()
    assert.equal(f.player.visual.classes.current.animation, name)
    assert.equal(f.sprite.frame, 5)
    assert.equal(f.sprite.stage, 'South')
    assert.deepEqual(f.visuals.at(-1), { animation: name, weapon: 'Unarmed', shield: 'None' })
    f.client.step(60000, 60000)
    assert.equal(f.sprite.frame, 5)
    assert.deepEqual(f.ticks, [])
    net.client.receiveSnapshot(snapshot(++revision, deathPose(name, 7), { paused: true }))
    f.apply(net.client.snapshot)
    await f.settle()
    assert.equal(f.sprite.frame, 7)
  }
  assert.deepEqual(f.crossings, [])
  assert.deepEqual(f.errors, [])
  assert.deepEqual(net.errors, [])
})
test('a delayed death atlas uses the latest server frame and cannot restore an obsolete death after an epoch change', async t => {
  const f = replica(t)
  f.delay()
  f.apply(snapshot(1, deathPose('Decapitation', 1)))
  assert.equal(f.pending, 1)
  f.apply(snapshot(2, deathPose('Decapitation', 8)))
  f.release()
  await f.settle()
  assert.equal(f.sprite.frame, 8)
  assert.equal(f.changes.length, 1)
  f.apply(snapshot(3, deathPose('SeveredLeg', 2)))
  assert.equal(f.pending, 1)
  f.apply(snapshot(4, { direction: 0, screenOffset: [0, 0], animation: null }, { epoch: 2 }))
  f.release()
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(f.pending, 1)
  f.delay(false)
  f.release()
  await f.settle()
  assert.equal(f.player.visual.classes.current.animation, 'Stand')
  assert.equal(f.sprite.frame, 0)
  assert.equal(f.sprite.stage, 'North')
  assert.deepEqual(f.errors, [])
})

test('a previous-protocol death packet is refused before actor getters or client delivery', t => {
  const f = network(t),
    raw = snapshot(1, deathPose())
  raw.version = api.AUTHORITY_PROTOCOL_VERSION - 1
  let reads = 0
  Object.defineProperty(raw.actors[0], 'sourcePose', {
    get() {
      reads++
      throw Error('unreached old-protocol death payload')
    },
  })
  f.client.receiveSnapshot(raw)
  assert.equal(f.client.closed, true)
  assert.equal(f.accepted.length, 0)
  assert.equal(f.errors.length, 1)
  assert.equal(f.client.snapshot, null)
  assert.equal(reads, 0)
})

test('corpse pose accepts only an explicit true marker without executing marker getters', () => {
  const raw = deathPose()
  raw.death.corpse = true
  assert.equal(api.readOriginalSourcePose(raw).death.corpse, true)
  for (const value of [false, 0, 1, null, 'true']) {
    const bad = deathPose()
    bad.death.corpse = value
    assert.throws(() => api.readOriginalSourcePose(bad), /source pose/)
  }
  let reads = 0
  const bad = deathPose()
  Object.defineProperty(bad.death, 'corpse', {
    enumerable: true,
    get() {
      reads++
      return true
    },
  })
  assert.throws(() => api.readOriginalSourcePose(bad), /source pose/)
  assert.equal(reads, 0)
})

test('corpse presentation isolates shared flags and restores the original instance flags after epoch change and teardown', async t => {
  const f = replica(t),
    original = f.player.base.flags,
    other = { flags: original }
  let refreshes = 0
  f.sprite.refreshTerrainPresentation = () => {
    refreshes++
  }
  f.sprite.iso.parent = { sortDirty: false }
  const corpse = deathPose()
  corpse.death.corpse = true
  f.apply(snapshot(1, corpse))
  await f.settle()
  assert.equal(f.player.base.flags === original, false)
  assert.equal(f.player.base.flags.has('Flat'), true)
  assert.equal(f.player.base.flags.has('NoBlock'), true)
  assert.equal(other.flags.has('Flat'), false)
  assert.equal(other.flags.has('NoBlock'), false)
  assert.equal(f.sprite.iso.parent.sortDirty, true)
  assert.equal(refreshes, 1)
  const installed = f.player.base.flags
  f.apply(snapshot(2, corpse))
  await f.settle()
  assert.equal(f.player.base.flags === installed, true)
  assert.equal(refreshes, 1)
  f.apply(snapshot(3, deathPose(), { epoch: 2 }))
  await f.settle()
  assert.equal(f.player.base.flags === original, true)
  assert.equal(refreshes, 2)
  f.apply(snapshot(4, corpse, { epoch: 2 }))
  await f.settle()
  assert.equal(f.player.base.flags.has('NoBlock'), true)
  f.client.stop()
  assert.equal(f.player.base.flags === original, true)
  assert.equal(other.flags.has('Flat'), false)
})

test('destroyed corpse marker requires a corpse and rejects getters before client delivery', () => {
  const corpse = deathPose()
  corpse.death.corpse = true
  corpse.death.destroyed = true
  assert.equal(api.readOriginalSourcePose(corpse).death.destroyed, true)
  for (const value of [false, 0, 1, null, 'true']) {
    const bad = clone(corpse)
    bad.death.destroyed = value
    assert.throws(() => api.readOriginalSourcePose(bad), /source pose/)
  }
  const missing = clone(corpse)
  delete missing.death.corpse
  assert.throws(() => api.readOriginalSourcePose(missing), /source pose/)
  let reads = 0
  const accessor = clone(corpse)
  Object.defineProperty(accessor.death, 'destroyed', {
    enumerable: true,
    get() {
      reads++
      return true
    },
  })
  assert.throws(() => api.readOriginalSourcePose(accessor), /source pose/)
  assert.equal(reads, 0)
})

test('an already presented corpse becomes Destroyed and an earlier living epoch restores its original flags', async t => {
  const f = replica(t),
    original = f.player.base.flags,
    corpse = deathPose()
  corpse.death.corpse = true
  f.sprite.refreshTerrainPresentation = () => {}
  f.sprite.iso.parent = { sortDirty: false }
  f.apply(snapshot(1, corpse))
  await f.settle()
  assert.equal(f.player.base.flags.has('Destroyed'), false)
  const expired = clone(corpse)
  expired.death.destroyed = true
  f.apply(snapshot(2, expired))
  await f.settle()
  assert.equal(f.player.base.flags.has('Destroyed'), true)
  assert.equal(f.sprite.iso.visible, false)
  assert.equal(f.client.captureExamineTarget('0'), null)
  assert.equal(f.player.base.flags.has('NoBlock'), true)
  assert.equal(original.has('Destroyed'), false)
  const installed = f.player.base.flags
  f.apply(snapshot(3, expired))
  await f.settle()
  assert.equal(f.player.base.flags === installed, true)
  f.apply(snapshot(4, { direction: 0, screenOffset: [0, 0], animation: null }, { epoch: 2 }))
  await f.settle()
  assert.equal(f.player.base.flags === original, true)
  assert.equal(original.has('Flat'), false)
  assert.equal(original.has('Destroyed'), false)
  assert.equal(f.sprite.iso.visible, true)
  assert.equal(typeof f.client.captureExamineTarget('0'), 'function')
  assert.equal(f.errors.length, 0)
})

test('announced FallDown/GetUp use unarmed committed frames without installing corpse flags', async t => {
  const f = replica(t),
    flags = f.player.base.flags
  let revision = 0
  for (const animation of ['FallDown', 'GetUp'])
    for (const frame of [0, 5, 7]) {
      f.apply(
        snapshot(
          ++revision,
          { direction: 2, screenOffset: [0, 0], animation: null, knockdown: { frame, weapon: 0, animation } },
          { paused: true },
        ),
      )
      await f.settle()
      assert.equal(f.player.visual.classes.current.animation, animation)
      assert.deepEqual(f.visuals.at(-1), { animation, weapon: 'Unarmed', shield: 'None' })
      assert.equal(f.sprite.frame, frame)
      f.client.step(60000, 60000)
      assert.equal(f.sprite.frame, frame)
      assert.equal(f.player.base.flags === flags, true)
      assert.equal(flags.has('Flat'), false)
      assert.equal(flags.has('NoBlock'), false)
      assert.equal(flags.has('Destroyed'), false)
    }
  f.apply(snapshot(++revision, { direction: 2, screenOffset: [0, 0], animation: null }))
  await f.settle()
  assert.equal(f.player.visual.classes.current.animation, 'Stand')
  assert.equal(f.sprite.frame, 0)
  assert.deepEqual(f.errors, [])
})
