// SPDX-License-Identifier: GPL-3.0-or-later
// Actual owned Manager/Prototype registration, including pending objects. These
// tests exercise authority checkpoints, not native SEC/difference serialization.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any,
  nextWorld = 0
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {default as CritterTerrain} from './server/authority/AuthorityCritterTerrainState';
    export {default as Manager} from './shared/entity/Manager'; export {effectiveWading} from './shared/entity/EntityTerrain';
    export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope';
    export {captureAuthorityRosterVersion} from './server/authority/AuthorityRosterVersion';
    export {Entity as NativeTypes} from './shared/entity/Enums';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-critter-terrain-state.ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
function prototype(id: number, type: string, flags: readonly string[]) {
  return {
    Base: { prototype: id, type, flags: [...flags], location: [0, 0], offset: [0, 0] },
    ...(['Pc', 'Npc'].includes(type)
      ? { Critter: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0 } }
      : {}),
    ...(type === 'Npc' ? { Npc: { flags: [] } } : {}),
  }
}
async function fixture(t: import('node:test').TestContext) {
  const documents = new Map<string, unknown>([
    ['pc.json', prototype(910001, 'Pc', ['Wading', 'Flat'])],
    ['npc.json', prototype(910002, 'Npc', ['Flat'])],
    ['item.json', prototype(910003, 'Generic', ['Wading'])],
  ])
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(name: string) {
          return structuredClone(documents.get(name))
        },
      },
    })
  await manager.loadPrototype('910001', 'pc.json')
  await manager.loadPrototype('910002', 'npc.json')
  await manager.loadPrototype('910003', 'item.json')
  const map: any = { id: 'Owned', entityManager: manager, engine: { events }, world: { events } },
    other: any = { id: 'Other', entityManager: manager, engine: { events }, world: { events } }
  const maps = new Map([
    ['Owned', map],
    ['Other', other],
  ])
  api.bindAuthorityWorld(maps, map)
  const prefix = 'terrain-state:' + ++nextWorld + ':'
  const make = async (id: string, source: string, proto: number, flags?: readonly string[]) => {
    const entity = await manager.newEntity(id, {
      Base: { prototype: proto, location: [5, 6], ...(flags === undefined ? {} : { flags: [...flags] }) },
    })
    entity.sourcePath = source
    entity.map = map
    return entity
  }
  const player = await make('0', 'player.json', 910001),
    first = await make(prefix + 'first', 'npc/a.json', 910002),
    second = await make(prefix + 'second', 'npc/b.json', 910002, ['Wading', 'DisallowWading', 'Off', 'Destroyed']),
    otherPc = await make(prefix + 'party-pc', 'party/pc.json', 910001, []),
    item = await make(prefix + 'item', 'item.json', 910003)
  second.map = other
  const options = { manager, maps, player },
    service = new api.CritterTerrain(options),
    pending = new Set<any>()
  t.after(() => {
    service.dispose()
    for (const allocation of pending) {
      try {
        allocation.dispose()
      } catch {}
    }
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
  })
  const stage = (id = prefix + 'born', source = 'npc/generated.json') => {
    const allocation = manager.stageEntity(id, {
      Base: { prototype: 910002, location: [8, 9], flags: ['Dynamic', 'Wading'] },
    })
    allocation.entity.sourcePath = source
    pending.add(allocation)
    return allocation
  }
  return {
    documents,
    events,
    manager,
    map,
    other,
    maps,
    player,
    first,
    second,
    otherPc,
    item,
    service,
    options,
    stage,
    dropPending(allocation: any) {
      allocation.dispose()
      pending.delete(allocation)
    },
    make,
    sourceFlags: () => [player, first, second, otherPc, item].map(entity => [...entity.base.flags]),
  }
}
const rows = (snapshot: any) => snapshot.objects.map((row: any) => [row.id, row.wading])
const opposite = (snapshot: any) => ({
  version: 2,
  objects: snapshot.objects.map((row: any) => ({ id: row.id, wading: !row.wading })),
})

test('private version2 snapshot includes hidden noncritters as well as actual PC/NPC source fallback and overrides', async t => {
  const f = await fixture(t)
  f.first.terrainWading = true
  f.second.terrainWading = false
  const snapshot = f.service.snapshot()
  assert.equal(snapshot.version, 2)
  assert.deepEqual(rows(snapshot), [
    ['0', true],
    ['item.json', true],
    ['npc/a.json', true],
    ['npc/b.json', false],
    ['party/pc.json', false],
  ])
  assert.equal(f.second.base.flags.has('Wading'), true)
  assert.equal(f.second.base.flags.has('DisallowWading'), true)
  assert.equal(
    snapshot.objects.some((row: any) => row.id === f.item.sourcePath),
    true,
  )
  for (const value of [snapshot, snapshot.objects, ...snapshot.objects]) assert.equal(Object.isFrozen(value), true)
  assert.equal(Object.hasOwn(f.player, 'terrainWading'), false)
})

test('projection exposes only the exact requested published audience using saved identities', async t => {
  const f = await fixture(t),
    projected = f.service.projection(['npc/b.json', '0', 'npc/b.json'])
  assert.equal(projected.version, 1)
  assert.deepEqual(rows(projected), [
    ['0', true],
    ['npc/b.json', true],
  ])
  assert.throws(() => f.service.projection([f.first.id]), /published critter is unavailable/)
  assert.throws(() => f.service.projection(['item.json']), /published critter is unavailable/)
  assert.equal(Object.isFrozen(projected.objects[0]), true)
})

test('projection audits unpublished allocations and still dispatches a custom Manager capture', async t => {
  const f = await fixture(t),
    itemId = f.item.id,
    view = () => f.service.projection(['0'])
  const registry = f.manager.entities
  assert.deepEqual(rows(view()), [['0', true]])
  registry.delete(itemId)
  registry.set(itemId + '-alias', f.item)
  try {
    assert.throws(view, /not registered by this manager/)
  } finally {
    registry.delete(itemId + '-alias')
    registry.set(itemId, f.item)
  }

  const capture = f.manager.captureEntityAllocation
  f.manager.captureEntityAllocation = function (entity: unknown) {
    assert.equal(this === f.manager, true)
    if (entity === f.item) throw Error('custom allocation rejection')
    return Reflect.apply(capture, this, [entity])
  }
  try {
    assert.throws(view, /custom allocation rejection/)
  } finally {
    delete f.manager.captureEntityAllocation
  }
  assert.deepEqual(rows(view()), [['0', true]])
})
test('a claimed blood name or omitted-future wrapper grants no terrain exemption', async t => {
  const f = await fixture(t),
    saved = f.service.snapshot(),
    bad = { version: 2, objects: saved.objects.filter((row: any) => row.id !== f.item.sourcePath) }
  const forged = {
    omittedFutureBlood: {
      owner: {
        omittedFutureTerrain() {
          throw Error('forged public method')
        },
      },
    },
  }
  assert.throws(() => f.service.snapshot(forged))
  assert.throws(() => f.service.prepareRestore(bad, undefined, forged))
  assert.deepEqual(rows(f.service.snapshot()), rows(saved))
})

test('private persistence restores all18 admitted native types without granting noncritter public identities', async t => {
  const f = await fixture(t),
    typeNames: string[] = api.NativeTypes.enums.map((row: any) => row.key),
    created: any[] = []
  assert.equal(typeNames.length, 18)
  for (const [index, type] of typeNames.entries()) {
    const prototypeId = 920000 + index,
      filename = `all-types/${type}.json`
    f.documents.set(filename, prototype(prototypeId, type, index % 2 ? ['Wading', 'Inventory'] : []))
    await f.manager.loadPrototype(String(prototypeId), filename)
    const entity = await f.make(`all-types:${index}`, `all-types/${type}.json`, prototypeId)
    entity.terrainWading = index % 3 === 0
    created.push(entity)
  }
  const saved = f.service.snapshot(),
    sourceFlags = created.map(entity => [...entity.base.flags])
  assert.equal(saved.version, 2)
  assert.equal(saved.objects.length, 23)
  for (const entity of created)
    assert.equal(
      saved.objects.some((row: any) => row.id === entity.sourcePath && row.wading === entity.terrainWading),
      true,
    )
  const before = created.map(entity => Object.getOwnPropertyDescriptor(entity, 'terrainWading'))
  const tx = f.service.prepareRestore(opposite(saved))
  tx.apply()
  for (const [index, entity] of created.entries()) assert.equal(api.effectiveWading(entity), !before[index]!.value)
  assert.deepEqual(
    created.map(entity => [...entity.base.flags]),
    sourceFlags,
  )
  const publicView = f.service.projection(['0', 'all-types/Pc.json', 'all-types/Npc.json'])
  assert.equal(publicView.version, 1)
  assert.equal(publicView.objects.length, 3)
  for (const entity of created)
    if (!['Pc', 'Npc'].includes(entity.base.type)) {
      assert.throws(() => f.service.projection([entity.sourcePath]), /published critter is unavailable/)
    }
  tx.preflightRollback()
  tx.rollback()
  assert.deepEqual(
    created.map(entity => Object.getOwnPropertyDescriptor(entity, 'terrainWading')),
    before,
  )
  assert.deepEqual(rows(f.service.snapshot()), rows(saved))
})

test('restore persists actual saved booleans rather than inferring terrain from pose or source flags', async t => {
  const f = await fixture(t)
  f.first.terrainWading = true
  f.second.terrainWading = false
  const saved = f.service.snapshot(),
    sourceFlags = f.sourceFlags()
  for (const actor of [f.player, f.first, f.second, f.otherPc, f.item]) {
    actor.base.location.set([123, 321])
    actor.terrainWading = !api.effectiveWading(actor)
  }
  f.first.map = f.other
  const tx = f.service.prepareRestore(saved)
  tx.apply()
  assert.deepEqual(rows(f.service.snapshot()), rows(saved))
  assert.deepEqual(f.sourceFlags(), sourceFlags)
  assert.equal(f.first.base.location.x, 123)
  assert.equal(f.first.map === f.other, true)
  assert.deepEqual([...f.manager.prototypes.get('910001').base.flags], ['Wading', 'Flat'])
  tx.preflightRollback()
  tx.rollback()
  assert.deepEqual(rows(f.service.snapshot()), rows(opposite(saved)))
  assert.deepEqual(f.sourceFlags(), sourceFlags)
})

test('restore and late-fault rollback preserve exact prior own descriptor absence and enumerability', async t => {
  const f = await fixture(t),
    before = f.service.snapshot(),
    sourceFlags = f.sourceFlags()
  Object.defineProperty(f.first, 'terrainWading', {
    value: true,
    writable: true,
    configurable: true,
    enumerable: false,
  })
  const descriptor = Object.getOwnPropertyDescriptor(f.first, 'terrainWading'),
    desired = opposite(f.service.snapshot())
  const tx = f.service.prepareRestore(desired)
  assert.throws(() => {
    try {
      tx.apply()
      throw Error('owned final participant fault')
    } catch (error) {
      tx.preflightRollback()
      tx.rollback()
      throw error
    }
  }, /owned final participant fault/)
  assert.equal(Object.hasOwn(f.player, 'terrainWading'), false)
  assert.equal(Object.hasOwn(f.second, 'terrainWading'), false)
  assert.deepEqual(Object.getOwnPropertyDescriptor(f.first, 'terrainWading'), descriptor)
  assert.deepEqual(f.sourceFlags(), sourceFlags)
  assert.deepEqual(
    rows(f.service.snapshot()),
    rows(before).map(([id, value]: [string, boolean]) => [id, id === 'npc/a.json' ? true : value]),
  )
  assert.throws(() => tx.apply(), /already used/)
})

test('checkpoint admission requires the complete ordered unique native-object universe and exact data fields', async t => {
  const f = await fixture(t),
    saved = f.service.snapshot()
  for (const value of [
    { ...saved, version: 1 },
    { ...saved, extra: 0 },
    { ...saved, objects: saved.objects.slice(1) },
    { ...saved, objects: [...saved.objects].reverse() },
    { ...saved, objects: [...saved.objects, saved.objects.at(-1)] },
    { ...saved, objects: saved.objects.map((row: any, index: number) => (index ? row : { ...row, wading: 1 })) },
    { ...saved, objects: [...saved.objects, { id: 'zz-unknown', wading: true }] },
  ])
    assert.throws(() => f.service.prepareRestore(value), /terrain|critter|ordered|fields/)
  assert.deepEqual(rows(f.service.snapshot()), rows(saved))
  assert.equal(Object.hasOwn(f.player, 'terrainWading'), false)
})

test('future omission options require the private birth coordinator proof and never authorize an ordinary missing row', async t => {
  const f = await fixture(t),
    saved = f.service.snapshot(),
    missing = { ...saved, objects: saved.objects.slice(1) }
  const forged = { profile: 'omitted-future-npc-terrain-v1', version: 1 }
  let called = 0
  const accessor = Object.defineProperty({}, 'profile', {
    get() {
      called++
      return forged.profile
    },
  })
  const proxy = new Proxy(forged, {
    get() {
      called++
      throw Error('unreachable')
    },
  })
  for (const proof of [forged, structuredClone(forged), { objects: [{ id: '0', wading: false }] }, accessor, proxy]) {
    assert.throws(
      () => f.service.prepareRestore(missing, undefined, { omittedFutureNpcs: proof }),
      /unreviewed omitted future/,
    )
    assert.throws(
      () => f.service.prepareRestore(saved, undefined, { omittedFutureNpcs: proof }),
      /unreviewed omitted future/,
    )
  }
  assert.equal(called, 0)
  assert.throws(() => f.service.snapshot({ omittedFutureNpcs: forged }), /NPC future declarations/)
  for (const [property, profile] of [
    ['omittedFutureItems', 'omitted-future-item-terrain-v1'],
    ['omittedFutureContainers', 'omitted-future-container-terrain-v1'],
    ['omittedFutureGold', 'omitted-future-gold-terrain-v1'],
  ]) {
    const option = { [property!]: { profile, version: 1 } }
    assert.throws(() => f.service.snapshot(option), /terrain|proof/i)
    assert.throws(() => f.service.prepareRestore(saved, undefined, option), /terrain|proof/i)
    assert.throws(() => f.service.prepareRestore(missing, undefined, option), /terrain|proof/i)
  }
  assert.throws(() => f.service.prepareRestore(missing), /universe differs/)
  assert.deepEqual(rows(f.service.snapshot()), rows(saved))
  assert.equal(Object.hasOwn(f.player, 'terrainWading'), false)
})

test('checkpoint getter and array-entry poisoning fail without invoking caller code or writing critters', async t => {
  const f = await fixture(t),
    saved = f.service.snapshot()
  let called = 0
  const record = { ...saved }
  Object.defineProperty(record, 'objects', {
    get() {
      called++
      return saved.objects
    },
  })
  const entries = [...saved.objects]
  Object.defineProperty(entries, '0', {
    get() {
      called++
      entries.length = 0
      return saved.objects[0]
    },
  })
  const field = { ...saved.objects[0] }
  Object.defineProperty(field, 'wading', {
    get() {
      called++
      return true
    },
  })
  const proxy = new Proxy([...saved.objects], {
    get() {
      called++
      throw Error('unreachable')
    },
  })
  for (const value of [
    record,
    { ...saved, objects: entries },
    { ...saved, objects: [field, ...saved.objects.slice(1)] },
    { ...saved, objects: proxy },
  ]) {
    assert.throws(() => f.service.prepareRestore(value), /data|terrain/)
  }
  assert.equal(called, 0)
  assert.deepEqual(rows(f.service.snapshot()), rows(saved))
})

test('prepared restore rejects a changed source flag baseline before any override write', async t => {
  const f = await fixture(t),
    saved = f.service.snapshot(),
    tx = f.service.prepareRestore(opposite(saved))
  f.first.base.flags.add('Off')
  assert.throws(() => tx.preflightApply(), /source or allocation was superseded/)
  assert.throws(() => tx.apply(), /source or allocation was superseded/)
  assert.equal(Object.hasOwn(f.player, 'terrainWading'), false)
  assert.equal(Object.hasOwn(f.first, 'terrainWading'), false)
})

test('a copied or accessor ownership flag declaration cannot approve source flag projection', async t => {
  const f = await fixture(t),
    saved = f.service.snapshot()
  let touched = 0
  const plain = { profile: 'ownership-terrain-flags-v1', version: 1 }
  const accessor = Object.defineProperty({}, 'profile', {
    get() {
      touched++
      return plain.profile
    },
  })
  const proxy = new Proxy(plain, {
    get() {
      touched++
      throw Error('unreachable ownership proof trap')
    },
  })
  for (const token of [plain, { ...plain }, accessor, proxy]) {
    assert.throws(
      () => f.service.prepareRestore(opposite(saved), undefined, { ownershipFlags: token }),
      /Unreviewed ownership terrain flag proof/,
    )
  }
  assert.equal(touched, 0)
  assert.deepEqual(rows(f.service.snapshot()), rows(saved))
  assert.equal(Object.hasOwn(f.player, 'terrainWading'), false)
})

test('equal-field Base prototype and canonical Prototype replacement cannot pass a prepared restore', async t => {
  const f = await fixture(t),
    foreign = await fixture(t)
  for (const kind of ['component', 'prototype'] as const) {
    const tx = f.service.prepareRestore(opposite(f.service.snapshot())),
      oldComponent = f.first.base._prototype,
      oldPrototype = f.manager.prototypes.get('910002')
    if (kind === 'component') f.first.base._prototype = foreign.first.base._prototype
    else f.manager.prototypes.set('910002', foreign.manager.prototypes.get('910002'))
    assert.throws(() => tx.apply(), /source or allocation was superseded/)
    assert.equal(Object.hasOwn(f.player, 'terrainWading'), false)
    f.first.base._prototype = oldComponent
    f.manager.prototypes.set('910002', oldPrototype)
  }
})

test('a late override tamper blocks the entire rollback before any older descriptor is restored', async t => {
  const f = await fixture(t),
    before = f.service.snapshot(),
    desired = opposite(before),
    tx = f.service.prepareRestore(desired)
  tx.apply()
  const descriptor = Object.getOwnPropertyDescriptor(f.first, 'terrainWading')
  assert.ok(descriptor)
  f.first.terrainWading = !f.first.terrainWading
  assert.throws(() => tx.preflightRollback(), /superseded/)
  assert.throws(() => tx.rollback(), /superseded/)
  assert.equal(f.player.terrainWading, desired.objects[0].wading)
  assert.equal(Object.hasOwn(f.second, 'terrainWading'), true)
  Object.defineProperty(f.first, 'terrainWading', descriptor)
  tx.preflightRollback()
  tx.rollback()
  assert.deepEqual(rows(f.service.snapshot()), rows(before))
  assert.equal(Object.hasOwn(f.player, 'terrainWading'), false)
})

test('actual staged NPC restoration joins the candidate universe only after registration and canonical placement', async t => {
  const f = await fixture(t),
    before = f.service.snapshot(),
    originalRegistry = f.manager.entities,
    allocation = f.stage(),
    born = allocation.entity,
    registration = f.manager.prepareStagedEntities([allocation]),
    desired = {
      version: 2,
      objects: [...before.objects, { id: 'npc/generated.json', wading: false }].sort((a, b) =>
        a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
      ),
    }
  const tx = f.service.prepareRestore(desired, registration)
  assert.equal(f.manager.entities.has(born.id), false)
  assert.equal(Object.hasOwn(born, 'terrainWading'), false)
  assert.throws(() => tx.apply(), /registration must apply/)
  registration.apply()
  assert.throws(() => tx.apply(), /canonical world/)
  born.map = f.other
  tx.apply()
  assert.equal(f.manager.entities.get(born.id) === born, true)
  assert.equal(api.effectiveWading(born), false)
  assert.equal(born.base.flags.has('Wading'), true)
  assert.equal(born.base.flags.has('Dynamic'), true)
  assert.deepEqual(rows(f.service.snapshot()), rows(desired))
  tx.preflightRollback()
  tx.rollback()
  registration.rollback()
  assert.equal(f.manager.entities === originalRegistry, true)
  assert.deepEqual(rows(f.service.snapshot()), rows(before))
  assert.equal(Object.hasOwn(born, 'terrainWading'), false)
  f.dropPending(allocation)
})

test('pending hidden item restoration requires exact registration and rejects unproved future omissions', async t => {
  const f = await fixture(t),
    saved = f.service.snapshot(),
    allocation = f.manager.stageEntity('hidden-future', {
      Base: { prototype: 910003, flags: ['Wading', 'Inventory'], location: [5, 6] },
    }),
    born = allocation.entity
  born.sourcePath = 'hidden/generated-item.json'
  born.map = f.map
  const registration = f.manager.prepareStagedEntities([allocation]),
    desired = {
      version: 2,
      objects: [...saved.objects, { id: born.sourcePath, wading: false }].sort((a, b) =>
        a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
      ),
    }
  try {
    assert.throws(() => f.service.prepareRestore(saved, registration), /object universe differs/)
    const tx = f.service.prepareRestore(desired, registration)
    assert.throws(() => tx.apply(), /registration must apply/)
    registration.apply()
    tx.apply()
    assert.equal(api.effectiveWading(born), false)
    assert.equal(born.base.flags.has('Wading'), true)
    assert.throws(() => f.service.projection([born.sourcePath]), /published critter is unavailable/)
    assert.throws(() => f.service.prepareRestore(saved), /object universe differs/)
    tx.preflightRollback()
    tx.rollback()
    registration.rollback()
    assert.equal(Object.hasOwn(born, 'terrainWading'), false)
  } finally {
    allocation.dispose()
  }
})

test('real candidate registry tampering is rejected without a shadow registration or permissive callback', async t => {
  const f = await fixture(t),
    allocation = f.stage(),
    born = allocation.entity
  born.map = f.map
  const registration = f.manager.prepareStagedEntities([allocation]),
    saved = f.service.snapshot(),
    desired = {
      version: 2,
      objects: [...saved.objects, { id: born.sourcePath, wading: true }].sort((a, b) =>
        a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
      ),
    }
  const tx = f.service.prepareRestore(desired, registration)
  registration.entityRegistry.delete(born.id)
  assert.throws(() => registration.preflight(), /superseded/)
  assert.throws(() => registration.apply(), /superseded/)
  assert.throws(() => f.service.prepareRestore(desired, registration), /Staged registration is finished/)
  assert.throws(() => tx.apply(), /registration must apply/)
  assert.equal(Object.hasOwn(f.player, 'terrainWading'), false)
  registration.entityRegistry.set(born.id, born)
  f.dropPending(allocation)
})

test('released NPC shadow rows are not serializable and ABA pool reuse cannot revive a prepared lease', async t => {
  const f = await fixture(t),
    saved = f.service.snapshot(),
    tx = f.service.prepareRestore(opposite(saved)),
    old = f.first,
    runtimeId = old.id,
    sourcePath = old.sourcePath,
    originalRegistry = f.manager.entities
  f.manager.removeEntity(old)
  originalRegistry.set(runtimeId, old)
  assert.throws(() => f.service.snapshot(), /allocation|ambiguous/)
  assert.throws(() => f.service.projection([sourcePath]), /allocation|ambiguous/)
  originalRegistry.delete(runtimeId)
  old.terrainWading = true
  const replacement = await f.make(runtimeId, sourcePath, 910002)
  assert.equal(f.manager.entities.get(runtimeId) === replacement, true)
  assert.equal(Object.hasOwn(replacement, 'terrainWading'), false)
  assert.throws(() => tx.apply(), /allocation|universe|superseded/)
  assert.equal(api.effectiveWading(replacement), false)
})

test('world isolation, invalid overrides, canonical map identity and disposal guard every public lifecycle path', async t => {
  const f = await fixture(t),
    foreign = await fixture(t),
    saved = f.service.snapshot(),
    originalMap = f.first.map
  f.first.map = foreign.map
  assert.throws(() => f.service.snapshot(), /canonical world/)
  assert.throws(() => f.service.prepareRestore(saved), /canonical world/)
  f.first.map = originalMap
  f.first.terrainWading = 1
  assert.throws(() => f.service.snapshot(), /Invalid instance Wading/)
  delete f.first.terrainWading
  const registry = f.manager.entities
  f.manager.entities = new Map(registry)
  const tx = f.service.prepareRestore(opposite(saved))
  f.manager.entities = registry
  assert.throws(() => tx.apply(), /registration must apply|registry was superseded/)
  const pending = f.service.prepareRestore(saved)
  f.service.dispose()
  f.service.dispose()
  assert.throws(() => f.service.snapshot(), /superseded/)
  assert.throws(() => f.service.projection(['0']), /superseded/)
  assert.throws(() => pending.apply(), /superseded/)
  assert.throws(() => f.service.prepareRestore(saved), /superseded/)
})

test('a reused controlled-PC allocation cannot revive the world service lease', async t => {
  const f = await fixture(t),
    saved = f.service.snapshot(),
    player = f.player
  f.manager.removeEntity(player)
  player.terrainWading = false
  const replacement = await f.make('0', 'player.json', 910001)
  assert.equal(f.manager.entities.get('0') === replacement, true)
  assert.equal(Object.hasOwn(replacement, 'terrainWading'), false)
  assert.throws(() => f.service.snapshot(), /controlled allocation was superseded/)
  assert.throws(() => f.service.projection(['0']), /controlled allocation was superseded/)
  assert.throws(() => f.service.prepareRestore(saved), /controlled allocation was superseded/)
})

test('tryProjectionForVersionedWalk reuses a verified registry index and invalidates on registry revision change', async t => {
  const f = await fixture(t)
  f.manager.enableAuthorityRegistry()
  const roster = api.captureAuthorityRosterVersion(f.manager)
  assert.ok(roster)
  assert.equal(
    f.service.tryProjectionForVersionedWalk(['0', f.first.sourcePath], roster),
    null,
    'returns null before a full projection or snapshot verifies the registry',
  )
  const full = f.service.projection(['0', f.first.sourcePath])
  const fast = f.service.tryProjectionForVersionedWalk(['0', f.first.sourcePath], roster)
  assert.deepEqual(fast, full)
  f.first.terrainWading = true
  const updated = f.service.tryProjectionForVersionedWalk(['0', f.first.sourcePath], roster)
  assert.equal(updated.objects.find((row: any) => row.id === f.first.sourcePath)?.wading, true)
  const allocation = f.stage()
  allocation.entity.map = f.map
  const reg = f.manager.prepareStagedEntities([allocation])
  reg.apply()
  try {
    const nextRoster = api.captureAuthorityRosterVersion(f.manager)
    assert.equal(
      f.service.tryProjectionForVersionedWalk(['0', f.first.sourcePath], nextRoster),
      null,
      'registry revision bump invalidates the cached verified index',
    )
  } finally {
    reg.rollback()
    f.dropPending(allocation)
  }
})
