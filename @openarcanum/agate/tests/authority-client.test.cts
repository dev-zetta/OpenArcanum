const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const { critterTerrain } =
  require('./fixtures/client-critter-frame.cts') as import('./fixtures/client-critter-frame.cjs').ClientCritterFrameFixtures
;('use strict')

const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const Module = require('node:module') as typeof import('node:module')
const path = require('node:path') as typeof import('node:path')
const { before, test } = require('node:test') as typeof import('node:test')

let AuthorityClient
before(async () => {
  const { build } = await import('esbuild')
  const filename = path.resolve(__dirname, '../src/client/network/AuthorityClient.ts')
  const output = await build({
    entryPoints: [filename],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
  })
  const compiled = new Module(filename, module)
  compiled.filename = filename
  compiled.paths = Module._nodeModulePaths(path.dirname(filename))
  compiled._compile(output.outputFiles[0].text, filename)
  AuthorityClient = compiled.exports.default
})

function deferred() {
  let resolve, reject
  const promise = new Promise((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}

function snapshot(revision = 1) {
  return {
    version: AUTHORITY_PROTOCOL_VERSION as number,
    critterTerrain: critterTerrain('0'),
    revision,
    mutationRevision: revision,
    scriptEpoch: 1,
    scriptObjects: [],
    scriptTargets: [],
    generatedNpcs: { version: 1, templates: [], objects: [] },
    nativeContainers: { version: 1, templates: [], objects: [] },
    nativeItems: { version: 1, templates: [], objects: [] },
    itemLifecycle: { version: 1, objects: [] },
    managedNpcs: { version: 1, objects: [] },
    npcs: [],
    mapId: 'Synthetic map',
    actors: [{ id: '0', location: [92, 99] }],
  }
}

function joined(overrides = {}) {
  return {
    ok: true,
    version: AUTHORITY_PROTOCOL_VERSION as number,
    role: 'owner',
    actorId: '0',
    nextCommandId: 11,
    conversationConnectionId: 'a'.repeat(32),
    mapId: 'Synthetic map',
    snapshot: snapshot(),
    ...overrides,
  }
}

class FakeSocket extends EventEmitter {
  declare autoConnect: boolean
  declare autoJoin: boolean
  declare connected: boolean
  declare requests: Array<{
    event: string
    payload: unknown
    promise: Promise<unknown>
    resolve: (value: unknown) => void
    reject: (error: unknown) => void
  }>
  declare disconnectCount: number
  declare timeouts: number[]
  constructor({ connect = true, join = true } = {}) {
    super()
    this.autoConnect = connect
    this.autoJoin = join
    this.connected = false
    this.requests = []
    this.disconnectCount = 0
    this.timeouts = []
  }

  connect() {
    if (this.autoConnect)
      queueMicrotask(() => {
        this.connected = true
        this.emit('connect')
      })
  }

  timeout(ms: number) {
    this.timeouts.push(ms)
    return this
  }

  emitWithAck(event, payload) {
    const request = { event, payload, ...deferred() }
    this.requests.push(request)
    if (event === 'authority:join' && this.autoJoin) queueMicrotask(() => request.resolve(joined()))
    return request.promise
  }

  disconnect() {
    this.disconnectCount++
    this.connected = false
    this.emit('disconnect', 'io client disconnect')
  }

  loseConnection() {
    this.connected = false
    this.emit('disconnect', 'transport close')
  }
}

function fixture(t: import('node:test').TestContext, options = {}) {
  const socket = new FakeSocket(options)
  const snapshots = [],
    presentations = [],
    invalidations = [],
    errors = [],
    connections = [],
    conversations = []
  const client = new AuthorityClient(
    { url: 'http://127.0.0.1:12345', token: 'private-test-token', protocolVersion: AUTHORITY_PROTOCOL_VERSION },
    {
      onSnapshot: value => snapshots.push(value),
      onScriptedConversation: value => conversations.push(value),
      onPresentation: value => presentations.push(value),
      onInventoryInvalidated: value => invalidations.push(value),
      onError: error => errors.push(error),
      socketFactory(url, config) {
        connections.push({ url, config })
        return socket
      },
    },
  )
  t.after(() => client.close())
  return { client, socket, snapshots, presentations, invalidations, errors, connections, conversations }
}

const flush = () => new Promise<void>(resolve => setImmediate(resolve))

test('checkpoint requests have a finite bulk deadline while gameplay keeps its short deadline', async t => {
  const f = fixture(t)
  await f.client.start()
  for (const [type, timeout] of [
    ['pause', 10_000],
    ['save', 120_000],
    ['load', 120_000],
  ] as const) {
    const pending = f.client.command('0', type, {}),
      request = f.socket.requests.at(-1)
    assert.equal(f.socket.timeouts.at(-1), timeout)
    assert.equal(request.event, 'authority:command')
    request.resolve({
      ok: true,
      version: AUTHORITY_PROTOCOL_VERSION,
      id: (request.payload as any).id,
      actorId: '0',
      status: 'completed',
      result: { kind: type },
      revision: 1,
    })
    await pending
  }
  assert.equal(f.socket.requests.length, 4, 'one join and one request for each intention')
})

test('disconnect cancels a pending checkpoint without replaying the mutation', async t => {
  const f = fixture(t)
  await f.client.start()
  const pending = f.client.load('0'),
    rejected = assert.rejects(pending, /disconnected/)
  f.socket.loseConnection()
  await rejected
  assert.equal(f.client.closed, true)
  assert.equal(f.socket.requests.length, 2)
  await assert.rejects(f.client.load('0'), /not connected/)
  assert.equal(f.socket.requests.length, 2)
  assert.equal(f.errors.length, 1)
})

const scriptedPage = (changes = {}) => ({
  version: AUTHORITY_PROTOCOL_VERSION,
  connectionId: 'a'.repeat(32),
  sequence: 1,
  actorId: '0',
  mapId: 'Synthetic map',
  scriptEpoch: 1,
  revision: 1,
  result: {
    kind: 'conversation',
    targetId: 'owned-speaker',
    closed: false,
    conversationId: 'owned-private-capability',
  },
  ...changes,
})

test('scripted pages wait for their snapshot and consume no command or Talk intention', async t => {
  const f = fixture(t)
  await f.client.start()
  const next = f.client.nextId
  f.socket.emit('authority:scripted-conversation', scriptedPage({ revision: 2 }))
  assert.equal(f.conversations.length, 0)
  f.socket.emit('authority:snapshot', snapshot(2))
  assert.equal(f.conversations.length, 1)
  assert.equal(f.snapshots.at(-1).revision, 2)
  assert.equal(f.client.nextId, next)
  assert.equal(f.socket.requests.length, 1)
  assert.equal(f.errors.length, 0)
})
test('pre-join pages cannot poison the sequence of the joined connection', async t => {
  const f = fixture(t, { join: false }),
    opening = f.client.start()
  await flush()
  f.socket.emit('authority:scripted-conversation', scriptedPage({ connectionId: 'b'.repeat(32), sequence: 100 }))
  f.socket.emit('authority:scripted-conversation', scriptedPage())
  assert.equal(f.conversations.length, 0)
  f.socket.requests[0].resolve(joined())
  await opening
  assert.equal(f.conversations.length, 1)
  assert.equal(f.client.closed, false)
})
test('old connections actors map and script epochs never present a page', async t => {
  const f = fixture(t)
  let counter = 0
  await f.client.start()
  for (const changes of [
    { connectionId: 'b'.repeat(32) },
    { actorId: 'foreign' },
    { mapId: 'Old map' },
    { mapEpoch: 1 },
  ])
    f.client.receiveScriptedConversation(scriptedPage({ ...changes, sequence: ++counter }))
  function next(epoch: number) {
    return { ...snapshot(epoch + 1), scriptEpoch: epoch }
  }
  f.client.receiveSnapshot(next(2))
  f.client.receiveScriptedConversation(scriptedPage({ scriptEpoch: 1, revision: 3, sequence: ++counter }))
  assert.equal(f.conversations.length, 0)
  assert.equal(f.errors.length, 0)
  f.client.receiveScriptedConversation(scriptedPage({ scriptEpoch: 2, revision: 3, sequence: ++counter }))
  assert.equal(f.conversations.length, 1)
})
test('identical duplicate pages are ignored and conflicting sequences close the connection', async t => {
  const f = fixture(t)
  await f.client.start()
  const event = scriptedPage()
  f.client.receiveScriptedConversation(event)
  f.client.receiveScriptedConversation(event)
  assert.equal(f.conversations.length, 1)
  f.client.receiveScriptedConversation({ ...event, result: { ...event.result, closed: true } })
  assert.equal(f.client.closed, true)
  assert.match(f.errors[0].message, /Conflicting/)
})
test('queued future pages are discarded on close and malformed pages fail before presentation', async t => {
  const f = fixture(t)
  await f.client.start()
  f.client.receiveScriptedConversation(scriptedPage({ revision: 99 }))
  f.client.close()
  f.client.receiveSnapshot(snapshot(99))
  assert.equal(f.conversations.length, 0)
  const bad = fixture(t)
  await bad.client.start()
  bad.client.receiveScriptedConversation(scriptedPage({ sequence: 0 }))
  assert.equal(bad.client.closed, true)
  assert.equal(bad.conversations.length, 0)
})

test('held-item Use transport sends required target and script lifetime with the usual optional map epoch', async t => {
  for (const mapEpoch of [undefined, 3]) {
    const f = fixture(t)
    await f.client.start()
    if (mapEpoch !== undefined) f.client.snapshot = { ...f.client.snapshot, mapEpoch }
    const command = f.client.useItem('0', 'owner-private-potion', 'npc-target', 1)
    await flush()
    const request = f.socket.requests.at(-1)!,
      payload = request.payload as Record<string, unknown>
    assert.deepEqual(payload, {
      version: AUTHORITY_PROTOCOL_VERSION,
      id: 11,
      actorId: '0',
      type: 'use-item',
      itemId: 'owner-private-potion',
      targetId: 'npc-target',
      expectedRevision: 1,
      scriptEpoch: 1,
      ...(mapEpoch === undefined ? {} : { mapEpoch }),
    })
    request.resolve({
      ok: true,
      version: AUTHORITY_PROTOCOL_VERSION,
      id: 11,
      actorId: '0',
      status: 'accepted',
      revision: 1,
      targetId: 'npc-target',
      path: [
        [92, 99],
        [93, 99],
      ],
      ...(mapEpoch === undefined ? {} : { mapEpoch, mapId: 'Synthetic map' }),
    })
    const accepted = await command
    assert.equal(accepted.status, 'accepted')
    assert.equal(f.socket.requests.length, 2)
  }
})

test('object light projections are detached and must share the enclosing world timeline', async t => {
  const f = fixture(t, { join: false }),
    initial: any = snapshot()
  initial.objectLights = { version: 1, epoch: 1, mapId: initial.mapId, revision: 1, resources: [], emitters: [] }
  const opening = f.client.start()
  await flush()
  f.socket.requests[0].resolve(joined({ snapshot: initial }))
  await opening
  assert.equal(f.client.snapshot.objectLights === initial.objectLights, false)
  assert.equal(Object.isFrozen(f.client.snapshot.objectLights), true)
  const next: any = snapshot(2)
  next.objectLights = { ...initial.objectLights, revision: 2, epoch: 2 }
  f.client.receiveSnapshot(next)
  assert.equal(f.errors.length, 1)
  assert.match(f.errors[0].message, /light timeline/)
  assert.equal(f.client.snapshot.revision, 1)
})

test('an accepted object light profile cannot disappear from later snapshots', async t => {
  const f = fixture(t, { join: false }),
    initial: any = snapshot()
  initial.objectLights = { version: 1, epoch: 1, mapId: initial.mapId, revision: 1, resources: [], emitters: [] }
  const opening = f.client.start()
  await flush()
  f.socket.requests[0].resolve(joined({ snapshot: initial }))
  await opening
  f.client.receiveSnapshot(snapshot(2))
  assert.equal(f.errors.length, 1)
  assert.match(f.errors[0].message, /light profile/)
  assert.equal(f.client.snapshot.revision, 1)
})

async function generatedFixture(t: import('node:test').TestContext) {
  const f = fixture(t, { join: false }),
    sourceId = 'Synthetic map/Sector/0/0/Npc/seed.json',
    templateHash = 'a'.repeat(64)
  const initial: any = snapshot(),
    row = {
      id: 'runtime/Npc/generated/1',
      sourceId,
      templateHash,
      mapId: 'Synthetic map',
      location: [1, 2],
      off: false,
    }
  initial.generatedNpcs = { version: 1, templates: [{ sourceId, templateHash }], objects: [row] }
  initial.critterTerrain = critterTerrain('0', row.id)
  const opening = f.client.start()
  await flush()
  f.socket.requests[0].resolve(joined({ snapshot: initial }))
  await opening
  return { ...f, initial, row }
}

test('generated templates and retained births are copied as public fields before dispatch, while checkpoint off may change', async t => {
  const f = await generatedFixture(t),
    accepted = f.client.snapshot.generatedNpcs
  f.initial.generatedNpcs.templates[0].templateHash = 'b'.repeat(64)
  f.initial.generatedNpcs.objects[0].location[0] = 9
  assert.equal(accepted.templates[0].templateHash, 'a'.repeat(64))
  assert.deepEqual(accepted.objects[0].location, [1, 2])
  const next: any = snapshot(2)
  next.generatedNpcs = structuredClone(accepted)
  next.generatedNpcs.objects[0].off = true
  next.critterTerrain = critterTerrain('0', ...next.generatedNpcs.objects.map(row => row.id))
  f.client.receiveSnapshot(next)
  assert.equal(f.client.closed, false)
  assert.equal(f.client.snapshot.generatedNpcs.objects[0].off, true)
  assert.deepEqual(Object.keys(f.client.snapshot.generatedNpcs.objects[0]).sort(), [
    'id',
    'location',
    'mapId',
    'off',
    'sourceId',
    'templateHash',
  ])
})
test('missing generated metadata, private fields, aliases, duplicate static membership and forged lineage fail before dispatch', async t => {
  for (const mode of ['missing', 'private', 'alias', 'static', 'hash', 'template-private', 'template-duplicate']) {
    const f = await generatedFixture(t),
      previous = f.client.snapshot,
      count = f.snapshots.length,
      next: any = snapshot(2)
    next.generatedNpcs = structuredClone(previous.generatedNpcs)
    next.critterTerrain = structuredClone(previous.critterTerrain)
    if (mode === 'missing') delete next.generatedNpcs
    if (mode === 'private') next.generatedNpcs.objects[0].inventory = ['private']
    if (mode === 'alias') next.generatedNpcs.objects[0].id = f.row.sourceId
    if (mode === 'static') next.managedNpcs.objects = [{ id: f.row.id, mapId: f.row.mapId, location: f.row.location }]
    if (mode === 'hash') next.generatedNpcs.objects[0].templateHash = 'b'.repeat(64)
    if (mode === 'template-private') next.generatedNpcs.templates[0].goldId = 'private'
    if (mode === 'template-duplicate') next.generatedNpcs.templates.push({ ...next.generatedNpcs.templates[0] })
    f.client.receiveSnapshot(next)
    assert.equal(f.client.closed, true)
    assert.equal(f.client.snapshot, previous)
    assert.equal(f.snapshots.length, count)
    assert.equal(f.errors.length, 1)
  }
})
test('a session cannot remove retained births or change its fixed template declaration table across checkpoint epochs', async t => {
  for (const mode of ['omission', 'table', 'lineage']) {
    const f = await generatedFixture(t),
      previous = f.client.snapshot,
      next: any = snapshot(2)
    next.scriptEpoch = 2
    next.generatedNpcs = structuredClone(previous.generatedNpcs)
    next.critterTerrain = structuredClone(previous.critterTerrain)
    if (mode === 'omission') next.generatedNpcs.objects = []
    if (mode === 'table') {
      next.generatedNpcs.templates[0].templateHash = 'b'.repeat(64)
      next.generatedNpcs.objects[0].templateHash = 'b'.repeat(64)
    }
    if (mode === 'lineage') {
      next.generatedNpcs.templates.push({ sourceId: 'other-source', templateHash: 'c'.repeat(64) })
      next.generatedNpcs.objects[0].sourceId = 'other-source'
      next.generatedNpcs.objects[0].templateHash = 'c'.repeat(64)
    }
    f.client.receiveSnapshot(next)
    assert.equal(f.client.closed, true)
    assert.equal(f.client.snapshot, previous)
    assert.equal(f.errors.length, 1)
  }
})

function nativeItemSnapshot(): any {
  // Independently authored public wire data; source attestation and artwork
  // hashing belong to the authority and renderer, not this transport fixture.
  const prototypeId = 10125,
    templateHash = 'a'.repeat(64)
  return {
    version: 1,
    templates: [
      {
        prototypeId,
        type: 'Food',
        templateHash,
        document: {
          Base: {
            type: 'Food',
            prototype: prototypeId,
            flags: ['Dynamic', 'Flat', 'NoBlock'],
            location: [0, 0],
            offset: [0, 0],
          },
          Visual: {
            classes: {
              current: {
                type: 'Item',
                artIdentityVersion: 1,
                rawId: 0x60000003,
                resourcePath: 'Original/item/protocol-fixture',
              },
            },
            render: { flags: [] },
          },
        },
      },
    ],
    objects: [
      {
        id: 'authority:item:1',
        prototypeId,
        templateHash,
        mapId: 'Synthetic map',
        location: [4, 5],
        offset: [-1, 2],
        wading: false,
        state: 'ground',
      },
    ],
  }
}
async function nativeFixture(t: import('node:test').TestContext) {
  const f = fixture(t, { join: false }),
    initial: any = snapshot()
  initial.nativeItems = nativeItemSnapshot()
  const opening = f.client.start()
  await flush()
  f.socket.requests[0].resolve(joined({ snapshot: initial }))
  await opening
  return { ...f, initial }
}
test('protocol8 requires native item metadata and rejects protocol7 before opening a transport', async t => {
  const stale = fixture(t)
  stale.client.session.protocolVersion = 7
  await assert.rejects(stale.client.start(), /Unsupported local server protocol/)
  assert.equal(stale.connections.length, 0)
  for (const mode of ['missing', 'protocol7']) {
    const f = fixture(t, { join: false }),
      invalid: any = snapshot()
    if (mode === 'missing') delete invalid.nativeItems
    else invalid.version = 7
    const opening = assert.rejects(f.client.start(), /native item|world snapshot/)
    await flush()
    f.socket.requests[0].resolve(joined({ snapshot: invalid }))
    await opening
    assert.equal(f.client.closed, true)
    assert.equal(f.snapshots.length, 0)
    assert.equal(f.errors.length, 1)
  }
})
test('native item wire metadata is copied before dispatch and hidden state keeps the last public pose', async t => {
  const f = await nativeFixture(t),
    accepted = f.client.snapshot.nativeItems
  f.initial.nativeItems.objects[0].location[0] = 100
  f.initial.nativeItems.objects[0].offset[0] = 99
  f.initial.nativeItems.templates[0].document.Visual.classes.current.resourcePath = 'Original/item/changed'
  assert.deepEqual(accepted.objects[0].location, [4, 5])
  assert.deepEqual(accepted.objects[0].offset, [-1, 2])
  assert.equal(accepted.templates[0].document.Visual.classes.current.resourcePath, 'Original/item/protocol-fixture')
  const hidden: any = snapshot(2)
  hidden.nativeItems = structuredClone(accepted)
  hidden.nativeItems.objects[0].state = 'hidden'
  f.client.receiveSnapshot(hidden)
  assert.equal(f.client.closed, false)
  assert.equal(f.client.snapshot.nativeItems.objects[0].state, 'hidden')
  assert.deepEqual(Object.keys(f.client.snapshot.nativeItems.objects[0]).sort(), [
    'id',
    'location',
    'mapId',
    'offset',
    'prototypeId',
    'state',
    'templateHash',
    'wading',
  ])
})
test('malformed, private or superseded native item declarations fail before replacing or dispatching a snapshot', async t => {
  for (const mode of [
    'missing',
    'private-object',
    'private-template',
    'duplicate',
    'omission',
    'lineage',
    'catalog',
    'hidden-pose',
    'inactive',
  ]) {
    const f = await nativeFixture(t),
      previous = f.client.snapshot,
      count = f.snapshots.length,
      next: any = snapshot(2)
    next.nativeItems = structuredClone(previous.nativeItems)
    if (mode === 'missing') delete next.nativeItems
    if (mode === 'private-object') next.nativeItems.objects[0].parent = 'private-owner'
    if (mode === 'private-template') next.nativeItems.templates[0].document.Item = { weight: 1 }
    if (mode === 'duplicate') next.nativeItems.objects.push({ ...next.nativeItems.objects[0] })
    if (mode === 'omission') next.nativeItems.objects = []
    if (mode === 'lineage') next.nativeItems.objects[0].templateHash = 'b'.repeat(64)
    if (mode === 'catalog') next.nativeItems.templates[0].document.Visual.classes.current.rawId++
    if (mode === 'hidden-pose') {
      next.nativeItems.objects[0].state = 'hidden'
      next.nativeItems.objects[0].offset[0]++
    }
    if (mode === 'inactive') next.nativeItems.objects[0].state = 'inactive'
    f.client.receiveSnapshot(next)
    assert.equal(f.client.closed, true)
    assert.ok(f.client.snapshot === previous, 'invalid native metadata preserves the prior accepted snapshot')
    assert.equal(f.snapshots.length, count)
    assert.equal(f.errors.length, 1)
  }
})
test('native destruction needs a checkpoint epoch for resurrection, while later revisions replay inactive identities', async t => {
  const f = await nativeFixture(t),
    native = structuredClone(f.client.snapshot.nativeItems)
  native.objects[0].state = 'destroyed'
  f.client.receiveSnapshot({
    ...snapshot(2),
    nativeContainers: { version: 1, templates: [], objects: [] },
    nativeItems: native,
  })
  assert.equal(f.client.closed, false)
  const restored = structuredClone(native)
  restored.objects[0].state = 'ground'
  restored.objects[0].location = [10, 11]
  f.client.receiveSnapshot({
    ...snapshot(3),
    scriptEpoch: 2,
    nativeContainers: { version: 1, templates: [], objects: [] },
    nativeItems: restored,
  })
  assert.equal(f.client.closed, false)
  assert.deepEqual(f.client.snapshot.nativeItems.objects[0].location, [10, 11])
  const inactive = structuredClone(restored)
  inactive.objects[0].state = 'inactive'
  f.client.receiveSnapshot({
    ...snapshot(4),
    scriptEpoch: 3,
    nativeContainers: { version: 1, templates: [], objects: [] },
    nativeItems: inactive,
  })
  assert.equal(f.client.closed, false)
  assert.equal(f.client.snapshot.nativeItems.objects[0].state, 'inactive')
  f.client.receiveSnapshot({
    ...snapshot(5),
    scriptEpoch: 3,
    nativeContainers: { version: 1, templates: [], objects: [] },
    nativeItems: restored,
  })
  assert.equal(f.client.closed, false)
  assert.equal(f.client.snapshot.nativeItems.objects[0].state, 'ground')

  const rejected = await nativeFixture(t),
    destroyed = structuredClone(rejected.client.snapshot.nativeItems)
  destroyed.objects[0].state = 'destroyed'
  rejected.client.receiveSnapshot({
    ...snapshot(2),
    nativeContainers: { version: 1, templates: [], objects: [] },
    nativeItems: destroyed,
  })
  const previous = rejected.client.snapshot,
    resurrected = structuredClone(destroyed)
  resurrected.objects[0].state = 'ground'
  rejected.client.receiveSnapshot({
    ...snapshot(3),
    nativeContainers: { version: 1, templates: [], objects: [] },
    nativeItems: resurrected,
  })
  assert.equal(rejected.client.closed, true)
  assert.ok(rejected.client.snapshot === previous, 'same-epoch resurrection preserves the destroyed snapshot')
  assert.equal(rejected.errors.length, 1)
})

test('joins with the protocol request and resumes the server command sequence without sending geometry', async t => {
  const { client, socket, connections } = fixture(t)
  const starting = client.start()
  assert.equal(client.start(), starting)
  assert.equal((await starting).actorId, '0')
  assert.equal(connections.length, 1)
  assert.deepEqual(socket.requests[0].payload, { version: AUTHORITY_PROTOCOL_VERSION })
  const moving = client.move('0', [94, 99])
  const command = socket.requests[1]
  assert.deepEqual(command.payload, {
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    actorId: '0',
    type: 'move',
    target: [94, 99],
  })
  command.resolve({
    ok: true,
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    actorId: '0',
    status: 'accepted',
    path: [
      [92, 99],
      [94, 99],
    ],
  })
  assert.equal((await moving).id, 11)
})

test('close during connection settles startup immediately and suppresses intentional disconnect errors', {
  timeout: 1000,
}, async t => {
  const { client, socket, errors } = fixture(t, { connect: false })
  const rejected = assert.rejects(client.start(), /client closed/)
  client.close()
  await rejected
  socket.emit('connect')
  await flush()
  assert.equal(socket.requests.length, 0)
  assert.deepEqual(errors, [])
  assert.equal(socket.listenerCount('connect'), 0)
  assert.equal(socket.listenerCount('connect_error'), 0)
  assert.equal(client.pending.size, 0)
  client.close()
  assert.equal(socket.disconnectCount, 1)
})

test('close during join cancels startup and ignores a late successful join snapshot', { timeout: 1000 }, async t => {
  const { client, socket, snapshots, errors } = fixture(t, { join: false })
  const rejected = assert.rejects(client.start(), /client closed/)
  await flush()
  assert.equal(socket.requests.length, 1)
  client.close()
  await rejected
  socket.requests[0].resolve(joined())
  await flush()
  assert.deepEqual(snapshots, [])
  assert.deepEqual(errors, [])
  assert.equal(client.pending.size, 0)
})

test('close during a move cancels its acknowledgement and consumes late failure', { timeout: 1000 }, async t => {
  const { client, socket, errors } = fixture(t)
  await client.start()
  const rejected = assert.rejects(client.move('0', [94, 99]), /client closed/)
  client.close()
  await rejected
  socket.requests[1].reject(new Error('Late transport timeout'))
  await flush()
  assert.deepEqual(errors, [])
  assert.equal(client.pending.size, 0)
})

test('unexpected disconnect cancels an outstanding join and reports one runtime error', { timeout: 1000 }, async t => {
  const { client, socket, errors } = fixture(t, { join: false })
  const rejected = assert.rejects(client.start(), /Local server disconnected: transport close/)
  await flush()
  socket.loseConnection()
  await rejected
  assert.equal(errors.length, 1)
  assert.equal(client.closed, true)
  assert.equal(client.pending.size, 0)
})

test('unexpected disconnect cancels an outstanding move even if the transport never settles its ack', {
  timeout: 1000,
}, async t => {
  const { client, socket, errors } = fixture(t)
  await client.start()
  const rejected = assert.rejects(client.move('0', [94, 99]), /Local server disconnected/)
  socket.loseConnection()
  await rejected
  assert.equal(errors.length, 1)
  assert.equal(client.pending.size, 0)
})

test('keeps the newest broadcast when an older join acknowledgement arrives afterwards', async t => {
  const { client, socket, snapshots } = fixture(t, { join: false })
  const starting = client.start()
  await flush()
  socket.emit('authority:snapshot', snapshot(4))
  socket.requests[0].resolve(joined({ snapshot: snapshot(2) }))
  await starting
  socket.emit('authority:snapshot', snapshot(3))
  socket.emit('authority:snapshot', snapshot(4))
  assert.equal(client.snapshot.revision, 4)
  assert.deepEqual(
    snapshots.map(value => value.revision),
    [4],
  )
})

test('invalid ownership metadata and invalid join snapshots fail before startup succeeds', async t => {
  for (const response of [
    joined({ nextCommandId: undefined }),
    joined({ actorId: '' }),
    joined({ snapshot: null }),
  ] as const) {
    const { client, socket } = fixture(t, { join: false })
    const rejected = assert.rejects(client.start(), /invalid player ownership|Invalid authoritative world snapshot/)
    await flush()
    socket.requests[0].resolve(response)
    await rejected
    assert.equal(client.closed, true)
  }
})

test('a presentation callback failure closes the transport and rejects startup', async t => {
  const socket = new FakeSocket()
  const errors = []
  const client = new AuthorityClient(
    { protocolVersion: AUTHORITY_PROTOCOL_VERSION },
    {
      onSnapshot() {
        throw new Error('Invalid controlled actor')
      },
      onError: error => errors.push(error),
      socketFactory: () => socket,
    },
  )
  t.after(() => client.close())
  await assert.rejects(client.start(), /Invalid controlled actor/)
  assert.equal(client.closed, true)
  assert.equal(errors.length, 1)
})

test('use sends only the authoritative target intention and preserves a normal locked rejection', async t => {
  const { client, socket, errors } = fixture(t)
  await client.start()
  const rejected = assert.rejects(
    client.use('0', 'Synthetic map/Sector/1/1/Portal/door.json'),
    (error: NodeJS.ErrnoException) => {
      assert.equal(error.code, 'LOCKED')
      assert.equal(error.message, 'Door is locked.')
      return true
    },
  )
  const request = socket.requests[1]
  assert.deepEqual(request.payload, {
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    actorId: '0',
    type: 'use',
    targetId: 'Synthetic map/Sector/1/1/Portal/door.json',
  })
  request.resolve({
    ok: false,
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    code: 'LOCKED',
    message: 'Door is locked.',
  })
  await rejected
  assert.deepEqual(errors, [])
  assert.equal(client.closed, false)
})

test('close during use cancels the acknowledgement without losing later snapshot safety', {
  timeout: 1000,
}, async t => {
  const { client, socket, snapshots, errors } = fixture(t)
  await client.start()
  const rejected = assert.rejects(client.use('0', 'door'), /client closed/)
  client.close()
  await rejected
  socket.requests[1].resolve({
    ok: true,
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    status: 'accepted',
    targetId: 'door',
    path: [[92, 99]],
  })
  socket.emit('authority:snapshot', snapshot(5))
  await flush()
  assert.deepEqual(
    snapshots.map(value => value.revision),
    [1],
  )
  assert.deepEqual(errors, [])
})

test('save and load send only checkpoint intentions and never install acknowledgement state as a snapshot', async t => {
  const { client, socket, snapshots } = fixture(t)
  await client.start()
  const original = client.snapshot
  const savedAt = '2026-10-12T12:00:00.000Z'
  for (const [index, action] of ['save', 'load'].entries()) {
    const result = client[action]('0')
    const request = socket.requests[index + 1]
    assert.deepEqual(request.payload, {
      version: AUTHORITY_PROTOCOL_VERSION,
      id: 11 + index,
      actorId: '0',
      type: action,
    })
    assert.equal(client.snapshot, original, 'pending actions do not optimistically rewrite world state')
    request.resolve({
      ok: true,
      version: AUTHORITY_PROTOCOL_VERSION,
      id: 11 + index,
      actorId: '0',
      status: 'completed',
      result: { kind: action, savedAt },
    })
    assert.equal((await result).result.kind, action)
    assert.equal(client.snapshot, original, 'only broadcasts carry the restored world')
  }
  assert.deepEqual(
    snapshots.map(value => value.revision),
    [1],
  )
})

test('missing or incompatible checkpoints remain normal recoverable command rejections', async t => {
  const { client, socket, errors } = fixture(t)
  await client.start()
  for (const [index, action] of ['save', 'load'].entries()) {
    const code = action === 'save' ? 'CHECKPOINT_IO_ERROR' : 'CHECKPOINT_INCOMPATIBLE'
    const rejected = assert.rejects(
      client[action]('0'),
      (error: NodeJS.ErrnoException) => error.code === code && error.message === 'Checkpoint could not be used.',
    )
    socket.requests[index + 1].resolve({
      ok: false,
      version: AUTHORITY_PROTOCOL_VERSION,
      id: 11 + index,
      code,
      message: 'Checkpoint could not be used.',
    })
    await rejected
    assert.equal(client.closed, false)
    assert.equal(client.socket.connected, true)
  }
  assert.deepEqual(errors, [])
})

test('teardown cancels save and load acknowledgements and consumes late transport completion', {
  timeout: 1000,
}, async t => {
  for (const action of ['save', 'load'] as const) {
    const { client, socket, snapshots, errors } = fixture(t)
    await client.start()
    const rejected = assert.rejects(client[action]('0'), /client closed/)
    client.close()
    await rejected
    socket.requests[1].resolve({
      ok: true,
      version: AUTHORITY_PROTOCOL_VERSION,
      id: 11,
      status: 'completed',
      result: { kind: action, savedAt: '2026-10-12T12:00:00.000Z' },
    })
    socket.emit('authority:snapshot', snapshot(8))
    await flush()
    assert.equal(client.pending.size, 0)
    assert.deepEqual(
      snapshots.map(value => value.revision),
      [1],
    )
    assert.deepEqual(errors, [])
  }
})

test('inspection sends only a target intention and keeps private item rows outside public snapshots', async t => {
  const { client, socket, snapshots } = fixture(t)
  await client.start()
  const targetId = 'Synthetic map/Sector/1/1/Container/box.json'
  const inspecting = client.inspect('0', targetId)
  const request = socket.requests[1]
  assert.deepEqual(request.payload, {
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    actorId: '0',
    type: 'inspect',
    targetId,
  })
  const result = {
    kind: 'container',
    targetId,
    items: [{ id: 'item-a', slot: 0, label: 'Weapon', type: 'Weapon', prototypeId: 2001, quantity: 2 }],
  }
  request.resolve({ ok: true, version: AUTHORITY_PROTOCOL_VERSION, id: 11, status: 'completed', targetId, result })
  assert.deepEqual((await inspecting).result, result)
  assert.deepEqual(snapshots, [snapshot()])
  assert.equal(JSON.stringify(client.snapshot).includes('item-a'), false)
})

test('inspection rejection is recoverable and teardown drops a late private contents acknowledgement', {
  timeout: 1000,
}, async t => {
  const { client, socket, snapshots, errors } = fixture(t)
  await client.start()
  const rejected = assert.rejects(
    client.inspect('0', 'locked-box'),
    (error: NodeJS.ErrnoException) => error.code === 'LOCKED',
  )
  socket.requests[1].resolve({ ok: false, id: 11, code: 'LOCKED', message: 'Container is locked.' })
  await rejected
  assert.equal(client.closed, false)
  const cancelled = assert.rejects(client.inspect('0', 'box'), /client closed/)
  client.close()
  await cancelled
  socket.requests[2].resolve({
    ok: true,
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 12,
    status: 'completed',
    result: { kind: 'container', targetId: 'box', items: [{ id: 'late-private-item' }] },
  })
  await flush()
  assert.equal(client.pending.size, 0)
  assert.deepEqual(snapshots, [snapshot()])
  assert.deepEqual(errors, [])
})

test('pause and resume send only strict session intentions and never optimistically change snapshots', async t => {
  const { client, socket, snapshots } = fixture(t)
  await client.start()
  for (const [index, action] of ['pause', 'resume'].entries()) {
    const paused = action === 'pause'
    const command = client[action]('0')
    const request = socket.requests[index + 1]
    assert.deepEqual(request.payload, {
      version: AUTHORITY_PROTOCOL_VERSION,
      id: 11 + index,
      actorId: '0',
      type: action,
    })
    request.resolve({
      ok: true,
      version: AUTHORITY_PROTOCOL_VERSION,
      id: 11 + index,
      status: 'completed',
      revision: 2 + index,
      result: { kind: action, paused },
    })
    assert.deepEqual((await command).result, { kind: action, paused })
    assert.deepEqual(snapshots, [snapshot()], 'an ACK is never promoted into a public snapshot')
  }
})

test('unavailable pause and paused gameplay remain recoverable command rejections', async t => {
  const { client, socket, errors } = fixture(t)
  await client.start()
  const unavailable = assert.rejects(
    client.pause('0'),
    (error: NodeJS.ErrnoException) => error.code === 'PAUSE_UNAVAILABLE',
  )
  socket.requests[1].resolve({ ok: false, id: 11, code: 'PAUSE_UNAVAILABLE', message: 'Pause is unavailable.' })
  await unavailable
  const paused = assert.rejects(client.move('0', [94, 99]), (error: NodeJS.ErrnoException) => error.code === 'PAUSED')
  socket.requests[2].resolve({ ok: false, id: 12, code: 'PAUSED', message: 'The local game is paused.' })
  await paused
  assert.equal(client.closed, false)
  assert.deepEqual(errors, [])
})

test('teardown cancels pause and resume acknowledgements without late pause state resurrection', {
  timeout: 1000,
}, async t => {
  for (const action of ['pause', 'resume'] as const) {
    const { client, socket, snapshots, errors } = fixture(t)
    await client.start()
    const cancelled = assert.rejects(client[action]('0'), /client closed/)
    client.close()
    await cancelled
    socket.requests[1].resolve({
      ok: true,
      version: AUTHORITY_PROTOCOL_VERSION,
      id: 11,
      status: 'completed',
      revision: 5,
      result: { kind: action, paused: action === 'pause' },
    })
    socket.emit('authority:snapshot', { ...snapshot(5), pause: { supported: true, paused: action === 'pause' } })
    await flush()
    assert.equal(client.pending.size, 0)
    assert.deepEqual(snapshots, [snapshot()])
    assert.deepEqual(errors, [])
  }
})

test('private inventory reads and revision-checked Take send intentions without publishing their private ACKs', async t => {
  const { client, socket, snapshots } = fixture(t)
  await client.start()
  const read = client.inventory('0')
  assert.deepEqual(socket.requests[1].payload, {
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    actorId: '0',
    type: 'inventory',
  })
  socket.requests[1].resolve({
    ok: true,
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    status: 'completed',
    revision: 1,
    result: { kind: 'inventory', ownerId: '16086.json', items: [] },
  })
  await read
  const taking = client.take('0', 'box', 'token', 1)
  assert.deepEqual(socket.requests[2].payload, {
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 12,
    actorId: '0',
    type: 'take',
    targetId: 'box',
    itemId: 'token',
    expectedRevision: 1,
  })
  socket.requests[2].resolve({
    ok: true,
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 12,
    status: 'completed',
    revision: 2,
    result: {
      kind: 'take',
      targetId: 'box',
      itemId: 'token',
      items: [],
      inventory: { ownerId: '16086.json', items: [{ id: 'token' }] },
    },
  })
  await taking
  assert.deepEqual(snapshots, [snapshot()])
})

test('Put sends only the selected IDs and inspected revision, and teardown cancels its private acknowledgement', async t => {
  const { client, socket, snapshots } = fixture(t)
  await client.start()
  const rejected = assert.rejects(client.put('0', 'box', 'token', 7), /client closed/)
  assert.deepEqual(socket.requests[1].payload, {
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    actorId: '0',
    type: 'put',
    targetId: 'box',
    itemId: 'token',
    expectedRevision: 7,
  })
  client.close()
  socket.requests[1].resolve({
    ok: true,
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    status: 'completed',
    revision: 8,
    result: {
      kind: 'put',
      targetId: 'box',
      itemId: 'token',
      items: [{ id: 'token' }],
      inventory: { ownerId: '16086.json', items: [] },
    },
  })
  await rejected
  await flush()
  assert.deepEqual(snapshots, [snapshot()])
  assert.equal(client.pending.size, 0)
})

test('Take All sends a container and revision without client-selected items or private broadcast state', async t => {
  const { client, socket, snapshots } = fixture(t)
  await client.start()
  const taking = client.takeAll('0', 'box', 7)
  assert.deepEqual(socket.requests[1].payload, {
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    actorId: '0',
    type: 'take-all',
    targetId: 'box',
    expectedRevision: 7,
  })
  socket.requests[1].resolve({
    ok: true,
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    status: 'completed',
    revision: 8,
    result: {
      kind: 'take-all',
      targetId: 'box',
      itemIds: ['first', 'second'],
      items: [],
      inventory: { ownerId: '16086.json', items: [{ id: 'first' }, { id: 'second' }] },
    },
  })
  assert.deepEqual((await taking).result.itemIds, ['first', 'second'])
  assert.deepEqual(snapshots, [snapshot()])
  const cancelled = assert.rejects(client.takeAll('0', 'box', 8), /client closed/)
  client.close()
  socket.requests[2].resolve({
    ok: true,
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 12,
    status: 'completed',
    revision: 9,
  })
  await cancelled
  await flush()
  assert.equal(client.pending.size, 0)
  assert.deepEqual(snapshots, [snapshot()])
})

test('ground intentions send only an item target and revision, never location or ownership', async t => {
  const { client, socket } = fixture(t)
  await client.start()
  const picking = client.pickup('0', 'ground-item', 7)
  assert.deepEqual(socket.requests[1].payload, {
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    actorId: '0',
    type: 'pickup',
    targetId: 'ground-item',
    expectedRevision: 7,
  })
  socket.requests[1].resolve({
    ok: true,
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    status: 'completed',
    revision: 8,
  })
  await picking
  const dropping = client.drop('0', 'ground-item', 8)
  assert.deepEqual(socket.requests[2].payload, {
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 12,
    actorId: '0',
    type: 'drop',
    itemId: 'ground-item',
    expectedRevision: 8,
  })
  socket.requests[2].resolve({
    ok: true,
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 12,
    status: 'completed',
    revision: 9,
  })
  await dropping
})

test('dialogue intentions carry a server turn token and choice, never conditions or quest state', async t => {
  const { client, socket, snapshots } = fixture(t)
  await client.start()
  const talking = client.talk('0', 'guide')
  assert.deepEqual(socket.requests[1].payload, {
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    actorId: '0',
    type: 'talk',
    targetId: 'guide',
  })
  socket.requests[1].resolve({
    ok: true,
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    status: 'completed',
    revision: 7,
  })
  await talking
  const replying = client.reply('0', 'guide', 'turn-1', 'accept', 7)
  assert.deepEqual(socket.requests[2].payload, {
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 12,
    actorId: '0',
    type: 'reply',
    targetId: 'guide',
    conversationId: 'turn-1',
    optionId: 'accept',
    expectedRevision: 7,
  })
  socket.requests[2].resolve({
    ok: true,
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 12,
    status: 'completed',
    revision: 8,
  })
  await replying
  const reading = client.journal('0')
  assert.deepEqual(socket.requests[3].payload, {
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 13,
    actorId: '0',
    type: 'journal',
  })
  socket.requests[3].resolve({
    ok: true,
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 13,
    status: 'completed',
    revision: 8,
  })
  await reading
  assert.deepEqual(snapshots, [snapshot()], 'private ACKs do not synthesize public snapshots')
})

test('character read sends no client-proposed experience, level or point balances', async t => {
  const { client, socket, snapshots } = fixture(t)
  await client.start()
  const reading = client.character('0')
  assert.deepEqual(socket.requests[1].payload, {
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    actorId: '0',
    type: 'character',
  })
  socket.requests[1].resolve({
    ok: true,
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    status: 'completed',
    revision: 1,
    result: {
      kind: 'character',
      supported: true,
      experiencePoints: 0,
      level: 1,
      unspentPoints: 5,
      nextLevelExperience: 2100,
    },
  })
  assert.equal((await reading).result.unspentPoints, 5)
  assert.deepEqual(snapshots, [snapshot()])
})

test('attribute purchase sends only the stat ID and revision, never client-selected value or cost', async t => {
  const { client, socket } = fixture(t)
  await client.start()
  const buying = client.buyAttribute('0', 'strength', 7)
  assert.deepEqual(socket.requests[1].payload, {
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    actorId: '0',
    type: 'buy-attribute',
    statId: 'strength',
    expectedRevision: 7,
  })
  socket.requests[1].resolve({
    ok: true,
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    status: 'completed',
    revision: 8,
  })
  await buying
})

test('skill purchase sends only the skill ID and current revision without proposing a rank or point balance', async t => {
  const { client, socket } = fixture(t)
  await client.start()
  const buying = client.buySkill('0', 'melee', 7)
  assert.deepEqual(socket.requests[1].payload, {
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    actorId: '0',
    type: 'buy-skill',
    skillId: 'melee',
    expectedRevision: 7,
  })
  socket.requests[1].resolve({
    ok: true,
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    status: 'completed',
    revision: 8,
  })
  await buying
  assert.equal(socket.requests.length, 2, 'the intention is sent once')
})

const presentation = (changes = {}) => ({
  version: AUTHORITY_PROTOCOL_VERSION,
  epoch: 1,
  sequence: 1,
  revision: 1,
  type: 'message',
  text: 'Private scripted door message',
  targetId: 'owned-door',
  ...changes,
})

test('private script presentation waits for its committed revision and drops duplicate or old sequences', async t => {
  const { client, socket, presentations } = fixture(t)
  await client.start()
  socket.emit('authority:presentation', presentation({ revision: 3 }))
  assert.deepEqual(presentations, [])
  socket.emit('authority:snapshot', snapshot(2))
  assert.deepEqual(presentations, [])
  socket.emit('authority:snapshot', snapshot(3))
  assert.equal(presentations.length, 1)
  socket.emit('authority:presentation', presentation({ text: 'Duplicate' }))
  assert.equal(presentations.length, 1)
  socket.emit('authority:presentation', presentation({ sequence: 3, revision: 3 }))
  socket.emit('authority:presentation', presentation({ sequence: 2, revision: 3 }))
  assert.deepEqual(
    presentations.map(value => value.sequence),
    [1, 3],
  )
})

test('checkpoint epochs discard queued old effects and allow a new sequence without replaying on join', async t => {
  const { client, socket, presentations } = fixture(t)
  await client.start()
  assert.deepEqual(presentations, [], 'joining does not replay historical messages')
  socket.emit('authority:presentation', presentation({ revision: 4 }))
  socket.emit('authority:snapshot', { ...snapshot(2), scriptEpoch: 2 })
  socket.emit('authority:presentation', presentation({ epoch: 1, sequence: 2, revision: 2 }))
  socket.emit('authority:presentation', presentation({ epoch: 2, sequence: 1, revision: 2 }))
  assert.equal(presentations.length, 1)
  assert.equal(presentations[0].epoch, 2)
  socket.emit('authority:snapshot', { ...snapshot(4), scriptEpoch: 2 })
  assert.equal(presentations.length, 1, 'the old queued message stays discarded')
  client.close()
  socket.emit('authority:presentation', presentation({ epoch: 2, sequence: 2, revision: 4 }))
  assert.equal(presentations.length, 1)
})

test('private inventory invalidation waits for committed snapshots, copies packets and coalesces replay', async t => {
  const { client, socket, snapshots, invalidations, errors } = fixture(t)
  await client.start()
  const event = { version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 3 }
  socket.emit('authority:inventory-invalidated', event)
  event.revision = 99
  socket.emit('authority:inventory-invalidated', { version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 2 })
  socket.emit('authority:snapshot', snapshot(2))
  assert.deepEqual(invalidations, [])
  socket.emit('authority:snapshot', snapshot(3))
  assert.deepEqual(invalidations, [{ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 3 }])
  socket.emit('authority:inventory-invalidated', { version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 3 })
  socket.emit('authority:inventory-invalidated', { version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 2 })
  assert.equal(invalidations.length, 1)
  assert.equal(snapshots.at(-1).revision, 3)
  assert.equal(JSON.stringify(client.snapshot).includes('inventory-invalidated'), false)
  assert.deepEqual(errors, [])
})

test('private inventory invalidation drops old epochs and teardown callbacks without replaying state', async t => {
  const { client, socket, invalidations } = fixture(t)
  await client.start()
  socket.emit('authority:inventory-invalidated', { version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 4 })
  socket.emit('authority:snapshot', { ...snapshot(2), scriptEpoch: 2 })
  socket.emit('authority:inventory-invalidated', { version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 4 })
  socket.emit('authority:inventory-invalidated', { version: AUTHORITY_PROTOCOL_VERSION, epoch: 3, revision: 3 })
  socket.emit('authority:inventory-invalidated', { version: AUTHORITY_PROTOCOL_VERSION, epoch: 2, revision: 2 })
  assert.deepEqual(invalidations, [{ version: AUTHORITY_PROTOCOL_VERSION, epoch: 2, revision: 2 }])
  socket.emit('authority:snapshot', { ...snapshot(4), scriptEpoch: 2 })
  assert.equal(invalidations.length, 1)
  socket.emit('authority:inventory-invalidated', { version: AUTHORITY_PROTOCOL_VERSION, epoch: 2, revision: 5 })
  const late = socket.listeners('authority:inventory-invalidated')[0]
  client.close()
  late({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 2, revision: 4 })
  client.receiveSnapshot({ ...snapshot(5), scriptEpoch: 2 })
  assert.equal(invalidations.length, 1)
  assert.equal(client.inventoryInvalidation, null)
  assert.equal(socket.listenerCount('authority:inventory-invalidated'), 0)
})

test('private inventory invalidation rejects extra identities and malformed revisions before dispatch', async t => {
  for (const event of [
    null,
    { version: AUTHORITY_PROTOCOL_VERSION, epoch: 1 },
    { version: 5, epoch: 1, revision: 1 },
    { version: AUTHORITY_PROTOCOL_VERSION, epoch: 0, revision: 1 },
    { version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: -1 },
    { version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 1.5 },
    { version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: '1' },
    { version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: Number.MAX_SAFE_INTEGER + 1 },
    { version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 1, itemId: 'private-held-item' },
  ]) {
    const { client, socket, invalidations, errors } = fixture(t)
    await client.start()
    socket.emit('authority:inventory-invalidated', event)
    assert.equal(client.closed, true)
    assert.deepEqual(invalidations, [])
    assert.match(errors[0].message, /Invalid authoritative inventory invalidation/)
  }
})

test('malformed private script events and script object snapshots fail the transport before dispatch', async t => {
  for (const bad of [
    presentation({ epoch: 0 }),
    presentation({ sequence: 0 }),
    presentation({ revision: -1 }),
    presentation({ text: '' }),
    presentation({ text: 'bad\u0000text' }),
    presentation({ targetId: 3 }),
    presentation({ ownerToken: 'never accepted' }),
  ]) {
    const { client, socket, presentations, errors } = fixture(t)
    await client.start()
    socket.emit('authority:presentation', bad)
    assert.equal(client.closed, true)
    assert.equal(presentations.length, 0)
    assert.match(errors[0].message, /Invalid authoritative script presentation/)
  }
  for (const scriptObjects of [
    [{ id: 'npc', off: 'yes' }],
    [
      { id: 'npc', off: true },
      { id: 'npc', off: false },
    ],
    [{ id: 'npc', off: true, privateData: {} }],
  ]) {
    const { client, socket, errors } = fixture(t)
    await client.start()
    socket.emit('authority:snapshot', { ...snapshot(2), scriptObjects })
    assert.equal(client.closed, true)
    assert.match(errors[0].message, /Invalid authoritative world snapshot/)
  }
})

test('NPC wire poses are copied and expose movement without intent or utility data', async t => {
  const { client, socket, snapshots } = fixture(t)
  await client.start()
  const pose = {
    id: 'Synthetic map/Sector/0/0/Npc/patroller.json',
    location: [8, 10],
    movement: { from: [8, 10], to: [9, 10], elapsedMs: 125, durationMs: 500, mode: 'walk' },
    sourcePose: null,
  }
  socket.emit('authority:snapshot', { ...snapshot(2), critterTerrain: critterTerrain('0', pose.id), npcs: [pose] })
  assert.deepEqual(snapshots.at(-1).npcs, [pose])
  pose.location[0] = 99
  pose.movement.to[0] = 99
  assert.deepEqual(client.snapshot.npcs[0].location, [8, 10], 'caller mutations cannot change the accepted pose')
  assert.deepEqual(client.snapshot.npcs[0].movement.to, [9, 10])
})

test('managed NPC placements are mandatory public values and are copied before dispatch', async t => {
  const { client, socket, snapshots } = fixture(t)
  await client.start()
  const managedNpcs = {
    version: 1,
    objects: [{ id: 'Synthetic map/Sector/0/0/Npc/follower.json', mapId: 'Other map', location: [8, 10] }],
  }
  socket.emit('authority:snapshot', {
    ...snapshot(2),
    critterTerrain: critterTerrain('0', ...managedNpcs.objects.map(row => row.id)),
    managedNpcs,
  })
  assert.deepEqual(snapshots.at(-1).managedNpcs, managedNpcs)
  managedNpcs.objects[0].location[0] = 99
  managedNpcs.objects.length = 0
  assert.deepEqual(client.snapshot.managedNpcs.objects, [
    { id: 'Synthetic map/Sector/0/0/Npc/follower.json', mapId: 'Other map', location: [8, 10] },
  ])
})

test('managed NPC wire validation rejects missing, duplicate, invalid and private placement fields before dispatch', async t => {
  const placement = { id: 'Synthetic map/Sector/0/0/Npc/follower.json', mapId: 'Other map', location: [8, 10] }
  for (const managedNpcs of [
    undefined,
    { version: 2, objects: [] },
    { version: 1, objects: [], party: {} },
    { version: 1, objects: [placement, placement] },
    { version: 1, objects: [{ ...placement, mapId: '../outside' }] },
    { version: 1, objects: [{ ...placement, location: [-1, 10] }] },
    { version: 1, objects: [{ ...placement, location: [8.5, 10] }] },
    { version: 1, objects: [{ ...placement, leaderId: '0' }] },
  ]) {
    const { client, socket, snapshots, errors } = fixture(t)
    await client.start()
    socket.emit('authority:snapshot', { ...snapshot(2), managedNpcs })
    assert.equal(client.closed, true)
    assert.equal(snapshots.length, 1)
    assert.match(errors[0].message, /Invalid authoritative managed NPC/)
  }
})

test('NPC wire validation rejects missing, duplicate, nonadjacent, inconsistent and private fields before dispatch', async t => {
  const pose = { id: 'npc', location: [8, 10], movement: null, sourcePose: null }
  const walking = { ...pose, movement: { from: [8, 10], to: [9, 10], elapsedMs: 1, durationMs: 500, mode: 'walk' } }
  const malformed = [
    undefined,
    [pose, pose],
    [{ ...pose, location: [-1, 10] }],
    [{ ...pose, location: [1.5, 10] }],
    [{ ...pose, intent: 'Patrol' }],
    [{ ...walking, movement: { ...walking.movement, to: [10, 10] } }],
    [{ ...walking, movement: { ...walking.movement, from: [7, 10] } }],
    [{ ...walking, movement: { ...walking.movement, to: [8, 10] } }],
    [{ ...walking, movement: { ...walking.movement, elapsedMs: 500 } }],
    [{ ...walking, movement: { ...walking.movement, elapsedMs: -1 } }],
    [{ ...walking, movement: { ...walking.movement, durationMs: 0 } }],
    [{ ...walking, movement: { ...walking.movement, score: 1 } }],
  ]
  for (const npcs of malformed) {
    const { client, socket, errors, snapshots } = fixture(t)
    await client.start()
    socket.emit('authority:snapshot', { ...snapshot(2), npcs })
    assert.equal(client.closed, true)
    assert.equal(snapshots.length, 1, 'invalid poses must not reach renderer callbacks')
    assert.match(errors[0].message, /Invalid authoritative NPC/)
  }
})

test('snapshot mutation floors distinguish pose ordering and reject malformed or regressing state identities', async t => {
  const { client, socket, snapshots, errors } = fixture(t)
  await client.start()
  socket.emit('authority:snapshot', { ...snapshot(10), mutationRevision: 1 })
  assert.equal(snapshots.at(-1).revision, 10)
  assert.equal(snapshots.at(-1).mutationRevision, 1)
  socket.emit('authority:snapshot', { ...snapshot(11), mutationRevision: 0, scriptEpoch: 2 })
  assert.equal(client.closed, true, 'checkpoint epochs cannot move the global mutation watermark backward')
  assert.match(errors[0].message, /mutation revision regressed/)
  for (const mutationRevision of [undefined, -1, 3, 1.5, '1']) {
    const next = fixture(t)
    await next.client.start()
    next.socket.emit('authority:snapshot', { ...snapshot(2), mutationRevision })
    assert.equal(next.client.closed, true)
    assert.equal(next.snapshots.length, 1)
  }
})

test('companion reads and orders send owner intentions without leader IDs, positions or public capability state', async t => {
  const { client, socket, snapshots } = fixture(t)
  await client.start()
  const reading = client.companions('0')
  assert.deepEqual(socket.requests[1].payload, {
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    actorId: '0',
    type: 'companions',
  })
  socket.requests[1].resolve({
    ok: true,
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    status: 'completed',
    revision: 1,
    result: { kind: 'companions', companions: [] },
  })
  await reading
  const ordering = client.companionOrder('0', 'owned/Npc/patroller.json', 'follow', 1)
  assert.deepEqual(socket.requests[2].payload, {
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 12,
    actorId: '0',
    type: 'companion-order',
    targetId: 'owned/Npc/patroller.json',
    order: 'follow',
    expectedRevision: 1,
  })
  socket.requests[2].resolve({
    ok: true,
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 12,
    status: 'completed',
    revision: 2,
    result: { kind: 'companions', companions: [] },
  })
  await ordering
  assert.deepEqual(snapshots, [snapshot()], 'private capabilities never synthesize or augment public NPC snapshots')
})

test('sale transport keeps zero-cash private ACKs out of public snapshots and sends no client price or inventory', async t => {
  const { client, socket, snapshots, invalidations } = fixture(t)
  await client.start()
  const selling = client.sellMerchant('0', 'merchant', 'private-old-lease', 'e'.repeat(32), 1)
  assert.deepEqual(socket.requests[1].payload, {
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    actorId: '0',
    type: 'sell-merchant',
    targetId: 'merchant',
    sessionId: 'private-old-lease',
    offerId: 'e'.repeat(32),
    expectedRevision: 1,
  })
  const result = {
    kind: 'merchant',
    closed: false,
    targetId: 'merchant',
    sessionId: 'private-new-lease',
    stockId: 'private-stock',
    speaker: 'Private merchant',
    merchantGold: 0,
    pcGold: 400,
    items: [],
    offers: [],
    pcItems: [],
    sellOffers: [],
  }
  socket.requests[1].resolve({
    ok: true,
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    status: 'completed',
    revision: 2,
    result,
  })
  const reply = await selling
  assert.equal(reply.result === result, true, 'only the requesting promise receives the private page')
  assert.equal(snapshots.length, 1)
  assert.equal(JSON.stringify(snapshots).includes('private-stock'), false)
  assert.equal(invalidations.length, 0, 'a command ACK does not fabricate an inventory publication')
})

test('disconnect during Sell cancels its ACK and cannot publish a late replacement private lease', {
  timeout: 1000,
}, async t => {
  const { client, socket, snapshots, errors } = fixture(t)
  await client.start()
  const rejected = assert.rejects(
    client.sellMerchant('0', 'merchant', 'private-old-lease', 'e'.repeat(32), 1),
    /client closed/,
  )
  client.close()
  await rejected
  socket.requests[1].resolve({
    ok: true,
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 11,
    status: 'completed',
    revision: 2,
    result: { kind: 'merchant', sessionId: 'late-private-lease', pcItems: [{ id: 'late-private-item' }] },
  })
  await flush()
  assert.equal(client.pending.size, 0)
  assert.equal(snapshots.length, 1)
  assert.equal(errors.length, 0)
  assert.equal(JSON.stringify(snapshots).includes('late-private'), false)
})

test('current protocol refuses earlier session join snapshot and command acknowledgements', async t => {
  for (const previousProtocol of [AUTHORITY_PROTOCOL_VERSION - 1, 15, 19, 20, 21, 22, 23]) {
    const stale = fixture(t)
    stale.client.session.protocolVersion = previousProtocol
    await assert.rejects(stale.client.start(), /Unsupported local server protocol/)
    assert.equal(stale.connections.length, 0)
    for (const mode of ['join', 'snapshot'] as const) {
      const f = fixture(t, { join: false }),
        opening = assert.rejects(f.client.start(), mode === 'join' ? /ownership/ : /world snapshot/)
      await flush()
      const value = joined()
      if (mode === 'join') value.version = previousProtocol
      else value.snapshot.version = previousProtocol
      f.socket.requests[0].resolve(value)
      await opening
      assert.equal(f.client.closed, true)
      assert.equal(f.snapshots.length, 0)
      assert.equal(f.connections[0].config.auth.version, AUTHORITY_PROTOCOL_VERSION)
      assert.deepEqual(f.socket.requests[0].payload, { version: AUTHORITY_PROTOCOL_VERSION })
    }
    const current = fixture(t)
    await current.client.start()
    const pending = current.client.move('0', [94, 99]),
      rejected = assert.rejects(pending, /different command or protocol/)
    await flush()
    const request = current.socket.requests.at(-1)!
    assert.equal((request.payload as { version: number }).version, AUTHORITY_PROTOCOL_VERSION)
    request.resolve({
      ok: true,
      version: previousProtocol,
      id: 11,
      actorId: '0',
      status: 'accepted',
      path: [
        [92, 99],
        [94, 99],
      ],
    })
    await rejected
  }
})

const writtenPresentation = (changes = {}) => ({
  version: AUTHORITY_PROTOCOL_VERSION,
  epoch: 1,
  sequence: 1,
  revision: 1,
  type: 'written',
  targetId: '0',
  mapId: 'Synthetic map',
  mapEpoch: 1,
  assetsIdentity: 'a'.repeat(64),
  document: { profile: 'original-written-image-v1', kind: 'image', imageId: 788 },
  ...changes,
})
test('private written packets wait for committed revisions, detach their data and share message sequence order', async t => {
  const f = fixture(t)
  await f.client.start()
  const event = writtenPresentation({ revision: 3 })
  f.socket.emit('authority:presentation', event)
  event.document.imageId = 803
  assert.equal(f.presentations.length, 0)
  f.socket.emit('authority:snapshot', snapshot(3))
  assert.equal(f.presentations.length, 1)
  assert.equal(f.presentations[0].document.imageId, 788)
  f.socket.emit('authority:presentation', presentation({ sequence: 2, revision: 3 }))
  assert.deepEqual(
    f.presentations.map(v => v.type),
    ['written', 'message'],
  )
  f.socket.emit('authority:presentation', writtenPresentation({ sequence: 1, revision: 3 }))
  assert.equal(f.presentations.length, 2)
  assert.equal(f.errors.length, 0)
})
test('pre-join written events do not poison sequences and stale map packets are consumed without presentation', async t => {
  const f = fixture(t, { join: false }),
    opening = f.client.start()
  await flush()
  f.client.receivePresentation(writtenPresentation({ sequence: 99 }))
  f.socket.requests[0].resolve(joined())
  await opening
  f.client.receivePresentation(writtenPresentation())
  assert.equal(f.presentations.length, 1)
  f.client.receivePresentation(writtenPresentation({ sequence: 2, revision: 3, mapId: 'Old map' }))
  f.client.receiveSnapshot(snapshot(3))
  assert.equal(f.presentations.length, 1)
  assert.equal(f.errors.length, 0)
})
test('wrong-recipient or path-bearing private written packets fail before presentation', async t => {
  for (const event of [
    writtenPresentation({ targetId: 'other' }),
    writtenPresentation({
      document: { profile: 'original-written-image-v1', kind: 'image', imageId: 788, url: 'outside' },
    }),
  ]) {
    const f = fixture(t)
    await f.client.start()
    f.client.receivePresentation(event)
    assert.equal(f.client.closed, true)
    assert.equal(f.presentations.length, 0)
    assert.equal(f.errors.length, 1)
  }
})
