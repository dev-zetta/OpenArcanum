// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const out = await build({
    stdin: {
      contents: `export {default as OriginalStartingInventory,loadOriginalStartingInventory} from './server/authority/OriginalStartingInventory';
    export {default as Manager} from './shared/entity/Manager';export {prepareOwnWrites} from './server/authority/InventoryOwnership';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-starting-inventory.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(out.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const hash = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex')
const sparse = (values: readonly number[]) => ({
  kind: 'sparse-array',
  elementSize: 4,
  serializedBitsetId: 0,
  mask: [2 ** values.length - 1, 0],
  entries: values.map((value, slot) => {
    const bytes = Buffer.alloc(4)
    bytes.writeInt32LE(value)
    return { slot, bytes: bytes.toString('hex'), value: bytes.toString('hex') }
  }),
})
function contentFixture() {
  // Authored miniature records exercise source semantics without shipping retail files.
  const stats = Array(28).fill(0)
  for (let i = 0; i < 8; i++) stats[i] = 8
  stats[17] = 1
  stats[26] = 1
  const actor = {
    sourcePath: '16086.json',
    type: 'Pc',
    prototype: 16086,
    role: 'controlled-prototype',
    source: { sourceSha256: '1'.repeat(64) },
    fields: {
      CURRENT_AID: 0x28002000,
      SPELL_FLAGS: 0,
      CRITTER_FLAGS: 0,
      CRITTER_FLAGS2: 0,
      PC_BACKGROUND: 0,
      CRITTER_AUTO_LEVEL_SCHEME: 0,
      CRITTER_INVENTORY_SOURCE: 0,
      CRITTER_INVENTORY_NUM: 0,
      CRITTER_GOLD: null,
      CRITTER_INVENTORY_LIST_IDX: null,
      CRITTER_EFFECTS_IDX: sparse([64]),
      CRITTER_EFFECT_CAUSE_IDX: sparse([0]),
      CRITTER_STAT_BASE_IDX: sparse(stats),
      CRITTER_TECH_SKILL_IDX: sparse([0, 0, 0, 0]),
      CRITTER_BASIC_SKILL_IDX: sparse(Array(12).fill(0)),
    },
  }
  const catalog = { actors: [actor], effectRules: { rows: [{ id: 64, text: '', textSha256: hash('') }] } }
  const clothes = (prototypeId: number) => ({
    format: 'openarcanum-original-starting-clothing',
    version: 1,
    prototypeId,
    basicPrototypeId: prototypeId - 20,
    sourceSha256: '2'.repeat(64),
    fields: {
      CURRENT_AID: 0x60000202,
      ITEM_INV_AID: 0x60001202,
      ITEM_USE_AID_FRAGMENT: 0x60002202,
      DESCRIPTION: prototypeId - 20,
      ARMOR_FLAGS: prototypeId === 8069 ? 10 : 2,
      ITEM_WEIGHT: 40,
      ARMOR_AC_ADJ: 2,
      SCRIPTS_IDX: null,
      ITEM_PARENT: null,
      ITEM_INV_LOCATION: 0,
      ...Object.fromEntries(
        [
          'SPELL_FLAGS',
          'ITEM_FLAGS',
          'ITEM_MAGIC_TECH_COMPLEXITY',
          'ITEM_MAGIC_WEIGHT_ADJ',
          'ITEM_MANA_STORE',
          'ITEM_SPELL_MANA_STORE',
          'ITEM_AI_ACTION',
          'ARMOR_MAGIC_AC_ADJ',
          'ARMOR_MAGIC_SILENT_MOVE_ADJ',
          'ARMOR_UNARMED_BONUS_DAMAGE',
        ].map(key => [key, 0]),
      ),
    },
  })
  const primary = clothes(8069),
    fallback = clothes(8130),
    files = new Map<string, Buffer>()
  files.set('source/background.mes', Buffer.from('{0}{1000}\n{1}{86}\n{2}{}\n{3}{400}\n{4}{}'))
  files.set('source/suit.json', Buffer.from(JSON.stringify(primary)))
  files.set('source/jacket.json', Buffer.from(JSON.stringify(fallback)))
  const descriptor = {
    format: 'openarcanum-original-starting-inventory',
    version: 1,
    phase: 'fresh-game-before-starting-shop',
    sourceProfile: 'owned-starting-inventory-test',
    actorId: '16086.json',
    background: { path: 'source/background.mes', sha256: hash(files.get('source/background.mes')!) },
    clothing: { path: 'source/suit.json', sha256: hash(files.get('source/suit.json')!) },
    fallbackClothing: { path: 'source/jacket.json', sha256: hash(files.get('source/jacket.json')!) },
  }
  const artReads: number[] = [],
    reader = {
      async readBytes(file: string) {
        return files.get(file)
      },
      async artExists(rawId: number) {
        artReads.push(rawId)
        return true
      },
    }
  const load = () => api.loadOriginalStartingInventory(descriptor, catalog, reader)
  return { actor, catalog, primary, fallback, files, descriptor, reader, artReads, load }
}

test('complete reviewed starter content derives400Gold,default8069 and source464D20art verdict from explicit inputs', async () => {
  const f = contentFixture(),
    content = await f.load()
  assert.equal(content.goldQuantity, 400)
  assert.equal(content.clothing.prototypeId, 8069)
  assert.equal(content.fallbackClothing.prototypeId, 8130)
  assert.equal(content.clothingPermission, 0)
  assert.deepEqual(f.artReads, [0x28802000])
  assert.equal(Object.isFrozen(content.clothing.fields), true)
  assert.equal(Object.isFrozen(content), true)
  f.primary.fields.ARMOR_FLAGS = 1
  assert.equal(content.clothing.fields.ARMOR_FLAGS, 10)
  assert.equal(await api.loadOriginalStartingInventory(null, f.catalog, f.reader), null)
})
test('initialization content rejects undeclared phases,changed sourcebytes,missingfields and unimplemented tool/background branches', async () => {
  for (const kind of [
    'phase',
    'path',
    'hash',
    'extra',
    'cache',
    'inventory',
    'background',
    'race',
    'gender',
    'skill',
    'missing-skill',
    'clothing-effects',
    'other-money',
    'background-items',
  ]) {
    const f = contentFixture(),
      fields: any = f.actor.fields
    if (kind === 'phase') f.descriptor.phase = 'map-load'
    if (kind === 'path') f.descriptor.background.path = '../background.mes'
    if (kind === 'hash') f.descriptor.background.sha256 = '0'.repeat(64)
    if (kind === 'extra') (f.descriptor as any).goldQuantity = 999
    if (kind === 'cache') fields.CRITTER_GOLD = undefined
    if (kind === 'inventory') fields.CRITTER_INVENTORY_NUM = 1
    if (kind === 'background') fields.PC_BACKGROUND = 1
    if (kind === 'race')
      fields.CRITTER_STAT_BASE_IDX = sparse(
        Array.from({ length: 28 }, (_, index) =>
          index === 27 ? 1 : index < 8 ? 8 : index === 17 || index === 26 ? 1 : 0,
        ),
      )
    if (kind === 'gender') fields.CRITTER_STAT_BASE_IDX.entries[26] = { ...sparse([0]).entries[0], slot: 26 }
    if (kind === 'skill') fields.CRITTER_TECH_SKILL_IDX = sparse([0, 0, 4, 0])
    if (kind === 'missing-skill') fields.CRITTER_BASIC_SKILL_IDX = null
    if (kind === 'clothing-effects') {
      ;(f.primary.fields as any).ITEM_FLAGS = 1
      const bytes = Buffer.from(JSON.stringify(f.primary))
      f.files.set(f.descriptor.clothing.path, bytes)
      f.descriptor.clothing.sha256 = hash(bytes)
    }
    if (kind === 'other-money' || kind === 'background-items') {
      const bytes = Buffer.from(
        `{3}{${kind === 'other-money' ? 800 : 400}}{4}{${kind === 'background-items' ? '8157' : ''}}`,
      )
      f.files.set(f.descriptor.background.path, bytes)
      f.descriptor.background.sha256 = hash(bytes)
    }
    await assert.rejects(f.load(), /source|starting|profile|slot/)
  }
})

async function world(
  content: any,
  options: {
    permission?: number
    insertFault?: boolean
    lateFault?: boolean
    publicationFault?: boolean
    discardFault?: boolean
  } = {},
) {
  const notifications: unknown[] = [],
    events = new EventEmitter()
  const documents: any = {
    16086: {
      Base: { type: 'Pc', prototype: 16086, location: [2, 2], offset: [0, 0], flags: [] },
      Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null, flags: [] },
    },
    9076: {
      Base: { type: 'Gold', prototype: 9076, flags: ['NoBlock', 'Flat'], location: [2, 2], offset: [0, 0] },
      Item: { parent: null, invLocation: 0, flags: [] },
      Gold: { quantity: 1, flags: [] },
    },
    8069: {
      Base: { type: 'Armor', prototype: 8069, flags: ['NoBlock', 'Flat'], location: [2, 2], offset: [0, 0] },
      Item: { parent: null, invLocation: 0, flags: [] },
      Armor: { flags: [] },
    },
    8130: {
      Base: { type: 'Armor', prototype: 8130, flags: ['NoBlock', 'Flat'], location: [2, 2], offset: [0, 0] },
      Item: { parent: null, invLocation: 0, flags: [] },
      Armor: { flags: [] },
    },
  }
  const manager = new api.Manager({
    options: { headless: true },
    events,
    assetLoader: {
      async loadJsonFile(key: string) {
        return structuredClone(documents[key])
      },
    },
  })
  for (const key of Object.keys(documents)) await manager.loadPrototype(key, key)
  const actor = await manager.newEntity('0', { Base: { prototype: 16086 } })
  actor.sourcePath = '16086.json'
  actor.map = { world: { events }, entityManager: manager }
  manager.messenger.listenTo(api.Manager.ENTITY_CREATED, entity => {
    notifications.push(entity)
    if (options.publicationFault) throw new Error('publication fault')
  })
  const initializer = new api.OriginalStartingInventory(content),
    trace: any[] = [],
    allocations: any[] = [],
    plans: any[] = []
  let began = 0,
    discarded = 0,
    lastDraft: any,
    lastTransaction: any
  const host = {
    actor,
    begin() {
      began++
      allocations.length = 0
      plans.length = 0
      const make = (prototypeId: number, quantity?: number) => {
        const id = `owned:starting:${allocations.length + 1}`,
          allocation = manager.stageEntity(id, {
            Base: { prototype: prototypeId },
            Item: { parent: null },
            ...(quantity === undefined ? {} : { Gold: { quantity } }),
          })
        allocation.entity.sourcePath = id
        allocation.entity.map = actor.map
        allocations.push(allocation)
        const item = { id, prototypeId, type: prototypeId === 9076 ? 'Gold' : 'Armor' }
        plans.push({ item, entity: allocation.entity, held: false, destroyed: false })
        return item
      }
      return (lastDraft = {
        createGold(basic: number, quantity: number) {
          trace.push(['gold', basic, quantity])
          return make(9076, quantity)
        },
        createClothing(source: any) {
          trace.push(['clothing', source.basicPrototypeId])
          return make(source.prototypeId)
        },
        transfer(item: any) {
          trace.push(['transfer', item.prototypeId])
          if (options.insertFault && item.type === 'Armor') return false
          plans.find(row => row.item === item).held = true
          return true
        },
        clothingPermission(item: any, category: number) {
          trace.push(['permission', item.prototypeId, category])
          return options.permission ?? 0
        },
        destroyRejectedClothing(item: any) {
          trace.push(['destroy', item.prototypeId])
          const plan = plans.find(row => row.item === item)
          plan.held = false
          plan.destroyed = true
        },
        finish() {
          const registration = manager.prepareStagedEntities(allocations),
            held = plans.filter(row => row.held),
            values: any[] = []
          const entries = held.map((row, index) => ({ id: row.item.id, slot: index }))
          values.push(
            [actor.critter, 'inventory', entries],
            [actor.critter, 'inventoryIndex', entries.length],
            [actor.critter, 'goldId', held.find(row => row.item.type === 'Gold').item.id],
          )
          for (const plan of plans) {
            // Reviewed fixture geometry: Gold2×1 at grid0, suit2×2 at grid2.
            // These grid coordinates are independent of immediate list indices.
            values.push(
              [plan.entity.item, 'parent', plan.held ? actor.sourcePath : null],
              [plan.entity.item, 'invLocation', plan.destroyed ? -1 : plan.item.type === 'Gold' ? 0 : 2],
            )
            if (plan.destroyed) values.push([plan.entity.base, 'flags', { has: key => key === 'Destroyed' }])
          }
          const writes = api.prepareOwnWrites(values)
          return (lastTransaction = {
            apply() {
              registration.apply()
              writes.apply()
            },
            rollback() {
              writes.rollback()
              registration.rollback()
            },
            publish() {
              registration.publish()
            },
          })
        },
        assertApplied(marker: any) {
          if (options.lateFault) throw new Error('late initialization fault')
          assert.equal(manager.entities.get(marker.goldId).gold.quantity, 400)
          assert.equal(actor.critter.goldId, marker.goldId)
          assert.equal(manager.entities.get(marker.clothingId).item.parent, actor.sourcePath)
          assert.equal(actor.critter.inventoryIndex, 2)
        },
        discard() {
          discarded++
          for (const allocation of allocations)
            if (manager.entities.get(allocation.entity.id) !== allocation.entity) allocation.dispose()
          if (options.discardFault) throw new Error('host discard fault')
        },
      })
    },
  }
  const used = () =>
    Object.fromEntries(Object.entries(manager.poolStats()).map(([key, value]: any) => [key, value.used]))
  return {
    manager,
    actor,
    initializer,
    host,
    trace,
    notifications,
    allocations,
    plans,
    used,
    began: () => began,
    discarded: () => discarded,
    draft: () => lastDraft,
    transaction: () => lastTransaction,
  }
}

test('complete bootstrap stages realGold and clothing in sourceorder, publishes aftercommit and never grants again on savedmarker/load', async () => {
  const content = await contentFixture().load(),
    f = await world(content),
    original = f.manager.entities,
    inventory = f.actor.critter.inventory,
    tx = f.initializer.prepare(f.host)
  assert.equal(f.manager.entities, original)
  assert.equal(f.actor.critter.inventory, inventory)
  assert.deepEqual(f.notifications, [])
  assert.equal(f.initializer.snapshot(), null)
  assert.deepEqual(f.trace, [
    ['gold', 9056, 400],
    ['transfer', 9076],
    ['clothing', 8049],
    ['transfer', 8069],
    ['permission', 8069, 1006],
  ])
  tx.apply()
  assert.equal(f.manager.entities.size, 3)
  assert.equal(f.manager.dynamicEntities.size, 1, 'only the existing PC belongs to legacy dynamic entities')
  assert.deepEqual(f.actor.critter.inventory, [
    { id: tx.marker.goldId, slot: 0 },
    { id: tx.marker.clothingId, slot: 1 },
  ])
  assert.equal(f.manager.entities.get(tx.marker.goldId).item.invLocation, 0)
  assert.equal(
    f.manager.entities.get(tx.marker.clothingId).item.invLocation,
    2,
    'normal insertion retains grid2 rather than forcing equipment1006',
  )
  assert.deepEqual(f.notifications, [])
  assert.deepEqual(f.initializer.snapshot(), tx.marker)
  assert.throws(() => tx.apply(), /replayed/)
  assert.equal(f.actor.critter.inventoryIndex, 2)
  tx.publish()
  assert.equal(f.notifications.length, 2)
  assert.throws(() => tx.rollback(), /published/)
  f.manager.entities.get(tx.marker.goldId).gold.quantity = 25
  f.initializer.validateCheckpoint(JSON.parse(JSON.stringify(tx.marker)))
  assert.equal(f.manager.entities.get(tx.marker.goldId).gold.quantity, 25)
  assert.throws(() => f.initializer.prepare(f.host), /already initialized/)
  assert.equal(f.began(), 1)
  for (const bad of [
    null,
    { ...tx.marker, extra: 1 },
    { ...tx.marker, clothingId: 'other' },
    { ...tx.marker, contentIdentity: '0'.repeat(64) },
  ])
    assert.throws(() => f.initializer.validateCheckpoint(bad), /marker/)
})
test('sourcepermission failure alone retains rejectedclothing and creates8110fallback without a guessed equip action', async () => {
  const fixture = contentFixture()
  fixture.reader.artExists = async () => false
  const f = await world(await fixture.load(), { permission: 9 }),
    tx = f.initializer.prepare(f.host)
  assert.deepEqual(f.trace, [
    ['gold', 9056, 400],
    ['transfer', 9076],
    ['clothing', 8049],
    ['transfer', 8069],
    ['permission', 8069, 1006],
    ['destroy', 8069],
    ['clothing', 8110],
    ['transfer', 8130],
  ])
  tx.apply()
  assert.equal(tx.marker.clothingPrototypeId, 8130)
  assert.ok(tx.marker.rejectedClothingId)
  assert.equal(f.manager.entities.size, 4)
  tx.rollback()
  assert.equal(f.manager.entities.size, 1)
  assert.equal(f.initializer.snapshot(), null)
})
test('unused,preparation andlateparticipant faults release realECSallocations and restore exact emptyPC/cache/registry without events', async () => {
  for (const kind of ['unused', 'insertion', 'late', 'wrong-permission']) {
    const f = await world(await contentFixture().load(), {
      insertFault: kind === 'insertion',
      lateFault: kind === 'late',
      permission: kind === 'wrong-permission' ? 9 : 0,
    })
    const before = f.used(),
      registry = f.manager.entities,
      inventory = f.actor.critter.inventory
    if (kind === 'insertion' || kind === 'wrong-permission')
      assert.throws(() => f.initializer.prepare(f.host), /insertion|permission/)
    else {
      const tx = f.initializer.prepare(f.host)
      if (kind === 'late') {
        assert.throws(() => tx.apply(), /late initialization/)
        assert.throws(() => tx.apply(), /replayed/)
      } else tx.rollback()
      tx.rollback()
    }
    assert.equal(f.manager.entities, registry)
    assert.equal(f.actor.critter.inventory, inventory)
    assert.equal(f.actor.critter.goldId, null)
    assert.equal(f.initializer.snapshot(), null)
    assert.deepEqual(f.used(), before)
    assert.deepEqual(f.notifications, [])
  }
})
test('worldisolation and irreversible publication preserve committed phase and realobjects', async () => {
  const content = await contentFixture().load(),
    one = await world(content, { publicationFault: true }),
    two = await world(content)
  const tx = one.initializer.prepare(one.host)
  tx.apply()
  assert.throws(() => tx.publish(), /publication fault/)
  assert.deepEqual(one.initializer.snapshot(), tx.marker)
  assert.throws(() => tx.rollback(), /published/)
  assert.equal(one.manager.entities.get(tx.marker.goldId).gold.quantity, 400)
  assert.equal(two.initializer.snapshot(), null)
  assert.equal(two.manager.entities.size, 1)
  two.actor.critter.inventory.push({ id: 'owned-existing', slot: 0 })
  two.actor.critter.inventoryIndex = 1
  assert.throws(() => two.initializer.prepare(two.host), /must not erase/)
  assert.equal(two.began(), 0)
})
test('captured host callbacks cannot be replaced to bypass realobjectsvalidation,rollback,publish or disposal', async () => {
  const content = await contentFixture().load(),
    f = await world(content),
    before = f.used(),
    tx = f.initializer.prepare(f.host),
    calls: string[] = []
  for (const key of ['apply', 'rollback', 'publish']) f.transaction()[key] = () => calls.push(key)
  for (const key of ['assertApplied', 'discard']) f.draft()[key] = () => calls.push(key)
  tx.apply()
  assert.equal(f.manager.entities.size, 3)
  tx.rollback()
  assert.deepEqual(f.used(), before)
  assert.deepEqual(calls, [])
  const other = await world(content),
    publish = other.initializer.prepare(other.host)
  other.transaction().publish = () => calls.push('changed-publish')
  publish.apply()
  publish.publish()
  assert.equal(other.notifications.length, 2)
  assert.deepEqual(calls, [])
})
test('staleactor references,descriptors,flags andregistry fail beforeapply and release every unused birth', async () => {
  for (const kind of ['base', 'component', 'map', 'source', 'descriptor', 'flags', 'source-index', 'registry']) {
    const f = await world(await contentFixture().load()),
      before = f.used(),
      tx = f.initializer.prepare(f.host)
    if (kind === 'base') f.actor.base = { ...f.actor.base }
    if (kind === 'component') f.actor.critter = { ...f.actor.critter }
    if (kind === 'map') f.actor.map = { ...f.actor.map }
    if (kind === 'source') f.actor.sourcePath = 'other'
    if (kind === 'descriptor')
      Object.defineProperty(f.actor.critter, 'inventory', {
        value: f.actor.critter.inventory,
        configurable: true,
        writable: false,
      })
    if (kind === 'flags') f.actor.base.flags.add('Off')
    if (kind === 'source-index') f.actor.critter.inventorySource = 1
    if (kind === 'registry') f.manager.entities = new Map(f.manager.entities)
    assert.throws(() => tx.apply(), /stale/)
    assert.equal(f.manager.entities.size, 1)
    assert.equal(f.initializer.snapshot(), null)
    assert.deepEqual(f.used(), before)
    assert.deepEqual(f.notifications, [])
    tx.rollback()
  }
})
test('rollback preflights applied anddetached collectioncontents before overwriting any realECSstate', async () => {
  for (const kind of ['original-inventory', 'original-registry', 'current-inventory', 'current-registry', 'flags']) {
    const f = await world(await contentFixture().load()),
      inventory = f.actor.critter.inventory,
      registry = f.manager.entities,
      tx = f.initializer.prepare(f.host)
    tx.apply()
    const current = f.manager.entities,
      entries = f.actor.critter.inventory
    if (kind === 'original-inventory') inventory.push({ id: 'newer', slot: 99 })
    if (kind === 'original-registry') registry.set('newer', {} as any)
    if (kind === 'current-inventory') entries[0].slot = 99
    if (kind === 'current-registry') current.set('newer', {} as any)
    if (kind === 'flags') f.actor.base.flags.add('Off')
    assert.throws(() => tx.rollback(), /stale/)
    assert.equal(f.manager.entities, current)
    assert.equal(f.actor.critter.inventory, entries)
    assert.equal(f.actor.critter.goldId, tx.marker.goldId)
    assert.deepEqual(f.initializer.snapshot(), tx.marker)
    assert.deepEqual(f.notifications, [])
  }
})
test('a throwing hostdiscard still releases initializationreservation after cleanup', async () => {
  const options = { discardFault: true },
    f = await world(await contentFixture().load(), options),
    before = f.used(),
    tx = f.initializer.prepare(f.host)
  assert.throws(() => tx.rollback(), /host discard fault/)
  assert.deepEqual(f.used(), before)
  assert.equal(f.initializer.snapshot(), null)
  options.discardFault = false
  const retry = f.initializer.prepare(f.host)
  retry.apply()
  retry.publish()
  assert.equal(f.began(), 2)
})
