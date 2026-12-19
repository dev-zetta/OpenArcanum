// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export * from './client/ClientNativePickupTargets';export {default as Targets} from './client/ClientNativePickupTargets';
    export {default as ClientEngine} from './client/ClientEngine';export {default as Manager} from './shared/entity/Manager';
    export * from './client/ClientNativeItems';export * from './shared/entity/NativeItemPresentation';export * from './client/PrivateInventory';
    export * from './client/PrivateInventoryTypes';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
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
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const profile = 'original-item-transfer-v1'
const target = (type = 'Generic', ordinary = true): any => ({
  id: 'A/source-item.json',
  kind: 'ground',
  label: 'Source <item> & label',
  type,
  prototypeId: 10125,
  location: [12, 13],
  mapId: 'A',
  ...(ordinary ? { profile } : {}),
})
function projection(type = 'Generic'): any {
  const document = {
    Base: {
      type,
      prototype: 10125,
      flags: ['Dynamic', 'Flat', 'NoBlock'],
      location: [0, 0],
      offset: [0, 0],
      nameIndex: 3200,
    },
    Visual: {
      classes: {
        current: {
          type: 'Item',
          artIdentityVersion: 1,
          rawId: 0x60000003,
          resourcePath: 'Original/item/owned-native',
          stage: 'North',
          frame: 0,
          iso: { x: 1, y: 2, z: 0 },
        },
      },
      render: { flags: [], alpha: 255, scale: 100 },
    },
  }
  const templateHash = createHash('sha256').update(api.nativeItemDocumentText(document)).digest('hex')
  return {
    version: 1,
    templates: [{ prototypeId: 10125, type, templateHash, document }],
    objects: [
      {
        id: target().id,
        prototypeId: 10125,
        templateHash,
        mapId: 'A',
        location: [12, 13],
        offset: [7, -4],
        wading: false,
        state: 'ground',
      },
    ],
  }
}
const item = (type = 'Generic', slot = 0, held = true): any => ({
  id: target().id,
  label: target().label,
  slot,
  type,
  prototypeId: 10125,
  weight: 1,
  transfer: { profile },
  ...(held ? { canDrop: true } : {}),
})
const gear = (slot = 9): any => ({
  id: 'owned-gear',
  label: 'Existing gear',
  slot,
  type: 'Generic',
  prototypeId: 900011,
  weight: 3,
})
const inventory = (items: any[]) => ({
  ownerId: '16086.json',
  items,
  carrying: {
    supported: true,
    weight: items.reduce((sum, row) => sum + row.weight, 0),
    capacity: 100,
    encumbrance: 'none',
  },
})
function deferred() {
  let resolve!: (value: any) => void, reject!: (error: Error) => void
  const promise = new Promise<any>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}
async function until(check: () => boolean) {
  for (let i = 0; i < 50 && !check(); i++) await Promise.resolve()
  assert.equal(check(), true, 'controlled action reached its asynchronous boundary')
}
async function fixture(t: import('node:test').TestContext, type = 'Generic', ordinary = true) {
  const pcDocument = {
    Base: { type: 'Pc', prototype: 990001, flags: [], location: [12, 13], offset: [0, 0] },
    Critter: {},
  }
  const events = new EventEmitter(),
    game: any = {
      options: { standaloneMode: true },
      events,
      assetLoader: {
        async loadJsonFile() {
          return structuredClone(pcDocument)
        },
      },
    }
  const logger = Object.getOwnPropertyDescriptor(globalThis, 'lll')
  let manager: any
  Object.defineProperty(globalThis, 'lll', { value: () => {}, configurable: true, writable: true })
  try {
    manager = new api.Manager(game)
  } finally {
    if (logger) Object.defineProperty(globalThis, 'lll', logger)
    else Reflect.deleteProperty(globalThis, 'lll')
  }
  await manager.loadPrototype('990001', 'owned-pc-prototype')
  const player = await manager.newEntity('0', { Base: { prototype: 990001 } }),
    tiles = new Map<string, any>(),
    sectors = new Map<string, any>()
  const map: any = {
    id: 'A',
    width: 2,
    height: 2,
    entityManager: manager,
    getTile(x: number, y: number) {
      const key = `${x},${y}`
      if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
      return tiles.get(key)
    },
    getSectorFromLocation(point: any) {
      const key = `${point.x >> 6},${point.y >> 6}`
      if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
      return sectors.get(key)
    },
  }
  const maps = new Map([['A', map]]),
    world = { events, entityManager: manager, maps }
  map.world = world
  game.world = world
  const input = projection(type),
    rawTarget = target(type, ordinary),
    templates = await api.captureNativeItemTemplates(input),
    resources = api.stageNativeItems(input, manager, maps, templates)
  const registration = manager.prepareStagedEntities(resources.allocations),
    prepared = resources.prepare(registration.entityRegistry, new Map())
  prepared.seal()
  registration.apply()
  prepared.apply()
  prepared.publish()
  registration.publish()
  const roster = prepared.roster,
    entity = roster.get(rawTarget.id).entity
  player.sourcePath = '16086.json'
  player.map = map
  const client = Object.create(api.ClientEngine.prototype),
    calls: any[] = [],
    notices: any[] = [],
    frame: any = {
      revision: 1,
      mutationRevision: 1,
      scriptEpoch: 1,
      mapEpoch: 1,
      mapId: 'A',
      nativeItems: input,
      nativePickupTargets: [rawTarget],
      groundItems: [],
      doors: [],
      containers: [{ id: 'box', kind: 'container', label: 'Box', location: [12, 14], locked: false }],
      actors: [{ id: '0', location: [12, 13] }],
    }
  Object.assign(client, {
    gameEngine: game,
    world,
    map,
    player,
    nativeItemRoster: roster,
    ready: true,
    stopped: false,
    mapLoading: false,
    mapGeneration: 0,
    inventoryEpoch: 0,
    ownershipRevision: 0,
    authorityState: frame,
    inventoryState: { known: true, status: 'ready', revision: 1, items: [], message: '' },
    invalidateConversation() {},
    groundVisualReady: Promise.resolve(),
  })
  let approach = () => {},
    refreshes = 0,
    refreshed: any[] = [],
    implementation: (action: string) => Promise<any> = async () => {
      throw Error('Missing controlled ACK')
    }
  client.authority = {
    nextId: 1,
    async use(actorId: string, itemId: string) {
      calls.push(['use', actorId, itemId])
      approach()
      return {
        id: this.nextId++,
        status: 'completed',
        revision: 1,
        path: [[12, 13]],
        result: { kind: 'ground', targetId: itemId },
      }
    },
    async pickup(...args: any[]) {
      calls.push(['pickup', ...args])
      this.nextId++
      return implementation('pickup')
    },
    async drop(...args: any[]) {
      calls.push(['drop', ...args])
      this.nextId++
      return implementation('drop')
    },
    async take(...args: any[]) {
      calls.push(['take', ...args])
      this.nextId++
      return implementation('take')
    },
    async put(...args: any[]) {
      calls.push(['put', ...args])
      this.nextId++
      return implementation('put')
    },
    async takeAll(...args: any[]) {
      calls.push(['take-all', ...args])
      this.nextId++
      return implementation('take-all')
    },
    async inventory() {
      refreshes++
      return {
        status: 'completed',
        revision: client.authorityState.revision,
        result: { kind: 'inventory', ...inventory(refreshed) },
      }
    },
  }
  events.on('Player:InventoryUpdated', view => notices.push(['inventory', view]))
  events.on('Player:InteractionUpdated', view => notices.push(['container', view]))
  client.applyNativePickupTargets(frame)
  t.after(() => {
    client.disposeNativePickupTargets()
    client.stopped = true
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
    events.removeAllListeners()
  })
  const receipt = (action: string, items: any[], remaining: any[] = []) => ({
    id: action === 'pickup' ? 2 : 1,
    status: 'completed',
    revision: 2,
    result: {
      kind: action,
      ...(action === 'pickup' ? { targetId: rawTarget.id } : { itemId: rawTarget.id }),
      ...(['take', 'put'].includes(action) ? { targetId: 'box', items: remaining } : {}),
      inventory: inventory(items),
    },
  })
  return {
    client,
    manager,
    entity,
    input,
    frame,
    rawTarget,
    calls,
    notices,
    receipt,
    get refreshes() {
      return refreshes
    },
    use(callback: typeof implementation) {
      implementation = callback
    },
    approach(callback: () => void) {
      approach = callback
    },
    refreshWith(items: any[]) {
      refreshed = items
    },
    held(items = [item(type)]) {
      client.inventoryState = client.readPrivateInventory(inventory(items), 1)
    },
    inspected(items = [item(type, 6, false)]) {
      client.interactionState = {
        targetId: 'box',
        kind: 'container',
        label: 'Box',
        status: 'completed',
        inspected: true,
        canTake: true,
        canPut: true,
        revision: 1,
        items: api.privateItems(items),
      }
    },
    publish() {
      client.authorityState = { ...client.authorityState, revision: 2, mutationRevision: 2 }
    },
  }
}

// Actual Manager/presentation leases and ClientEngine validation; transport ACKs
// and unrelated renderer services are owned ports, not native server execution.
test('ordinary private capability is exact DATA, whole and unequipped; Written carrying and Drop require it', () => {
  for (const type of ['Food', 'Generic', 'Written']) {
    const raw = item(type),
      row = api.privateItems([raw])[0]
    raw.transfer.profile = 'withdrawn'
    assert.equal(row.transfer.profile, profile)
    assert.equal(Object.isFrozen(row.transfer), true)
    assert.equal(api.isPrivateItemTransferable(row), true)
    assert.equal(api.isPrivateItemDroppable(row), true)
    assert.equal(api.supportsPrivateItemTakeAll([row]), true)
    assert.equal(api.readCarryingState(inventory([row]).carrying, [row]).weight, 1)
    for (const edit of [
      { quantity: 1 },
      { equipSlots: ['weapon'] },
      { equippedSlot: 'weapon' },
      { weightProfile: 'original-starting-armor-v1' },
      { type: 'Gold' },
      { type: 'Key' },
    ]) {
      assert.throws(() => api.privateItems([{ ...item(type), ...edit }]), /private/)
    }
  }
  const written = item('Written')
  delete written.transfer
  delete written.canDrop
  assert.equal(api.isPrivateItemTransferable(api.privateItems([written])[0]), false)
  assert.throws(() => api.privateItems([{ ...written, canDrop: true }]), /private/)
  assert.throws(() => api.readCarryingState(inventory([written]).carrying, [written]), /carrying/)
  assert.equal(api.supportsPrivateItemTakeAll([gear()]), true, 'legacy Generic batch is unchanged')
  assert.equal(
    api.supportsPrivateItemTakeAll([item(), gear()]),
    false,
    'native and legacy batches use distinct policies',
  )
  let reads = 0
  for (const transfer of [
    { profile, extra: true },
    {
      get profile() {
        reads++
        throw Error('unreached getter')
      },
    },
    new Proxy(
      { profile },
      {
        get() {
          reads++
          throw Error('unreached Proxy')
        },
      },
    ),
  ])
    assert.throws(() => api.privateItems([{ ...item(), transfer }]), /private/)
  assert.equal(reads, 0)
})
test('native target profile authenticates ordinary Food/Generic/Written against public presentation and rejects Gold or missing capability', () => {
  for (const type of ['Food', 'Generic', 'Written']) {
    const raw = target(type),
      rows = api.readNativePickupTargets([raw], projection(type), 'A', 1)
    raw.profile = 'withdrawn'
    raw.location[0]++
    assert.equal(rows[0].profile, profile)
    assert.deepEqual(rows[0].location, [12, 13])
    assert.equal(Object.isFrozen(rows[0]), true)
    if (type !== 'Food') assert.throws(() => api.readNativePickupReceipt(target(type, false)), /receipt/)
    assert.throws(
      () => api.readNativePickupTargets([target(type)], projection(type === 'Generic' ? 'Written' : 'Generic'), 'A', 1),
      /projection/,
    )
  }
  assert.equal(
    api.readNativePickupReceipt(target('Food', false)).profile,
    undefined,
    'unprofiled Food remains the potion contract',
  )
  assert.throws(() => api.readNativePickupReceipt({ ...target('Gold'), prototypeId: 9076 }), /receipt/)
  let reads = 0
  const accessor = target()
  Object.defineProperty(accessor, 'profile', {
    get() {
      reads++
      return profile
    },
  })
  assert.throws(() => api.readNativePickupReceipt(accessor), /accessor/)
  assert.equal(reads, 0)
})

test('native Take All sends one container command and reads authoritative final ownership without predicting callback effects', async t => {
  for (const kind of ['collected', 'callback', 'retired']) {
    const f = await fixture(t),
      second = { ...item('Written', 1, false), id: 'B/second.json' }
    f.held([gear()])
    f.inspected([item('Generic', 0, false), second])
    const pending = deferred()
    f.use(() => pending.promise)
    const taking = f.client.takeAllItems('box')
    assert.deepEqual(f.calls, [['take-all', '0', 'box', 1]])
    assert.deepEqual(f.client.inventoryState.items, [gear()], 'no optimistic ownership changes')
    const actual = kind === 'callback' ? [gear(0)] : [item('Generic', 0), { ...second, canDrop: true }, gear(2)]
    const remaining = kind === 'callback' ? [second] : []
    f.publish()
    if (kind === 'retired') f.client.authorityState.containers = []
    pending.resolve({
      id: 1,
      status: 'completed',
      revision: 2,
      result: {
        kind: 'take-all',
        targetId: 'box',
        itemIds: [target().id, second.id],
        items: remaining,
        inventory: inventory(actual),
      },
    })
    const response = await taking
    assert.deepEqual(f.client.inventoryState.items, actual)
    assert.equal(f.refreshes, 0)
    assert.equal(Object.isFrozen(response.result.itemIds), true)
    if (kind === 'retired') assert.equal(f.client.interactionState, null)
    else assert.deepEqual(f.client.interactionState.items, remaining)
  }
})

test('native batch manifest is bounded detached DATA and rejects malformed selection without reading getters or proxies', () => {
  const ids = ['first', 'second'],
    detached = api.readPrivateItemBatchIds(ids)
  ids[0] = 'edited'
  assert.deepEqual(detached, ['first', 'second'])
  assert.equal(Object.isFrozen(detached), true)
  let reads = 0
  const accessor: any[] = ['first']
  Object.defineProperty(accessor, '0', {
    get() {
      reads++
      throw Error('unreached ID getter')
    },
  })
  for (const invalid of [
    [],
    ['first', 'first'],
    [''],
    ['bad\nidentity'],
    ['x'.repeat(1025)],
    new Array(2),
    accessor,
    Object.assign(['first'], { extra: true }),
    new Proxy(['first'], {
      get() {
        reads++
        throw Error('unreached ID proxy')
      },
    }),
  ]) {
    assert.throws(() => api.readPrivateItemBatchIds(invalid), /native item batch/)
  }
  assert.equal(reads, 0)
})

test('invalid native batch ACK refreshes once, never replays the command, and cannot substitute a selected identity', async t => {
  let reads = 0
  for (const kind of [
    'manifest',
    'omitted',
    'duplicate',
    'reordered',
    'accessor',
    'command',
    'identity',
    'ownership',
  ]) {
    const f = await fixture(t),
      second = { ...item('Written', 1, false), id: 'B/second.json' }
    f.held([gear()])
    f.inspected([item('Generic', 0, false), second])
    f.refreshWith([gear()])
    const ack: any = {
      id: 1,
      status: 'completed',
      revision: 2,
      result: {
        kind: 'take-all',
        targetId: 'box',
        itemIds: [target().id, second.id],
        items: [],
        inventory: inventory([item('Generic', 0), { ...second, canDrop: true }]),
      },
    }
    if (kind === 'manifest') ack.result.itemIds = ['foreign', second.id]
    if (kind === 'omitted') delete ack.result.itemIds
    if (kind === 'duplicate') ack.result.itemIds[1] = ack.result.itemIds[0]
    if (kind === 'reordered') ack.result.itemIds.reverse()
    if (kind === 'accessor')
      Object.defineProperty(ack.result, 'itemIds', {
        get() {
          reads++
          throw Error('unreached manifest getter')
        },
      })
    if (kind === 'command') ack.id++
    if (kind === 'identity') ack.result.inventory.items[1].prototypeId++
    if (kind === 'ownership') ack.result.items = [second]
    f.use(async () => {
      f.publish()
      return ack
    })
    await assert.rejects(f.client.takeAllItems('box'), /batch|transfer|superseded|identity|ownership/)
    assert.equal(f.calls.length, 1)
    assert.equal(f.refreshes, 1)
    assert.deepEqual(f.client.inventoryState.items, [gear()])
  }
  assert.equal(reads, 0)
})

test('a pending native batch cannot cross a script-session change or a later mutation', async t => {
  for (const kind of ['script', 'revision']) {
    const f = await fixture(t)
    f.held([gear()])
    f.inspected()
    const pending = deferred()
    f.use(() => pending.promise)
    const taking = f.client.takeAllItems('box'),
      rejected = assert.rejects(taking, /superseded/)
    f.publish()
    if (kind === 'script') f.client.authorityState.scriptEpoch++
    else f.client.authorityState = { ...f.client.authorityState, revision: 3, mutationRevision: 3 }
    pending.resolve({
      id: 1,
      status: 'completed',
      revision: 2,
      result: { kind: 'take-all', targetId: 'box', itemIds: [target().id], items: [], inventory: inventory([item()]) },
    })
    await rejected
    assert.equal(f.calls.length, 1)
  }
})
test('ordinary pickup retains exact real presentation lease through approach and permits consumed or callback-retained final ownership', async t => {
  for (const type of ['Food', 'Generic', 'Written'])
    for (const consumed of [false, true]) {
      const f = await fixture(t, type),
        pending = deferred(),
        initial = [gear()]
      f.held(initial)
      f.use(() => pending.promise)
      const picking = f.client.pickupGroundItem(f.rawTarget.id)
      await until(() => f.calls.length === 2)
      assert.deepEqual(
        f.calls.map(call => call[0]),
        ['use', 'pickup'],
      )
      assert.deepEqual(f.client.inventoryState.items, initial)
      const actual = consumed ? [] : [item(type, 17), { ...gear(2), label: 'Hook changed another item' }]
      f.publish()
      pending.resolve(f.receipt('pickup', actual))
      const result = await picking
      assert.deepEqual(f.client.inventoryState.items, actual)
      assert.equal(result.commandId, 2)
      assert.equal(f.refreshes, 0)
    }
})
test('ordinary native targets refuse missing metadata, changed pose or retired allocation before pickup RPC', async t => {
  for (const fault of ['missing', 'pose', 'retired']) {
    const f = await fixture(t, 'Written')
    if (fault === 'missing') f.client.applyNativePickupTargets({ ...f.frame, nativePickupTargets: [] })
    if (fault === 'pose')
      f.approach(() => {
        f.entity.base.offset.x++
      })
    if (fault === 'retired')
      f.approach(() => {
        const lease = f.client.nativePickupTargets.allocationLease(f.rawTarget.id)
        f.manager.removeEntity(f.entity)
        assert.equal(lease.isCurrent(), false, 'genuine allocation lease expires')
        assert.equal(f.entity.base === undefined, true, 'Manager retirement clears the pooled component')
        assert.equal(
          f.client.getInteractionTarget(f.rawTarget.id),
          undefined,
          'stale public roster lookup safely refuses the allocation',
        )
      })
    await assert.rejects(f.client.pickupGroundItem(f.rawTarget.id), /does not support|superseded|current/)
    assert.equal(
      f.calls.some(call => call[0] === 'pickup'),
      false,
    )
  }
})
test('ordinary Drop accepts absent floor and retained/consumed outcomes, but optional floor receipt must match the profiled identity', async t => {
  for (const kind of ['piled', 'retained', 'consumed', 'floor']) {
    const f = await fixture(t, 'Written')
    f.held([item('Written'), gear()])
    const actual = kind === 'retained' ? [item('Written', 7)] : kind === 'consumed' ? [] : [gear(0)]
    f.use(async () => {
      f.publish()
      const ack: any = f.receipt('drop', actual)
      if (kind === 'floor') ack.result.ground = { ...f.rawTarget, location: [17, 18] }
      return ack
    })
    await f.client.dropItem(f.rawTarget.id)
    assert.deepEqual(f.client.inventoryState.items, actual)
    assert.deepEqual(f.calls, [['drop', '0', f.rawTarget.id, 1]])
    assert.equal(f.refreshes, 0)
  }
  const amount = await fixture(t, 'Written')
  amount.held()
  await assert.rejects(amount.client.dropItem(amount.rawTarget.id, 1), /amount/)
  assert.equal(amount.calls.length, 0)
  for (const fault of ['profile', 'identity', 'accessor']) {
    const f = await fixture(t, 'Generic')
    f.held()
    let reads = 0
    f.use(async () => {
      f.publish()
      const ack: any = f.receipt('drop', []),
        ground = { ...f.rawTarget }
      if (fault === 'profile') delete ground.profile
      if (fault === 'identity') ground.id = 'foreign'
      if (fault === 'accessor')
        Object.defineProperty(ack.result, 'ground', {
          get() {
            reads++
            throw Error('unreached ground getter')
          },
        })
      else ack.result.ground = ground
      return ack
    })
    await assert.rejects(f.client.dropItem(f.rawTarget.id), /native|receipt/)
    assert.equal(f.refreshes, 1)
    assert.equal(f.calls.length, 1)
    assert.equal(reads, 0)
  }
})
test('ordinary individual Take/Put accept pile collapse and native callbacks while mixed native and legacy batches refuse', async t => {
  for (const type of ['Food', 'Generic', 'Written'])
    for (const action of ['take', 'put']) {
      const f = await fixture(t, type)
      f.held(action === 'put' ? [item(type), gear()] : [gear()])
      f.inspected(action === 'take' ? [item(type, 6, false), { ...gear(7), id: 'survivor' }] : [])
      const actual = action === 'take' ? [item(type, 21)] : [item(type, 7)] // a Put hook may retain the source
      f.use(async () => {
        f.publish()
        return f.receipt(action, actual, [])
      })
      await (action === 'take' ? f.client.takeItem('box', f.rawTarget.id) : f.client.putItem('box', f.rawTarget.id))
      assert.deepEqual(f.client.inventoryState.items, actual)
      assert.deepEqual(f.client.interactionState.items, [])
      assert.equal(f.refreshes, 0)
      assert.deepEqual(f.calls, [[action, '0', 'box', f.rawTarget.id, 1]])
    }
  for (const type of ['Generic', 'Written']) {
    const f = await fixture(t, type)
    f.inspected([item(type, 0, false), gear(1)])
    await assert.rejects(f.client.takeAllItems('box'), /individually/)
    assert.equal(f.calls.length, 0)
    assert.equal(f.client.authority.nextId, 1)
  }
})
test('a retired singleton pile stays retired after an ordinary transfer ACK rather than recreating a Door inspection', async t => {
  const f = await fixture(t, 'Written')
  f.inspected()
  f.use(async () => {
    f.publish()
    f.client.authorityState.containers = []
    return f.receipt('take', [item('Written')], [])
  })
  await f.client.takeItem('box', f.rawTarget.id)
  assert.equal(f.client.interactionState, null)
  assert.equal(f.client.inventoryState.items.length, 1)
})
test('invalid ordinary receipt source facts, duplicate owners or command IDs refresh once and never replay committed actions', async t => {
  for (const fault of ['identity', 'quantity', 'capability', 'duplicate', 'command', 'target']) {
    const f = await fixture(t, 'Written')
    f.inspected()
    const ack: any = f.receipt('take', [item('Written')], [])
    if (fault === 'identity') ack.result.inventory.items[0].prototypeId++
    if (fault === 'quantity') ack.result.inventory.items[0].quantity = 1
    if (fault === 'capability') delete ack.result.inventory.items[0].transfer
    if (fault === 'duplicate') ack.result.items = [item('Written', 8, false)]
    if (fault === 'command') ack.id++
    if (fault === 'target') ack.result.targetId = 'foreign-box'
    f.use(async () => {
      f.publish()
      return ack
    })
    await assert.rejects(f.client.takeItem('box', f.rawTarget.id), /native|Native|private|ownership|transfer/)
    assert.equal(f.calls.length, 1)
    assert.equal(f.refreshes, 1)
    assert.equal(f.client.transferRequest, null)
  }
})
test('ordinary delayed ACKs retain exact world/map/session ownership and lost ACK recovery does not resubmit', async t => {
  for (const fault of ['world', 'map', 'script', 'epoch', 'lost']) {
    const f = await fixture(t, 'Generic')
    f.held()
    const pending = deferred()
    f.use(() => pending.promise)
    const dropping = f.client.dropItem(f.rawTarget.id),
      rejected = assert.rejects(dropping, /superseded|uncertain/)
    await until(() => f.calls.length === 1)
    if (fault === 'world') f.client.world = { ...f.client.world }
    if (fault === 'map') f.client.map = { ...f.client.map }
    if (fault === 'script') f.client.authorityState = { ...f.client.authorityState, scriptEpoch: 2 }
    if (fault === 'epoch') f.client.inventoryEpoch++
    if (fault === 'lost') pending.reject(Error('uncertain ordinary ACK'))
    else pending.resolve(f.receipt('drop', []))
    await rejected
    assert.equal(f.calls.length, 1)
    assert.equal(f.client.transferRequest, null)
    assert.equal(f.client.groundState?.status === 'completed', false)
  }
})
