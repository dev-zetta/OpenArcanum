// SPDX-License-Identifier: GPL-3.0-or-later
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents: `export * from './client/PrivateInventory';
    export * from './shared/AuthorityProtocol';
    export * from './server/authority/OriginalNewspaperReading';
    export * from './client/PrivateInventoryTypes';
    export {default as ClientEngine} from './client/ClientEngine';
    export {default as AuthorityClient} from './client/network/AuthorityClient';
    export {default as Manager} from './shared/entity/Manager';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'item-use-client.ts',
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

const newspaper = () => ({
  id: 'private-newspaper',
  slot: 0,
  label: 'Owned newspaper',
  type: 'Written',
  prototypeId: 14084,
  weight: 1,
  transfer: { profile: 'original-item-transfer-v1' },
  use: { profile: 'original-newspaper-use-v1', targetIds: ['0'] },
})
const newspaperDocument = () =>
  api.readOriginalNewspaper(
    new Map([
      [0, 'Extra'],
      [1, 'Owned paper'],
      [1000, '490c Headline'],
      [1001, '483l Body'],
    ]),
    1000,
    'tarantian',
  )
const schematic = () => ({
  ...newspaper(),
  id: 'private-schematic',
  prototypeId: 14093,
  use: { profile: 'original-schematic-use-v1', targetIds: ['0'] },
})
const schematicView = () => ({
  kind: 'schematics',
  supported: true,
  rows: [
    {
      id: 4000,
      label: 'Found recipe',
      description: '',
      kind: 'found',
      discipline: 6,
      degree: null,
      supported: false,
      canCraft: false,
      reason: 'Item family in development.',
      components: [],
      product: '',
      quantity: 1,
    },
  ],
})
test('schematic reading is Written-only and accepts owner knowledge and consumption in one private ACK', async t => {
  const f = await fixture(t),
    source = schematic()
  f.client.inventoryState = f.client.readPrivateInventory(inventory([source]), 4)
  assert.equal(api.isPrivateReadAction(f.client.inventoryState.items[0].use), true)
  assert.throws(() => api.privateItems([{ ...source, type: 'Generic' }]))
  assert.throws(() => api.privateItems([{ ...source, use: { ...source.use, targetIds: ['0', 'npc'] } }]))
  const response: any = f.completed(inventory([]), source.id, 'run')
  response.result.targetId = '0'
  response.result.schematic = { schematicId: 4000, learned: true }
  response.result.schematics = schematicView()
  f.setUse(async () => response)
  await f.client.useInventoryItem(source.id, '0')
  assert.equal(f.client.inventoryState.items.length, 0)
  assert.equal(f.client.schematicState.view.rows[0].discipline, 6)
  assert.equal(f.client.inventoryState.message, 'Schematic learned.')
  assert.equal(f.client.writtenReading ?? null, null)
})
test('SkipDefault schematic use keeps its item and does not fabricate knowledge', async t => {
  const f = await fixture(t),
    source = schematic()
  f.client.inventoryState = f.client.readPrivateInventory(inventory([source]), 4)
  const response: any = f.completed(inventory([source]), source.id, 'skip')
  response.result.targetId = '0'
  response.result.schematic = null
  response.result.schematics = { kind: 'schematics', supported: true, rows: [] }
  f.setUse(async () => response)
  await f.client.useInventoryItem(source.id, '0')
  assert.equal(f.client.inventoryState.items.length, 1)
  assert.equal(f.client.schematicState.view.rows.length, 0)
})
test('a lost schematic Use acknowledgement refreshes inventory and knowledge without repeating Use', async t => {
  const f = await fixture(t),
    source = schematic()
  let reads = 0
  f.client.inventoryState = f.client.readPrivateInventory(inventory([source]), 4)
  f.setInventory(inventory([]))
  f.client.authority.schematics = async () => ({
    ok: true,
    version: api.AUTHORITY_PROTOCOL_VERSION,
    id: f.client.authority.nextId++,
    actorId: '0',
    status: 'completed',
    revision: 5,
    result: (reads++, schematicView()),
  })
  f.setUse(async () => {
    f.client.authorityState.revision = f.client.authorityState.mutationRevision = 5
    throw Error('Schematic ACK lost')
  })
  await assert.rejects(f.client.useInventoryItem(source.id, '0'), /Schematic ACK lost/)
  assert.equal(f.calls.length, 1)
  assert.equal(f.reads, 1)
  assert.equal(reads, 1)
  assert.equal(f.client.inventoryState.items.length, 0)
  assert.equal(f.client.schematicState.view.rows[0].id, 4000)
})
test('newspaper capabilities are Written-only, self-targeted and separate from item spells', () => {
  const row = api.privateItems([newspaper()])[0]
  assert.equal(api.hasPrivateItemUse(row), true)
  assert.equal(api.privateItemUseAllowsTarget(row, [{ id: '0', label: 'You' }], '0'), true)
  for (const value of [
    { ...newspaper(), type: 'Food' },
    { ...newspaper(), use: { profile: 'original-newspaper-use-v1', targetIds: [] } },
    { ...newspaper(), use: { profile: 'original-newspaper-use-v1', targetIds: ['0', 'npc'] } },
  ])
    assert.throws(() => api.privateItems([value]))
})
test('newspaper RunDefault opens only from the completed private ACK and toggles an existing reader', async t => {
  const f = await fixture(t),
    ack = deferred(),
    events: any[] = []
  f.client.events.on('Player:NewspaperUpdated', (value: any) => events.push(value))
  f.client.inventoryState = f.client.readPrivateInventory(inventory([newspaper()]), 4)
  f.setUse(() => ack.promise)
  const pending = f.client.useInventoryItem('private-newspaper', '0')
  assert.equal(f.client.newspaperReading ?? null, null)
  const response: any = f.completed(inventory([newspaper()]), 'private-newspaper', 'run')
  response.result.targetId = '0'
  response.result.document = newspaperDocument()
  ack.resolve(response)
  await pending
  assert.equal(f.client.newspaperReading.document.headline.text, 'Headline')
  assert.equal(events.length, 1)
  f.client.closeNewspaper()
  assert.equal(f.client.newspaperReading, null)
  assert.equal(events.at(-1), null)
})
test('newspaper SkipDefault keeps the private reader closed', async t => {
  const f = await fixture(t)
  f.client.inventoryState = f.client.readPrivateInventory(inventory([newspaper()]), 4)
  const response: any = f.completed(inventory([newspaper()]), 'private-newspaper', 'skip')
  response.result.targetId = '0'
  response.result.document = null
  f.setUse(async () => response)
  await f.client.useInventoryItem('private-newspaper', '0')
  assert.equal(f.client.newspaperReading ?? null, null)
})
test('a delayed newspaper acknowledgement cannot open after its world epoch is revoked', async t => {
  const f = await fixture(t),
    ack = deferred()
  f.client.inventoryState = f.client.readPrivateInventory(inventory([newspaper()]), 4)
  f.setUse(() => ack.promise)
  const pending = f.client.useInventoryItem('private-newspaper', '0')
  f.client.authorityState.scriptEpoch = 2
  f.client.revokeItemUse('Newspaper world was superseded')
  const response: any = f.completed(inventory([newspaper()]), 'private-newspaper', 'run')
  response.result.targetId = '0'
  response.result.document = newspaperDocument()
  ack.resolve(response)
  await assert.rejects(pending, /superseded/)
  assert.equal(f.client.newspaperReading ?? null, null)
})
const potion = () => ({
  id: 'private-potion',
  slot: 0,
  label: 'Healing <potion>',
  type: 'Food',
  prototypeId: 10125,
  weight: 1,
  use: { profile: 'original-potion-use-v1' },
})
const itemSpell = (targetIds: string[] = ['npc']) => ({
  id: 'private-item-spell',
  slot: 0,
  label: 'Item-spell <salve>',
  type: 'Food',
  prototypeId: 10079,
  weight: 1,
  use: { profile: 'original-item-spell-use-v1', targetIds },
})
const inventory = (
  items: { weight?: number; [key: string]: unknown }[] = [potion()],
  targets = [
    { id: '0', label: 'You' },
    { id: 'npc', label: 'Unconscious <friend>' },
  ],
) => ({
  ownerId: '16086.json',
  items,
  useTargets: targets,
  carrying: {
    supported: true,
    weight: items.reduce((total, item) => total + (item.weight ?? 0), 0),
    capacity: 100,
    encumbrance: 'none',
  },
})
const deferred = <T extends unknown = any>() => {
  let resolve!: (value: T) => void, reject!: (reason: unknown) => void
  const promise = new Promise<T>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}
const flush = () => new Promise<void>(resolve => setImmediate(resolve))
async function fixture(t: import('node:test').TestContext) {
  const events = new EventEmitter(),
    game: any = { events, options: { headless: true, standaloneMode: true } },
    manager = new api.Manager(game)
  const player = await manager.newEntity('0', {})
  player.sourcePath = '16086.json'
  const map = { id: 'Owned room' },
    world = { entityManager: manager }
  game.world = world
  player.map = map
  const client = Object.create(api.ClientEngine.prototype),
    updates: any[] = [],
    calls: any[] = []
  Object.assign(client, {
    gameEngine: game,
    world,
    map,
    player,
    ready: true,
    stopped: false,
    mapGeneration: 0,
    inventoryEpoch: 0,
    ownershipRevision: 0,
    itemUseRequest: null,
    transferRequest: null,
    inventoryRequest: null,
    mapLoading: false,
    mapActivationPending: false,
    authorityState: {
      mapId: map.id,
      mapEpoch: 1,
      scriptEpoch: 1,
      revision: 4,
      mutationRevision: 4,
      actors: [{ id: '0', location: [1, 1] }],
    },
    invalidateConversation() {},
    clearContainerInspection() {},
  })
  events.on('Player:InventoryUpdated', value => updates.push(value))
  client.inventoryState = client.readPrivateInventory(inventory(), 4)
  let readCount = 0,
    nextInventory: any = inventory([]),
    implementation: (...args: any[]) => Promise<any> = async () => completed(inventory([]))
  client.authority = {
    nextId: 11,
    useItem(...args: any[]) {
      calls.push(args)
      return implementation(...args)
    },
    async inventory(actorId: string) {
      assert.equal(actorId, '0')
      readCount++
      this.nextId++
      return {
        status: 'completed',
        revision: client.authorityState.revision,
        result: { kind: 'inventory', ...nextInventory },
      }
    },
  }
  t.after(() => {
    client.revokeItemUse('owned fixture teardown')
    client.stopped = true
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
    events.removeAllListeners()
  })
  const completed = (view: any, itemId = 'private-potion', defaultAction: 'skip' | 'run' = 'skip') => ({
    id: 11,
    actorId: '0',
    status: 'completed',
    revision: 5,
    result: { kind: 'use-item', itemId, targetId: 'npc', defaultAction, inventory: view },
  })
  const terminal = (status = 'completed', extra: any = {}) => {
    client.authorityState = {
      ...client.authorityState,
      revision: 5,
      mutationRevision: 5,
      actors: [
        {
          id: '0',
          location: [2, 1],
          lastCommand: {
            id: 11,
            type: 'use-item',
            status,
            ...(status === 'completed'
              ? { result: { kind: 'use-item' } }
              : { code: 'SOURCE_FX_UNAVAILABLE', message: 'Effect is unsupported' }),
            ...extra,
          },
        },
      ],
    }
    client.reconcileItemUse()
  }
  return {
    client,
    manager,
    player,
    updates,
    calls,
    completed,
    terminal,
    setUse(value: typeof implementation) {
      implementation = value
    },
    setInventory(value: any) {
      nextInventory = value
    },
    get reads() {
      return readCount
    },
  }
}

test('private Use capabilities and targets are detached, exact, optional and independent of Food or life assumptions', () => {
  const raw = potion(),
    targets = [
      { id: 'dead', label: 'Dead target' },
      { id: 'unconscious', label: 'Unconscious <target>' },
    ],
    items = api.privateItems([raw])
  const parsed = api.readItemUseTargets(targets, items)
  raw.use.profile = 'changed'
  targets[0]!.label = 'changed'
  assert.equal(items[0].use.profile, 'original-potion-use-v1')
  assert.equal(Object.isFrozen(items[0].use), true)
  assert.deepEqual(parsed, [
    { id: 'dead', label: 'Dead target' },
    { id: 'unconscious', label: 'Unconscious <target>' },
  ])
  assert.equal(Object.isFrozen(parsed), true)
  const food = api.privateItems([{ ...potion(), use: undefined }].map(({ use: _, ...item }) => item))
  assert.equal(food[0].use, undefined)
  assert.equal(api.readItemUseTargets(undefined, food), undefined)
  assert.deepEqual(api.readItemUseTargets([], items), [])
  assert.throws(() => api.readItemUseTargets(undefined, items), /omitted/)
})

test('private Use rejects forged profiles, missing/unknown fields, duplicate/sparse targets and accessors without invoking them', () => {
  for (const use of [undefined, null, {}, { profile: 'other' }, { profile: 'original-potion-use-v1', amount: 99 }])
    assert.throws(() => api.privateItems([{ ...potion(), use }]), /item-use/)
  const items = api.privateItems([potion()]),
    sparse = new Array(1)
  let reads = 0
  const accessor = { id: 'npc', label: 'Friend' }
  Object.defineProperty(accessor, 'label', {
    get() {
      reads++
      return 'Friend'
    },
  })
  for (const rows of [
    [{ id: 'npc', label: 'Friend', health: 1 }],
    [{ id: 'npc' }],
    [
      { id: 'npc', label: 'Friend' },
      { id: 'npc', label: 'Again' },
    ],
    sparse,
    [accessor],
    [{ id: '', label: 'Friend' }],
  ]) {
    assert.throws(() => api.readItemUseTargets(rows, items), /item-use/)
  }
  assert.equal(reads, 0)
})

test('source-admitted Food carrying has no quantity and grants no implicit Use', () => {
  const { use: _, ...raw } = potion(),
    items = api.privateItems([raw])
  assert.deepEqual(api.readCarryingState({ supported: true, weight: 1, capacity: 100, encumbrance: 'none' }, items), {
    supported: true,
    weight: 1,
    capacity: 100,
    encumbrance: 'none',
  })
  assert.equal(items[0].use, undefined)
  assert.throws(
    () =>
      api.readCarryingState(
        { supported: true, weight: 1, capacity: 100, encumbrance: 'none' },
        api.privateItems([{ ...raw, quantity: 1 }]),
      ),
    /carrying/,
  )
})

test('Use network method includes exact required item/target/revision and script epoch even without travel', async () => {
  const client = Object.create(api.AuthorityClient.prototype),
    calls: any[] = []
  client.snapshot = { scriptEpoch: 7 }
  client.command = (...args: any[]) => {
    calls.push(args)
    return Promise.resolve({})
  }
  await client.useItem('0', 'held', 'npc', 9)
  assert.deepEqual(calls, [['0', 'use-item', { itemId: 'held', targetId: 'npc', expectedRevision: 9, scriptEpoch: 7 }]])
  await assert.rejects(client.useItem('0', 'held', '', 9), /intention/)
  delete client.snapshot.scriptEpoch
  await assert.rejects(client.useItem('0', 'held', 'npc', 9), /script epoch/)
  assert.equal(calls.length, 1)
})

test('completed Use waits for its real ACK and accepts authoritative consumption without writing vitals', async t => {
  const f = await fixture(t),
    ack = deferred()
  f.setUse(() => ack.promise)
  f.client.authorityState.combat = { actors: [{ id: '0', life: 'conscious', health: 17, fatigue: 4 }] }
  const before = f.client.authorityState.combat,
    command = f.client.useInventoryItem('private-potion', 'npc')
  assert.equal(f.client.inventoryState.items.length, 1)
  assert.equal(f.client.inventoryState.status, 'pending')
  assert.equal(f.reads, 0)
  ack.resolve(f.completed(inventory([])))
  const result = await command
  assert.deepEqual(f.calls, [['0', 'private-potion', 'npc', 4]])
  assert.equal(result.items.length, 0)
  assert.equal(result.message, 'Item use completed.')
  assert.equal(f.client.authorityState.combat === before, true)
  assert.equal(before.actors[0].health, 17)
  assert.equal(f.client.transferRequest, null)
})

test('full-stat skip can preserve the item and successful hooks can change unrelated private inventory rows', async t => {
  const f = await fixture(t),
    extra = { id: 'hook-gift', slot: 2, label: 'Gift', type: 'Generic', prototypeId: 900001, weight: 0 }
  f.setUse(async () => f.completed(inventory([potion(), extra])))
  const result = await f.client.useInventoryItem('private-potion', 'npc')
  assert.deepEqual(
    result.items.map((item: any) => item.id),
    ['private-potion', 'hook-gift'],
  )
  assert.equal(f.reads, 0)
})

test('accepted approach stays pending across owner invalidation and refetches only after matching terminal snapshot', async t => {
  const f = await fixture(t)
  f.setUse(async () => ({
    id: 11,
    actorId: '0',
    status: 'accepted',
    revision: 4,
    targetId: 'npc',
    path: [
      [1, 1],
      [2, 1],
    ],
  }))
  let finished = false
  const command = f.client.useInventoryItem('private-potion', 'npc').then((value: any) => {
    finished = true
    return value
  })
  await flush()
  assert.equal(finished, false)
  assert.equal(f.reads, 0)
  assert.deepEqual(f.client.authorityLastPath, [
    [1, 1],
    [2, 1],
  ])
  f.client.authorityState.revision = 5
  f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 5 })
  assert.equal(f.client.inventoryEpoch, 0)
  assert.equal(finished, false)
  assert.equal(f.reads, 0)
  f.terminal()
  const result = await command
  assert.equal(result.items.length, 0)
  assert.equal(f.reads, 1)
  assert.equal(f.calls.length, 1)
})

test('terminal public completion before delayed accepted ACK is reconciled without losing or replaying Use', async t => {
  const f = await fixture(t),
    ack = deferred()
  f.setUse(() => ack.promise)
  const command = f.client.useInventoryItem('private-potion', 'npc')
  f.terminal()
  assert.equal(f.reads, 0)
  ack.resolve({
    id: 11,
    actorId: '0',
    status: 'accepted',
    revision: 4,
    targetId: 'npc',
    path: [
      [1, 1],
      [2, 1],
    ],
  })
  await command
  assert.equal(f.reads, 1)
  assert.equal(f.calls.length, 1)
})

test('accepted source rejection refetches once and preserves the original error instead of pretending consumption', async t => {
  const f = await fixture(t)
  f.setInventory(inventory())
  f.setUse(async () => ({
    id: 11,
    actorId: '0',
    status: 'accepted',
    revision: 4,
    targetId: 'npc',
    path: [
      [1, 1],
      [2, 1],
    ],
  }))
  const command = f.client.useInventoryItem('private-potion', 'npc'),
    rejected = assert.rejects(command, (error: any) => error.code === 'SOURCE_FX_UNAVAILABLE')
  await flush()
  f.terminal('rejected')
  await rejected
  assert.equal(f.reads, 1)
  assert.equal(f.calls.length, 1)
  assert.equal(f.client.inventoryState.items.length, 1)
  assert.match(f.client.inventoryState.message, /unsupported/)
})

test('uncertain acknowledgement refetches exactly once and never resends the item intention', async t => {
  const f = await fixture(t)
  f.setUse(async () => {
    throw Error('lost acknowledgement')
  })
  f.setInventory(inventory([]))
  await assert.rejects(f.client.useInventoryItem('private-potion', 'npc'), /lost acknowledgement/)
  assert.equal(f.reads, 1)
  assert.equal(f.calls.length, 1)
  assert.equal(f.client.inventoryState.items.length, 0)
  assert.match(f.client.inventoryState.message, /lost acknowledgement/)
})

test('malformed completion or unsupported default behavior cannot publish a private receipt', async t => {
  for (const mutate of [
    (result: any) => {
      result.defaultAction = 'run'
    },
    (result: any) => {
      result.itemId = 'other'
    },
    (result: any) => {
      result.extra = true
    },
    (result: any) => {
      delete result.inventory.useTargets
    },
  ]) {
    const f = await fixture(t)
    f.setInventory(inventory())
    f.setUse(async () => {
      const result = f.completed(inventory())
      mutate(result.result)
      return result
    })
    await assert.rejects(f.client.useInventoryItem('private-potion', 'npc'))
    assert.equal(f.reads, 1)
    assert.equal(f.calls.length, 1)
    assert.equal(f.client.inventoryState.items.length, 1)
  }
})

test('newer inventory mutation supersedes a completed ACK and is refetched rather than overwritten', async t => {
  const f = await fixture(t),
    ack = deferred()
  f.setUse(() => ack.promise)
  const command = f.client.useInventoryItem('private-potion', 'npc')
  f.client.authorityState.revision = 6
  f.client.authorityState.mutationRevision = 6
  f.client.ownershipRevision = 6
  f.setInventory(inventory([{ id: 'newer', slot: 1, label: 'Newer', type: 'Generic', prototypeId: 1, weight: 0 }]))
  ack.resolve(f.completed(inventory([])))
  const result = await command
  assert.equal(f.reads, 1)
  assert.deepEqual(
    result.items.map((item: any) => item.id),
    ['newer'],
  )
})

test('stale private capability refresh revalidates chosen target before sending any intention', async t => {
  const f = await fixture(t)
  f.client.inventoryState.revision = 1
  f.setInventory(inventory([potion()], [{ id: '0', label: 'You' }]))
  await assert.rejects(
    f.client.useInventoryItem('private-potion', 'npc'),
    (error: any) => error.code === 'ITEM_USE_TARGET_UNAVAILABLE',
  )
  assert.equal(f.reads, 1)
  assert.equal(f.calls.length, 0)
  assert.equal(f.client.transferRequest, null)
})

test('a second Use is blocked while the first accepted command still owns the pending lane', async t => {
  const f = await fixture(t)
  f.setUse(async () => ({
    id: 11,
    actorId: '0',
    status: 'accepted',
    revision: 4,
    targetId: 'npc',
    path: [
      [1, 1],
      [2, 1],
    ],
  }))
  const first = f.client.useInventoryItem('private-potion', 'npc')
  await flush()
  await assert.rejects(f.client.useInventoryItem('private-potion', '0'), (error: any) => error.code === 'BUSY')
  assert.equal(f.calls.length, 1)
  f.terminal()
  await first
})

test('map, script, world and pooled allocation retirement prevent late accepted or completed responses from reviving state', async t => {
  for (const mode of ['map', 'script', 'world', 'allocation']) {
    const f = await fixture(t),
      ack = deferred()
    f.setUse(() => ack.promise)
    const command = f.client.useInventoryItem('private-potion', 'npc'),
      rejected = assert.rejects(command, /superseded/)
    if (mode === 'map') f.client.authorityState = { ...f.client.authorityState, mapId: 'Other', mapEpoch: 2 }
    if (mode === 'script') f.client.authorityState = { ...f.client.authorityState, scriptEpoch: 2 }
    if (mode === 'world') f.client.world = { entityManager: f.manager }
    if (mode === 'allocation') f.manager.removeEntity(f.player)
    f.client.reconcileItemUse()
    const count = f.updates.length
    ack.resolve(f.completed(inventory([])))
    await rejected
    assert.equal(f.updates.length, count)
    assert.equal(f.reads, 0)
    assert.equal(f.client.transferRequest, null)
  }
})

test('public terminal completion containing a held identity is rejected rather than accepted as a private inventory receipt', async t => {
  const f = await fixture(t)
  f.setUse(async () => ({
    id: 11,
    actorId: '0',
    status: 'accepted',
    revision: 4,
    targetId: 'npc',
    path: [
      [1, 1],
      [2, 1],
    ],
  }))
  const command = f.client.useInventoryItem('private-potion', 'npc'),
    rejected = assert.rejects(command, /public item-use completion/)
  await flush()
  f.terminal('completed', { result: { kind: 'use-item', itemId: 'private-potion' } })
  await rejected
  assert.equal(f.reads, 1)
  assert.equal(f.calls.length, 1)
})

test('item-spell capability detaches its explicit per-item targets from the global label union without granting transfer', () => {
  const targetIds = ['npc'],
    raw = itemSpell(targetIds),
    items = api.privateItems([raw]),
    targets = api.readItemUseTargets(inventory([raw]).useTargets, items)
  targetIds[0] = '0'
  raw.use.profile = 'changed'
  assert.deepEqual(items[0].use, { profile: 'original-item-spell-use-v1', targetIds: ['npc'] })
  assert.equal(Object.isFrozen(items[0].use), true)
  assert.equal(Object.isFrozen(items[0].use.targetIds), true)
  assert.equal(api.hasPrivateItemUse(items[0]), true)
  assert.equal(api.privateItemUseAllowsTarget(items[0], targets, 'npc'), true)
  assert.equal(api.privateItemUseAllowsTarget(items[0], targets, '0'), false)
  assert.equal(api.isPrivateItemTransferable(items[0]), false)
  const empty = api.privateItems([itemSpell([])])
  assert.deepEqual(api.readItemUseTargets([], empty), [])
  assert.equal(api.privateItemUseAllowsTarget(empty[0], targets, 'npc'), false)
  const { use: _, ...sameFood } = itemSpell()
  assert.equal(api.hasPrivateItemUse(api.privateItems([sameFood])[0]), false)
})

test('item-spell capability rejects missing, duplicate, sparse, oversized and accessor target IDs without invoking getters', () => {
  let reads = 0
  const indexGetter: string[] = []
  Object.defineProperty(indexGetter, '0', {
    get() {
      reads++
      return 'npc'
    },
    enumerable: true,
  })
  const fieldGetter = {
    profile: 'original-item-spell-use-v1',
    get targetIds() {
      reads++
      return ['npc']
    },
  }
  const proxy = new Proxy(['npc'], {
    get() {
      reads++
      throw Error('must not observe proxy')
    },
  })
  const badTargets = [
    undefined,
    null,
    'npc',
    ['npc', 'npc'],
    new Array(1),
    Array(1025).fill('npc'),
    indexGetter,
    proxy,
    [''],
    ['npc\u0000'],
    [12],
  ]
  for (const targetIds of badTargets)
    assert.throws(
      () => api.privateItems([{ ...itemSpell(), use: { profile: 'original-item-spell-use-v1', targetIds } }]),
      /item-use/,
    )
  for (const use of [
    { profile: 'original-item-spell-use-v1' },
    fieldGetter,
    { profile: 'original-item-spell-use-v1', targetIds: ['npc'], amount: 20 },
    { profile: 'original-potion-use-v1', targetIds: ['npc'] },
  ])
    assert.throws(() => api.privateItems([{ ...itemSpell(), use }]), /item-use/)
  assert.equal(reads, 0)
})

test('item-spell intake requires Food with no stack/equipment and every target must join the current private target union', async t => {
  for (const fields of [
    { type: 'Generic' },
    { type: 'Scroll' },
    { quantity: 1 },
    { equipSlots: ['weapon'] },
    { equippedSlot: 'weapon' },
  ]) {
    assert.throws(() => api.privateItems([{ ...itemSpell(), ...fields }]), /private inventory/)
  }
  const f = await fixture(t)
  assert.throws(() => f.client.readPrivateInventory(inventory([itemSpell(['missing'])]), 4), /unannounced.*target/)
  assert.throws(
    () => f.client.readPrivateInventory({ ...inventory([itemSpell([])]), useTargets: undefined }, 4),
    /omitted/,
  )
  assert.deepEqual(f.client.readPrivateInventory(inventory([itemSpell([])], []), 4).items[0].use.targetIds, [])
})

test('actual Engine item-spell Use accepts only a run-default receipt and never predicts resource values or consumption', async t => {
  for (const defaultAction of ['run', 'skip'] as const) {
    const f = await fixture(t),
      item = itemSpell(),
      ack = deferred()
    f.client.inventoryState = f.client.readPrivateInventory(inventory([item]), 4)
    f.setInventory(inventory([item]))
    f.setUse(() => ack.promise)
    f.client.authorityState.combat = { actors: [{ id: '0', life: 'conscious', health: 7, fatigue: 9 }] }
    const before = f.client.authorityState.combat
    const command = f.client.useInventoryItem(item.id, 'npc'),
      outcome = defaultAction === 'skip' ? assert.rejects(command, /completed item Use/) : command
    assert.equal(f.client.inventoryState.items.length, 1)
    assert.equal(f.client.inventoryState.status, 'pending')
    ack.resolve(f.completed(inventory([]), item.id, defaultAction))
    await outcome
    assert.equal(f.client.authorityState.combat === before, true)
    assert.deepEqual(before.actors[0], { id: '0', life: 'conscious', health: 7, fatigue: 9 })
    assert.equal(f.calls.length, 1)
    assert.equal(f.reads, defaultAction === 'run' ? 0 : 1)
    assert.equal(f.client.inventoryState.items.length, defaultAction === 'run' ? 0 : 1)
    assert.equal(f.client.transferRequest, null)
  }
})

test('actual Engine item-spell Use requires its per-item target even when the global picker offers that actor', async t => {
  for (const targetIds of [[], ['0']]) {
    const f = await fixture(t),
      item = itemSpell(targetIds)
    f.client.inventoryState = f.client.readPrivateInventory(inventory([item]), 4)
    await assert.rejects(
      f.client.useInventoryItem(item.id, 'npc'),
      (error: any) => error.code === 'ITEM_USE_TARGET_UNAVAILABLE',
    )
    assert.equal(f.calls.length, 0)
    assert.equal(f.reads, 0)
    assert.equal(f.client.transferRequest, null)
  }
})

test('stale item-spell views revalidate the per-item subset after refresh before sending an intention', async t => {
  const f = await fixture(t),
    item = itemSpell()
  f.client.inventoryState = f.client.readPrivateInventory(inventory([item]), 4)
  f.client.inventoryState.revision = 1
  f.setInventory(inventory([itemSpell(['0'])]))
  await assert.rejects(
    f.client.useInventoryItem(item.id, 'npc'),
    (error: any) => error.code === 'ITEM_USE_TARGET_UNAVAILABLE',
  )
  assert.equal(f.reads, 1)
  assert.equal(f.calls.length, 0)
  assert.equal(f.client.transferRequest, null)
})

test('accepted queued item-spell Use waits for private completion/refetch and keeps the captured profile across mutable source data', async t => {
  const f = await fixture(t),
    item = itemSpell(),
    ack = deferred()
  f.client.inventoryState = f.client.readPrivateInventory(inventory([item]), 4)
  f.setUse(() => ack.promise)
  const command = f.client.useInventoryItem(item.id, 'npc')
  item.use.profile = 'original-potion-use-v1'
  item.use.targetIds.length = 0
  ack.resolve({
    id: 11,
    actorId: '0',
    status: 'accepted',
    revision: 4,
    targetId: 'npc',
    path: [
      [1, 1],
      [2, 1],
    ],
  })
  await flush()
  assert.equal(f.reads, 0)
  assert.equal(f.client.inventoryState.items.length, 1)
  f.terminal()
  await command
  assert.equal(f.reads, 1)
  assert.equal(f.calls.length, 1)
  assert.equal(f.client.inventoryState.items.length, 0)
})

test('item-spell lost and stale acknowledgements never replay or revive a departed world', async t => {
  for (const mode of ['lost', 'epoch']) {
    const f = await fixture(t),
      item = itemSpell(),
      ack = deferred()
    f.client.inventoryState = f.client.readPrivateInventory(inventory([item]), 4)
    f.setInventory(inventory([]))
    f.setUse(() => ack.promise)
    const command = f.client.useInventoryItem(item.id, 'npc'),
      rejected = assert.rejects(command, /lost|superseded/)
    if (mode === 'epoch') {
      f.client.authorityState = { ...f.client.authorityState, scriptEpoch: 2 }
      f.client.reconcileItemUse()
      ack.resolve(f.completed(inventory([]), item.id, 'run'))
    } else ack.reject(Error('lost item-spell acknowledgement'))
    await rejected
    assert.equal(f.calls.length, 1)
    assert.equal(f.reads, mode === 'lost' ? 1 : 0)
    assert.equal(f.client.transferRequest, null)
  }
})
test('canonical retail resource life gates actual Engine Use without requiring a combat overlay', async t => {
  for (const [life, hitPoints, fatiguePoints, code] of [
    ['dead', 0, 20, 'DEFEATED'],
    ['unconscious', 20, 0, 'UNCONSCIOUS'],
  ] as const) {
    const f = await fixture(t)
    f.client.authorityState.resources = {
      epoch: 1,
      clockMs: 0,
      sequence: 0,
      actors: [
        {
          id: '0',
          hitPoints,
          maxHitPoints: 30,
          fatiguePoints,
          maxFatigue: 30,
          life,
          profile: 'original-pc64',
          healthSequence: 0,
          fatigueSequence: 0,
        },
      ],
    }
    const before = f.client.authorityState.resources
    await assert.rejects(f.client.useInventoryItem('private-potion', 'npc'), (error: any) => error.code === code)
    assert.equal(f.calls.length, 0)
    assert.equal(f.reads, 0)
    assert.equal(f.client.authorityState.resources === before, true)
    assert.equal(f.client.inventoryState.status, 'ready')
    assert.equal(f.client.inventoryState.items.length, 1)
  }
})

test('owner resource-readiness invalidations fetch approved item-spell targets without predicting or sending Use', async t => {
  const f = await fixture(t),
    held = itemSpell([])
  f.client.inventoryState = f.client.readPrivateInventory(inventory([held]), 4)
  const full = JSON.stringify(f.client.authorityState.combat),
    approved = itemSpell(['0'])
  f.setInventory(inventory([approved]))
  f.client.authorityState.revision = 5
  f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 5 })
  await flush()
  assert.equal(f.reads, 1)
  assert.deepEqual(f.client.inventoryState.items[0].use.targetIds, ['0'])
  assert.equal(f.calls.length, 0)
  assert.equal(JSON.stringify(f.client.authorityState.combat), full)
  f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 5 })
  await flush()
  assert.equal(f.reads, 1, 'same published context event does not refetch')
  f.setInventory(inventory([itemSpell([])]))
  f.client.authorityState.revision = 6
  f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 6 })
  await flush()
  assert.equal(f.reads, 2)
  assert.deepEqual(f.client.inventoryState.items[0].use.targetIds, [])
  assert.equal(f.calls.length, 0)
})
test('newer owner readiness replaces a pending private read and a late older approved subset cannot revive it', async t => {
  const f = await fixture(t),
    first = deferred(),
    second = deferred()
  let reads = 0
  f.client.authority.inventory = async () => {
    reads++
    return reads === 1 ? first.promise : second.promise
  }
  f.client.inventoryState = f.client.readPrivateInventory(inventory([itemSpell([])]), 4)
  f.client.authorityState.revision = 5
  f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 5 })
  assert.equal(reads, 1)
  f.client.authorityState.revision = 6
  f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 6 })
  assert.equal(reads, 2)
  second.resolve({ status: 'completed', revision: 6, result: { kind: 'inventory', ...inventory([itemSpell([])]) } })
  await flush()
  assert.deepEqual(f.client.inventoryState.items[0].use.targetIds, [])
  first.resolve({ status: 'completed', revision: 5, result: { kind: 'inventory', ...inventory([itemSpell(['0'])]) } })
  await flush()
  assert.deepEqual(f.client.inventoryState.items[0].use.targetIds, [])
  assert.equal(f.client.inventoryState.revision, 6)
  assert.equal(f.calls.length, 0)
})
test('foreign, old and future readiness packets never issue a private inventory RPC', async t => {
  const f = await fixture(t)
  f.client.inventoryState = f.client.readPrivateInventory(inventory([itemSpell([])]), 4)
  for (const event of [
    { version: AUTHORITY_PROTOCOL_VERSION, epoch: 2, revision: 4 },
    { version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 99 },
    { version: AUTHORITY_PROTOCOL_VERSION, epoch: 0, revision: 4 },
  ])
    f.client.receiveInventoryInvalidated(event)
  await flush()
  assert.equal(f.reads, 0)
  assert.deepEqual(f.client.inventoryState.items[0].use.targetIds, [])
  assert.equal(f.calls.length, 0)
})

// Real ClientEngine read/invalidation/retry methods, with controlled transport
// promises and genuine Manager allocation leases. Arrival rows below are wire
// observations; no renderer/bootstrap or public Server execution is claimed.
const moving = (id: number) => ({
  commandId: id,
  path: [
    [1, 1],
    [2, 1],
  ],
  index: 0,
  elapsedMs: 0,
  durationMs: 1000,
  progress: 0,
})
function arrival(f: any, id: number, revision = 7, status = 'completed') {
  f.client.authorityState = {
    ...f.client.authorityState,
    revision,
    actors: [{ id: '0', location: [2, 1], movement: null, lastCommand: { id, type: 'move', status } }],
  }
  f.client.resumeInventoryAfterMovement()
}
const movementBusy = () => Object.assign(new Error('The actor is already moving'), { code: 'BUSY' })

test('a movement-rejected readiness read retries once only after the exact authoritative arrival and never sends Use', async t => {
  const f = await fixture(t)
  let reads = 0
  f.client.inventoryState = f.client.readPrivateInventory(inventory([itemSpell([])]), 4)
  f.client.authorityState.actors[0].movement = moving(19)
  f.client.authority.inventory = async () => {
    reads++
    if (reads === 1) throw movementBusy()
    return {
      status: 'completed',
      revision: f.client.authorityState.revision,
      result: { kind: 'inventory', ...inventory([itemSpell(['0'])]) },
    }
  }
  f.client.authorityState.revision = 5
  f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 5 })
  await flush()
  assert.equal(reads, 1)
  assert.equal(f.client.inventoryState.status, 'pending')
  assert.equal(f.client.inventoryState.known, false)
  assert.deepEqual(f.client.inventoryState.items, [])
  f.client.resumeInventoryAfterMovement()
  assert.equal(reads, 1, 'active movement cannot poll inventory')
  f.client.authorityState.revision = 6
  f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 6 })
  arrival(f, 18)
  assert.equal(reads, 1, 'an unrelated terminal command cannot consume the ticket')
  arrival(f, 19)
  await flush()
  assert.equal(reads, 2)
  assert.equal(f.client.inventoryState.status, 'ready')
  assert.deepEqual(f.client.inventoryState.items[0].use.targetIds, ['0'])
  f.client.resumeInventoryAfterMovement()
  f.client.resumeInventoryAfterMovement()
  await flush()
  assert.equal(reads, 2)
  assert.equal(f.calls.length, 0)
})

test('pre-ACK movement tickets ignore old null-movement snapshots and handle arrival before or after a delayed BUSY reply', async t => {
  for (const arriveFirst of [false, true]) {
    const f = await fixture(t),
      moveAck = deferred(),
      busyAck = deferred()
    let reads = 0
    f.client.activeMapEpoch = 1
    f.client.authority.nextId = 41
    f.client.authority.move = () => moveAck.promise
    const move = f.client.moveAuthoritativePlayer([2, 1])
    f.client.authority.inventory = async () => {
      reads++
      if (reads === 1) return busyAck.promise
      return {
        status: 'completed',
        revision: f.client.authorityState.revision,
        result: { kind: 'inventory', ...inventory([itemSpell(['0'])]) },
      }
    }
    f.client.authorityState.revision = 5
    f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 5 })
    assert.equal(f.client.authorityMovementRequestId, 41)
    assert.equal(f.client.authorityState.actors[0].movement, undefined)
    if (arriveFirst) arrival(f, 41)
    busyAck.reject(movementBusy())
    await flush()
    if (!arriveFirst) {
      assert.equal(reads, 1, 'old no-movement row is not an arrival')
      assert.equal(f.client.inventoryState.status, 'pending')
      arrival(f, 41)
      await flush()
    }
    assert.equal(reads, 2)
    assert.deepEqual(f.client.inventoryState.items[0].use.targetIds, ['0'])
    moveAck.resolve({
      id: 41,
      status: 'completed',
      path: [
        [1, 1],
        [2, 1],
      ],
    })
    await move
    assert.equal(f.client.authorityMovementRequestId, undefined)
    assert.equal(f.client.inventoryMovementRetry, undefined)
    assert.equal(f.calls.length, 0)
  }
})

test('a rejected pre-ACK movement cancels its unproved inventory ticket regardless of BUSY response order', async t => {
  for (const busyFirst of [false, true]) {
    const f = await fixture(t),
      moveAck = deferred(),
      busyAck = deferred()
    let reads = 0
    f.client.activeMapEpoch = 1
    f.client.authority.nextId = 41
    f.client.authority.move = () => moveAck.promise
    const move = f.client.moveAuthoritativePlayer([2, 1]),
      failed = assert.rejects(move, /Move refused/)
    f.client.authority.inventory = async () => {
      reads++
      return busyAck.promise
    }
    f.client.authorityState.revision = 5
    f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 5 })
    if (busyFirst) {
      busyAck.reject(movementBusy())
      await flush()
      assert.equal(f.client.inventoryState.status, 'pending')
    }
    moveAck.reject(Object.assign(new Error('Move refused'), { code: 'BLOCKED' }))
    await failed
    if (!busyFirst) {
      busyAck.reject(movementBusy())
      await flush()
    }
    f.client.resumeInventoryAfterMovement()
    await flush()
    assert.equal(reads, 1)
    assert.equal(f.client.authorityMovementRequestId, undefined)
    assert.equal(f.client.inventoryMovementRetry, undefined)
    assert.equal(f.client.inventoryState.status, 'rejected')
    assert.equal(f.calls.length, 0)
  }
})

test('deferred movement inventory reads are revoked by newer reads and foreign world, epoch or actor leases', async t => {
  for (const kind of [
    'inventory',
    'script',
    'mapEpoch',
    'mapGeneration',
    'map',
    'world',
    'authority',
    'allocation',
    'stop',
  ]) {
    const f = await fixture(t)
    let reads = 0
    f.client.authorityState.actors[0].movement = moving(19)
    f.client.authority.inventory = async () => {
      reads++
      if (reads === 1) throw movementBusy()
      return {
        status: 'completed',
        revision: f.client.authorityState.revision,
        result: { kind: 'inventory', ...inventory([itemSpell([])]) },
      }
    }
    f.client.authorityState.revision = 5
    f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 5 })
    await flush()
    assert.equal(f.client.inventoryState.status, 'pending')
    if (kind === 'inventory') f.client.invalidateInventory('A newer read owns this view')
    if (kind === 'script') f.client.authorityState.scriptEpoch++
    if (kind === 'mapEpoch') f.client.authorityState.mapEpoch++
    if (kind === 'mapGeneration') f.client.mapGeneration++
    if (kind === 'map') f.client.map = { ...f.client.map }
    if (kind === 'world') f.client.world = { ...f.client.world }
    if (kind === 'authority') f.client.authority = { ...f.client.authority }
    if (kind === 'allocation') {
      f.manager.removeEntity(f.player)
      await f.manager.newEntity('0', {})
    }
    if (kind === 'stop') f.client.stopped = true
    arrival(f, 19)
    await flush()
    assert.equal(reads, 1, kind)
    assert.equal(f.client.inventoryMovementRetry, undefined, kind)
    assert.equal(f.calls.length, 0)
  }
})

test('a second BUSY result is terminal for the one automatic inventory attempt rather than a retry loop', async t => {
  const f = await fixture(t)
  let reads = 0
  f.client.authorityState.actors[0].movement = moving(19)
  f.client.authority.inventory = async () => {
    reads++
    throw movementBusy()
  }
  f.client.authorityState.revision = 5
  f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 5 })
  await flush()
  arrival(f, 19)
  await flush()
  assert.equal(reads, 2)
  assert.equal(f.client.inventoryState.status, 'rejected')
  for (let index = 0; index < 5; index++) f.client.resumeInventoryAfterMovement()
  await flush()
  assert.equal(reads, 2)
  assert.equal(f.client.inventoryMovementRetry, undefined)
  assert.equal(f.calls.length, 0)
})

test('an unrelated BUSY reason during movement does not mint an inventory recovery ticket', async t => {
  const f = await fixture(t)
  let reads = 0
  f.client.authorityState.actors[0].movement = moving(19)
  f.client.authority.inventory = async () => {
    reads++
    throw Object.assign(new Error('A checkpoint operation is already in progress'), { code: 'BUSY' })
  }
  f.client.authorityState.revision = 5
  f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 5 })
  await flush()
  assert.equal(f.client.inventoryState.status, 'rejected')
  assert.equal(f.client.inventoryMovementRetry, undefined)
  arrival(f, 19)
  await flush()
  assert.equal(reads, 1)
  assert.equal(f.calls.length, 0)
})

test('same-world Manager replacement revokes a deferred inventory ticket even while its original allocation lease is current', async t => {
  const f = await fixture(t)
  let reads = 0
  f.client.authorityState.actors[0].movement = moving(19)
  f.client.authority.inventory = async () => {
    reads++
    throw movementBusy()
  }
  f.client.authorityState.revision = 5
  f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 5 })
  await flush()
  assert.equal(f.client.inventoryMovementRetry.allocation.isCurrent(), true)
  f.client.world.entityManager = new api.Manager({
    events: new EventEmitter(),
    options: { headless: true, standaloneMode: true },
  })
  assert.equal(
    f.client.inventoryMovementRetry.allocation.isCurrent(),
    true,
    'the old Manager still owns that genuine allocation',
  )
  arrival(f, 19)
  await flush()
  assert.equal(reads, 1)
  assert.equal(f.client.inventoryMovementRetry, undefined)
  assert.equal(f.calls.length, 0)
})

test('actual Engine uses the exact private source NPC target without requiring Combat membership or predicting Heal', async t => {
  const f = await fixture(t),
    mapId = 'Arcanum1-024-fixed',
    targetId = mapId + '/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
  f.client.map.id = mapId
  const resources = {
    epoch: 1,
    clockMs: 0,
    sequence: 0,
    actors: [
      {
        id: '0',
        hitPoints: 80,
        maxHitPoints: 80,
        fatiguePoints: 50,
        maxFatigue: 50,
        life: 'conscious',
        profile: 'original-pc64',
        healthSequence: 0,
        fatigueSequence: 0,
      },
      {
        id: targetId,
        hitPoints: 55,
        maxHitPoints: 58,
        fatiguePoints: 50,
        maxFatigue: 50,
        life: 'conscious',
        profile: 'original-npc82-68',
        healthSequence: 0,
        fatigueSequence: 0,
      },
    ],
  }
  f.client.authorityState = { ...f.client.authorityState, mapId, resources }
  assert.equal(f.client.authorityState.combat, undefined)
  const held = itemSpell([targetId]),
    targets = [{ id: targetId, label: 'Selected source patient' }]
  f.client.inventoryState = f.client.readPrivateInventory(inventory([held], targets), 4)
  f.setUse(async () => ({
    id: 11,
    actorId: '0',
    status: 'completed',
    revision: 5,
    result: { kind: 'use-item', itemId: held.id, targetId, defaultAction: 'run', inventory: inventory([], targets) },
  }))
  const result = await f.client.useInventoryItem(held.id, targetId)
  assert.deepEqual(f.calls, [['0', held.id, targetId, 4]])
  assert.equal(f.reads, 0)
  assert.equal(result.items.length, 0)
  assert.equal(
    f.client.authorityState.resources === resources,
    true,
    'a private receipt never predicts source canonical resources',
  )
  assert.equal(resources.actors[1]!.hitPoints, 55)
  assert.equal(f.client.authorityState.combat, undefined)
  assert.equal(f.client.itemUseRequest, null)
  assert.equal(f.client.transferRequest, null)
})

test('an authenticated inventory recovery waits for source Stand as well as the exact terminal command and retries only once', async t => {
  const f = await fixture(t)
  let reads = 0
  f.client.authorityState.actors[0].movement = moving(19)
  f.client.authority.inventory = async () => {
    reads++
    if (reads === 1) throw movementBusy()
    return {
      status: 'completed',
      revision: f.client.authorityState.revision,
      result: { kind: 'inventory', ...inventory([itemSpell(['0'])]) },
    }
  }
  await assert.rejects(f.client.refreshInventory(), { code: 'BUSY' })
  assert.equal(f.client.inventoryState.status, 'pending')
  assert.equal(f.client.inventoryMovementRetry.commandId, 19)
  const actor: any = {
    id: '0',
    location: [2, 1],
    movement: null,
    lastCommand: { id: 19, status: 'completed' },
    sourcePose: {
      direction: 4,
      screenOffset: [0, 2],
      animation: { mode: 'walk', frame: 2, frameDurationMs: 58, elapsedFrameMs: 0 },
    },
  }
  f.client.authorityState = { ...f.client.authorityState, revision: 7, actors: [actor] }
  f.client.resumeInventoryAfterMovement()
  await flush()
  assert.equal(reads, 1, 'a terminal record cannot retire still-active source motion')
  actor.sourcePose.animation = null
  actor.lastCommand.id = 18
  f.client.resumeInventoryAfterMovement()
  await flush()
  assert.equal(reads, 1, 'Stand cannot substitute a foreign terminal command')
  actor.lastCommand.id = 19
  f.client.resumeInventoryAfterMovement()
  await flush()
  assert.equal(reads, 2)
  assert.equal(f.client.inventoryState.status, 'ready')
  assert.deepEqual(f.client.inventoryState.items[0].use.targetIds, ['0'])
  f.client.resumeInventoryAfterMovement()
  await flush()
  assert.equal(reads, 2)
  assert.equal(f.calls.length, 0)
})

test('a source pose alone never invents an inventory recovery command ID or replays Use', async t => {
  const f = await fixture(t)
  let reads = 0
  f.client.authorityState.actors[0].movement = null
  f.client.authorityState.actors[0].sourcePose = {
    direction: 4,
    screenOffset: [0, 2],
    animation: { mode: 'run', frame: 2, frameDurationMs: 50, elapsedFrameMs: 0 },
  }
  f.client.authority.inventory = async () => {
    reads++
    throw movementBusy()
  }
  await assert.rejects(f.client.refreshInventory(), { code: 'BUSY' })
  assert.equal(f.client.inventoryState.status, 'rejected')
  assert.equal(f.client.inventoryMovementRetry, undefined)
  f.client.authorityState.actors[0].sourcePose.animation = null
  f.client.authorityState.actors[0].lastCommand = { id: 19, status: 'completed' }
  f.client.resumeInventoryAfterMovement()
  await flush()
  assert.equal(reads, 1)
  assert.equal(f.calls.length, 0)
})
