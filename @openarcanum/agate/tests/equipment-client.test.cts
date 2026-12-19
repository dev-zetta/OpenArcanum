const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let engine
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const output = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
    export * from './client/PrivateInventory.ts';
    export {default as ClientEngine} from './client/ClientEngine.ts';
    export {default as AuthorityClient} from './client/network/AuthorityClient.ts';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'equipment-client-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
    target: 'node24',
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(output.outputFiles[0].text, compiled.filename)
  engine = compiled.exports
})
const names = ['helmet', 'ring1', 'ring2', 'medallion', 'weapon', 'shield', 'torso', 'gauntlets', 'boots']
const item = () => ({
  id: 'owned-sword',
  slot: 3,
  label: 'Sword',
  type: 'Weapon',
  prototypeId: 900011,
  weight: 1,
  equipSlots: ['weapon'],
})
function view(worn = false, combatMode = false) {
  return {
    supported: true,
    combatMode,
    armorClass: 0,
    slots: names.map((slot, index) => ({
      slot,
      location: 1000 + index,
      itemId: worn && slot === 'weapon' ? 'owned-sword' : null,
    })),
    ...(worn
      ? {
          weapon: {
            itemId: 'owned-sword',
            subtype: 'Sword',
            minStrength: 12,
            effectiveMinStrength: 12,
            effectiveStrength: 8,
            strengthPenalty: 20,
            twoHanded: false,
            fixedHandedness: true,
            damage: [3, 8],
            fatigue: [1, 4],
            speedFactor: 10,
          },
        }
      : {}),
  }
}
function inventory(worn = false, combatMode = false) {
  return {
    ownerId: '16086.json',
    items: [{ ...item(), ...(worn ? { equippedSlot: 'weapon' } : {}) }],
    carrying: { supported: true, weight: 1, capacity: 100, encumbrance: 'none' },
    equipment: view(worn, combatMode),
  }
}
const deferred = () => {
  let resolve!: (value?: unknown) => void
  const promise = new Promise(yes => {
    resolve = yes
  })
  return { promise, resolve }
}

test('private equipment validates original named slots, reciprocal worn items and low-Strength penalty', () => {
  const raw = inventory(true),
    items = engine.privateItems(raw.items),
    result = engine.readEquipmentView(raw.equipment, items)
  assert.equal(result.slots.find(row => row.slot === 'weapon').location, 1004)
  assert.equal(result.weapon.strengthPenalty, 20, 'insufficient Strength is a penalty, not an equip rejection')
  raw.equipment.weapon.damage[0] = 999
  raw.items[0].equipSlots[0] = 'boots'
  assert.deepEqual(result.weapon.damage, [3, 8])
  assert.deepEqual(items[0].equipSlots, ['weapon'])
  const flexible = inventory(true)
  flexible.equipment.weapon.minStrength = 0
  flexible.equipment.weapon.effectiveMinStrength = -2
  flexible.equipment.weapon.strengthPenalty = 0
  assert.doesNotThrow(() => engine.readEquipmentView(flexible.equipment, engine.privateItems(flexible.items)))
})

test('private equipment rejects forged slot identities, duplicate wear, unsupported fields and inconsistent balances', () => {
  const mutations = [
    data => {
      data.equipment.slots[4].location = 1006
    },
    data => {
      data.equipment.slots[0] = { ...data.equipment.slots[4] }
    },
    data => {
      data.equipment.slots[0].itemId = 'owned-sword'
    },
    data => {
      data.items[0].equippedSlot = 'torso'
    },
    data => {
      data.items[0].equipSlots = ['weapon', 'weapon']
    },
    data => {
      data.equipment.weapon.itemId = 'foreign-item'
    },
    data => {
      data.equipment.weapon.strengthPenalty = 0
    },
    data => {
      data.equipment.weapon.damage = [8, 3]
    },
    data => {
      data.equipment.weapon.privatePath = '/secret'
    },
    data => {
      data.equipment.armorClass = 96
    },
    data => {
      data.equipment.extra = true
    },
  ]
  for (const mutate of mutations) {
    const raw = inventory(true)
    mutate(raw)
    assert.throws(() => engine.readEquipmentView(raw.equipment, engine.privateItems(raw.items)), /invalid private/)
  }
  assert.throws(
    () => engine.readEquipmentView(undefined, engine.privateItems(inventory(true).items)),
    /invalid private equipment/,
  )
  assert.throws(
    () => engine.readEquipmentView({ supported: false }, engine.privateItems(inventory(true).items)),
    /invalid private equipment/,
  )
})

test('carrying permits only explicitly declared Weapon and Armor equipment rows', () => {
  assert.doesNotThrow(() => engine.readCarryingState(inventory().carrying, engine.privateItems(inventory().items)))
  assert.throws(
    () => engine.readCarryingState(inventory().carrying, engine.privateItems([{ ...item(), equipSlots: undefined }])),
    /invalid carrying/,
  )
})

test('public equipment appearance rejects extra fields, unknown selectors and invalid palette hints', () => {
  const appearance = { armor: 'Leather', variant: 0, weapon: 'Sword', shield: 'Shield' }
  assert.deepEqual(engine.readActorAppearance(appearance), appearance)
  for (const change of [
    { itemId: 'private' },
    { variant: 4 },
    { weapon: '../Sword' },
    { shield: 'none' },
    { armor: 'Unknown' },
  ]) {
    assert.throws(() => engine.readActorAppearance({ ...appearance, ...change }), /invalid actor appearance/)
  }
  assert.equal(engine.readActorAppearance(undefined), undefined)
})

function fixture() {
  const client = Object.create(engine.ClientEngine.prototype),
    events = new EventEmitter(),
    published = [],
    requests = []
  client.gameEngine = { events }
  events.on('Player:InventoryUpdated', state => published.push(state))
  client.ready = true
  client.stopped = false
  client.inventoryEpoch = 0
  client.ownershipRevision = 0
  client.player = { id: '0', sourcePath: '16086.json' }
  client.authorityState = { revision: 4, mutationRevision: 4, actors: [{ id: '0' }] }
  client.inventoryState = client.readPrivateInventory(inventory(), 4)
  client.invalidateConversation = () => {}
  client.clearContainerInspection = () => {}
  client.authority = {
    nextId: 11,
    equip: async (...args) => {
      requests.push(args)
      return { id: 11, status: 'completed', revision: 5, result: { kind: 'equip', inventory: inventory(true) } }
    },
  }
  return { client, published, requests }
}

function nativeInventory(enabled = false) {
  return { ownerId: '16086.json', items: [], nativeCombatMode: { enabled } }
}
function nativeFixture() {
  const f = fixture()
  f.client.inventoryState = f.client.readPrivateInventory(nativeInventory(), 4)
  f.client.authority.combatMode = async (...args) => {
    f.requests.push(args)
    f.client.authorityState = {
      revision: 5,
      mutationRevision: 5,
      actors: [{ id: '0', lastCommand: { id: 11, status: 'completed', result: { kind: 'combat-mode' } } }],
    }
    return {
      id: 11,
      status: 'completed',
      revision: 5,
      result: { kind: 'combat-mode', inventory: nativeInventory(true) },
    }
  }
  return f
}

test('native combat capability is copied and strictly parsed without calling accessors or proxies', () => {
  const raw = { enabled: false },
    read = engine.readNativeCombatMode(raw)
  raw.enabled = true
  assert.deepEqual(read, { enabled: false })
  assert.equal(Object.isFrozen(read), true)
  assert.equal(engine.readNativeCombatMode(undefined), undefined)
  for (const invalid of [
    null,
    true,
    {},
    { enabled: 1 },
    { enabled: true, slots: [] },
    Object.create({ enabled: true }),
  ])
    assert.throws(() => engine.readNativeCombatMode(invalid), /private combat-mode/)
  let touched = 0
  assert.throws(
    () =>
      engine.readNativeCombatMode(
        Object.defineProperty({}, 'enabled', {
          get() {
            touched++
            return true
          },
        }),
      ),
    /private combat-mode/,
  )
  assert.throws(
    () =>
      engine.readNativeCombatMode(
        new Proxy(
          { enabled: true },
          {
            get() {
              touched++
              return true
            },
          },
        ),
      ),
    /private combat-mode/,
  )
  const { client } = fixture(),
    { nativeCombatMode: _mode, ...fields } = nativeInventory(),
    inherited = Object.assign(
      Object.create({
        get nativeCombatMode() {
          touched++
          return { enabled: true }
        },
      }),
      fields,
    )
  assert.throws(() => client.readPrivateInventory(inherited, 4), /private combat-mode/)
  assert.equal(touched, 0)
  assert.throws(
    () => client.readPrivateInventory({ ...inventory(), nativeCombatMode: { enabled: true } }, 4),
    /conflicting combat-mode/,
  )
})

test('native combat command needs no equipment support and waits for presentation', async () => {
  const { client, requests, published } = nativeFixture(),
    graphics = deferred()
  client.authorityVisualReady = graphics.promise
  let finished = false
  const pending = client.setCombatMode(true).then(value => {
    finished = true
    return value
  })
  await new Promise(resolve => setTimeout(resolve, 15))
  assert.equal(finished, false)
  assert.deepEqual(requests, [['0', true, 4]])
  graphics.resolve()
  const after = await pending
  assert.deepEqual(after.nativeCombatMode, { enabled: true })
  assert.equal(after.equipment, undefined)
  assert.equal(after.status, 'ready')
  assert.equal(published.at(-1).nativeCombatMode.enabled, true)
  assert.equal(client.transferRequest, null)
  await client.setCombatMode(true)
  assert.equal(requests.length, 1, 'idempotence does not resubmit')
})

test('native combat capability cannot grant equip or unequip', async () => {
  const { client, requests } = nativeFixture()
  await assert.rejects(client.equipInventoryItem('foreign'), { code: 'EQUIPMENT_UNAVAILABLE' })
  await assert.rejects(client.unequipInventorySlot('weapon'), { code: 'EQUIPMENT_UNAVAILABLE' })
  assert.equal(requests.length, 0)
})

test('native combat rejects a stance ACK that does not confirm the requested state', async () => {
  const { client, published } = nativeFixture()
  client.refreshInventory = async () => {}
  client.authority.combatMode = async () => ({
    id: 11,
    status: 'completed',
    revision: 5,
    result: { kind: 'combat-mode', inventory: nativeInventory(false) },
  })
  await assert.rejects(client.setCombatMode(true), /inconsistent/)
  assert.equal(
    published.some(row => row.status === 'ready' && row.nativeCombatMode?.enabled === true),
    false,
  )
})

test('native combat completion after map, script, authority or inventory changes cannot publish stale success', async () => {
  for (const change of ['map', 'script', 'authority', 'epoch', 'stop']) {
    const { client, published } = nativeFixture(),
      response = deferred()
    client.authority.combatMode = () => response.promise
    const pending = client.setCombatMode(true),
      rejected = assert.rejects(pending, /superseded/),
      count = published.length
    if (change === 'map') client.authorityState.mapEpoch = 2
    else if (change === 'script') client.authorityState.scriptEpoch = 2
    else if (change === 'authority') client.authority = { nextId: 12 }
    else if (change === 'epoch') client.inventoryEpoch++
    else client.stopped = true
    response.resolve({
      id: 11,
      status: 'completed',
      revision: 5,
      result: { kind: 'combat-mode', inventory: nativeInventory(true) },
    })
    await rejected
    assert.equal(published.length, count, change)
  }
})

test('equipment action uses its compatible slot and waits for acknowledged snapshot and rendering', async () => {
  const { client, requests, published } = fixture(),
    graphics = deferred()
  client.authorityVisualReady = graphics.promise
  let finished = false
  const command = client.equipInventoryItem('owned-sword').then(value => {
    finished = true
    return value
  })
  await new Promise(resolve => setTimeout(resolve, 15))
  assert.deepEqual(requests, [['0', 'owned-sword', 'weapon', 4]])
  assert.equal(finished, false)
  assert.equal(published.at(-1).status, 'pending')
  assert.equal(published.at(-1).items[0].equippedSlot, undefined)
  client.authorityState = {
    revision: 5,
    mutationRevision: 5,
    actors: [{ id: '0', lastCommand: { id: 11, status: 'completed', result: { kind: 'equip' } } }],
  }
  await new Promise(resolve => setTimeout(resolve, 15))
  assert.equal(finished, false)
  graphics.resolve()
  const result = await command
  assert.equal(result.items[0].equippedSlot, 'weapon')
  assert.equal(result.equipment.weapon.strengthPenalty, 20)
  assert.equal(client.transferRequest, null)
  assert.equal(result.status, 'ready')
})

test('equipment completion after stop or inventory epoch change publishes no stale success', async () => {
  for (const mode of ['stop', 'epoch']) {
    const { client, published } = fixture(),
      response = deferred()
    client.authority.equip = () => response.promise
    const command = client.equipInventoryItem('owned-sword'),
      rejected = assert.rejects(command, /superseded/)
    const before = published.length
    if (mode === 'stop') client.stopped = true
    else client.inventoryEpoch++
    response.resolve({
      id: 11,
      status: 'completed',
      revision: 5,
      result: { kind: 'equip', inventory: inventory(true) },
    })
    await rejected
    assert.equal(published.length, before)
  }
})

test('an unrelated committed mutation refreshes stale private equipment once before composing the next intention', async () => {
  const { client, requests, published } = fixture()
  client.inventoryState.revision = 1
  let reads = 0
  client.authority.inventory = async actorId => {
    assert.equal(actorId, '0')
    reads++
    client.authority.nextId++
    return { status: 'completed', revision: 4, result: { kind: 'inventory', ...inventory() } }
  }
  client.authority.equip = async (...args) => {
    requests.push(args)
    client.authorityState = {
      revision: 5,
      mutationRevision: 5,
      actors: [{ id: '0', lastCommand: { id: 12, status: 'completed', result: { kind: 'equip' } } }],
    }
    return { id: 12, status: 'completed', revision: 5, result: { kind: 'equip', inventory: inventory(true) } }
  }
  const result = await client.equipInventoryItem('owned-sword')
  assert.equal(reads, 1)
  assert.deepEqual(requests, [['0', 'owned-sword', 'weapon', 4]])
  assert.equal(result.items[0].equippedSlot, 'weapon')
  assert.equal(result.status, 'ready')
  assert.equal(published[0].status, 'pending')
  assert.equal(published[0].known, false, 'the stale view is hidden during its independent read')
  assert.equal(client.inventoryRequest, null)
  assert.equal(client.transferRequest, null)
})

test('appearance replacement while a sprite load is pending commits the latest appearance and animation', async () => {
  const client = Object.create(engine.ClientEngine.prototype),
    load = deferred(),
    requests = [],
    original = { armor: 'Coat', variant: 0, weapon: 'Unarmed', shield: 'None' }
  const visual = Object.create(original)
  visual.animation = 'Stand'
  visual.sprite = {
    loading: false,
    async change(value) {
      requests.push({ armor: value.armor, weapon: value.weapon, animation: value.animation })
      if (requests.length === 1) await load.promise
    },
  }
  client.player = { visual: { classes: { current: visual } } }
  client.updateAuthorityPresentation = () => {}
  client.onRuntimeError = error => {
    throw error
  }
  client.authorityAppearance = { armor: 'Leather', variant: 0, weapon: 'Sword', shield: 'None' }
  client.queueAuthorityAnimation('Stand')
  client.authorityAppearance = { armor: 'Coat', variant: 0, weapon: 'Axe', shield: 'None' }
  client.queueAuthorityAnimation('Walk')
  load.resolve()
  await client.authorityVisualReady
  assert.deepEqual(requests, [
    { armor: 'Leather', weapon: 'Sword', animation: 'Stand' },
    { armor: 'Coat', weapon: 'Axe', animation: 'Walk' },
  ])
  assert.deepEqual(original, { armor: 'Coat', variant: 0, weapon: 'Unarmed', shield: 'None' })
  client.queueAuthorityAnimation('Walk')
  await client.authorityVisualReady
  assert.equal(requests.length, 2)
})

test('equipment network methods send only the selected intentions and revisions', async () => {
  const requests = [],
    client = Object.create(engine.AuthorityClient.prototype)
  client.command = (...args) => {
    requests.push(args)
    return Promise.resolve({})
  }
  await client.equip('0', 'sword', 'weapon', 8)
  await client.unequip('0', 'weapon', 9)
  await client.combatMode('0', true, 10)
  assert.deepEqual(requests, [
    ['0', 'equip', { itemId: 'sword', slot: 'weapon', expectedRevision: 8 }],
    ['0', 'unequip', { slot: 'weapon', expectedRevision: 9 }],
    ['0', 'combat-mode', { enabled: true, expectedRevision: 10 }],
  ])
})
