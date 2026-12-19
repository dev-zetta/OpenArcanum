// SPDX-License-Identifier: GPL-3.0-or-later
// Public loadWorld over the normal authored combat world. The Gold is real
// loaded content, not an injected service or an owner/carrying method stub.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & {
  _nodeModulePaths(directory: string): string[]
}
const root = path.resolve(__dirname, '../../..'),
  MAP = 'Combat workshop'
const GOLD = MAP + '/Sector/0/0/Gold/owned-startup-gold.json'
interface StartupServer {
  loadWorld(): Promise<void>
  stop(): Promise<void>
  inspectInventory(command: { version: number; id: number; actorId: string }): unknown
  createCheckpoint(): unknown
  getSnapshot(): unknown
}
let make: (options: { dataPath: string; mapId: string }) => StartupServer
before(async () => {
  const { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: "export {createAuthorityServer} from './server/authority/AuthorityServer';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-equipment-gold-startup.ts',
      loader: 'ts',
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
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  make = compiled.exports.createAuthorityServer
})
function data(value: unknown): Record<string, unknown> {
  assert.ok(value && typeof value === 'object' && !Array.isArray(value))
  return value as Record<string, unknown>
}
async function fixture(t: import('node:test').TestContext, withGoldRules = true) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-equipment-gold-startup-'))
  let server: StartupServer | undefined
  t.after(async () => {
    try {
      await server?.stop()
    } finally {
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  await fs.cp(path.join(root, 'examples/combat-workshop/data'), directory, { recursive: true })
  const read = async (name: string) => JSON.parse(await fs.readFile(path.join(directory, name), 'utf8'))
  const write = async (name: string, value: unknown) => {
    const file = path.join(directory, name)
    await fs.mkdir(path.dirname(file), { recursive: true })
    await fs.writeFile(file, JSON.stringify(value))
  }
  const actor = await read('16086.json')
  assert.equal(actor.Critter.equipmentSupported, true)
  assert.equal(actor.Critter.combatSupported, true)
  assert.deepEqual(actor.Critter.inventory, [])
  assert.equal(actor.Critter.inventoryIndex, 0)
  actor.Critter.inventory = [{ id: GOLD, slot: 0 }]
  actor.Critter.inventoryIndex = 1
  actor.Critter.goldId = GOLD
  await write('16086.json', actor)
  await write('Prototypes/Gold/9076.json', {
    Base: {
      type: 'Gold',
      prototype: 9076,
      descIndex: 9901,
      nameIndex: 9056,
      location: [0, 0],
      offset: [0, 0],
      flags: ['NoBlock'],
    },
    Item: { flags: [], parent: null, invLocation: 0, weight: 0, magicWeightAdj: 0, worth: 1, magicTechComplexity: 0 },
    Gold: { quantity: 1, flags: [] },
  })
  await write(GOLD, {
    Base: { prototype: 9076, flags: ['NoBlock', 'Inventory'], location: [3, 5] },
    Item: { parent: '16086.json', invLocation: 0 },
    Gold: { quantity: 37 },
  })
  const descriptions = await read('mes/Description.json')
  descriptions.Description.push({ id: '9901', text: 'Owned startup Gold' })
  await write('mes/Description.json', descriptions)
  if (withGoldRules)
    await write('rules/Gold.json', {
      format: 'openarcanum-gold',
      version: 1,
      basicPrototypeId: 9056,
      prototypeId: 9076,
      template: { Base: { prototype: 9076 } },
      existingIds: [GOLD],
      insertionProfile: 'owned-single-cell-v1',
      recipientIds: ['16086.json'],
    })
  server = make({ dataPath: directory, mapId: MAP })
  return server
}

test('public world loading binds held Gold before owned equipment validates its complete inventory', async t => {
  const server = await fixture(t)
  // Before the ordering fix this real public entry throws EQUIPMENT_UNAVAILABLE:
  // Equipment calls actorInventory while the loaded Gold has no currency owner.
  await server.loadWorld()
  const reply = data(server.inspectInventory({ version: AUTHORITY_PROTOCOL_VERSION, id: 1, actorId: '0' }))
  assert.equal(reply.ok, true)
  assert.equal(reply.status, 'completed')
  const inventory = data(reply.result),
    equipment = data(inventory.equipment),
    carrying = data(inventory.carrying)
  assert.equal(inventory.kind, 'inventory')
  assert.equal(inventory.ownerId, '16086.json')
  assert.equal(equipment.supported, true)
  assert.equal(equipment.combatMode, false)
  assert.ok(Array.isArray(equipment.slots))
  assert.ok(equipment.slots.every(row => data(row).itemId === null))
  assert.ok(Array.isArray(inventory.items))
  assert.equal(inventory.items.length, 1)
  const gold = data(inventory.items[0])
  assert.equal(gold.id, GOLD)
  assert.equal(gold.type, 'Gold')
  assert.equal(gold.prototypeId, 9076)
  assert.equal(gold.quantity, 37)
  assert.equal(gold.weight, 0)
  assert.equal(gold.equipSlots, undefined)
  assert.equal(carrying.supported, true)
  assert.equal(carrying.weight, 0)
  assert.equal(carrying.capacity, 4000)
  const checkpoint = data(server.createCheckpoint()),
    currency = data(checkpoint.currency)
  assert.deepEqual(currency.quantities, [{ id: GOLD, quantity: 37 }])
  assert.deepEqual(currency.caches, [{ id: '16086.json', goldId: GOLD }])
  const publicSnapshot = JSON.stringify(server.getSnapshot())
  assert.equal(publicSnapshot.includes(GOLD), false, 'the held pile stays owner-private')
  assert.equal(publicSnapshot.includes('"equipment":'), false)
})

test('held Gold without an explicit currency owner still fails equipment startup rather than inventing carrying metadata', async t => {
  const server = await fixture(t, false)
  await assert.rejects(server.loadWorld(), /Equipment content|EQUIPMENT_UNAVAILABLE|equipment/i)
})
