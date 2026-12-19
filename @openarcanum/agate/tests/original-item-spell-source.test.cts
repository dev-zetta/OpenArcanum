// SPDX-License-Identifier: GPL-3.0-or-later
// Loader-branded authored native bytes, real ECS allocations, and the actual
// retained birth/currency coordinators. No mocked lineage or source permission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { originalItemSpellWorld } =
  require('./fixtures/original-item-spell-world.cts') as import('./fixtures/original-item-spell-world.cts').OriginalItemSpellWorldFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as OriginalMerchantInventoryHost,readOriginalItemSpellSource,readOriginalOrdinaryInventorySourceFacts,readOriginalOrdinaryInventoryFootprint} from './@openarcanum/agate/src/server/authority/OriginalMerchantInventoryHost';
    export * from './@openarcanum/agate/src/server/authority/OriginalMerchantInventoryContent';
    export * from './@openarcanum/agate/src/server/authority/OriginalItemSpellFields';
    export * from './@openarcanum/agate/src/server/authority/OriginalGenerators';
    export * from './@openarcanum/agate/src/server/authority/OriginalInventorySources';
    export * from './@openarcanum/agate/src/server/authority/OriginalStartup';
    export {originalStartingInventoryEcsItemMatches} from './@openarcanum/agate/src/server/authority/OriginalStartingInventoryEcs';
    export * from './@openarcanum/agate/src/server/authority/OriginalInventoryRecipeContent';
    export * from './@openarcanum/agate/src/server/authority/OriginalItemBirthTerrain';
    export * from './@openarcanum/agate/src/server/trade/OriginalInventoryGrid';
    export {default as Manager} from './@openarcanum/agate/src/shared/entity/Manager';
    export {default as InventoryOwnership} from './@openarcanum/agate/src/server/authority/InventoryOwnership';
    export {default as AuthorityItemTransactions} from './@openarcanum/agate/src/server/authority/AuthorityItemTransactions';
    export {default as AuthorityGold} from './@openarcanum/agate/src/server/authority/AuthorityGold';
    export {default as AuthorityItemLifecycle} from './@openarcanum/agate/src/server/authority/AuthorityItemLifecycle';
    export {default as AuthorityNpcBirths} from './@openarcanum/agate/src/server/authority/AuthorityNpcBirths';
    export {default as AuthorityItemBirths} from './@openarcanum/agate/src/server/authority/AuthorityItemBirths';
    export {default as AuthorityWholeItemTransfer} from './@openarcanum/agate/src/server/authority/AuthorityWholeItemTransfer';
    export {initializeOriginalBirthPrototypes} from './@openarcanum/agate/src/server/authority/OriginalInventoryRecipePrototypes';
    export {default as AuthoritySectorPlacement} from './@openarcanum/agate/src/server/authority/AuthoritySectorPlacement';
    export {default as AuthorityScripts} from './@openarcanum/agate/src/server/authority/AuthorityScripts';
    export * as objects from './@openarcanum/asset-converter/lib/src/maps/OriginalObject.cts';
    export * as social from './@openarcanum/asset-converter/lib/src/maps/OriginalSocialCatalog.cts';`,
      resolveDir: root,
      sourcefile: 'owned-merchant-inventory-host.ts',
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
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})

const salve = {
  ITEM_SPELL_1: 150,
  ITEM_SPELL_2: 10000,
  ITEM_SPELL_3: 10000,
  ITEM_SPELL_4: 10000,
  ITEM_SPELL_5: 10000,
  ITEM_SPELL_MANA_STORE: 1,
  ITEM_FLAGS: 384,
  ITEM_MAGIC_TECH_COMPLEXITY: -65,
}
async function world(t: import('node:test').TestContext, options: Parameters<typeof originalItemSpellWorld>[1] = {}) {
  const f = await originalItemSpellWorld(api, options)
  t.after(() => f.close?.())
  return f
}
function create(f: any, basic = 10059) {
  let id = ''
  const tx = f.prepare((draft: any) => {
    id = f.itemBirths.create(basic, 'Owned', [20, 22], draft)
  })
  tx.commit()
  tx.flushEffects()
  return { id, entity: f.manager.entities.get(id) }
}
function restore(f: any, saved: any) {
  const resources = f.itemBirths.stageRestore(saved.itemBirths, saved.ownership),
    goldResources = f.gold.stageRestore(saved.currency, saved.ownership),
    sectors = new api.AuthoritySectorPlacement()
  const registration = f.manager.prepareStagedEntities([...resources.allocations, ...goldResources.allocations]),
    item = resources.prepare(registration, sectors),
    gold = goldResources.prepare(sectors, item.universe, registration),
    sector = sectors.prepare()
  const script = f.scripts.engine.prepareRestore(saved.scripts, (id: string) => {
    const born = item.getObject(id)
    if (born !== undefined) return born
    const pile = gold.getObject(id)
    return pile === undefined ? f.scripts.engine.host.getObject(id) : pile
  })
  const parts = [
    registration,
    gold.ownership,
    sector,
    item.metadata,
    gold.currency,
    { apply: () => script.commit(), rollback: () => script.rollback() },
  ]
  let applied = 0
  return {
    item,
    gold,
    registration,
    resources,
    goldResources,
    apply() {
      for (const part of parts) {
        part.apply()
        applied++
      }
    },
    rollback() {
      while (applied) {
        parts[applied - 1]!.rollback()
        applied--
      }
      resources.discard()
      goldResources.discard()
    },
    publish() {
      registration.publish()
      script.flushEffects()
    },
    discard() {
      script.rollback()
      resources.discard()
      goldResources.discard()
    },
  }
}

test('raw salve fields and all five signed slots decode without inferring missing overrides or execution', () => {
  assert.deepEqual(api.readOriginalItemSpellFields(salve), {
    slots: [150, 10000, 10000, 10000, 10000],
    spellManaStore: 1,
    itemFlags: 384,
    complexity: -65,
  })
  const raw = {
    ...salve,
    ITEM_SPELL_1: -0x80000000,
    ITEM_SPELL_2: 17,
    ITEM_SPELL_3: 10000,
    ITEM_SPELL_4: 17,
    ITEM_SPELL_5: 0x7fffffff,
    ITEM_FLAGS: -1,
  }
  const decoded = api.readOriginalItemSpellFields(raw)
  assert.deepEqual(decoded.slots, [-0x80000000, 17, 10000, 17, 0x7fffffff])
  assert.equal(decoded.itemFlags, 0xffffffff)
  assert.equal(Object.isFrozen(decoded), true)
  assert.equal(Object.isFrozen(decoded.slots), true)
  for (const value of [undefined, 0x80000000, NaN])
    assert.throws(() => api.readOriginalItemSpellFields({ ...salve, ITEM_SPELL_2: value }), /ITEM_SPELL_2/)
  const inherited = Object.create(salve)
  assert.throws(() => api.readOriginalItemSpellFields(inherited), /ITEM_SPELL_1/)
  let reads = 0
  const accessor = { ...salve }
  Object.defineProperty(accessor, 'ITEM_SPELL_1', {
    get() {
      reads++
      return 150
    },
  })
  assert.throws(() => api.readOriginalItemSpellFields(accessor), /ITEM_SPELL_1/)
  assert.equal(reads, 0)
})

test('fixed native source mints an immutable allocation-bound proof and rejects copied facades or lookalikes', async t => {
  const f = await world(t, { nativeItems: false }),
    entity = f.item(1),
    source = f.content.fixedItems[1],
    token = f.host.itemSpellSource(entity)
  const prototype = f.manager.prototypes.get(String(entity.base.prototype))
  assert.equal(Object.hasOwn(prototype.base._originalData, 'location'), false)
  assert.deepEqual(
    [prototype.base.location.x, prototype.base.location.y],
    [0, 0],
    'native-null PRO location retains the typed constructor default',
  )
  assert.ok(token)
  token.validate()
  assert.deepEqual(api.readOriginalItemSpellSource(token, entity), api.readOriginalItemSpellFields(source.fields))
  assert.equal(Object.isFrozen(token), true)
  assert.equal(Object.isFrozen(token.slots), true)
  assert.throws(() => api.readOriginalItemSpellSource({ ...token, slots: [150, 150, 150, 150, 150] }), /genuine/)
  let reads = 0
  assert.throws(
    () =>
      api.readOriginalItemSpellSource({
        get validate() {
          reads++
          throw Error('untrusted')
        },
      }),
    /genuine/,
  )
  assert.equal(reads, 0)
  const fake = f.manager.stageEntity('lookalike', structuredClone(source.raw))
  fake.entity.sourcePath = 'lookalike'
  fake.entity.map = f.map
  try {
    assert.equal(f.host.itemSpellSource(fake.entity), null)
    assert.throws(() => api.readOriginalItemSpellSource(token, fake.entity), /another allocation/)
  } finally {
    fake.dispose()
  }
  assert.throws(
    () =>
      Reflect.apply(
        api.OriginalMerchantInventoryHost.prototype.itemSpellSource,
        Object.create(api.OriginalMerchantInventoryHost.prototype),
        [entity],
      ),
    /host expired/,
  )
})

test('genuine born Food10079 exposes source slot150 rather than relying on unprojected ECS spell fields', async t => {
  const f = await world(t),
    born = create(f),
    token = f.host.itemSpellSource(born.entity)
  assert.equal(born.entity.base.prototype, 10079)
  assert.equal(born.entity.item.spellManaStore, 1)
  assert.equal(Object.hasOwn(born.entity.item, 'spell1'), false)
  assert.deepEqual(api.readOriginalItemSpellSource(token, born.entity), {
    slots: [150, 10000, 10000, 10000, 10000],
    spellManaStore: 1,
    itemFlags: 384,
    complexity: -65,
  })
  assert.equal(f.itemBirths.sourceMember(born.entity).active, true)
  assert.throws(() => api.readOriginalItemSpellSource(structuredClone({ ...token, validate: undefined })), /genuine/)
})

test('ordered duplicate, negative and sentinel slots survive genuine born metadata unchanged', async t => {
  const slots = [172, -1, 172, 10000, -0x80000000] as const,
    f = await world(t, { spellSlots: slots }),
    born = create(f)
  assert.deepEqual(api.readOriginalItemSpellSource(f.host.itemSpellSource(born.entity), born.entity).slots, slots)
})

test('fixed source lease and canonical prototype drift revoke proofs even when source values are later restored', async t => {
  const f = await world(t, { nativeItems: false }),
    entity = f.item(1),
    token = f.host.itemSpellSource(entity),
    prototype = f.manager.prototypes.get(String(entity.base.prototype)),
    initial = prototype.item.weight
  prototype.item.weight++
  assert.throws(() => token.validate(), /prototype|component fields|reviewed source/)
  prototype.item.weight = initial
  assert.throws(() => token.validate(), /genuine/, 'a failed proof does not revive')
  const defaultToken = f.host.itemSpellSource(entity)
  prototype.base.location.x++
  assert.throws(
    () => defaultToken.validate(),
    /prototype/,
    'omitted source fields still pin their actual constructor defaults',
  )
  prototype.base.location.x--
  const serializedToken = f.host.itemSpellSource(entity)
  prototype.item._originalData.weight++
  assert.throws(() => serializedToken.validate(), /prototype/, 'serialized source drift is independently rejected')
  prototype.item._originalData.weight--
  const boundedToken = f.host.itemSpellSource(entity),
    oversized: unknown[] = []
  oversized.length = 0x10000000
  prototype.base.location.observers = oversized
  assert.throws(() => boundedToken.validate(), /array exceeds bounds/)
  delete prototype.base.location.observers
  const accessorToken = f.host.itemSpellSource(entity),
    accessor: unknown[] = []
  let reads = 0
  Object.defineProperty(accessor, '0', {
    get() {
      reads++
      throw Error('untrusted array getter')
    },
    enumerable: true,
  })
  prototype.base.location.observers = accessor
  assert.throws(() => accessorToken.validate(), /semantic accessor/)
  assert.equal(reads, 0)
  delete prototype.base.location.observers
  const current = f.host.itemSpellSource(entity)
  f.manager.removeEntity(entity)
  assert.throws(() => current.validate(), /allocation|scope|registration/)
})

test('rewinding and reactivating a retained born allocation cannot revive an old activation proof', async t => {
  const f = await world(t),
    initial = f.state(),
    born = create(f),
    token = f.host.itemSpellSource(born.entity),
    saved = f.state()
  const rewind = restore(f, initial)
  rewind.apply()
  rewind.publish()
  assert.equal(f.itemBirths.sourceMember(born.entity).active, false)
  assert.throws(() => f.host.itemSpellSource(born.entity), /inactive/)
  const replay = create(f)
  assert.equal(replay.entity === born.entity, true)
  assert.throws(() => token.validate(), /scope|activation/)
  assert.deepEqual(
    api.readOriginalItemSpellSource(f.host.itemSpellSource(replay.entity)).slots,
    [150, 10000, 10000, 10000, 10000],
  )
  const fresh = await world(t),
    loaded = restore(fresh, saved)
  loaded.apply()
  loaded.publish()
  const entity = fresh.manager.entities.get(born.id),
    freshToken = fresh.host.itemSpellSource(entity)
  assert.deepEqual(
    api.readOriginalItemSpellSource(freshToken),
    api.readOriginalItemSpellSource(f.host.itemSpellSource(replay.entity)),
  )
  assert.throws(() => api.readOriginalItemSpellSource(freshToken, replay.entity), /another allocation/)
})

test('sealed candidate universe authenticates pending restore metadata and expires on discard or forged membership', async t => {
  const source = await world(t),
    born = create(source),
    saved = source.state(),
    f = await world(t),
    pending = restore(f, saved),
    entity = pending.registration.entityRegistry.get(born.id)
  assert.equal(f.manager.entities.has(born.id), false)
  assert.throws(() => f.host.itemSpellSource(entity), /candidate universe|absent/)
  const token = f.host.itemSpellSource(entity, pending.gold.universe)
  assert.deepEqual(api.readOriginalItemSpellSource(token, entity).slots, [150, 10000, 10000, 10000, 10000])
  assert.throws(
    () =>
      f.host.itemSpellSource(entity, {
        ...pending.gold.universe,
        nativeItems: { ...pending.gold.universe.nativeItems },
      }),
    /unreviewed|expired|source/,
  )
  pending.discard()
  assert.throws(() => token.validate(), /source|scope|expired|allocation/)
})

test('destroyed sources and disposed hosts cannot provide a retained metadata permission', async t => {
  const f = await world(t),
    born = create(f),
    token = f.host.itemSpellSource(born.entity),
    tx = f.prepare((draft: any) => {
      f.lifecycle.destroy(born.id, draft, f.invocation)
    })
  tx.commit()
  tx.flushEffects()
  assert.throws(() => token.validate(), /destroyed|scope/)
  assert.throws(() => f.host.itemSpellSource(born.entity), /destroyed/)
  const fixed = await world(t, { nativeItems: false }),
    retained = fixed.host.itemSpellSource(fixed.item(1))
  fixed.host.disposeItemSpellSources()
  Reflect.set(fixed.host, 'itemSpellClosed', false)
  assert.throws(
    () => retained.validate(),
    /host expired/,
    'resetting an ordinary property before validation cannot restore the private host brand',
  )
  assert.throws(() => fixed.host.itemSpellSource(fixed.item(1)), /host expired/)
  assert.deepEqual(retained.slots, api.readOriginalItemSpellFields(fixed.content.fixedItems[1].fields).slots)
})

test('ordinary fixed inventory Source exposes actual native fields and byte-backed inventory ART geometry', async t => {
  const f = await world(t, { nativeItems: false }),
    entity = f.item(1),
    source = f.content.fixedItems[1],
    token = f.host.itemSpellSource(entity),
    facts = api.readOriginalOrdinaryInventorySourceFacts(token, entity, f.ownership),
    shape = api.readOriginalOrdinaryInventoryFootprint(token, entity, f.ownership)
  assert.equal(facts.type, entity.base.type)
  assert.equal(facts.prototypeId, entity.base.prototype)
  assert.equal(facts.fields === source.fields, true, 'actual immutable source fields; a copied DTO is not a token')
  assert.equal(facts.inventoryAid, source.fields.ITEM_INV_AID >>> 0)
  assert.equal(Object.isFrozen(facts), true)
  assert.deepEqual(shape, {
    columns: Math.floor((source.inventoryArt.width - 1) / 32) + 1,
    rows: Math.floor((source.inventoryArt.height - 1) / 32) + 1,
  })
  assert.deepEqual(shape, source.footprint)
  assert.equal(Object.isFrozen(shape), true)
  assert.throws(() => api.readOriginalOrdinaryInventorySourceFacts({ ...token }, entity, f.ownership), /genuine/)
  assert.throws(() => api.readOriginalOrdinaryInventoryFootprint({ ...token }, entity, f.ownership), /genuine/)
})
test('born ordinary inventory geometry joins the actual branded template rather than a public cached source shape', async t => {
  const f = await world(t),
    born = create(f),
    member = f.itemBirths.sourceMember(born.entity),
    token = f.host.itemSpellSource(born.entity),
    expected = member.template.footprint
  assert.deepEqual(api.readOriginalOrdinaryInventoryFootprint(token, born.entity, f.ownership), expected)
  const cache = Reflect.get(f.host, 'born'),
    source = cache.get(member.template)
  assert.ok(source)
  const forged = Object.freeze({
    ...source,
    inventoryArt: Object.freeze({ ...source.inventoryArt, width: source.inventoryArt.width + 32 }),
    footprint: Object.freeze({ columns: expected.columns + 1, rows: expected.rows }),
  })
  cache.set(member.template, forged)
  try {
    const fakeGeometryToken = f.host.itemSpellSource(born.entity)
    assert.ok(fakeGeometryToken, 'existing spell facts alone do not authenticate inventory geometry')
    assert.throws(
      () => api.readOriginalOrdinaryInventoryFootprint(fakeGeometryToken, born.entity, f.ownership),
      /actual branded template/,
    )
    assert.throws(
      () => api.readOriginalOrdinaryInventorySourceFacts(fakeGeometryToken, born.entity, f.ownership),
      /actual branded template/,
    )
  } finally {
    cache.set(member.template, source)
  }
  assert.deepEqual(
    api.readOriginalOrdinaryInventoryFootprint(f.host.itemSpellSource(born.entity), born.entity, f.ownership),
    expected,
  )
})
test('ordinary inventory Source rejects foreign ownership and dead allocation or disposed source host', async t => {
  const a = await world(t, { nativeItems: false }),
    b = await world(t, { nativeItems: false }),
    entity = a.item(1),
    token = a.host.itemSpellSource(entity)
  assert.throws(() => api.readOriginalOrdinaryInventoryFootprint(token, entity, b.ownership), /another world/)
  assert.throws(() => api.readOriginalOrdinaryInventorySourceFacts(token, b.item(1), a.ownership), /allocation-bound/)
  const proto = a.manager.prototypes.get(String(entity.base.prototype)),
    weight = proto.item.weight
  proto.item.weight = weight + 1
  try {
    assert.throws(
      () => api.readOriginalOrdinaryInventoryFootprint(token, entity, a.ownership),
      /prototype|source|Source/i,
    )
  } finally {
    proto.item.weight = weight
  }
  const fresh = a.host.itemSpellSource(entity)
  a.host.disposeItemSpellSources()
  assert.throws(() => api.readOriginalOrdinaryInventorySourceFacts(fresh, entity, a.ownership), /expired/)
})
test('ordinary inventory Source propagates an exact undefined provider fault and refuses lookalike accessors without dispatch', async t => {
  const f = await world(t),
    born = create(f),
    token = f.host.itemSpellSource(born.entity),
    owner = f.itemBirths,
    descriptor = Object.getOwnPropertyDescriptor(owner, 'sourceMember'),
    member = owner.sourceMember
  Object.defineProperty(owner, 'sourceMember', {
    configurable: true,
    writable: true,
    value: function (...args: unknown[]) {
      Reflect.apply(member, this, args)
      throw undefined
    },
  })
  let threw = false,
    caught: unknown = Error('not thrown')
  try {
    api.readOriginalOrdinaryInventoryFootprint(token, born.entity, f.ownership)
  } catch (error) {
    threw = true
    caught = error
  } finally {
    if (descriptor) Object.defineProperty(owner, 'sourceMember', descriptor)
    else Reflect.deleteProperty(owner, 'sourceMember')
  }
  assert.equal(threw, true)
  assert.equal(caught, undefined)
  let calls = 0
  const fake = Object.defineProperty({}, 'validate', {
    get() {
      calls++
      throw Error('lookalike must not run')
    },
  })
  assert.throws(() => api.readOriginalOrdinaryInventorySourceFacts(fake, born.entity, f.ownership), /genuine/)
  assert.equal(calls, 0)
})

test('inventory metadata review cannot replace a real provider result or mint a proof without synchronous execution', async t => {
  const f = await world(t),
    born = create(f)
  const noBody = () => ({ active: true, template: {}, assertCurrent() {} })
  assert.throws(() => f.host.itemSpellSource(born.entity, undefined, noBody), /exactly once synchronously/)
  const ignoredReturn = <T,>(body: () => T): T => {
      body()
      return { fake: true } as T
    },
    token = f.host.itemSpellSource(born.entity, undefined, ignoredReturn)
  assert.ok(token)
  assert.equal(
    api.readOriginalOrdinaryInventorySourceFacts(token, born.entity, f.ownership, ignoredReturn).prototypeId,
    born.entity.base.prototype,
  )
  let late: (() => unknown) | undefined
  assert.throws(
    () =>
      f.host.itemSpellSource(born.entity, undefined, (body: () => unknown) => {
        late = body
        return null
      }),
    /exactly once synchronously/,
  )
  assert.throws(() => late!(), /exactly once synchronously/)
})
test('inventory metadata closes immediately after each actual Source member callback before a later one can repair held data', async t => {
  const f = await world(t),
    born = create(f),
    owner = f.itemBirths,
    descriptor = Object.getOwnPropertyDescriptor(owner, 'sourceMember'),
    old = owner.sourceMember,
    held = f.clothing,
    before = held.item.weight,
    fault = Error('held operand changed at the first Source provider')
  let calls = 0
  Object.defineProperty(owner, 'sourceMember', {
    configurable: true,
    writable: true,
    value: function (...args: unknown[]) {
      calls++
      if (calls === 1) held.item.weight = before + 1
      else held.item.weight = before
      return Reflect.apply(old, this, args)
    },
  })
  const review = <T,>(body: () => T): T => {
    try {
      return body()
    } finally {
      if (held.item.weight !== before) throw fault
    }
  }
  try {
    assert.throws(
      () => f.host.itemSpellSource(born.entity, undefined, review),
      (error: unknown) => error === fault,
    )
    assert.equal(calls, 1, 'no later Source callback is allowed to repair the earlier mutation')
  } finally {
    if (descriptor) Object.defineProperty(owner, 'sourceMember', descriptor)
    else Reflect.deleteProperty(owner, 'sourceMember')
    held.item.weight = before
  }
  const token = f.host.itemSpellSource(born.entity, undefined, review)
  assert.ok(token)
  assert.equal(api.readOriginalOrdinaryInventorySourceFacts(token, born.entity, f.ownership, review).type, 'Food')
})
