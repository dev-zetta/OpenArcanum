// SPDX-License-Identifier: GPL-3.0-or-later
// Owned source documents and genuine Manager allocations. No retail admission.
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
      contents:
        "export {default as InventoryOwnership,validateOwnership,readInventoryNativePlanningHeld,readInventoryNativePlanningItemParent} from './server/authority/InventoryOwnership'; export {default as Manager} from './shared/entity/Manager'; export {default as Engine} from './shared/scripting/ScriptEngine'; export {createAuthorityRawPlanningData,assertAuthorityRawPlanningData,disposeAuthorityRawPlanningData} from './server/authority/AuthorityRawPlanningData';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-validated-inventory.ts',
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

async function fixture(
  t: import('node:test').TestContext,
  options: {
    capacity?: number | null | 'absent'
    quantities?: boolean
    native?: boolean
    actorSource?: string
    actorInventorySource?: number
    quarantine?: boolean
  } = {},
) {
  const actorSource = options.actorSource ?? '16086.json',
    documents: Record<string, any> = {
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
      70001: {
        Base: { type: 'Gold', prototype: 70001, flags: ['Inventory'], location: [4, 4], offset: [0, 0] },
        Item: { parent: null, flags: [], invLocation: 11, weight: 0, magicWeightAdj: 0, magicTechComplexity: 0 },
        Gold: { quantity: 7 },
      },
      70002: {
        Base: { type: 'Ammo', prototype: 70002, flags: ['Inventory'], location: [4, 4], offset: [0, 0] },
        Item: { parent: null, flags: [], invLocation: 13, weight: 1, magicWeightAdj: 0, magicTechComplexity: 0 },
        Ammo: { quantity: 11 },
      },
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
      id: 'Owned validated inventory',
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
  const add = async (id: string, data: any, sourcePath = id) => {
    const entity = await manager.newEntity(id, data)
    entity.sourcePath = sourcePath
    entity.map = map
    const tile = map.getTile(entity.base.location.x, entity.base.location.y)
    ;(tile[entity.base.type] ||= {})[id] = entity
    return entity
  }
  const entries = [
    { id: 'first', slot: 7 },
    ...(options.quantities
      ? [
          { id: 'coins', slot: 0 },
          { id: 'bullets', slot: 3 },
        ]
      : []),
  ]
  const actor = await add(
      '0',
      {
        Base: { prototype: 16086 },
        Critter: {
          inventory: entries,
          inventoryIndex: entries.length,
          inventorySource: options.actorInventorySource ?? 0,
        },
      },
      actorSource,
    ),
    box = await add('box', {
      Base: { prototype: 3045 },
      Container: { inventory: [{ id: 'second', slot: 3 }], inventoryIndex: 1 },
    }),
    first = await add('first', { Base: { prototype: 900001 }, Item: { parent: actorSource } }),
    second = await add('second', { Base: { prototype: 900001 }, Item: { parent: 'box' } }),
    outsider = await add('outsider', { Base: { prototype: 17139 } })
  if (options.quantities) {
    await add('coins', { Base: { prototype: 70001 }, Item: { parent: actorSource } })
    await add('bullets', { Base: { prototype: 70002 }, Item: { parent: actorSource } })
  }
  const quarantine = options.quarantine
    ? await add('quarantined', { Base: { prototype: 10079 }, Item: { parent: 'box' } })
    : null
  let capacity: number | null =
      options.capacity === undefined || options.capacity === 'absent' ? 4000 : options.capacity,
    capacityAction = () => {},
    weightAction = () => {},
    weight = 17
  const ownership = new api.InventoryOwnership(map, actor, {
    canTakeFrom: () => true,
    ...(options.actorInventorySource
      ? { inventorySources: new Map([[actorSource, options.actorInventorySource]]) }
      : {}),
    ...(options.capacity === 'absent'
      ? {}
      : {
          getCarryCapacity() {
            capacityAction()
            return capacity
          },
        }),
    reviewedUnlistedItems: quarantine
      ? [
          {
            entity: quarantine,
            owner: box,
            review() {
              return true
            },
          },
        ]
      : [],
  })
  if (options.native)
    ownership.bindNativeItemProfile(
      (entity: any) => entity === first,
      () => {
        weightAction()
        return weight
      },
    )
  t.after(() => {
    ownership.clear()
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
    tiles.clear()
    events.removeAllListeners()
  })
  return {
    manager,
    map,
    actor,
    first,
    second,
    box,
    outsider,
    quarantine,
    ownership,
    capacityAction(action: () => void) {
      capacityAction = action
    },
    weightAction(action: () => void) {
      weightAction = action
    },
    setCapacity(value: number | null) {
      capacity = value
    },
    setWeight(value: number) {
      weight = value
    },
  }
}

test('fresh combined projection preserves sorted quantities and returns detached public rows', async t => {
  const f = await fixture(t, { quantities: true, capacity: null }),
    expected = f.ownership.actorInventory(),
    before = JSON.stringify(f.actor.critter.inventory)
  const actual = f.ownership.validatedActorInventory()
  assert.deepEqual(actual, expected)
  assert.deepEqual(
    actual.items.map((row: any) => [row.id, row.slot, row.quantity ?? null]),
    [
      ['coins', 0, 7],
      ['bullets', 3, 11],
      ['first', 7, null],
    ],
  )
  assert.deepEqual(actual.carrying, { supported: false })
  actual.items[0].slot = 99
  actual.items[0].quantity = 999
  actual.items[0].label = 'changed detached label'
  assert.deepEqual(f.ownership.validatedActorInventory(), expected)
  assert.equal(JSON.stringify(f.actor.critter.inventory), before)
  assert.equal(f.ownership.validateCurrent(), undefined, 'legacy void validation remains void')
})

test('reciprocal validation checks reverse links for an empty inventory and competing claims for a listed item', async t => {
  const { map, actor, box, first } = await fixture(t)
  const validate = () => api.validateOwnership(map, actor)
  actor.critter.inventory = []
  actor.critter.inventoryIndex = 0
  assert.equal(validate().code, 'UNSUPPORTED_CONTAINER', 'an unlisted item still points to the actor')
  first.item.parent = null
  assert.deepEqual(validate().items, [])

  first.item.parent = actor.sourcePath
  actor.critter.inventory = [{ id: first.sourcePath, slot: 7 }]
  actor.critter.inventoryIndex = 1
  assert.equal(validate().items.length, 1)
  box.container.inventory = [...box.container.inventory, { id: first.sourcePath, slot: 8 }]
  box.container.inventoryIndex = 2
  assert.equal(validate().code, 'UNSUPPORTED_CONTAINER', 'another owner claims the same listed item')
})
test('passive planning uses the genuine live location when an ordinary candidate row has no grid override', async t => {
  const f = await fixture(t),
    raw = api.createAuthorityRawPlanningData(),
    engine = new api.Engine({
      host: {
        getObject() {
          return null
        },
        isOff() {
          return false
        },
        prepareObjectWrites() {
          return { apply() {}, rollback() {} }
        },
        emitPresentation() {},
      },
      resolver: {
        contentIdentity: 'owned-held-locations',
        resolve() {
          return undefined
        },
      },
    })
  let held: any
  const tx = engine.prepareHostDraft(
    (draft: any) => {
      f.ownership.beginItemLifecycle(draft)
      held = api.readInventoryNativePlanningHeld(f.ownership, raw, f.actor, draft)
      assert.equal(held.actor === f.actor, true)
      assert.equal(held.items[0].entity === f.first, true)
      assert.equal(held.items[0].invLocation, 7)
      assert.equal(f.ownership.itemView('first', draft).invLocation, 7)
    },
    { scriptId: 'owned:passive-held-location', line: 0 },
  )
  try {
    api.assertAuthorityRawPlanningData(raw)
    f.first.item.invLocation = 8
    assert.throws(() => api.assertAuthorityRawPlanningData(raw), /DATA|changed/)
  } finally {
    f.first.item.invLocation = 7
    api.disposeAuthorityRawPlanningData(raw)
    tx.rollback()
  }
  assert.equal(f.first.item.parent, f.actor.sourcePath)
})
test('passive planning still rejects malformed live locations after ordinary candidate construction', async t => {
  for (const location of [NaN, 1.5, 0x80000000]) {
    const f = await fixture(t),
      raw = api.createAuthorityRawPlanningData(),
      engine = new api.Engine({
        host: {
          getObject() {
            return null
          },
          isOff() {
            return false
          },
          prepareObjectWrites() {
            return { apply() {}, rollback() {} }
          },
          emitPresentation() {},
        },
        resolver: {
          contentIdentity: 'owned-held-refusal',
          resolve() {
            return undefined
          },
        },
      })
    try {
      assert.throws(
        () =>
          engine.prepareHostDraft(
            (draft: any) => {
              f.ownership.beginItemLifecycle(draft)
              f.first.item.invLocation = location
              api.readInventoryNativePlanningHeld(f.ownership, raw, f.actor, draft)
            },
            { scriptId: 'owned:passive-held-refusal', line: 0 },
          ),
        /parent\/location|changed/,
      )
    } finally {
      f.first.item.parent = f.actor.sourcePath
      f.first.item.invLocation = 7
      api.disposeAuthorityRawPlanningData(raw)
    }
  }
})

test('native item parent resolves actual PC and Container holders with reciprocal membership', async t => {
  const f = await fixture(t),
    raw = api.createAuthorityRawPlanningData(),
    draft = {}
  try {
    const first = api.readInventoryNativePlanningItemParent(f.ownership, raw, f.first, draft),
      second = api.readInventoryNativePlanningItemParent(f.ownership, raw, f.second, draft)
    assert.equal(first.found, 1)
    assert.equal(first.parent === f.actor, true)
    assert.equal(second.found, 1)
    assert.equal(second.parent === f.box, true)
    api.assertAuthorityRawPlanningData(raw)
    f.first.item.parent = 'box'
    assert.throws(() => api.assertAuthorityRawPlanningData(raw), /changed|DATA/)
  } finally {
    f.first.item.parent = f.actor.sourcePath
    api.disposeAuthorityRawPlanningData(raw)
  }
})
test('native item parent tests Inventory before reading the parent field', async t => {
  const f = await fixture(t),
    raw = api.createAuthorityRawPlanningData()
  f.first.base.flags.remove('Inventory')
  let calls = 0
  const component = f.first.item,
    descriptor = Object.getOwnPropertyDescriptor(component, 'parent')
  Object.defineProperty(component, 'parent', {
    configurable: true,
    get() {
      calls++
      throw Error('unreached item parent')
    },
  })
  try {
    const result = api.readInventoryNativePlanningItemParent(f.ownership, raw, f.first, {})
    assert.equal(result.found, 0)
    assert.equal(result.parent, null)
    assert.equal(calls, 0)
  } finally {
    api.disposeAuthorityRawPlanningData(raw)
    if (descriptor) Object.defineProperty(component, 'parent', descriptor)
    else delete component.parent
    f.first.base.flags.add('Inventory')
  }
})
test('native item parent refuses an Inventory parent without a reciprocal holder entry', async t => {
  const f = await fixture(t),
    raw = api.createAuthorityRawPlanningData()
  f.first.item.parent = 'box'
  try {
    assert.throws(
      () => api.readInventoryNativePlanningItemParent(f.ownership, raw, f.first, {}),
      /reciprocal canonical membership/,
    )
  } finally {
    f.first.item.parent = f.actor.sourcePath
    api.disposeAuthorityRawPlanningData(raw)
  }
})
test('native item parent reads ordinary candidate rows without inventing an inventory grid override', async t => {
  const f = await fixture(t),
    raw = api.createAuthorityRawPlanningData(),
    engine = new api.Engine({
      host: {
        getObject() {
          return null
        },
        isOff() {
          return false
        },
        prepareObjectWrites() {
          return { apply() {}, rollback() {} }
        },
        emitPresentation() {},
      },
      resolver: {
        contentIdentity: 'owned-parent-candidate',
        resolve() {
          return undefined
        },
      },
    })
  const tx = engine.prepareHostDraft(
    (draft: any) => {
      f.ownership.beginItemLifecycle(draft)
      const result = api.readInventoryNativePlanningItemParent(f.ownership, raw, f.first, draft)
      assert.equal(result.found, 1)
      assert.equal(result.parent === f.actor, true)
      api.assertAuthorityRawPlanningData(raw)
    },
    { scriptId: 'owned:parent-candidate', line: 0 },
  )
  try {
    api.assertAuthorityRawPlanningData(raw)
  } finally {
    api.disposeAuthorityRawPlanningData(raw)
    tx.rollback()
  }
})
test('native item parent rejects copied ownership before foreign raw item or draft providers', () => {
  let calls = 0
  const trap = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('foreign provider')
      },
      getOwnPropertyDescriptor() {
        calls++
        throw Error('foreign descriptor')
      },
    },
  )
  assert.throws(
    () => api.readInventoryNativePlanningItemParent(Object.create(api.InventoryOwnership.prototype), trap, trap, trap),
    TypeError,
  )
  assert.equal(calls, 0)
})
test('native item parent retains its defining method despite mutable instance and prototype shadows', async t => {
  const f = await fixture(t),
    raw = api.createAuthorityRawPlanningData(),
    saved = api.InventoryOwnership.prototype.readNativePlanningItemParent
  let calls = 0
  Object.defineProperty(f.ownership, 'readNativePlanningItemParent', {
    configurable: true,
    get() {
      calls++
      throw Error('shadow parent reader')
    },
  })
  api.InventoryOwnership.prototype.readNativePlanningItemParent = () => {
    calls++
    throw Error('shadow prototype')
  }
  try {
    const result = api.readInventoryNativePlanningItemParent(f.ownership, raw, f.first, {})
    assert.equal(result.found, 1)
    assert.equal(result.parent === f.actor, true)
    assert.equal(calls, 0)
  } finally {
    api.InventoryOwnership.prototype.readNativePlanningItemParent = saved
    delete f.ownership.readNativePlanningItemParent
    api.disposeAuthorityRawPlanningData(raw)
  }
})

test('combined projection retains supported, unsupported and absent capacity policies', async t => {
  for (const capacity of [4000, null, 'absent'] as const) {
    const f = await fixture(t, { capacity }),
      expected = f.ownership.actorInventory()
    assert.deepEqual(f.ownership.validatedActorInventory(), expected)
    if (capacity === null) assert.deepEqual(expected.carrying, { supported: false })
    if (capacity === 'absent') assert.equal(Object.hasOwn(expected, 'carrying'), false)
    if (capacity === 4000) assert.equal(expected.items[0].weight, 1)
  }
})

test('native source weight is evaluated rather than replaced by stored Item.weight identity', async t => {
  const f = await fixture(t, { native: true }),
    expected = f.ownership.actorInventory()
  assert.equal(f.first.item.weight, 1)
  assert.equal(expected.items[0].weight, 17)
  assert.deepEqual(f.ownership.validatedActorInventory(), expected)
  f.setWeight(23)
  const next = f.ownership.validatedActorInventory()
  assert.equal(next.items[0].weight, 23)
  assert.deepEqual(next, f.ownership.actorInventory(), 'a later call uses the current genuine source-weight provider')
})

test('capacity provider mutation of another owner item is rejected before returning rows', async t => {
  const f = await fixture(t)
  f.capacityAction(() => {
    f.second.item.parent = '16086.json'
  })
  assert.throws(() => f.ownership.validatedActorInventory(), /ownership|validation inputs/i)
  f.capacityAction(() => {})
  f.second.item.parent = 'box'
  assert.deepEqual(f.ownership.validatedActorInventory(), f.ownership.actorInventory())
})

test('late native weight provider cannot add an unadmitted owner claim', async t => {
  const f = await fixture(t, { native: true })
  f.weightAction(() => {
    Object.defineProperty(f.outsider.critter, 'inventory', {
      value: [{ id: 'first', slot: 0 }],
      writable: true,
      configurable: true,
    })
    Object.defineProperty(f.outsider.critter, 'inventoryIndex', { value: 1, writable: true, configurable: true })
  })
  assert.throws(() => f.ownership.validatedActorInventory(), /validation inputs changed/)
  f.weightAction(() => {})
  delete f.outsider.critter.inventory
  delete f.outsider.critter.inventoryIndex
  assert.doesNotThrow(() => f.ownership.validatedActorInventory())
})

test('late native weight provider cannot rewrite an unlisted source parent or world identity', async t => {
  const f = await fixture(t, { native: true, quarantine: true })
  f.weightAction(() => {
    f.quarantine.item.parent = '16086.json'
  })
  assert.throws(() => f.ownership.validatedActorInventory(), /quarantined|validation inputs/i)
  f.quarantine.item.parent = 'box'
  f.weightAction(() => {
    f.outsider.sourcePath = 'first'
  })
  assert.throws(() => f.ownership.validatedActorInventory(), /validation inputs changed/)
  f.weightAction(() => {})
  f.outsider.sourcePath = 'outsider'
  assert.doesNotThrow(() => f.ownership.validatedActorInventory())
})

test('an unavailable weight result still runs the terminal drift fence', async t => {
  const f = await fixture(t, { native: true })
  f.setWeight(NaN)
  assert.equal(f.ownership.validatedActorInventory().code, 'INVENTORY_UNAVAILABLE')
  f.weightAction(() => {
    f.second.item.parent = '16086.json'
  })
  assert.throws(() => f.ownership.validatedActorInventory(), /validation inputs changed/)
  f.weightAction(() => {})
  f.second.item.parent = 'box'
  f.setWeight(17)
  assert.equal(f.ownership.validatedActorInventory().code, undefined)
})

test('combined reads reject between-call tampering and keep unsupported actor admission closed', async t => {
  const f = await fixture(t)
  f.ownership.validatedActorInventory()
  f.first.item.weight = 99
  assert.throws(() => f.ownership.validatedActorInventory(), /item content|weight/i)
  f.first.item.weight = 1
  assert.doesNotThrow(() => f.ownership.validatedActorInventory())
  const other = await fixture(t, { actorSource: 'owned-other-pc.json' })
  assert.equal(other.ownership.validatedActorInventory().code, 'INVENTORY_UNAVAILABLE')
  assert.deepEqual(other.ownership.validatedActorInventory(), other.ownership.actorInventory())
})

// A source-backed owner baseline may be nonzero without granting the fixed0
// controlled-actor private-inventory admission used by standalone reads.
test('a genuine nonzero source owner retains standalone actor inventory rejection', async t => {
  const f = await fixture(t, { actorInventorySource: 1 })
  assert.doesNotThrow(() => f.ownership.validateCurrent())
  const expected = f.ownership.actorInventory()
  assert.equal(expected.code, 'INVENTORY_UNAVAILABLE')
  assert.equal(expected.message, 'Recovered inventory ownership is missing or inconsistent')
  assert.deepEqual(f.ownership.validatedActorInventory(), expected)
})
