// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const owned =
  require('./fixtures/original-townmaps.cts') as import('./fixtures/original-townmaps.cts').OwnedTownmapFixtures
let api: any,
  counter = 0
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalTownmapContent';
    export {default as State} from './server/authority/OriginalTownmapState';
    export {default as AuthorityTownmaps} from './server/authority/AuthorityTownmaps';
    export {default as Manager} from './shared/entity/Manager';
    export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-townmaps.ts',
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
async function content() {
  const fixture = owned.createOwnedTownmapFixture()
  return api.loadOriginalTownmapContent(fixture.descriptor, fixture.reader)
}
async function world(t: import('node:test').TestContext) {
  const original = await content(),
    events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile() {
          return {
            Base: { prototype: 900001, type: 'Pc', flags: [], location: [0, 0], offset: [0, 0] },
            Critter: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0 },
          }
        },
      },
    })
  await manager.loadPrototype('900001', 'pc.json')
  const map: any = { id: owned.MAP, entityManager: manager, engine: { events }, world: { events } },
    maps = new Map([[owned.MAP, map]])
  api.bindAuthorityWorld(maps, map)
  const player = await manager.newEntity('townmap:' + ++counter, { Base: { prototype: 900001, location: [10, 12] } })
  player.sourcePath = 'pc.json'
  player.map = map
  const service = new api.AuthorityTownmaps({ content: original, manager, player, maps })
  t.after(() => {
    service.dispose()
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
  })
  return { original, manager, map, maps, player, service }
}
test('discovery stages one cell, deduplicates it and isolates characters and worlds', async () => {
  const original = await content(),
    state = new api.State(original, ['b', 'a']),
    other = new api.State(original, ['a'])
  const pending = state.prepareDiscovery('a', 1, 6)
  assert.deepEqual(state.player('a').maps, [])
  assert.equal(pending.changed, true)
  pending.apply()
  assert.deepEqual(state.player('a').maps, [{ id: 1, cells: [6] }])
  assert.deepEqual(state.player('b').maps, [])
  assert.deepEqual(other.player('a').maps, [])
  const repeat = state.prepareDiscovery('a', 1, 6)
  assert.equal(repeat.changed, false)
  repeat.apply()
  repeat.rollback()
  assert.throws(() => pending.rollback(), /superseded/)
  const second = state.prepareDiscovery('a', 1, 7)
  second.apply()
  second.preflightRollback()
  second.rollback()
  assert.deepEqual(state.player('a').maps, [{ id: 1, cells: [6] }])
  assert.throws(() => second.apply(), /not pending/)
  for (const index of [-1, 8, 0.5, NaN]) assert.throws(() => state.prepareDiscovery('a', 1, index), /out-of-range/)
  assert.throws(() => state.prepareDiscovery('unknown', 1, 0), /unknown character/)
  assert.throws(() => state.prepareDiscovery('a', 999, 0), /unknown map/)
})
test('checkpoint restore is reversible and rejects unknown, duplicate, unordered and out-of-range discoveries', async () => {
  const state = new api.State(await content(), ['a']),
    empty = state.snapshot()
  state.prepareDiscovery('a', 1, 6).apply()
  const saved = state.snapshot()
  state.prepareDiscovery('a', 1, 7).apply()
  const restore = state.prepareRestore(saved)
  restore.apply()
  assert.deepEqual(state.player('a').maps[0].cells, [6])
  restore.rollback()
  assert.deepEqual(state.player('a').maps[0].cells, [6, 7])
  assert.throws(() => restore.apply(), /not pending/)
  const rewind = state.prepareRestore(empty)
  rewind.apply()
  assert.deepEqual(state.player('a').maps, [])
  for (const cells of [[], [-1], [8], [6, 6], [7, 6]]) {
    const invalid = structuredClone(saved)
    invalid.players[0].maps[0].cells = cells
    assert.throws(() => state.prepareRestore(invalid), /empty|ordered|in-range/)
  }
  for (const mutate of [
    (v: any) => (v.players[0].id = 'other'),
    (v: any) => (v.players[0].maps[0].id = 999),
    (v: any) => (v.contentIdentity = '0'.repeat(64)),
    (v: any) => v.players.push(v.players[0]),
  ]) {
    const invalid = structuredClone(saved)
    mutate(invalid)
    assert.throws(() => state.prepareRestore(invalid), /universe|unknown|incompatible/)
  }
  assert.deepEqual(state.snapshot(), empty)
})
test('checkpoint data does not invoke accessors or proxies, and prepared effects expire on teardown', async () => {
  const state = new api.State(await content(), ['a'])
  let called = 0
  const raw = { ...state.snapshot() }
  Object.defineProperty(raw, 'players', {
    get() {
      called++
      return []
    },
  })
  assert.throws(() => state.prepareRestore(raw), /own data/)
  assert.throws(
    () =>
      state.prepareRestore(
        new Proxy(
          {},
          {
            ownKeys() {
              called++
              return []
            },
          },
        ),
      ),
    /plain/,
  )
  assert.equal(called, 0)
  const pending = state.prepareDiscovery('a', 1, 6)
  state.dispose()
  assert.throws(() => pending.apply(), /disposed/)
})
test('real controlled PC discovers only its completed cell and projects known raster paths', async t => {
  const f = await world(t)
  assert.deepEqual(f.service.projection().knownMaps, [])
  assert.equal(f.service.projection().selected, null)
  const pending = f.service.prepareRefresh(f.player, [10, 12])
  assert.equal(pending.changed, true)
  pending.apply()
  const view = f.service.projection()
  assert.deepEqual(view.knownMaps, [{ id: 1, label: 'Owned town' }])
  assert.deepEqual(view.selected.cells, [{ index: 6, assetPath: 'asset://Townmaps/1-6.bmp' }])
  assert.equal(view.selected.currentCell, 6)
  assert.throws(() => f.service.projection(2), /undiscovered/)
  f.player.base.location.set([15, 12])
  const second = f.service.prepareRefresh(f.player, [15, 12])
  second.apply()
  assert.deepEqual(
    f.service.projection().selected.cells.map((row: any) => row.index),
    [6, 7],
  )
  second.rollback()
  assert.deepEqual(
    f.service.projection().selected.cells.map((row: any) => row.index),
    [6],
  )
  assert.equal(f.service.projection().selected.currentCell, undefined)
})
test('restoration keeps saved bits even while the actual restored position is undiscovered', async t => {
  const f = await world(t),
    empty = f.service.snapshot()
  f.service.prepareRefresh(f.player, [10, 12]).apply()
  const restore = f.service.prepareRestore(empty)
  restore.apply()
  assert.deepEqual(f.service.projection().knownMaps, [])
  restore.rollback()
  assert.equal(f.service.projection().selected.currentCell, 6)
})
test('prepared discovery rejects a replaced pose, moved character, changed registry and disposed host', async t => {
  const f = await world(t),
    pending = f.service.prepareRefresh(f.player, [10, 12])
  f.player.base.location.set([11, 12])
  assert.throws(() => pending.apply(), /position was superseded/)
  f.player.base.location.set([10, 12])
  const next = f.service.prepareRefresh(f.player, [10, 12])
  f.maps.clear()
  assert.throws(() => next.apply(), /registry was superseded/)
  f.maps.set(owned.MAP, f.map)
  const final = f.service.prepareRefresh(f.player, [10, 12])
  f.service.dispose()
  assert.throws(() => final.apply(), /superseded/)
})
