// SPDX-License-Identifier: GPL-3.0-or-later
// Public ownership operations over genuine Manager allocations. This fixture
// declares its own mundane source data; it supplies no retail admission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as InventoryOwnership,validateOwnership} from './server/authority/InventoryOwnership';
    export {default as Manager} from './shared/entity/Manager'; export {authorityProfile,PROFILE_IPC_VERSION} from './shared/profiler/runtime';
    export {originalInventoryFootprint,validateOriginalInventoryLayout} from './server/trade/OriginalInventoryGrid';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-inventory-census.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})

async function fixture(options: { quarantine?: boolean; owners?: number } = {}) {
  const documents: Record<string, any> = {
    16086: {
      Base: { type: 'Pc', prototype: 16086, flags: [], location: [3, 4], offset: [0, 0] },
      Critter: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0 },
    },
    3045: {
      Base: { type: 'Container', prototype: 3045, flags: [], location: [4, 4], offset: [0, 0] },
      Container: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0 },
    },
    17139: {
      Base: { type: 'Npc', prototype: 17139, flags: [], location: [7, 4], offset: [0, 0] },
      Critter: { flags: [] },
    },
    900001: {
      Base: { type: 'Generic', prototype: 900001, flags: ['Inventory'], location: [4, 4], offset: [0, 0] },
      Item: { parent: null, flags: [], invLocation: 7, weight: 1, magicWeightAdj: 0, magicTechComplexity: 0 },
    },
    10079: {
      Base: { type: 'Food', prototype: 10079, flags: ['Inventory'], location: [4, 4], offset: [0, 0] },
      Item: { parent: null, flags: [], invLocation: 9, weight: 1, magicWeightAdj: 0, magicTechComplexity: 0 },
      Food: { flags: [] },
    },
    2001: { Base: { type: 'Scenery', prototype: 2001, flags: [], location: [4, 4], offset: [0, 0] } },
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
    map: any = {
      id: 'Owned validation census',
      width: 4,
      height: 4,
      entityManager: manager,
      world: { events },
      getTile(x: number, y: number) {
        const key = `${x},${y}`
        if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
        return tiles.get(key)
      },
    }
  const add = async (id: string, data: any, sourcePath = id, targetMap = map) => {
    const entity = await manager.newEntity(id, data)
    entity.sourcePath = sourcePath
    entity.map = targetMap
    const tile = targetMap.getTile(entity.base.location.x, entity.base.location.y)
    ;(tile[entity.base.type] ||= {})[id] = entity
    return entity
  }
  const actor = await add(
    '0',
    { Base: { prototype: 16086 }, Critter: { inventory: [{ id: 'first', slot: 0 }], inventoryIndex: 1 } },
    '16086.json',
  )
  const box = await add('box', {
    Base: { prototype: 3045 },
    Container: { inventory: [{ id: 'second', slot: 3 }], inventoryIndex: 1 },
  })
  const first = await add('first', { Base: { prototype: 900001 }, Item: { parent: '16086.json' } })
  const second = await add('second', { Base: { prototype: 900001 }, Item: { parent: 'box' } })
  const outsider = await add('outsider', { Base: { prototype: 17139 } })
  for (let index = 0; index < (options.owners ?? 0); index++)
    await add(`empty-${index}`, { Base: { prototype: 3045 }, Container: { inventory: [], inventoryIndex: 0 } })
  let onReview = () => {},
    onCapacity = () => {},
    onGrid = () => {},
    reviews = 0
  const quarantine = options.quarantine
    ? await add('quarantined', { Base: { prototype: 10079 }, Item: { parent: 'box' } })
    : null
  const ownership = new api.InventoryOwnership(map, actor, {
    canTakeFrom: () => true,
    getCarryCapacity() {
      onCapacity()
      return 4000
    },
    reviewedUnlistedItems: quarantine
      ? [
          {
            entity: quarantine,
            owner: box,
            review() {
              reviews++
              onReview()
              return true
            },
          },
        ]
      : [],
  })
  return {
    manager,
    map,
    actor,
    box,
    first,
    second,
    outsider,
    quarantine,
    ownership,
    add,
    reviews: () => reviews,
    review(action: () => void) {
      onReview = action
    },
    capacity(action: () => void) {
      onCapacity = action
    },
    grid(action: () => void) {
      onGrid = action
    },
    bindGrid() {
      ownership.bindOriginalItemGrid(
        () => null,
        () => {
          onGrid()
        },
      )
    },
  }
}

test('bulk validation preserves real sparse transfers and saved reciprocal ownership', async () => {
  const f = await fixture({ quarantine: true }),
    initial = f.ownership.checkpointStates(),
    firstBase = f.first.base,
    secondItem = f.second.item
  assert.equal(f.ownership.take(f.box, 'second').result.kind, 'take')
  assert.deepEqual(
    f.actor.critter.inventory.map((row: any) => [row.id, row.slot]),
    [
      ['first', 0],
      ['second', 1],
    ],
  )
  assert.equal(f.second.item.parent, '16086.json')
  f.ownership.validateCurrent()
  assert.equal(f.ownership.put(f.box, 'second').result.kind, 'put')
  f.ownership.validateCurrent()
  const restore = f.ownership.validateCheckpoint(initial)
  restore.apply()
  assert.deepEqual(f.ownership.checkpointStates(), initial)
  assert.ok(f.first.base === firstBase)
  assert.ok(f.second.item === secondItem)
  assert.equal(f.quarantine.item.parent, 'box')
  assert.equal(f.ownership.items.has('quarantined'), false)
})

test('native publication shares one freshly reviewed census and still runs source callbacks on both passes', async () => {
  const f = await fixture({ quarantine: true })
  f.manager.enableAuthorityRegistry()
  const capture = { version: api.PROFILE_IPC_VERSION, session: 'test-publication-census' }
  api.authorityProfile.request({ ...capture, action: 'start', requestId: 1 })
  try {
    const before = f.reviews()
    let expired: unknown
    f.ownership.withNativePublicationCensus((scope: unknown) => {
      expired = scope
      f.ownership.validateCurrent(scope)
      f.ownership.validateCurrent(scope)
    })
    assert.equal(f.reviews() - before, 2)
    const snapshot = api.authorityProfile.request({ ...capture, action: 'pause', requestId: 2 }).snapshot
    assert.equal(
      snapshot.events.filter((event: { name: string }) => event.name === 'Capture ownership census').length,
      1,
    )
    assert.throws(() => f.ownership.validateCurrent(expired), /inputs changed/i)
    assert.doesNotThrow(() => f.ownership.validateCurrent())
  } finally {
    api.authorityProfile.request({ ...capture, action: 'stop', requestId: 3 })
  }
})

test('native publication reuse detects both between-pass and late source drift', async () => {
  const f = await fixture({ quarantine: true })
  f.manager.enableAuthorityRegistry()
  f.ownership.withNativePublicationCensus((scope: unknown) => {
    f.ownership.validateCurrent(scope)
    const slot = f.actor.critter.inventory[0].slot
    f.actor.critter.inventory[0].slot = slot + 1
    try {
      assert.throws(() => f.ownership.validateCurrent(scope), /inputs changed/i)
    } finally {
      f.actor.critter.inventory[0].slot = slot
    }
    assert.throws(() => f.ownership.validateCurrent(scope), /inputs changed/i, 'failed scope cannot be retried')
  })
  f.ownership.withNativePublicationCensus((scope: unknown) => {
    f.ownership.validateCurrent(scope)
    f.review(() => {
      f.outsider.sourcePath = 'changed after census reuse'
    })
    try {
      assert.throws(() => f.ownership.validateCurrent(scope), /inputs changed/i)
    } finally {
      f.outsider.sourcePath = 'outsider'
      f.review(() => {})
    }
  })
  f.ownership.withNativePublicationCensus((scope: unknown) => {
    f.ownership.validateCurrent(scope)
    const record = f.ownership.items.get('first')
    f.ownership.items.delete('first')
    try {
      assert.throws(() => f.ownership.validateCurrent(scope), /Item universe changed/i)
    } finally {
      f.ownership.items.set('first', record)
    }
  })
  assert.doesNotThrow(() => f.ownership.validateCurrent())
})

test('Gold and item grid checks share layouts across publication and recheck a late footprint', async () => {
  const f = await fixture({ quarantine: true })
  f.manager.enableAuthorityRegistry()
  const unit = api.originalInventoryFootprint({ width: 32, height: 32 })
  const wide = api.originalInventoryFootprint({ width: 64, height: 32 })
  let shape = unit,
    footprintReads = 0
  const validate = (snapshot: object) =>
    api.validateOriginalInventoryLayout(snapshot, '16086.json', 'Pc', [
      {
        id: 'first',
        inventoryLocation: 9,
        footprint: () => {
          footprintReads++
          return shape
        },
      },
    ])
  f.ownership.bindGoldProfile(() => false)
  f.ownership.bindOriginalGoldGrid([], validate)
  f.ownership.bindOriginalItemGrid(() => null, validate)

  const capture = { version: api.PROFILE_IPC_VERSION, session: 'test-publication-grid-layouts' }
  api.authorityProfile.request({ ...capture, action: 'start', requestId: 1 })
  try {
    footprintReads = 0
    f.ownership.withNativePublicationCensus((scope: unknown) => {
      f.ownership.validateCurrent(scope)
      f.ownership.validateCurrent(scope)
    })
    assert.equal(footprintReads, 4)
    const snapshot = api.authorityProfile.request({ ...capture, action: 'pause', requestId: 2 }).snapshot
    assert.deepEqual(
      snapshot.events
        .filter((event: { name: string }) => event.name === 'Shared inventory layouts')
        .map((event: { value: number }) => event.value),
      [1, 2],
    )
  } finally {
    api.authorityProfile.request({ ...capture, action: 'stop', requestId: 3 })
  }

  f.ownership.withNativePublicationCensus((scope: unknown) => {
    f.ownership.validateCurrent(scope)
    shape = wide
    assert.throws(() => f.ownership.validateCurrent(scope), /outside the source grid/)
    shape = unit
    assert.throws(() => f.ownership.validateCurrent(scope), /validation inputs changed/)
  })
  assert.doesNotThrow(() => f.ownership.validateCurrent())
})

test('one bulk pass reviews each quarantined source once regardless of owner count', async () => {
  const f = await fixture({ quarantine: true, owners: 24 }),
    before = f.reviews()
  f.ownership.validateCurrent()
  assert.equal(f.reviews() - before, 1)
  f.ownership.validateCurrent()
  assert.equal(f.reviews() - before, 2, 'each later call performs a fresh source review')
})

test('the shared publication owner roster still rejects an inventory added during the second pass', async () => {
  const f = await fixture({ quarantine: true })
  f.manager.enableAuthorityRegistry()
  f.bindGrid()
  f.ownership.withNativePublicationCensus((scope: unknown) => {
    f.ownership.validateCurrent(scope)
    assert.equal(Object.hasOwn(f.outsider.critter, 'inventory'), false)
    f.capacity(() => {
      Object.defineProperty(f.outsider.critter, 'inventory', { value: [], configurable: true })
    })
    let gridReached = false
    f.grid(() => {
      gridReached = true
      delete f.outsider.critter.inventory
    })
    try {
      assert.throws(() => f.ownership.validateCurrent(scope), /Owner content changed/)
      assert.equal(gridReached, false, 'the owner check rejects the change before a later callback can repair it')
    } finally {
      delete f.outsider.critter.inventory
      f.capacity(() => {})
      f.grid(() => {})
    }
  })
  assert.doesNotThrow(() => f.ownership.validateCurrent())
})

test('a duplicate source identity anywhere in the world fails a later fresh pass', async () => {
  const f = await fixture()
  f.ownership.validateCurrent()
  f.outsider.sourcePath = 'first'
  assert.throws(() => f.ownership.validateCurrent(), /source identities|ownership/i)
  f.outsider.sourcePath = 'outsider'
  assert.doesNotThrow(() => f.ownership.validateCurrent())
})

test('raw unadmitted Pc/Npc inventory claims cannot alias an admitted owner', async () => {
  const f = await fixture()
  Object.defineProperty(f.outsider.critter, 'inventory', {
    value: [{ id: 'first', slot: 0 }],
    writable: true,
    configurable: true,
  })
  assert.notEqual(api.validateOwnership(f.map, f.actor).code, undefined)
  assert.throws(() => f.ownership.validateCurrent(), /owner|ownership/i)
  delete f.outsider.critter.inventory
  assert.doesNotThrow(() => f.ownership.validateCurrent())
  const prototype = Reflect.get(f.outsider.critter, '_prototype')
  Object.defineProperty(prototype, 'inventory', { value: [{ id: 'first', slot: 0 }], configurable: true })
  try {
    assert.equal(Object.hasOwn(f.outsider.critter, 'inventory'), false)
    assert.throws(() => f.ownership.validateCurrent(), /Ownership content changed/)
  } finally {
    delete prototype.inventory
  }
  assert.doesNotThrow(() => f.ownership.validateCurrent())
})

test('oversized sparse raw inventories fail before reading entries, including inherited unadmitted lists', async () => {
  const f = await fixture(),
    oversized = new Array(1025)
  let entryReads = 0
  Object.defineProperty(oversized, '0', {
    get() {
      entryReads++
      throw Error('oversized entry must not be read')
    },
    configurable: true,
  })
  const check = () => {
    assert.throws(() => f.ownership.validateCurrent(), /inventory exceeds the bounded item limit/)
    assert.equal(entryReads, 0)
  }
  Object.defineProperty(f.outsider.critter, 'inventory', { value: oversized, configurable: true })
  check()
  delete f.outsider.critter.inventory
  const prototype = Reflect.get(f.outsider.critter, '_prototype'),
    previous = Object.getOwnPropertyDescriptor(prototype, 'inventory')
  Object.defineProperty(prototype, 'inventory', { value: oversized, configurable: true })
  assert.equal(Object.hasOwn(f.outsider.critter, 'inventory'), false)
  assert.ok(f.outsider.critter.inventory === oversized)
  check()
  if (previous) Object.defineProperty(prototype, 'inventory', previous)
  else delete prototype.inventory
  let coercions = 0
  const coercingLength = {
    valueOf() {
      coercions++
      throw Error('length coercion must not run')
    },
  }
  for (const invalidLength of [-1, NaN, Infinity, 1025, coercingLength]) {
    const proxy = new Proxy([], {
      get(target, key, receiver) {
        return key === 'length' ? invalidLength : Reflect.get(target, key, receiver)
      },
    })
    Object.defineProperty(f.outsider.critter, 'inventory', { value: proxy, configurable: true })
    check()
    delete f.outsider.critter.inventory
  }
  assert.equal(coercions, 0)
  assert.doesNotThrow(() => f.ownership.validateCurrent())
})

test('entry getters cannot grow a bounded raw list during claim or row capture', async () => {
  const f = await fixture()
  for (const growthRead of [1, 2, 3]) {
    const entries = new Array(1),
      entry = { id: 'unclaimed', slot: 0 }
    let entryReads = 0
    Object.defineProperty(entries, '0', {
      get() {
        entryReads++
        if (entryReads === growthRead) entries.length = 1025
        if (entryReads > growthRead) throw Error('grown entries must not be revisited')
        return entry
      },
      configurable: true,
    })
    Object.defineProperty(f.outsider.critter, 'inventory', { value: entries, configurable: true })
    assert.throws(() => f.ownership.validateCurrent(), /validation inputs changed/)
    assert.equal(entryReads, growthRead)
    delete f.outsider.critter.inventory
  }
  assert.doesNotThrow(() => f.ownership.validateCurrent())
})

test('quarantine claim review rejects malformed non-null raw inventories, including inherited unadmitted values', async () => {
  const f = await fixture({ quarantine: true })
  Object.defineProperty(f.outsider.critter, 'inventory', { value: {}, configurable: true })
  assert.throws(() => f.ownership.validateCurrent(), /raw inventory is malformed/)
  delete f.outsider.critter.inventory
  const prototype = Reflect.get(f.outsider.critter, '_prototype'),
    previous = Object.getOwnPropertyDescriptor(prototype, 'inventory')
  Object.defineProperty(prototype, 'inventory', { value: {}, configurable: true })
  assert.equal(Object.hasOwn(f.outsider.critter, 'inventory'), false)
  assert.throws(() => f.ownership.validateCurrent(), /raw inventory is malformed/)
  if (previous) Object.defineProperty(prototype, 'inventory', previous)
  else delete prototype.inventory
  assert.doesNotThrow(() => f.ownership.validateCurrent())
  const withoutQuarantine = await fixture(),
    otherPrototype = Reflect.get(withoutQuarantine.outsider.critter, '_prototype')
  Object.defineProperty(otherPrototype, 'inventory', { value: {}, configurable: true })
  assert.doesNotThrow(
    () => withoutQuarantine.ownership.validateCurrent(),
    'no new inherited inventory format grant or requirement without quarantine claim review',
  )
  delete otherPrototype.inventory
})

test('any Item-parent backlink remains a negative witness even on Scenery', async () => {
  const f = await fixture(),
    scenery = await f.add('extra', { Base: { prototype: 2001 } })
  Object.defineProperty(scenery, 'item', { value: { parent: '16086.json' }, configurable: true })
  assert.notEqual(api.validateOwnership(f.map, f.actor).code, undefined)
  assert.throws(() => f.ownership.validateCurrent(), /ownership/i)
  delete scenery.item
  assert.doesNotThrow(() => f.ownership.validateCurrent())
})

test('a quarantined item cannot be claimed by any raw inventory list', async () => {
  const f = await fixture({ quarantine: true })
  Object.defineProperty(f.outsider.critter, 'inventory', {
    value: [{ id: 'quarantined', slot: 7 }],
    writable: true,
    configurable: true,
  })
  assert.throws(() => f.ownership.validateCurrent(), /quarantined/i)
  delete f.outsider.critter.inventory
  assert.doesNotThrow(() => f.ownership.validateCurrent())
})

test('quarantine callbacks cannot replace a previously captured inventory entry', async () => {
  const f = await fixture({ quarantine: true }),
    original = f.actor.critter.inventory[0]
  f.review(() => {
    f.actor.critter.inventory[0] = { id: 'first', slot: 0 }
  })
  assert.throws(() => f.ownership.validateCurrent(), /inputs changed/i)
  f.review(() => {})
  f.actor.critter.inventory[0] = original
  assert.doesNotThrow(() => f.ownership.validateCurrent())
})

test('quarantine callbacks cannot change source identity or add a registry alias', async () => {
  const f = await fixture({ quarantine: true })
  f.review(() => {
    f.manager.entities.set('alias', f.first)
  })
  assert.throws(() => f.ownership.validateCurrent(), /inputs changed/i)
  f.manager.entities.delete('alias')
  f.review(() => {
    f.outsider.sourcePath = 'first'
  })
  assert.throws(() => f.ownership.validateCurrent(), /inputs changed/i)
  f.outsider.sourcePath = 'outsider'
  f.review(() => {})
  assert.doesNotThrow(() => f.ownership.validateCurrent())
})

test('capacity callbacks cannot replace reciprocal parent facts during a pass', async () => {
  const f = await fixture(),
    parent = f.second.item.parent
  f.capacity(() => {
    f.second.item.parent = '16086.json'
  })
  assert.throws(() => f.ownership.validateCurrent(), /ownership|inputs changed/i)
  f.second.item.parent = parent
  f.capacity(() => {})
  assert.doesNotThrow(() => f.ownership.validateCurrent())
})

test('late grid callbacks cannot rewrite an already checked slot or weight metadata', async () => {
  const f = await fixture()
  f.bindGrid()
  f.grid(() => {
    f.actor.critter.inventory[0].slot = 17
  })
  assert.throws(() => f.ownership.validateCurrent(), /inputs changed/i)
  f.actor.critter.inventory[0].slot = 0
  f.grid(() => {
    f.second.item.weight = 2
  })
  assert.throws(() => f.ownership.validateCurrent(), /inputs changed/i)
  f.second.item.weight = 1
  f.grid(() => {})
  assert.doesNotThrow(() => f.ownership.validateCurrent())
})

test('late grid callbacks cannot reorder or move world members into the census', async () => {
  const f = await fixture()
  f.bindGrid()
  f.grid(() => {
    f.manager.entities.delete('first')
    f.manager.entities.set('first', f.first)
  })
  assert.throws(() => f.ownership.validateCurrent(), /inputs changed/i)
  f.grid(() => {})
  assert.doesNotThrow(() => f.ownership.validateCurrent())
  const foreignMap = { ...f.map, id: 'Outside authority world' },
    foreign = await f.add('foreign', { Base: { prototype: 2001 } }, 'foreign', foreignMap)
  f.grid(() => {
    foreign.map = f.map
  })
  assert.throws(() => f.ownership.validateCurrent(), /inputs changed/i)
})

test('sealed registry census still rejects late map membership, item and generation changes', async () => {
  const f = await fixture()
  const foreignMap = { ...f.map, id: 'Outside authority world' }
  const foreign = await f.add('foreign', { Base: { prototype: 2001 } }, 'foreign', foreignMap)
  f.manager.enableAuthorityRegistry()
  const generation = f.manager.entities
  f.bindGrid()
  assert.doesNotThrow(() => f.ownership.validateCurrent())
  f.grid(() => {
    foreign.map = f.map
  })
  assert.throws(() => f.ownership.validateCurrent(), /inputs changed/i)
  foreign.map = foreignMap
  f.grid(() => {
    f.second.item.weight = 2
  })
  assert.throws(() => f.ownership.validateCurrent(), /inputs changed/i)
  assert.equal(f.manager.entities === generation, true)
  f.second.item.weight = 1
  f.grid(() => {
    f.manager.removeEntity(foreign)
  })
  assert.throws(() => f.ownership.validateCurrent(), /inputs changed/i)
  assert.equal(f.manager.entities === generation, false)
  f.grid(() => {})
  assert.doesNotThrow(() => f.ownership.validateCurrent())
})

test('late callbacks cannot promote a plain world row into an Item backlink', async () => {
  const f = await fixture(),
    scenery = await f.add('plain-item-promotion', { Base: { prototype: 2001 } })
  f.bindGrid()
  assert.equal(scenery.item, undefined)
  f.grid(() => {
    Object.defineProperty(scenery, 'item', { value: { parent: '16086.json' }, configurable: true })
  })
  assert.throws(() => f.ownership.validateCurrent(), /inputs changed/i)
  assert.equal(f.ownership.items.has(scenery.sourcePath), false, 'a changed witness never enrolls an item')
  delete scenery.item
  f.grid(() => {})
  assert.doesNotThrow(() => f.ownership.validateCurrent())
})

test('late callbacks cannot change a plain world type or add a raw owner', async () => {
  const f = await fixture(),
    scenery = await f.add('plain-owner-promotion', { Base: { prototype: 2001 } })
  f.bindGrid()
  for (const type of ['Wall', 'Container']) {
    f.grid(() => {
      scenery.base.type = type
      if (type === 'Container')
        Object.defineProperty(scenery, 'container', {
          value: {
            inventory: [{ id: 'first', slot: 0 }],
            inventoryIndex: 1,
            inventorySource: 0,
          },
          configurable: true,
        })
    })
    assert.throws(() => f.ownership.validateCurrent(), /inputs changed/i)
    assert.equal(f.ownership.owners.has(scenery.sourcePath), false, 'a changed witness never enrolls an owner')
    scenery.base.type = 'Scenery'
    delete scenery.container
    f.grid(() => {})
    assert.doesNotThrow(() => f.ownership.validateCurrent())
  }
})

test('item and owner rich metadata remains guarded when plain world rows use minimal witnesses', async () => {
  const f = await fixture(),
    scenery = await f.add('item-bearing-scenery', { Base: { prototype: 2001 } })
  Object.defineProperty(scenery, 'item', { value: { parent: null }, configurable: true })
  f.bindGrid()
  const changes: [() => void, () => void][] = [
    [() => f.box.base.flags.add('Off'), () => f.box.base.flags.remove('Off')],
    [
      () => {
        f.box.base.offset.x = 3
      },
      () => {
        f.box.base.offset.x = 0
      },
    ],
    [() => scenery.base.flags.add('NoBlock'), () => scenery.base.flags.remove('NoBlock')],
  ]
  for (const [change, undo] of changes) {
    f.grid(change)
    assert.throws(() => f.ownership.validateCurrent(), /inputs changed/i)
    undo()
    f.grid(() => {})
    assert.doesNotThrow(() => f.ownership.validateCurrent())
  }
})

test('fresh standalone validation never reuses an earlier successful bulk pass', async () => {
  const f = await fixture()
  f.ownership.validateCurrent()
  f.actor.critter.inventory[0].slot = -1
  assert.notEqual(api.validateOwnership(f.map, f.actor).code, undefined)
  assert.throws(() => f.ownership.validateCurrent(), /ownership/i)
  f.actor.critter.inventory[0].slot = 0
  assert.equal(api.validateOwnership(f.map, f.actor).code, undefined)
  assert.doesNotThrow(() => f.ownership.validateCurrent())
})

test('quarantine source-component drift is rejected even when parents still reciprocate', async () => {
  const f = await fixture({ quarantine: true })
  f.quarantine.food.flags.add('Safe')
  assert.throws(() => f.ownership.validateCurrent(), /quarantined/i)
})

test('late grid providers cannot change only census DATA descriptors while retaining all values', async () => {
  const f = await fixture()
  f.bindGrid()
  const component = f.actor.critter,
    entry = component.inventory[0]
  const lanes = [
    { target: component, key: 'inventory' },
    { target: entry, key: 'id' },
    { target: entry, key: 'slot' },
  ]
  for (const { target, key } of lanes) {
    const original = Object.getOwnPropertyDescriptor(target, key),
      keys = Reflect.ownKeys(target)
    assert.ok(
      original && Object.hasOwn(original, 'value') && original.configurable,
      'genuine fixture DATA descriptor must be repairable',
    )
    let providerCalls = 0
    f.grid(() => {
      providerCalls++
      Object.defineProperty(target, key, { ...original, enumerable: !original.enumerable })
    })
    try {
      assert.throws(() => f.ownership.validateCurrent(), /Ownership validation inputs changed/)
      assert.ok(providerCalls > 0, 'the real grid provider must reach the descriptor-only mutation')
      const changed = Object.getOwnPropertyDescriptor(target, key)
      assert.ok(changed && Object.hasOwn(changed, 'value'))
      assert.ok(changed.value === original.value, 'the original DATA value and object identity must remain intact')
      assert.equal(changed.enumerable, !original.enumerable)
      assert.equal(changed.configurable, original.configurable)
      assert.equal(changed.writable, original.writable)
      assert.deepEqual(Reflect.ownKeys(target), keys, 'own-key identities and order remain unchanged')
    } finally {
      f.grid(() => {})
      Object.defineProperty(target, key, original)
    }
    const restored = Object.getOwnPropertyDescriptor(target, key)
    assert.ok(
      restored &&
        restored.value === original.value &&
        restored.enumerable === original.enumerable &&
        restored.configurable === original.configurable &&
        restored.writable === original.writable,
      'repair restores the exact descriptor',
    )
    assert.doesNotThrow(() => f.ownership.validateCurrent(), 'a later pass reviews the repaired genuine state freshly')
  }
})

test('public Array observers cannot poison a private census baseline to bless late plain-row drift', async () => {
  for (const channel of ['push', 'iterator'] as const) {
    const f = await fixture(),
      plain = await f.add(`privacy-${channel}`, { Base: { prototype: 2001 } })
    f.bindGrid()
    const define = Object.defineProperty,
      describe = Object.getOwnPropertyDescriptor,
      apply = Reflect.apply,
      push = describe(Array.prototype, 'push')!,
      iterate = describe(Array.prototype, Symbol.iterator)!,
      iteratorNext = Object.getPrototypeOf(apply(iterate.value, [], [])).next,
      source = describe(plain, 'sourcePath'),
      type = describe(plain.base, 'type'),
      prototype = describe(plain.base, 'prototype'),
      originalSource = plain.sourcePath,
      originalType = plain.base.type,
      originalPrototype = plain.base.prototype
    let leaked: any = null,
      failure: unknown,
      changedWorld = false
    // This adversarial observer recognizes the discovered public hand-off.
    // It never supplies a census or an authority capability to the service.
    const observe = (value: any) => {
      if (!value || typeof value !== 'object') return
      const entity = describe(value, 'entity'),
        rich = describe(value, 'rich'),
        values = describe(value, 'values')
      if (entity?.value === plain && rich?.value === false && Array.isArray(values?.value) && values.value.length === 8)
        leaked = value
    }
    const install = () => {
      if (channel === 'push') {
        define(Array.prototype, 'push', {
          ...push,
          value: function (this: unknown[], ...values: unknown[]) {
            for (let index = 0; index < values.length; index++) observe(values[index])
            return apply(push.value, this, values)
          },
        })
      } else {
        define(Array.prototype, Symbol.iterator, {
          ...iterate,
          value: function (this: unknown[]) {
            const iterator = apply(iterate.value, this, [])
            return {
              next() {
                const result = apply(iteratorNext, iterator, []) as IteratorResult<unknown>
                if (!result.done) observe(result.value)
                return result
              },
              [Symbol.iterator]() {
                return this
              },
            }
          },
        })
      }
    }
    try {
      // Install through an existing real capacity provider. Its first pass is
      // valid; the next pass must keep its newly captured baseline private.
      f.capacity(install)
      f.ownership.validateCurrent()
      leaked = null
      f.grid(() => {
        plain.sourcePath = `${originalSource}-late`
        plain.base.type = 'Wall'
        plain.base.prototype = originalPrototype + 1
        // The unsafe storage-only hoist exposes this exact mutable DATA row.
        // Repairing its saved scalars would suppress the terminal drift error.
        if (leaked) {
          leaked.values[1] = plain.sourcePath
          leaked.values[4] = plain.base.type
          leaked.values[5] = plain.base.prototype
        }
      })
      try {
        f.ownership.validateCurrent()
      } catch (error) {
        failure = error
      }
      changedWorld =
        plain.sourcePath !== originalSource &&
        plain.base.type !== originalType &&
        plain.base.prototype !== originalPrototype
    } finally {
      // Restore ambient helpers before assertions, provider cleanup or repair.
      define(Array.prototype, 'push', push)
      define(Array.prototype, Symbol.iterator, iterate)
      f.capacity(() => {})
      f.grid(() => {})
      if (source) define(plain, 'sourcePath', source)
      else delete plain.sourcePath
      if (type) define(plain.base, 'type', type)
      else delete plain.base.type
      if (prototype) define(plain.base, 'prototype', prototype)
      else delete plain.base.prototype
    }
    assert.equal(changedWorld, true, `${channel} lane must reach actual late source/type/prototype drift`)
    assert.ok(
      failure instanceof Error && /Ownership validation inputs changed/.test(failure.message),
      `${channel} observer must not bless the invalid world by rewriting a leaked baseline`,
    )
    assert.doesNotThrow(() => f.ownership.validateCurrent(), 'exact world repair permits a fresh complete pass')
  }
})
