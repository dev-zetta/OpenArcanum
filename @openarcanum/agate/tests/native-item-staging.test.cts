// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const Module = require('node:module') as typeof import('node:module'),
  path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents: `export { default as Manager } from './shared/entity/Manager';
    export { default as Entity } from './shared/entity/Entity';
    export * from './shared/entity/NativeItemPresentation';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'native-item-staging-fixture.ts',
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
function document(type = 'Gold', prototype = 9076): any {
  return {
    Base: { type, prototype, flags: ['Dynamic', 'Flat', 'NoBlock'], location: [0, 0], offset: [0, 0], nameIndex: 3200 },
    Visual: {
      classes: {
        current: {
          type: 'Item',
          artIdentityVersion: 1,
          rawId: 0x60000003,
          resourcePath: 'Original/item/owned-native',
          stage: 'North',
          frame: 0,
        },
      },
      render: { flags: [], alpha: 255, scale: 100 },
    },
  }
}
async function fixture() {
  const events = new EventEmitter(),
    updates: unknown[] = [],
    notices: { kind: string; id: string }[] = [],
    doc = document()
  const raw = {
    Base: { ...doc.Base, health: { points: 999 }, privateState: 'private' },
    Visual: doc.Visual,
    Item: { parent: null, invLocation: 0, weight: 1, flags: [] },
    Gold: { quantity: 999, flags: [] },
    Spell: { flags: [] },
  }
  const logger = Object.getOwnPropertyDescriptor(globalThis, 'lll')
  Object.defineProperty(globalThis, 'lll', { value: () => {}, configurable: true, writable: true })
  let manager: any
  try {
    manager = new api.Manager({
      options: { standaloneMode: true },
      events,
      assetLoader: {
        async loadJsonFile() {
          return structuredClone(raw)
        },
      },
    })
  } finally {
    if (logger) Object.defineProperty(globalThis, 'lll', logger)
    else Reflect.deleteProperty(globalThis, 'lll')
  }
  await manager.loadPrototype('9076', 'owned-private-prototype')
  events.on('Object:Update', entity => updates.push(entity))
  for (const kind of [
    api.Manager.COMPONENT_ADDED,
    api.Manager.ENTITY_CREATED,
    api.Manager.COMPONENT_REMOVE,
    api.Manager.ENTITY_REMOVE,
  ]) {
    manager.messenger.listenTo(kind, (entity: any) => notices.push({ kind, id: entity.id }))
  }
  const used = (): Record<string, number> =>
    Object.fromEntries(Object.entries(manager.poolStats()).map(([key, row]: any) => [key, row.used]))
  const assertUsed = (expected: Record<string, number>) => {
    const actual = used()
    for (const key of new Set([...Object.keys(actual), ...Object.keys(expected)]))
      assert.equal(actual[key] ?? 0, expected[key] ?? 0, `bounded pool count: ${key}`)
  }
  return { manager, doc, raw, updates, notices, used, assertUsed }
}

test('native item presentation stages only public components, including absent gameplay prototypes, in isolated pools', async () => {
  const f = await fixture(),
    registry = f.manager.entities,
    legacyBase = f.manager.prototypes.get('9076').base,
    before = f.used()
  const baseGroup = f.manager.queryComponents(['Base', 'Visual']),
    itemGroup = f.manager.queryComponents(['Item']),
    allocations: any[] = []
  for (const [type, prototype] of [
    ['Food', 10125],
    ['Generic', 10129],
    ['Written', 14096],
    ['Gold', 9076],
    ['Ammo', 7058],
  ] as const) {
    const id = `native/${type}`,
      allocation = f.manager.stageNativeItemPresentation(id, document(type, prototype)),
      entity = allocation.entity
    allocations.push(allocation)
    entity.sourcePath = id
    assert.equal(entity.authoritativeItem, true)
    assert.equal(entity.authoritativeNpc, undefined)
    assert.equal(entity.base.type, type)
    assert.equal(entity.base.prototype, prototype)
    assert.deepEqual(entity.components.map(api.Entity.componentToName), ['base', 'visual'])
    for (const key of ['prototype', 'item', 'gold', 'ammo', 'food', 'generic', 'written', 'spell', 'critter', 'npc'])
      assert.ok(Reflect.get(entity, key) === undefined, `public replica omits ${key}`)
    assert.ok(entity.base.health === undefined, 'public Base omits source health')
    assert.ok(entity.base.privateState === undefined, 'public Base omits private source state')
    assert.ok(entity.base !== legacyBase, 'presentation Base is independent of the loaded gameplay component')
    assert.equal(entity.base.flags.has('Dynamic'), true)
    const current = entity.visual.classes.current
    assert.deepEqual(
      [current.type, current.artIdentityVersion, current.rawId, current.resourcePath, current.stage, current.frame],
      ['Item', 1, 0x60000003, 'Original/item/owned-native', 'North', 0],
    )
  }
  assert.ok(f.manager.entities === registry, 'staging preserves the live registry reference')
  assert.equal(f.manager.entities.size, 0)
  assert.equal(f.manager.dynamicEntities.size, 0)
  assert.equal(f.manager.dirtyEntities.size, 0)
  assert.equal(baseGroup.length, 0)
  assert.equal(itemGroup.length, 0)
  assert.deepEqual(f.notices, [])
  assert.equal(f.updates.length, 0)
  assert.equal(f.used().base, before.base)
  assert.equal(f.used().item, before.item)
  assert.equal(f.used().gold, before.gold)
  assert.equal(f.used()['presentation:base'], 5)
  assert.equal(f.used()['presentation:visual'], 5)
  const registration = f.manager.prepareStagedEntities(allocations)
  registration.apply()
  assert.equal(f.manager.entities.size, 5)
  assert.equal(f.manager.dynamicEntities.size, 0)
  assert.equal(f.manager.queryComponents(['Base', 'Visual']).length, 5)
  assert.equal(f.manager.queryComponents(['Item']).length, 0)
  for (const allocation of allocations)
    assert.ok(
      f.manager.entities.get(allocation.entity.id) === allocation.entity,
      'batch installs each exact public allocation',
    )
  assert.deepEqual(f.notices, [])
  registration.rollback()
  assert.ok(f.manager.entities === registry, 'rollback restores the exact registry reference')
  assert.ok(f.manager.queryComponents(['Base', 'Visual']) === baseGroup, 'rollback restores the prior query array')
  for (const allocation of allocations) allocation.dispose()
  f.assertUsed(before)
  assert.deepEqual(f.notices, [])
  assert.equal(f.updates.length, 0)
})

test('native presentation rejects gameplay fields, noncanonical state and wrong types before allocating or reserving IDs', async () => {
  const f = await fixture(),
    before = f.used()
  for (const mutate of [
    (raw: any) => {
      raw.Item = { parent: 'private' }
    },
    (raw: any) => {
      raw.Base.type = 'Armor'
    },
    (raw: any) => {
      raw.Base.health = { points: 100 }
    },
    (raw: any) => {
      raw.Base.location = [1, 2]
    },
    (raw: any) => {
      raw.Base.offset = [1, 0]
    },
    (raw: any) => {
      raw.Base.flags.push('Inventory')
    },
    (raw: any) => {
      raw.Base.flags = ['Flat']
    },
    (raw: any) => {
      raw.Visual.classes.current.sprite = { private: true }
    },
    (raw: any) => {
      raw.Visual.classes.current.resourcePath = '../private'
    },
    (raw: any) => {
      raw.Visual.render.secret = 'private'
    },
    (raw: any) => {
      raw.Visual.light = { radius: 3, private: 'private' }
    },
  ]) {
    const raw = document()
    mutate(raw)
    assert.throws(() => f.manager.stageNativeItemPresentation('retry', raw), /native item presentation/)
    f.assertUsed(before)
    assert.equal(f.manager.entities.size, 0)
    assert.deepEqual(f.notices, [])
  }
  const retry = f.manager.stageNativeItemPresentation('retry', document('Food', 10125))
  retry.dispose()
  f.assertUsed(before)
})

test('native presentation pins even an absent prototype registry entry through apply and rollback', async () => {
  for (const mode of ['absent-before', 'present-before', 'absent-after', 'present-after', 'marker']) {
    const f = await fixture(),
      registry = f.manager.entities,
      before = f.used(),
      missing = mode.startsWith('absent'),
      prototypeId = missing ? 10125 : 9076
    const allocation = f.manager.stageNativeItemPresentation(
        'native/pinned',
        document(missing ? 'Food' : 'Gold', prototypeId),
      ),
      entity = allocation.entity
    const registration = f.manager.prepareStagedEntities([allocation]),
      prototype = f.manager.prototypes.get(String(prototypeId))
    const after = mode.endsWith('after')
    if (after) registration.apply()
    if (mode === 'marker') entity.authoritativeItem = false
    else if (missing) f.manager.prototypes.set(String(prototypeId), f.manager.prototypes.get('9076'))
    else f.manager.prototypes.delete(String(prototypeId))
    assert.throws(() => (after ? registration.rollback() : registration.apply()), /identity was superseded/)
    assert.equal(f.manager.entities.has(entity.id), after, 'stale preflight performs no partial registry writes')
    if (mode === 'marker') entity.authoritativeItem = true
    else if (prototype) f.manager.prototypes.set(String(prototypeId), prototype)
    else f.manager.prototypes.delete(String(prototypeId))
    registration.rollback()
    assert.ok(f.manager.entities === registry, 'rejection leaves or restores the original live registry')
    allocation.dispose()
    f.assertUsed(before)
    assert.deepEqual(f.notices, [])
  }
})

test('native public publication is irreversible and recycled Entity/component state does not reach another replica', async () => {
  const f = await fixture(),
    before = f.used(),
    first = f.manager.stageNativeItemPresentation('native/first', document('Food', 10125)),
    entity = first.entity
  entity.sourcePath = entity.id
  entity.base.location.x = 7
  entity.base.location.y = 9
  entity.base.offset.x = -12
  entity.visual.classes.current.palette = 22
  const registration = f.manager.prepareStagedEntities([first])
  registration.apply()
  registration.publish()
  assert.deepEqual(
    f.notices.map(row => row.kind),
    [api.Manager.COMPONENT_ADDED, api.Manager.COMPONENT_ADDED, api.Manager.ENTITY_CREATED],
  )
  assert.ok(
    f.notices.every(row => row.id === entity.id),
    'all public notices identify the same committed allocation',
  )
  assert.throws(() => registration.rollback(), /Published/)
  assert.throws(() => first.dispose(), /uncommitted/)
  f.manager.removeEntity(entity)
  const second = f.manager.stageNativeItemPresentation('native/second', document('Written', 14096))
  assert.ok(second.entity === entity, 'fixture exercises reuse of the disposed real Entity pool entry')
  assert.equal(second.entity.authoritativeItem, true)
  assert.equal(second.entity.sourcePath, undefined)
  assert.deepEqual(
    [second.entity.base.location.x, second.entity.base.location.y, second.entity.base.offset.x],
    [0, 0, 0],
  )
  assert.equal(second.entity.visual.classes.current.palette, undefined)
  assert.ok(second.entity.item === undefined, 'reused replica omits Item gameplay state')
  second.dispose()
  f.assertUsed(before)
  const ordinary = await f.manager.newEntity('ordinary', { Base: { prototype: 9076 } })
  assert.ok(ordinary === entity, 'ordinary allocation reuses the same Entity entry')
  assert.equal(Object.hasOwn(ordinary, 'authoritativeItem'), false, 'Entity.init clears the native presentation marker')
  assert.equal(ordinary.item.weight, 1)
  assert.equal(ordinary.gold.quantity, 999)
})

test('only native item presentation permits missing prototypes and all presentation staging requires a standalone renderer', async () => {
  const f = await fixture(),
    before = f.used()
  assert.throws(
    () =>
      f.manager.stageNpcPresentation('npc/missing', {
        ...document(),
        Base: { ...document().Base, type: 'Npc', prototype: 17001 },
      }),
    /prototype/,
  )
  f.manager.gameEngine.options.headless = true
  f.manager.systems.clear()
  assert.throws(() => f.manager.stageEntity('authority/missing', { Base: { prototype: 10125 } }), /prototype/)
  assert.throws(
    () => f.manager.stageNativeItemPresentation('native/blocked', document('Food', 10125)),
    /standalone rendering/,
  )
  f.assertUsed(before)
  assert.deepEqual(f.notices, [])
})

test('native items and generated NPC presentation compose in one rendering registration without gameplay inheritance', async () => {
  const f = await fixture(),
    npcDoc = {
      Base: { type: 'Npc', prototype: 17001, flags: ['Dynamic'], location: [0, 0], offset: [0, 0] },
      Visual: {
        classes: { current: { type: 'Critter', race: 'Human', gender: 'Male', armor: 'Villager', weapon: 'Unarmed' } },
        render: { flags: [] },
      },
    }
  f.manager.gameEngine.assetLoader.loadJsonFile = async () => structuredClone(npcDoc)
  await f.manager.loadPrototype('17001', 'owned-npc-prototype')
  // Prototype setup emits its own component notices before presentation staging.
  f.notices.length = 0
  const before = f.used(),
    registry = f.manager.entities,
    group = f.manager.queryComponents(['Base', 'Visual'])
  f.manager.queryComponents(['Critter'])
  f.manager.queryComponents(['Item'])
  const npc = f.manager.stageNpcPresentation('npc/first', npcDoc),
    item = f.manager.stageNativeItemPresentation('item/first', document('Generic', 10129))
  assert.equal(npc.entity.authoritativeNpc, true)
  assert.equal(npc.entity.authoritativeItem, undefined)
  assert.equal(item.entity.authoritativeItem, true)
  assert.equal(item.entity.authoritativeNpc, undefined)
  const registration = f.manager.prepareStagedEntities([npc, item])
  assert.equal(registration.entityRegistry.size, 2)
  assert.equal(f.manager.entities.size, 0)
  registration.apply()
  assert.ok(
    f.manager.entities === registration.entityRegistry,
    'mixed presentation installs one exact candidate registry',
  )
  assert.equal(f.manager.queryComponents(['Base', 'Visual']).length, 2)
  assert.equal(f.manager.queryComponents(['Critter']).length, 0)
  assert.equal(f.manager.queryComponents(['Item']).length, 0)
  registration.rollback()
  assert.ok(f.manager.entities === registry, 'mixed rollback restores the single original registry')
  assert.ok(
    f.manager.queryComponents(['Base', 'Visual']) === group,
    'mixed rollback restores the original public query',
  )
  npc.dispose()
  item.dispose()
  f.assertUsed(before)
  assert.deepEqual(f.notices, [])
})
