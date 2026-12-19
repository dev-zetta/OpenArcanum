// SPDX-License-Identifier: GPL-3.0-or-later
// Publication lifecycle only. Owned presentation rows prime the real audience
// cache; they do not stand in for the server's private source-admission proof.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const root = path.resolve(__dirname, '../../..')
let api: any

before(async () => {
  const { build } = await import('esbuild')
  const built = await build({
    absWorkingDir: root,
    stdin: {
      contents: `export {AuthorityServer, PROTOCOL_VERSION} from './server/authority/AuthorityServer';
      export {default as AuthorityAi} from './server/authority/AuthorityAi';
      export {default as AuthorityCritterTerrainState} from './server/authority/AuthorityCritterTerrainState';
      export {default as AuthorityResources} from './server/authority/AuthorityResources';
      export {default as Manager} from './shared/entity/Manager';
      export {default as Publication, NativeItemAudienceLimitError, nativeItemTemplateDeclaration} from './server/authority/AuthorityNativeItemPublication';
      export {NATIVE_ITEM_OBJECT_LIMIT} from './shared/entity/NativeItemProjection';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-server-native-publication.ts',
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
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))

const mapId = 'Owned publication lifecycle'
async function fixture(t: import('node:test').TestContext) {
  // The constructor does not read dataPath until loadWorld is called.
  const server = new api.AuthorityServer({
    dataPath: path.join(root, 'local-tmp', 'unused-publication-fixture'),
    mapId,
  })
  server.core = {} // This fixture does not own or change process-wide AGate.
  // Successful snapshots require the actual registered controlled allocation
  // and its world-owned terrain state, even with no NPCs. Publication records
  // below remain the test's independently owned public source inputs.
  const events = new EventEmitter(),
    raw = {
      Base: { type: 'Pc', prototype: 910099, location: [2, 3], offset: [0, 0], flags: [] },
      Critter: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0 },
      Pc: { flags: [], background: 0 },
    }
  const manager = new api.Manager({
    options: { headless: true },
    events,
    assetLoader: {
      async loadJsonFile() {
        return structuredClone(raw)
      },
    },
  })
  await manager.loadPrototype('910099', 'owned-publication-pc.json')
  const map = { id: mapId, entityManager: manager, world: { events }, engine: { events } }
  const player = await manager.newEntity('0', { Base: { prototype: 910099 } })
  player.sourcePath = 'owned-publication-pc.json'
  player.map = map
  server.map = map
  server.ai = new api.AuthorityAi(map, null)
  server.ais.set(mapId, server.ai)
  server.maps.set(mapId, map)
  server.critterTerrainState = new api.AuthorityCritterTerrainState({ manager, maps: server.maps, player })
  server.resources = new api.AuthorityResources({
    map,
    player,
    progression: { stateForDraft: () => null },
    ownedRules: null,
    assertDraft() {
      throw Error('Publication fixture has no resource draft')
    },
    publishVitals() {},
  })
  t.after(async () => {
    await server.stop()
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
  })
  const declaration = api.nativeItemTemplateDeclaration({
    Base: { type: 'Food', prototype: 10125, location: [0, 0], offset: [0, 0], flags: ['Flat', 'NoBlock'] },
    Visual: {
      classes: {
        current: {
          type: 'Item',
          artIdentityVersion: 1,
          rawId: 0x60000003,
          resourcePath: 'Original/item/owned-publication-lifecycle',
          stage: 'North',
          frame: 0,
          palette: 0,
        },
      },
      render: { flags: [], alpha: 255, scale: 100 },
    },
  })
  const record = {
    id: 'owned:announced-food',
    prototypeId: declaration.prototypeId,
    templateHash: declaration.templateHash,
    active: true,
    destroyed: false,
    ground: true,
    mapId,
    location: [2, 3],
    offset: [0, 0],
    wading: false,
  }
  const prime = () => {
    const publisher = new api.Publication([declaration])
    assert.equal(publisher.project([record], mapId).objects.length, 1)
    return publisher
  }
  server.nativeItemDefinitions = [declaration]
  return { server, player, declaration, record, prime }
}

function socketFixture() {
  const handlers = new Map<string, (...args: any[]) => any>(),
    rooms: string[] = [],
    events: string[] = []
  const messages: { name: string; payload: any }[] = [],
    disconnects: { close: boolean; joined: boolean }[] = []
  const socket: any = {
    data: { role: 'owner' },
    on(name: string, handler: (...args: any[]) => any) {
      handlers.set(name, handler)
    },
    join(room: string) {
      rooms.push(room)
    },
    emit(name: string, payload: any) {
      events.push(name)
      messages.push({ name, payload })
    },
    disconnect(close: boolean) {
      disconnects.push({ close, joined: socket.data.joined })
      return socket
    },
  }
  return { socket, handlers, rooms, events, messages, disconnects }
}

test('stopping with known public rows suppresses snapshots and publication before socket shutdown finishes', async t => {
  const { server, player, record, prime } = await fixture(t),
    { socket, events } = socketFixture()
  socket.data.joined = true
  server.player = player
  const audience = prime(),
    diagnostic = prime()
  server.nativeItemAudiences.set(socket, audience)
  server.nativeItemDiagnosticAudience = diagnostic
  let release!: () => void,
    closed = 0,
    roomEvents = 0
  server.loadingWorld = new Promise<void>(resolve => {
    release = resolve
  })
  server.io = {
    sockets: { sockets: new Map([['owned-socket', socket]]) },
    close(done: () => void) {
      closed++
      done()
    },
    to() {
      return {
        emit() {
          roomEvents++
        },
      }
    },
  }
  server.revision = 9
  server.mutationRevision = 7
  const stopping = server.stop()
  try {
    assert.equal(server.stopped, true)
    assert.equal(closed, 0, 'socket closure waits for the outstanding world load')
    // Without the stopped gate, the known audience sees an empty source roster
    // and throws "known retained source omitted" during this asynchronous gap.
    assert.equal(server.getSnapshot(socket), null)
    assert.equal(server.getSnapshot(), null)
    assert.equal(
      audience.project([record], mapId).objects.length,
      1,
      'stop has not prematurely cleared a live audience',
    )
    server.publish()
    assert.equal(server.revision, 9)
    assert.equal(server.mutationRevision, 7)
    assert.equal(events.length, 0)
    assert.equal(roomEvents, 0)
  } finally {
    release()
    await stopping
  }
  assert.equal(closed, 1)
  assert.equal(server.getSnapshot(socket), null)
  assert.equal(server.nativeItemAudiences.has(socket), false)
  assert.equal(server.nativeItemDiagnosticAudience, null)
  assert.equal(
    diagnostic.project([{ ...record, ground: false }], mapId).objects.length,
    0,
    'shutdown cleared retained diagnostic history',
  )
  assert.equal(await server.stop(), undefined)
  assert.equal(closed, 1, 'repeated shutdown does not close transport twice')
})

test('joins cannot create audience history or rooms before the player is ready or while stopping', async t => {
  const { server, player } = await fixture(t),
    { socket, handlers, rooms } = socketFixture()
  server.onConnection(socket)
  const responses: any[] = [],
    join = handlers.get('authority:join')!
  try {
    join({ version: api.PROTOCOL_VERSION }, (response: any) => responses.push(response))
    assert.equal(responses.length, 1)
    assert.equal(responses[0].ok, false)
    assert.equal(responses[0].code, 'SERVER_STOPPED')
    assert.equal(socket.data.joined, false)
    assert.equal(rooms.length, 0)
    assert.equal(server.nativeItemAudiences.has(socket), false)
    server.player = player
    server.stopped = true
    join({ version: api.PROTOCOL_VERSION }, (response: any) => responses.push(response))
    assert.equal(responses.length, 2)
    assert.equal(responses[1].ok, false)
    assert.equal(responses[1].code, 'SERVER_STOPPED')
    assert.equal(socket.data.joined, false)
    assert.equal(rooms.length, 0)
    assert.equal(server.nativeItemAudiences.has(socket), false)
  } finally {
    await server.stop()
  }
})

test('disconnect clears only that audience disclosure history, so held rows cannot leak on reuse', async t => {
  const { server, record, prime } = await fixture(t),
    first = socketFixture(),
    second = socketFixture()
  server.onConnection(first.socket)
  server.onConnection(second.socket)
  const oldAudience = prime(),
    otherAudience = prime()
  server.nativeItemAudiences.set(first.socket, oldAudience)
  server.nativeItemAudiences.set(second.socket, otherAudience)
  try {
    first.handlers.get('disconnect')!()
    assert.equal(server.nativeItemAudiences.has(first.socket), false)
    assert.equal(
      server.nativeItemAudiences.get(second.socket) === otherAudience,
      true,
      'another socket retains its own exact audience',
    )
    assert.equal(
      oldAudience.project([{ ...record, ground: false }], mapId).objects.length,
      0,
      'a disconnected audience cannot disclose a now-private identity',
    )
    const retained = otherAudience.project([{ ...record, ground: false }], mapId)
    assert.equal(retained.objects.length, 1)
    assert.equal(retained.objects[0].state, 'hidden')
  } finally {
    await server.stop()
  }
})

test('failed snapshot enqueue retires only that audience and later sockets still receive committed state', async t => {
  const { server, player, declaration, record } = await fixture(t),
    failed = socketFixture(),
    later = socketFixture()
  server.player = player
  let records = [record]
  server.nativeItemRecords = () => records // publication inputs only; no gameplay/source admission fixture
  const failedAudience = new api.Publication([declaration])
  server.nativeItemAudiences.set(failed.socket, failedAudience)
  failed.socket.data.joined = later.socket.data.joined = true
  failed.socket.emit = () => {
    throw Error('owned synchronous enqueue failure')
  }
  server.io = {
    sockets: {
      sockets: new Map([
        ['failed', failed.socket],
        ['later', later.socket],
      ]),
    },
    close(done: () => void) {
      done()
    },
    to() {
      return { emit() {} }
    },
  }
  const revision = server.revision
  try {
    assert.doesNotThrow(() => server.publish())
    assert.equal(server.revision, revision + 1, 'committed publication revision is not rolled back')
    assert.equal(record.ground, true)
    assert.equal(record.active, true)
    assert.equal(failed.socket.data.joined, false)
    assert.equal(server.nativeItemAudiences.has(failed.socket), false)
    assert.deepEqual(failed.disconnects, [{ close: true, joined: false }])
    assert.equal(later.socket.data.joined, true)
    assert.equal(later.disconnects.length, 0)
    assert.equal(later.messages.length, 1)
    assert.equal(later.messages[0].name, 'authority:snapshot')
    assert.equal(later.messages[0].payload.nativeItems.objects[0].id, record.id)
    assert.deepEqual(later.messages[0].payload.critterTerrain, { version: 1, objects: [{ id: '0', wading: false }] })
    records = [{ ...record, ground: false }]
    assert.equal(
      failedAudience.project(records, mapId).objects.length,
      0,
      'retirement clears the failed cached first disclosure',
    )
    server.onConnection(failed.socket)
    let response: any
    failed.handlers.get('authority:join')!({ version: api.PROTOCOL_VERSION }, (value: any) => {
      response = value
    })
    assert.equal(response.ok, true)
    assert.equal(
      response.snapshot.nativeItems.objects.length,
      0,
      'reusing the retired socket identity cannot disclose the now-held object',
    )
  } finally {
    await server.stop()
  }
})

test('audience lifetime overflow retires only the full connection while a new audience still publishes', async t => {
  const { server, player, declaration, record } = await fixture(t),
    full = socketFixture(),
    fresh = socketFixture(),
    limit = api.NATIVE_ITEM_OBJECT_LIMIT
  server.player = player
  const old = Array.from({ length: limit }, (_, index) => ({ ...record, id: 'old-budget:' + index }))
  const audience = new api.Publication([declaration])
  audience.project(old, mapId)
  const held = old.map(value => ({ ...value, ground: false }))
  server.nativeItemRecords = () => [...held, { ...record, id: 'new-public' }]
  server.nativeItemAudiences.set(full.socket, audience)
  full.socket.data.joined = fresh.socket.data.joined = true
  server.io = {
    sockets: {
      sockets: new Map([
        ['full', full.socket],
        ['fresh', fresh.socket],
      ]),
    },
    close(done: () => void) {
      done()
    },
    to() {
      return { emit() {} }
    },
  }
  try {
    assert.doesNotThrow(() => server.publish())
    assert.equal(full.socket.data.joined, false)
    assert.equal(full.messages.length, 0)
    assert.deepEqual(full.disconnects, [{ close: true, joined: false }])
    assert.equal(server.nativeItemAudiences.has(full.socket), false)
    assert.equal(audience.project(held, mapId).objects.length, 0, 'retired audience cache has been cleared')
    assert.equal(fresh.disconnects.length, 0)
    assert.equal(fresh.messages.length, 1)
    assert.equal(fresh.messages[0].payload.nativeItems.objects.length, 1)
    assert.equal(fresh.messages[0].payload.nativeItems.objects[0].id, 'new-public')
  } finally {
    await server.stop()
  }
})

test('initial join rejects an over-budget roster before joining rooms or acknowledging success', async t => {
  const { server, player, record } = await fixture(t),
    connection = socketFixture(),
    limit = api.NATIVE_ITEM_OBJECT_LIMIT
  server.player = player
  server.nativeItemRecords = () =>
    Array.from({ length: limit + 1 }, (_, index) => ({ ...record, id: 'initial-budget:' + index }))
  server.onConnection(connection.socket)
  const responses: any[] = [],
    revision = server.revision
  try {
    assert.doesNotThrow(() =>
      connection.handlers.get('authority:join')!({ version: api.PROTOCOL_VERSION }, (value: any) =>
        responses.push(value),
      ),
    )
    assert.equal(responses.length, 1)
    assert.equal(responses[0].ok, false)
    assert.equal(responses[0].code, 'NATIVE_ITEM_AUDIENCE_LIMIT')
    assert.equal(connection.rooms.length, 0)
    assert.equal(connection.events.length, 0)
    assert.equal(connection.socket.data.joined, false)
    assert.deepEqual(connection.disconnects, [{ close: true, joined: false }])
    assert.equal(server.nativeItemAudiences.has(connection.socket), false)
    assert.equal(server.revision, revision)
  } finally {
    await server.stop()
  }
})

test('a throwing success join acknowledgement retires and clears its already projected audience', async t => {
  const { server, player, record } = await fixture(t),
    connection = socketFixture()
  server.player = player
  server.nativeItemRecords = () => [record]
  server.onConnection(connection.socket)
  let projected: any
  try {
    assert.doesNotThrow(() =>
      connection.handlers.get('authority:join')!({ version: api.PROTOCOL_VERSION }, () => {
        projected = server.nativeItemAudiences.get(connection.socket)
        throw Error('owned join acknowledgement failure')
      }),
    )
    assert.ok(projected)
    assert.equal(connection.socket.data.joined, false)
    assert.deepEqual(connection.disconnects, [{ close: true, joined: false }])
    assert.equal(server.nativeItemAudiences.has(connection.socket), false)
    assert.equal(projected.project([{ ...record, ground: false }], mapId).objects.length, 0)
  } finally {
    await server.stop()
  }
})

test('shared native projection faults propagate rather than retiring any connection', async t => {
  const { server, player, record } = await fixture(t),
    first = socketFixture(),
    later = socketFixture()
  server.player = player
  server.nativeItemRecords = () => [record, { ...record, id: 'bad-shared-source', templateHash: '0'.repeat(64) }]
  first.socket.data.joined = later.socket.data.joined = true
  server.io = {
    sockets: {
      sockets: new Map([
        ['first', first.socket],
        ['later', later.socket],
      ]),
    },
    close(done: () => void) {
      done()
    },
    to() {
      return { emit() {} }
    },
  }
  try {
    assert.throws(() => server.publish(), /invalid or duplicate retained source record/)
    assert.equal(first.socket.data.joined, true)
    assert.equal(later.socket.data.joined, true)
    assert.equal(first.disconnects.length, 0)
    assert.equal(later.disconnects.length, 0)
    assert.equal(later.messages.length, 0)
    const joining = socketFixture()
    server.onConnection(joining.socket)
    let acknowledgements = 0
    assert.throws(
      () =>
        joining.handlers.get('authority:join')!({ version: api.PROTOCOL_VERSION }, () => {
          acknowledgements++
        }),
      /invalid or duplicate retained source record/,
    )
    assert.equal(acknowledgements, 0)
    assert.equal(joining.rooms.length, 0)
    assert.equal(joining.disconnects.length, 0)
  } finally {
    await server.stop()
  }
})
