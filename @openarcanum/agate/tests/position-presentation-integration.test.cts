// SPDX-License-Identifier: GPL-3.0-or-later
// Real transport and ClientEngine transition methods with bounded owned wire,
// cached-map and render delegates. No GPU/native/full-profile acceptance claim.
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: any
const WORLD = '0123456789abcdef0123456789abcdef',
  MAPS = ['Owned home', 'Owned middle', 'Owned away']
const marker = (index = 0, epoch = 1, mapEpoch = index + 1) => ({
  version: 2,
  worldId: WORLD,
  positionEpoch: epoch,
  mapId: MAPS[index]!,
  mapEpoch,
})
const row = (sequence: number, stage: string, index = 0, epoch = 1, mapEpoch = index + 1) => ({
  ...marker(index, epoch, mapEpoch),
  sequence,
  revision: 500,
  stage,
  location: [7, 11],
})
function frame(revision = 1, index = 0, scriptEpoch = 1, enabled = true, positionEpoch = 1, mapEpoch = index + 1): any {
  return {
    version: AUTHORITY_PROTOCOL_VERSION,
    revision,
    mutationRevision: revision,
    mapId: MAPS[index],
    mapEpoch,
    scriptEpoch,
    ...(enabled ? { positionPresentation: marker(index, positionEpoch, mapEpoch) } : {}),
    travel: { mapIds: [...MAPS], targets: [] },
    actors: [{ id: '0', location: [20 + index, 30 + index] }],
    scriptObjects: [],
    scriptTargets: [],
    npcs: [],
    managedNpcs: { version: 1, objects: [] },
    generatedNpcs: { version: 1, templates: [], objects: [] },
    nativeItems: { version: 1, templates: [], objects: [] },
    nativeContainers: { version: 1, templates: [], objects: [] },
    itemLifecycle: { version: 1, objects: [] },
    critterTerrain: { version: 1, objects: [{ id: '0', wading: false }] },
  }
}
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {default as AuthorityClient} from './client/network/AuthorityClient';
    export {default as ClientEngine} from './client/ClientEngine'; export {default as Location} from './shared/Location';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-position-integration.ts',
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
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename
  compiled.paths = module.paths
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function deferred() {
  let resolve!: (value?: unknown) => void
  const promise = new Promise<unknown>(yes => {
    resolve = yes
  })
  return { promise, resolve }
}
class Socket extends EventEmitter {
  connected = false
  readonly initial: any
  constructor(initial: any) {
    super()
    this.initial = initial
  }
  connect() {
    queueMicrotask(() => {
      this.connected = true
      this.emit('connect')
    })
  }
  timeout() {
    return this
  }
  async emitWithAck() {
    return {
      ok: true,
      version: AUTHORITY_PROTOCOL_VERSION,
      role: 'owner',
      actorId: '0',
      nextCommandId: 1,
      conversationConnectionId: 'a'.repeat(32),
      mapId: this.initial.mapId,
      snapshot: this.initial,
    }
  }
  disconnect() {
    this.connected = false
  }
}
async function fixture(t: import('node:test').TestContext, enabled = true) {
  const calls: any[] = [],
    errors: Error[] = [],
    acknowledgements: any[] = [],
    socket = new Socket(frame(1, 0, 1, enabled))
  const client: any = Object.create(api.ClientEngine.prototype),
    events = new EventEmitter(),
    maps = new Map<string, any>(),
    gates = MAPS.map(() => deferred())
  const world: any = {
    maps,
    async loadMap(id: string) {
      calls.push(['load', id])
      const index = MAPS.indexOf(id)
      await gates[index]!.promise
      return maps.get(id)
    },
    placeEntity(entity: any, map: any, point: any) {
      entity.map = map
      entity.base.location.set([point.x, point.y])
      calls.push(['place', map.id])
    },
  }
  for (const id of MAPS) maps.set(id, { id, world, objectGroup: {}, moveEntity() {} })
  const home = maps.get(MAPS[0]!),
    scene: any = {
      configurePositionPresentation(value: boolean) {
        calls.push(['owned', value])
      },
      retireMap(map: any) {
        calls.push(['retire', map.id])
      },
      async addMap(map: any) {
        calls.push(['map-ready', map.id])
      },
      async addEntity() {},
      sortGroup() {},
      setCameraLocation() {
        calls.push(['modern-landing-center'])
      },
      refreshPositionRoof(id: string, point: readonly number[]) {
        calls.push(['roof', id, [...point]])
      },
      refreshPositionWall(id: string, point: readonly number[]) {
        calls.push(['wall', id, [...point]])
      },
      capturePositionCamera(id: string, point: readonly number[]) {
        calls.push(['camera-anchor', id, [...point]])
      },
    }
  Object.assign(client, {
    gameEngine: { events, world },
    world,
    scene,
    map: home,
    ready: false,
    stopped: false,
    scriptEpoch: 1,
    player: { id: '0', map: home, base: { location: new api.Location([20, 30]) } },
    activeMapEpoch: 1,
    mapGeneration: 0,
    mapLoading: false,
    mapActivationPending: false,
    mapPresentationQueue: [],
    authorityVisualReady: Promise.resolve(),
    groundVisualReady: Promise.resolve(),
    npcVisualReady: Promise.resolve(),
    scriptVisualReady: Promise.resolve(),
    nativeItemVisualReady: Promise.resolve(),
    nativeContainerVisualReady: Promise.resolve(),
    objectLightVisualReady: Promise.resolve(),
  })
  // Projection intake is a separate tested boundary. These delegates leave the
  // actual FIFO, load/retire/readiness lifecycle and private journal methods live.
  client.prepareAuthorityNpcProjection = () => ({ npcs: [], npcEntities: new Map(), combatEntities: new Map() })
  client.commitAuthorityWorldProjection = () => {}
  for (const name of [
    'resetMapProjections',
    'reconcileNativeItemSprites',
    'reconcileNativeContainerSprites',
    'reconcileManagedNpcSprites',
    'reconcileItemLifecycleSprites',
    'disposeObjectLights',
    'applyScriptObjects',
    'applyAuthorityDoors',
    'applyAuthorityContainers',
    'applyAuthorityGroundItems',
    'queueNativeItemVisuals',
    'queueNativeContainerVisuals',
    'applyCombatProjection',
    'applyNpcPoses',
    'publishPauseState',
    'queueAuthorityAnimation',
    'publishTravel',
    'updateAuthorityPresentation',
    'reconcileCheckpoint',
    'reconcilePause',
    'applyObjectLightProjection',
    'initializeClientScripts',
  ])
    client[name] = () => {}
  client.combatAnimation = () => 'idle'
  client.getConversationSession = () => ({ observe() {}, async fetchJournal() {} })
  client.getCharacterSession = () => ({ observe() {} })
  client.getCompanionSession = () => ({ async fetch() {} })
  client.getCombatSession = () => ({ observe() {}, async fetch() {} })
  client.refreshInventory = async () => {}
  const transport = new api.AuthorityClient(
    { url: 'http://owned.invalid', token: 'owned-only', protocolVersion: AUTHORITY_PROTOCOL_VERSION },
    {
      onSnapshot: (value: any) => client.applyAuthoritySnapshot(value),
      onPosition: (value: any) => client.receivePositionPresentation(value),
      onError: (error: Error) => {
        errors.push(error)
      },
      socketFactory: () => socket,
    },
  )
  client.authority = transport
  socket.on('authority:position-ack', value => acknowledgements.push(value))
  t.after(() => {
    Reflect.get(client, 'disposePositionPresentation').call(client)
    transport.close()
  })
  await transport.start()
  client.ready = true
  Reflect.get(client, 'completePositionRendererContext').call(client, client.authorityState)
  return { client, transport, socket, calls, errors, acknowledgements, maps, gates }
}
test('actual private transport activates only a strict marker and ACKs completed captured callbacks without revision waiting', async t => {
  const f = await fixture(t)
  f.socket.emit('authority:position', row(1, 'roof'))
  f.socket.emit('authority:position', row(2, 'wall'))
  f.socket.emit('authority:position', row(3, 'camera'))
  assert.deepEqual(
    f.calls.filter(call => ['roof', 'wall', 'camera-anchor'].includes(call[0])),
    [
      ['roof', MAPS[0], [7, 11]],
      ['wall', MAPS[0], [7, 11]],
      ['camera-anchor', MAPS[0], [7, 11]],
    ],
  )
  assert.deepEqual(
    f.acknowledgements.map(value => [value.worldId, value.positionEpoch, value.sequence]),
    [
      [WORLD, 1, 1],
      [WORLD, 1, 2],
      [WORLD, 1, 3],
    ],
  )
  assert.equal(f.errors.length, 0)
  assert.equal(f.client.player.base.location.x, 20, 'wire stages never mutate projected actor pose')
})
test('absent marker preserves default presentation and rejects unsolicited private stages', async t => {
  const f = await fixture(t, false)
  assert.equal(f.client.positionPresentationSnapshot(), null)
  assert.equal(
    f.calls.some(call => call[0] === 'owned' && call[1] === true),
    false,
  )
  f.socket.emit('authority:position', row(1, 'roof'))
  assert.equal(f.transport.closed, true)
  assert.match(f.errors[0]!.message, /no admitted client profile/)
})
test('strict marker cannot disappear, alias another epoch or execute an accessor during snapshot admission', async t => {
  const f = await fixture(t),
    invalid = frame(2)
  delete invalid.positionPresentation
  f.socket.emit('authority:snapshot', invalid)
  assert.match(f.errors[0]!.message, /profile changed/)
  const g = await fixture(t),
    mismatch = frame(2)
  mismatch.positionPresentation.mapEpoch = 9
  g.socket.emit('authority:snapshot', mismatch)
  assert.match(g.errors[0]!.message, /context differs/)
  const h = await fixture(t),
    accessor = frame(2)
  let getters = 0
  Object.defineProperty(accessor, 'positionPresentation', {
    enumerable: true,
    get() {
      getters++
      return marker()
    },
  })
  h.socket.emit('authority:snapshot', accessor)
  assert.equal(getters, 0)
  assert.match(h.errors[0]!.message, /own data/)
})
test('real A→B→C activation preserves middle callbacks while script epochs advance and position epoch stays current', async t => {
  const f = await fixture(t)
  for (const [sequence, stage] of [
    [1, 'roof'],
    [2, 'wall'],
    [3, 'camera'],
  ] as const)
    f.socket.emit('authority:position', row(sequence, stage))
  f.socket.emit('authority:snapshot', frame(2, 1, 2))
  for (const [sequence, stage] of [
    [4, 'roof'],
    [5, 'wall'],
    [6, 'camera'],
  ] as const)
    f.socket.emit('authority:position', row(sequence, stage, 1))
  f.socket.emit('authority:snapshot', frame(3, 2, 3))
  for (const [sequence, stage] of [
    [7, 'roof'],
    [8, 'wall'],
    [9, 'camera'],
  ] as const)
    f.socket.emit('authority:position', row(sequence, stage, 2))
  assert.equal(
    f.calls.some(call => call[0] === 'roof' && call[1] === MAPS[1]),
    false,
    'unready middle map remains queued',
  )
  f.gates[1]!.resolve()
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(
    f.calls.some(call => call[0] === 'camera-anchor' && call[1] === MAPS[1]),
    true,
  )
  const middleCamera = f.calls.findIndex(call => call[0] === 'camera-anchor' && call[1] === MAPS[1]),
    retired = f.calls.findIndex(call => call[0] === 'retire' && call[1] === MAPS[1])
  assert.equal(
    middleCamera >= 0 && retired > middleCamera,
    true,
    'captured middle callbacks finish before next context retirement',
  )
  f.gates[2]!.resolve()
  await f.client.mapVisualReady
  assert.deepEqual(
    f.calls.filter(call => call[0] === 'roof').map(call => call[1]),
    MAPS,
  )
  assert.equal(f.client.map === f.maps.get(MAPS[2]!), true)
  assert.equal(f.acknowledgements.at(-1).sequence, 9)
  assert.equal(f.client.authorityState.scriptEpoch, 3)
  assert.equal(f.transport.snapshot.scriptEpoch, 3)
  assert.equal(f.client.positionPresentationSnapshot().context.positionEpoch, 1)
  assert.equal(
    f.acknowledgements.every(value => value.positionEpoch === 1),
    true,
  )
  assert.equal(f.errors.length, 0)
})
test('a missing intermediate map snapshot faults rather than applying its stage on the latest map', async t => {
  const f = await fixture(t)
  f.socket.emit('authority:position', row(1, 'roof', 1))
  f.socket.emit('authority:snapshot', frame(2, 2))
  assert.equal(f.transport.closed, true)
  assert.match(f.errors[0]!.message, /undrained source/)
  assert.equal(
    f.calls.some(call => call[0] === 'retire'),
    false,
  )
})
test('checkpoint session replacement expires old stages and stale ACKs cannot cross the transport', async t => {
  const f = await fixture(t)
  f.socket.emit('authority:position', row(1, 'roof'))
  f.socket.emit('authority:snapshot', frame(2, 0, 2, true, 2))
  f.socket.emit('authority:position', row(2, 'wall', 0, 1))
  f.socket.emit('authority:position', row(1, 'camera', 0, 2))
  assert.equal(f.calls.filter(call => call[0] === 'wall').length, 0)
  assert.deepEqual(f.acknowledgements.at(-1), { version: 2, worldId: WORLD, positionEpoch: 2, sequence: 1 })
  assert.throws(
    () => f.transport.acknowledgePosition({ version: 2, worldId: WORLD, positionEpoch: 1, sequence: 1 }),
    /no current owner session/,
  )
  assert.equal(f.errors.length, 0)
})
test('checkpoint position renewal during an asynchronous travel load expires its pending stages and old ACKs', async t => {
  const f = await fixture(t)
  f.socket.emit('authority:snapshot', frame(2, 1, 2))
  f.socket.emit('authority:position', row(1, 'roof', 1))
  f.socket.emit('authority:position', row(2, 'wall', 1))
  assert.equal(f.client.positionPresentationSnapshot().pending.length, 2)
  // A load renews both ordinary script state and the independent presentation
  // lifetime, with a new map epoch even when it returns to a cached map.
  f.socket.emit('authority:snapshot', frame(3, 0, 3, true, 2, 3))
  f.socket.emit('authority:position', row(3, 'camera', 1))
  f.socket.emit('authority:position', row(1, 'camera', 0, 2, 3))
  assert.equal(f.client.positionPresentationSnapshot().context.positionEpoch, 2)
  assert.throws(
    () => f.transport.acknowledgePosition({ version: 2, worldId: WORLD, positionEpoch: 1, sequence: 0 }),
    /no current owner session/,
  )
  f.gates[1]!.resolve()
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(
    f.calls.some(call => ['roof', 'wall', 'camera-anchor'].includes(call[0]) && call[1] === MAPS[1]),
    false,
  )
  f.gates[0]!.resolve()
  await f.client.mapVisualReady
  assert.deepEqual(
    f.calls.filter(call => ['roof', 'wall', 'camera-anchor'].includes(call[0])),
    [['camera-anchor', MAPS[0], [7, 11]]],
  )
  assert.deepEqual(f.acknowledgements, [{ version: 2, worldId: WORLD, positionEpoch: 2, sequence: 1 }])
  assert.equal(f.client.positionPresentationSnapshot().completedSequence, 1)
  assert.equal(f.client.authorityState.scriptEpoch, 3)
  assert.equal(f.errors.length, 0)
})
test('an ACK callback that replaces the epoch cannot advance the replacement journal watermark', async t => {
  const f = await fixture(t)
  f.socket.once('authority:position-ack', () => {
    f.socket.emit('authority:snapshot', frame(2, 0, 2, true, 2))
  })
  f.socket.emit('authority:position', row(1, 'roof'))
  assert.equal(f.client.positionPresentationSnapshot().context.positionEpoch, 2)
  assert.equal(f.client.positionPresentationSnapshot().completedSequence, 0)
  f.socket.emit('authority:position', row(1, 'camera', 0, 2))
  assert.deepEqual(
    f.acknowledgements.map(value => [value.positionEpoch, value.sequence]),
    [
      [1, 1],
      [2, 1],
    ],
  )
  assert.equal(f.client.positionPresentationSnapshot().completedSequence, 1)
  assert.equal(f.errors.length, 0)
})
test('private stages and ACKs require completed owner join even after an unsolicited valid snapshot', async t => {
  const gate = deferred(),
    errors: Error[] = [],
    stages: unknown[] = [],
    acknowledgements: unknown[] = []
  class JoiningSocket extends Socket {
    override async emitWithAck() {
      await gate.promise
      return super.emitWithAck()
    }
  }
  const socket = new JoiningSocket(frame()),
    transport = new api.AuthorityClient(
      { url: 'http://owned.invalid', token: 'owned-only', protocolVersion: AUTHORITY_PROTOCOL_VERSION },
      {
        onSnapshot() {},
        onPosition(value: unknown) {
          stages.push(value)
        },
        onError(error: Error) {
          errors.push(error)
        },
        socketFactory: () => socket,
      },
    )
  t.after(() => {
    gate.resolve()
    transport.close()
  })
  socket.on('authority:position-ack', value => acknowledgements.push(value))
  const started = transport.start().then(
    () => null,
    (error: Error) => error,
  )
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(socket.connected, true)
  socket.emit('authority:snapshot', frame())
  assert.equal(
    transport.snapshot.positionPresentation.worldId,
    WORLD,
    'snapshot alone cannot grant private channel ownership',
  )
  assert.throws(
    () => transport.acknowledgePosition({ version: 2, worldId: WORLD, positionEpoch: 1, sequence: 0 }),
    /no current owner session/,
  )
  assert.equal(acknowledgements.length, 0)
  socket.emit('authority:position', row(1, 'roof'))
  assert.equal(stages.length, 0)
  assert.equal(transport.closed, true)
  assert.match(errors[0]!.message, /no current owner session/)
  assert.match((await started)!.message, /no current owner session/)
})
