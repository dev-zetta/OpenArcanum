// SPDX-License-Identifier: GPL-3.0-or-later
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export * from './client/PrivateInventory';export * from './client/PrivateInventoryTypes';
    export {default as ClientEngine} from './client/ClientEngine';export {default as Manager} from './shared/entity/Manager';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'potion-transfer-client.ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const potion = (slot = 6, held = false): any => ({
  id: 'source-potion',
  slot,
  label: 'Source <potion>',
  type: 'Food',
  prototypeId: 10125,
  weight: 2,
  transfer: { profile: 'original-potion-transfer-v1' },
  ...(held ? { use: { profile: 'original-potion-use-v1' }, canDrop: true } : {}),
})
const gear = (slot = 2): any => ({
  id: 'owned-gear',
  slot,
  label: 'Existing gear',
  type: 'Generic',
  prototypeId: 900011,
  weight: 3,
})
const key = (slot = 11): any => ({
  id: 'container-key',
  slot,
  label: 'Existing key',
  type: 'Key',
  prototypeId: 900012,
  weight: 1,
})
const wire = (items: any[]) => [...items].sort((a, b) => a.slot - b.slot || a.id.localeCompare(b.id))
const inventory = (items: any[]) => ({
  ownerId: '16086.json',
  items: wire(items),
  carrying: {
    supported: true,
    weight: items.reduce((sum, row) => sum + row.weight, 0),
    capacity: 100,
    encumbrance: 'none',
  },
  useTargets: [{ id: '0', label: 'You' }],
})
function deferred() {
  let resolve!: (value: any) => void
  const promise = new Promise<any>(yes => {
    resolve = yes
  })
  return { promise, resolve }
}
const hasCode = (error: unknown, code: string) =>
  !!error && typeof error === 'object' && 'code' in error && error.code === code
async function fixture(t: import('node:test').TestContext, held = false) {
  const events = new EventEmitter(),
    document = { Base: { type: 'Pc', prototype: 990001, flags: [], location: [2, 2], offset: [0, 0] }, Critter: {} }
  const game: any = {
      events,
      options: { headless: true },
      assetLoader: {
        async loadJsonFile() {
          return structuredClone(document)
        },
      },
    },
    manager = new api.Manager(game)
  await manager.loadPrototype('990001', 'owned-pc-prototype')
  const player = await manager.newEntity('0', { Base: { prototype: 990001 } }),
    map: any = { id: 'Owned', entityManager: manager }
  const world = { entityManager: manager, events, maps: new Map([['Owned', map]]) }
  game.world = world
  map.world = world
  player.map = map
  player.sourcePath = '16086.json'
  const client = Object.create(api.ClientEngine.prototype),
    calls: any[] = [],
    notices: any[] = []
  const owned = held ? [gear(), potion(7, true)] : [gear()],
    stored = held ? [key()] : [key(), potion()]
  Object.assign(client, {
    gameEngine: game,
    world,
    map,
    player,
    ready: true,
    stopped: false,
    mapGeneration: 1,
    inventoryEpoch: 0,
    ownershipRevision: 0,
    groundVisualReady: Promise.resolve(),
    authorityState: {
      revision: 4,
      mutationRevision: 4,
      scriptEpoch: 1,
      mapEpoch: 1,
      mapId: 'Owned',
      actors: [{ id: '0', location: [2, 2] }],
      doors: [],
      containers: [{ id: 'box', kind: 'container', label: 'Box', location: [2, 3], locked: false }],
    },
    invalidateConversation() {},
  })
  client.inventoryState = client.readPrivateInventory(inventory(owned), 4)
  client.interactionState = {
    targetId: 'box',
    kind: 'container',
    label: 'Box',
    status: 'completed',
    inspected: true,
    canTake: true,
    canPut: true,
    revision: 4,
    items: api.privateItems(wire(stored)),
  }
  let refreshes = 0,
    implementation: (...args: any[]) => Promise<any> = async () => {
      throw Error('Missing controlled ACK')
    }
  client.authority = {
    nextId: 11,
    take: (...args: any[]) => {
      calls.push(['take', ...args])
      return implementation('take', ...args)
    },
    put: (...args: any[]) => {
      calls.push(['put', ...args])
      return implementation('put', ...args)
    },
    takeAll: (...args: any[]) => {
      calls.push(['take-all', ...args])
      return implementation('take-all', ...args)
    },
    pickup: (...args: any[]) => {
      calls.push(['pickup', ...args])
      return implementation('pickup', ...args)
    },
    drop: (...args: any[]) => {
      calls.push(['drop', ...args])
      return implementation('drop', ...args)
    },
    async inventory() {
      refreshes++
      return {
        status: 'completed',
        revision: client.authorityState.revision,
        result: { kind: 'inventory', ...inventory(owned) },
      }
    },
  }
  events.on('Player:InventoryUpdated', value => notices.push(['inventory', value]))
  events.on('Player:InteractionUpdated', value => notices.push(['container', value]))
  t.after(() => {
    client.stopped = true
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
    events.removeAllListeners()
  })
  const response = (action: 'take' | 'put', items: any[], actorItems: any[], itemId = 'source-potion') => ({
    id: 11,
    actorId: '0',
    status: 'completed',
    revision: 5,
    result: { kind: action, itemId, targetId: 'box', items: wire(items), inventory: inventory(actorItems) },
  })
  return {
    client,
    calls,
    notices,
    player,
    manager,
    response,
    get refreshes() {
      return refreshes
    },
    use(fn: typeof implementation) {
      implementation = fn
    },
    publish() {
      client.authorityState = { ...client.authorityState, revision: 5, mutationRevision: 5 }
    },
  }
}
/** Exercise real completion correlation while unrelated renderer services are
 * controlled. The player and the private inventory parser remain genuine. */
function applyTransferCompletion(
  f: Awaited<ReturnType<typeof fixture>>,
  revision: number,
  action: 'take' | 'put',
  commandId = 11,
) {
  const client = f.client,
    observe = () => ({ observe() {} })
  Object.assign(client, {
    scriptEpoch: 1,
    synchronizePositionPresentation() {},
    prepareAuthorityNpcProjection() {
      return { combat: undefined, combatEntities: new Map(), npcs: [], npcEntities: new Map() }
    },
    commitAuthorityWorldProjection() {},
    applyAuthorityDoors() {},
    applyAuthorityContainers() {},
    applyAuthorityGroundItems() {},
    reconcileNativeItemSprites() {},
    queueNativeItemVisuals() {},
    reconcileNativeContainerSprites() {},
    queueNativeContainerVisuals() {},
    applyCombatProjection() {},
    applyNpcPoses() {},
    reconcileManagedNpcSprites() {},
    getConversationSession: observe,
    getCharacterSession: observe,
    publishPauseState() {},
    queueAuthorityAnimation() {},
    updateAuthorityPresentation() {},
    reconcileCheckpoint() {},
    reconcilePause() {},
    applyObjectLightProjection() {},
    applyScriptEyeCandyProjection() {},
    completePositionRendererContext() {},
  })
  client.map.moveEntity = () => {}
  client.applyCurrentAuthoritySnapshot({
    ...client.authorityState,
    revision,
    mutationRevision: revision,
    itemLifecycle: { objects: [] },
    nativeItems: { version: 1, templates: [], objects: [] },
    groundItems: [],
    actors: [
      {
        id: '0',
        location: [2, 2],
        movement: null,
        lastCommand: { id: commandId, type: action, status: 'completed', result: { kind: action } },
      },
    ],
  })
}
async function until(check: () => boolean) {
  for (let i = 0; i < 50 && !check(); i++) await Promise.resolve()
  assert.equal(check(), true, 'controlled transfer reached its next asynchronous boundary')
}

test('private Food transfer is exact, detached and independent of Use, Drop, weight or the Food type', () => {
  const raw = potion(),
    row = api.privateItems([raw])[0]
  raw.transfer.profile = 'changed'
  assert.equal(row.transfer.profile, 'original-potion-transfer-v1')
  assert.equal(Object.isFrozen(row.transfer), true)
  assert.equal(api.isPrivateItemTransferable(row), true)
  assert.equal(row.use, undefined)
  assert.equal(row.canDrop, undefined)
  const { transfer: _, ...unadmitted } = potion()
  assert.equal(
    api.isPrivateItemTransferable(
      api.privateItems([{ ...unadmitted, use: { profile: 'original-potion-use-v1' }, canDrop: true }])[0],
    ),
    false,
  )
  assert.equal(api.supportsPrivateItemTakeAll([row, key()]), false)
  assert.equal(api.supportsPrivateItemTakeAll([gear(), key()]), true)
})
test('transfer parser rejects forged profiles, non-Food, quantity and equipment without observing capability getters', () => {
  let reads = 0
  const getter = {
    get profile() {
      reads++
      return 'original-potion-transfer-v1'
    },
  }
  const proxy = new Proxy(
    { profile: 'original-potion-transfer-v1' },
    {
      get() {
        reads++
        throw Error('must not read')
      },
    },
  )
  for (const transfer of [
    undefined,
    null,
    {},
    { profile: 'other' },
    { profile: 'original-potion-transfer-v1', amount: 20 },
    getter,
    proxy,
  ])
    assert.throws(() => api.privateItems([{ ...potion(), transfer }]), /private/)
  for (const extra of [
    { type: 'Generic' },
    { quantity: 1 },
    { equipSlots: ['weapon'] },
    { equippedSlot: 'weapon' },
    { weightProfile: 'original-starting-armor-v1' },
  ])
    assert.throws(() => api.privateItems([{ ...potion(), ...extra }]), /private/)
  const inherited = potion()
  delete inherited.transfer
  Object.setPrototypeOf(inherited, {
    get transfer() {
      reads++
      throw Error('must not read')
    },
  })
  assert.throws(() => api.privateItems([inherited]), /private/)
  assert.equal(reads, 0)
})
test('actual Engine Take validates the Food capability, held actions, source compaction and native list append', async t => {
  const f = await fixture(t),
    before = f.client.inventoryState.items,
    allocation = f.manager.captureEntityAllocation(f.player),
    pending = deferred()
  f.use(() => pending.promise)
  const taking = f.client.takeItem('box', 'source-potion')
  assert.deepEqual(f.calls, [['take', '0', 'box', 'source-potion', 4]])
  assert.equal(f.client.inventoryState.items === before, true)
  f.publish()
  pending.resolve(f.response('take', [key(0)], [gear(0), potion(1, true)]))
  const result = await taking
  assert.equal(
    result.result.inventory.items.find(row => row.id === 'source-potion').slot,
    1,
    'native owner list appends independently of the grid cell',
  )
  assert.equal(
    f.client.inventoryState.items.find(row => row.id === 'source-potion').use.profile,
    'original-potion-use-v1',
  )
  assert.equal(f.client.inventoryState.items.find(row => row.id === 'source-potion').canDrop, true)
  assert.deepEqual(f.client.interactionState.items, [key(0)])
  assert.equal(f.client.interactionState.canPut, true)
  assert.equal(allocation.isCurrent(), true)
  assert.equal(f.refreshes, 0)
  assert.equal(f.client.transferRequest, null)
})
test('actual Engine Put permits holder annotations and dense holder slots to change while every other field remains exact', async t => {
  const f = await fixture(t, true),
    before = f.client.inventoryState.items,
    pending = deferred()
  f.use(() => pending.promise)
  const putting = f.client.putItem('box', 'source-potion')
  assert.equal(f.client.inventoryState.items === before, true)
  assert.deepEqual(f.calls, [['put', '0', 'box', 'source-potion', 4]])
  f.publish()
  pending.resolve(f.response('put', [key(0), potion(1)], [gear(0)]))
  await putting
  const stored = f.client.interactionState.items.find(row => row.id === 'source-potion')
  assert.equal(stored.use, undefined)
  assert.equal(stored.canDrop, undefined)
  assert.equal(stored.transfer.profile, 'original-potion-transfer-v1')
  assert.deepEqual(f.client.inventoryState.items, [gear(0)])
  assert.equal(f.refreshes, 0)
})
test('an admitted Food whose current Use attachment is disabled can still be taken without inventing Use or Drop', async t => {
  const f = await fixture(t)
  f.use(async () => {
    f.publish()
    return f.response('take', [key(0)], [gear(0), potion(1)])
  })
  await f.client.takeItem('box', 'source-potion')
  const held = f.client.inventoryState.items.find(row => row.id === 'source-potion')
  assert.equal(held.transfer.profile, 'original-potion-transfer-v1')
  assert.equal(held.use, undefined)
  assert.equal(held.canDrop, undefined)
})
test('Food Take and Put without a private transfer capability reject before any RPC', async t => {
  for (const held of [false, true]) {
    const f = await fixture(t, held),
      rows = held ? f.client.inventoryState.items : f.client.interactionState.items
    delete rows.find(row => row.id === 'source-potion').transfer
    await assert.rejects(
      held ? f.client.putItem('box', 'source-potion') : f.client.takeItem('box', 'source-potion'),
      error => hasCode(error, 'UNSUPPORTED_ITEM'),
    )
    assert.equal(f.calls.length, 0)
    assert.equal(f.refreshes, 0)
  }
})
test('take-all containing any Food rejects before RPC and never silently selects the other supported rows', async t => {
  for (const admitted of [false, true]) {
    const f = await fixture(t)
    if (!admitted) delete f.client.interactionState.items.find(row => row.id === 'source-potion').transfer
    await assert.rejects(f.client.takeAllItems('box'), error => hasCode(error, 'UNSUPPORTED_ITEM'))
    assert.equal(f.calls.length, 0)
    assert.equal(f.refreshes, 0)
    assert.deepEqual(f.client.inventoryState.items, [gear()])
  }
})
test('moved Food transfer identity and immutable metadata cannot change while holder action annotations do', async t => {
  for (const kind of ['transfer', 'label', 'prototype', 'weight', 'unrelated']) {
    const f = await fixture(t),
      moved = potion(1, true),
      owned = gear(0)
    if (kind === 'transfer') delete moved.transfer
    if (kind === 'label') moved.label = 'different source'
    if (kind === 'prototype') moved.prototypeId++
    if (kind === 'weight') moved.weight++
    if (kind === 'unrelated') owned.label = 'mutated unrelated row'
    f.use(async () => {
      f.publish()
      return f.response('take', [key(0)], [owned, moved])
    })
    await assert.rejects(f.client.takeItem('box', 'source-potion'), /inconsistent item ownership/)
    assert.equal(f.calls.length, 1)
    assert.equal(f.refreshes, 1)
    assert.equal(
      f.client.inventoryState.items.some(row => row.id === 'source-potion'),
      false,
    )
  }
})
test('container Food cannot carry held-only Use or Drop on either side of the transfer', async t => {
  const source = await fixture(t)
  source.client.interactionState.items.find(row => row.id === 'source-potion').canDrop = true
  await assert.rejects(source.client.takeItem('box', 'source-potion'), /held-only/)
  assert.equal(source.calls.length, 0)
  const target = await fixture(t, true)
  target.use(async () => {
    target.publish()
    return target.response('put', [key(), potion(23, true)], [gear()])
  })
  await assert.rejects(target.client.putItem('box', 'source-potion'), /held-only/)
  assert.equal(target.calls.length, 1)
  assert.equal(target.refreshes, 1)
})
test('native Food removal compacts sparse survivor slots while preserving all source metadata in both directions', async t => {
  const extra = { ...gear(27), id: 'another-gear' }
  const take = await fixture(t)
  take.client.interactionState.items = api.privateItems(wire([key(), extra, potion()]))
  take.use(async () => {
    take.publish()
    return take.response('take', [key(0), { ...extra, slot: 1 }], [gear(0), potion(1, true)])
  })
  await take.client.takeItem('box', 'source-potion')
  assert.deepEqual(
    take.client.interactionState.items.map(row => [row.id, row.slot]),
    [
      ['container-key', 0],
      ['another-gear', 1],
    ],
  )
  const put = await fixture(t, true),
    anotherPotion = { ...potion(13, true), id: 'another-potion' }
  put.client.inventoryState = put.client.readPrivateInventory(inventory([potion(7, true), anotherPotion, gear(23)]), 4)
  put.use(async () => {
    put.publish()
    return put.response('put', [key(0), potion(1)], [{ ...anotherPotion, slot: 0 }, gear(1)])
  })
  await put.client.putItem('box', 'source-potion')
  assert.deepEqual(
    put.client.inventoryState.items.map(row => [row.id, row.slot]),
    [
      ['another-potion', 0],
      ['owned-gear', 1],
    ],
  )
  assert.equal(
    put.client.inventoryState.items[0].use.profile,
    'original-potion-use-v1',
    'surviving holder annotations remain exact',
  )
})
test('native Food compaction rejects stale slots, noncanonical wire, changed survivor IDs and nonappend destination slots', async t => {
  for (const fault of ['sparse', 'wire', 'metadata', 'identity', 'destination']) {
    const f = await fixture(t),
      extra = { ...gear(27), id: 'another-gear' }
    f.client.interactionState.items = api.privateItems(wire([key(), extra, potion()]))
    let survivors = [key(0), { ...extra, slot: 1 }],
      moved = potion(1, true)
    if (fault === 'sparse') survivors = [key(), extra]
    if (fault === 'metadata') survivors[0].label = 'changed unrelated key'
    if (fault === 'identity') survivors[0].id = 'unannounced-item'
    if (fault === 'destination') moved.slot = 7
    const receipt = f.response('take', survivors, [gear(0), moved])
    if (fault === 'wire') receipt.result.items.reverse()
    f.use(async () => {
      f.publish()
      return receipt
    })
    await assert.rejects(f.client.takeItem('box', 'source-potion'), /inconsistent item ownership/)
    assert.equal(f.calls.length, 1)
    assert.equal(f.refreshes, 1)
  }
})
test('native Food entering a sparse holder first compacts every existing row then appends independently of grid coordinates', async t => {
  const armory = [1, 3, 5, 7].map((slot, i) => ({ ...gear(slot), id: `armory-${i}`, label: `Gear ${i}` }))
  const put = await fixture(t, true)
  put.client.interactionState.items = api.privateItems(armory)
  put.use(async () => {
    put.publish()
    return put.response('put', [...armory.map((row, slot) => ({ ...row, slot })), potion(4)], [gear(0)])
  })
  await put.client.putItem('box', 'source-potion')
  assert.deepEqual(
    put.client.interactionState.items.map(row => [row.id, row.slot]),
    [
      ['armory-0', 0],
      ['armory-1', 1],
      ['armory-2', 2],
      ['armory-3', 3],
      ['source-potion', 4],
    ],
  )
  assert.equal(put.refreshes, 0)
  const take = await fixture(t)
  take.client.interactionState.items = api.privateItems(wire([...armory, potion(4)]))
  take.client.inventoryState = take.client.readPrivateInventory(inventory([gear(23)]), 4)
  take.use(async () => {
    take.publish()
    return take.response(
      'take',
      armory.map((row, slot) => ({ ...row, slot })),
      [gear(0), potion(1, true)],
    )
  })
  await take.client.takeItem('box', 'source-potion')
  assert.deepEqual(
    take.client.inventoryState.items.map(row => [row.id, row.slot]),
    [
      ['owned-gear', 0],
      ['source-potion', 1],
    ],
  )
  assert.deepEqual(
    take.client.interactionState.items.map(row => [row.id, row.slot]),
    armory.map((row, slot) => [row.id, slot]),
  )
  assert.equal(take.refreshes, 0)
})
test('native destination normalization rejects sparse slots, unsorted ACK rows, wrong append index and changed unrelated metadata', async t => {
  for (const fault of ['sparse', 'order', 'slot', 'metadata']) {
    const f = await fixture(t, true),
      armory = [1, 3, 5, 7].map((slot, i) => ({ ...gear(slot), id: `armory-${i}` }))
    f.client.interactionState.items = api.privateItems(armory)
    const receipt = f.response(
      'put',
      [
        ...(fault === 'sparse' ? armory : armory.map((row, slot) => ({ ...row, slot }))),
        potion(fault === 'slot' ? 9 : 4),
      ],
      [gear(0)],
    )
    if (fault === 'order') receipt.result.items.reverse()
    if (fault === 'metadata') receipt.result.items.find(row => row.id === 'armory-0').label = 'changed source gear'
    f.use(async () => {
      f.publish()
      return receipt
    })
    await assert.rejects(f.client.putItem('box', 'source-potion'), /inconsistent item ownership/)
    assert.equal(f.calls.length, 1)
    assert.equal(f.refreshes, 1)
  }
})
test('Take, Put and Drop accept the server raw-owner survivor permutation that a sorted private wire cannot reveal', async t => {
  for (const action of ['take', 'put', 'drop'] as const) {
    const f = await fixture(t, action !== 'take'),
      held = action !== 'take'
    // Actual raw owner array: [gear(slot7), selectedFood(slot1), otherFood(slot2)].
    // The old private view is sorted to [selectedFood, otherFood, gear]. Native
    // removal traverses the raw array, so its compact survivors are [gear0, other1].
    const survivingGear = { ...gear(7), id: 'surviving-gear' },
      other = { ...potion(2, held), id: 'other-food' }
    const source = wire([survivingGear, potion(1, held), other]),
      survivors = [
        { ...survivingGear, slot: 0 },
        { ...other, slot: 1 },
      ]
    if (action === 'take') f.client.interactionState.items = api.privateItems(source)
    else f.client.inventoryState = f.client.readPrivateInventory(inventory(source), 4)
    f.use(async () => {
      f.publish()
      if (action === 'take') return f.response('take', survivors, [gear(0), potion(1, true)])
      if (action === 'put') return f.response('put', [key(0), potion(1)], survivors)
      return {
        id: 11,
        actorId: '0',
        status: 'completed',
        revision: 5,
        result: {
          kind: 'drop',
          itemId: 'source-potion',
          inventory: inventory(survivors),
          ground: {
            id: 'source-potion',
            kind: 'ground',
            label: potion().label,
            type: 'Food',
            prototypeId: 10125,
            location: [2, 2],
            mapId: 'Owned',
          },
        },
      }
    })
    if (action === 'take') await f.client.takeItem('box', 'source-potion')
    else if (action === 'put') await f.client.putItem('box', 'source-potion')
    else await f.client.dropItem('source-potion')
    const after = action === 'take' ? f.client.interactionState.items : f.client.inventoryState.items
    assert.deepEqual(
      after.map(row => [row.id, row.slot]),
      [
        ['surviving-gear', 0],
        ['other-food', 1],
      ],
    )
    assert.equal(after[1].use?.profile, held ? 'original-potion-use-v1' : undefined)
    assert.equal(f.refreshes, 0)
    assert.equal(f.calls.length, 1)
  }
})
test('actual Engine Food Drop admits only exact native survivor compaction and never another row mutation', async t => {
  for (const fault of ['none', 'sparse', 'metadata', 'identity', 'wire']) {
    const f = await fixture(t, true),
      another = { ...potion(13, true), id: 'another-potion' }
    f.client.inventoryState = f.client.readPrivateInventory(inventory([potion(7, true), another, gear(23)]), 4)
    let survivors = [{ ...another, slot: 0 }, gear(1)]
    if (fault === 'sparse') survivors = [another, gear(23)]
    if (fault === 'metadata') survivors[0].label = 'changed surviving potion'
    if (fault === 'identity') survivors[0].id = 'unannounced-item'
    const receipt = {
      id: 11,
      actorId: '0',
      status: 'completed',
      revision: 5,
      result: {
        kind: 'drop',
        itemId: 'source-potion',
        inventory: inventory(survivors),
        ground: {
          id: 'source-potion',
          kind: 'ground',
          label: potion().label,
          type: 'Food',
          prototypeId: 10125,
          location: [2, 2],
          mapId: 'Owned',
        },
      },
    }
    if (fault === 'wire') receipt.result.inventory.items.reverse()
    f.use(async () => {
      f.publish()
      return receipt
    })
    if (fault === 'none') {
      await f.client.dropItem('source-potion')
      assert.deepEqual(
        f.client.inventoryState.items.map(row => [row.id, row.slot]),
        [
          ['another-potion', 0],
          ['owned-gear', 1],
        ],
      )
      assert.equal(f.client.inventoryState.items[0].use.profile, 'original-potion-use-v1')
      assert.equal(f.refreshes, 0)
    } else {
      await assert.rejects(f.client.dropItem('source-potion'), /inconsistent ground ownership/)
      assert.equal(f.refreshes, 1)
    }
    assert.deepEqual(f.calls, [['drop', '0', 'source-potion', 4]])
  }
})
test('Generic Take and Put compact a source holder containing admitted Food without normalizing an unrelated legacy destination', async t => {
  for (const taking of [true, false]) {
    const f = await fixture(t, !taking),
      selected = { ...gear(7), id: 'selected-gear' },
      survivor = potion(1, !taking)
    if (taking) f.client.interactionState.items = api.privateItems(wire([selected, survivor]))
    else f.client.inventoryState = f.client.readPrivateInventory(inventory([selected, survivor]), 4)
    f.use(async () => {
      f.publish()
      return taking
        ? f.response('take', [{ ...survivor, slot: 0 }], [{ ...selected, slot: 0 }, gear()], selected.id)
        : f.response('put', [{ ...selected, slot: 0 }, key()], [{ ...survivor, slot: 0 }], selected.id)
    })
    if (taking) await f.client.takeItem('box', selected.id)
    else await f.client.putItem('box', selected.id)
    const sourceAfter = taking ? f.client.interactionState.items : f.client.inventoryState.items
    const destinationAfter = taking ? f.client.inventoryState.items : f.client.interactionState.items
    assert.deepEqual(
      sourceAfter.map(row => [row.id, row.slot]),
      [['source-potion', 0]],
    )
    assert.equal(
      destinationAfter.find(row => row.id === (taking ? 'owned-gear' : 'container-key')).slot,
      taking ? 2 : 11,
    )
    assert.equal(f.refreshes, 0)
    assert.equal(f.calls.length, 1)
  }
})
test('Generic transfers into an admitted Food holder normalize all existing slots and append once', async t => {
  for (const taking of [true, false]) {
    const f = await fixture(t),
      selected = { ...gear(7), id: 'selected-gear' },
      food = potion(7, taking),
      existing = key(11)
    if (taking) {
      f.client.interactionState.items = api.privateItems([selected])
      f.client.inventoryState = f.client.readPrivateInventory(inventory([food, existing]), 4)
    } else {
      f.client.inventoryState = f.client.readPrivateInventory(inventory([selected]), 4)
      f.client.interactionState.items = api.privateItems(wire([food, existing]))
    }
    const dense = [
      { ...existing, slot: 0 },
      { ...food, slot: 1 },
      { ...selected, slot: 2 },
    ]
    f.use(async () => {
      f.publish()
      return f.response(taking ? 'take' : 'put', taking ? [] : dense, taking ? dense : [], selected.id)
    })
    if (taking) await f.client.takeItem('box', selected.id)
    else await f.client.putItem('box', selected.id)
    const after = taking ? f.client.inventoryState.items : f.client.interactionState.items
    assert.deepEqual(
      after.map(row => [row.id, row.slot]),
      [
        ['container-key', 0],
        ['source-potion', 1],
        ['selected-gear', 2],
      ],
    )
    assert.equal(after[1].use?.profile, taking ? 'original-potion-use-v1' : undefined)
    assert.equal(f.refreshes, 0)
  }
})
test('Take All appends its canonical Generic selection after normalizing a holder already containing admitted Food', async t => {
  const f = await fixture(t),
    selected = [
      { ...gear(3), id: 'first-gear' },
      { ...gear(9), id: 'second-gear' },
    ]
  f.client.interactionState.items = api.privateItems(selected)
  f.client.inventoryState = f.client.readPrivateInventory(inventory([potion(7, true), key(11)]), 4)
  const after = [key(0), potion(1, true), { ...selected[0], slot: 2 }, { ...selected[1], slot: 3 }]
  f.use(async () => {
    f.publish()
    return {
      id: 11,
      actorId: '0',
      status: 'completed',
      revision: 5,
      result: {
        kind: 'take-all',
        targetId: 'box',
        itemIds: selected.map(row => row.id),
        items: [],
        inventory: inventory(after),
      },
    }
  })
  await f.client.takeAllItems('box')
  assert.deepEqual(
    f.client.inventoryState.items.map(row => [row.id, row.slot]),
    after.map(row => [row.id, row.slot]),
  )
  assert.deepEqual(f.calls, [['take-all', '0', 'box', 4]])
  assert.equal(f.refreshes, 0)
})
test('Food type without the transfer capability cannot normalize a Generic transfer, and unrelated survivor data stays exact', async t => {
  for (const fault of ['unadmitted', 'capability', 'actions', 'metadata', 'identity', 'sparse', 'wire']) {
    const f = await fixture(t, true),
      selected = gear(7),
      beforeFood = potion(1, true)
    if (fault === 'unadmitted') delete beforeFood.transfer
    f.client.inventoryState = f.client.readPrivateInventory(inventory([beforeFood, selected]), 4)
    const survivor = { ...beforeFood, slot: 0 }
    if (fault === 'capability') delete survivor.transfer
    if (fault === 'actions') delete survivor.use
    if (fault === 'metadata') survivor.weight++
    if (fault === 'identity') survivor.id = 'unannounced-food'
    if (fault === 'sparse') survivor.slot = 4
    const receipt = f.response('put', [gear(0), key()], [survivor], selected.id)
    if (fault === 'wire') {
      const extra = { ...key(11), id: 'surviving-key' }
      f.client.inventoryState = f.client.readPrivateInventory(inventory([beforeFood, selected, extra]), 4)
      receipt.result.inventory = inventory([survivor, { ...extra, slot: 1 }])
      receipt.result.inventory.items.reverse()
    }
    f.use(async () => {
      f.publish()
      return receipt
    })
    await assert.rejects(f.client.putItem('box', selected.id), /inconsistent item ownership/)
    assert.equal(f.calls.length, 1)
    assert.equal(f.refreshes, 1)
  }
})
test('Generic ground Pickup and Drop normalize only a holder carrying an existing private Food transfer capability', async t => {
  for (const action of ['pickup', 'drop'] as const) {
    const f = await fixture(t),
      selected = { ...gear(7), id: 'ground-gear', canDrop: true },
      food = potion(1, true)
    const ground = {
      id: selected.id,
      kind: 'ground',
      label: selected.label,
      type: 'Generic',
      prototypeId: selected.prototypeId,
      location: [2, 2],
      mapId: 'Owned',
    }
    f.client.inventoryState = f.client.readPrivateInventory(
      inventory(action === 'pickup' ? [food, key(11)] : [selected, food, key(11)]),
      4,
    )
    if (action === 'pickup') {
      f.client.authorityState.groundItems = [ground]
      f.client.authority.use = async () => ({
        id: 10,
        status: 'completed',
        revision: 4,
        path: [[2, 2]],
        result: { kind: 'ground', targetId: selected.id },
      })
    }
    const after = [key(0), { ...food, slot: 1 }, ...(action === 'pickup' ? [{ ...selected, slot: 2 }] : [])]
    f.use(async () => {
      f.publish()
      return {
        id: 11,
        actorId: '0',
        status: 'completed',
        revision: 5,
        result: {
          kind: action,
          [action === 'pickup' ? 'targetId' : 'itemId']: selected.id,
          inventory: inventory(after),
          ...(action === 'drop' ? { ground } : {}),
        },
      }
    })
    if (action === 'pickup') await f.client.pickupGroundItem(selected.id)
    else await f.client.dropItem(selected.id)
    assert.deepEqual(
      f.client.inventoryState.items.map(row => [row.id, row.slot]),
      after.map(row => [row.id, row.slot]),
    )
    assert.equal(f.client.groundState.status, 'completed')
    assert.equal(f.refreshes, 0)
  }
})
test('actual Generic transfer completion owns only its first commit invalidation while Food list slots change', async t => {
  for (const laterMutation of [false, true]) {
    const f = await fixture(t, true),
      selected = gear(7),
      ack = deferred()
    f.client.inventoryState = f.client.readPrivateInventory(inventory([selected, potion(1, true)]), 4)
    f.use(() => ack.promise)
    const pending = f.client.putItem('box', selected.id),
      outcome = laterMutation ? assert.rejects(pending, /superseded/) : pending
    applyTransferCompletion(f, 5, 'put')
    for (let i = 0; i < 2; i++)
      f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 5 })
    assert.equal(f.client.inventoryEpoch, 0)
    assert.equal(f.refreshes, 0)
    if (laterMutation) {
      applyTransferCompletion(f, 6, 'put')
      f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 6 })
      await until(() => f.client.inventoryState.status === 'ready' && f.client.inventoryState.revision === 6)
    }
    ack.resolve(f.response('put', [gear(0), key()], [potion(0, true)], selected.id))
    await outcome
    assert.equal(f.client.transferRequest, null)
    assert.equal(f.refreshes, laterMutation ? 1 : 0)
    if (!laterMutation)
      assert.deepEqual(
        f.client.inventoryState.items.map(row => [row.id, row.slot]),
        [['source-potion', 0]],
      )
  }
})
test('stale inspection is rejected before RPC, and a late ACK after epoch or map replacement cannot publish success', async t => {
  const stale = await fixture(t)
  stale.client.interactionState.revision = 3
  await assert.rejects(stale.client.takeItem('box', 'source-potion'), error => hasCode(error, 'STALE_REVISION'))
  assert.equal(stale.calls.length, 0)
  for (const change of ['epoch', 'map', 'stop']) {
    const f = await fixture(t),
      pending = deferred()
    f.use(() => pending.promise)
    const taking = f.client.takeItem('box', 'source-potion'),
      rejected = assert.rejects(taking, /superseded|stopped/)
    if (change === 'epoch') f.client.inventoryEpoch++
    if (change === 'map') f.client.mapGeneration++
    if (change === 'stop') f.client.stopped = true
    const seen = f.notices.length
    pending.resolve(f.response('take', [key()], [gear(), potion(7, true)]))
    await rejected
    assert.equal(
      f.notices
        .slice(seen)
        .some(
          ([kind, value]) =>
            (kind === 'container' && value.status === 'completed') ||
            (kind === 'inventory' && value.items.some(row => row.id === 'source-potion')),
        ),
      false,
    )
    assert.equal(f.calls.length, 1)
    assert.equal(f.client.transferRequest, null)
  }
})
