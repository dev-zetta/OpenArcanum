// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os'),
  path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const http = require('node:http') as typeof import('node:http')
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const { originalStartupFixture } =
  require('./fixtures/original-startup.cts') as import('./fixtures/original-startup.cts').OwnedOriginalStartupFixtures
const { originalItemBirthTerrainFixture } =
  require('./fixtures/original-item-birth-terrain.cts') as import('./fixtures/original-item-birth-terrain.cts').OwnedOriginalItemBirthTerrainFixtures
const { zip } = require('../../../examples/inventory-workshop/generate.cts') as {
  zip(entries: [string, Buffer][]): Buffer
}
const MAP_ID = 'Owned',
  PC = '16086.json',
  POSITION: [number, number] = [11, 17]
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const output = await build({
    stdin: {
      contents: `export {createAuthorityServer, CHECKPOINT_SCHEMA_VERSION} from './@openarcanum/agate/src/server/authority/AuthorityServer'; export {CHECKPOINT_RULES_VERSION} from './@openarcanum/agate/src/server/authority/ContentIdentity';
    export {default as Manager} from './@openarcanum/agate/src/shared/entity/Manager';
    export {default as AssetLoader} from './@openarcanum/agate/src/shared/assets/AssetLoader';
    export {loadOriginalStartup} from './@openarcanum/agate/src/server/authority/OriginalStartup';
    export {captureOriginalItemBirthTerrain} from './@openarcanum/agate/src/server/authority/OriginalItemBirthTerrain';
    export {privateItems,readCarryingState,readEquipmentView} from './@openarcanum/agate/src/client/PrivateInventory';
    export * as objects from './@openarcanum/asset-converter/lib/src/maps/OriginalObject.cts';
    export * as social from './@openarcanum/asset-converter/lib/src/maps/OriginalSocialCatalog.cts';`,
      resolveDir: root,
      sourcefile: 'owned-original-startup-authority.ts',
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
  compiled._compile(output.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
async function setup(
  t: import('node:test').TestContext,
  mutate?: (files: Map<string, Buffer>) => void,
  options: { terrainMetadata?: 0 | 2 } = {},
) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-original-startup-authority-')),
    source = originalStartupFixture(api),
    servers: any[] = [],
    sockets: any[] = []
  const files = new Map(source.files),
    json = (name: string, value: unknown) => files.set(name, Buffer.from(JSON.stringify(value)))
  json('rules/OriginalStartup.json', source.descriptor)
  // Explicit authored SEC/MES coverage for the actual Gold birth point. This
  // startup-only world has no inventory recipe, merchant stock or item births.
  const terrain = originalItemBirthTerrainFixture(api, options.terrainMetadata ?? 0)
  json('rules/OriginalItemBirthTerrain.json', terrain.descriptor(MAP_ID, [POSITION]))
  for (const [name, bytes] of terrain.files) files.set(name, Buffer.from(bytes))
  const actor = {
    Base: {
      type: 'Pc',
      prototype: 16086,
      location: POSITION,
      offset: [0, 0],
      flags: ['SeeThrough', 'ShootThrough', 'NoLight'],
    },
    Critter: {
      inventory: [],
      inventoryIndex: 0,
      inventorySource: 0,
      goldId: null,
      flags: [],
      progressionSupported: true,
    },
    Pc: { background: 0, flags: [] },
    Spell: { flags: [] },
    Visual: {
      classes: {
        current: {
          type: 'Critter',
          race: 'Human',
          gender: 'Male',
          armor: 'Underwear',
          weapon: 'Unarmed',
          shield: 'None',
          animation: 'Stand',
          stage: 'South',
          frame: 0,
        },
      },
      render: { flags: [] },
    },
  }
  json('Prototypes/Pc/16086.json', actor)
  json('16086.json', actor)
  json(`${MAP_ID}/Map.json`, { width: 1, height: 1, startLocation: POSITION })
  json(`${MAP_ID}/Sector/0/0/Sector.json`, {
    tiles: Array.from({ length: 64 }, () =>
      Array.from({ length: 64 }, () => ({ type: 'Tile', resource: 'owned-floor' })),
    ),
    lights: [],
    roof: [],
  })
  json('rules/Progression.json', {
    version: 2,
    actorId: PC,
    profile: 'neutral-human',
    baseline: {
      experiencePoints: 0,
      level: 1,
      unspentPoints: 5,
      attributes: Object.fromEntries(
        ['strength', 'dexterity', 'constitution', 'beauty', 'intelligence', 'perception', 'willpower', 'charisma'].map(
          id => [id, 8],
        ),
      ),
    },
  })
  // An empty unsupported equipment declaration is also a deterministic late
  // read boundary for cancellation tests; it grants no equipment capabilities.
  json('rules/Equipment.json', {
    format: 'openarcanum-equipment',
    version: 1,
    actorId: PC,
    baseArmorClass: 0,
    items: [],
  })
  json('mes/Description.json', {
    Description: [
      { id: '9056', text: 'Owned source Gold' },
      { id: '8049', text: 'Owned source suit' },
      { id: '8110', text: 'Owned fallback jacket' },
    ],
  })
  mutate?.(files)
  files.set('archives/Prototypes.zip', zip([...files].filter(([name]) => name.startsWith('Prototypes/'))))
  files.set(`archives/${MAP_ID}.zip`, zip([...files].filter(([name]) => name.startsWith(`${MAP_ID}/`))))
  for (const [name, bytes] of files) {
    const filename = path.join(directory, name)
    await fs.mkdir(path.dirname(filename), { recursive: true })
    await fs.writeFile(filename, bytes)
  }
  const create = () => {
    const server = api.createAuthorityServer({ dataPath: directory, mapId: MAP_ID, tickMs: 1000 })
    servers.push(server)
    return server
  }
  t.after(async () => {
    for (const socket of sockets) socket.disconnect()
    for (const server of servers.reverse()) await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  const connect = async (session: any, role: 'owner' | 'observer') => {
    const socket = io(session.url, {
      auth: {
        version: AUTHORITY_PROTOCOL_VERSION,
        token: role === 'owner' ? session.ownerToken : session.observerToken,
      },
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
      autoConnect: false,
    })
    sockets.push(socket)
    const snapshots: any[] = []
    socket.on('authority:snapshot', snapshot => snapshots.push(snapshot))
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', resolve)
      socket.once('connect_error', reject)
      socket.connect()
    })
    const joined = await socket.timeout(3000).emitWithAck('authority:join', { version: AUTHORITY_PROTOCOL_VERSION })
    assert.equal(joined.ok, true)
    return { socket, snapshots, joined }
  }
  return { directory, files, create, connect, terrain }
}
const poolUsed = (server: any) =>
  Object.fromEntries(
    Object.entries(server.world.entityManager.poolStats()).map(([name, value]: any) => [name, value.used]),
  )
const checkpoint = (server: any) => {
  const { savedAt, ...document } = server.createCheckpoint()
  return document
}
const adjust = (server: any, amount: number) => {
  const invocation = { scriptId: 'owned:startup-currency', playerId: '0', triggererId: '0' }
  const prepared = server.scripts.engine.prepareDraft(draft => server.gold.adjust('0', amount, draft, invocation))
  prepared.commit()
  server.gold.validateCurrent()
  server.ownership.validateCurrent()
}
function assertClientInventory(view: any, marker: any, quantity = 400, capacity = 4000, goldId = marker.goldId) {
  // Exercise the same client reducers used by the native inventory panel,
  // rather than blessing an otherwise unreadable server-only projection.
  const items = api.privateItems(view.items),
    carrying = api.readCarryingState(view.carrying, items),
    equipment = api.readEquipmentView(view.equipment, items)
  assert.deepEqual(carrying, { supported: true, weight: 40, capacity, encumbrance: 'none' })
  assert.equal(equipment, undefined, 'source carrying adds no equipment capability to the private ACK')
  const suit = items.find(row => row.id === marker.clothingId)
  assert.equal(suit.type, 'Armor')
  assert.equal(suit.prototypeId, 8069)
  assert.equal(suit.weight, 40)
  assert.equal(suit.weightProfile, 'original-starting-armor-v1')
  assert.equal(suit.equipSlots, undefined)
  assert.equal(suit.equippedSlot, undefined)
  assert.equal(suit.canDrop, undefined)
  assert.equal(suit.quantity, undefined)
  const coins = items.filter(row => row.type === 'Gold')
  if (quantity === 0) assert.deepEqual(coins, [])
  else {
    assert.equal(coins.length, 1)
    assert.equal(coins[0].id, goldId)
    assert.equal(coins[0].quantity, quantity)
    assert.equal(coins[0].weight, 0)
    assert.equal(coins[0].weightProfile, undefined)
  }
  return { items, carrying, equipment }
}
function assertStarter(server: any) {
  const marker = server.startingInventory.snapshot(),
    manager = server.world.entityManager,
    gold = manager.entities.get(marker.goldId),
    suit = manager.entities.get(marker.clothingId)
  assert.equal(marker.phase, 'complete')
  assert.equal(marker.clothingPrototypeId, 8069)
  assert.equal(marker.rejectedClothingId, null)
  assert.equal(server.gold.amount('0'), 400)
  assert.equal(gold.gold.quantity, 400)
  assert.equal(gold.base.prototype, 9076)
  assert.equal(gold.item.invLocation, 0)
  assert.equal(suit.base.prototype, 8069)
  assert.equal(suit.item.invLocation, 2)
  assert.equal(suit.item.parent, PC)
  assert.equal(suit.item.weight, 40)
  assert.deepEqual(server.player.critter.inventory, [
    { id: gold.sourcePath, slot: 0 },
    { id: suit.sourcePath, slot: 1 },
  ])
  assert.equal(server.player.critter.goldId, gold.sourcePath)
  assert.equal(server.player.visual.getCurrent().armor, 'Underwear')
  assert.equal(server.equipment.supported, false)
  const inventory = server.ownership.actorInventory()
  assert.equal(inventory.code, undefined)
  assert.equal(inventory.carrying.weight, 40)
  assert.equal(inventory.carrying.capacity, 4000)
  assertClientInventory(server.privateItemResult({ kind: 'inventory', ...inventory }), marker)
  for (const entity of [gold, suit]) {
    assert.equal(entity.base.flags.has('Inventory'), true)
    assert.equal(entity.map === server.map, true, 'starter map identity')
    assert.equal(
      server.map.getSectorFromLocation(entity.base.location).entities.get(entity.id) === entity,
      true,
      'starter sector identity',
    )
    assert.equal(server.map.getTile(...POSITION)[entity.base.type][entity.id] === entity, true, 'starter tile identity')
  }
  assert.deepEqual(server.gold.checkpoint().caches, [{ id: PC, goldId: marker.goldId }])
  assert.deepEqual(server.gold.checkpoint().quantities, [{ id: marker.goldId, quantity: 400 }])
  for (const id of ['9076', '8069', '8130'])
    assert.equal(manager.prototypes.has(id), true, `startup must preload source prototype${id}`)
  return { marker, gold, suit }
}

test('real authority startup preloads reviewed prototypes, captures native grid/cache/weight and schema31 once before fixed ownership', async t => {
  const f = await setup(t),
    server = f.create()
  await server.loadWorld()
  const { marker, gold, suit } = assertStarter(server),
    saved = checkpoint(server),
    registry = server.world.entityManager.entities
  assert.equal(saved.version, api.CHECKPOINT_SCHEMA_VERSION)
  assert.equal(saved.rulesVersion, api.CHECKPOINT_RULES_VERSION)
  assert.deepEqual(saved.originalStartup, marker)
  assert.equal(saved.originalGenerators, null)
  assert.equal(saved.currency.births.length, 0, 'starter Gold belongs to the fixed initial universe')
  await assert.rejects(server.loadWorld(), /twice/)
  for (let count = 0; count < 3; count++) {
    server.getSnapshot()
    server.scripts.tick(0, server.player)
    server.applyCheckpoint(server.validateCheckpoint({ ...saved, savedAt: new Date().toISOString() }))
  }
  assert.equal(server.world.entityManager.entities === registry, true, 'load preserves registry reference')
  assert.equal(server.world.entityManager.entities.get(gold.id) === gold, true, 'load preserves Gold identity')
  assert.equal(server.world.entityManager.entities.get(suit.id) === suit, true, 'load preserves suit identity')
  assert.deepEqual(server.startingInventory.snapshot(), marker)
  assert.equal(server.gold.amount('0'), 400)
  assert.throws(
    () =>
      server.startingInventory.prepare({
        actor: server.player,
        begin() {
          throw new Error('must not grant again')
        },
      }),
    /already initialized/,
  )
})
test('startup Gold recreation without recipe or item births uses native free rectangle on same and fresh checkpoint hosts', async t => {
  const f = await setup(t),
    server = f.create()
  await server.loadWorld()
  const { marker, gold, suit } = assertStarter(server)
  assert.equal(server.originalInventoryRecipeContent === null, true)
  assert.equal(server.itemBirths === null, true)
  assert.equal(server.stockGeneration === null, true)
  adjust(server, -400)
  assert.equal(server.gold.amount('0'), 0)
  assert.equal(server.player.critter.goldId, null)
  assert.equal(gold.gold.quantity, 400)
  assert.equal(gold.base.flags.has('Destroyed'), true)
  assertClientInventory(
    server.privateItemResult({ kind: 'inventory', ...server.ownership.actorInventory() }),
    marker,
    0,
  )
  assert.deepEqual(server.player.critter.inventory, [{ id: suit.id, slot: 0 }])
  const empty = checkpoint(server)
  adjust(server, 7)
  const bornId = server.player.critter.goldId,
    born = server.world.entityManager.entities.get(bornId),
    active = checkpoint(server)
  assert.notEqual(bornId, marker.goldId)
  assert.equal(born.item.invLocation, 0)
  assert.equal(born.gold.quantity, 7)
  assert.equal(active.currency.version, 2)
  assert.equal(active.currency.births[0].terrainIdentity, f.terrain.terrainAt(MAP_ID, POSITION).identity)
  assert.equal(born.base.flags.has('Dynamic'), true)
  assert.equal(born.base.flags.has('Wading'), false)
  server.gold.sourceMember(born).assertCurrent()
  assertClientInventory(
    server.privateItemResult({ kind: 'inventory', ...server.ownership.actorInventory() }),
    marker,
    7,
    4000,
    bornId,
  )
  assert.deepEqual(server.player.critter.inventory, [
    { id: suit.id, slot: 0 },
    { id: bornId, slot: 1 },
  ])
  assert.deepEqual(active.originalStartup, marker)
  server.applyCheckpoint(server.validateCheckpoint({ ...empty, savedAt: new Date().toISOString() }))
  assert.equal(server.gold.amount('0'), 0)
  assert.equal(server.world.entityManager.entities.get(bornId) === born, true, 'rewind retains the currency birth')
  assert.equal(born.authorityGoldActive, false)
  adjust(server, 7)
  assert.equal(
    server.world.entityManager.entities.get(server.player.critter.goldId) === born,
    true,
    'exact replay reuses the retained currency birth',
  )
  server.applyCheckpoint(server.validateCheckpoint({ ...active, savedAt: new Date().toISOString() }))
  assert.deepEqual(checkpoint(server), active)
  const fresh = f.create()
  await fresh.loadWorld()
  const freshInitial = assertStarter(fresh),
    freshMarker = fresh.startingInventory.snapshot()
  fresh.applyCheckpoint(fresh.validateCheckpoint({ ...active, savedAt: new Date().toISOString() }))
  assert.deepEqual(checkpoint(fresh), active)
  assert.deepEqual(freshMarker, marker)
  assert.equal(
    fresh.world.entityManager.entities.get(marker.goldId) === freshInitial.gold,
    true,
    'fresh load retains its own starter Gold',
  )
  assert.equal(freshInitial.gold.base.flags.has('Destroyed'), true)
  assert.equal(fresh.gold.amount('0'), 7)
  assertClientInventory(
    fresh.privateItemResult({ kind: 'inventory', ...fresh.ownership.actorInventory() }),
    marker,
    7,
    4000,
    bornId,
  )
  fresh.applyCheckpoint(fresh.validateCheckpoint({ ...empty, savedAt: new Date().toISOString() }))
  const { objectReferences: initialReferences, ...emptyWorld } = empty,
    rewound = checkpoint(fresh),
    { objectReferences: rewoundReferences, ...rewoundWorld } = rewound
  assert.deepEqual(rewoundWorld, emptyWorld)
  assert.equal(fresh.gold.amount('0'), 0)
  assert.equal(rewoundReferences.namespace, initialReferences.namespace)
  const erased = rewoundReferences.rows.find((row: any) => row.originKind === 'gold-birth')
  assert.equal(erased.active, false, 'rewind keeps private erased-future history so its handle cannot revive')
  assert.equal(fresh.liveReferences.isValidHandle(erased.handle), false)
  const emptyFresh = f.create()
  await emptyFresh.loadWorld()
  emptyFresh.applyCheckpoint(emptyFresh.validateCheckpoint({ ...rewound, savedAt: new Date().toISOString() }))
  assert.deepEqual(checkpoint(emptyFresh).objectReferences, rewoundReferences)
  assert.equal(
    emptyFresh.world.entityManager.entities.has(bornId),
    false,
    'inert history does not fabricate an allocation in a fresh world',
  )
})

test('startup-only wet metadata creates real Wading Gold with branded lineage and a fresh checkpoint restore', async t => {
  const f = await setup(t, undefined, { terrainMetadata: 2 }),
    server = f.create()
  await server.loadWorld()
  const { marker, gold } = assertStarter(server)
  assert.equal(server.originalInventoryRecipeContent === null, true)
  assert.equal(server.itemBirths === null, true)
  assert.equal(gold.base.flags.has('Wading'), false, 'normal creation terrain does not rewrite fixed starter Gold')
  adjust(server, -400)
  adjust(server, 9)
  const id = server.player.critter.goldId,
    born = server.world.entityManager.entities.get(id),
    member = server.gold.sourceMember(born),
    saved = checkpoint(server)
  assert.equal(born.base.flags.has('Dynamic'), true)
  assert.equal(born.base.flags.has('Wading'), true)
  assert.equal(member.terrain.wading, true)
  assert.equal(member.terrain.metadata, 2)
  assert.deepEqual(member.declaration.location, POSITION)
  assert.equal(member.declaration.mapId, MAP_ID)
  assert.equal(member.declaration.terrainIdentity, f.terrain.terrainAt(MAP_ID, POSITION).identity)
  assert.equal(member.terrain.identity, member.declaration.terrainIdentity)
  member.assertCurrent()
  assert.equal(
    server.world.entityManager.dynamicEntities.has(id),
    false,
    'native Dynamic does not enable legacy item simulation',
  )
  assertClientInventory(
    server.privateItemResult({ kind: 'inventory', ...server.ownership.actorInventory() }),
    marker,
    9,
    4000,
    id,
  )
  const fresh = f.create()
  await fresh.loadWorld()
  fresh.applyCheckpoint(fresh.validateCheckpoint({ ...saved, savedAt: new Date().toISOString() }))
  const restored = fresh.world.entityManager.entities.get(id),
    restoredMember = fresh.gold.sourceMember(restored)
  assert.equal(restored !== born, true, 'fresh world owns its own wet allocation')
  assert.equal(restored.base.flags.has('Wading'), true)
  assert.equal(restored.base.flags.has('Dynamic'), true)
  assert.equal(restoredMember.declaration.terrainIdentity, member.declaration.terrainIdentity)
  restoredMember.assertCurrent()
  assert.deepEqual(checkpoint(fresh), saved)
  const encoded = JSON.stringify(server.getSnapshot())
  assert.equal(encoded.includes(id), false, 'held recreated Gold stays private')
  assert.equal(encoded.includes(member.declaration.terrainIdentity), false, 'terrain lineage stays private')
})

test('startup without terrain can retain and deplete fixed Gold but rejects recreation without partial state', async t => {
  const f = await setup(t, files => {
      files.delete('rules/OriginalItemBirthTerrain.json')
    }),
    server = f.create()
  await server.loadWorld()
  assertStarter(server)
  assert.equal(server.originalInventoryRecipeContent === null, true)
  assert.equal(server.itemBirths === null, true)
  adjust(server, -400)
  const before = checkpoint(server),
    script = server.scripts.engine.snapshot(),
    pools = poolUsed(server),
    registry = server.world.entityManager.entities,
    inventory = server.player.critter.inventory,
    sector = server.map.getSectorFromLocation(server.player.base.location).entities,
    count = registry.size
  assert.throws(() => adjust(server, 7), /Gold birth requires captured SEC tile metadata/)
  assert.deepEqual(checkpoint(server), before)
  assert.deepEqual(server.scripts.engine.snapshot(), script)
  assert.deepEqual(poolUsed(server), pools)
  assert.equal(server.world.entityManager.entities === registry, true, 'rejected recreation preserves registry')
  assert.equal(registry.size, count)
  assert.equal(server.player.critter.inventory === inventory, true, 'rejected recreation preserves exact inventory')
  assert.equal(
    server.map.getSectorFromLocation(server.player.base.location).entities === sector,
    true,
    'rejected recreation preserves sector registry',
  )
  assert.equal(registry.has('authority:gold:1'), false)
  assert.equal(server.player.critter.goldId, null)
  assert.equal(server.gold.amount('0'), 0)
})

test('terrain without reviewed startup and malformed terrain declarations reject before startup publication', async t => {
  for (const kind of ['without-startup', 'malformed'] as const) {
    const f = await setup(t, files => {
        if (kind === 'without-startup') files.delete('rules/OriginalStartup.json')
        else
          files.set(
            'rules/OriginalItemBirthTerrain.json',
            Buffer.from(
              JSON.stringify({
                format: 'openarcanum-original-item-birth-terrain',
                version: 1,
                profile: 'unreviewed',
                tiles: [],
              }),
            ),
          )
      }),
      server = f.create()
    await assert.rejects(server.start(), /terrain requires.*startup|invalid terrain descriptor/)
    assert.equal(server.started, false)
    assert.equal(server.httpServer?.listening ?? false, false)
    assert.equal(server.world.entityManager.entities.size, 0)
    assert.equal(server.startingInventory?.snapshot() ?? null, null)
    assert.equal(server.gold === null, true)
  }
})
test('mutable identification cannot overlap the source-immutable starter suit and rejected binding leaves ownership usable', async t => {
  const f = await setup(t),
    server = f.create()
  await server.loadWorld()
  const { gold, suit } = assertStarter(server),
    before = checkpoint(server),
    suitFlags = suit.item.flags,
    suitSet = suitFlags._set
  assert.throws(
    () => server.ownership.bindIdentificationProfile((entity: any) => (entity === suit ? [] : null)),
    /carried Armor.*identification/,
  )
  assert.deepEqual(checkpoint(server), before)
  assert.equal(suit.item.flags === suitFlags, true, 'suit flags identity')
  assert.equal(suitFlags._set === suitSet, true, 'suit flags set identity')
  // Rejection is atomic: the real Gold-only source profile can still bind.
  server.ownership.bindIdentificationProfile((entity: any) => (entity === gold ? [] : null))
  const transaction = server.scripts.engine.prepareDraft((draft: any) =>
    server.ownership.identifyItems([gold.sourcePath], draft),
  )
  transaction.commit()
  assert.equal(server.ownership.isIdentified(gold.sourcePath), true)
  server.applyCheckpoint(server.validateCheckpoint(server.createCheckpoint()))
  assert.equal(server.ownership.isIdentified(gold.sourcePath), true)
  assert.equal(suit.item.flags === suitFlags, true, 'restored suit flags identity')
  assert.equal(suitFlags._set === suitSet, true, 'restored suit flags set identity')
})
test('malformed startup provenance and overlapping candidate Gold grids reject before allocations or world state change', async t => {
  const f = await setup(t),
    server = f.create()
  await server.loadWorld()
  assertStarter(server)
  adjust(server, -400)
  adjust(server, 7)
  const before = checkpoint(server),
    pools = poolUsed(server),
    registry = server.world.entityManager.entities,
    inventory = server.player.critter.inventory
  for (const kind of ['missing', 'identity', 'gold-id', 'suit-id', 'extra', 'grid-overlap']) {
    const bad: any = structuredClone(before)
    bad.savedAt = new Date().toISOString()
    if (kind === 'missing') bad.originalStartup = null
    if (kind === 'identity') bad.originalStartup.contentIdentity = '0'.repeat(64)
    if (kind === 'gold-id') bad.originalStartup.goldId = server.player.critter.goldId
    if (kind === 'suit-id') bad.originalStartup.clothingId = 'other'
    if (kind === 'extra') bad.originalStartup.quantity = 400
    if (kind === 'grid-overlap')
      bad.ownership.items.find(row => row.id === server.player.critter.goldId).inventoryLocation = 2
    assert.throws(
      () => server.validateCheckpoint(bad),
      error => error instanceof Error && 'code' in error && error.code === 'CHECKPOINT_INVALID',
      kind,
    )
    assert.equal(server.world.entityManager.entities === registry, true, 'invalid restore preserves registry')
    assert.equal(server.player.critter.inventory === inventory, true, 'invalid restore preserves inventory')
    assert.deepEqual(poolUsed(server), pools)
    assert.deepEqual(checkpoint(server), before)
  }
})
test('source currency insertion reads current authoritative carrying capacity after a legitimate attribute purchase', async t => {
  const f = await setup(t),
    server = f.create()
  await server.loadWorld()
  assertStarter(server)
  const purchased = server.buyAttribute({
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 1,
    actorId: '0',
    type: 'buy-attribute',
    statId: 'strength',
    expectedRevision: server.revision,
  })
  assert.equal(purchased.ok, true, purchased.message)
  assert.equal(purchased.result.inventory.carrying.capacity, 4500)
  assertClientInventory(purchased.result.inventory, server.startingInventory.snapshot(), 400, 4500)
  adjust(server, -400)
  const capacity = server.progression.carryCapacity.bind(server.progression),
    reads: number[] = []
  server.progression.carryCapacity = () => {
    const result = capacity()
    reads.push(result)
    return result
  }
  adjust(server, 3)
  assert.equal(server.gold.amount('0'), 3)
  assert.ok(reads.length > 0)
  assert.ok(reads.every(value => value === 4500))
})
test('unsupported live progression and overlapping owned currency opt-ins fail closed without publishing starter births', async t => {
  for (const kind of ['unsupported-progression', 'different-baseline', 'overlapping-gold']) {
    const f = await setup(t, files => {
      const rewrite = (name: string, change: (document: any) => void) => {
        const value = JSON.parse(files.get(name)!.toString())
        change(value)
        files.set(name, Buffer.from(JSON.stringify(value)))
      }
      if (kind === 'unsupported-progression')
        rewrite('16086.json', value => {
          value.Critter.progressionSupported = false
        })
      if (kind === 'different-baseline')
        rewrite('rules/Progression.json', value => {
          value.baseline.attributes.strength = 9
        })
      if (kind === 'overlapping-gold')
        files.set(
          'rules/Gold.json',
          Buffer.from(
            JSON.stringify({
              format: 'openarcanum-gold',
              version: 1,
              basicPrototypeId: 9056,
              prototypeId: 9076,
              template: { Base: { prototype: 9076 } },
              existingIds: [],
              insertionProfile: 'owned-single-cell-v1',
              recipientIds: [PC],
            }),
          ),
        )
    })
    const server = f.create()
    await assert.rejects(server.start(), /reviewed default|original starting|Original startup|cannot overlap/)
    assert.equal(server.started, false)
    assert.equal(server.httpServer?.listening ?? false, false)
    assert.equal(server.world.entityManager.entities.size, 0)
    assert.equal(server.startingInventory?.snapshot() ?? null, null)
    assert.equal(server.player.critter.inventoryIndex, 0)
    assert.equal(server.player.critter.goldId, null)
  }
})
test('owner inventory is private on real sockets and public snapshots expose neither startup marker nor held currency identities', {
  timeout: 8000,
}, async t => {
  const f = await setup(t),
    server = f.create(),
    session = await server.start(),
    { marker } = assertStarter(server)
  const owner = await f.connect(session, 'owner'),
    observer = await f.connect(session, 'observer')
  const envelope = { version: AUTHORITY_PROTOCOL_VERSION, id: 1, actorId: '0', type: 'inventory' }
  const inventory = await owner.socket.timeout(3000).emitWithAck('authority:command', envelope)
  assert.equal(inventory.ok, true, inventory.message)
  assert.equal(inventory.result.items.find(row => row.id === marker.goldId).quantity, 400)
  assert.equal(inventory.result.carrying.weight, 40)
  assert.equal(inventory.result.carrying.capacity, 4000)
  assertClientInventory(inventory.result, marker)
  const denied = await observer.socket.timeout(3000).emitWithAck('authority:command', envelope)
  assert.equal(denied.ok, false)
  assert.equal(denied.code, 'FORBIDDEN')
  server.publish(false)
  const late = await f.connect(session, 'observer')
  for (const snapshot of [
    owner.joined.snapshot,
    observer.joined.snapshot,
    late.joined.snapshot,
    server.getSnapshot(),
    ...observer.snapshots,
  ]) {
    const encoded = JSON.stringify(snapshot)
    for (const hidden of [
      marker.goldId,
      marker.clothingId,
      marker.contentIdentity,
      'Owned source Gold',
      'Owned source suit',
    ])
      assert.equal(encoded.includes(hidden), false)
    assert.equal(Object.hasOwn(snapshot, 'originalStartup'), false)
    assert.equal(Object.hasOwn(snapshot, 'currency'), false)
    assert.deepEqual(snapshot.itemLifecycle.objects, [])
    assert.equal(
      encoded.includes('weightProfile'),
      false,
      'the source carrying capability stays in owner-private inventory replies',
    )
  }
})

for (const phase of ['before-allocation', 'after-apply'] as const)
  test(`stopping a deferred ${phase} startup cancels load and releases the complete pending batch before any listener or notification`, {
    timeout: 8000,
  }, async t => {
    const f = await setup(t),
      server = f.create(),
      original = api.AssetLoader.prototype.loadJsonFile
    let enter!: () => void, release!: () => void
    const entered = new Promise<void>(resolve => {
        enter = resolve
      }),
      gate = new Promise<void>(resolve => {
        release = resolve
      })
    const filename = phase === 'before-allocation' ? 'rules/OriginalStartup.json' : 'rules/Equipment.json'
    api.AssetLoader.prototype.loadJsonFile = async function (name: string) {
      if (name === filename) {
        enter()
        await gate
      }
      return original.call(this, name)
    }
    let notifications = 0,
      manager: any,
      actor: any,
      beforePools: any,
      rollbackCount = 0
    const registration = api.Manager.prototype.prepareStagedEntities
    api.Manager.prototype.prepareStagedEntities = function (allocations: any[]) {
      manager = this
      actor = this.entities.get('0')
      beforePools = poolUsed({ world: { entityManager: this } })
      this.messenger.listenTo(api.Manager.ENTITY_CREATED, () => notifications++)
      const prepared = registration.call(this, allocations),
        rollback = prepared.rollback.bind(prepared)
      return {
        ...prepared,
        rollback() {
          rollbackCount++
          rollback()
        },
      }
    }
    try {
      const starting = server.start(),
        rejected = assert.rejects(starting, /cancelled/)
      await entered
      if (phase === 'after-apply') {
        assert.equal(server.player.critter.inventoryIndex, 2)
        assert.equal(server.startingInventory.snapshot().phase, 'complete')
      }
      const stopping = server.stop()
      release()
      await Promise.all([rejected, stopping])
      assert.equal(server.started, false)
      assert.equal(server.stopped, true)
      assert.equal(server.timer, null)
      assert.equal(server.httpServer?.listening ?? false, false)
      assert.equal(server.world.entityManager.entities.size, 0)
      assert.equal(server.startingInventory?.snapshot() ?? null, null)
      assert.equal(notifications, 0)
      if (phase === 'after-apply') {
        assert.equal(rollbackCount, 1)
        assert.equal(actor.critter.inventoryIndex, 0)
        assert.equal(actor.critter.goldId, null)
        const after = poolUsed({ world: { entityManager: manager } })
        assert.equal(after.gold, beforePools.gold - 1)
        assert.equal(after.armor, beforePools.armor - 1)
      }
      await assert.rejects(server.start(), /twice/)
    } finally {
      release()
      api.AssetLoader.prototype.loadJsonFile = original
      api.Manager.prototype.prepareStagedEntities = registration
    }
  })
test('stopping between real listener activation and its startup continuation closes the socket without starting simulation', {
  timeout: 8000,
}, async t => {
  const f = await setup(t),
    server = f.create(),
    listen = http.Server.prototype.listen
  let enter!: () => void, release!: () => void
  const entered = new Promise<void>(resolve => {
      enter = resolve
    }),
    gate = new Promise<void>(resolve => {
      release = resolve
    })
  http.Server.prototype.listen = function (...args: any[]) {
    const callback = args.at(-1)
    if (args[0]?.host === '127.0.0.1' && args[0]?.signal && typeof callback === 'function')
      args[args.length - 1] = () => {
        enter()
        void gate.then(callback)
      }
    return Reflect.apply(listen, this, args)
  }
  try {
    const starting = server.start(),
      rejected = assert.rejects(starting, /cancelled/)
    await entered
    assert.equal(server.httpServer.listening, true)
    assert.equal(server.started, false)
    const stopping = server.stop()
    release()
    await Promise.all([stopping, rejected])
    assert.equal(server.httpServer.listening, false)
    assert.equal(server.httpServer.address(), null)
    assert.equal(server.timer, null)
    assert.equal(server.started, false)
    assert.equal(server.world.entityManager.entities.size, 0)
  } finally {
    release()
    http.Server.prototype.listen = listen
  }
})
test('a postcommit startup observer fault cannot trigger rollback or replace its original failure with a published-transaction error', {
  timeout: 8000,
}, async t => {
  const f = await setup(t),
    server = f.create(),
    registration = api.Manager.prototype.prepareStagedEntities
  let rollbackCount = 0,
    actor: any,
    observed: any
  api.Manager.prototype.prepareStagedEntities = function (allocations: any[]) {
    const manager = this
    actor = manager.entities.get('0')
    manager.messenger.listenTo(api.Manager.ENTITY_CREATED, () => {
      observed = {
        inventory: structuredClone(actor.critter.inventory),
        cache: actor.critter.goldId,
        objects: allocations.map(value => manager.entities.get(value.entity.id)),
      }
      throw new Error('owned startup observer failure')
    })
    const prepared = registration.call(this, allocations),
      rollback = prepared.rollback.bind(prepared)
    return {
      ...prepared,
      rollback() {
        rollbackCount++
        rollback()
      },
    }
  }
  try {
    await assert.rejects(server.start(), /owned startup observer failure/)
    assert.equal(rollbackCount, 0)
    assert.equal(observed.inventory.length, 2)
    assert.equal(observed.objects.length, 2)
    assert.ok(observed.objects.every(Boolean))
    assert.equal(actor.critter.inventoryIndex, 2)
    assert.equal(actor.critter.goldId, observed.cache)
    assert.equal(server.startingInventory.snapshot().phase, 'complete')
    assert.equal(server.started, false)
    assert.equal(server.httpServer?.listening ?? false, false)
    await server.stop()
  } finally {
    api.Manager.prototype.prepareStagedEntities = registration
  }
})
