const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const { ownedGroundOrderFixture } = require('./fixtures/owned-ground-order.cts') as { ownedGroundOrderFixture: import('./fixtures/owned-ground-order.cts').OwnedGroundOrderFixture }
const { GROUND_ITEM_ID: A, SECOND_GROUND_ITEM_ID: B, DOOR_ID } = require('../../../examples/inventory-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..'), source = path.join(root, '@openarcanum/agate/src')
const DESTINATION = [5, 5], ITEMS: string[] = [A, B]
let createAuthorityServer

before(async () => {
  const { build } = await import('esbuild')
  const built = await build({ absWorkingDir: root,
    stdin: { contents: "export { createAuthorityServer } from './server/authority/AuthorityServer.ts';", resolveDir: source, sourcefile: 'owned-ground-order-tests.ts' },
    bundle: true, platform: 'node', format: 'cjs', target: 'node24', write: false,
    external: ['electron', 'workerpool'], loader: { '.glsl': 'text' } })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'; compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  createAuthorityServer = compiled.exports.createAuthorityServer
})

const fixture = (t: import('node:test').TestContext, modify?: (dataPath: string) => Promise<void>) => ownedGroundOrderFixture(createAuthorityServer, t, modify)

const ids = server => server.getSnapshot().groundItems.filter(row => ITEMS.includes(row.id)).map(row => row.id)
const order = server => structuredClone(server.groundOrder.snapshot())
const state = server => ({ order: order(server), ownership: server.ownership.checkpointStates(), ground: server.getSnapshot().groundItems,
  location: [server.player.base.location.x, server.player.base.location.y], revision: server.revision })
const transfer = (context, kind, id) => context.command(kind, { [kind === 'drop' ? 'itemId' : 'targetId']: id, expectedRevision: context.server.revision })
async function approach(context, id) {
  const result = await context.command('use', { targetId: id })
  assert.equal(result.ok, true)
  if (result.status === 'accepted') context.finish()
  assert.equal(context.server.lastCommand.status, 'completed')
}
async function gather(context) {
  assert.deepEqual(ids(context.server), [A, B])
  for (const id of ITEMS) { await approach(context, id); assert.equal((await transfer(context, 'pickup', id)).ok, true) }
  assert.deepEqual(ids(context.server), [])
  const moved = await context.command('move', { target: DESTINATION })
  assert.equal(moved.ok, true); if (moved.status === 'accepted') context.finish()
  assert.deepEqual([context.server.player.base.location.x, context.server.player.base.location.y], DESTINATION)
  for (const id of ITEMS) assert.equal((await transfer(context, 'drop', id)).ok, true)
  assert.deepEqual(ids(context.server), [A, B])
  for (const row of context.server.getSnapshot().groundItems.filter(row => ITEMS.includes(row.id))) assert.deepEqual(row.location, DESTINATION)
}
async function reinsertFirst(context) {
  assert.equal((await transfer(context, 'pickup', A)).ok, true)
  assert.deepEqual(ids(context.server), [B])
  assert.equal((await transfer(context, 'drop', A)).ok, true)
  assert.deepEqual(ids(context.server), [B, A])
}
function exactAllocations(server, expected: ReadonlyMap<string, any>) {
  for (const [id, entity] of expected) {
    assert.ok(server.ownership.items.get(id).entity === entity, 'owned item allocation retained')
    assert.ok(server.world.entityManager.entities.get(entity.id) === entity, 'Manager allocation retained')
    assert.ok(server.map.getTile(entity.base.location.x, entity.base.location.y).Generic[entity.id] === entity, 'exact item tile registration')
  }
}

test('declared equal-key owned pebbles share a tile and pickup/redrop changes physical order without replacing either allocation', async t => {
  const f = await fixture(t), context = await f.start(), { server } = context
  assert.ok(server.groundOrder, 'explicit owned GroundOrder rule bound')
  const expected = new Map<string, any>(ITEMS.map(id => [id, server.ownership.items.get(id).entity]))
  for (const entity of expected.values()) {
    assert.equal(entity.base.type, 'Generic'); assert.equal(entity.base.prototype, 900007)
    assert.equal(entity.base.flags.has('Flat'), false)
    assert.deepEqual([entity.base.offset?.x ?? 0, entity.base.offset?.y ?? 0], [0, 0], 'same native ordering key inputs')
  }
  await gather(context)
  const first = order(server)
  await reinsertFirst(context)
  assert.notDeepEqual(order(server), first, 'equal poses cannot reconstruct changed insertion history')
  assert.deepEqual(server.ownership.groundItems().filter(row => ITEMS.includes(row.id)).map(row => row.id), [B, A])
  exactAllocations(server, expected)
  assert.equal(server.player.critter.inventoryIndex, 0)
  assert.doesNotThrow(() => server.ownership.checkpointStates())
})

test('ordinary save/load rewinds exact order and fresh-host restore preserves a later equal-key insertion history', async t => {
  const f = await fixture(t), first = await f.start(), retained = new Map<string, any>(ITEMS.map(id => [id, first.server.ownership.items.get(id).entity]))
  await gather(first)
  assert.equal((await first.command('save')).ok, true)
  const oldBytes = await fs.readFile(f.checkpointPath, 'utf8'), old = JSON.parse(oldBytes)
  assert.equal(old.version, 71); assert.match(old.rulesVersion, /object-terrain-runtime-references-source-ground-order-light-population-townmap-notes-skill-purchases-script-health-recovery-potions-eye-candy-item-decay-canonical-resources-item-spell-goals-live-casting-cancellation-realtime-actions-source-spell-world-source-pc-idle-checkpoints-junk-pile-maintenance-ordinary-item-actions-native-dialogue-rewards-original-script-loops-actor-metadata-native-vicinity-source-npc-idle-checkpoints-scalar-null-selectors-talk-hooks-queued-actor-turns-shared-animation-scheduler-npc-run-checkpoints-npc-movement-registry-source-equipment-source-npc-recurring-agendas-native-npc-pickup-targets-original-apprentice-training-source-pc-resting-standalone-source-resources-source-pc-nonfatal-script-damage-active-native-npc-healing-checkpoints-authoritative-ammunition-defender-attack-payload-portal-frame-data-concurrent-tasks-use-object-move-near-source-npc-portal-approach-script-portal-toggle-item-use-request-source-locks-starting-clothing-native-placement-pc-corpse-expiry-v102$/)
  assert.deepEqual(old.groundOrder, order(first.server))
  await reinsertFirst(first)
  assert.equal((await first.command('load')).ok, true)
  assert.deepEqual(ids(first.server), [A, B]); assert.deepEqual(order(first.server), old.groundOrder)
  exactAllocations(first.server, retained)
  assert.equal(await fs.readFile(f.checkpointPath, 'utf8'), oldBytes)
  await reinsertFirst(first)
  assert.equal((await first.command('save')).ok, true)
  const savedBytes = await fs.readFile(f.checkpointPath, 'utf8'), saved = JSON.parse(savedBytes)
  await first.server.stop()
  const fresh = await f.start(), freshRefs = new Map<string, any>(ITEMS.map(id => [id, fresh.server.ownership.items.get(id).entity]))
  for (const id of ITEMS) assert.ok(freshRefs.get(id) !== retained.get(id), 'fresh world owns fresh allocation')
  assert.equal((await fresh.command('load')).ok, true)
  assert.deepEqual(order(fresh.server), saved.groundOrder); assert.deepEqual(ids(fresh.server), [B, A])
  exactAllocations(fresh.server, freshRefs)
  assert.equal(await fs.readFile(f.checkpointPath, 'utf8'), savedBytes)
})

test('drop resets a nonzero owned offset and held save/load retains the relocated pose instead of the initial source pose', async t => {
  const f = await fixture(t, async dataPath => {
    const file = path.join(dataPath, A), value = JSON.parse(await fs.readFile(file, 'utf8'))
    value.Base.offset = [11, -8]; await fs.writeFile(file, JSON.stringify(value))
  }), first = await f.start()
  await gather(first)
  const entity = first.server.ownership.items.get(A).entity
  assert.deepEqual([entity.base.offset.x, entity.base.offset.y], [0, 0])
  assert.equal((await transfer(first, 'pickup', A)).ok, true)
  assert.deepEqual([entity.base.location.x, entity.base.location.y], DESTINATION)
  assert.equal((await first.command('save')).ok, true)
  const saved = JSON.parse(await fs.readFile(f.checkpointPath, 'utf8')), savedRow = saved.ownership.items.find(row => row.id === A)
  assert.deepEqual(savedRow.nativePose.location, DESTINATION); assert.deepEqual(savedRow.nativePose.offset, [0, 0])
  assert.equal(savedRow.groundLocation, null)
  assert.equal((await transfer(first, 'drop', A)).ok, true)
  assert.equal((await first.command('load')).ok, true)
  assert.deepEqual(order(first.server), saved.groundOrder)
  assert.deepEqual([entity.base.location.x, entity.base.location.y], DESTINATION)
  assert.equal(entity.ground, false)
  await first.server.stop()
  const fresh = await f.start()
  assert.equal((await fresh.command('load')).ok, true)
  const restored = fresh.server.ownership.items.get(A).entity
  assert.deepEqual([restored.base.location.x, restored.base.location.y, restored.base.offset.x, restored.base.offset.y], [...DESTINATION, 0, 0])
  assert.deepEqual(order(fresh.server), saved.groundOrder)
})

test('bound checkpoint order is required and malformed candidates reject before changing ownership or order', async t => {
  const f = await fixture(t), context = await f.start(), { server } = context
  await gather(context); await reinsertFirst(context)
  const valid = server.createCheckpoint(), before = state(server)
  for (const change of [value => { delete value.groundOrder }, value => { value.groundOrder = null }, value => { value.groundOrder = {} }]) {
    const changed = structuredClone(valid); change(changed)
    assert.throws(() => server.validateCheckpoint(changed), { code: 'CHECKPOINT_INVALID' })
    assert.deepEqual(state(server), before)
  }
})

test('late checkpoint apply fault rolls ordered buckets, ownership, and exact collection references back together', async t => {
  const f = await fixture(t), context = await f.start(), { server } = context
  await gather(context)
  const old = server.createCheckpoint()
  await reinsertFirst(context)
  const before = state(server), registry = server.world.entityManager.entities, tile = server.map.getTile(...DESTINATION), bucket = tile.Generic
  const candidate = server.validateCheckpoint(old), door = server.doors.states.get(DOOR_ID)
  server.doors.states.set(DOOR_ID, new Proxy(door, { defineProperty() { throw new Error('owned order late door fault') } }))
  try { assert.throws(() => server.applyCheckpoint(candidate), { code: 'CHECKPOINT_INVALID' }) }
  finally { server.doors.states.set(DOOR_ID, door) }
  assert.deepEqual(state(server), before)
  assert.ok(server.world.entityManager.entities === registry, 'rollback retained Manager registry')
  assert.ok(tile.Generic === bucket, 'rollback retained exact tile bucket')
})

test('pickup preflight failure leaves both equal-key floor memberships and their order unchanged', async t => {
  const f = await fixture(t), context = await f.start(), { server } = context
  await gather(context)
  const before = state(server), component = server.player.critter, original = Object.getOwnPropertyDescriptor(component, 'inventoryIndex')
  const tile = server.map.getTile(...DESTINATION), bucket = tile.Generic
  Object.defineProperty(component, 'inventoryIndex', { value: 0, writable: false, configurable: true })
  try { assert.equal((await transfer(context, 'pickup', A)).code, 'INVENTORY_UNAVAILABLE') }
  finally { if (original) Object.defineProperty(component, 'inventoryIndex', original); else Reflect.deleteProperty(component, 'inventoryIndex') }
  assert.deepEqual(state(server), before)
  assert.ok(tile.Generic === bucket, 'failed pickup did not install a tile copy')
})

test('malformed owned order declarations cannot omit a supported item or grant ordering to a missing or duplicate fixed item', async t => {
  for (const items of [[A, B], [A, A], [A, 'Inventory workshop/Sector/0/0/Generic/missing.json'], null]) {
    const f = await fixture(t, async dataPath => {
      await fs.writeFile(path.join(dataPath, 'rules/GroundOrder.json'), JSON.stringify({ format: 'openarcanum-owned-ground-order', version: 1, items }))
    })
    await assert.rejects(f.start(), /ground|order/i)
  }
})

async function snapshotAt(client, revision: number) {
  const current = client.snapshots.findLast(row => row.revision >= revision)
  if (current) return current
  return new Promise<any>((resolve, reject) => {
    const timer = setTimeout(() => { client.socket.off('authority:snapshot', receive); reject(new Error('owned ground observer snapshot timeout')) }, 3000)
    const receive = value => { if (value.revision >= revision) { clearTimeout(timer); client.socket.off('authority:snapshot', receive); resolve(value) } }
    client.socket.on('authority:snapshot', receive)
  })
}
function noPrivateOwnership(value: unknown) {
  if (!value || typeof value !== 'object') return
  for (const [key, child] of Object.entries(value)) {
    assert.equal(['inventory', 'inventoryIndex', 'inventorySource', 'parent', 'slot'].includes(key), false, 'public packet has no private ownership property')
    noPrivateOwnership(child)
  }
}
test('authenticated owner and observer see the same committed floor order while private possession and mutation remain owner-only', async t => {
  const f = await fixture(t), local = await f.start(true), owner = await local.connect('owner'), observer = await local.connect('observer')
  const context = { ...local, command: owner.send }
  assert.equal(observer.joined.role, 'observer')
  await gather(context); await reinsertFirst(context)
  const visible = await snapshotAt(observer, local.server.revision)
  assert.deepEqual(visible.groundItems.filter(row => ITEMS.includes(row.id)).map(row => row.id), [B, A])
  noPrivateOwnership(visible)
  assert.equal((await observer.send('pickup', { targetId: B, expectedRevision: visible.revision })).code, 'FORBIDDEN')
  const picked = await transfer(context, 'pickup', B)
  assert.equal(picked.ok, true)
  assert.ok(picked.result.inventory.items.some(row => row.id === B), 'private owner ACK contains the held allocation')
  const hidden = await snapshotAt(observer, local.server.revision)
  assert.deepEqual(hidden.groundItems.filter(row => ITEMS.includes(row.id)).map(row => row.id), [A])
  noPrivateOwnership(hidden)
  const late = await local.connect('observer')
  assert.deepEqual(late.joined.snapshot.groundItems.filter(row => ITEMS.includes(row.id)).map(row => row.id), [A])
  noPrivateOwnership(late.joined.snapshot)
})
