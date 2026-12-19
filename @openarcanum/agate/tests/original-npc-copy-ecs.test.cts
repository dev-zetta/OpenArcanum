// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export { default as Manager } from './shared/entity/Manager';
    export * from './server/authority/OriginalNpcCopyEcs';
    export * from './server/authority/OriginalNpcCopyConstruction';
    export {default as Prototype,readPrototypeNativeComponentGetTarget} from './shared/entity/Prototype';
    export {matchesOriginalSourceEntity} from './server/authority/OriginalSourceEntity';
    export {createAuthorityRawPlanningData,readAuthorityRawPlanningField,assertAuthorityRawPlanningData,disposeAuthorityRawPlanningData} from './server/authority/AuthorityRawPlanningData';
    export {default as Ai,reviewGeneratedAiRegistry} from './server/authority/AuthorityAi';
    export {default as OriginalGenerator} from './server/authority/OriginalGenerator';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-npc-copy.ts',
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
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})

function source() {
  // Independently authored source-shaped documents. No original payloads.
  const seedId = 'Owned/Sector/0/0/Npc/seed.json',
    types = ['Armor', 'Weapon', 'Food', 'Food', 'Scroll', 'Scroll', 'Ammo']
  const prototypes = [8159, 6117, 10079, 10079, 11079, 11106, 7058]
  const children = types.map((type, slot) => ({
    sourceId: `Owned/source/${type}/child-${slot}.json`,
    sourceSha256: String(slot + 1).repeat(64),
    slots: slot === 2 ? { '1': { scriptId: null, flags: 3, counters: [4, 3, 2, 1] } } : {},
    raw: {
      Base: {
        type,
        prototype: prototypes[slot],
        location: slot === 6 ? [70, 17] : [12 + slot, 18],
        offset: [slot ? -slot * 2 : 0, slot * 3],
        flags: ['Inventory', 'Flat', 'NoBlock'],
      },
      Item: { parent: seedId, invLocation: slot === 0 ? 1006 : slot === 1 ? 1004 : slot - 2, flags: [] },
      Visual: { render: { flags: [] }, classes: { current: { type: 'Item', number: slot, frame: 0 } } },
      [type]: { flags: [], ...(type === 'Ammo' ? { quantity: 12 } : {}) },
    },
  }))
  return {
    profile: 'source-gaylin-generator-copy-v1',
    npc: {
      sourceId: seedId,
      sourceSha256: 'a'.repeat(64),
      slots: {
        '9': { scriptId: 'arcanum:2816', flags: 7, counters: [1, 2, 3, 4] },
        '10': { scriptId: null, flags: 0, counters: [0, 0, 0, 0] },
      },
      raw: {
        Base: {
          type: 'Npc',
          prototype: 17139,
          location: [11, 17],
          offset: [0, 0],
          flags: ['Off', 'SeeThrough', 'ShootThrough', 'ProvidesCover', 'Invulnerable'],
        },
        Critter: {
          inventory: children.map((child, slot) => ({ id: child.sourceId, slot })),
          inventoryIndex: 7,
          inventorySource: 0,
          goldId: null,
          arrowsId: children[6]!.sourceId,
          bulletsId: null,
          powerCellsId: null,
          fuelId: null,
          flags: [],
          effectIds: [79, 330, 66],
          effectCauses: [2, 9, 0],
        },
        Npc: {
          flags: ['WaypointsDay', 'CheckWield', 'Generator', 'GeneratorRate1', 'GeneratorRate2'],
          generatorData: -1200603008,
          substituteInventoryId: 'Owned/source/Container/stock.json',
          standpointDay: [10, 16],
          standpointNight: [10, 15],
          waypoints: [],
        },
        Visual: {
          render: { flags: [] },
          classes: { current: { type: 'Critter', number: 123, frame: 0, weapon: 'Bow' } },
        },
      },
    },
    children,
  }
}
async function world() {
  const input = source(),
    captured = api.captureOriginalNpcCopySource(input),
    events = new EventEmitter(),
    documents = new Map<string, any>()
  for (const member of [input.npc, ...input.children]) documents.set(String(member.raw.Base.prototype), member.raw)
  const manager = new api.Manager({
    options: { headless: true },
    events,
    assetLoader: {
      async loadJsonFile(key: string) {
        return structuredClone(documents.get(key))
      },
    },
  })
  for (const key of documents.keys()) await manager.loadPrototype(key, key)
  const tiles = new Map<string, any>(),
    sectors = new Map<string, any>(),
    entities: any[] = []
  const sectorKey = (x: number, y: number) => `${Math.floor(x / 64)},${Math.floor(y / 64)}`
  const map = {
    id: 'Owned',
    world: { events },
    entityManager: manager,
    width: 2,
    height: 1,
    getTile(x: number, y: number) {
      return tiles.get(`${x},${y}`)
    },
    getSectorFromLocation(location: any) {
      return sectors.get(sectorKey(location.x, location.y))
    },
  }
  for (const [index, member] of [input.npc, ...input.children].entries()) {
    const entity = await manager.newEntity(`source-${index}`, structuredClone(member.raw))
    entity.map = map
    entity.sourcePath = member.sourceId
    entities.push(entity)
    const [x, y] = member.raw.Base.location,
      key = `${x},${y}`,
      tile = tiles.get(key) || { type: 'floor' }
    tiles.set(key, tile)
    ;(tile[entity.base.type] ||= {})[entity.id] = entity
    const sk = sectorKey(x, y),
      sector = sectors.get(sk) || { entities: new Map() }
    sectors.set(sk, sector)
    sector.entities.set(entity.id, entity)
  }
  const notifications: any[] = [],
    used = () => Object.fromEntries(Object.entries(manager.poolStats()).map(([key, value]: any) => [key, value.used]))
  manager.messenger.listenTo(api.Manager.ENTITY_CREATED, (entity: any) => notifications.push(entity))
  const options = (extra: any = {}) => ({
    source: captured,
    map,
    manager,
    npc: entities[0],
    children: entities.slice(1),
    id: 'authority:generated:owned:1',
    birthTileWading: false,
    reviewSource: () => true,
    ...extra,
  })
  const prepare = (extra: any = {}) => api.prepareOriginalNpcCopyEcs(options(extra))
  const stage = (extra: any = {}) => api.stageOriginalNpcCopyEcs(options(extra))
  return { input, captured, manager, map, entities, tiles, sectors, notifications, prepare, stage, used, documents }
}

test('restoring the same flag bits in another insertion order preserves initial copy and source admission', async () => {
  const w = await world(),
    graph = w.stage(),
    review = <T,>(body: () => T): T => body()
  for (const entity of [...w.entities, ...graph.objects])
    for (const component of [entity.base, entity.npc, entity.critter, entity.item]) {
      const flags = component?.flags
      if (flags) flags.set([...flags.toPlainObject()].reverse())
    }
  graph.assertSource()
  graph.assertSource(review)
  graph.assertInitial()
  graph.assertInitial(review)
  assert.equal(api.matchesOriginalSourceEntity(w.entities[0], w.captured.npc.raw), true)
  assert.equal(api.matchesOriginalSourceEntity(w.entities[0], w.input.npc.raw), true)
  assert.equal(api.matchesOriginalSourceEntity(w.entities[0], w.input.npc.raw, review), true)
  assert.equal(w.manager.entities.size, 8)
  assert.equal(w.notifications.length, 0)
  graph.discard()
})

test('unordered flags still reject missing, added and renamed bits in genuine source and copied graphs', async () => {
  const w = await world(),
    graph = w.stage(),
    review = <T,>(body: () => T): T => body(),
    targets = [w.entities[0], graph.npc]
  for (const entity of targets) {
    const flags = entity.npc.flags,
      before = flags.toPlainObject()
    for (const next of [
      before.filter((name: string) => name !== 'CheckWield'),
      [...before, 'OwnedUnreviewedBit'],
      before.map((name: string) => (name === 'CheckWield' ? 'OwnedRenamedBit' : name)),
    ]) {
      flags.set(next)
      for (const fresh of [undefined, review])
        assert.throws(() => graph.assertInitial(fresh), /source closure|copy graph/)
      if (entity === w.entities[0]) {
        assert.equal(api.matchesOriginalSourceEntity(entity, w.captured.npc.raw), false)
        for (const fresh of [undefined, review])
          assert.equal(api.matchesOriginalSourceEntity(entity, w.input.npc.raw, fresh), false)
      }
      flags.set(before)
    }
  }
  graph.assertInitial(review)
  graph.discard()
})

test('copy comparison preserves inventory and effect ordering even when flag order changes', async () => {
  const w = await world(),
    graph = w.stage(),
    review = <T,>(body: () => T): T => body(),
    flags = graph.npc.npc.flags
  flags.set([...flags.toPlainObject()].reverse())
  graph.assertInitial(review)
  for (const field of ['inventory', 'effectIds', 'effectCauses']) {
    const values = graph.npc.critter[field],
      first = values[0],
      second = values[1]
    values[0] = second
    values[1] = first
    assert.throws(() => graph.assertInitial(), /copy graph/)
    assert.throws(() => graph.assertInitial(review), /copy graph/)
    values[0] = first
    values[1] = second
  }
  graph.assertInitial(review)
  graph.discard()
})

test('a flag projection cannot hide duplicates or borrow a later provider to repair a source mutation', async () => {
  const w = await world(),
    graph = w.stage(),
    flags = graph.npc.npc.flags,
    descriptor = Object.getOwnPropertyDescriptor(flags, 'toPlainObject'),
    names = flags.toPlainObject(),
    review = <T,>(body: () => T): T => body()
  try {
    Object.defineProperty(flags, 'toPlainObject', {
      configurable: true,
      value: () => [names[0], names[0], ...names.slice(2)],
    })
    assert.throws(() => graph.assertInitial(), /copy graph/)
    assert.throws(() => graph.assertInitial(review), /copy graph/)
  } finally {
    if (descriptor) Object.defineProperty(flags, 'toPlainObject', descriptor)
    else Reflect.deleteProperty(flags, 'toPlainObject')
  }
  const source = w.entities[0].npc.flags,
    later = w.entities[7].item,
    parent = later.parent,
    old = Object.getOwnPropertyDescriptor(source, 'toPlainObject'),
    raw = api.createAuthorityRawPlanningData()
  let calls = 0
  api.readAuthorityRawPlanningField(raw, later, 'parent')
  const fenced = <T,>(body: () => T): T => {
    api.assertAuthorityRawPlanningData(raw)
    try {
      return body()
    } finally {
      api.assertAuthorityRawPlanningData(raw)
    }
  }
  try {
    const initial = source.toPlainObject()
    Object.defineProperty(source, 'toPlainObject', {
      configurable: true,
      get() {
        calls++
        later.parent = 'owned transient flag projection'
        return () => [...initial].reverse()
      },
    })
    assert.throws(() => graph.assertSource(fenced), propertyCorridorRawFault)
    assert.equal(calls, 1)
  } finally {
    later.parent = parent
    if (old) Object.defineProperty(source, 'toPlainObject', old)
    else Reflect.deleteProperty(source, 'toPlainObject')
    api.disposeAuthorityRawPlanningData(raw)
  }
  graph.assertInitial(review)
  graph.discard()
})

test('source capture owns every array and slot, and recapture retains the same content identity', () => {
  const input = source(),
    captured = api.captureOriginalNpcCopySource(input)
  input.npc.raw.Critter.effectIds[0] = 999
  input.npc.slots[9]!.counters[0] = 200
  assert.deepEqual(captured.npc.raw.Critter.effectIds, [79, 330, 66])
  assert.deepEqual(captured.npc.slots[9].counters, [1, 2, 3, 4])
  assert.equal(api.captureOriginalNpcCopySource(captured).identity, captured.identity)
  assert.ok(Object.isFrozen(captured.children[0].raw.Item))
  assert.ok(Object.isFrozen(captured.npc.slots[9].counters))
})

test('the actual Manager stages eight independent objects and publishes only the complete graph', async () => {
  const w = await world(),
    base = w.used(),
    prepared = w.prepare()
  assert.equal(w.manager.entities.size, 8)
  assert.equal(w.notifications.length, 0)
  prepared.apply()
  prepared.assertApplied()
  assert.equal(w.manager.entities.size, 16)
  assert.equal(w.notifications.length, 0)
  const npc = prepared.npc
  assert.equal(npc.base.flags.has('Off'), false)
  assert.equal(npc.base.flags.has('Invulnerable'), false)
  assert.equal(npc.base.flags.has('Dynamic'), true)
  assert.equal(npc.npc.flags.has('Generator'), false)
  assert.equal(npc.npc.flags.has('Generated'), true)
  assert.deepEqual(npc.npc.standpointDay.toArray(), [11, 17])
  assert.deepEqual(npc.npc.standpointNight.toArray(), [11, 17])
  assert.equal(npc.critter.arrowsId, w.input.children[6]!.sourceId)
  assert.notEqual(npc.critter.arrowsId, prepared.children[6].sourcePath)
  assert.equal(npc.npc.substituteInventoryId, w.input.npc.raw.Npc.substituteInventoryId)
  assert.deepEqual(npc.critter.effectIds, [79, 330, 66])
  assert.notEqual(npc.critter.effectIds, w.entities[0].critter.effectIds)
  for (const [slot, child] of prepared.children.entries()) {
    assert.equal(npc.critter.inventory[slot].id, child.sourcePath)
    assert.equal(child.item.parent, npc.sourcePath)
    assert.deepEqual(child.base.location.toArray(), w.input.children[slot]!.raw.Base.location)
    assert.deepEqual(child.base.offset.toArray(), w.input.children[slot]!.raw.Base.offset)
    assert.equal(child.item.invLocation, w.input.children[slot]!.raw.Item.invLocation)
    assert.ok(child.base.flags.has('Dynamic'))
  }
  assert.equal(
    w.map.getSectorFromLocation(prepared.children[6].base.location).entities.get(prepared.children[6].id) ===
      prepared.children[6],
    true,
  )
  assert.deepEqual(prepared.attachments[0].slots[9], { scriptId: 'arcanum:2816', flags: 7, counters: [1, 2, 3, 4] })
  assert.deepEqual(prepared.attachments[3].slots[1], { scriptId: null, flags: 3, counters: [4, 3, 2, 1] })
  w.manager.messenger.listenTo(api.Manager.ENTITY_CREATED, () => {
    assert.equal(w.manager.entities.size, 16)
    prepared.assertApplied()
  })
  prepared.publish()
  assert.equal(w.notifications.length, 8)
  assert.throws(() => prepared.rollback(), /published/)
  assert.throws(() => prepared.apply(), /consumed/)
  assert.ok(w.used().entity > base.entity)
  assert.ok(w.entities[0].base.flags.has('Off'))
  assert.ok(w.entities[0].npc.flags.has('Generator'))
})

test('rollback restores exact registries, tile buckets and pool counts, then releases every reserved ID', async () => {
  const w = await world(),
    pools = w.used(),
    registry = w.manager.entities,
    tiles = [...w.tiles.values()].map(tile => ({ tile, value: { ...tile } }))
  const prepared = w.prepare()
  prepared.apply()
  prepared.preflightRollback()
  prepared.rollback()
  prepared.discard()
  assert.equal(w.manager.entities === registry, true)
  assert.deepEqual(w.used(), pools)
  assert.equal(w.notifications.length, 0)
  for (const row of tiles)
    for (const key of Object.keys(row.value)) assert.equal(Object.is(row.tile[key], row.value[key]), true)
  const retry = w.prepare()
  retry.discard()
  assert.deepEqual(w.used(), pools)
  assert.throws(() => prepared.apply(), /consumed/)
})

test('a stale source parent rejects before registration, consumes the attempt and disposes the whole staged closure', async () => {
  const w = await world(),
    pools = w.used(),
    prepared = w.prepare(),
    parent = w.entities[3].item.parent
  w.entities[3].item.parent = 'wrong'
  assert.throws(() => prepared.apply(), /source closure/)
  assert.equal(w.manager.entities.size, 8)
  assert.deepEqual(w.used(), pools)
  w.entities[3].item.parent = parent
  assert.throws(() => prepared.apply(), /consumed/)
  assert.equal(w.notifications.length, 0)
})

test('late source review cannot replace a component while retaining identical projected values', async () => {
  const w = await world(),
    pools = w.used(),
    old = w.entities[0].npc
  assert.throws(
    () =>
      w.prepare({
        reviewSource: () => {
          w.entities[0].npc = Object.create(old)
          return true
        },
      }),
    /source closure/,
  )
  w.entities[0].npc = old
  assert.deepEqual(w.used(), pools)
  assert.equal(w.manager.entities.size, 8)

  const inventory = w.entities[0].critter.inventory,
    oldSlot = inventory[0].slot
  let mutate = false
  const graph = w.stage({
    reviewSource: () => {
      if (mutate) inventory[0].slot = oldSlot + 1
      return true
    },
  })
  try {
    graph.assertSource()
    mutate = true
    assert.throws(() => graph.assertSource(), /source closure/)
    mutate = false
    inventory[0].slot = oldSlot
    graph.assertSource()
  } finally {
    inventory[0].slot = oldSlot
    graph.discard()
  }
})

test('missing source geometry after partial allocation releases all components and IDs without notifications', async () => {
  const w = await world(),
    pools = w.used(),
    old = w.tiles.get('70,17')
  w.tiles.delete('70,17')
  assert.throws(() => w.prepare(), /loaded tile/)
  assert.deepEqual(w.used(), pools)
  assert.equal(w.manager.entities.size, 8)
  w.tiles.set('70,17', old)
  const retry = w.prepare()
  retry.discard()
  assert.deepEqual(w.used(), pools)
})

test('source tile metadata determines Wading explicitly, while source art and child flags remain unchanged', async () => {
  const w = await world(),
    prepared = w.prepare({ birthTileWading: true })
  assert.ok(prepared.npc.base.flags.has('Wading'))
  assert.equal(w.entities[0].base.flags.has('Wading'), false)
  assert.equal(prepared.npc.visual.getCurrent().number, 123)
  assert.equal(prepared.npc.visual.getCurrent().weapon, 'Bow')
  assert.ok(prepared.children.every((child: any) => !child.base.flags.has('Wading')))
  prepared.discard()
})

test('mutating the exposed lineage map cannot corrupt the internal graph or rollback', async () => {
  const w = await world(),
    prepared = w.prepare(),
    pools = w.used()
  prepared.sourceCopies.clear()
  prepared.apply()
  prepared.assertApplied()
  prepared.rollback()
  prepared.discard()
  assert.equal(w.manager.entities.size, 8)
  assert.ok(w.used().entity < pools.entity)
})

test('publication observer faults remain irreversible after a complete committed graph', async () => {
  const w = await world(),
    prepared = w.prepare()
  w.manager.messenger.listenTo(api.Manager.ENTITY_CREATED, () => {
    throw new Error('owned observer fault')
  })
  prepared.apply()
  assert.throws(() => prepared.publish(), /owned observer fault/)
  prepared.assertApplied()
  assert.equal(w.manager.entities.size, 16)
  assert.throws(() => prepared.rollback(), /published/)
  assert.throws(() => prepared.discard(), /registered/)
})

for (const mode of ['replace', 'remove', 'lookup'] as const)
  test(`late geometry ${mode} rejects before registration and releases the staged closure`, async () => {
    const w = await world(),
      pools = w.used(),
      prepared = w.prepare()
    if (mode === 'replace') w.tiles.set('70,17', { type: 'floor' })
    else if (mode === 'remove') w.tiles.delete('70,17')
    else {
      const old = w.map.getTile
      w.map.getTile = (x, y) => old(x, y)
    }
    assert.throws(() => prepared.apply(), /geometry was superseded/)
    assert.equal(w.manager.entities.size, 8)
    assert.deepEqual(w.used(), pools)
    assert.equal(w.notifications.length, 0)
  })

test('loaded prototype component injection cannot add a Container capability to a copied NPC', async () => {
  const w = await world(),
    prototype = w.manager.prototypes.get('17139')
  prototype.loadComponents({ Container: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] } })
  const pools = w.used()
  assert.throws(() => w.prepare(), /source closure/)
  assert.deepEqual(w.used(), pools)
  assert.equal(w.manager.entities.size, 8)
})

test('loaded prototype-only fields cannot silently opt a copied NPC into an unreviewed capability', async () => {
  const w = await world(),
    prototype = w.manager.prototypes.get('17139')
  prototype.npc._originalData.conversationSupported = true
  const pools = w.used()
  assert.throws(() => w.prepare(), /source closure/)
  assert.deepEqual(w.used(), pools)
  assert.equal(w.manager.entities.size, 8)
})

test('prototype coverage rereads late fields in both source and retained lineage checks', async () => {
  const w = await world(),
    prototype = w.manager.prototypes.get('17139'),
    data = prototype.npc._originalData
  let mutate = false,
    reads = 0
  const graph = w.stage({
    reviewSource: () => {
      if (mutate) {
        data.unreviewedField = true
        Object.defineProperty(data, 'laterField', {
          configurable: true,
          enumerable: true,
          get() {
            reads++
            return 1
          },
        })
      }
      return true
    },
  })
  const registry = new Map([...w.manager.entities, ...graph.objects.map((entity: any) => [entity.id, entity])])
  try {
    graph.assertSource()
    graph.assertLineage(registry)
    const nested = prototype.visual._originalData.classes.current
    nested.unreviewedField = true
    try {
      assert.throws(() => graph.assertSource(), /source closure/)
      assert.throws(() => graph.assertLineage(registry), /lineage/)
    } finally {
      delete nested.unreviewedField
    }
    graph.assertSource()
    graph.assertLineage(registry)
    mutate = true
    assert.throws(() => graph.assertSource(), /source closure/)
    assert.equal(reads, 1, 'all enumerable values are read before testing coverage')
    assert.throws(() => graph.assertLineage(registry), /lineage/)
    assert.equal(reads, 2)
  } finally {
    delete data.unreviewedField
    delete data.laterField
    graph.discard()
  }
})

test('direct prototype capability injection is rejected even without serialized prototype metadata', async () => {
  const w = await world(),
    prototype = w.manager.prototypes.get('17139')
  prototype.npc.conversationSupported = true
  const pools = w.used()
  assert.throws(() => w.prepare(), /source closure/)
  assert.deepEqual(w.used(), pools)
  assert.equal(w.manager.entities.size, 8)
})

test('an opaque prototype-named copy ID becomes an own tile member without changing the bucket prototype', async () => {
  const w = await world(),
    pools = w.used(),
    prepared = w.prepare({ id: '__proto__' })
  prepared.apply()
  prepared.assertApplied()
  const bucket = w.map.getTile(11, 17).Npc
  assert.equal(Object.getPrototypeOf(bucket) === Object.prototype, true)
  assert.equal(Object.hasOwn(bucket, '__proto__'), true)
  assert.equal(bucket.__proto__ === prepared.npc, true)
  prepared.rollback()
  prepared.discard()
  assert.deepEqual(w.used(), pools)
  assert.equal(Object.hasOwn(w.map.getTile(11, 17).Npc, '__proto__'), false)
})

for (const [label, change] of [
  ['missing child', (f: any) => f.children.pop()],
  ['wrong cached arrows', (f: any) => (f.npc.raw.Critter.arrowsId = f.children[0].sourceId)],
  ['wrong parent', (f: any) => (f.children[2].raw.Item.parent = 'wrong')],
  ['bad attachment counter', (f: any) => (f.npc.slots[9].counters[0] = 256)],
  ['source inventory regeneration', (f: any) => (f.npc.raw.Critter.inventorySource = 5)],
] as const)
  test(`unreviewed source closure rejects: ${label}`, () => {
    const f = source()
    change(f)
    assert.throws(() => api.captureOriginalNpcCopySource(f), /Original NPC copy/)
  })

function generator(w: Awaited<ReturnType<typeof world>>) {
  return new api.OriginalGenerator(
    {
      contentIdentity: w.captured.identity,
      sourceId: w.input.npc.sourceId,
      mapId: 'Owned',
      location: [11, 17],
      packedData: -1200603008,
      npcFlags: 0x680042,
    },
    { clockGameMs: 0, nearestDistance: 30, concurrent: 0 },
  )
}
function generatorContext(clockGameMs: number, visible = false) {
  return {
    clockGameMs,
    nearestDistance: 30,
    day: true,
    generatorDisabled: false,
    sourceRect: { x: 10, y: 10, width: 10, height: 20 },
    viewports: [{ x: visible ? 0 : 100, y: visible ? 0 : 100, width: 50, height: 50 }],
    visibility: 'original-single-viewport',
  }
}

test('the native generator deadline and visibility gate compose with the actual eight-object ECS transaction', async () => {
  const w = await world(),
    service = generator(w),
    baseline = service.snapshot(),
    copies: any[] = []
  const host = {
    prepareBirth(birth: any, state: any) {
      const copy = w.prepare({ id: birth.id })
      copies.push(copy)
      return {
        apply: () => copy.apply(),
        rollback: () => copy.rollback(),
        discard: () => copy.discard(),
        publish: () => copy.publish(),
        preflightRollback: () => copy.preflightRollback(),
        assertApplied(candidate: any) {
          copy.assertApplied()
          assert.equal(w.manager.entities.size, 16)
          assert.equal(candidate.concurrent, 1)
          assert.equal(candidate.packedData, -1200603008, 'IgnoreTotal leaves source total zero')
          assert.equal(state.births[0].id, copy.npc.sourcePath)
        },
      }
    },
  }
  assert.equal(service.prepare(generatorContext(4999), host), null)
  assert.equal(copies.length, 0)
  const visible = service.prepare(generatorContext(5000, true), host)
  assert.equal(visible.gate.reason, 'visible')
  visible.apply()
  visible.publish()
  assert.equal(copies.length, 0)
  assert.equal(service.snapshot().nextCheckGameMs, 3605000)
  const birth = service.prepare(generatorContext(3605000), host)
  assert.equal(w.manager.entities.size, 8)
  assert.equal(birth.birth.initialAiDueGameMs, 3610000)
  birth.apply()
  assert.equal(service.snapshot().concurrent, 1)
  assert.equal(w.notifications.length, 0)
  birth.publish()
  assert.equal(w.notifications.length, 8)
  const saturated = service.prepare(generatorContext(7205000), host)
  assert.equal(saturated.gate.reason, 'concurrent-limit')
  saturated.apply()
  saturated.publish()
  assert.equal(copies.length, 1)
  const saved = service.snapshot(),
    fresh = await world(),
    restored = generator(fresh)
  const replay = fresh.prepare({ id: saved.births[0].id })
  replay.apply()
  replay.assertApplied()
  assert.equal(
    fresh.manager.entities.size - 8,
    saved.concurrent * 8,
    'restore host validates the retained live closure before state restore',
  )
  const restore = restored.prepareRestore(saved, 7205000)
  restore.apply()
  replay.publish()
  restore.publish()
  assert.deepEqual(restored.snapshot(), saved)
  assert.deepEqual(
    replay.children.map((child: any) => child.sourcePath),
    copies[0].children.map((child: any) => child.sourcePath),
  )
  assert.equal(baseline.births.length, 0)
  assert.equal(w.entities[0].npc.generatorData, -1200603008)
})

test('a failed composed birth validation rolls back both generator state and actual ECS/pool reservations', async () => {
  const w = await world(),
    service = generator(w),
    state = service.snapshot(),
    pools = w.used()
  const prepared = service.prepare(generatorContext(5000), {
    prepareBirth(birth: any) {
      const copy = w.prepare({ id: birth.id })
      return {
        apply: () => copy.apply(),
        rollback: () => copy.rollback(),
        discard: () => copy.discard(),
        assertApplied() {
          copy.assertApplied()
          throw new Error('owned late authority participant fault')
        },
      }
    },
  })
  assert.throws(() => prepared.apply(), /owned late authority participant fault/)
  assert.deepEqual(service.snapshot(), state)
  assert.deepEqual(w.used(), pools)
  assert.equal(w.manager.entities.size, 8)
  assert.equal(w.notifications.length, 0)
  const retry = service.prepare(generatorContext(5000), {
    prepareBirth(birth: any) {
      const copy = w.prepare({ id: birth.id })
      return {
        apply: () => copy.apply(),
        rollback: () => copy.rollback(),
        discard: () => copy.discard(),
        assertApplied: () => copy.assertApplied(),
      }
    },
  })
  retry.apply()
  retry.rollback()
  assert.deepEqual(service.snapshot(), state)
  assert.deepEqual(w.used(), pools)
})

test('copy staging neither reads spatial services nor prepares a Manager registration', async () => {
  const w = await world(),
    registry = w.manager.entities,
    pools = w.used(),
    groups = w.manager.groups,
    dynamic = w.manager.dynamicEntities
  const groupMembers = [...groups].map(([id, group]: any) => [id, group.entities.map((entity: any) => entity.id)]),
    dirty = [...w.manager.dirtyEntities]
  w.map.getTile = () => {
    throw new Error('staging read geometry')
  }
  w.map.getSectorFromLocation = () => {
    throw new Error('staging read sector')
  }
  w.manager.prepareStagedEntities = () => {
    throw new Error('staging prepared registration')
  }
  const graph = w.stage()
  graph.assertSource()
  graph.assertInitial()
  assert.equal(graph.allocations.length, 8)
  assert.equal(graph.objects[0] === graph.npc, true)
  assert.equal(graph.objects[7] === graph.children[6], true)
  assert.equal(w.manager.entities === registry, true)
  assert.equal(w.manager.groups === groups, true)
  assert.equal(w.manager.dynamicEntities === dynamic, true)
  assert.equal(w.notifications.length, 0)
  assert.deepEqual(
    [...groups].map(([id, group]: any) => [id, group.entities.map((entity: any) => entity.id)]),
    groupMembers,
  )
  assert.deepEqual(
    [...w.manager.dirtyEntities].map(([id, entity]: readonly [unknown, unknown], index: number) => [
      id,
      entity === dirty[index]?.[1],
    ]),
    dirty.map(([id]: readonly [unknown, unknown]) => [id, true]),
    'same dirty keys, membership and order',
  )
  assert.ok(Object.isFrozen(graph))
  assert.ok(Object.isFrozen(graph.objects))
  assert.ok(Object.isFrozen(graph.allocations))
  assert.ok(Object.isFrozen(graph.attachments))
  assert.throws(() => graph.assertLineage(), /lineage/)
  const candidate = new Map([...registry, ...graph.objects.map((entity: any) => [entity.id, entity])])
  graph.assertLineage(candidate)
  graph.discard()
  graph.discard()
  assert.deepEqual(w.used(), pools)
  assert.throws(() => graph.assertInitial(), /disposed/)
})

test('a staged NPC graph and Gold share one real Manager batch without ancestor-map replacement', async () => {
  const w = await world(),
    goldRaw = {
      Base: { type: 'Gold', prototype: 9076, location: [11, 17], offset: [0, 0], flags: ['Inventory', 'Dynamic'] },
      Item: { parent: null, invLocation: 0, flags: [] },
      Gold: { quantity: 25 },
    }
  w.documents.set('9076', goldRaw)
  await w.manager.loadPrototype('9076', '9076')
  const pools = w.used(),
    original = w.manager.entities,
    graph = w.stage(),
    gold = w.manager.stageEntity('authority:gold:owned:1', goldRaw)
  gold.entity.sourcePath = gold.entity.id
  gold.entity.map = w.map
  const batch = w.manager.prepareStagedEntities([...graph.allocations, gold])
  graph.assertInitial()
  graph.assertLineage(batch.entityRegistry)
  assert.equal(w.manager.entities === original, true)
  assert.equal(w.notifications.length, 0)
  batch.apply()
  graph.assertLineage()
  assert.equal(w.manager.entities === batch.entityRegistry, true)
  assert.equal(w.manager.entities.size, 17)
  assert.equal(w.map.getTile(11, 17).Npc[graph.npc.id], undefined, 'the common host owns spatial placement')
  assert.throws(() => graph.discard(), /roll back/)
  assert.equal(graph.npc.components.length > 0, true)
  batch.preflight()
  batch.rollback()
  graph.discard()
  gold.dispose()
  assert.equal(w.manager.entities === original, true)
  assert.deepEqual(w.used(), pools)
  assert.equal(w.notifications.length, 0)
  const again = w.stage(),
    nextGold = w.manager.stageEntity('authority:gold:owned:1', goldRaw)
  nextGold.entity.map = w.map
  nextGold.entity.sourcePath = nextGold.entity.id
  const committed = w.manager.prepareStagedEntities([...again.allocations, nextGold])
  w.manager.messenger.listenTo(api.Manager.ENTITY_CREATED, () => {
    assert.equal(w.manager.entities === committed.entityRegistry, true)
    assert.equal(w.manager.entities.size, 17)
    again.assertLineage()
  })
  committed.apply()
  committed.publish()
  assert.equal(w.notifications.length, 9)
  assert.throws(() => again.discard(), /roll back/)
})

test('stable staged lineage allows authoritative mutable state while initial checks remain exact', async () => {
  const w = await world(),
    graph = w.stage(),
    batch = w.manager.prepareStagedEntities(graph.allocations)
  batch.apply()
  graph.assertInitial()
  graph.assertSource()
  graph.npc.base.flags.add('Off')
  graph.npc.base.location.set([9, 13])
  graph.npc.scriptOff = true
  graph.npc.critter.inventory = graph.npc.critter.inventory.slice(1)
  graph.npc.critter.inventoryIndex = 6
  graph.children[0].item.parent = null
  graph.children[0].item.invLocation = 17
  graph.children[6].ammo.quantity = 3
  graph.assertLineage()
  graph.assertSource()
  assert.throws(() => graph.assertInitial(), /copy graph/)
  assert.equal(
    graph.npc.critter.arrowsId,
    w.input.children[6].sourceId,
    'lineage does not repair the original copied cache',
  )
  batch.rollback()
  graph.discard()
})

for (const [label, change] of [
  [
    'component identity',
    (graph: any) => {
      graph.children[2].item = Object.create(graph.children[2].item)
    },
  ],
  [
    'canonical source identity',
    (graph: any) => {
      graph.children[0].sourcePath = 'private-other-item'
    },
  ],
  [
    'prototype identity',
    (graph: any) => {
      graph.npc.base.prototype = 17140
    },
  ],
  [
    'runtime capability',
    (graph: any) => {
      graph.npc.npc.conversationSupported = true
    },
  ],
] as const)
  test(`staged lineage rejects a replaced ${label}`, async () => {
    const w = await world(),
      graph = w.stage(),
      candidate = new Map([...w.manager.entities, ...graph.objects.map((entity: any) => [entity.id, entity])])
    change(graph)
    assert.throws(() => graph.assertLineage(candidate), /lineage/)
    graph.discard()
    assert.equal(w.notifications.length, 0)
  })

test('staged lineage rejects omitted or substituted members before a common registry applies', async () => {
  const w = await world(),
    graph = w.stage(),
    candidate = new Map([...w.manager.entities, ...graph.objects.map((entity: any) => [entity.id, entity])])
  const child = graph.children[4]
  candidate.delete(child.id)
  assert.throws(() => graph.assertLineage(candidate), /lineage/)
  candidate.set(child.id, w.entities[5])
  assert.throws(() => graph.assertLineage(candidate), /lineage/)
  candidate.set(child.id, child)
  graph.assertLineage(candidate)
  graph.discard()
})

test('partially registered graph disposal rejects before releasing any remaining reserved child', async () => {
  const w = await world(),
    pools = w.used(),
    graph = w.stage(),
    batch = w.manager.prepareStagedEntities([graph.allocations[0]])
  batch.apply()
  const occupied = w.used()
  assert.throws(() => graph.discard(), /roll back/)
  assert.deepEqual(w.used(), occupied)
  assert.equal(
    graph.children.every((child: any) => child.components.length > 0),
    true,
  )
  batch.rollback()
  graph.discard()
  assert.deepEqual(w.used(), pools)
  assert.equal(w.notifications.length, 0)
})

test('late staged source validation faults and partial allocation collisions release every uncommitted object', async () => {
  const w = await world(),
    pools = w.used(),
    graph = w.stage()
  const parent = w.entities[3].item.parent
  w.entities[3].item.parent = 'wrong'
  assert.throws(() => graph.assertSource(), /source closure/)
  assert.throws(() => graph.assertInitial(), /source closure/)
  graph.discard()
  w.entities[3].item.parent = parent
  assert.deepEqual(w.used(), pools)
  const occupiedId = 'authority:generated:owned:1#child:3'
  w.manager.entities.set(occupiedId, w.entities[4])
  assert.throws(() => w.stage(), /already exists|duplicate|already reserved/i)
  w.manager.entities.delete(occupiedId)
  assert.deepEqual(w.used(), pools)
  assert.equal(w.notifications.length, 0)
})

async function aiWorld(w: Awaited<ReturnType<typeof world>>) {
  const raw = {
    Base: { type: 'Npc', prototype: 19000, location: [5, 5], offset: [0, 0], flags: [] },
    Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] },
    Npc: { flags: [], aiProfile: 'owned:patrol' },
  }
  w.documents.set('19000', raw)
  await w.manager.loadPrototype('19000', '19000')
  const actor = await w.manager.newEntity('owned-patrol', raw)
  actor.sourcePath = 'Owned/patrol'
  actor.map = w.map
  const tile = { type: 'floor', Npc: { [actor.id]: actor } }
  w.tiles.set('5,5', tile)
  w.sectors.get('0,0').entities.set(actor.id, actor)
  const ai = new api.Ai(w.map, {
    format: 'openarcanum-ai-profiles',
    version: 1,
    profiles: [
      {
        id: 'owned:patrol',
        objectId: actor.sourcePath,
        home: [5, 5],
        waypoints: [[5, 5]],
        stepGameMs: 80,
        waypointWaitGameMs: 80,
        thinkGameMs: 80,
        leash: 4,
        switchMargin: 0.1,
        minCommitGameMs: 80,
      },
    ],
  })
  const services = new Map([['Owned', ai]]),
    saved = api.Ai.snapshotWorld(services)
  w.notifications.length = 0 // The owned patrol is fixture setup, before birth observation.
  return { ai, services, saved, actor }
}
async function stageGold(w: Awaited<ReturnType<typeof world>>) {
  const raw = {
    Base: { type: 'Gold', prototype: 9076, location: [11, 17], offset: [0, 0], flags: ['Inventory', 'Dynamic'] },
    Item: { parent: null, invLocation: 0, flags: [] },
    Gold: { quantity: 25 },
  }
  w.documents.set('9076', raw)
  await w.manager.loadPrototype('9076', '9076')
  const gold = w.manager.stageEntity('authority:gold:owned:1', raw)
  gold.entity.sourcePath = gold.entity.id
  gold.entity.map = w.map
  return gold
}

test('AI reviewed combined-registry capability accepts a real staged NPC/Gold batch without inventing brains', async () => {
  const w = await world(),
    f = await aiWorld(w),
    graph = w.stage(),
    gold = await stageGold(w)
  const batch = w.manager.prepareStagedEntities([...graph.allocations, gold]),
    registry = batch.entityRegistry
  const capability = api.reviewGeneratedAiRegistry(registry, [graph]),
    plan = api.Ai.prepareWorldRestore(f.services, f.saved, 0, undefined, undefined, capability)
  assert.equal(capability.entityRegistry, registry)
  assert.ok(Object.isFrozen(capability))
  assert.equal(plan.byMap.get('Owned').positions.size, 1)
  batch.apply()
  plan.apply()
  assert.deepEqual(api.Ai.snapshotWorld(f.services), f.saved)
  assert.deepEqual(api.Ai.managedNpcPlacements(f.services), [])
  assert.equal(
    f.ai.snapshots().some((row: any) => row.id === graph.npc.id),
    false,
  )
  plan.rollback()
  batch.rollback()
  graph.discard()
  gold.dispose()
  assert.equal(w.notifications.length, 0)
})

test('AI retains strict legacy Gold-only registry checks without a generated capability', async () => {
  const w = await world(),
    f = await aiWorld(w),
    gold = await stageGold(w),
    graph = w.stage(),
    combined = w.manager.prepareStagedEntities(graph.allocations)
  assert.throws(
    () => api.Ai.prepareWorldRestore(f.services, f.saved, 0, undefined, combined.entityRegistry),
    /pending Gold registry/,
  )
  combined.rollback()
  graph.discard()
  const goldBatch = w.manager.prepareStagedEntities([gold]),
    plan = api.Ai.prepareWorldRestore(f.services, f.saved, 0, undefined, goldBatch.entityRegistry)
  goldBatch.apply()
  plan.apply()
  plan.rollback()
  goldBatch.rollback()
  gold.dispose()
  assert.equal(w.notifications.length, 0)
})

test('AI rejects forged or alternate-Map generated capabilities before changing service state', async () => {
  const w = await world(),
    f = await aiWorld(w),
    graph = w.stage(),
    batch = w.manager.prepareStagedEntities(graph.allocations),
    registry = batch.entityRegistry
  const capability = api.reviewGeneratedAiRegistry(registry, [graph]),
    before = api.Ai.snapshotWorld(f.services)
  assert.throws(
    () => api.Ai.prepareWorldRestore(f.services, f.saved, 0, undefined, undefined, { entityRegistry: registry }),
    /unreviewed/,
  )
  assert.throws(
    () => api.Ai.prepareWorldRestore(f.services, f.saved, 0, undefined, new Map(registry), capability),
    /mismatched/,
  )
  assert.deepEqual(api.Ai.snapshotWorld(f.services), before)
  graph.discard()
})
test('AI registry capability pins complete Map contents at capture before checkpoint preparation', async () => {
  const w = await world(),
    f = await aiWorld(w),
    graph = w.stage(),
    batch = w.manager.prepareStagedEntities(graph.allocations)
  const capability = api.reviewGeneratedAiRegistry(batch.entityRegistry, [graph]),
    gold = await stageGold(w)
  batch.entityRegistry.set(gold.entity.id, gold.entity)
  assert.throws(
    () => api.Ai.prepareWorldRestore(f.services, f.saved, 0, undefined, undefined, capability),
    /capability registry changed/,
  )
  batch.entityRegistry.delete(gold.entity.id)
  graph.discard()
  gold.dispose()
})

test('AI structural admission rejects duplicate/malformed graph members without invoking a callback', async () => {
  const w = await world(),
    f = await aiWorld(w),
    graph = w.stage(),
    registry = new Map([...w.manager.entities, ...graph.objects.map((entity: any) => [entity.id, entity])])
  let callbacks = 0
  const proof = {
    objects: graph.objects,
    assertLineage() {
      callbacks++
      graph.assertLineage(registry)
    },
  }
  assert.throws(() => api.reviewGeneratedAiRegistry(registry, [proof, proof]), /member identity/)
  assert.equal(callbacks, 0)
  const malformed = { objects: [...graph.objects], assertLineage: proof.assertLineage }
  ;[malformed.objects[1], malformed.objects[2]] = [malformed.objects[2], malformed.objects[1]]
  assert.throws(() => api.reviewGeneratedAiRegistry(registry, [malformed]), /member identity/)
  assert.equal(callbacks, 0)
  registry.set('unreviewed-item', {
    id: 'unreviewed-item',
    sourcePath: 'unreviewed-item',
    map: w.map,
    base: { type: 'Food', prototype: 10079 },
  })
  const capability = api.reviewGeneratedAiRegistry(registry, [proof])
  assert.throws(
    () => api.Ai.prepareWorldRestore(f.services, f.saved, 0, undefined, undefined, capability),
    /pending generated registry/,
  )
  assert.equal(callbacks, 0)
  registry.delete('unreviewed-item')
  graph.discard()
})

test('AI reviewed registry captures lineage callbacks and supports already retained mutable graphs', async () => {
  const w = await world(),
    f = await aiWorld(w),
    graph = w.stage(),
    batch = w.manager.prepareStagedEntities(graph.allocations)
  batch.apply()
  batch.publish()
  graph.npc.base.flags.add('Off')
  graph.npc.scriptOff = true
  graph.children[6].ammo.quantity = 3
  let checked = 0
  const proof = {
    objects: graph.objects,
    assertLineage(registry: any) {
      checked++
      graph.assertLineage(registry)
    },
  }
  const capability = api.reviewGeneratedAiRegistry(w.manager.entities, [proof])
  proof.assertLineage = () => {
    throw new Error('replaced callback ran')
  }
  const plan = api.Ai.prepareWorldRestore(f.services, f.saved, 0, undefined, undefined, capability)
  plan.apply()
  plan.rollback()
  assert.ok(checked >= 3)
  assert.deepEqual(api.Ai.snapshotWorld(f.services), f.saved)
})

test('AI generated lineage failure during apply leaves every preexisting brain untouched', async () => {
  const w = await world(),
    f = await aiWorld(w),
    graph = w.stage(),
    batch = w.manager.prepareStagedEntities(graph.allocations)
  let fail = false
  const capability = api.reviewGeneratedAiRegistry(batch.entityRegistry, [
    {
      objects: graph.objects,
      assertLineage(registry: any) {
        graph.assertLineage(registry)
        if (fail) throw new Error('late source lineage fault')
      },
    },
  ])
  const plan = api.Ai.prepareWorldRestore(f.services, f.saved, 0, undefined, undefined, capability),
    before = api.Ai.snapshotWorld(f.services)
  batch.apply()
  fail = true
  assert.throws(() => plan.apply(), /late source lineage/)
  assert.deepEqual(api.Ai.snapshotWorld(f.services), before)
  batch.rollback()
  graph.discard()
})

for (const mutation of ['detached-original', 'final-map', 'generated-component'] as const)
  test(`AI rollback rejects ${mutation} supersession before brain restoration`, async () => {
    const w = await world(),
      f = await aiWorld(w),
      oldRegistry = w.manager.entities,
      graph = w.stage(),
      batch = w.manager.prepareStagedEntities(graph.allocations)
    const capability = api.reviewGeneratedAiRegistry(batch.entityRegistry, [graph]),
      saved = structuredClone(f.saved)
    saved.maps[0].state.clockMs = 8
    const plan = api.Ai.prepareWorldRestore(f.services, saved, 8, undefined, undefined, capability)
    batch.apply()
    plan.apply()
    const after = api.Ai.snapshotWorld(f.services)
    if (mutation === 'detached-original') oldRegistry.set('newer', f.actor)
    if (mutation === 'final-map') batch.entityRegistry.set('newer', f.actor)
    if (mutation === 'generated-component') graph.children[0].item = Object.create(graph.children[0].item)
    assert.throws(() => plan.rollback(), /registry|lineage/)
    assert.deepEqual(api.Ai.snapshotWorld(f.services), after)
  })

test('actual copy source fences each projection provider before a later component can repair the held operand', async () => {
  const w = await world(),
    staged = w.stage(),
    first = w.entities[0].base,
    later = w.entities[1].base,
    target = w.entities[7].item,
    parent = target.parent,
    firstDescriptor = Object.getOwnPropertyDescriptor(first, 'toPlainObject'),
    laterDescriptor = Object.getOwnPropertyDescriptor(later, 'toPlainObject'),
    raw = api.createAuthorityRawPlanningData()
  let firstReads = 0,
    laterReads = 0,
    escaped: any
  api.readAuthorityRawPlanningField(raw, target, 'parent')
  const review = <T,>(body: () => T): T => {
    api.assertAuthorityRawPlanningData(raw)
    try {
      return body()
    } finally {
      api.assertAuthorityRawPlanningData(raw)
    }
  }
  try {
    Object.defineProperty(first, 'toPlainObject', {
      configurable: true,
      get() {
        firstReads++
        target.parent = 'owned transient source operand'
        return () => structuredClone(w.input.npc.raw.Base)
      },
    })
    Object.defineProperty(later, 'toPlainObject', {
      configurable: true,
      get() {
        laterReads++
        target.parent = parent
        return () => structuredClone(w.input.children[0].raw.Base)
      },
    })
    staged.assertSource()
    assert.ok(firstReads > 0 && laterReads > 0)
    assert.equal(
      target.parent,
      parent,
      'ordinary legacy whole-graph review permits the genuine mutate then later repair control',
    )
    firstReads = laterReads = 0
    assert.throws(
      () => staged.assertSource(review),
      (error: any) => error.code === 'UNSUPPORTED_RAW_PLANNING_DATA' && /changed/.test(error.message),
    )
    assert.equal(firstReads, 1)
    assert.equal(laterReads, 0, 'the later repair provider was never reached after the first independent Raw close')
    target.parent = parent
    firstReads = laterReads = 0
    assert.throws(
      () => staged.assertInitial(review),
      (error: any) => error.code === 'UNSUPPORTED_RAW_PLANNING_DATA' && /changed/.test(error.message),
    )
    assert.equal(firstReads, 1)
    assert.equal(laterReads, 0, 'assertInitial forwards the same fence into its actual Source closure')
  } finally {
    target.parent = parent
    for (const [value, descriptor] of [
      [first, firstDescriptor],
      [later, laterDescriptor],
    ] as const)
      if (descriptor) Object.defineProperty(value, 'toPlainObject', descriptor)
      else Reflect.deleteProperty(value, 'toPlainObject')
    api.disposeAuthorityRawPlanningData(raw)
  }
  staged.assertSource(<T,>(body: () => T): T => {
    escaped = body
    return body()
  })
  assert.throws(() => escaped(), /exactly once synchronously/)
  let calls = 0
  assert.throws(
    () =>
      staged.assertSource(() => {
        calls++
        return true
      }),
    /exactly once synchronously/,
  )
  assert.equal(calls, 1)
  let undefinedFault = false
  try {
    staged.assertSource(<T,>(_body: () => T): T => {
      throw undefined
    })
  } catch (error) {
    undefinedFault = true
    assert.equal(error, undefined)
  }
  assert.equal(undefinedFault, true)
  staged.assertSource(<T,>(body: () => T): T => body())
  staged.assertInitial()
  staged.discard()
  assert.equal(w.manager.entities.size, 8)
})

test('actual copy forwards its fresh source review through the defining source matcher before a later component can repair', async () => {
  const w = await world(),
    entity = w.entities[0],
    target = w.entities[7].item,
    parent = target.parent,
    first = entity.base,
    later = entity.critter,
    firstDescriptor = Object.getOwnPropertyDescriptor(first, 'toPlainObject'),
    laterDescriptor = Object.getOwnPropertyDescriptor(later, 'toPlainObject'),
    raw = api.createAuthorityRawPlanningData()
  api.readAuthorityRawPlanningField(raw, target, 'parent')
  const review = <T,>(body: () => T): T => {
    api.assertAuthorityRawPlanningData(raw)
    try {
      return body()
    } finally {
      api.assertAuthorityRawPlanningData(raw)
    }
  }
  let armed = false,
    firstReads = 0,
    laterReads = 0,
    forwarded = 0,
    ordinary = 0
  const staged = w.stage({
    reviewSource: (fresh?: <T>(supplier: () => T) => T): boolean => {
      if (!armed) return true
      if (fresh) forwarded++
      else ordinary++
      Object.defineProperty(first, 'toPlainObject', {
        configurable: true,
        get() {
          firstReads++
          target.parent = 'owned transient callback source operand'
          return () => structuredClone(w.input.npc.raw.Base)
        },
      })
      Object.defineProperty(later, 'toPlainObject', {
        configurable: true,
        get() {
          laterReads++
          target.parent = parent
          return () => structuredClone(w.input.npc.raw.Critter)
        },
      })
      try {
        return api.matchesOriginalSourceEntity(entity, w.input.npc.raw, fresh)
      } finally {
        target.parent = parent
        for (const [value, descriptor] of [
          [first, firstDescriptor],
          [later, laterDescriptor],
        ] as const)
          if (descriptor) Object.defineProperty(value, 'toPlainObject', descriptor)
          else Reflect.deleteProperty(value, 'toPlainObject')
      }
    },
  })
  try {
    armed = true
    staged.assertSource()
    assert.equal(ordinary, 1)
    assert.ok(firstReads > 0 && laterReads > 0)
    assert.equal(target.parent, parent)
    firstReads = laterReads = 0
    assert.throws(
      () => staged.assertSource(review),
      (error: any) => error.code === 'UNSUPPORTED_RAW_PLANNING_DATA' && /changed/.test(error.message),
    )
    assert.equal(forwarded, 1)
    assert.equal(firstReads, 1)
    assert.equal(laterReads, 0, 'the matcher received the actual invocation fence before the repair provider')
    assert.equal(target.parent, parent)
    armed = false
    staged.assertSource(review)
    const flags = entity.base.flags,
      point = entity.base.location,
      flagsDescriptor = Object.getOwnPropertyDescriptor(flags, 'toPlainObject'),
      pointDescriptor = Object.getOwnPropertyDescriptor(point, 'toPlainObject')
    try {
      Object.defineProperty(flags, 'toPlainObject', { configurable: true, value: null })
      Object.defineProperty(point, 'toPlainObject', { configurable: true, value: null })
      assert.equal(Reflect.get(flags, 'toPlainObject'), null)
      assert.equal(
        Reflect.get(point, 'toPlainObject'),
        null,
        'the genuine proxy exposes no callable serializer during this fallback witness',
      )
      assert.equal(api.matchesOriginalSourceEntity(entity, w.input.npc.raw), true)
      assert.equal(
        api.matchesOriginalSourceEntity(entity, w.input.npc.raw, review),
        true,
        'the optional matcher preserves real native Set and numeric point alias fallbacks',
      )
    } finally {
      for (const [value, descriptor] of [
        [flags, flagsDescriptor],
        [point, pointDescriptor],
      ] as const)
        if (descriptor) Object.defineProperty(value, 'toPlainObject', descriptor)
        else Reflect.deleteProperty(value, 'toPlainObject')
    }
    staged.assertSource(review)
    assert.equal(w.manager.entities.size, 8)
  } finally {
    armed = false
    target.parent = parent
    api.disposeAuthorityRawPlanningData(raw)
    staged.discard()
  }
})

function propertyCorridorRawFault(error: unknown): boolean {
  const pending: unknown[] = [error],
    seen = new Set<unknown>()
  while (pending.length && seen.size < 128) {
    const row = pending.pop()
    if (!row || (typeof row !== 'object' && typeof row !== 'function') || seen.has(row)) continue
    seen.add(row)
    const code = Object.getOwnPropertyDescriptor(row, 'code'),
      message = Object.getOwnPropertyDescriptor(row, 'message')
    if (
      code &&
      'value' in code &&
      code.value === 'UNSUPPORTED_RAW_PLANNING_DATA' &&
      message &&
      'value' in message &&
      typeof message.value === 'string' &&
      /changed/.test(message.value)
    )
      return true
    const cause = Object.getOwnPropertyDescriptor(row, 'cause'),
      errors = Object.getOwnPropertyDescriptor(row, 'errors')
    if (cause && 'value' in cause) pending.push(cause.value)
    if (errors && 'value' in errors && Array.isArray(errors.value))
      for (let i = 0; i < Math.min(errors.value.length, 16); i++) {
        const field = Object.getOwnPropertyDescriptor(errors.value, i)
        if (field && 'value' in field) pending.push(field.value)
      }
  }
  return false
}
function propertyCorridorReview(raw: any) {
  return <T,>(body: () => T): T => {
    api.assertAuthorityRawPlanningData(raw)
    let failed = false,
      fault: unknown,
      result: T | undefined
    try {
      result = body()
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      api.assertAuthorityRawPlanningData(raw)
    } catch (close) {
      if (failed) throw new AggregateError([fault, close], 'copy test supplier and Raw close failed')
      throw close
    }
    if (failed) throw fault
    return result as T
  }
}
function restorePropertyCorridorField(value: object, key: PropertyKey, descriptor: PropertyDescriptor | undefined) {
  if (descriptor) Object.defineProperty(value, key, descriptor)
  else Reflect.deleteProperty(value, key)
}

test('genuine graph and nested document reviews never borrow DATA across the same reviewer callback', async () => {
  const w = await world(),
    pools = w.used(),
    registry = w.manager.entities,
    base = w.entities[0].base,
    descriptor = Object.getOwnPropertyDescriptor(base, 'toPlainObject'),
    probeObject = { value: 7 }
  let active = false,
    probing = false,
    probeCalls = 0,
    probes = 0,
    sourceCalls = 0,
    serializers = 0,
    nested = 0,
    depth = 0
  const probe = () => {
    probeCalls = 0
    probing = true
    try {
      assert.equal(api.readOriginalNpcCopyProperty(review, probeObject, 'value'), 7)
      assert.equal(probeCalls, 1, 'an external callback must receive its own full review even with the same reviewer')
      probes++
    } finally {
      probing = false
    }
  }
  const review = <T,>(body: () => T): T => {
    if (probing) {
      probeCalls++
      return body()
    }
    depth++
    probe()
    try {
      return body()
    } finally {
      probe()
      depth--
    }
  }
  const graph = w.stage({
    reviewSource: (fresh?: <T>(body: () => T) => T): boolean => {
      if (!active || !fresh) return true
      sourceCalls++
      assert.equal(fresh === review, true, 'same supplied reviewer')
      probe()
      const result = api.matchesOriginalSourceEntity(w.entities[0], w.captured.npc.raw, fresh)
      probe()
      return result
    },
  })
  try {
    Object.defineProperty(base, 'toPlainObject', {
      configurable: true,
      value() {
        serializers++
        probe()
        if (active && nested === 0) {
          nested++
          assert.equal(api.matchesOriginalSourceEntity(w.entities[1], w.captured.children[0].raw, review), true)
          probe()
        }
        return structuredClone(w.captured.npc.raw.Base)
      },
    })
    active = true
    graph.assertSource(review)
    assert.ok(sourceCalls > 0 && serializers > 0 && nested === 1 && probes > 10)
    assert.equal(depth, 0)
    probe()
    graph.assertSource(review)
    assert.equal(depth, 0)
  } finally {
    active = false
    restorePropertyCorridorField(base, 'toPlainObject', descriptor)
    graph.discard()
  }
  assert.equal(w.manager.entities === registry, true, 'same owned registry')
  assert.deepEqual(w.used(), pools)
  assert.equal(w.notifications.length, 0)
  const retry = w.prepare()
  retry.apply()
  retry.rollback()
  retry.discard()
  assert.equal(w.manager.entities === registry, true, 'same owned registry')
  assert.deepEqual(w.used(), pools)
})

test('parent graph capability lookups fence an inherited getter installed by an earlier projection before its later repair', async () => {
  const w = await world(),
    pools = w.used(),
    registry = w.manager.entities,
    graph = w.stage(),
    base = w.entities[0].base,
    serializer = Object.getOwnPropertyDescriptor(base, 'toPlainObject'),
    target = w.entities[7].item,
    parent = target.parent,
    critter = Object.getOwnPropertyDescriptor(Object.prototype, 'Critter'),
    npc = Object.getOwnPropertyDescriptor(Object.prototype, 'Npc'),
    raw = api.createAuthorityRawPlanningData(),
    review = propertyCorridorReview(raw)
  api.readAuthorityRawPlanningField(raw, target, 'parent')
  let armed = true,
    installed = false,
    mutations = 0,
    repairs = 0
  const remove = () => {
    restorePropertyCorridorField(Object.prototype, 'Critter', critter)
    restorePropertyCorridorField(Object.prototype, 'Npc', npc)
    installed = false
  }
  try {
    Object.defineProperty(base, 'toPlainObject', {
      configurable: true,
      value() {
        if (armed && !installed) {
          installed = true
          Object.defineProperty(Object.prototype, 'Critter', {
            configurable: true,
            get() {
              mutations++
              target.parent = 'owned inherited capability mutation'
              return undefined
            },
          })
          Object.defineProperty(Object.prototype, 'Npc', {
            configurable: true,
            get() {
              repairs++
              target.parent = parent
              return undefined
            },
          })
        }
        return structuredClone(w.captured.npc.raw.Base)
      },
    })
    graph.assertSource()
    assert.ok(
      mutations > 0 && repairs > 0,
      'the ordinary graph control reaches both actual inherited capability providers',
    )
    assert.equal(target.parent, parent)
    remove()
    mutations = repairs = 0
    assert.throws(() => graph.assertSource(review), propertyCorridorRawFault)
    assert.equal(mutations, 1)
    assert.equal(repairs, 0, 'the graph DATA arm must close after the first unknown expected getter')
  } finally {
    armed = false
    remove()
    target.parent = parent
    restorePropertyCorridorField(base, 'toPlainObject', serializer)
    api.disposeAuthorityRawPlanningData(raw)
  }
  graph.assertSource(<T,>(body: () => T): T => body())
  graph.discard()
  assert.equal(w.manager.entities === registry, true, 'same owned registry')
  assert.deepEqual(w.used(), pools)
  const retry = w.prepare()
  retry.discard()
  assert.deepEqual(w.used(), pools)
  assert.equal(w.notifications.length, 0)
})

test('owned outer projections retain full review for unknown inner and inherited proxies while preserving undefined fallback', async () => {
  const w = await world(),
    pools = w.used(),
    graph = w.stage(),
    base = w.entities[0].base,
    serializer = Object.getOwnPropertyDescriptor(base, 'toPlainObject'),
    expected = w.captured.npc.raw.Base
  let depth = 0,
    serializerDepth = 0,
    armed = false,
    unknownCalls = 0,
    projection: any,
    ignoredFunctionReads = 0
  const review = <T,>(body: () => T): T => {
    depth++
    try {
      return body()
    } finally {
      depth--
    }
  }
  const inspect = () => {
    if (armed) {
      unknownCalls++
      assert.ok(
        depth >= serializerDepth,
        'metadata admission must not dispatch an unknown proxy before the extra full supplier boundary',
      )
    }
  }
  const NativeProxy = Proxy,
    get = Reflect.get,
    prototype = Object.getPrototypeOf
  try {
    Object.defineProperty(base, 'toPlainObject', {
      configurable: true,
      value() {
        serializerDepth = depth
        return projection
      },
    })
    const inherited = api.Prototype.wrapComponentToProxy('projection', {}, structuredClone(expected), {}),
      undefinedTarget = { ...structuredClone(expected), type: undefined }
    projection = api.Prototype.wrapComponentToProxy('projection', {}, undefinedTarget, inherited)
    assert.equal(get(projection, 'type'), expected.type)
    assert.equal(api.matchesOriginalSourceEntity(w.entities[0], w.captured.npc.raw, review), true)
    const ignored = function () {}
    Object.defineProperty(ignored, 'toPlainObject', {
      get() {
        ignoredFunctionReads++
        return () => ({})
      },
    })
    projection = api.Prototype.wrapComponentToProxy('projection', {}, structuredClone(expected), ignored)
    assert.equal(api.matchesOriginalSourceEntity(w.entities[0], w.captured.npc.raw, review), true)
    assert.equal(ignoredFunctionReads, 0, 'the real handler ignores function-valued fallback prototypes')
    for (const kind of ['inner', 'inherited']) {
      const unknown = new NativeProxy(kind === 'inner' ? structuredClone(expected) : { type: expected.type }, {
        get(t, k, r) {
          inspect()
          return get(t, k, r)
        },
        getOwnPropertyDescriptor(t, k) {
          inspect()
          return Object.getOwnPropertyDescriptor(t, k)
        },
        getPrototypeOf(t) {
          inspect()
          return prototype(t)
        },
      })
      const target: any = kind === 'inner' ? unknown : structuredClone(expected)
      if (kind === 'inherited') {
        delete target.type
        Object.setPrototypeOf(target, unknown)
      }
      projection = api.Prototype.wrapComponentToProxy('projection', {}, target, {})
      unknownCalls = 0
      armed = true
      assert.equal(api.matchesOriginalSourceEntity(w.entities[0], w.captured.npc.raw, review), true)
      assert.ok(unknownCalls > 0)
      assert.equal(depth, 0)
      armed = false
    }
  } finally {
    armed = false
    restorePropertyCorridorField(base, 'toPlainObject', serializer)
    graph.discard()
  }
  assert.deepEqual(w.used(), pools)
  assert.equal(w.manager.entities.size, 8)
  const retry = w.prepare()
  retry.discard()
  assert.deepEqual(w.used(), pools)
})

test('document projection faults during the real eight-object copy preparation release allocations before an honest retry', async () => {
  const w = await world(),
    pools = w.used(),
    registry = w.manager.entities,
    first = w.entities[0].base,
    later = w.entities[0].critter,
    target = w.entities[7].item,
    parent = target.parent,
    firstDescriptor = Object.getOwnPropertyDescriptor(first, 'toPlainObject'),
    laterDescriptor = Object.getOwnPropertyDescriptor(later, 'toPlainObject'),
    raw = api.createAuthorityRawPlanningData(),
    review = propertyCorridorReview(raw)
  api.readAuthorityRawPlanningField(raw, target, 'parent')
  let sourceCalls = 0,
    active = false,
    mutations = 0,
    repairs = 0,
    staged = false
  try {
    Object.defineProperty(first, 'toPlainObject', {
      configurable: true,
      get() {
        if (active) {
          mutations++
          target.parent = 'owned document projection mutation'
        }
        return () => structuredClone(w.captured.npc.raw.Base)
      },
    })
    Object.defineProperty(later, 'toPlainObject', {
      configurable: true,
      get() {
        if (active) {
          repairs++
          target.parent = parent
        }
        return () => structuredClone(w.captured.npc.raw.Critter)
      },
    })
    assert.throws(
      () =>
        w.prepare({
          reviewSource: () => {
            sourceCalls++
            if (sourceCalls === 2) {
              staged = true
              assert.equal(w.used().entity, pools.entity + 8)
              active = true
            }
            try {
              return api.matchesOriginalSourceEntity(w.entities[0], w.captured.npc.raw, review)
            } finally {
              active = false
            }
          },
        }),
      propertyCorridorRawFault,
    )
    assert.equal(sourceCalls, 2)
    assert.equal(staged, true)
    assert.equal(mutations, 1)
    assert.equal(repairs, 0)
    assert.equal(w.manager.entities === registry, true, 'same owned registry')
    assert.deepEqual(w.used(), pools, 'natural stage failure disposed all eight actual allocations before this oracle')
    assert.equal(w.notifications.length, 0)
  } finally {
    active = false
    target.parent = parent
    restorePropertyCorridorField(first, 'toPlainObject', firstDescriptor)
    restorePropertyCorridorField(later, 'toPlainObject', laterDescriptor)
    api.disposeAuthorityRawPlanningData(raw)
  }
  const retry = w.prepare()
  retry.apply()
  retry.rollback()
  retry.discard()
  assert.equal(w.manager.entities === registry, true, 'same owned registry')
  assert.deepEqual(w.used(), pools)
  assert.equal(w.notifications.length, 0)
})

// Construction DTOs below are independently authored codec inputs, not Ammo
// owner proofs and not permission to register a Source birth.
function constructionFixture() {
  const input = source()
  ;(input.children[6]!.raw as any).Ammo.type = 0
  const basis = api.captureOriginalNpcCopySource(input),
    initial = api.originalNpcCopyBaselineConstruction(basis)
  const current = (quantity: number, remaining = true) => ({
    inventoryIndex: remaining ? 7 : 6,
    inventory: basis.children
      .slice(0, remaining ? 7 : 6)
      .map((member: any, slot: number) => ({ id: member.sourceId, slot })),
    ammo: remaining
      ? [{ id: basis.children[6].sourceId, sourceId: basis.children[6].sourceId, type: 0, quantity }]
      : [],
    caches: initial.caches.map((row: any) => ({
      ...row,
      ...(!remaining && row.slot === 'arrowsId' ? { value: null } : {}),
    })),
  })
  return { basis, initial, current }
}

test('copy construction history conserves its own quantity while a later current recipe changes', () => {
  const f = constructionFixture(),
    first = api.originalNpcCopyConstructionFromAmmo(f.current(9), f.basis),
    saved = JSON.parse(JSON.stringify(first)),
    next = api.originalNpcCopyConstructionFromAmmo(f.current(4), f.basis),
    historical = api.projectOriginalNpcCopyConstruction(
      f.basis,
      api.validateOriginalNpcCopyConstruction(saved, f.basis),
    )
  assert.equal(historical.children[6].raw.Ammo.quantity, 9)
  assert.equal(api.projectOriginalNpcCopyConstruction(f.basis, next).children[6].raw.Ammo.quantity, 4)
  assert.equal(f.basis.children[6].raw.Ammo.quantity, 12, 'immutable seven-member admission is never rewritten')
  assert.deepEqual(first, saved)
  assert.equal(Object.isFrozen(first.ammo[0]), true)
})

test('a depleted current recipe has six real source members without resurrecting historical Ammo', () => {
  const f = constructionFixture(),
    old = api.originalNpcCopyConstructionFromAmmo(f.current(7), f.basis),
    next = api.originalNpcCopyConstructionFromAmmo(f.current(0, false), f.basis),
    projected = api.projectOriginalNpcCopyConstruction(f.basis, next)
  assert.equal(projected.children.length, 6)
  assert.equal(
    projected.children.some((row: any) => row.raw.Ammo !== undefined),
    false,
  )
  assert.deepEqual(
    projected.npc.raw.Critter.inventory,
    projected.children.map((row: any, slot: number) => ({ id: row.sourceId, slot })),
  )
  assert.equal(projected.npc.raw.Critter.inventoryIndex, 6)
  assert.equal(projected.npc.raw.Critter.arrowsId, null)
  assert.equal(api.projectOriginalNpcCopyConstruction(f.basis, old).children[6].raw.Ammo.quantity, 7)
  assert.equal(f.basis.npc.raw.Critter.arrowsId, f.basis.children[6].sourceId)
  const naked = structuredClone(next)
  naked.children.shift()
  naked.inventoryIndex--
  assert.throws(() => api.validateOriginalNpcCopyConstruction(naked, f.basis), /non-Ammo/)
  const expanded = structuredClone(next)
  expanded.children.push('unreviewed/new-ammo')
  expanded.inventoryIndex++
  assert.throws(() => api.validateOriginalNpcCopyConstruction(expanded, f.basis), /expands membership/)
})

test('historical recipe codecs refuse callback fields and preserve ownness independently of available values', () => {
  const f = constructionFixture(),
    raw = structuredClone(f.initial)
  let calls = 0
  raw.caches[0].present = false
  raw.caches[0].available = true
  const inherited = api.validateOriginalNpcCopyConstruction(raw, f.basis)
  assert.equal(inherited.caches[0].present, false)
  assert.equal(inherited.caches[0].available, true)
  assert.equal(inherited.caches[0].value, f.basis.children[6].sourceId)
  Object.defineProperty(raw.caches[0], 'value', {
    configurable: true,
    get() {
      calls++
      return null
    },
  })
  assert.throws(() => api.validateOriginalNpcCopyConstruction(raw, f.basis), /DATA/)
  assert.equal(calls, 0)
  const proxy = new Proxy(f.initial, {
    get() {
      calls++
      throw Error('unexpected proxy get')
    },
    ownKeys() {
      calls++
      throw Error('unexpected proxy keys')
    },
  })
  assert.throws(() => api.validateOriginalNpcCopyConstruction(proxy, f.basis), /DATA/)
  assert.equal(calls, 0)
  const wrong = structuredClone(f.initial)
  wrong.sourceIdentity = 'b'.repeat(64)
  assert.throws(() => api.validateOriginalNpcCopyConstruction(wrong, f.basis), /identity/)
})

test('historical construction readers require the actual live staged graph and expire on disposal', async () => {
  const w = await world(),
    graph = w.stage(),
    construction = api.readOriginalNpcCopyGraphConstruction(graph)
  assert.equal(construction.children.length, 7)
  assert.equal(construction.ammo[0].quantity, 12)
  assert.equal(api.readOriginalNpcCopyGraphConstructionSource(graph).npc.sourceId, w.captured.npc.sourceId)
  assert.throws(() => api.readOriginalNpcCopyGraphConstruction({ ...graph }), /unreviewed/)
  let calls = 0
  const proxy = new Proxy(graph, {
    get() {
      calls++
      throw Error('unexpected graph proxy read')
    },
  })
  assert.throws(() => api.readOriginalNpcCopyGraphConstruction(proxy), /unreviewed/)
  assert.equal(calls, 0)
  graph.discard()
  assert.throws(() => api.readOriginalNpcCopyGraphConstruction(graph), /disposed/)
})
