const { critterTerrain } =
  require('./fixtures/client-critter-frame.cts') as import('./fixtures/client-critter-frame.cjs').ClientCritterFrameFixtures
// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const out = await build({
    stdin: {
      contents: `export {AUTHORITY_PROTOCOL_VERSION as PROTOCOL} from './shared/AuthorityProtocol';export * from './client/PrivateInventory';
    export {default as ClientEngine} from './client/ClientEngine';export {default as AuthorityClient} from './client/network/AuthorityClient';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-gold-private-client.ts',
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
  compiled._compile(out.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const gold = (quantity = 37) => ({
  id: 'authority:gold:1',
  slot: 0,
  label: 'Gold',
  type: 'Gold',
  prototypeId: 9076,
  quantity,
  weight: 0,
})
const carrying = (weight = 0, capacity = 4000) => ({ supported: true, weight, capacity, encumbrance: 'none' })
const snapshot = (revision = 1) => ({
  version: api.PROTOCOL,
  critterTerrain: critterTerrain('0'),
  revision,
  mutationRevision: revision,
  scriptEpoch: 1,
  mapId: 'Owned Gold room',
  actors: [{ id: '0', location: [2, 2] }],
  scriptObjects: [],
  scriptTargets: [],
  npcs: [],
  managedNpcs: { version: 1, objects: [] },
  generatedNpcs: { version: 1, templates: [], objects: [] },
  nativeContainers: { version: 1, templates: [], objects: [] },
  nativeItems: { version: 1, templates: [], objects: [] },
  itemLifecycle: { version: 1, objects: [] },
})

test('reviewed real Gold quantities37,25,4 carry zero weight beside ordinary whole items', () => {
  for (const quantity of [37, 25, 4, 0x7fffffff]) {
    const coins = gold(quantity),
      raw = [coins, { id: 'pebble', slot: 1, label: 'Pebble', type: 'Generic', prototypeId: 900007, weight: 2 }]
    const items = api.privateItems(raw)
    assert.deepEqual(api.readCarryingState(carrying(2), items), carrying(2))
    assert.equal(items[0].quantity, quantity)
    assert.equal(items[0].canDrop, undefined)
    assert.equal(items[0].equipSlots, undefined)
    coins.quantity = 99
    assert.equal(items[0].quantity, quantity, 'private rows do not retain packet references')
  }
})

test('Gold carrying rejects missing,zero,overflow or malformed quantities and unreviewed weights/prototypes', () => {
  for (const quantity of [0, -1, 1.5, 0x80000000, Number.NaN, Number.POSITIVE_INFINITY, '37', null]) {
    assert.throws(
      () => api.readCarryingState(carrying(), api.privateItems([{ ...gold(), quantity }])),
      /private inventory|carrying/,
    )
  }
  for (const change of [
    { quantity: undefined },
    { prototypeId: 9075 },
    { weight: 1 },
    { weight: undefined },
    { type: 'Ammo' },
    { type: 'Generic' },
    { type: 'Key' },
  ]) {
    assert.throws(
      () => api.readCarryingState(carrying(), api.privateItems([{ ...gold(), ...change }])),
      /private inventory|carrying|ammunition/,
    )
  }
  assert.equal(
    api.privateItems([{ ...gold(), canDrop: true }])[0].canDrop,
    true,
    'the separate owner-private Gold Drop grant does not add Container transfer',
  )
  assert.throws(() => api.privateItems([{ ...gold(), prototypeId: 9075, canDrop: true }]), /private inventory/)
  assert.throws(() => api.privateItems([{ ...gold(), equipSlots: ['weapon'] }]), /private inventory/)
  assert.deepEqual(
    api.readCarryingState(
      { supported: false },
      api.privateItems([{ ...gold(), prototypeId: 900004, weight: undefined }]),
    ),
    { supported: false },
    'legacy unreviewed Gold may be inspected without claiming carrying support',
  )
})

test('Gold preserves exact owner-private carrying validation including capacity and whole inventory totals', () => {
  const items = api.privateItems([gold()])
  for (const value of [
    undefined,
    { supported: false },
    carrying(1),
    carrying(0, 0),
    carrying(0, -1),
    carrying(0, 1.5),
    carrying(0, Number.MAX_SAFE_INTEGER + 1),
    { ...carrying(), encumbrance: 'severe' },
    { ...carrying(), quantity: 37 },
  ]) {
    assert.throws(() => api.readCarryingState(value, items), /carrying/)
  }
  assert.deepEqual(api.readCarryingState(carrying(0, 10), items), carrying(0, 10))
})

class GoldSocket extends EventEmitter {
  connected = false
  requests: { payload: any; resolve(value: unknown): void }[] = []
  connect() {
    queueMicrotask(() => {
      this.connected = true
      this.emit('connect')
    })
  }
  timeout() {
    return this
  }
  emitWithAck(event: string, payload: unknown) {
    if (event === 'authority:join')
      return Promise.resolve({
        ok: true,
        version: api.PROTOCOL,
        role: 'owner',
        actorId: '0',
        nextCommandId: 1,
        conversationConnectionId: 'a'.repeat(32),
        snapshot: snapshot(),
      })
    return new Promise(resolve => this.requests.push({ payload, resolve }))
  }
  disconnect() {
    this.connected = false
    this.emit('disconnect', 'io client disconnect')
  }
}
async function clientFixture(t: import('node:test').TestContext) {
  const socket = new GoldSocket(),
    errors: Error[] = [],
    updates: any[] = [],
    client = Object.create(api.ClientEngine.prototype)
  client.gameEngine = { events: new EventEmitter() }
  client.gameEngine.events.on('Player:InventoryUpdated', state => updates.push(state))
  client.ready = true
  client.stopped = false
  client.player = { id: '0', sourcePath: '16086.json' }
  client.inventoryEpoch = 0
  client.ownershipRevision = 0
  const wire = new api.AuthorityClient(
    { protocolVersion: api.PROTOCOL, url: 'http://127.0.0.1:1', token: 'owned-test' },
    {
      onSnapshot(value: unknown) {
        client.authorityState = value
      },
      onInventoryInvalidated(value: unknown) {
        client.receiveInventoryInvalidated(value)
      },
      onError(error: Error) {
        errors.push(error)
      },
      socketFactory() {
        return socket
      },
    },
  )
  client.authority = wire
  t.after(() => {
    client.stopped = true
    wire.close()
  })
  await wire.start()
  const reply = (index: number, revision: number, quantity: number) => {
    const request = socket.requests[index]
    request.resolve({
      ok: true,
      version: api.PROTOCOL,
      id: request.payload.id,
      actorId: '0',
      status: 'completed',
      revision,
      result: { kind: 'inventory', ownerId: '16086.json', items: [gold(quantity)], carrying: carrying() },
    })
  }
  return { client, wire, socket, errors, updates, reply }
}

test('real AuthorityClient acknowledgements refresh cached Gold37→25→4 through private lifecycle invalidation', async t => {
  const f = await clientFixture(t),
    initial = f.client.refreshInventory()
  f.reply(0, 1, 37)
  await initial
  assert.equal(f.client.inventoryState.status, 'ready')
  assert.equal(f.client.inventoryState.items[0].quantity, 37)
  for (const [revision, quantity] of [
    [2, 25],
    [3, 4],
  ]) {
    f.socket.emit('authority:inventory-invalidated', { version: api.PROTOCOL, epoch: 1, revision })
    assert.equal(f.client.inventoryState.known, true, 'a future private event waits for its committed snapshot')
    f.socket.emit('authority:snapshot', snapshot(revision))
    assert.equal(f.client.inventoryState.known, false)
    assert.deepEqual(f.client.inventoryState.items, [])
    assert.deepEqual(f.socket.requests[revision - 1].payload, {
      version: api.PROTOCOL,
      id: revision,
      actorId: '0',
      type: 'inventory',
    })
    const refresh = f.client.inventoryRequest.promise
    f.reply(revision - 1, revision, quantity)
    await refresh
    assert.equal(f.client.inventoryState.status, 'ready')
    assert.equal(f.client.inventoryState.items[0].quantity, quantity)
    assert.deepEqual(f.client.inventoryState.carrying, carrying())
    assert.equal(f.client.inventoryState.revision, revision)
    f.socket.emit('authority:inventory-invalidated', { version: api.PROTOCOL, epoch: 1, revision })
    f.socket.emit('authority:inventory-invalidated', { version: api.PROTOCOL, epoch: 0 + 2, revision })
    assert.equal(f.socket.requests.length, revision, 'replayed and other-epoch events do not refresh again')
  }
  assert.deepEqual(f.errors, [])
  assert.deepEqual(
    f.updates.filter(row => row.known).map(row => row.items[0].quantity),
    [37, 25, 4],
  )
  clientReadyForTransfers(f.client)
  await assert.rejects(f.client.dropItem('authority:gold:1'), (error: any) => error.code === 'UNSUPPORTED_ITEM')
  await assert.rejects(f.client.putItem('box', 'authority:gold:1'), (error: any) => error.code === 'UNSUPPORTED_ITEM')
  assert.equal(f.socket.requests.length, 3, 'carrying support adds no ordinary Gold Drop or Put intentions')
})
function clientReadyForTransfers(client: any) {
  client.assertAuthorityCommandReady = () => {}
  client.invalidateConversation = () => {}
  client.interactionState = { targetId: 'box', inspected: true, revision: 3, items: [] }
}

test('a malformed private Gold acknowledgement rejects the cached view without rendering a guessed balance', async t => {
  const f = await clientFixture(t),
    read = f.client.refreshInventory()
  f.reply(0, 1, 0x80000000)
  await assert.rejects(read, /private inventory/)
  assert.equal(f.client.inventoryState.status, 'rejected')
  assert.equal(f.client.inventoryState.known, false)
  assert.deepEqual(f.client.inventoryState.items, [])
  assert.equal(f.client.inventoryRequest, null)
})

// The existing owner-private event path handles committed dialogue rewards.
// Controlled socket ACKs exercise real AuthorityClient/ClientEngine methods;
// these cases do not claim server-room privacy or a retail dialogue encounter.
const giftedKey = () => ({
  id: 'owned/dialogue/key.json',
  slot: 1,
  label: 'Bridge key',
  type: 'Key',
  prototypeId: 12080,
  weight: 1,
})
function rewardInventoryReply(
  f: Awaited<ReturnType<typeof clientFixture>>,
  index: number,
  revision: number,
  quantity: number,
) {
  const request = f.socket.requests[index]
  request.resolve({
    ok: true,
    version: api.PROTOCOL,
    id: request.payload.id,
    actorId: '0',
    status: 'completed',
    revision,
    result: { kind: 'inventory', ownerId: '16086.json', items: [gold(quantity), giftedKey()], carrying: carrying(1) },
  })
}

test('private reward invalidation refreshes Gold and gifted Key and refuses a superseded pre-reward reply', async t => {
  const f = await clientFixture(t),
    initial = f.client.refreshInventory()
  f.reply(0, 1, 37)
  await initial
  const oldRead = f.client.refreshInventory(),
    oldRejected = assert.rejects(oldRead, (error: any) => error.code === 'INVENTORY_SUPERSEDED')
  assert.equal(f.socket.requests.length, 2)
  f.socket.emit('authority:snapshot', snapshot(2))
  f.socket.emit('authority:inventory-invalidated', { version: api.PROTOCOL, epoch: 1, revision: 2 })
  assert.equal(f.socket.requests.length, 3, 'the event requests one current owner-private inventory')
  assert.equal(f.client.inventoryState.status, 'pending')
  assert.equal(f.client.inventoryState.known, false)
  const current = f.client.inventoryRequest.promise
  rewardInventoryReply(f, 2, 2, 237)
  await current
  assert.deepEqual(
    f.client.inventoryState.items.map((item: any) => [item.id, item.type, item.quantity ?? null]),
    [
      ['authority:gold:1', 'Gold', 237],
      ['owned/dialogue/key.json', 'Key', null],
    ],
  )
  assert.deepEqual(f.client.inventoryState.carrying, carrying(1))
  assert.equal(f.client.inventoryState.revision, 2)
  f.reply(1, 1, 37)
  await oldRejected
  assert.equal(f.client.inventoryState.status, 'ready')
  assert.equal(f.client.inventoryState.items[0].quantity, 237)
  assert.equal(f.client.inventoryState.items[1].type, 'Key')
  assert.equal(f.client.inventoryState.revision, 2)
  assert.deepEqual(
    f.updates.filter(row => row.known).map(row => row.items[0].quantity),
    [37, 237],
  )
  assert.deepEqual(
    f.socket.requests.map(row => row.payload.type),
    ['inventory', 'inventory', 'inventory'],
    'no dialogue command is replayed',
  )
  assert.deepEqual(f.errors, [])
})

test('current private inventory reads and ready reward views absorb matching duplicate stale and foreign-epoch invalidations', async t => {
  const f = await clientFixture(t),
    initial = f.client.refreshInventory()
  f.reply(0, 1, 37)
  await initial
  f.socket.emit('authority:snapshot', snapshot(2))
  const read = f.client.refreshInventory(),
    request = f.client.inventoryRequest,
    epoch = f.client.inventoryEpoch
  for (const event of [
    { version: api.PROTOCOL, epoch: 1, revision: 2 },
    { version: api.PROTOCOL, epoch: 1, revision: 2 },
    { version: api.PROTOCOL, epoch: 1, revision: 1 },
    { version: api.PROTOCOL, epoch: 2, revision: 2 },
  ])
    f.socket.emit('authority:inventory-invalidated', event)
  assert.equal(f.socket.requests.length, 2, 'an already-current read is retained')
  assert.equal(f.client.inventoryRequest === request, true)
  assert.equal(f.client.inventoryEpoch, epoch)
  rewardInventoryReply(f, 1, 2, 237)
  await read
  f.socket.emit('authority:snapshot', snapshot(3))
  const latest = f.client.refreshInventory()
  rewardInventoryReply(f, 2, 3, 238)
  await latest
  const ready = f.client.inventoryState
  f.socket.emit('authority:inventory-invalidated', { version: api.PROTOCOL, epoch: 1, revision: 3 })
  f.socket.emit('authority:inventory-invalidated', { version: api.PROTOCOL, epoch: 1, revision: 2 })
  assert.equal(f.socket.requests.length, 3, 'a ready view at the committed revision needs no second read')
  assert.equal(f.client.inventoryState === ready, true)
  assert.equal(f.client.inventoryState.items[0].quantity, 238)
  assert.equal(f.client.inventoryState.items[1].type, 'Key')
  assert.equal(f.client.inventoryEpoch, epoch)
  assert.deepEqual(f.errors, [])
})
