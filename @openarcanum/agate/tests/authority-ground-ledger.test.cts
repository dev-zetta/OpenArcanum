// SPDX-License-Identifier: GPL-3.0-or-later
// Exact link history with real pooled Manager/component allocations.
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
      contents: `export * from './server/authority/AuthorityGroundLedger';
    export { default as Manager } from './shared/entity/Manager';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-ground-ledger.ts',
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
const NAMES = [
  'Wall',
  'Portal',
  'Container',
  'Scenery',
  'Projectile',
  'Weapon',
  'Ammo',
  'Armor',
  'Gold',
  'Food',
  'Scroll',
  'Key',
  'KeyRing',
  'Written',
  'Generic',
  'Pc',
  'Npc',
  'Trap',
]
const tile = (x = 10, y = 10, mapId = 'owned') => ({ mapId, location: [x, y] as [number, number] })
const sector = (x = 0, y = 0, mapId = 'owned') => ({ mapId, sector: [x, y] as [number, number] })
const insert = (id: string, address = tile()) => ({ kind: 'loaded-insert', id, tile: address })
const move = (id: string, address = tile()) => ({ kind: 'loaded-move', id, tile: address })
const attach = (id: string, address = sector()) => ({ kind: 'find-attach', id, sector: address })
async function fixture(width = 4, height = 4) {
  const documents = new Map<string, any>(),
    events = new EventEmitter()
  const manager = new api.Manager({
    options: { headless: true },
    events,
    assetLoader: {
      async loadJsonFile(name: string) {
        return structuredClone(documents.get(name))
      },
    },
  })
  for (const [type, name] of NAMES.entries()) {
    const prototype = type + 1000
    documents.set(String(prototype), {
      Base: { type: name, prototype, flags: [], location: [0, 0], offset: [0, 0] },
      [name]: { flags: [] },
    })
    await manager.loadPrototype(String(prototype), String(prototype))
  }
  const map: any = {
    id: 'owned',
    width,
    height,
    entityManager: manager,
    world: { events },
    getTile() {
      return { type: 'owned' }
    },
  }
  const otherMap: any = { ...map, id: 'other' },
    maps = new Map([
      ['owned', map],
      ['other', otherMap],
    ])
  type Row = { entity: any; type: number; flags: number; art: number | null; sceneryFlags?: number }
  const objects = new Map<string, Row>(),
    overlays = new WeakMap<
      object,
      Map<string, { pose?: ReturnType<typeof tile>; flags?: number; offset?: [number, number] }>
    >()
  const add = (entity: any, name: string, type: number) => {
    entity.sourcePath = name
    entity.map = map
    const row: Row = {
      entity,
      type,
      flags: 0,
      art: type === 0 ? 0x10000000 : type === 1 ? 0x30000000 : null,
      ...(type === 3 ? { sceneryFlags: 0 } : {}),
    }
    objects.set(name, row)
    return entity
  }
  const create = async (name: string, type = 14, address = tile()) => {
    const entity = await manager.newEntity(`runtime:${name}`, {
      Base: { prototype: type + 1000, location: address.location, offset: [0, 0] },
    })
    add(entity, name, type)
    entity.map = maps.get(address.mapId)
    return entity
  }
  const birth = (name: string, type = 14) => {
    const allocation = manager.stageEntity(`runtime:${name}`, {
      Base: { prototype: type + 1000, location: [10, 10], offset: [0, 0] },
    })
    add(allocation.entity, name, type)
    return allocation
  }
  const overlay = (
    token: object,
    id: string,
    value: { pose?: ReturnType<typeof tile>; flags?: number; offset?: [number, number] },
  ) => {
    let values = overlays.get(token)
    if (!values) {
      values = new Map()
      overlays.set(token, values)
    }
    values.set(id, value)
  }
  const resolve = (name: string, context: any) => {
    const row = objects.get(name)
    if (!row) return null
    const entity = row.entity,
      pending = context.phase === 'candidate' && context.token ? overlays.get(context.token)?.get(name) : undefined
    const pose = pending?.pose ?? tile(entity.base.location.x, entity.base.location.y, entity.map.id)
    return {
      entity,
      pose,
      facts: {
        id: name,
        type: row.type,
        baseFlags: pending?.flags ?? row.flags,
        screenOffset: pending?.offset ?? [entity.base.offset.x, entity.base.offset.y],
        currentArtId: row.art,
        ...(row.sceneryFlags === undefined ? {} : { sceneryFlags: row.sceneryFlags }),
      },
      assertCurrent() {
        if (objects.get(name) !== row || row.entity !== entity) throw new Error('owned source allocation changed')
      },
    }
  }
  const boot = (history: any[] = [], extra: Record<string, unknown> = {}) =>
    new api.AuthorityGroundLedger({
      manager,
      maps,
      resolve,
      initializer: {
        profile: 'owned-explicit-history-v1',
        identity: 'owned-history-1',
        loadedSectors: [sector(), sector(1), sector(0, 1), sector(1, 1), sector(0, 0, 'other')],
        events: history,
        assertCurrent() {},
        ...extra,
      },
    })
  const pose = (entity: any, address: ReturnType<typeof tile>) => {
    entity.map = maps.get(address.mapId)
    entity.base.location.set(address.location[0], address.location[1])
  }
  const current = (ledger: any, address = tile(), exclusion = 0) => ledger.queryLoaded(address, 0x3ffff, exclusion)
  const commit = (ledger: any, token: object, physical = () => {}) => {
    const transaction = ledger.prepare(token, manager.entities)
    transaction.preflight(false)
    physical()
    transaction.apply()
    ledger.validateCurrent()
    ledger.discard(token)
    return transaction
  }
  return {
    manager,
    map,
    otherMap,
    maps,
    objects,
    overlays,
    overlay,
    create,
    birth,
    boot,
    pose,
    current,
    commit,
    resolve,
  }
}

test('explicit initializer admits every original type and never infers hidden physical membership', async () => {
  const f = await fixture(),
    history: any[] = []
  for (let type = 0; type < 18; type++) {
    const name = `type-${type}`
    await f.create(name, type, tile(type, 10))
    history.push(insert(name, tile(type, 10)))
  }
  await f.create('unlisted')
  const ledger = f.boot(history)
  for (let type = 0; type < 18; type++) {
    assert.deepEqual(ledger.queryLoaded(tile(type, 10), 1 << type, 0), [`type-${type}`])
    assert.deepEqual(ledger.queryLoaded(tile(type, 10), 0x3ffff ^ (1 << type), 0), [])
  }
  assert.deepEqual(ledger.membership('unlisted'), { loaded: null, find: null })
  assert.deepEqual(ledger.findIds(sector()), [])
  assert.deepEqual(f.current(ledger, tile(30, 30)), [])
  assert.throws(() => f.current(ledger, tile(200, 200)), /outside reviewed loaded sectors/)
  assert.throws(() => f.boot([], { profile: 'source-census' }), /reviewed explicit owned history/)
})

test('one-sector map accepts tile63 and rejects tile64 independently of reviewed coverage', async () => {
  const f = await fixture(1, 1),
    edge = tile(63, 63)
  await f.create('edge', 14, edge)
  const ledger = f.boot([insert('edge', edge), attach('edge')], { loadedSectors: [sector()] })
  assert.deepEqual(f.current(ledger, edge), ['edge'])
  assert.deepEqual(ledger.findIds(sector()), ['edge'])
  assert.deepEqual(ledger.membership('edge'), { loaded: edge, find: sector() })
  for (const address of [tile(64, 63), tile(63, 64), tile(-1, 63), tile(63, -1)]) {
    assert.throws(() => f.current(ledger, address), /tile outside bound world/)
    assert.throws(() => ledger.stage({}, move('edge', address)), /tile outside bound world/)
  }
  assert.throws(() => ledger.findIds(sector(1)), /sector outside bound world/)
  assert.throws(() => ledger.findIds(sector(0, 1)), /sector outside bound world/)
  assert.throws(() => f.boot([], { loadedSectors: [sector(1)] }), /sector outside bound world/)
  ledger.validateCurrent()
})

test('equal-key reinsert and same-pose movement preserve chronological splice history', async () => {
  const f = await fixture()
  await f.create('a')
  await f.create('b')
  await f.create('c')
  const ledger = f.boot([insert('a'), insert('b'), insert('c')]),
    token = {}
  ledger.stage(token, move('a'))
  assert.deepEqual(ledger.queryLoaded(tile(), 0x3ffff, 0, token), ['b', 'c', 'a'])
  assert.deepEqual(f.current(ledger), ['a', 'b', 'c'])
  f.commit(ledger, token)
  assert.deepEqual(f.current(ledger), ['b', 'c', 'a'])
  f.objects.get('b')!.entity.base.offset.set(100, 100)
  assert.deepEqual(f.current(ledger), ['b', 'c', 'a'], 'query never resorts existing links after offset changes')
  f.objects.get('c')!.art = 1234
  assert.deepEqual(f.current(ledger), ['b', 'c', 'a'])
})

test('flags filter snapshots without unlinking Inventory, Off, Destroyed or invisible objects', async () => {
  const f = await fixture()
  for (const name of ['a', 'b', 'c']) await f.create(name)
  const ledger = f.boot([insert('a'), insert('b'), insert('c')])
  f.objects.get('a')!.flags = 1
  f.objects.get('b')!.flags = 2
  f.objects.get('c')!.flags = 0x1000 | 0x400 | 0x100 | 0x200
  assert.deepEqual(f.current(ledger, tile(), 3), ['c'])
  assert.deepEqual(f.current(ledger), ['a', 'b', 'c'])
  assert.equal(ledger.membership('a').loaded !== null, true, 'Destroyed preserves physical membership')
  const token = {}
  f.overlay(token, 'c', { flags: 2 })
  assert.deepEqual(ledger.queryLoaded(tile(), 0x3ffff, 3, token), [])
  ledger.discard(token)
  ledger.discard(token)
  assert.deepEqual(f.current(ledger, tile(), 3), ['c'])
  assert.throws(() => ledger.stage(token, move('c')), /stale or sealed/)
})

test('Find history prepends independently and same-sector relocation does not reorder it', async () => {
  const f = await fixture()
  const a = await f.create('a')
  await f.create('b')
  await f.create('held')
  const ledger = f.boot([insert('a'), insert('b'), attach('a'), attach('b'), attach('held')])
  assert.deepEqual(ledger.findIds(sector()), ['held', 'b', 'a'])
  assert.deepEqual(ledger.membership('held'), { loaded: null, find: sector() })
  const same = {}
  f.overlay(same, 'a', { pose: tile(11, 10) })
  ledger.stage(same, move('a', tile(11, 10)))
  ledger.stage(same, { kind: 'find-relocate', id: 'a', sector: sector() })
  f.commit(ledger, same, () => f.pose(a, tile(11, 10)))
  assert.deepEqual(ledger.findIds(sector()), ['held', 'b', 'a'])
  const cross = {}
  f.overlay(cross, 'a', { pose: tile(70, 10) })
  ledger.stage(cross, move('a', tile(70, 10)))
  ledger.stage(cross, { kind: 'find-relocate', id: 'a', sector: sector(1) })
  f.commit(ledger, cross, () => f.pose(a, tile(70, 10)))
  assert.deepEqual(ledger.findIds(sector()), ['held', 'b'])
  assert.deepEqual(ledger.findIds(sector(1)), ['a'])
  const detach = {}
  ledger.stage(detach, { kind: 'loaded-unlink', id: 'a' })
  f.commit(ledger, detach)
  assert.deepEqual(
    ledger.membership('a'),
    { loaded: null, find: sector(1) },
    'loaded unlink does not infer Find detach',
  )
})

test('pending movement resolves proposed poses and metadata applies only after physical writes', async () => {
  const f = await fixture(),
    a = await f.create('a'),
    ledger = f.boot([insert('a'), attach('a')]),
    token = {}
  f.overlay(token, 'a', { pose: tile(70, 10) })
  ledger.stage(token, move('a', tile(70, 10)))
  ledger.stage(token, { kind: 'find-relocate', id: 'a', sector: sector(1) })
  assert.deepEqual(ledger.queryLoaded(tile(70, 10), 0x3ffff, 0, token), ['a'])
  assert.deepEqual(f.current(ledger), ['a'])
  const nextRegistry = new Map(f.manager.entities),
    transaction = ledger.prepare(token, nextRegistry)
  transaction.preflight(false)
  assert.throws(transaction.apply, /not installed/)
  f.manager.entities = nextRegistry
  assert.throws(transaction.apply, /final physical pose|physical sector/)
  f.pose(a, tile(70, 10))
  transaction.apply()
  transaction.preflight(true)
  assert.deepEqual(f.current(ledger, tile(70, 10)), ['a'])
  // All metadata preflights precede any rollback participant. Ledger rollback
  // must succeed while physical entities still have their committed final pose.
  transaction.rollback()
  f.pose(a, tile())
  ledger.validateCurrent()
  assert.deepEqual(f.current(ledger), ['a'])
  assert.throws(transaction.apply, /superseded/)
})

test('staged births require sealed registration and discarded allocations never become permanent witnesses', async () => {
  const f = await fixture(),
    ledger = f.boot(),
    token = {},
    discarded = f.birth('new')
  ledger.stage(token, insert('new'))
  assert.deepEqual(ledger.queryLoaded(tile(), 0x3ffff, 0, token), ['new'])
  ledger.discard(token)
  discarded.dispose()
  f.objects.delete('new')
  const allocation = f.birth('new'),
    second = {},
    registration = f.manager.prepareStagedEntities([allocation])
  ledger.stage(second, insert('new'))
  ledger.stage(second, attach('new'))
  const transaction = ledger.prepare(second, registration.entityRegistry)
  transaction.preflight(false)
  registration.apply()
  transaction.apply()
  ledger.validateCurrent()
  registration.publish()
  ledger.discard(second)
  assert.deepEqual(f.current(ledger), ['new'])
  assert.equal(
    f.manager.entities.get(allocation.entity.id) === allocation.entity,
    true,
    'sealed staged allocation installed',
  )
  assert.throws(transaction.rollback, /terminal/)
})

test('poisoned and superseded draft handles cannot commit partial link history', async () => {
  const f = await fixture()
  await f.create('a')
  await f.create('b')
  const ledger = f.boot([insert('a'), insert('b')])
  const bad = {}
  ledger.stage(bad, move('a'))
  assert.throws(() => ledger.stage(bad, insert('b')), /duplicate loaded/)
  assert.throws(() => ledger.prepare(bad, f.manager.entities), /stale or sealed/)
  assert.deepEqual(f.current(ledger), ['a', 'b'])
  const stale = {},
    current = {}
  ledger.stage(stale, move('a'))
  ledger.stage(current, move('b'))
  f.commit(ledger, current)
  assert.throws(() => ledger.prepare(stale, f.manager.entities), /stale or sealed/)
  ledger.discard(stale)
  assert.deepEqual(f.current(ledger), ['a', 'b'])
})

test('component, prototype, registry, map and pooled allocation replacements fail closed', async () => {
  for (const kind of [
    'base',
    'tokens',
    'generic',
    'prototype',
    'prototype-base',
    'map',
    'manager',
    'source',
    'pool',
  ] as const) {
    const f = await fixture(),
      a = await f.create('a'),
      ledger = f.boot([insert('a')])
    if (kind === 'base') a.base = { ...a.base }
    if (kind === 'tokens') a.components = [...a.components]
    if (kind === 'generic') a.generic = { ...a.generic }
    if (kind === 'prototype') f.manager.prototypes.set('1014', { ...f.manager.prototypes.get('1014') })
    if (kind === 'prototype-base') {
      const prototype = f.manager.prototypes.get('1014')
      prototype.base = { ...prototype.base }
    }
    if (kind === 'map') f.maps.set('owned', { ...f.map })
    if (kind === 'manager') a.manager = { ...f.manager }
    if (kind === 'source') f.objects.set('a', { ...f.objects.get('a')! })
    if (kind === 'pool') {
      f.manager.removeEntity(a)
      const reused = await f.create('a')
      assert.equal(reused === a, true, 'fixture exercises pooled entity reuse')
    }
    assert.throws(
      () => ledger.validateCurrent(),
      /allocation|world map|entity registry|canonical|resolved entity/,
      kind,
    )
  }
  const f = await fixture()
  await f.create('a')
  const ledger = f.boot([insert('a')]),
    token = {}
  ledger.stage(token, move('a'))
  const transaction = ledger.prepare(token, f.manager.entities)
  f.manager.entities = new Map(f.manager.entities)
  assert.throws(() => transaction.preflight(false), /baseline entity registry changed/)
})

test('held/unlinked identities cannot rebind after a successful unlink transaction', async () => {
  const f = await fixture(),
    a = await f.create('a'),
    ledger = f.boot([insert('a')]),
    token = {}
  ledger.stage(token, { kind: 'loaded-unlink', id: 'a' })
  f.commit(ledger, token)
  f.manager.removeEntity(a)
  await f.create('a')
  assert.throws(() => ledger.stage({}, insert('a')), /allocation.*changed|rebound/)
})

test('snapshot restore installs saved physical order directly instead of replaying Wall/Portal splices', async () => {
  const f = await fixture()
  await f.create('portal', 1)
  await f.create('wall', 0)
  await f.create('ordinary', 14)
  // A saved bucket is a linked-list snapshot, not a new insertion history.
  const ledger = f.boot([insert('wall'), insert('portal'), insert('ordinary'), attach('wall'), attach('portal')]),
    snapshot = ledger.snapshot()
  const replacement = structuredClone(snapshot)
  replacement.loaded[0].ids = ['portal', 'ordinary', 'wall']
  replacement.find[0].ids = ['wall', 'portal']
  const transaction = ledger.prepareRestore(replacement, f.manager.entities)
  transaction.preflight(false)
  transaction.apply()
  ledger.validateCurrent()
  assert.deepEqual(f.current(ledger), ['portal', 'ordinary', 'wall'])
  assert.deepEqual(ledger.findIds(sector()), ['wall', 'portal'])
  const frozen = ledger.snapshot()
  assert.equal(Object.isFrozen(frozen), true)
  assert.equal(Object.isFrozen(frozen.loaded), true)
  assert.equal(Object.isFrozen(frozen.loaded[0].ids), true)
  assert.equal(Object.isFrozen(frozen.loaded[0].tile.location), true)
  assert.throws(() => {
    ;(frozen.loaded[0].ids as string[]).push('forged')
  }, TypeError)
  replacement.loaded[0].ids.reverse()
  assert.deepEqual(f.current(ledger), ['portal', 'ordinary', 'wall'], 'restore owns detached IDs')
  transaction.preflight(true)
  transaction.rollback()
  assert.deepEqual(f.current(ledger), snapshot.loaded[0].ids)
})

test('restore rejects foreign identities, unknown/duplicate members, missing coverage and wrong final poses', async () => {
  for (const kind of [
    'identity',
    'profile',
    'coverage',
    'duplicate',
    'unknown',
    'tile',
    'find',
    'empty',
    'getter',
    'proxy',
  ] as const) {
    const f = await fixture()
    await f.create('a')
    const ledger = f.boot([insert('a'), attach('a')]),
      snapshot = structuredClone(ledger.snapshot())
    if (kind === 'identity') snapshot.identity = 'another-world'
    if (kind === 'profile') snapshot.profile = 'native-inferred'
    if (kind === 'coverage') snapshot.loadedSectors.pop()
    if (kind === 'duplicate') snapshot.loaded[0].ids.push('a')
    if (kind === 'unknown') snapshot.loaded[0].ids[0] = 'unknown'
    if (kind === 'tile') snapshot.loaded[0].tile = tile(11, 10)
    if (kind === 'find') snapshot.find[0].sector = sector(1)
    if (kind === 'empty') snapshot.loaded[0].ids = []
    if (kind === 'getter')
      Object.defineProperty(snapshot.loaded[0], 'ids', {
        get() {
          throw new Error('getter must not execute')
        },
      })
    const value =
      kind === 'proxy'
        ? new Proxy(snapshot, {
            get() {
              throw new Error('proxy must not execute')
            },
          })
        : snapshot
    assert.throws(
      () => ledger.prepareRestore(value, f.manager.entities),
      /snapshot|unresolved|data|physical|plain/,
      kind,
    )
    assert.deepEqual(f.current(ledger), ['a'])
  }
})

test('late failure rollback preserves loaded-vs-held tombstones, and disposal revokes all handles', async () => {
  const f = await fixture()
  await f.create('ground')
  await f.create('held')
  const ledger = f.boot([insert('ground'), attach('ground'), attach('held')]),
    token = {}
  f.overlay(token, 'ground', { flags: 1 })
  f.overlay(token, 'held', { flags: 1 })
  const transaction = ledger.prepare(token, f.manager.entities)
  transaction.preflight(false)
  f.objects.get('ground')!.flags = 1
  f.objects.get('held')!.flags = 1
  transaction.apply()
  assert.deepEqual(f.current(ledger, tile(), 3), [])
  assert.equal(ledger.membership('ground').loaded !== null, true)
  assert.equal(ledger.membership('held').loaded === null, true)
  transaction.preflight(true)
  transaction.rollback()
  f.objects.get('ground')!.flags = 0
  f.objects.get('held')!.flags = 0
  ledger.validateCurrent()
  assert.deepEqual(f.current(ledger), ['ground'])
  assert.deepEqual(ledger.findIds(sector()), ['held', 'ground'])
  const pending = {}
  ledger.stage(pending, move('ground'))
  const prepared = ledger.prepare(pending, f.manager.entities)
  ledger.dispose()
  ledger.dispose()
  assert.throws(prepared.apply, /disposed/)
  assert.throws(() => ledger.snapshot(), /disposed/)
  assert.throws(() => ledger.membership('ground'), /disposed/)
})
