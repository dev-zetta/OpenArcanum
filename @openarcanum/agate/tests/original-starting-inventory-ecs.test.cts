// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
const { originalItemBirthTerrainFixture } =
  require('./fixtures/original-item-birth-terrain.cts') as import('./fixtures/original-item-birth-terrain.cts').OwnedOriginalItemBirthTerrainFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export { default as Manager } from './shared/entity/Manager';
    export { default as OriginalStartingInventory } from './server/authority/OriginalStartingInventory';
    export * from './server/authority/OriginalStartingInventoryEcs';
    export { default as InventoryOwnership } from './server/authority/InventoryOwnership';
    export { default as AuthorityGold, assertOriginalGoldBirthSourceMember } from './server/authority/AuthorityGold';
    export { captureOriginalItemBirthTerrain } from './server/authority/OriginalItemBirthTerrain';
    export { default as AuthorityItemLifecycle } from './server/authority/AuthorityItemLifecycle';
    export { originalStartupGoldGrid } from './server/authority/OriginalStartupGoldGrid';
    export { default as ScriptEngine } from './shared/scripting/ScriptEngine';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-starting-inventory-ecs.ts',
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
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})

function facts(prototypeId: number) {
  // Independently authored complete miniature projections; no retail data.
  const gold = prototypeId === 9076,
    basic = prototypeId - 20,
    current = gold ? 0x60000003 : prototypeId === 8069 ? 0x60000202 : 0x600c0042
  const fields: any = {
    FLAGS: 0x434,
    SPELL_FLAGS: 0,
    ITEM_FLAGS: 0,
    LOCATION: null,
    OFFSET_X: 0,
    OFFSET_Y: 0,
    NAME: gold ? 3200 : 2800,
    DESCRIPTION: basic,
    AC: 0,
    MATERIAL: gold ? 5 : 7,
    SOUND_EFFECT: 0,
    CATEGORY: 1,
    BLOCKING_MASK: 0,
    HP_PTS: 10,
    HP_ADJ: 0,
    HP_DAMAGE: 0,
    ITEM_PARENT: null,
    SCRIPTS_IDX: null,
    ITEM_INV_LOCATION: 0,
    ITEM_WEIGHT: gold ? 1 : prototypeId === 8069 ? 40 : 10,
    ITEM_MAGIC_WEIGHT_ADJ: 0,
    ITEM_WORTH: gold ? 1 : 50,
    ITEM_MANA_STORE: 0,
    ITEM_MAGIC_TECH_COMPLEXITY: 0,
    ITEM_DISCIPLINE: 0,
    ITEM_DESCRIPTION_UNKNOWN: basic,
    ITEM_DESCRIPTION_EFFECTS: basic,
    ITEM_SPELL_MANA_STORE: 0,
    ITEM_AI_ACTION: 0,
    CURRENT_AID: current,
    ITEM_INV_AID: current + 0x1000,
    ITEM_USE_AID_FRAGMENT: gold ? -1 : current + 0x2000,
    ...Object.fromEntries(Array.from({ length: 5 }, (_, slot) => [`ITEM_SPELL_${slot + 1}`, 10000])),
  }
  if (gold) Object.assign(fields, { GOLD_FLAGS: 0, GOLD_QUANTITY: 1 })
  else
    Object.assign(fields, {
      ARMOR_FLAGS: prototypeId === 8069 ? 10 : 2,
      ARMOR_AC_ADJ: 2,
      ARMOR_MAGIC_AC_ADJ: 0,
      ARMOR_SILENT_MOVE_ADJ: 0,
      ARMOR_MAGIC_SILENT_MOVE_ADJ: 0,
      ARMOR_UNARMED_BONUS_DAMAGE: 0,
      ARMOR_MAGIC_RESISTANCE_ADJ_IDX: null,
    })
  const raw: any = {
    Base: {
      type: gold ? 'Gold' : 'Armor',
      prototype: prototypeId,
      offset: [0, 0],
      flags: ['Flat', 'SeeThrough', 'ShootThrough', 'NoBlock'],
      nameIndex: fields.NAME,
      descIndex: basic,
      armorClass: 0,
      material: fields.MATERIAL,
      soundEffect: 0,
      category: 1,
      blockingMask: 0,
      health: { points: 10, adjustment: 0, damage: 0 },
    },
    Item: {
      weight: fields.ITEM_WEIGHT,
      magicWeightAdj: 0,
      worth: fields.ITEM_WORTH,
      manaStore: 0,
      invLocation: 0,
      magicTechComplexity: 0,
      discipline: 0,
      descriptionUnknown: basic,
      descriptionEffects: basic,
      spellManaStore: 0,
      aiAction: 0,
      flags: [],
    },
    Spell: { flags: [] },
    Visual: {
      render: { flags: [], alpha: 255, scale: 100 },
      classes: {
        current: {
          type: 'Item',
          artIdentityVersion: 1,
          rawId: current,
          resourcePath: `Original/item/owned_${prototypeId}`,
          frame: 0,
          stage: 'North',
        },
      },
    },
  }
  raw[gold ? 'Gold' : 'Armor'] = gold
    ? { quantity: 1, flags: [] }
    : {
        flags: prototypeId === 8069 ? ['SizeMedium', 'MaleOnly'] : ['SizeMedium'],
        armorClassAdjustment: 2,
        magicArmorClassAdjustment: 0,
        silentMoveAdjustment: 0,
        magicSilentMoveAdjustment: 0,
        unarmedBonusDamage: 0,
      }
  return {
    prototypeId,
    basicPrototypeId: basic,
    sourceSha256: (gold ? '1' : prototypeId === 8069 ? '2' : '3').repeat(64),
    fields,
    raw,
    inventoryArt: { rawId: fields.ITEM_INV_AID, sourceSha256: '4'.repeat(64), width: 64, height: gold ? 32 : 64 },
  }
}
function fixture(permission = 0) {
  const templates = { gold: facts(9076), clothing: facts(8069), fallbackClothing: facts(8130) }
  const clothing = (row: any) => ({
    format: 'openarcanum-original-starting-clothing',
    version: 1,
    prototypeId: row.prototypeId,
    basicPrototypeId: row.basicPrototypeId,
    sourceSha256: row.sourceSha256,
    fields: structuredClone(row.fields),
  })
  const content = {
    identity: 'a'.repeat(64),
    sourceProfile: 'owned-ecs-source-fixture',
    actorId: '16086.json',
    backgroundId: 0,
    goldQuantity: 400,
    clothing: clothing(templates.clothing),
    fallbackClothing: clothing(templates.fallbackClothing),
    clothingPermission: permission,
  }
  return { templates, content }
}
async function world(
  options: { permission?: number; capacity?: number; missingPrototype?: number; publishFault?: boolean } = {},
) {
  const f = fixture(options.permission),
    events = new EventEmitter(),
    notifications: any[] = [],
    documents: any = {
      16086: {
        Base: { type: 'Pc', prototype: 16086, location: [11, 17], offset: [0, 0], flags: [] },
        Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null, flags: [] },
        Visual: { classes: { current: { type: 'Critter', armor: 'Underwear', weapon: 'Unarmed' } } },
      },
      ...Object.fromEntries(Object.values(f.templates).map(template => [template.prototypeId, template.raw])),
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
  for (const key of Object.keys(documents))
    if (Number(key) !== options.missingPrototype) await manager.loadPrototype(key, key)
  const actor = await manager.newEntity('0', structuredClone(documents[16086]))
  actor.sourcePath = '16086.json'
  const tile: any = { type: 'floor', Pc: { '0': actor } },
    sector = { entities: new Map([['0', actor]]) }
  const map = {
    id: 'owned-original-startup',
    world: { events },
    entityManager: manager,
    getTile(x: number, y: number) {
      return x === 11 && y === 17 ? tile : undefined
    },
    getSectorFromLocation(location: any) {
      return location.x === 11 && location.y === 17 ? sector : undefined
    },
  }
  actor.map = map
  const staged: any[] = [],
    stageEntity = manager.stageEntity.bind(manager)
  manager.stageEntity = (id: string, raw: unknown) => {
    const allocation = stageEntity(id, raw)
    staged.push(allocation.entity)
    return allocation
  }
  manager.messenger.listenTo(api.Manager.ENTITY_CREATED, entity => {
    notifications.push(entity)
    if (options.publishFault) throw new Error('observer failed')
  })
  const initializer = new api.OriginalStartingInventory(f.content)
  const host = api.createOriginalStartingInventoryEcsHost({
    actor,
    manager,
    ...f,
    carryCapacity: options.capacity ?? 4000,
  })
  const used = () =>
    Object.fromEntries(Object.entries(manager.poolStats()).map(([key, value]: any) => [key, value.used]))
  return { ...f, actor, manager, tile, sector, map, notifications, host, initializer, used, staged }
}

test('captured starter templates retain source facts, exact inventory ART footprints and immutable independent projections', () => {
  const f = fixture(),
    captured = api.captureOriginalStartingInventoryEcsTemplates(f.content, f.templates)
  assert.deepEqual(captured.gold.footprint, { columns: 2, rows: 1 })
  assert.deepEqual(captured.clothing.footprint, { columns: 2, rows: 2 })
  assert.equal(Object.isFrozen(captured.clothing.raw.Item), true)
  assert.equal(Object.isFrozen(captured.gold.fields), true)
  assert.deepEqual(
    api.captureOriginalStartingInventoryEcsTemplates(f.content, captured),
    captured,
    'a source loader may pass its already captured templates to the host',
  )
  f.templates.clothing.raw.Item.weight = 999
  f.templates.gold.inventoryArt.width = 1
  assert.equal(captured.clothing.raw.Item.weight, 40)
  assert.equal(captured.gold.inventoryArt.width, 64)
})
test('source/template mismatch, scripts, effects, ownership, art and unknown components reject before allocation', () => {
  for (const kind of [
    'raw-weight',
    'source-weight',
    'flags',
    'gold-quantity',
    'source-script',
    'source-parent',
    'gold-cache',
    'armor-effects',
    'art-id',
    'current-art',
    'footprint',
    'components',
    'source-sha',
  ]) {
    const f = fixture()
    if (kind === 'raw-weight') f.templates.gold.raw.Item.weight = 999
    if (kind === 'source-weight') f.templates.gold.fields.ITEM_WEIGHT = 999
    if (kind === 'flags') f.templates.gold.raw.Base.flags.push('Off')
    if (kind === 'gold-quantity') f.templates.gold.fields.GOLD_QUANTITY = 400
    if (kind === 'source-script') f.templates.gold.fields.SCRIPTS_IDX = []
    if (kind === 'source-parent') f.templates.gold.fields.ITEM_PARENT = 'holder'
    if (kind === 'gold-cache') f.templates.gold.raw.Critter = { goldId: null }
    if (kind === 'armor-effects') f.templates.clothing.raw.Armor.magicArmorClassAdjustment = 1
    if (kind === 'art-id') f.templates.gold.inventoryArt.rawId++
    if (kind === 'current-art') f.templates.gold.raw.Visual.classes.current.rawId++
    if (kind === 'footprint') f.templates.clothing.inventoryArt.width = 32
    if (kind === 'components') f.templates.gold.raw.Script = {}
    if (kind === 'source-sha') f.templates.clothing.sourceSha256 = '0'.repeat(64)
    assert.throws(
      () => api.captureOriginalStartingInventoryEcsTemplates(f.content, f.templates),
      /source|projection|prototype|flags|script|component|art|footprint/,
    )
  }
})
test('runtime admission requires explicit empty PC metadata and rejects contaminated loaded prototypes without replacing them', async () => {
  for (const kind of ['cache', 'source', 'items', 'actor-id', 'prototype-components']) {
    const f = await world(),
      used = f.used()
    if (kind === 'cache') Reflect.deleteProperty(f.actor.critter, 'goldId')
    if (kind === 'source') f.actor.critter.inventorySource = 5
    if (kind === 'items') {
      f.actor.critter.inventory.push({ id: 'acquired', slot: 0 })
      f.actor.critter.inventoryIndex = 1
    }
    if (kind === 'actor-id') f.actor.id = 'other'
    if (kind === 'prototype-components') f.manager.prototypes.get('9076').loadComponents({ Generic: { flags: [] } })
    const before = f.used()
    assert.throws(() => f.initializer.prepare(f.host), /source|empty|real staged|template|registered/)
    assert.deepEqual(f.used(), before)
    assert.equal(f.manager.entities.size, 1)
    assert.equal(f.notifications.length, 0)
    if (kind !== 'prototype-components') assert.deepEqual(f.used(), used)
  }
})
test('real starter batch installs Gold400 and carried suit at independent list/grid positions with complete spatial bookkeeping', async () => {
  const f = await world(),
    registry = f.manager.entities,
    inventory = f.actor.critter.inventory,
    sector = f.sector.entities,
    groups = f.manager.queryComponents(['Item'])
  const templatesBefore = JSON.stringify(f.templates),
    prototypeBefore = JSON.stringify(
      f.manager.prototypes.get('8069').item.toPlainObject?.() ?? f.templates.clothing.raw.Item,
    )
  const tx = f.initializer.prepare(f.host)
  assert.ok(f.manager.entities === registry, 'starter preparation preserves registry')
  assert.ok(f.actor.critter.inventory === inventory, 'starter preparation preserves inventory')
  assert.ok(f.sector.entities === sector, 'starter preparation preserves sector')
  assert.ok(f.tile.Gold === undefined, 'starter preparation leaves Gold tile empty')
  assert.ok(f.tile.Armor === undefined, 'starter preparation leaves Armor tile empty')
  assert.equal(f.notifications.length, 0)
  assert.equal(groups.length, 0)
  tx.apply()
  const gold = f.manager.entities.get(tx.marker.goldId),
    suit = f.manager.entities.get(tx.marker.clothingId)
  assert.equal(gold.gold.quantity, 400)
  assert.equal(gold.item.weight, 1, 'native Gold effective weight0 does not rewrite source ITEM_WEIGHT1')
  assert.equal(gold.item.invLocation, 0)
  assert.equal(suit.item.invLocation, 2)
  assert.equal(suit.item.weight, 40)
  assert.equal(f.actor.critter.goldId, gold.sourcePath)
  assert.deepEqual(f.actor.critter.inventory, [
    { id: gold.sourcePath, slot: 0 },
    { id: suit.sourcePath, slot: 1 },
  ])
  for (const entity of [gold, suit]) {
    assert.equal(entity.item.parent, '16086.json')
    assert.equal(entity.base.flags.has('Inventory'), true)
    assert.equal(entity.base.flags.has('Destroyed'), false)
    assert.ok(entity.map === f.map, 'starter belongs to the exact source map')
    assert.deepEqual([entity.base.location.x, entity.base.location.y], [11, 17])
    assert.ok(f.sector.entities.get(entity.id) === entity, 'starter sector retains its exact identity')
    assert.ok(f.tile[entity.base.type][entity.id] === entity, 'starter tile retains its exact identity')
  }
  assert.equal(f.actor.visual.getCurrent().armor, 'Underwear')
  assert.equal(f.manager.dynamicEntities.size, 1)
  assert.equal(f.notifications.length, 0)
  assert.equal(JSON.stringify(f.templates), templatesBefore)
  assert.equal(
    JSON.stringify(f.manager.prototypes.get('8069').item.toPlainObject?.() ?? f.templates.clothing.raw.Item),
    prototypeBefore,
  )
  const ownership = new api.InventoryOwnership(f.map, f.actor, { equipmentItems: [suit.sourcePath] })
  ownership.validateCurrent()
  assert.equal(ownership.actorInventory().items.length, 2)
  assert.throws(() => tx.apply(), /replayed/)
  assert.equal(f.actor.critter.goldId, gold.sourcePath)
  tx.publish()
  assert.equal(f.notifications.length, 2)
  assert.ok(
    f.notifications.every(
      entity => f.sector.entities.get(entity.id) === entity && f.actor.critter.inventoryIndex === 2,
    ),
  )
  assert.throws(() => tx.rollback(), /published/)
})
test('permission9 alone stages retained destroyed8069 then8110 fallback, removes rejected grid cells and never equips', async () => {
  const f = await world({ permission: 9 }),
    tx = f.initializer.prepare(f.host)
  tx.apply()
  const rejected = f.manager.entities.get(tx.marker.rejectedClothingId),
    fallback = f.manager.entities.get(tx.marker.clothingId)
  assert.equal(rejected.base.flags.has('Destroyed'), true)
  assert.equal(rejected.base.flags.has('Inventory'), false)
  assert.equal(rejected.item.parent, null)
  assert.equal(rejected.item.invLocation, -1)
  assert.equal(fallback.base.prototype, 8130)
  assert.equal(fallback.item.invLocation, 2)
  assert.equal(fallback.item.parent, '16086.json')
  assert.ok(f.tile.Armor[rejected.id] === rejected, 'rejected clothing keeps its exact tile handle')
  assert.ok(f.sector.entities.get(rejected.id) === rejected, 'rejected clothing keeps its exact sector handle')
  assert.equal(f.actor.visual.getCurrent().armor, 'Underwear')
  assert.equal(
    f.actor.critter.inventory.some(row => row.id === rejected.id),
    false,
  )
  assert.equal(f.manager.entities.size, 4)
  tx.rollback()
  assert.equal(f.manager.entities.size, 1)
  assert.ok(f.tile.Armor === undefined, 'starter rollback removes Armor bucket')
  assert.ok(f.tile.Gold === undefined, 'starter rollback removes Gold bucket')
})
test('startup allocation witnesses attest exact published or retained-rejected allocations and expire on rollback', async () => {
  const f = await world({ permission: 9 }),
    tx = f.initializer.prepare(f.host)
  for (const entity of f.staged) assert.equal(api.originalStartingInventoryAllocationMember(entity, f.manager), null)
  tx.apply()
  const allocations = [...f.manager.entities.values()].filter((entity: any) => entity !== f.actor),
    members = allocations.map((entity: any) => api.originalStartingInventoryAllocationMember(entity, f.manager))
  assert.deepEqual(
    members.map((row: any) => [row.ordinal, row.prototypeId, row.rejectedAtStartup]),
    [
      [0, 9076, false],
      [1, 8069, true],
      [2, 8130, false],
    ],
  )
  assert.equal(
    members.every((row: any) => row.contentIdentity === f.content.identity && Object.isFrozen(row)),
    true,
  )
  const gold: any = allocations[0],
    oldParent = gold.item.parent
  gold.item.parent = null
  gold.gold.quantity = 3
  members[0].assertCurrent()
  gold.item.parent = oldParent
  gold.gold.quantity = 400
  const other = await world()
  assert.throws(() => api.originalStartingInventoryAllocationMember(gold, other.manager), /superseded/)
  tx.rollback()
  for (const member of members) assert.throws(() => member.assertCurrent(), /superseded|expired/)
  for (const entity of allocations) assert.equal(api.originalStartingInventoryAllocationMember(entity, f.manager), null)
})
test('unused, insufficient source carry space, missing prototype and late validation failures release every staged real component', async () => {
  for (const kind of ['unused', 'weight', 'missing', 'late']) {
    const f = await world({
      capacity: kind === 'weight' ? 39 : 4000,
      missingPrototype: kind === 'missing' ? 8069 : undefined,
    })
    const used = f.used(),
      registry = f.manager.entities,
      inventory = f.actor.critter.inventory,
      sector = f.sector.entities
    if (kind === 'weight' || kind === 'missing')
      assert.throws(() => f.initializer.prepare(f.host), /insertion|prototype/)
    else {
      const host =
        kind === 'late'
          ? {
              actor: f.actor,
              begin() {
                const draft = f.host.begin()
                return {
                  ...draft,
                  assertApplied(marker: any) {
                    draft.assertApplied(marker)
                    throw new Error('late adapter validation')
                  },
                }
              },
            }
          : f.host
      const tx = f.initializer.prepare(host)
      if (kind === 'late') assert.throws(() => tx.apply(), /late adapter/)
      else tx.rollback()
      tx.rollback()
    }
    assert.ok(f.manager.entities === registry, 'rejected starter preserves registry')
    assert.ok(f.actor.critter.inventory === inventory, 'rejected starter preserves inventory')
    assert.ok(f.sector.entities === sector, 'rejected starter preserves sector')
    assert.equal(f.actor.critter.goldId, null)
    assert.ok(f.tile.Gold === undefined, 'rejected starter leaves Gold bucket empty')
    assert.ok(f.tile.Armor === undefined, 'rejected starter leaves Armor bucket empty')
    assert.deepEqual(f.used(), used)
    assert.equal(f.notifications.length, 0)
    assert.equal(f.initializer.snapshot(), null)
  }
})
test('stale staged quantity, source shape, pose, sector and tile reference changes fail before any partial commit', async () => {
  for (const kind of ['quantity', 'shape', 'pose', 'sector', 'tile']) {
    const f = await world(),
      used = f.used(),
      tx = f.initializer.prepare(f.host)
    const staged = f.staged[0]
    if (kind === 'quantity') staged.gold.quantity = 401
    if (kind === 'shape') staged.item.weight = 2
    if (kind === 'pose') staged.base.location.x++
    if (kind === 'sector') f.sector.entities = new Map(f.sector.entities)
    if (kind === 'tile') f.tile.Gold = {}
    assert.throws(() => tx.apply(), /changed|superseded|stale|transaction/)
    assert.equal(f.manager.entities.size, 1)
    assert.equal(f.actor.critter.inventoryIndex, 0)
    assert.equal(f.actor.critter.goldId, null)
    assert.equal(f.initializer.snapshot(), null)
    assert.deepEqual(f.used(), used)
    assert.equal(f.notifications.length, 0)
  }
})
test('rollback checks all detached/current sector maps, tile buckets and flags before restoring any participant', async () => {
  for (const kind of ['old-sector', 'new-sector', 'old-bucket', 'new-bucket', 'flags']) {
    const f = await world()
    f.tile.Gold = {}
    const oldBucket = f.tile.Gold,
      oldSector = f.sector.entities,
      tx = f.initializer.prepare(f.host)
    tx.apply()
    const registry = f.manager.entities,
      inventory = f.actor.critter.inventory,
      currentSector = f.sector.entities,
      currentBucket = f.tile.Gold
    if (kind === 'old-sector') oldSector.set('newer', f.actor)
    if (kind === 'new-sector') currentSector.set('newer', f.actor)
    if (kind === 'old-bucket') oldBucket.newer = f.actor
    if (kind === 'new-bucket') currentBucket.newer = f.actor
    if (kind === 'flags') f.manager.entities.get(tx.marker.goldId).base.flags.add('Off')
    assert.throws(() => tx.rollback(), /superseded|contents|changed|stale/)
    assert.ok(f.manager.entities === registry, 'superseded starter rollback preserves registry')
    assert.ok(f.actor.critter.inventory === inventory, 'superseded starter rollback preserves inventory')
    assert.equal(f.actor.critter.goldId, tx.marker.goldId)
    assert.ok(f.sector.entities === currentSector, 'superseded starter rollback preserves sector')
    assert.ok(f.tile.Gold === currentBucket, 'superseded starter rollback preserves bucket')
    assert.deepEqual(f.initializer.snapshot(), tx.marker)
  }
})
test('deterministic IDs are world-local; observer failure is irreversible and repeats never create replacement items', async () => {
  const first = await world({ publishFault: true }),
    second = await world(),
    before = second.used()
  const one = first.initializer.prepare(first.host),
    two = second.initializer.prepare(second.host)
  assert.deepEqual(one.marker, two.marker)
  assert.ok(first.actor !== second.actor, 'worlds retain distinct PC identities')
  one.apply()
  assert.throws(() => one.publish(), /observer failed/)
  assert.throws(() => one.rollback(), /published/)
  assert.equal(first.manager.entities.get(one.marker.goldId).gold.quantity, 400)
  assert.deepEqual(first.initializer.snapshot(), one.marker)
  assert.throws(() => first.initializer.prepare(first.host), /already initialized/)
  assert.equal(first.manager.entities.size, 3)
  two.rollback()
  assert.deepEqual(second.used(), before)
  assert.equal(second.manager.entities.size, 1)
})

async function nativeGoldWorld(terrainMetadata: 0 | 2 = 0) {
  const f = await world(),
    starting = f.initializer.prepare(f.host)
  starting.apply()
  starting.publish()
  Object.assign(f.map, { width: 1, height: 1 })
  const captured = api.captureOriginalStartingInventoryEcsTemplates(f.content, f.templates)
  const ownership = new api.InventoryOwnership(f.map, f.actor, {
    equipmentItems: [starting.marker.clothingId],
    getCarryCapacity: () => 4000,
  })
  let gold: any, lifecycle: any
  const terrain = originalItemBirthTerrainFixture(api, terrainMetadata)
  const grid = api.originalStartupGoldGrid(
    { templates: captured },
    ownership,
    () => 4000,
    () => gold,
  )
  gold = new api.AuthorityGold({
    ownership,
    factory: f.manager,
    insertionProfile: 'original-grid-v1',
    originalGrid: grid,
    terrainAt: terrain.terrainAt,
    template: { basicPrototypeId: 9056, prototypeId: 9076, raw: captured.gold.raw },
    existingIds: [starting.marker.goldId],
    recipientIds: ['16086.json'],
    cacheOwnerIds: ['16086.json'],
    lifecycle: () => lifecycle,
    invokeHook: () => true,
  })
  lifecycle = new api.AuthorityItemLifecycle({
    ownership,
    reviewItem: (entity: any) => gold.reviewGold(entity),
    invokeHook: () => true,
  })
  const engine = new api.ScriptEngine({
    resolver: { contentIdentity: 'source-gold-dynamic-fixture', resolve: () => undefined },
    host: {
      getObject(id: string, draft: any) {
        const entity = ownership.itemView(id, draft)?.entity ?? (id === '0' ? f.actor : undefined)
        return entity
          ? {
              id,
              type: entity.base.type,
              prototype: entity.base.prototype,
              location: [entity.base.location.x, entity.base.location.y],
            }
          : null
      },
      items: lifecycle,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
      finalizeDraft(draft: any) {
        gold.finalizeDraft(draft)
        ownership.finalizeDraft(draft)
      },
    },
  })
  const invocation = { scriptId: 'source-gold-dynamic-fixture', playerId: '0', triggererId: '0' }
  const prepare = (action: (draft: any) => void) => engine.prepareDraft(action)
  return { ...f, starting, captured, ownership, gold, invocation, prepare, grid, terrain }
}

test('source Gold matching admits Dynamic only for the exact privately witnessed normal-create lineage', async () => {
  const f = await nativeGoldWorld(),
    sourcePile = f.manager.entities.get(f.starting.marker.goldId),
    template = f.captured.gold
  assert.equal(api.originalStartingInventoryEcsItemMatches(sourcePile, template), true)
  assert.ok(f.gold.sourceMember(sourcePile) === null, 'fixed source Gold has no original birth witness')
  sourcePile.base.flags.add('Dynamic')
  assert.equal(
    api.originalStartingInventoryEcsItemMatches(sourcePile, template),
    false,
    'fixed source Gold cannot acquire birth-only flags',
  )
  assert.equal(
    api.originalStartingInventoryEcsItemMatches(sourcePile, template, [], {
      declaration: { id: sourcePile.id },
      active: true,
      assertCurrent() {},
    }),
    false,
  )
  sourcePile.base.flags.remove('Dynamic')
  const spend = f.prepare(draft => {
    f.gold.adjust('0', -400, draft, f.invocation)
  })
  spend.commit()
  spend.flushEffects()
  const grant = f.prepare(draft => {
    f.gold.adjust('0', 9, draft, f.invocation)
    const pending = f.ownership.itemView('authority:gold:1', draft).entity,
      witness = f.gold.sourceMember(pending)
    assert.equal(api.originalStartingInventoryEcsItemMatches(pending, template), false)
    assert.equal(api.originalStartingInventoryEcsItemMatches(pending, template, [], witness), true)
    assert.equal(
      api.originalStartingInventoryEcsItemMatches(pending, template, [], { ...witness }),
      false,
      'a copied witness is unbranded',
    )
    assert.equal(
      api.originalStartingInventoryEcsItemMatches(sourcePile, template, [], witness),
      false,
      'another allocation cannot borrow the witness',
    )
    api.assertOriginalGoldBirthSourceMember(witness, pending)
  })
  grant.commit()
  grant.flushEffects()
  const born = f.manager.entities.get('authority:gold:1'),
    witness = f.gold.sourceMember(born)
  assert.equal(api.originalStartingInventoryEcsItemMatches(born, template, [], witness), true)
  assert.ok(f.manager.entities.get(born.id) === born, 'the matched birth is the registered Dynamic instance')
  assert.equal(f.manager.dynamicEntities.has(born.id), false, 'native Dynamic does not enroll legacy item simulation')
  f.gold.validateCurrent()
  const strictGrid = api.originalStartupGoldGrid({ templates: f.captured }, f.ownership, () => 4000)
  assert.throws(
    () => strictGrid.validateOwnership(f.ownership.checkpointStates(), f.ownership.items),
    /reviewed source footprint/,
  )
  f.grid.validateOwnership(f.ownership.checkpointStates(), f.ownership.items)
  born.base.flags.add('Off')
  assert.equal(
    api.originalStartingInventoryEcsItemMatches(born, template, [], witness),
    false,
    'a genuine witness cannot excuse unrelated live flag changes',
  )
  assert.throws(() => witness.assertCurrent(), /superseded/)
})

test('native startup grid matches wet Gold only through its exact branded terrain and allocation witness', async () => {
  const f = await nativeGoldWorld(2),
    source = f.manager.entities.get(f.starting.marker.goldId),
    template = f.captured.gold
  assert.equal(source.base.flags.has('Wading'), false, 'wet birth policy does not rewrite fixed startup Gold')
  assert.equal(api.originalStartingInventoryEcsItemMatches(source, template), true)
  const spend = f.prepare(draft => f.gold.adjust('0', -400, draft, f.invocation))
  spend.commit()
  spend.flushEffects()
  let pending: any, witness: any
  const grant = f.prepare(draft => {
    f.gold.adjust('0', 9, draft, f.invocation)
    pending = f.ownership.itemView('authority:gold:1', draft).entity
    witness = f.gold.sourceMember(pending)
    assert.equal(pending.base.flags.has('Dynamic'), true)
    assert.equal(pending.base.flags.has('Wading'), true)
    assert.equal(witness.terrain.wading, true)
    assert.equal(witness.terrain.identity, f.terrain.terrainAt('owned-original-startup', [11, 17]).identity)
    assert.equal(witness.declaration.terrainIdentity, witness.terrain.identity)
    assert.equal(
      api.originalStartingInventoryEcsItemMatches(pending, template),
      false,
      'source flags alone do not attest normal wet creation',
    )
    assert.equal(api.originalStartingInventoryEcsItemMatches(pending, template, [], witness), true)
    assert.equal(
      api.originalStartingInventoryEcsItemMatches(pending, template, [], {
        ...witness,
        terrain: structuredClone(witness.terrain),
      }),
      false,
    )
    assert.equal(
      api.originalStartingInventoryEcsItemMatches(source, template, [], witness),
      false,
      'fixed pile cannot borrow wet birth lineage',
    )
    api.assertOriginalGoldBirthSourceMember(witness, pending)
  })
  grant.commit()
  grant.flushEffects()
  assert.equal(
    f.manager.entities.get(pending.id) === pending,
    true,
    'wet source matching keeps the exact registered allocation',
  )
  assert.equal(api.originalStartingInventoryEcsItemMatches(pending, template, [], f.gold.sourceMember(pending)), true)
  assert.equal(f.manager.dynamicEntities.has(pending.id), false)
  f.grid.validateOwnership(f.ownership.checkpointStates(), f.ownership.items)
  f.gold.validateCurrent()
  const strictGrid = api.originalStartupGoldGrid({ templates: f.captured }, f.ownership, () => 4000)
  assert.throws(
    () => strictGrid.validateOwnership(f.ownership.checkpointStates(), f.ownership.items),
    /reviewed source footprint/,
  )
})
