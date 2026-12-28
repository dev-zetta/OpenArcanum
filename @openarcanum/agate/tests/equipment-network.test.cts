import type { AuthorityServer } from '../dist-types/server/authority/AuthorityServer'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const {
  generate,
  MAP_ID,
  ARMORY_ID,
  SWORD_ID,
  AXE_ID,
  ARMOR_ID,
  SHIELD_ID,
} = require('../../../examples/inventory-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..')
let protocol: number, rules: string
let checkpointSchemaVersion: number
let make: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer
before(async () => {
  const { build } = await import('esbuild')
  const bundle = await build({
    stdin: {
      contents: `
    export { CHECKPOINT_SCHEMA_VERSION, createAuthorityServer } from './server/authority/AuthorityServer.ts'
    export { AUTHORITY_PROTOCOL_VERSION } from './shared/AuthorityProtocol'
    export { CHECKPOINT_RULES_VERSION } from './server/authority/ContentIdentity'`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'equipment-network-tests.ts',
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
  compiled._compile(bundle.outputFiles[0].text, compiled.filename)
  make = compiled.exports.createAuthorityServer
  protocol = compiled.exports.AUTHORITY_PROTOCOL_VERSION
  rules = compiled.exports.CHECKPOINT_RULES_VERSION
  checkpointSchemaVersion = compiled.exports.CHECKPOINT_SCHEMA_VERSION
})

async function fixture(t: import('node:test').TestContext) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'arcanum-equipment-network-'))
  await generate(directory)
  const dataPath = path.join(directory, 'data'),
    checkpointPath = path.join(directory, 'checkpoint.json')
  const servers: AuthorityServer[] = [],
    clients: ReturnType<typeof io>[] = []
  t.after(async () => {
    clients.forEach(client => client.disconnect())
    for (const server of servers) await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  async function start() {
    const server = make({ dataPath, mapId: MAP_ID, checkpointPath, tickMs: 1000 })
    servers.push(server)
    const session = await server.start()
    clearInterval(server.timer)
    server.timer = null
    const observed: unknown[] = []
    async function connect(role: 'owner' | 'observer') {
      const client = io(session.url, {
        auth: { version: protocol, token: role === 'owner' ? session.ownerToken : session.observerToken },
        transports: ['websocket'],
        autoConnect: false,
        reconnection: false,
        forceNew: true,
      })
      clients.push(client)
      if (role === 'observer') client.on('authority:snapshot', value => observed.push(value))
      await new Promise<void>((resolve, reject) => {
        client.once('connect', resolve)
        client.once('connect_error', reject)
        client.connect()
      })
      const joined = await client.timeout(3000).emitWithAck('authority:join', { version: protocol })
      assert.equal(joined.ok, true)
      return client
    }
    const owner = await connect('owner'),
      observer = await connect('observer')
    let id = 0
    const command = (type: string, fields: object = {}, client = owner) =>
      client
        .timeout(3000)
        .emitWithAck('authority:command', { version: protocol, id: ++id, actorId: '0', type, ...fields })
    const change = (type: string, fields: object = {}, client = owner) =>
      command(type, { expectedRevision: server.revision, ...fields }, client)
    const approach = async () => {
      const result = await command('use', { targetId: ARMORY_ID })
      assert.equal(result.ok, true, result.message)
      if (result.status === 'accepted') server.advanceMovement(performance.now() + 120000)
      assert.equal(server.movement, null)
      assert.equal((await command('inspect', { targetId: ARMORY_ID })).ok, true)
    }
    const collect = async () => {
      await approach()
      const result = await change('take-all', { targetId: ARMORY_ID })
      assert.equal(result.ok, true, result.message)
      assert.equal(result.result.itemIds.length, 4)
      return result.result.inventory
    }
    return { server, command, change, approach, collect, owner, observer, observed }
  }
  return { start, directory, dataPath, checkpointPath }
}
const loadout = value => value.result.inventory.equipment
const slot = (view, name) => view.slots.find(value => value.slot === name)
const pose = (server: AuthorityServer) => server.getSnapshot().actors[0].appearance
const preserved = (server: AuthorityServer) =>
  JSON.stringify({
    ownership: server.ownership.checkpointStates(),
    equipment: server.equipment.checkpointState(),
    character: server.progression.checkpointState(),
    appearance: pose(server),
    revision: server.revision,
  })

test('authenticated equipment loop owns real items, swaps atomically, preserves weight and privately reports original Strength penalties', async t => {
  const f = await (await fixture(t)).start()
  const items = await f.collect(),
    weight = items.carrying.weight
  assert.deepEqual(new Set(items.items.map(value => value.id)), new Set([SWORD_ID, AXE_ID, ARMOR_ID, SHIELD_ID]))
  assert.equal(items.equipment.supported, true)
  const inventoryIdentity = JSON.stringify(f.server.ownership.checkpointStates())
  assert.equal((await f.change('equip', { itemId: SWORD_ID, slot: 'weapon' })).ok, true)
  assert.equal(pose(f.server).weapon, 'Unarmed', 'weapons are sheathed outside combat mode')
  let result = await f.change('equip', { itemId: ARMOR_ID, slot: 'torso' })
  assert.equal(result.ok, true, result.message)
  assert.equal(loadout(result).armorClass, 3)
  assert.equal(pose(f.server).armor, 'Leather')
  result = await f.change('equip', { itemId: SHIELD_ID, slot: 'shield' })
  assert.equal(loadout(result).armorClass, 6)
  result = await f.change('combat-mode', { enabled: true })
  assert.equal(result.ok, true)
  assert.equal(pose(f.server).weapon, 'Sword')
  assert.equal(pose(f.server).shield, 'Shield')
  const before = preserved(f.server)
  assert.equal((await f.change('equip', { itemId: AXE_ID, slot: 'weapon' })).code, 'HANDEDNESS_CONFLICT')
  assert.equal(preserved(f.server), before)
  assert.equal((await f.change('unequip', { slot: 'shield' })).ok, true)
  result = await f.change('equip', { itemId: AXE_ID, slot: 'weapon' })
  assert.equal(result.ok, true, 'low Strength allows wielding and applies an attack penalty')
  assert.equal(loadout(result).weapon.strengthPenalty, 20)
  assert.equal(slot(loadout(result), 'weapon').itemId, AXE_ID)
  assert.equal(result.result.inventory.items.find(value => value.id === SWORD_ID).equippedSlot, undefined)
  assert.equal(pose(f.server).weapon, 'Axe')
  result = await f.change('buy-attribute', { statId: 'strength' })
  assert.equal(result.ok, true)
  assert.equal(loadout(result).weapon.strengthPenalty, 15)
  assert.equal(
    JSON.stringify(f.server.ownership.checkpointStates()),
    inventoryIdentity,
    'equipping neither transfers nor creates items',
  )
  assert.equal(result.result.inventory.carrying.weight, weight)
  const read = await f.command('inventory')
  for (const row of read.result.items) {
    assert.ok(row.equipSlots?.length)
    assert.equal(
      f.server.ownership.items.get(row.id).entity.item.invLocation,
      f.server.ownership.items.get(row.id).invLocation,
      'source grid locations and reciprocal owner-list slots remain independent of the equipment ledger',
    )
  }
  await new Promise(resolve => setImmediate(resolve))
  assert.ok(f.observed.length)
  for (const snapshot of [...f.observed, f.server.getSnapshot()]) {
    const text = JSON.stringify(snapshot)
    for (const privateKey of [
      'equipment',
      'itemId',
      'equipSlots',
      'equippedSlot',
      'armorClass',
      'strengthPenalty',
      'slots',
    ])
      assert.equal(text.includes(`"${privateKey}":`), false, privateKey)
    for (const id of [SWORD_ID, AXE_ID, ARMOR_ID, SHIELD_ID]) assert.equal(text.includes(id), false)
  }
})

test('equipment rejects stale/foreign/forged and paused actions and requires unequipping before an ownership transfer', async t => {
  const f = await (await fixture(t)).start()
  const early = await f.change('equip', { itemId: SWORD_ID, slot: 'weapon' })
  assert.equal(early.code, 'UNKNOWN_ITEM')
  await f.collect()
  const revision = f.server.revision
  assert.equal((await f.change('equip', { itemId: SWORD_ID, slot: 'weapon' })).ok, true)
  for (const [type, fields, expected, client] of [
    ['unequip', { slot: 'weapon', expectedRevision: revision }, 'STALE_REVISION', f.owner],
    ['equip', { itemId: SHIELD_ID, slot: 'weapon' }, 'INCOMPATIBLE_ITEM', f.owner],
    ['equip', { itemId: AXE_ID, slot: 'weapon', damage: 999 }, 'INVALID_COMMAND', f.owner],
    ['unequip', { slot: 'invented' }, 'INVALID_COMMAND', f.owner],
    ['combat-mode', { enabled: 1 }, 'INVALID_COMMAND', f.owner],
    ['combat-mode', { enabled: true }, 'FORBIDDEN', f.observer],
  ] as const) {
    const before = preserved(f.server)
    assert.equal((await f.change(type, fields, client)).code, expected)
    assert.equal(preserved(f.server), before)
  }
  let before = preserved(f.server)
  assert.equal((await f.change('put', { itemId: SWORD_ID, targetId: ARMORY_ID })).code, 'ITEM_EQUIPPED')
  assert.equal(preserved(f.server), before)
  assert.equal((await f.command('pause')).ok, true)
  before = preserved(f.server)
  assert.equal((await f.change('unequip', { slot: 'weapon' })).code, 'PAUSED')
  assert.equal(preserved(f.server), before)
  assert.equal((await f.command('resume')).ok, true)
  assert.equal((await f.change('unequip', { slot: 'weapon' })).ok, true)
  assert.equal((await f.change('put', { itemId: SWORD_ID, targetId: ARMORY_ID })).ok, true)
  assert.equal((await f.change('equip', { itemId: SWORD_ID, slot: 'weapon' })).code, 'UNKNOWN_ITEM')
})

test('equipment checkpoints restore across fresh hosts and reject loadouts contradicting saved ownership without changing live state', async t => {
  const context = await fixture(t),
    f = await context.start()
  await f.collect()
  await f.change('equip', { itemId: AXE_ID, slot: 'weapon' })
  await f.change('equip', { itemId: ARMOR_ID, slot: 'torso' })
  await f.change('combat-mode', { enabled: true })
  assert.equal((await f.command('save')).ok, true)
  const document = JSON.parse(await fs.readFile(context.checkpointPath, 'utf8'))
  assert.equal(document.version, checkpointSchemaVersion)
  assert.equal(document.rulesVersion, rules)
  const equipment = f.server.equipment.view(),
    ownership = f.server.ownership.checkpointStates(),
    appearance = pose(f.server)
  await f.server.stop()
  const fresh = await context.start()
  assert.equal((await fresh.command('load')).ok, true)
  assert.deepEqual(fresh.server.equipment.view(), equipment)
  assert.deepEqual(fresh.server.ownership.checkpointStates(), ownership)
  assert.deepEqual(pose(fresh.server), appearance)
  await fresh.change('unequip', { slot: 'torso' })
  assert.equal(pose(fresh.server).armor, 'Coat')
  for (const alter of [
    value => {
      slot(value.equipment, 'shield').itemId = SHIELD_ID
    },
    value => {
      slot(value.equipment, 'torso').itemId = SWORD_ID
    },
    value => {
      value.equipment.slots.pop()
    },
    value => {
      value.equipment.combatMode = 'yes'
    },
    value => {
      const actor = value.ownership.owners.find(row => row.id === '16086.json'),
        armory = value.ownership.owners.find(row => row.id === ARMORY_ID)
      const axe = actor.items.find(row => row.id === AXE_ID)
      actor.items = actor.items.filter(row => row.id !== AXE_ID)
      actor.inventoryIndex--
      armory.items.push({ ...axe, slot: 0 })
      armory.inventoryIndex++
      value.ownership.items.find(row => row.id === AXE_ID).parent = ARMORY_ID
    },
    value => {
      value.version = 12
    },
  ]) {
    const invalid = structuredClone(document)
    alter(invalid)
    await fs.writeFile(context.checkpointPath, JSON.stringify(invalid))
    const before = preserved(fresh.server)
    const ack = await fresh.command('load')
    assert.equal(ack.ok, false)
    assert.equal(ack.code, invalid.version === 12 ? 'CHECKPOINT_INCOMPATIBLE' : 'CHECKPOINT_INVALID')
    // The failed operation publishes its status, but never applies candidate gameplay state.
    const expected = JSON.parse(before)
    expected.revision = fresh.server.revision
    assert.equal(preserved(fresh.server), JSON.stringify(expected))
  }
})

test('changed equipment metadata rejects ownership mutations before commit and public pose projections stay readable', async t => {
  const f = await (await fixture(t)).start()
  await f.approach()
  const item = f.server.ownership.items.get(SWORD_ID).entity as unknown as { weapon: { speedFactor: number } }
  const before = f.server.ownership.checkpointStates(),
    revision = f.server.revision,
    appearance = pose(f.server)
  Object.defineProperty(item.weapon, 'speedFactor', {
    value: item.weapon.speedFactor + 1,
    configurable: true,
    writable: true,
  })
  const result = await f.change('take-all', { targetId: ARMORY_ID })
  assert.equal(result.code, 'EQUIPMENT_UNAVAILABLE')
  assert.deepEqual(f.server.ownership.checkpointStates(), before)
  assert.equal(f.server.revision, revision)
  assert.deepEqual(pose(f.server), appearance)
  assert.equal((await f.command('inventory')).code, 'EQUIPMENT_UNAVAILABLE')
})
