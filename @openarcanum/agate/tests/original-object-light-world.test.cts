// SPDX-License-Identifier: GPL-3.0-or-later
// Owned byte suppliers plus real Manager allocations and map/sector methods.
// This is initial modern world admission, not native bootstrap history.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const { createOriginalObjectLightsFixture } =
  require('./fixtures/original-object-lights.cts') as import('./fixtures/original-object-lights.cts').OwnedOriginalObjectLightsFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalObjectLightWorld';
    export * from './server/authority/OriginalObjectLightContent';
    export {default as Manager} from './shared/entity/Manager';
    export {default as GameMap} from './shared/map/GameMap';
    export {default as Sector} from './shared/map/Sector';
    export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-object-light-world.ts',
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
  compiled.filename = __filename
  compiled.paths = module.paths
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
interface Resources {
  manager: any
}
function cleanup(cell: { current: Resources | null }) {
  return () => {
    const current = cell.current
    cell.current = null
    if (current)
      for (const entity of [...current.manager.entities.values()] as any[]) current.manager.removeEntity(entity)
  }
}
async function world(
  t: import('node:test').TestContext,
  options: { twoMaps?: boolean; descriptor?: (source: any) => void } = {},
) {
  const source = createOriginalObjectLightsFixture({ twoMaps: options.twoMaps }),
    initialOwners = structuredClone(source.descriptor.owners)
  options.descriptor?.(source)
  const content = await api.loadOriginalObjectLightContent(source.descriptor, source.reader)
  const events = new EventEmitter(),
    gameEngine: any = {
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(name: string) {
          const bytes = source.dataFiles.get(name)
          return bytes ? JSON.parse(bytes.toString()) : null
        },
      },
    }
  const manager = new api.Manager(gameEngine),
    cell = { current: { manager } as Resources | null },
    dispose = cleanup(cell)
  t.after(dispose)
  for (const row of source.descriptor.prototypes) {
    const document = JSON.parse(source.dataFiles.get(row.converted.path)!.toString())
    await manager.loadPrototype(String(document.Base.prototype), row.converted.path)
  }
  const gameWorld = { gameEngine, entityManager: manager, events },
    maps = new Map<string, any>()
  for (const mapId of source.mapIds) {
    const map = new api.GameMap(gameWorld, mapId),
      document = JSON.parse(source.dataFiles.get(mapId + '/Map.json')!.toString())
    map.width = document.width
    map.height = document.height
    map.loadedSectorRegion = document.loadedSectorRegion
    map.lighting = document.lighting
    const sector = new api.Sector(map),
      converted = JSON.parse(source.dataFiles.get(mapId + '/Sector/0/0/Sector.json')!.toString())
    sector.x = 0
    sector.y = 0
    sector.id = api.Sector.makeId(0, 0)
    sector.tiles = Array.from({ length: 64 }, (_, y) => Array.from({ length: 64 }, (_, x) => converted.tiles[x]?.[y]))
    sector.lights = converted.lights
    sector.roofs = converted.roofs
    sector.entities = new Map()
    map.sectors.add(sector)
    maps.set(mapId, map)
  }
  const first = maps.get(source.mapIds[0]!),
    scope = api.bindAuthorityWorld(maps, first)
  const controlled = initialOwners.find((row: any) => row.kind === 'controlled-prototype')!
  const player = await manager.newEntity(
    'controlled-pc',
    JSON.parse(source.dataFiles.get(controlled.converted.path)!.toString()),
  )
  player.sourcePath = controlled.sourcePath
  player.map = first
  for (const row of initialOwners)
    if (row.kind === 'source') {
      const entity = await manager.newEntity(
        row.sourcePath,
        JSON.parse(source.dataFiles.get(row.converted.path)!.toString()),
      )
      entity.sourcePath = row.sourcePath
      entity.map = maps.get(row.mapId)
    }
  const admit = (candidate = content) => api.assertOriginalObjectLightWorld(candidate, manager, maps, player)
  return {
    source,
    content,
    manager,
    maps,
    first,
    player,
    scope,
    admit,
    dispose,
    async reload() {
      return api.loadOriginalObjectLightContent(source.descriptor, source.reader)
    },
  }
}

test('complete two-map owners and static SEC closure return only a frozen seed and ambient pair', async t => {
  const f = await world(t, { twoMaps: true }),
    result = f.admit()
  assert.deepEqual(result, { controlledSourcePath: '16086.json', ambient: { indoor: 0x181818, outdoor: 0x181818 } })
  assert.equal(f.content.summary.staticLights, 2)
  assert.equal(f.manager.entities.size, 4)
  assert.equal(Object.isFrozen(result) && Object.isFrozen(result.ambient), true)
  assert.deepEqual(Object.keys(result).sort(), ['ambient', 'controlledSourcePath'])
  assert.equal(f.player.light == null, true, 'coverage proof creates no light nodes')
})
test('a static-only loaded map still requires its complete SEC supplier', async t => {
  const f = await world(t, {
    twoMaps: true,
    descriptor(source) {
      const second = source.mapIds[1]
      source.descriptor.owners = source.descriptor.owners.filter((row: any) => row.mapId !== second)
      source.descriptor.sectors = source.descriptor.sectors.filter((row: any) => row.mapId !== second)
    },
  })
  const second = f.source.mapIds[1]!
  for (const entity of [...f.manager.entities.values()] as any[])
    if (entity.map.id === second) f.manager.removeEntity(entity)
  assert.throws(() => f.admit(), /source SEC is missing/)
})
test('catalog source owners cannot omit a live unlit allocation or bind a template as that allocation', async t => {
  const f = await world(t),
    raw = JSON.parse(f.source.dataFiles.get(f.source.doorId)!.toString())
  const unknown = await f.manager.newEntity('unlisted', raw)
  unknown.sourcePath = 'unlisted/door.json'
  unknown.map = f.first
  assert.throws(() => f.admit(), /complete initial owner union/)
  f.manager.removeEntity(unknown)
  const row: any = f.source.descriptor.owners.find((row: any) => row.sourcePath === f.source.doorId)!
  row.kind = 'template'
  row.source = { kind: 'prototype', prototypeId: f.source.prototypes.door.record.prototype }
  const document = f.source.prototypeDocuments.door
  row.converted = f.source.put(row.converted.path, document)
  const templateContent = await f.reload()
  assert.throws(
    () => f.admit(templateContent),
    /complete initial owner union/,
    'a dormant template cannot cover a live source owner',
  )
})
test('missing and same-sized substituted initial source owners fail rather than rebind by loose IDs', async t => {
  const f = await world(t),
    entity = f.manager.entities.get(f.source.doorId)
  f.manager.removeEntity(entity)
  assert.throws(() => f.admit(), /complete initial owner union/)
  const replacement = await f.manager.newEntity(
    f.source.doorId,
    JSON.parse(f.source.dataFiles.get(f.source.doorId)!.toString()),
  )
  replacement.sourcePath = 'other/door.json'
  replacement.map = f.first
  assert.throws(() => f.admit(), /missing or differs/)
})
test('templates are dormant metadata and do not demand a live entity', async t => {
  const f = await world(t, {
    descriptor(source) {
      const filename = 'Templates/door.json',
        converted = source.put(filename, source.prototypeDocuments.door)
      source.descriptor.owners.push({
        mapId: source.mapIds[0],
        sourcePath: filename,
        kind: 'template',
        source: { kind: 'prototype', prototypeId: source.prototypes.door.record.prototype },
        converted,
      })
    },
  })
  assert.equal(f.content.summary.templates, 1)
  assert.equal(f.manager.entities.size, 3)
  assert.equal(f.admit().controlledSourcePath, '16086.json')
})
test('exactly one controlled PC seed is mandatory and it must match the current canonical prototype', async t => {
  const f = await world(t),
    controlled: any = f.source.descriptor.owners.find((row: any) => row.kind === 'controlled-prototype')!
  f.player.base.prototype = f.source.prototypes.npc.record.prototype
  assert.throws(() => f.admit(), /exactly one matching controlled PC seed/)
  f.player.base.prototype = f.source.prototypes.pc.record.prototype
  controlled.kind = 'template'
  const missing = await f.reload()
  assert.throws(() => f.admit(missing), /exactly one matching controlled PC seed/)
  controlled.kind = 'controlled-prototype'
  f.source.descriptor.owners.push({
    ...controlled,
    sourcePath: 'second-pc.json',
    converted: f.source.put('second-pc.json', { Base: { prototype: f.source.prototypes.pc.record.prototype } }),
  })
  const duplicate = await f.reload()
  assert.throws(() => f.admit(duplicate), /exactly one matching controlled PC seed/)
})
test('indoor and outdoor may differ, but every map must use the same recovered constant pair', async t => {
  const f = await world(t, { twoMaps: true })
  for (const map of f.maps.values()) map.lighting = { constant: true, indoor: [1, 2, 3], outdoor: [4, 5, 6] }
  const result = f.admit()
  assert.deepEqual(result.ambient, { indoor: 0x010203, outdoor: 0x040506 })
  f.first.lighting.indoor[0] = 200
  assert.deepEqual(
    result.ambient,
    { indoor: 0x010203, outdoor: 0x040506 },
    'returned colors retain no mutable lighting arrays',
  )
  assert.throws(() => f.admit(), /same constant ambient pair/)
})
test('missing constant lighting and accessor RGB values reject without executing the accessor', async t => {
  const f = await world(t)
  f.first.lighting.constant = false
  assert.throws(() => f.admit(), /recovered constant/)
  f.first.lighting.constant = true
  let reads = 0
  Object.defineProperty(f.first.lighting.indoor, '1', {
    get() {
      reads++
      throw Error('unreachable')
    },
  })
  assert.throws(() => f.admit(), /own ambient RGB/)
  assert.equal(reads, 0)
})
test('mixed or unspecified rendered environments reject while absent and BlackYall tiles are ignored', async t => {
  const f = await world(t),
    sector = f.first.getSector(0, 0)
  sector.tiles[0][0] = { type: 'Tile', end: { category: 'BlackYall' }, outdoor: false }
  sector.tiles[0][1] = {}
  assert.equal(f.admit().ambient.outdoor, 0x181818)
  sector.tiles[0][0] = { type: 'Tile', outdoor: false }
  assert.throws(() => f.admit(), /supported ground lighting environments/)
  delete sector.tiles[0][0].outdoor
  assert.throws(() => f.admit(), /supported ground lighting environments/)
})
test('missing loaded sectors and duplicate or extra declared coordinates cannot activate the filter', async t => {
  const f = await world(t),
    original = f.first.getLoadableSectorCoordinates
  f.first.getLoadableSectorCoordinates = () => [
    [0, 0],
    [0, 0],
  ]
  assert.throws(() => f.admit(), /duplicate loadable sector/)
  f.first.getLoadableSectorCoordinates = original
  const get = f.first.getSector
  f.first.getSector = () => null
  assert.throws(() => f.admit(), /every declared sector must be loaded/)
  f.first.getSector = get
  const second = f.source.descriptor.sectors[0]!
  const duplicate: any = {
    mapId: second.mapId,
    source: { ...second.source, path: 'source/lights/extra.sec', sourceEntry: 'owned/maps/extra/0.sec' },
  }
  f.source.descriptor.sectors.push(duplicate)
  f.source.dataFiles.set('source/lights/extra.sec', f.source.dataFiles.get(second.source.path)!)
  await assert.rejects(f.reload(), /two SEC suppliers declare the same runtime sector/)
  duplicate.source.sourceEntry = 'owned/maps/extra/1.sec'
  const extra = await f.reload()
  assert.throws(() => f.admit(extra), /extra source SEC coordinate/)
})
test('forged content, cloned manager and incomplete or foreign map registries fail closed', async t => {
  const f = await world(t, { twoMaps: true })
  assert.throws(() => f.admit({ ...f.content }), /unminted/)
  assert.throws(
    () => api.assertOriginalObjectLightWorld(f.content, { ...f.manager }, f.maps, f.player),
    /real headless Manager/,
  )
  const second = f.maps.get(f.source.mapIds[1]!)
  f.maps.delete(second.id)
  assert.throws(() => f.admit(), /complete authority world/)
  f.maps.set(second.id, second)
  const scope = second.authorityWorld
  Object.defineProperty(second, 'authorityWorld', { value: undefined, configurable: true })
  assert.throws(() => f.admit(), /foreign or aliased/)
  Object.defineProperty(second, 'authorityWorld', { value: scope, configurable: true })
})
test('a stale registry object and superseded canonical prototype cannot impersonate an allocation', async t => {
  const f = await world(t),
    entity = f.manager.entities.get(f.source.doorId),
    proto = f.manager.prototypes.get(String(entity.base.prototype))
  f.manager.removeEntity(entity)
  f.manager.entities.set(f.source.doorId, entity)
  assert.throws(() => f.admit(), /not registered|initial owner/)
  f.manager.entities.delete(f.source.doorId)
  const replacement = await f.manager.newEntity(
    f.source.doorId,
    JSON.parse(f.source.dataFiles.get(f.source.doorId)!.toString()),
  )
  replacement.sourcePath = f.source.doorId
  replacement.map = f.first
  f.manager.prototypes.set(String(replacement.base.prototype), { ...proto })
  assert.throws(() => f.admit(), /canonical numeric prototype/)
  f.manager.prototypes.set(String(replacement.base.prototype), proto)
})
test('a real allocation removed during sector inspection invalidates the admission proof', async t => {
  const f = await world(t),
    sector = f.first.getSector(0, 0),
    inspect = sector.inspectTiles,
    target = f.manager.entities.get(f.source.doorId)
  sector.inspectTiles = function (callback: any) {
    inspect.call(this, callback)
    f.manager.removeEntity(target)
  }
  assert.throws(() => f.admit(), /world changed during light admission/)
})

test('geometry admission permits a separately authenticated startup population without weakening source-only admission', async t => {
  const f = await world(t),
    raw = JSON.parse(f.source.dataFiles.get(f.source.doorId)!.toString()),
    extra = await f.manager.newEntity('owned-startup-population', raw)
  extra.sourcePath = 'owned/startup-population.json'
  extra.map = f.first
  assert.throws(() => f.admit(), /complete initial owner union/)
  const result = api.assertOriginalObjectLightGeometry(f.content, f.manager, f.maps, f.player)
  assert.deepEqual(result, { controlledSourcePath: '16086.json', ambient: { indoor: 0x181818, outdoor: 0x181818 } })
  assert.equal(extra.light == null, true, 'geometry admission does not grant an owner seed or synchronize a node')
  assert.equal(f.manager.entities.size, 4)
})

test('separate geometry admission still requires complete static SECs, controlled seed and live Manager leases', async t => {
  const f = await world(t, { twoMaps: true }),
    second = f.maps.get(f.source.mapIds[1]!),
    get = second.getSector
  second.getSector = () => null
  assert.throws(
    () => api.assertOriginalObjectLightGeometry(f.content, f.manager, f.maps, f.player),
    /every declared sector must be loaded/,
  )
  second.getSector = get
  const prototype = f.player.base.prototype
  f.player.base.prototype = f.source.prototypes.npc.record.prototype
  assert.throws(
    () => api.assertOriginalObjectLightGeometry(f.content, f.manager, f.maps, f.player),
    /exactly one matching controlled/,
  )
  f.player.base.prototype = prototype
  const sector = f.first.getSector(0, 0),
    inspect = sector.inspectTiles,
    victim = f.manager.entities.get(f.source.doorId)
  sector.inspectTiles = function (callback: any) {
    inspect.call(this, callback)
    f.manager.removeEntity(victim)
  }
  assert.throws(
    () => api.assertOriginalObjectLightGeometry(f.content, f.manager, f.maps, f.player),
    /world changed during light admission/,
  )
})
