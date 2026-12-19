// SPDX-License-Identifier: GPL-3.0-or-later
// Authored source locations and ART footprints, real Manager allocations and
// ScriptEngine transactions. No retail content or inferred live approvals.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
// Failed identity assertions must not serialize the cyclic ECS world.
const sameRef = (actual: unknown, expected: unknown, label: string) => assert.ok(actual === expected, label)
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents:
        "export {default as InventoryOwnership} from './server/authority/InventoryOwnership';export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';export {default as Manager} from './shared/entity/Manager';export {default as ScriptEngine} from './shared/scripting/ScriptEngine';export * from './server/trade/OriginalInventoryGrid';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-original-item-grid.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
type Source = Readonly<{
  id: string
  type: string
  prototype: number
  location: number
  columns: number
  rows: number
  approved: boolean
}>
const npcId = 'authority:generator:owned:grid:1',
  kinds = ['Armor', 'Weapon', 'Food', 'Food', 'Scroll', 'Scroll', 'Ammo'],
  prototypes = [8159, 6117, 10079, 10079, 11079, 11106, 7058],
  nativeLocations = [1006, 1004, 0, 1, 2, 4, 6]
// These source facts are written independently of ECS component reads.
const fixedSources: readonly Source[] = Object.freeze(
  [
    { id: 'wide', type: 'Generic', prototype: 900001, location: 0, columns: 2, rows: 1, approved: true },
    { id: 'tall', type: 'Generic', prototype: 900002, location: 2, columns: 1, rows: 2, approved: true },
    { id: 'worn', type: 'Weapon', prototype: 900003, location: 1004, columns: 2, rows: 3, approved: true },
    { id: 'hotkey', type: 'Scroll', prototype: 900004, location: 2000, columns: 2, rows: 2, approved: true },
    { id: 'unapproved', type: 'Generic', prototype: 900005, location: 20, columns: 1, rows: 1, approved: false },
    { id: 'gold', type: 'Gold', prototype: 9076, location: 30, columns: 2, rows: 1, approved: false },
    { id: 'box-item', type: 'Generic', prototype: 900006, location: 950, columns: 2, rows: 1, approved: true },
  ].map(row => Object.freeze(row)),
)
const generatedSources: readonly Source[] = Object.freeze(
  kinds.map((type, index) =>
    Object.freeze({
      id: `${npcId}#child:${index}`,
      type,
      prototype: prototypes[index]!,
      location: nativeLocations[index]!,
      columns: type === 'Scroll' ? 2 : 1,
      rows: 1,
      approved: true,
    }),
  ),
)
const sources = new Map([...fixedSources, ...generatedSources].map(row => [row.id, row]))
async function fixture(options: { bind?: boolean; nativeGold?: boolean; sourceLocation?: number } = {}) {
  const documents: Record<string, any> = {
    16086: {
      Base: { type: 'Pc', prototype: 16086, location: [3, 4], offset: [0, 0], flags: [] },
      Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] },
    },
    3045: {
      Base: { type: 'Container', prototype: 3045, location: [8, 9], offset: [0, 0], flags: [] },
      Container: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] },
    },
    17139: {
      Base: { type: 'Npc', prototype: 17139, location: [11, 7], offset: [0, 0], flags: ['Dynamic'] },
      Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] },
      Npc: { flags: ['Generated', 'CheckWield'] },
    },
  }
  for (const source of [...fixedSources, ...generatedSources])
    documents[source.prototype] = {
      Base: {
        type: source.type,
        prototype: source.prototype,
        location: [12, 8],
        offset: [-2, 3],
        flags: ['Inventory', 'NoBlock'],
      },
      Item: {
        parent: null,
        invLocation: source.location,
        flags: [],
        weight: 1,
        magicWeightAdj: 0,
        magicTechComplexity: 0,
      },
      ...(source.type === 'Gold' ? { Gold: { quantity: 7, flags: [] } } : {}),
      ...(source.type === 'Ammo' ? { Ammo: { quantity: 20 } } : {}),
    }
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(documents[id])
        },
      },
    })
  for (const id of Object.keys(documents)) await manager.loadPrototype(id, id)
  const tiles = new Map<string, any>(),
    sectors = new Map<string, any>()
  const map: any = {
    id: 'Owned original item grid',
    width: 4,
    height: 4,
    entityManager: manager,
    world: { events },
    getTile(x: number, y: number) {
      if (x < 0 || y < 0 || x >= 256 || y >= 256) return undefined
      const key = `${x},${y}`
      if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
      return tiles.get(key)
    },
    getSectorFromLocation(location: any) {
      const key = `${location.x >> 6},${location.y >> 6}`
      if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
      return sectors.get(key)
    },
    isTileBlocked() {
      return false
    },
  }
  const register = (entity: any, sourcePath: string) => {
    entity.sourcePath = sourcePath
    entity.map = map
    const tile = map.getTile(entity.base.location.x, entity.base.location.y)
    ;(tile[entity.base.type] ||= {})[entity.id] = entity
    map.getSectorFromLocation(entity.base.location).entities.set(entity.id, entity)
    return entity
  }
  const actorSources = fixedSources.filter(source => source.id !== 'box-item'),
    actor = register(
      await manager.newEntity('0', {
        Base: { prototype: 16086 },
        Critter: {
          inventory: actorSources.map((source, slot) => ({ id: source.id, slot })),
          inventoryIndex: actorSources.length,
        },
      }),
      '16086.json',
    )
  const box = register(
    await manager.newEntity('box', {
      Base: { prototype: 3045 },
      Container: { inventory: [{ id: 'box-item', slot: 0 }], inventoryIndex: 1 },
    }),
    'box',
  )
  for (const source of fixedSources)
    register(
      await manager.newEntity(source.id, {
        Base: { prototype: source.prototype, location: [12 + fixedSources.indexOf(source), 8] },
        Item: {
          parent: source.id === 'box-item' ? 'box' : '16086.json',
          invLocation: source.id === 'wide' ? (options.sourceLocation ?? source.location) : source.location,
        },
      }),
      source.id,
    )
  const ownership = new api.InventoryOwnership(map, actor),
    reviewCalls: any[] = []
  const review = (entity: any) => {
    reviewCalls.push(entity)
    const source = sources.get(entity.sourcePath)
    if (!source?.approved) return null
    if (entity.base.prototype !== source.prototype || entity.base.type !== source.type)
      throw Error('Authored grid source identity differs')
    return source.location
  }
  const layouts = (snapshot: any, records: ReadonlyMap<string, any>) => {
    for (const owner of snapshot.owners)
      api.buildOriginalInventoryOccupancy(
        owner.id === 'box' ? 'Container' : owner.id === '16086.json' ? 'Pc' : 'Npc',
        owner.items.map((entry: any) => {
          const record = records.get(entry.id)!,
            source = sources.get(entry.id)
          if (!source || record.type !== source.type || record.prototypeId !== source.prototype)
            throw Error('No independently authored footprint')
          const row = snapshot.items.find((item: any) => item.id === entry.id)
          return {
            id: entry.id,
            inventoryLocation:
              record.originalItemGrid !== undefined || (record.mutableGold && options.nativeGold)
                ? row.inventoryLocation
                : record.invLocation,
            footprint: () => Object.freeze({ columns: source.columns, rows: source.rows }),
          }
        }),
      )
  }
  if (options.nativeGold) {
    ownership.bindGoldProfile((entity: any) => entity === manager.entities.get('gold'))
    ownership.bindOriginalGoldGrid(['16086.json'], layouts)
  }
  if (options.bind !== false) ownership.bindOriginalItemGrid(review, layouts)
  const lifecycle = new api.AuthorityItemLifecycle({
    ownership,
    reviewItem: (entity: any) => entity === manager.entities.get('wide'),
    invokeHook: () => true,
  })
  const engine = new api.ScriptEngine({
    resolver: {
      contentIdentity: 'owned-original-item-grid',
      resolve() {
        return undefined
      },
    },
    host: {
      getObject() {
        return null
      },
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
      finalizeDraft(draft: any) {
        ownership.finalizeDraft(draft)
      },
    },
  })
  const prepare = (action: (draft: any) => void, late = false) =>
    engine.prepareDraft((draft: any) => {
      action(draft)
      if (late)
        draft.enlist({
          apply() {
            throw Error('owned late grid fault')
          },
          rollback() {},
        })
    })
  const save = () => ownership.checkpointStates(),
    restore = (saved: any, universe?: any) => {
      const tx = ownership.validateCheckpoint(structuredClone(saved), undefined, universe)
      tx.apply()
      return tx
    }
  const generated = () => {
    const ownerAllocation = manager.stageEntity(npcId, {
      Base: { prototype: 17139 },
      Critter: { inventory: generatedSources.map((source, slot) => ({ id: source.id, slot })), inventoryIndex: 7 },
    })
    const children = generatedSources.map((source, index) =>
      manager.stageEntity(source.id, {
        Base: { prototype: source.prototype, location: [21 + index, 10], flags: ['Dynamic', 'Inventory', 'NoBlock'] },
        Item: { parent: npcId, invLocation: source.location },
      }),
    )
    const owner = ownerAllocation.entity,
      items = children.map((allocation: any) => allocation.entity)
    for (const entity of [owner, ...items]) {
      entity.sourcePath = entity.id
      entity.map = map
    }
    const group = { owner, items, active: true, review: () => true },
      registration = manager.prepareStagedEntities([ownerAllocation, ...children])
    const universe = ownership.prepareGeneratedUniverse([group], registration.entityRegistry),
      tx = ownership.validateCheckpoint(universe.initialSnapshot, undefined, universe)
    registration.apply()
    tx.apply()
    registration.publish()
    return { group, owner, items, universe, tx }
  }
  return {
    manager,
    map,
    actor,
    box,
    ownership,
    lifecycle,
    engine,
    review,
    reviewCalls,
    layouts,
    prepare,
    save,
    restore,
    generated,
    item: (id = 'wide') => manager.entities.get(id),
    invocation: { scriptId: 'owned:grid', playerId: '0', triggererId: '0' },
  }
}

test('approved source cells stage a complete swap and project into the same ECS components without granting item capabilities', async () => {
  const f = await fixture({ nativeGold: true }),
    wide = f.item(),
    tall = f.item('tall'),
    item = wide.item,
    base = wide.base,
    prototype = item._prototype,
    prototypeLocation = prototype.invLocation
  const initial = f.save(),
    inventory = f.actor.critter.inventory,
    descriptor = Object.getOwnPropertyDescriptor(item, 'invLocation'),
    revision = f.ownership.lifecycleRevision
  const permission = {
      movable: f.ownership.items.get('wide').movable,
      destroy: f.ownership.canDestroy('wide'),
      drop: f.ownership.canDrop('wide'),
    },
    calls = f.reviewCalls.length
  const tx = f.prepare(draft => {
    f.ownership.stageInventoryLocations(
      '0',
      [
        { id: 'wide', inventoryLocation: 2 },
        { id: 'tall', inventoryLocation: 0 },
      ],
      draft,
    )
    assert.equal(f.ownership.itemView('wide', draft).invLocation, 2)
    assert.equal(f.ownership.itemView('tall', draft).invLocation, 0)
    assert.equal(item.invLocation, 0)
    assert.equal(tall.item.invLocation, 2)
    sameRef(f.actor.critter.inventory, inventory, 'staging retains owner array')
  })
  tx.commit()
  f.ownership.validateCurrent()
  sameRef(f.item(), wide, 'entity retained')
  sameRef(wide.item, item, 'Item retained')
  sameRef(wide.base, base, 'Base retained')
  assert.equal(item.invLocation, 2)
  assert.equal(tall.item.invLocation, 0)
  assert.equal(f.ownership.itemInventoryLocationForIdentity(wide), 0)
  assert.equal(f.item('gold').item.invLocation, 30)
  assert.deepEqual(f.actor.critter.inventory, inventory)
  assert.equal(item.parent, '16086.json')
  assert.equal(prototype.invLocation, prototypeLocation)
  assert.deepEqual(
    {
      movable: f.ownership.items.get('wide').movable,
      destroy: f.ownership.canDestroy('wide'),
      drop: f.ownership.canDrop('wide'),
    },
    permission,
  )
  assert.equal(f.ownership.lifecycleRevision, revision + 1)
  assert.equal(f.reviewCalls.length, calls)
  tx.rollback()
  assert.deepEqual(f.save(), initial)
  sameRef(f.actor.critter.inventory, inventory, 'rollback restores owner array')
  assert.deepEqual(Object.getOwnPropertyDescriptor(item, 'invLocation'), descriptor)
})

test('invalid, foreign, duplicate, unreviewed, Gold and special-cell arrangements poison caught drafts without live edits', async () => {
  const f = await fixture(),
    before = f.save(),
    rng = f.engine.snapshot()
  const cases: [string, any[]][] = [
    ['0', [{ id: 'wide', inventoryLocation: 2 }]], // tall already occupies 2
    ['0', [{ id: 'wide', inventoryLocation: 20 }]], // unapproved source items still occupy their cells
    ['0', [{ id: 'wide', inventoryLocation: 30 }]], // fixed Gold remains part of the complete layout
    ['0', [{ id: 'wide', inventoryLocation: 9 }]], // independently authored width crosses right edge
    ['0', [{ id: 'tall', inventoryLocation: 119 }]], // independently authored height crosses bottom edge
    ['0', [{ id: 'wide', inventoryLocation: 120 }]],
    ['box', [{ id: 'box-item', inventoryLocation: 960 }]],
    ['0', [{ id: 'wide', inventoryLocation: -1 }]],
    ['0', [{ id: 'wide', inventoryLocation: 1.5 }]],
    ['0', [{ id: 'wide', inventoryLocation: 1000 }]],
    ['0', [{ id: 'worn', inventoryLocation: 5 }]],
    ['0', [{ id: 'hotkey', inventoryLocation: 2001 }]],
    [
      '0',
      [
        { id: 'wide', inventoryLocation: 4 },
        { id: 'wide', inventoryLocation: 5 },
      ],
    ],
    ['0', [{ id: 'wide', inventoryLocation: 4, extra: true }]],
    ['0', [{ id: 'unapproved', inventoryLocation: 21 }]],
    ['0', [{ id: 'gold', inventoryLocation: 31 }]],
    ['box', [{ id: 'wide', inventoryLocation: 4 }]],
    ['0', [{ id: 'box-item', inventoryLocation: 4 }]],
    ['unknown', []],
    ['0', [{ id: 'unknown', inventoryLocation: 4 }]],
  ]
  for (const [owner, rows] of cases) {
    assert.throws(
      () =>
        f.prepare(draft => {
          draft.random(1, 1000)
          try {
            f.ownership.stageInventoryLocations(owner, rows, draft)
          } catch {}
        }),
      /grid|footprint|overlap|batch|owner/i,
    )
    assert.deepEqual(f.save(), before)
    assert.deepEqual(f.engine.snapshot(), rng)
  }
})

test('source admission is one-time, synchronous and independent of current cells', async () => {
  const changed = await fixture({ bind: false, sourceLocation: 4 }),
    before = changed.save()
  assert.throws(() => changed.ownership.bindOriginalItemGrid(changed.review, changed.layouts), /baseline/)
  assert.deepEqual(changed.save(), before)
  const f = await fixture(),
    calls = f.reviewCalls.length
  assert.throws(() => f.ownership.bindOriginalItemGrid(f.review, f.layouts), /bind once/)
  f.prepare(draft => f.ownership.stageInventoryLocations('0', [{ id: 'wide', inventoryLocation: 4 }], draft)).commit()
  f.ownership.validateCurrent()
  assert.equal(f.reviewCalls.length, calls)
  assert.equal(f.ownership.items.get('wide').originalItemGrid, 0)
  const revision = f.ownership.lifecycleRevision
  f.prepare(draft => f.ownership.stageInventoryLocations('0', [{ id: 'wide', inventoryLocation: 4 }], draft)).commit()
  assert.equal(f.ownership.lifecycleRevision, revision)
  const asyncReview = await fixture({ bind: false })
  assert.throws(
    () => asyncReview.ownership.bindOriginalItemGrid(() => Promise.resolve(0), asyncReview.layouts),
    /synchronously/,
  )
  const gold = await fixture({ bind: false })
  assert.throws(
    () => gold.ownership.bindOriginalItemGrid((entity: any) => (entity.base.type === 'Gold' ? 30 : null), gold.layouts),
    /reviewed|Gold/,
  )
  const mutating = await fixture({ bind: false })
  assert.throws(
    () =>
      mutating.ownership.bindOriginalItemGrid(mutating.review, (snapshot: any) => {
        snapshot.items.pop()
      }),
    /read only/,
  )
  const returning = await fixture({ bind: false })
  assert.throws(
    () => returning.ownership.bindOriginalItemGrid(returning.review, () => Promise.resolve()),
    /synchronous/,
  )
})

test('external physical cells and exact allocation/component identity changes cannot become approved state', async () => {
  for (const kind of ['cell', 'item', 'base', 'prototype', 'sourcePath', 'id'] as const) {
    const f = await fixture(),
      entity = f.item()
    if (kind === 'cell') entity.item.invLocation = 4
    if (kind === 'item') entity.item = Object.create(entity.item)
    if (kind === 'base') entity.base = Object.create(entity.base)
    if (kind === 'prototype') entity.base.prototype++
    if (kind === 'sourcePath') entity.sourcePath = 'other'
    if (kind === 'id') entity.id = 'other'
    assert.throws(() => f.ownership.itemInventoryLocationForIdentity(entity), /allocation|projection/)
    assert.throws(() => f.ownership.validateCurrent(), /allocation|projection|content|binding/)
  }
})

test('late transaction failure restores exact grid descriptors, owner arrays and shared RNG', async () => {
  const f = await fixture(),
    item = f.item().item,
    descriptor = Object.getOwnPropertyDescriptor(item, 'invLocation'),
    inventory = f.actor.critter.inventory,
    before = f.save(),
    rng = f.engine.snapshot()
  const tx = f.prepare(draft => {
    draft.random(1, 1000)
    f.ownership.stageInventoryLocations('0', [{ id: 'wide', inventoryLocation: 4 }], draft)
  }, true)
  assert.throws(() => tx.commit(), /owned late grid fault/)
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.engine.snapshot(), rng)
  sameRef(f.actor.critter.inventory, inventory, 'failed commit restores owner array')
  assert.deepEqual(Object.getOwnPropertyDescriptor(item, 'invLocation'), descriptor)
})

test('stale apply and rollback fail before writing cells, replacing owner arrays or rewinding shared RNG', async () => {
  const f = await fixture(),
    tx = f.prepare(draft => {
      draft.random(1, 1000)
      f.ownership.stageInventoryLocations('0', [{ id: 'wide', inventoryLocation: 4 }], draft)
    }),
    inventory = f.actor.critter.inventory,
    rng = f.engine.snapshot()
  f.item().item.invLocation = 5
  assert.throws(() => tx.commit(), /projection|content|changed/)
  assert.equal(f.item().item.invLocation, 5)
  sameRef(f.actor.critter.inventory, inventory, 'stale apply preserves owner array')
  assert.deepEqual(f.engine.snapshot(), rng)
  for (const target of ['live', 'detached'] as const) {
    const fresh = await fixture(),
      previous = fresh.actor.critter.inventory,
      transaction = fresh.prepare(draft => {
        draft.random(1, 1000)
        fresh.ownership.stageInventoryLocations('0', [{ id: 'wide', inventoryLocation: 4 }], draft)
      })
    transaction.commit()
    const committed = fresh.engine.snapshot(),
      current = fresh.actor.critter.inventory
    if (target === 'live') fresh.item().item.invLocation = 5
    else previous[0].slot = 99
    assert.throws(() => transaction.preflightRollback(), /projection|content|changed|Ownership/)
    assert.throws(() => transaction.rollback(), /projection|content|changed|Ownership/)
    sameRef(fresh.actor.critter.inventory, current, 'stale rollback preserves owner array')
    assert.equal(fresh.item().item.invLocation, target === 'live' ? 5 : 4)
    assert.deepEqual(fresh.engine.snapshot(), committed)
  }
})

test('checkpoint locations are exact, approved-only and validated against independent complete source footprints', async () => {
  const f = await fixture(),
    before = f.save()
  for (const kind of [
    'missing',
    'extra',
    'unapproved',
    'Gold',
    'overlap',
    'width',
    'height',
    'worn',
    'hotkey',
  ] as const) {
    const saved = structuredClone(before),
      row = saved.items.find(
        (item: any) =>
          item.id ===
          (kind === 'unapproved'
            ? 'unapproved'
            : kind === 'Gold'
              ? 'gold'
              : kind === 'height'
                ? 'tall'
                : kind === 'worn'
                  ? 'worn'
                  : kind === 'hotkey'
                    ? 'hotkey'
                    : 'wide'),
      )
    if (kind === 'missing') delete row.inventoryLocation
    if (kind === 'extra') row.sourceLocation = 0
    if (kind === 'unapproved' || kind === 'Gold') row.inventoryLocation = 40
    if (kind === 'overlap') row.inventoryLocation = 2
    if (kind === 'width') row.inventoryLocation = 9
    if (kind === 'height') row.inventoryLocation = 119
    if (kind === 'worn') row.inventoryLocation = 4
    if (kind === 'hotkey') row.inventoryLocation = 2001
    assert.throws(() => f.ownership.validateCheckpoint(saved), /parent|grid|footprint|overlap|location/)
    assert.deepEqual(f.save(), before)
  }
  f.prepare(draft =>
    f.ownership.stageInventoryLocations('box', [{ id: 'box-item', inventoryLocation: 958 }], draft),
  ).commit()
  assert.equal(f.item('box-item').item.invLocation, 958, 'container source grid has 96 rows')
  const saved = f.save()
  f.restore(before)
  assert.equal(f.item('box-item').item.invLocation, 950)
  f.restore(saved)
  assert.deepEqual(f.save(), saved)
  const fresh = await fixture()
  fresh.restore(saved)
  assert.deepEqual(fresh.save(), saved)
  assert.ok(fresh.item('box-item') !== f.item('box-item'), 'fresh world has independent allocation')
})

test('destruction stages -1 for an arranged approved non-Gold item and restores the source identity on rollback and same/fresh load', async () => {
  const f = await fixture(),
    entity = f.item(),
    base = entity.base,
    item = entity.item,
    initial = f.save()
  f.prepare(draft => f.ownership.stageInventoryLocations('0', [{ id: 'wide', inventoryLocation: 4 }], draft)).commit()
  const arranged = f.save(),
    descriptor = Object.getOwnPropertyDescriptor(item, 'invLocation')
  const tx = f.prepare(draft => {
    f.lifecycle.destroy('wide', draft, f.invocation)
    assert.equal(f.ownership.itemView('wide', draft).invLocation, -1)
    assert.equal(f.ownership.isDestroyed('wide', draft), true)
    assert.equal(item.invLocation, 4)
    assert.equal(item.parent, '16086.json')
  })
  tx.commit()
  assert.equal(item.invLocation, -1)
  assert.equal(item.parent, null)
  assert.equal(f.ownership.isDestroyed('wide'), true)
  assert.equal(f.ownership.itemInventoryLocationForIdentity(entity), 0)
  sameRef(entity.base, base, 'destroy retains Base')
  sameRef(entity.item, item, 'destroy retains Item')
  f.ownership.validateCurrent()
  const destroyed = f.save()
  assert.equal(destroyed.items.find((row: any) => row.id === 'wide').inventoryLocation, -1)
  tx.rollback()
  assert.deepEqual(f.save(), arranged)
  assert.deepEqual(Object.getOwnPropertyDescriptor(item, 'invLocation'), descriptor)
  f.restore(destroyed)
  f.restore(initial)
  assert.equal(item.invLocation, 0)
  f.restore(arranged)
  assert.equal(item.invLocation, 4)
  f.restore(destroyed)
  assert.equal(item.invLocation, -1)
  const fresh = await fixture()
  fresh.restore(destroyed)
  assert.deepEqual(fresh.save(), destroyed)
  assert.equal(fresh.item().item.invLocation, -1)
  fresh.restore(arranged)
  assert.equal(fresh.item().item.invLocation, 4)
})

test('retained generated native cells reset on prebirth rewind and restore on same and fresh real Manager allocations', async () => {
  const f = await fixture(),
    initial = f.save(),
    g = f.generated(),
    entity = g.items[4],
    item = entity.item,
    base = entity.base,
    record = f.ownership.items.get(entity.id),
    calls = f.reviewCalls.length
  f.prepare(draft =>
    f.ownership.stageInventoryLocations(npcId, [{ id: entity.id, inventoryLocation: 8 }], draft),
  ).commit()
  const arranged = f.save()
  assert.equal(item.invLocation, 8)
  assert.equal(f.ownership.itemInventoryLocationForIdentity(entity), 2)
  assert.equal(f.ownership.canDrop(entity.id), false)
  assert.equal(f.ownership.canDestroy(entity.id), false)
  g.group.active = false
  const inactive = f.ownership.prepareGeneratedUniverse([g.group], f.manager.entities)
  f.restore(initial, inactive)
  assert.equal(f.ownership.items.has(entity.id), false)
  sameRef(f.manager.entities.get(entity.id), entity, 'inactive allocation retained')
  assert.equal(item.invLocation, 2)
  g.group.active = true
  const active = f.ownership.prepareGeneratedUniverse([g.group], f.manager.entities)
  f.restore(arranged, active)
  assert.deepEqual(f.save(), arranged)
  sameRef(f.ownership.items.get(entity.id), record, 'retained source record')
  sameRef(entity.item, item, 'retained generated Item')
  sameRef(entity.base, base, 'retained generated Base')
  assert.equal(item.invLocation, 8)
  assert.equal(f.reviewCalls.length, calls)
  const fresh = await fixture(),
    freshGroup = fresh.generated(),
    universe = fresh.ownership.prepareGeneratedUniverse([freshGroup.group], fresh.manager.entities)
  fresh.restore(arranged, universe)
  assert.deepEqual(fresh.save(), arranged)
  assert.ok(freshGroup.items[4] !== entity, 'fresh generated allocation is independent')
  assert.equal(freshGroup.items[4].item.invLocation, 8)
  g.group.active = false
  const inactiveAgain = f.ownership.prepareGeneratedUniverse([g.group], f.manager.entities),
    tx = f.restore(initial, inactiveAgain),
    owners = f.ownership.owners,
    items = f.ownership.items
  item.invLocation = 9
  assert.throws(() => tx.preflight(true), /projection|identity|content|changed/)
  assert.throws(() => tx.rollback(), /projection|identity|content|changed/)
  sameRef(f.ownership.owners, owners, 'stale inactive rollback preserves owner map')
  sameRef(f.ownership.items, items, 'stale inactive rollback preserves item map')
  assert.equal(item.invLocation, 9)
})

test('disposed unpublished pooled entities cannot lend their original-grid source approval to a new allocation', async () => {
  const f = await fixture(),
    manager = f.manager,
    allocation = manager.stageEntity('wide-candidate', {
      Base: { prototype: 900001 },
      Item: { parent: null, invLocation: 0 },
    }),
    entity = allocation.entity
  entity.sourcePath = 'wide'
  entity.map = f.map
  const enroll = Reflect.get(f.ownership, 'enrollOriginalItemGrid') as (entity: any) => unknown
  assert.equal(enroll.call(f.ownership, entity), 0)
  allocation.dispose()
  const next = manager.stageEntity('unreviewed-pooled-grid', {
    Base: { prototype: 900005 },
    Item: { parent: null, invLocation: 77 },
  })
  try {
    sameRef(next.entity, entity, 'fixture must exercise actual Entity pool reuse')
    next.entity.sourcePath = 'unreviewed-pooled-grid'
    next.entity.map = f.map
    assert.equal(enroll.call(f.ownership, next.entity), undefined)
    assert.equal(f.ownership.itemInventoryLocationForIdentity(next.entity), 77)
    assert.equal(f.reviewCalls.filter((row: any) => row === next.entity).length, 2)
    assert.equal(manager.entities.has(next.entity.id), false)
  } finally {
    next.dispose()
  }
})
