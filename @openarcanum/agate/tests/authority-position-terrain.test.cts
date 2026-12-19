// SPDX-License-Identifier: GPL-3.0-or-later
// Owned SEC/MES bytes and real Manager/Prototype allocations. No event32,
// renderer, item-birth, movement-permission, all-object persistence or retail execution claim.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const owned =
  require('./fixtures/original-tile-scripts.cts') as import('./fixtures/original-tile-scripts.cts').OwnedOriginalTileScriptsFixtures
const sectors =
  require('@openarcanum/original-formats/maps/OriginalSector') as typeof import('@openarcanum/original-formats/maps/OriginalSector')
type Point = readonly [number, number]
const MAP = 'Owned position terrain',
  WET: Point = [135, 203],
  DRY: Point = [135, 202]
let api: any,
  nextWorld = 0
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalPositionTerrainContent';
    export {default as PositionTerrain} from './server/authority/AuthorityPositionTerrain';
    export * from './server/authority/OriginalGroundSources';
    export {default as Manager} from './shared/entity/Manager';
    export {default as Entity} from './shared/entity/Entity';
    export {effectiveWading} from './shared/entity/EntityTerrain';
    export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-position-terrain.ts',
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
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
function byteSources(mapId = MAP) {
  const ground = Buffer.alloc(16384)
  for (let index = 0; index < 4096; index++) ground.writeUInt32LE(0x180, index * 4)
  ground.writeUInt32LE(0x00400180, (7 * 64 + 11) * 4)
  const tail = Buffer.alloc(12)
  tail.writeUInt32LE(1)
  tail.writeUInt32LE(0xaa0000, 4)
  const bytes = Buffer.concat([Buffer.alloc(4), ground, tail]),
    names = Buffer.from('{0}{dry 5}\n{1}{wet/s 7}\n{100}{out 5}\n{200}{ind 5}\n{300}{inf 5}\n')
  const sector = { path: 'source/134217731.sec', sourceEntry: 'maps/owned/134217731.sec', sha256: hash(bytes) }
  const tileNames = { path: 'source/tilename.mes', sourceEntry: 'art/tile/tilename.mes', sha256: hash(names) }
  const files = new Map([
    [sector.path, bytes],
    [tileNames.path, names],
  ])
  const descriptor = {
    format: 'openarcanum-original-position-terrain',
    version: 1,
    profile: 'original-sec-tile-metadata-v1',
    sectors: [{ mapId, sector, tileNames }],
  }
  const reads: string[] = [],
    reader = {
      async readBytes(name: string) {
        reads.push(name)
        return files.get(name)
      },
    }
  return { files, descriptor, reader, reads, sector, tileNames }
}
function prototype(id: number, type: string, flags: string[] = []) {
  return {
    Base: { prototype: id, type, flags, location: [0, 0], offset: [0, 0] },
    ...(type === 'Pc' || type === 'Npc'
      ? { Critter: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0 } }
      : {}),
    ...(type === 'Npc' ? { Npc: { flags: [] } } : {}),
    Visual: { render: { flags: ['WaterWalking'] } },
  }
}
async function world(
  t: import('node:test').TestContext,
  settings: { mapId?: string; pcFlags?: string[]; npcFlags?: string[]; content?: any } = {},
) {
  const mapId = settings.mapId ?? MAP,
    bytes = byteSources(mapId),
    content = settings.content ?? (await api.loadOriginalPositionTerrainContent(bytes.descriptor, bytes.reader))
  const files = new Map<string, unknown>([
    ['pc.json', prototype(900001, 'Pc')],
    ['npc.json', prototype(900002, 'Npc')],
    ['item.json', prototype(900003, 'Generic')],
  ])
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(name: string) {
          return files.get(name)
        },
      },
    })
  await manager.loadPrototype('900001', 'pc.json')
  await manager.loadPrototype('900002', 'npc.json')
  await manager.loadPrototype('900003', 'item.json')
  const map: any = { id: mapId, entityManager: manager, engine: { events }, world: { events } },
    other: any = { id: 'Other', entityManager: manager, engine: { events }, world: { events } }
  const maps = new Map([
    [mapId, map],
    ['Other', other],
  ])
  api.bindAuthorityWorld(maps, map)
  const prefix = 'position:' + ++nextWorld + ':'
  const make = async (suffix: string, id: number, flags: readonly string[] = [], location: Point = WET) => {
    const entity = await manager.newEntity(prefix + suffix, {
      Base: { prototype: id, flags: [...flags], location: [...location] },
    })
    entity.sourcePath = suffix + '.json'
    entity.map = map
    return entity
  }
  const player = await make('pc', 900001, settings.pcFlags),
    npc = await make('npc', 900002, settings.npcFlags),
    item = await make('item', 900003)
  const options = { content, maps, manager, player },
    service = new api.PositionTerrain(options)
  t.after(() => {
    service.dispose()
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
  })
  return {
    bytes,
    content,
    files,
    events,
    manager,
    map,
    other,
    maps,
    player,
    npc,
    item,
    options,
    service,
    make,
    move(entity: any, location: Point, destination = map) {
      entity.base.location.set([...location])
      entity.map = destination
    },
  }
}
const flags = (actor: any) => [...actor.base.flags] as string[]

test('complete-sector content keeps native axes, byte provenance, immutable witnesses and read-only source snapshots', async () => {
  const f = byteSources(),
    content = await api.loadOriginalPositionTerrainContent(f.descriptor, f.reader)
  api.assertOriginalPositionTerrainContent(content)
  assert.equal(content.version, 1)
  assert.equal(content.profile, 'original-sec-tile-metadata-v1')
  assert.equal(content.sectors.length, 1)
  assert.deepEqual(content.sectors[0].sector, { x: 3, y: 2 })
  const wet = content.terrainAt(MAP, WET),
    dry = content.terrainAt(MAP, DRY),
    identity = content.identity
  assert.deepEqual([wet.tileIndex, wet.rawId, wet.metadata, wet.wading, dry.wading], [459, 0x00400180, 2, true, false])
  assert.equal(wet.sectorSha256, f.sector.sha256)
  assert.equal(wet.tileNamesSha256, f.tileNames.sha256)
  assert.equal(wet.groundSpan.offset, 4 + 459 * 4)
  for (const value of [
    content,
    content.sectors,
    content.sectors[0],
    content.sectors[0].sector,
    wet,
    wet.location,
    wet.groundSpan,
  ])
    assert.equal(Object.isFrozen(value), true)
  f.files.get(f.sector.path)!.fill(0)
  f.files.get(f.tileNames.path)!.fill(0)
  assert.equal(content.terrainAt(MAP, WET).wading, true)
  assert.equal(content.identity, identity)
  assert.throws(() => content.terrainAt(MAP, [203, 135]), /no captured terrain sector/)
  assert.throws(() => content.terrainAt('Other', WET), /no captured terrain sector/)
  assert.throws(() => api.assertOriginalPositionTerrainContent({ ...content }), /uncaptured/)
})

test('position content admits only the new exact whole-sector rule, including hash and duplicate coverage checks', async () => {
  const f = byteSources()
  assert.equal(await api.loadOriginalPositionTerrainContent(null, f.reader), null)
  assert.equal(await api.loadOriginalPositionTerrainContent(undefined, f.reader), null)
  for (const value of [
    { ...f.descriptor, version: 2 },
    { ...f.descriptor, format: 'openarcanum-original-item-birth-terrain' },
    { ...f.descriptor, tiles: [] },
    { ...f.descriptor, sectors: [] },
    { ...f.descriptor, sectors: [{ ...f.descriptor.sectors[0], location: WET }] },
  ]) {
    await assert.rejects(api.loadOriginalPositionTerrainContent(value, f.reader), /Original position terrain/)
  }
  await assert.rejects(
    api.loadOriginalPositionTerrainContent(
      { ...f.descriptor, sectors: [...f.descriptor.sectors, ...f.descriptor.sectors] },
      f.reader,
    ),
    /duplicate or conflicting/,
  )
  const bad = structuredClone(f.descriptor)
  bad.sectors[0]!.sector.sha256 = '0'.repeat(64)
  await assert.rejects(api.loadOriginalPositionTerrainContent(bad, f.reader), /hash differs/)
})

test('descriptor snapshot rejects reached accessors and proxies without invoking them', async () => {
  const f = byteSources()
  let called = 0
  const field = { ...f.descriptor }
  Object.defineProperty(field, 'profile', {
    get() {
      called++
      return f.descriptor.profile
    },
  })
  const entries = [...f.descriptor.sectors]
  Object.defineProperty(entries, '0', {
    get() {
      called++
      entries.length = 0
      return f.descriptor.sectors[0]
    },
  })
  const nested = { ...f.descriptor.sectors[0]!.sector }
  Object.defineProperty(nested, 'sha256', {
    get() {
      called++
      return f.sector.sha256
    },
  })
  const proxied = new Proxy(f.descriptor.sectors, {
    get() {
      called++
      throw Error('unreachable')
    },
  })
  for (const value of [
    field,
    { ...f.descriptor, sectors: entries },
    { ...f.descriptor, sectors: [{ ...f.descriptor.sectors[0], sector: nested }] },
    { ...f.descriptor, sectors: proxied },
  ]) {
    await assert.rejects(api.loadOriginalPositionTerrainContent(value, f.reader), /data|plain/)
  }
  assert.equal(called, 0)
  assert.equal(f.reads.length, 0)
})

test('declaration mutations during source awaits cannot change the captured identity or coverage', async () => {
  const f = byteSources(),
    clean = await api.loadOriginalPositionTerrainContent(f.descriptor, f.reader)
  const content = await api.loadOriginalPositionTerrainContent(f.descriptor, {
    async readBytes(name: string) {
      f.descriptor.profile = 'late mutation'
      f.descriptor.sectors[0]!.mapId = 'late map'
      return f.files.get(name)
    },
  })
  assert.equal(content.identity, clean.identity)
  assert.equal(content.terrainAt(MAP, WET).wading, true)
  assert.throws(() => content.terrainAt('late map', WET), /no captured terrain sector/)
})

test('real PC refresh changes effective Wading and restores exact override absence without mutating source flags', async t => {
  const f = await world(t, { pcFlags: ['Flat', 'Invulnerable'] }),
    before = flags(f.player),
    componentFlags = f.player.base.flags
  const tx = f.service.prepareRefresh(f.player, WET)
  assert.equal(tx.changed, true)
  assert.deepEqual(flags(f.player), before)
  tx.apply()
  assert.deepEqual(flags(f.player), before)
  assert.equal(api.effectiveWading(f.player), true)
  assert.equal(f.player.terrainWading, true)
  assert.equal(f.player.base.flags === componentFlags, true)
  assert.equal(f.player.base.flags.has('Dynamic'), false)
  assert.deepEqual([...f.player.visual.render.flags], ['WaterWalking'])
  assert.deepEqual([...f.manager.prototypes.get('900001').base.flags], [])
  tx.preflightRollback()
  tx.rollback()
  assert.deepEqual(flags(f.player), before)
  assert.equal(api.effectiveWading(f.player), false)
  assert.equal(Object.hasOwn(f.player, 'terrainWading'), false)
  assert.throws(() => tx.apply(), /not pending/)
  f.move(f.player, DRY)
  f.player.base.flags.set(['Flat', 'Wading', 'Invulnerable'])
  const dry = f.service.prepareRefresh(f.player, DRY)
  dry.apply()
  assert.deepEqual(flags(f.player), ['Flat', 'Wading', 'Invulnerable'])
  assert.equal(api.effectiveWading(f.player), false)
  dry.rollback()
  assert.deepEqual(flags(f.player), ['Flat', 'Wading', 'Invulnerable'])
  assert.equal(api.effectiveWading(f.player), true)
  assert.equal(Object.hasOwn(f.player, 'terrainWading'), false)
})

test('NPC refresh preserves existing Dynamic and ignores a Visual water-walking flag', async t => {
  const f = await world(t, { npcFlags: ['Dynamic', 'Flat'] })
  const wet = f.service.prepareRefresh(f.npc, WET)
  wet.apply()
  assert.deepEqual(flags(f.npc), ['Dynamic', 'Flat'])
  assert.equal(api.effectiveWading(f.npc), true)
  f.move(f.npc, DRY)
  const dry = f.service.prepareRefresh(f.npc, DRY)
  dry.apply()
  assert.deepEqual(flags(f.npc), ['Dynamic', 'Flat'])
  assert.equal(api.effectiveWading(f.npc), false)
  assert.deepEqual([...f.npc.visual.render.flags], ['WaterWalking'])
})

test('all sixteen noncritter native types refresh wet then dry through real Base/prototype allocations', async t => {
  const f = await world(t)
  const types = [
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
    'Keyring',
    'Written',
    'Generic',
    'Trap',
  ]
  for (const [index, type] of types.entries()) {
    const id = 900100 + index,
      file = `noncritter-${type}.json`
    f.files.set(file, prototype(id, type))
    await f.manager.loadPrototype(String(id), file)
    const entity = await f.make(type, id, ['Inventory', 'Off', 'Destroyed', 'Dynamic', 'WaterWalking'])
    assert.equal(entity.critter === undefined, true, type)
    const before = flags(entity),
      flagObject = entity.base.flags,
      loaded = f.manager.prototypes.get(String(id))
    const wet = f.service.prepareRefresh(entity, WET)
    assert.equal(wet.changed, true, type)
    wet.apply()
    assert.equal(api.effectiveWading(entity), true, type)
    assert.deepEqual(flags(entity), before)
    assert.equal(entity.base.flags === flagObject, true)
    assert.equal(f.manager.prototypes.get(String(id)) === loaded, true)
    assert.deepEqual([...loaded.base.flags], [])
    f.move(entity, DRY)
    const dry = f.service.prepareRefresh(entity, DRY)
    dry.apply()
    assert.equal(api.effectiveWading(entity), false, type)
    assert.deepEqual(flags(entity), before)
    dry.preflightRollback()
    dry.rollback()
    assert.equal(api.effectiveWading(entity), true, type)
  }
})

test('noncritter DisallowWading preserves source and instance bits without querying an uncovered sector', async t => {
  const f = await world(t),
    entity = f.item
  f.move(entity, [0, 0], f.other)
  for (const source of [['DisallowWading', 'Wading'], ['DisallowWading']]) {
    entity.base.flags.set(source)
    const before = flags(entity),
      tx = f.service.prepareRefresh(entity, [0, 0])
    assert.equal(tx.changed, false)
    tx.apply()
    tx.rollback()
    assert.deepEqual(flags(entity), before)
    assert.equal(Object.hasOwn(entity, 'terrainWading'), false)
  }
  Object.defineProperty(entity, 'terrainWading', { value: true, writable: true, configurable: true, enumerable: false })
  const before = Object.getOwnPropertyDescriptor(entity, 'terrainWading'),
    tx = f.service.prepareRefresh(entity, [0, 0])
  tx.apply()
  tx.preflightRollback()
  tx.rollback()
  assert.deepEqual(Object.getOwnPropertyDescriptor(entity, 'terrainWading'), before)
  entity.base.flags.remove('DisallowWading')
  assert.throws(() => f.service.prepareRefresh(entity, [0, 0]), /no captured terrain sector/)
})

test('noncritter participants reject source Base flags, component prototypes, native type and canonical prototype changes', async t => {
  const f = await world(t),
    entity = f.item,
    base = entity.base,
    sourcePrototype = base._prototype,
    prototype = f.manager.prototypes.get('900003')
  const flagsChanged = f.service.prepareRefresh(entity, WET)
  base.flags.add('Off')
  assert.throws(() => flagsChanged.apply(), /source Base flags were superseded/)
  base.flags.remove('Off')
  const componentChanged = f.service.prepareRefresh(entity, WET)
  base._prototype = { ...sourcePrototype }
  assert.throws(() => componentChanged.apply(), /superseded/)
  base._prototype = sourcePrototype
  const prototypeChanged = f.service.prepareRefresh(entity, WET)
  f.manager.prototypes.set('900003', f.manager.prototypes.get('900002'))
  assert.throws(() => prototypeChanged.apply(), /superseded/)
  assert.throws(() => f.service.prepareRefresh(entity, WET), /canonical Base and prototype/)
  f.manager.prototypes.set('900003', prototype)
  base.type = 'NotNative'
  assert.throws(() => f.service.prepareRefresh(entity, WET), /native Entity type/)
  base.type = 'Generic'
  assert.equal(Object.hasOwn(entity, 'terrainWading'), false)
  const missingCritter = f.npc.critter
  f.npc.critter = undefined
  assert.throws(() => f.service.prepareRefresh(f.npc, WET), /Critter component required/)
  f.npc.critter = missingCritter
})

test('noncritter pooled ABA cannot revive a prepared participant even when the old Base aliases are restored', async t => {
  const f = await world(t),
    original = f.item,
    id = original.id,
    base = original.base,
    pose = base.location,
    flagObject = base.flags
  const basePrototype = base._prototype,
    pending = f.service.prepareRefresh(original, WET),
    lease = f.manager.captureEntityAllocation(original)
  const aliases = {
    base: Object.getOwnPropertyDescriptor(original, 'base'),
    location: Object.getOwnPropertyDescriptor(base, 'location'),
    flags: Object.getOwnPropertyDescriptor(base, 'flags'),
    prototype: Object.getOwnPropertyDescriptor(base, '_prototype'),
  }
  assert.equal(
    Object.values(aliases).every(value => !!value && Object.hasOwn(value, 'value')),
    true,
    'the captured aliases are own data properties',
  )
  f.manager.removeEntity(original)
  const replacement = await f.manager.newEntity(id, { Base: { prototype: 900003, location: [...WET], flags: [] } })
  replacement.sourcePath = 'item.json'
  replacement.map = f.map
  assert.equal(replacement === original, true, 'the actual Entity pool reuses its released object')
  // Ordinary component setters deliberately copy/wrap vector and Flags input.
  // Define the captured own descriptors instead: no defineProperty proxy trap
  // exists, so this restores exact prior identities and isolates the ABA lease.
  Object.defineProperty(replacement, 'base', aliases.base!)
  Object.defineProperty(base, 'location', aliases.location!)
  Object.defineProperty(base, 'flags', aliases.flags!)
  Object.defineProperty(base, '_prototype', aliases.prototype!)
  assert.equal(replacement.base === base, true, 'Base alias restored')
  assert.equal(base.location === pose, true, 'LOCATION alias restored')
  assert.equal(base.flags === flagObject, true, 'Flags alias restored')
  assert.equal(base._prototype === basePrototype, true, 'component prototype alias restored')
  assert.equal(lease.isCurrent(), false)
  assert.equal(f.manager.captureEntityAllocation(replacement).isCurrent(), true)
  assert.throws(() => pending.apply(), /superseded/)
  assert.equal(Object.hasOwn(replacement, 'terrainWading'), false)
})

test('DisallowWading skips missing map and sector lookup and preserves both source and overridden effective states', async t => {
  const f = await world(t)
  for (const initial of [
    ['DisallowWading', 'Wading', 'Flat'],
    ['Flat', 'DisallowWading'],
  ]) {
    f.player.base.flags.set(initial)
    f.move(f.player, [0, 0], f.other)
    const tx = f.service.prepareRefresh(f.player, [0, 0])
    assert.equal(tx.changed, false)
    tx.apply()
    tx.rollback()
    assert.deepEqual(flags(f.player), initial)
  }
  f.player.terrainWading = true
  const overridden = f.service.prepareRefresh(f.player, [0, 0])
  assert.equal(overridden.changed, false)
  overridden.apply()
  overridden.rollback()
  assert.equal(api.effectiveWading(f.player), true)
  assert.equal(f.player.terrainWading, true)
  delete f.player.terrainWading
  f.player.base.flags.remove('DisallowWading')
  assert.throws(() => f.service.prepareRefresh(f.player, [0, 0]), /no captured terrain sector/)
  f.move(f.player, [0, 0])
  assert.throws(() => f.service.prepareRefresh(f.player, [0, 0]), /no captured terrain sector/)
})

test('unchanged wet and dry results are guarded no-op participants rather than fabricated changes', async t => {
  const f = await world(t, { pcFlags: ['Wading', 'Flat'] })
  const wet = f.service.prepareRefresh(f.player, WET)
  assert.equal(wet.changed, false)
  wet.apply()
  wet.rollback()
  assert.deepEqual(flags(f.player), ['Wading', 'Flat'])
  assert.equal(Object.hasOwn(f.player, 'terrainWading'), false)
  f.player.base.flags.remove('Wading')
  f.move(f.player, DRY)
  const dry = f.service.prepareRefresh(f.player, DRY)
  assert.equal(dry.changed, false)
  dry.apply()
  dry.rollback()
  assert.deepEqual(flags(f.player), ['Flat'])
  assert.equal(Object.hasOwn(f.player, 'terrainWading'), false)
})

test('late fault rollback restores a prior override descriptor without mutating source flags, prototype or terrain', async t => {
  const f = await world(t, { pcFlags: ['Flat', 'Wading', 'Invulnerable'] }),
    original = flags(f.player),
    identity = f.content.identity
  Object.defineProperty(f.player, 'terrainWading', {
    value: true,
    writable: true,
    configurable: true,
    enumerable: false,
  })
  const descriptor = Object.getOwnPropertyDescriptor(f.player, 'terrainWading')
  f.move(f.player, DRY)
  const tx = f.service.prepareRefresh(f.player, DRY)
  assert.throws(() => {
    try {
      tx.apply()
      throw Error('owned late fault')
    } catch (error) {
      tx.preflightRollback()
      tx.rollback()
      throw error
    }
  }, /owned late fault/)
  assert.deepEqual(flags(f.player), original)
  assert.deepEqual([...f.manager.prototypes.get('900001').base.flags], [])
  assert.deepEqual(Object.getOwnPropertyDescriptor(f.player, 'terrainWading'), descriptor)
  assert.equal(api.effectiveWading(f.player), true)
  assert.equal(f.content.identity, identity)
  assert.equal(f.content.terrainAt(MAP, WET).wading, true)
})

test('prepared participants reject later flags, pose and same-allocation refresh supersession', async t => {
  const f = await world(t),
    first = f.service.prepareRefresh(f.npc, WET),
    stale = f.service.prepareRefresh(f.npc, WET)
  first.apply()
  assert.throws(() => stale.apply(), /superseded/)
  f.npc.terrainWading = false
  assert.throws(() => first.preflightRollback(), /superseded/)
  assert.throws(() => first.rollback(), /superseded/)
  assert.equal(api.effectiveWading(f.npc), false)
  assert.deepEqual(flags(f.npc), [])
  const moved = f.service.prepareRefresh(f.player, WET)
  f.move(f.player, DRY)
  assert.throws(() => moved.apply(), /pose|superseded/)
  assert.equal(api.effectiveWading(f.player), false)
  f.move(f.player, WET)
  const sourceChanged = f.service.prepareRefresh(f.player, WET)
  f.player.base.flags.add('Off')
  assert.throws(() => sourceChanged.apply(), /source Base flags were superseded/)
  assert.equal(Object.hasOwn(f.player, 'terrainWading'), false)
})

test('foreign worlds and map facades cannot refresh another allocation with the same metadata', async t => {
  const a = await world(t),
    b = await world(t)
  assert.equal(a.content.identity, b.content.identity)
  assert.notEqual(a.player.id, b.player.id)
  assert.throws(() => a.service.prepareRefresh(b.player, WET), /not registered/)
  const facade = { ...a.map },
    maps = new Map(a.maps)
  maps.set(MAP, facade)
  assert.throws(() => new api.PositionTerrain({ ...a.options, maps }), /another map registry/)
  assert.throws(() => new api.PositionTerrain({ ...a.options, content: { ...a.content } }), /uncaptured/)
  const tx = a.service.prepareRefresh(a.npc, WET),
    original = a.map.id
  a.map.id = 'renamed'
  assert.throws(() => tx.apply(), /map registry/)
  a.map.id = original
})

test('allocation leases reject pooled re-registration and disposed services reject pending and future work', async t => {
  const f = await world(t),
    old = f.npc,
    id = old.id,
    tx = f.service.prepareRefresh(old, WET)
  f.manager.removeEntity(old)
  const replacement = await f.manager.newEntity(id, { Base: { prototype: 900002, location: [...WET], flags: [] } })
  replacement.sourcePath = 'npc.json'
  replacement.map = f.map
  assert.equal(f.manager.entities.get(id) === replacement, true)
  assert.throws(() => tx.apply(), /superseded/)
  const pending = f.service.prepareRefresh(f.player, WET)
  f.service.dispose()
  f.service.dispose()
  assert.throws(() => pending.apply(), /disposed/)
  assert.throws(() => f.service.prepareRefresh(f.player, WET), /disposed/)
})

test('captured location rejects getters, proxies and stale component prototypes without reading untrusted coordinates', async t => {
  const f = await world(t)
  let calls = 0
  const getter = [...WET]
  Object.defineProperty(getter, '0', {
    get() {
      calls++
      return WET[0]
    },
  })
  const proxy = new Proxy([...WET], {
    get() {
      calls++
      throw Error('unreachable')
    },
  })
  for (const location of [getter, proxy, [WET[0]], [-1, WET[1]], [WET[0], 1.5]])
    assert.throws(() => f.service.prepareRefresh(f.player, location), /location/)
  assert.equal(calls, 0)
  const tx = f.service.prepareRefresh(f.npc, WET),
    previous = f.npc.base._prototype
  f.npc.base._prototype = { ...previous }
  assert.throws(() => tx.apply(), /superseded/)
  f.npc.base._prototype = previous
  Object.defineProperty(f.npc, 'terrainWading', {
    get() {
      calls++
      return false
    },
    configurable: true,
  })
  assert.throws(() => f.service.prepareRefresh(f.npc, WET), /own instance Wading data/)
  assert.equal(calls, 0)
  Object.defineProperty(f.npc, 'terrainWading', { value: false, writable: false, configurable: true })
  assert.throws(() => f.service.prepareRefresh(f.npc, WET), /not reversibly writable/)
  delete f.npc.terrainWading
})

async function sourceWorld(t: import('node:test').TestContext) {
  const source = owned.createOriginalSectorScriptsFixture(),
    files = source.dataFiles,
    events = new EventEmitter()
  files.set('pc.json', Buffer.from(JSON.stringify(prototype(900001, 'Pc'))))
  const manager = new api.Manager({
    options: { headless: true },
    events,
    assetLoader: {
      async loadJsonFile(name: string) {
        const value = files.get(name)
        return value && JSON.parse(value.toString())
      },
    },
  })
  for (const row of source.output.entities.prototypes)
    await manager.loadPrototype(String(row.document.Base.prototype), row.relativePath)
  await manager.loadPrototype('900001', 'pc.json')
  const map: any = { id: owned.MAP, entityManager: manager, engine: { events }, world: { events } },
    maps = new Map([[owned.MAP, map]])
  api.bindAuthorityWorld(maps, map)
  const world: any[] = []
  for (const [index, row] of source.output.entities.entities.entries()) {
    const entity = await manager.newEntity(
      'source:' + ++nextWorld + ':' + index,
      JSON.parse(files.get(row.relativePath)!.toString()),
    )
    entity.sourcePath = row.relativePath
    entity.map = map
    world.push({ entity, role: 'source' })
  }
  const player = await manager.newEntity('player:' + ++nextWorld, {
    Base: { prototype: 900001, location: [133, 259], flags: [] },
  })
  player.map = map
  player.sourcePath = 'pc.json'
  world.push({ entity: player, role: 'controlled-prototype' })
  const sources = await api.loadOriginalGroundSources(source.descriptor, {
    world: () => world,
    region: () => source.census.loadedSectorRegion,
    async readBytes(name: string) {
      return files.get(name)
    },
    async readJson(name: string) {
      const value = files.get(name)
      return value && JSON.parse(value.toString())
    },
    async listFiles() {
      return source.references.filter(row => row.path.endsWith('.mob')).map(row => row.path)
    },
  })
  const names = Buffer.from('{0}{owned 5}\n{100}{out 5}\n{200}{ind 5}\n{300}{inf 5}\n'),
    namesRef = { path: 'source/names.mes', sourceEntry: 'art/tile/tilename.mes', sha256: hash(names) }
  files.set(namesRef.path, names)
  const descriptor = {
    format: 'openarcanum-original-position-terrain',
    version: 1,
    profile: 'original-sec-tile-metadata-v1',
    sectors: source.sectorSources.map(sector => ({
      mapId: owned.MAP,
      sector: source.references.find(row => row.sourceEntry === sector.sourceEntry)!,
      tileNames: namesRef,
    })),
  }
  const reader = {
      async readBytes(name: string) {
        return files.get(name)
      },
    },
    content = await api.loadOriginalPositionTerrainContent(descriptor, reader)
  const options = { content, sources, maps, manager, player },
    service = new api.PositionTerrain(options)
  t.after(() => {
    service.dispose()
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
  })
  return { source, files, sources, descriptor, reader, content, options, service, player, manager }
}

test('optional Sources binds every SEC entry and hash to the exact admitted initial world', async t => {
  const f = await sourceWorld(t),
    tx = f.service.prepareRefresh(f.player, [133, 259])
  tx.apply()
  tx.rollback()
  const b = await sourceWorld(t)
  assert.throws(() => new api.PositionTerrain({ ...f.options, sources: b.sources }), /source world allocations/)
  assert.throws(() => new api.PositionTerrain({ ...f.options, sources: { ...f.sources } }), /uncaptured/)
  const renamed = structuredClone(f.descriptor)
  renamed.sectors[0]!.sector.sourceEntry = renamed.sectors[0]!.sector.sourceEntry.replace('Owned/', 'renamed/')
  const renamedContent = await api.loadOriginalPositionTerrainContent(renamed, f.reader)
  assert.throws(() => new api.PositionTerrain({ ...f.options, content: renamedContent }), /SEC coverage differs/)
  const omitted = { ...f.descriptor, sectors: f.descriptor.sectors.slice(0, 1) },
    partial = await api.loadOriginalPositionTerrainContent(omitted, f.reader)
  assert.throws(() => new api.PositionTerrain({ ...f.options, content: partial }), /SEC coverage differs/)
  const newFile = 'source/changed.sec',
    bytes = Buffer.from(f.files.get(f.descriptor.sectors[0]!.sector.path)!)
  const parsed = sectors.parseOriginalSector(bytes, f.descriptor.sectors[0]!.sector.sourceEntry)
  bytes[parsed.spans.sectorScript!.offset] ^= 1 // Valid header change, same ground metadata.
  const altered = structuredClone(f.descriptor)
  altered.sectors[0]!.sector = { ...altered.sectors[0]!.sector, path: newFile, sha256: hash(bytes) }
  f.files.set(newFile, bytes)
  assert.notEqual(altered.sectors[0]!.sector.sha256, f.descriptor.sectors[0]!.sector.sha256)
  const changed = await api.loadOriginalPositionTerrainContent(altered, f.reader)
  assert.throws(() => new api.PositionTerrain({ ...f.options, content: changed }), /SEC coverage differs/)
})
