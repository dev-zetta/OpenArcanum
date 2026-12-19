// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { critterTerrain } =
  require('./fixtures/client-critter-frame.cts') as import('./fixtures/client-critter-frame.cjs').ClientCritterFrameFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const output = await build({
    stdin: {
      contents: `export * from './client/PrivateInventory';export * from './client/PrivateInventoryTypes';
    export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol';
    export {default as ClientEngine} from './client/ClientEngine';export {default as AuthorityClient} from './client/network/AuthorityClient';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-private-ammunition-client.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const loaded = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  loaded.filename = __filename + '.bundle.cjs'
  loaded.paths = Module._nodeModulePaths(root)
  loaded._compile(output.outputFiles[0]!.text, loaded.filename)
  api = loaded.exports
})
const ammo = (quantity = 34, type = 0, weight?: number) => ({
  id: 'owned:private-ammo',
  slot: 0,
  label: 'Supply <arrows>',
  type: 'Ammo',
  prototypeId: 7058,
  quantity,
  ammunition: { profile: 'original-ammunition-v1', type },
  ...(weight === undefined ? {} : { weight }),
})
const carrying = (weight: number) => ({ supported: true, weight, capacity: 4000, encumbrance: 'none' })

test('private Ammo accepts all Owner-tagged subtypes and zero one int31 quantities without action grants', () => {
  const names = ['Arrows', 'Bullets', 'Power cells', 'Fuel']
  for (const type of [0, 1, 2, 3])
    for (const quantity of [0, 1, 34, 0x7fffffff]) {
      const raw = ammo(quantity, type),
        row = api.privateItems([raw])[0]
      assert.equal(row.quantity, quantity)
      assert.equal(row.ammunition.type, type)
      assert.equal(Object.isFrozen(row.ammunition), true)
      assert.equal(api.privateAmmunitionLabel(row), names[type])
      assert.equal(api.privateItemDisplayLabel(row), raw.label + ' × ' + quantity)
      assert.equal(api.isPrivateItemTransferable(row), false)
      assert.equal(api.isPrivateItemDroppable(row), false)
      assert.equal(api.hasPrivateItemUse(row), false)
      assert.equal(api.supportsPrivateItemTakeAll([row]), false)
      raw.ammunition.type = 3
      raw.quantity = 9
      assert.equal(row.ammunition.type, type)
      assert.equal(row.quantity, quantity)
    }
  assert.equal(api.privateItemDisplayLabel({ label: 'Gold', type: 'Gold', quantity: 1 }), 'Gold')
  assert.equal(api.privateItemDisplayLabel({ label: 'Token', type: 'Generic' }), 'Token')
})

test('private Ammo refuses missing or malformed quantity subtype tag and every unimplemented action field', () => {
  const invalid = (row: any) => assert.throws(() => api.privateItems([row]), /private inventory|ammunition/)
  for (const quantity of [undefined, null, -1, 1.5, 0x80000000, NaN, Infinity, '34']) invalid({ ...ammo(), quantity })
  for (const ammunition of [
    undefined,
    null,
    {},
    { profile: 'other', type: 0 },
    { profile: 'original-ammunition-v1' },
    { profile: 'original-ammunition-v1', type: -1 },
    { profile: 'original-ammunition-v1', type: 4 },
    { profile: 'original-ammunition-v1', type: 1.5 },
    { profile: 'original-ammunition-v1', type: '0' },
    { profile: 'original-ammunition-v1', type: 0, quantity: 34 },
  ])
    invalid({ ...ammo(), ammunition })
  const { ammunition: _, ...untagged } = ammo()
  invalid(untagged)
  for (const extra of [
    { canDrop: true },
    { canDrop: undefined },
    { use: { profile: 'original-potion-use-v1' } },
    { transfer: { profile: 'original-item-transfer-v1' } },
    { equipSlots: ['weapon'] },
    { equippedSlot: 'weapon' },
    { weightProfile: 'original-starting-armor-v1' },
    { weight: 0x80000000 },
  ])
    invalid({ ...ammo(), ...extra })
  for (const type of ['Gold', 'Food', 'Generic', 'Weapon']) invalid({ ...ammo(), type })
})

test('private Ammo metadata parsing refuses accessors inherited bindings and Proxy values without dispatch', () => {
  let calls = 0
  const getter = (key: string) => {
    const row: any = ammo()
    Object.defineProperty(row, key, {
      enumerable: true,
      configurable: true,
      get() {
        calls++
        throw Error('unknown private field')
      },
    })
    return row
  }
  for (const row of [getter('quantity'), getter('ammunition'), getter('type')])
    assert.throws(() => api.privateItems([row]), /private|ammunition/)
  const tag: any = { profile: 'original-ammunition-v1', type: 0 }
  Object.defineProperty(tag, 'type', {
    enumerable: true,
    get() {
      calls++
      throw Error('unknown subtype')
    },
  })
  assert.throws(() => api.privateItems([{ ...ammo(), ammunition: tag }]), /private|ammunition/)
  const inherited: any = ammo()
  delete inherited.ammunition
  Object.setPrototypeOf(inherited, {
    get ammunition() {
      calls++
      throw Error('inherited tag')
    },
  })
  const proxy = (value: any) =>
    new Proxy(value, {
      get() {
        calls++
        throw Error('proxy read')
      },
      getPrototypeOf() {
        calls++
        throw Error('proxy prototype')
      },
      ownKeys() {
        calls++
        throw Error('proxy keys')
      },
    })
  const foreignPrototype: any = ammo()
  Object.setPrototypeOf(foreignPrototype, proxy({}))
  for (const row of [
    inherited,
    foreignPrototype,
    proxy(ammo()),
    { ...ammo(), ammunition: proxy({ profile: 'original-ammunition-v1', type: 0 }) },
  ])
    assert.throws(() => api.privateItems([row]), /private|ammunition/)
  assert.equal(calls, 0)
})

test('private Ammo carrying includes validated Owner weights beside Gold and whole items without guessing the formula', () => {
  const rows = api.privateItems([
    ammo(34, 0, 8),
    { id: 'gold', slot: 1, label: 'Gold', type: 'Gold', prototypeId: 9076, quantity: 37, weight: 0 },
    { id: 'token', slot: 2, label: 'Token', type: 'Generic', prototypeId: 900007, weight: 2 },
  ])
  assert.deepEqual(api.readCarryingState(carrying(10), rows), carrying(10))
  assert.deepEqual(api.readCarryingState(carrying(0), api.privateItems([ammo(0, 3, 0)])), carrying(0))
  for (const value of [undefined, { supported: false }, carrying(9), { ...carrying(10), encumbrance: 'heavy' }])
    assert.throws(() => api.readCarryingState(value, rows), /carrying/)
  assert.throws(() => api.readCarryingState(carrying(8), api.privateItems([ammo()])), /carrying/)
  assert.deepEqual(api.readCarryingState({ supported: false }, api.privateItems([ammo()])), { supported: false })
})

const snapshot = (revision = 1) => ({
  version: api.AUTHORITY_PROTOCOL_VERSION,
  critterTerrain: critterTerrain('0'),
  revision,
  mutationRevision: revision,
  scriptEpoch: 1,
  mapId: 'Owned Ammo room',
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
class Socket extends EventEmitter {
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
        version: api.AUTHORITY_PROTOCOL_VERSION,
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
  const socket = new Socket(),
    updates: any[] = [],
    errors: Error[] = [],
    client = Object.create(api.ClientEngine.prototype)
  client.gameEngine = { events: new EventEmitter() }
  client.gameEngine.events.on('Player:InventoryUpdated', (value: any) => updates.push(value))
  client.ready = true
  client.stopped = false
  client.player = { id: '0', sourcePath: '16086.json' }
  client.inventoryEpoch = 0
  client.ownershipRevision = 0
  const wire = new api.AuthorityClient(
    { protocolVersion: api.AUTHORITY_PROTOCOL_VERSION, url: 'http://127.0.0.1:1', token: 'owned-private-ammo' },
    {
      onSnapshot(value: any) {
        client.authorityState = value
      },
      onInventoryInvalidated(value: any) {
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
  const reply = (index: number, revision: number, row: any) => {
    const request = socket.requests[index]
    request.resolve({
      ok: true,
      version: api.AUTHORITY_PROTOCOL_VERSION,
      id: request.payload.id,
      actorId: '0',
      status: 'completed',
      revision,
      result: { kind: 'inventory', ownerId: '16086.json', items: [row], carrying: carrying(row.weight) },
    })
  }
  return { client, socket, updates, errors, reply }
}

test('actual client private Ammo refresh follows committed invalidation and refuses a superseded old quantity', async t => {
  const f = await clientFixture(t),
    initial = f.client.refreshInventory()
  f.reply(0, 1, ammo(37, 0, 9))
  await initial
  const old = f.client.refreshInventory(),
    rejected = assert.rejects(old, (error: any) => error.code === 'INVENTORY_SUPERSEDED')
  f.socket.emit('authority:snapshot', snapshot(2))
  f.socket.emit('authority:inventory-invalidated', { version: api.AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 2 })
  assert.equal(f.socket.requests.length, 3)
  const current = f.client.inventoryRequest.promise
  f.reply(2, 2, ammo(34, 0, 8))
  await current
  f.reply(1, 1, ammo(37, 3, 9))
  await rejected
  assert.equal(f.client.inventoryState.items[0].quantity, 34)
  assert.equal(f.client.inventoryState.items[0].ammunition.type, 0)
  assert.equal(f.client.inventoryState.carrying.weight, 8)
  assert.equal(f.client.inventoryState.revision, 2)
  assert.deepEqual(
    f.updates.filter(row => row.known).map(row => row.items[0].quantity),
    [37, 34],
  )
  assert.deepEqual(f.errors, [])
  assert.deepEqual(
    f.socket.requests.map(row => row.payload.type),
    ['inventory', 'inventory', 'inventory'],
    'a read-only projection does not issue ammunition actions',
  )
})
