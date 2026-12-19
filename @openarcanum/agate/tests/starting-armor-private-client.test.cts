// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const output = await build({
    stdin: {
      contents:
        "export * from './client/PrivateInventory';export {default as ClientEngine} from './client/ClientEngine';export {calculateEncumbrance} from './shared/character/CarryWeight';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'starting-armor-private-client.ts',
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
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(output.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const armor = (prototypeId = 8069, weight = 40) => ({
  id: 'starter-clothing',
  slot: 1,
  label: 'Starting clothing',
  type: 'Armor',
  prototypeId,
  weight,
  weightProfile: 'original-starting-armor-v1',
})
const gold = (quantity = 400) => ({
  id: 'starter-gold',
  slot: 0,
  label: 'Gold',
  type: 'Gold',
  prototypeId: 9076,
  weight: 0,
  quantity,
})
const carrying = (weight: number, capacity = 4000) => ({
  supported: true,
  weight,
  capacity,
  encumbrance: api.calculateEncumbrance(weight, capacity),
})

test('explicit source starting Armor carries alongside real Gold while remaining unworn and unsupported for equipment', () => {
  for (const prototypeId of [8069, 8130]) {
    const original = armor(prototypeId),
      items = api.privateItems([gold(), original]),
      state = api.readCarryingState(carrying(40), items)
    assert.deepEqual(state, carrying(40))
    assert.equal(items[1].weightProfile, 'original-starting-armor-v1')
    assert.equal(items[1].quantity, undefined)
    assert.equal(items[1].canDrop, undefined)
    assert.equal(items[1].equipSlots, undefined)
    assert.equal(items[1].equippedSlot, undefined)
    assert.deepEqual(api.readEquipmentView({ supported: false }, items), { supported: false })
    assert.equal(api.readEquipmentView(undefined, items), undefined)
    original.weight = 999
    original.weightProfile = 'changed'
    assert.equal(items[1].weight, 40)
    assert.equal(items[1].weightProfile, 'original-starting-armor-v1')
  }
  const zero = api.privateItems([armor(8069, 0)])
  assert.deepEqual(api.readCarryingState(carrying(0), zero), carrying(0))
})

test('starting Armor weight capability rejects other item types, prototypes, missing weight and extra action permissions', () => {
  for (const change of [
    { type: 'Generic' },
    { type: 'Weapon' },
    { type: 'Gold' },
    { prototypeId: 8068 },
    { prototypeId: 8157 },
    { weightProfile: 'unreviewed' },
    { weightProfile: null },
    { weight: undefined },
    { weight: -1 },
    { weight: 1.5 },
    { weight: 0x80000000 },
    { weight: Number.NaN },
    { quantity: 1 },
    { quantity: null },
    { equipSlots: ['torso'] },
    { equipSlots: [] },
    { equippedSlot: 'torso' },
    { canDrop: true },
    { canDrop: false },
  ]) {
    assert.throws(() => api.privateItems([{ ...armor(), ...change }]), /invalid private inventory/)
    assert.throws(() => api.readCarryingState(carrying(40), [{ ...armor(), ...change }]), /invalid carrying/)
  }
})

test('weight profile preserves strict whole-inventory totals and does not admit ordinary Armor by prototype alone', () => {
  const items = api.privateItems([
    gold(25),
    armor(),
    { id: 'token', slot: 2, label: 'Token', type: 'Generic', prototypeId: 900007, weight: 2 },
  ])
  assert.deepEqual(api.readCarryingState(carrying(42), items), carrying(42))
  for (const value of [
    undefined,
    { supported: false },
    carrying(40),
    { ...carrying(42), encumbrance: 'heavy' },
    { ...carrying(42), capacity: 0 },
  ])
    assert.throws(() => api.readCarryingState(value, items), /carrying/)
  const ordinary = api.privateItems([{ ...armor(), weightProfile: undefined }])
  assert.throws(() => api.readCarryingState(carrying(40), ordinary), /carrying/)
  const unavailable = api.privateItems([{ ...armor(), weightProfile: undefined, weight: undefined }])
  assert.deepEqual(api.readCarryingState({ supported: false }, unavailable), { supported: false })
  const equipment = api.privateItems([{ ...armor(), weightProfile: undefined, equipSlots: ['torso'] }])
  assert.doesNotThrow(() => api.readCarryingState(carrying(40), equipment))
})

test('ClientEngine accepts the complete private startup inventory without inventing equipment permissions', async () => {
  const client = Object.create(api.ClientEngine.prototype)
  client.player = { id: '0', sourcePath: '16086.json' }
  client.ownershipRevision = 0
  client.authorityState = { revision: 1, mutationRevision: 1 }
  client.ready = true
  client.stopped = false
  const view = client.readPrivateInventory(
    { ownerId: '16086.json', items: [gold(), armor()], carrying: carrying(40), equipment: { supported: false } },
    1,
  )
  assert.equal(view.status, 'ready')
  assert.equal(view.known, true)
  assert.equal(view.items[1].weightProfile, 'original-starting-armor-v1')
  assert.deepEqual(view.equipment, { supported: false })
  assert.deepEqual(view.carrying, carrying(40))
  const requests: string[] = []
  client.gameEngine = { events: new EventEmitter() }
  client.authority = Object.fromEntries(
    ['put', 'drop', 'equip'].map(name => [
      name,
      () => {
        requests.push(name)
        throw new Error('Unexpected item action')
      },
    ]),
  )
  client.inventoryState = view
  client.assertAuthorityCommandReady = () => {}
  client.interactionState = { targetId: 'box', inspected: true, revision: 1, items: [] }
  await assert.rejects(
    client.equipInventoryItem('starter-clothing'),
    (error: any) => error.code === 'EQUIPMENT_UNAVAILABLE',
  )
  await assert.rejects(client.dropItem('starter-clothing'), (error: any) => error.code === 'UNSUPPORTED_ITEM')
  await assert.rejects(client.putItem('box', 'starter-clothing'), (error: any) => error.code === 'UNSUPPORTED_ITEM')
  assert.deepEqual(requests, [])
  assert.equal(view.items[1].equipSlots, undefined)
  assert.throws(
    () =>
      client.readPrivateInventory(
        { ownerId: '16086.json', items: [gold(), { ...armor(), equipSlots: ['torso'] }], carrying: carrying(40) },
        1,
      ),
    /private inventory/,
  )
})
