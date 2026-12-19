// SPDX-License-Identifier: GPL-3.0-or-later
// Run intent/capability and real ClientEngine/AuthorityClient composition only.
// Owned Manager/Render replicas do not claim Server gait admission or native
// gameplay acceptance; actual active gait remains the announced sourcePose.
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
          "export {readSnapshotMovementModes} from './shared/MovementModes'",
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

function withModes(value: any): any {
  value.movementModes = ['walk', 'run']
  return value
}
function idle(): any {
  return { direction: 4, screenOffset: [0, 0], animation: null }
}

test('exact movement capability is copied and frozen while malformed tuples and getters refuse without execution', () => {
  const raw = { movementModes: ['walk', 'run'] },
    modes = api.readSnapshotMovementModes(raw)
  assert.deepEqual(modes, ['walk', 'run'])
  assert.equal(Object.isFrozen(modes), true)
  raw.movementModes[0] = 'run'
  assert.deepEqual(modes, ['walk', 'run'])
  assert.equal(api.readSnapshotMovementModes({}), undefined)
  for (const value of [
    undefined,
    null,
    false,
    [],
    ['walk'],
    ['run', 'walk'],
    ['walk', 'run', 'fly'],
    Object.assign(['walk', 'run'], { extra: true }),
    ['walk', ,],
  ])
    assert.throws(() => api.readSnapshotMovementModes({ movementModes: value }), /movement modes/)
  let calls = 0
  const index = ['walk', 'run']
  Object.defineProperty(index, '0', {
    get() {
      calls++
      throw Error('unreached index')
    },
  })
  const root = {}
  Object.defineProperty(root, 'movementModes', {
    get() {
      calls++
      throw Error('unreached marker')
    },
  })
  assert.throws(() => api.readSnapshotMovementModes(root), /own data|movement modes/)
  assert.throws(() => api.readSnapshotMovementModes({ movementModes: index }), /movement modes/)
  assert.throws(() => api.readSnapshotMovementModes(Object.create({ movementModes: ['walk', 'run'] })), /own data/)
  assert.equal(calls, 0)
})
test('actual transport retains one immutable capability profile and ignores older revisions before reading their marker', t => {
  const f = network(t),
    first = withModes(snapshot(2, idle()))
  f.client.receiveSnapshot(first)
  assert.equal(f.client.closed, false)
  first.movementModes[1] = 'fly'
  assert.deepEqual(f.client.snapshot.movementModes, ['walk', 'run'])
  assert.equal(Object.isFrozen(f.client.snapshot.movementModes), true)
  let reads = 0
  const old = snapshot(1, idle())
  Object.defineProperty(old, 'movementModes', {
    get() {
      reads++
      throw Error('stale packet must stay ignored')
    },
  })
  f.client.receiveSnapshot(old)
  assert.equal(reads, 0)
  assert.equal(f.client.closed, false)
  f.client.receiveSnapshot(withModes(snapshot(3, idle())))
  assert.equal(f.client.closed, false)
  f.client.receiveSnapshot(snapshot(4, idle()))
  assert.equal(f.client.closed, true)
  assert.match(f.errors[0].message, /profile changed/)
})
test('actual transport rejects malformed or newly introduced request profiles before accepting a new snapshot', t => {
  for (const value of [null, ['walk'], ['run', 'walk'], ['walk', 'run', 'fly']]) {
    const f = network(t),
      bad = snapshot(1, idle())
    bad.movementModes = value
    f.client.receiveSnapshot(bad)
    assert.equal(f.client.closed, true)
    assert.equal(f.accepted.length, 0)
    assert.match(f.errors[0].message, /movement modes/)
  }
  const f = network(t)
  f.client.receiveSnapshot(snapshot(1))
  f.client.receiveSnapshot(withModes(snapshot(2, idle())))
  assert.equal(f.client.closed, true)
  assert.match(f.errors[0].message, /profile changed/)
})
function commandTransport(t: import('node:test').TestContext, modes: boolean) {
  const f = network(t),
    packets: any[] = []
  f.client.receiveSnapshot(modes ? withModes(snapshot(1, idle())) : snapshot(1))
  f.client.nextId = 4
  const socket: any = {
    connected: true,
    timeout(ms: number) {
      assert.equal(ms, 10000)
      return this
    },
    async emitWithAck(event: string, payload: any) {
      packets.push({ event, payload: structuredClone(payload) })
      return {
        ok: true,
        version: api.AUTHORITY_PROTOCOL_VERSION,
        id: payload.id,
        actorId: payload.actorId,
        status: 'completed',
        revision: 2,
        path: [[2, 2], payload.target],
      }
    },
    removeAllListeners() {},
    disconnect() {
      this.connected = false
    },
  }
  f.client.socket = socket
  return { ...f, packets }
}
test('actual Move RPC sends one optional boolean intent and keeps legacy target-only payload unchanged', async t => {
  const source = commandTransport(t, true)
  await source.client.move('0', [3, 3], true)
  await source.client.move('0', [4, 4], false)
  await source.client.move('0', [5, 5])
  assert.deepEqual(
    source.packets.map((v: any) => v.payload),
    [
      {
        version: api.AUTHORITY_PROTOCOL_VERSION,
        id: 4,
        actorId: '0',
        type: 'move',
        target: [3, 3],
        runRequested: true,
      },
      {
        version: api.AUTHORITY_PROTOCOL_VERSION,
        id: 5,
        actorId: '0',
        type: 'move',
        target: [4, 4],
        runRequested: false,
      },
      { version: api.AUTHORITY_PROTOCOL_VERSION, id: 6, actorId: '0', type: 'move', target: [5, 5] },
    ],
  )
  const legacy = commandTransport(t, false)
  await legacy.client.move('0', [3, 3])
  assert.equal(Object.hasOwn(legacy.packets[0].payload, 'runRequested'), false)
  for (const value of [0, 1, 'run', null, {}]) await assert.rejects(source.client.move('0', [3, 3], value), /boolean/)
  await assert.rejects(legacy.client.move('0', [3, 3], true), /unavailable/)
  await assert.rejects(legacy.client.move('0', [3, 3], false), /unavailable/)
  assert.equal(source.client.nextId, 7)
  assert.equal(legacy.client.nextId, 5)
  assert.equal(source.packets.length, 3)
  assert.equal(legacy.packets.length, 1)
})
test('real ClientEngine session preference persists across subsequent Moves without choosing or editing the active gait', async t => {
  const f = replica(t)
  f.apply(withModes(snapshot(1, idle())))
  await f.settle()
  const calls: any[][] = []
  let next = 10
  f.client.authority.nextId = next
  f.client.authority.move = async (...args: any[]) => {
    calls.push(args)
    return { id: next++, status: 'completed', path: [[2, 2], args[1]] }
  }
  const original = JSON.stringify(f.client.authorityState.actors[0].sourcePose),
    art = f.player.visual.classes.current
  assert.deepEqual(f.client.movementModeState, { modes: ['walk', 'run'], selected: 'walk' })
  f.client.setMovementMode('run')
  assert.equal(calls.length, 0, 'changing preference is not a world command')
  await f.client.moveAuthoritativePlayer([3, 3])
  await f.client.moveAuthoritativePlayer([4, 4])
  f.client.setMovementMode('walk')
  await f.client.moveAuthoritativePlayer([5, 5])
  assert.deepEqual(
    calls.map(v => v[2]),
    [true, true, false],
  )
  assert.equal(f.client.movementModeState.selected, 'walk')
  assert.equal(JSON.stringify(f.client.authorityState.actors[0].sourcePose), original)
  assert.equal(art.animation, 'Stand')
  assert.equal(f.sprite.frame, 0)
  const legacy = replica(t)
  legacy.apply(snapshot(1))
  await legacy.settle()
  let args: any[] = []
  legacy.client.authority.move = async (...values: any[]) => {
    args = values
    return { id: 1, status: 'completed', path: [[2, 2], values[1]] }
  }
  await legacy.client.moveAuthoritativePlayer([3, 3])
  assert.equal(args.length, 2)
  assert.throws(() => legacy.client.setMovementMode('run'), /unavailable/)
})
test('real engine keeps Run preference separate from actual Walk and preserves active paused readiness guards', async t => {
  const f = replica(t)
  f.apply(withModes(snapshot(1, idle())))
  await f.settle()
  f.client.setMovementMode('run')
  for (const mode of ['walk', 'run'])
    for (const paused of [false, true]) {
      const revision = f.client.authorityState.revision + 1
      f.apply(withModes(snapshot(revision, pose(3, 2, [8, 0], mode), { paused })))
      await f.settle()
      assert.equal(f.client.movementModeState.selected, 'run')
      assert.equal(f.player.visual.classes.current.animation, mode === 'run' ? 'Run' : 'Walk')
      assert.throws(() => f.client.setMovementMode('walk'), { code: paused ? 'PAUSED' : 'BUSY' })
      assert.equal(f.client.movementModeState.selected, 'run')
    }
  f.apply(withModes(snapshot(f.client.authorityState.revision + 1, idle())))
  await f.settle()
  f.client.setMovementMode('walk')
  assert.equal(f.client.movementModeState.selected, 'walk')
  assert.throws(() => f.client.setMovementMode('fly'), /Invalid movement preference/)
})
test('direct engine rejects capability drift before changing an existing genuine replica', async t => {
  const f = replica(t)
  f.apply(withModes(snapshot(1, idle())))
  await f.settle()
  f.client.setMovementMode('run')
  const old = f.client.authorityState,
    at = [f.player.base.location.x, f.player.base.location.y]
  assert.throws(() => f.apply(snapshot(2, idle())), /profile changed/)
  assert.equal(f.client.authorityState === old, true)
  assert.deepEqual([f.player.base.location.x, f.player.base.location.y], at)
  let calls = 0
  const malformed = snapshot(2, idle())
  Object.defineProperty(malformed, 'movementModes', {
    get() {
      calls++
      throw Error('unreached direct getter')
    },
  })
  assert.throws(() => f.client.applyAuthoritySnapshot(malformed), /own data|movement modes/)
  assert.equal(calls, 0)
})
test('stopping a real engine retires its session preference and notifies the UI without retaining a Run selection', async t => {
  const f = replica(t)
  f.apply(withModes(snapshot(1, idle())))
  await f.settle()
  f.client.setMovementMode('run')
  const updates: any[] = []
  f.client.events.on('Player:MovementModeUpdated', (state: any) => updates.push(state))
  f.client.stop()
  assert.equal(updates.at(-1), null)
  assert.deepEqual(f.client.movementModeState, { modes: null, selected: 'walk' })
  assert.throws(() => f.client.setMovementMode('run'), /not ready/)
})
export type {}
