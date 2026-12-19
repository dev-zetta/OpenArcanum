// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored source bytes and real Manager leases. No retail
// allocation order, global SEC acquisition schedule or game pump is inferred.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const fixtures =
  require('./fixtures/original-source-history.cts') as import('./fixtures/original-source-history.cts').OwnedOriginalSourceHistoryFixtures
const native =
  require('../../asset-converter/lib/__tests__/fixtures/original-native-ground-census.cts') as import('../../asset-converter/lib/__tests__/fixtures/original-native-ground-census.cts').OwnedOriginalNativeGroundCensusFixtures
const objects =
  require('@openarcanum/original-formats/maps/OriginalObject') as typeof import('@openarcanum/original-formats/maps/OriginalObject')
let api: any
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalSourceHistory';
    export * from './server/authority/OriginalGroundSources'; export * from './server/authority/OriginalGroundReferences';
    export * from './server/authority/OriginalRuntimeReferences'; export {default as Manager} from './shared/entity/Manager';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-source-history.ts',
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
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const capture = (f: any) => api.captureOriginalSourceHistory(f.sources, f.initialRows, f.manager)
function guid(value: string) {
  const bytes = Buffer.alloc(24, 0x36),
    [a, b, c, d, e] = value.split('-')
  bytes.writeInt16LE(2)
  bytes.writeUInt32LE(parseInt(a, 16), 8)
  bytes.writeUInt16LE(parseInt(b, 16), 12)
  bytes.writeUInt16LE(parseInt(c, 16), 14)
  Buffer.from(d + e, 'hex').copy(bytes, 16)
  return objects.decodeOriginalObjectId(bytes)
}
const id = (row: any): any => objects.decodeOriginalObjectId(Buffer.from(row.rawObjectId, 'hex'))
const byGuid = (history: any, value: string) =>
  history.objects.find((row: any) => id(row).kind === 'guid' && id(row).id === value)
const statics = (history: any) => history.objects.filter((row: any) => row.kind === 'static')

test('ordinary base SEC read assigns exact TEMP_ID ordinals and replays Find prepend before mobile fold', async t => {
  const f = await fixtures.createOriginalSourceHistoryFixture(api)
  t.after(() => f.close())
  assert.equal(api.supportsOriginalSourceHistory(f.sources), true)
  const history = capture(f)
  t.after(() => history.dispose())
  assert.equal(history.summary.activeMobiles, 4)
  assert.equal(history.summary.staticRecords, 3)
  assert.equal(history.summary.selectedBindings, 6)
  assert.equal(history.summary.sourceOnlyTargets, 1)
  assert.equal(history.summary.loadedLinks, 5)
  assert.equal(history.summary.findLinks, 7)
  const sector = history.maps[0].sectors[0],
    raw = statics(history),
    mobile = [native.OWNER, native.OFF].map(value => byGuid(history, value).key)
  assert.deepEqual(
    sector.staticRows,
    raw.map((row: any) => row.key),
  )
  assert.deepEqual(sector.findRows, [...raw.map((row: any) => row.key).reverse(), ...mobile])
  assert.deepEqual(sector.foldedRows, [byGuid(history, native.OWNER).key, byGuid(history, native.OFF).key])
  for (const [ordinal, row] of raw.entries()) {
    const actor = f.entities.find((entity: any) => entity.sourcePath === row.sourcePath)
    assert.equal(row.temporaryId, ordinal)
    assert.equal(api.readOriginalSourceHistoryTemporaryId(history, f.initialRows, row.key, actor), ordinal)
    assert.equal(id(row).kind, 'null')
    assert.equal(row.rawObjectId.slice(4, 16), '51'.repeat(6))
  }
  const held = byGuid(history, native.HELD)
  assert.equal(held.baseFlags & 0x1000, 0x1000)
  assert.deepEqual(held.location, [70, 271])
  assert.equal(
    history.maps[0].find.find((row: any) => row.rows.includes(held.key)).sector[0],
    1,
    'Find retains the raw source sector of the held object',
  )
  assert.equal(
    sector.loaded.some((tile: any) => tile.rows.includes(held.key)),
    false,
  )
  assert.equal(history.summary.globalAcquireChronology, false)
  assert.equal(history.summary.nativeAllocationOrder, false)
})

test('Flat UnderAll rows preserve source head splices rather than a final numeric pose sort', async t => {
  const f = await fixtures.createOriginalSourceHistoryFixture(api, { staticFlags: 4, staticSceneryFlags: 0x201 })
  t.after(() => f.close())
  const history = capture(f)
  t.after(() => history.dispose())
  const raw = statics(history),
    tile = history.maps[0].sectors[0].loaded.find((row: any) => row.rows.includes(raw[0].key))
  assert.deepEqual(tile.rows, raw.map((row: any) => row.key).reverse())
  assert.deepEqual(
    raw.map((row: any) => row.screenOffset),
    [
      [0, 0],
      [2, 0],
      [4, 0],
    ],
  )
})

test('source SPELL_FLAGS retain native identities and own-field precedence behind the genuine history capability', async t => {
  const f = await fixtures.createOriginalSourceHistoryFixture(api, {
    prototypeSpellFlags: 0x100000,
    staticSpellFlags: -0x80000000,
  })
  t.after(() => f.close())
  const history = capture(f)
  t.after(() => history.dispose())
  const row = statics(history)[0]
  assert.equal(row.spellFlags, 0x80000000)
  assert.equal(api.readOriginalSourceHistorySpellFlags(history, f.initialRows, f.manager, row.key), 0x80000000)
  assert.throws(
    () => api.readOriginalSourceHistorySpellFlags({ ...history }, f.initialRows, f.manager, row.key),
    /unminted|foreign|disposed/,
  )
  assert.throws(
    () => api.readOriginalSourceHistorySpellFlags(history, f.initialRows, f.manager, 'missing'),
    /row|allocation|source/,
  )
  const inherited = await fixtures.createOriginalSourceHistoryFixture(api, { prototypeSpellFlags: 0x100000 })
  t.after(() => inherited.close())
  const other = capture(inherited)
  t.after(() => other.dispose())
  assert.equal(
    api.readOriginalSourceHistorySpellFlags(other, inherited.initialRows, inherited.manager, statics(other)[0].key),
    0x100000,
  )
  assert.notEqual(history.identity, other.identity)
  assert.throws(
    () => api.readOriginalSourceHistorySpellFlags(history, inherited.initialRows, inherited.manager, row.key),
    /foreign/,
  )
  history.dispose()
  assert.throws(() => api.readOriginalSourceHistorySpellFlags(history, f.initialRows, f.manager, row.key), /disposed/)
})

test('cache certificate retains exact mobile operations and independent SEC insertion partitions', async t => {
  const extra = 'DEADBEEF-1234-4567-89AB-ABCDEF012345'
  const f = await fixtures.createOriginalSourceHistoryFixture(api, { firstStaticId: guid(extra) })
  t.after(() => f.close())
  const history = capture(f)
  t.after(() => history.dispose())
  const cache = api.readOriginalSourceHistoryCache(history, f.initialRows, f.manager)
  assert.equal(cache.profile, 'distinct-source-instance-keys-v1')
  assert.equal(cache.noBootstrapObserver, true)
  assert.equal(cache.nativeAllocationOrder, false)
  assert.equal(cache.prototypeChronology, false)
  assert.deepEqual(
    cache.maps[0].mobile.map((row: any) => id(row).id),
    [...native.NATIVE_ORDER],
  )
  assert.deepEqual(
    cache.maps[0].mobile.map((row: any) => [row.operation, row.stage, row.ordinal]),
    native.NATIVE_ORDER.map((_, ordinal) => ['insert', 'aggregate', ordinal]),
  )
  assert.equal(cache.maps[0].sectors[0].insertions.length, 1)
  assert.equal(id(cache.maps[0].sectors[0].insertions[0]).id, extra)
  assert.equal(cache.maps[0].sectors[0].insertions[0].rowKey, statics(history)[0].key)
  for (const value of [
    history,
    history.objects,
    history.maps,
    history.summary,
    cache,
    cache.maps,
    cache.maps[0].mobile,
    cache.maps[0].sectors[0].insertions[0].source,
  ])
    assert.equal(Object.isFrozen(value), true)
})

test('two source sectors retain separate raw read partitions and transpose axes exactly once', async t => {
  const f = await fixtures.createOriginalSourceHistoryFixture(api, { sectors: 2 })
  t.after(() => f.close())
  const history = capture(f)
  t.after(() => history.dispose())
  assert.equal(history.maps[0].sectors.length, 2)
  assert.equal(history.summary.staticRecords, 6)
  assert.deepEqual(
    history.maps[0].sectors.map((row: any) => row.sector),
    [
      [2, 4],
      [2, 5],
    ],
  )
  for (const sector of history.maps[0].sectors) {
    assert.deepEqual(sector.sector, [sector.originalSector.y, sector.originalSector.x])
    const rows = sector.staticRows.map((key: string) => history.objects.find((row: any) => row.key === key))
    assert.deepEqual(
      rows.map((row: any) => row.temporaryId),
      [0, 1, 2],
    )
    assert.equal(
      rows.every(
        (row: any) =>
          Math.floor(row.location[0] / 64) === sector.sector[0] &&
          Math.floor(row.location[1] / 64) === sector.sector[1],
      ),
      true,
    )
  }
})

test('valid source profiles outside closed SEC membership paths are optional rather than silently certified', async t => {
  for (const settings of [{ staticFlags: 0x2000 }, { staticFlags: 0x1000 }, { ownReference: guid(native.OUTSIDE) }]) {
    const f = await fixtures.createOriginalSourceHistoryFixture(api, settings)
    t.after(() => f.close())
    assert.equal(api.supportsOriginalSourceHistory(f.sources), false)
    assert.throws(() => capture(f), { code: 'UNSUPPORTED_ORIGINAL_SOURCE_HISTORY' })
  }
  assert.throws(() => api.supportsOriginalSourceHistory({ maps: [] }), /unminted|source/i)
})

test('duplicate instance keys cannot mint a commutation certificate', async t => {
  await assert.rejects(
    fixtures.createOriginalSourceHistoryFixture(api, { firstStaticId: guid(native.OUTSIDE) }),
    /ambiguous active source GUID/,
  )
})

test('v3 same-sector differences update ordering facts without reattaching Find nodes', async t => {
  const f = await fixtures.createOriginalSourceHistoryFixture(api, {
    version: 3,
    overlayMode: 'changed',
    offSpellFlags: 0x100000,
  })
  t.after(() => f.close())
  const history = capture(f)
  t.after(() => history.dispose())
  const sector = history.maps[0].sectors[0],
    off = byGuid(history, native.OFF),
    held = byGuid(history, native.HELD)
  assert.deepEqual(off.screenOffset, [21, -9])
  assert.equal(off.baseFlags, 0)
  assert.equal(
    api.readOriginalSourceHistorySpellFlags(history, f.initialRows, f.manager, off.key),
    0x100000,
    'mobile DIF changes the scalar before source history is sealed',
  )
  assert.equal(held.baseFlags & 0x1000, 0)
  assert.deepEqual(held.location, [130, 259])
  assert.deepEqual(
    sector.foldedRows,
    [native.HELD, native.OWNER, native.OFF].map(value => byGuid(history, value).key),
  )
  assert.equal(history.summary.loadedLinks, 6)
  assert.equal(history.maps[0].mobileOperations.length, 4)
})

test('v3 retirement and dynamic replacement keep exact allocation epochs and cache remove/insert order', async t => {
  const f = await fixtures.createOriginalSourceHistoryFixture(api, {
    version: 3,
    overlayMode: 'empty',
    lifecycle: 'replace-off',
  })
  t.after(() => f.close())
  const history = capture(f)
  t.after(() => history.dispose())
  assert.equal(history.summary.retiredMobileAllocations, 1)
  assert.equal(history.summary.activeMobiles, 4)
  const operations = history.maps[0].mobileOperations.filter((row: any) => id(row).id === native.OFF),
    current = byGuid(history, native.OFF)
  assert.deepEqual(
    operations.map((row: any) => [row.operation, row.stage, row.sourceEpoch]),
    [
      ['insert', 'aggregate', 0],
      ['remove', 'deletion', 0],
      ['insert', 'dynamic', 1],
    ],
  )
  assert.equal(operations[0].rowKey, null)
  assert.equal(operations[1].rowKey, null)
  assert.equal(operations[2].rowKey, current.key)
  assert.equal(current.sourceEpoch, 1)
  assert.notEqual(operations[0].allocationKey, operations[2].allocationKey)
  assert.equal(history.maps[0].sectors[0].foldedRows[0], current.key)
})

test('TEMP_ID grants require the exact initial allocation and survive legitimate later pose changes', async t => {
  const f = await fixtures.createOriginalSourceHistoryFixture(api)
  t.after(() => f.close())
  const history = capture(f)
  t.after(() => history.dispose())
  const row = statics(history)[1],
    actor = f.entities.find((entity: any) => entity.sourcePath === row.sourcePath)
  actor.base.location.set(actor.base.location.x + 1, actor.base.location.y + 2)
  assert.equal(api.readOriginalSourceHistoryTemporaryId(history, f.initialRows, row.key, actor), 1)
  assert.throws(() => capture(f), /initial projection changed|source.*changed/i)
  f.manager.removeEntity(actor)
  assert.throws(
    () => api.readOriginalSourceHistoryTemporaryId(history, f.initialRows, row.key, actor),
    /lease|allocation|released|superseded/,
  )
})

test('source-only/prototype metadata supplies no invented TEMP_ID or executable allocation', async t => {
  const f = await fixtures.createOriginalSourceHistoryFixture(api)
  t.after(() => f.close())
  const history = capture(f)
  t.after(() => history.dispose())
  const outside = byGuid(history, native.OUTSIDE),
    prototype = f.initialRows.rows.find((row: any) => row.kind === 'prototype')
  assert.equal(outside.sourcePath, null)
  assert.equal(api.readOriginalSourceHistoryTemporaryId(history, f.initialRows, outside.key), null)
  assert.equal(api.readOriginalSourceHistoryTemporaryId(history, f.initialRows, prototype.key), null)
  assert.throws(() => api.readOriginalSourceHistoryTemporaryId(history, f.initialRows, 'foreign-key'), /row|unknown/)
})

test('world brands, complete row coverage and revocation guard retained scalar certificates', async t => {
  const f = await fixtures.createOriginalSourceHistoryFixture(api),
    other = await fixtures.createOriginalSourceHistoryFixture(api)
  t.after(() => f.close())
  t.after(() => other.close())
  const history = capture(f),
    second = capture(other)
  t.after(() => second.dispose())
  assert.equal(history.identity, second.identity)
  assert.throws(
    () => api.readOriginalSourceHistory({ ...history }, f.initialRows, f.manager),
    /unminted|foreign|disposed/,
  )
  assert.throws(
    () => api.readOriginalSourceHistory(history, other.initialRows, other.manager),
    /unminted|foreign|disposed/,
  )
  assert.throws(() => api.captureOriginalSourceHistory(f.sources, other.initialRows, f.manager), /foreign|unminted/)
  const retained = history.objects[0]
  history.dispose()
  history.dispose()
  assert.equal(Object.isFrozen(retained), true)
  assert.throws(() => api.readOriginalSourceHistoryCache(history, f.initialRows, f.manager), /disposed/)
  assert.throws(() => api.readOriginalSourceHistoryTemporaryId(history, f.initialRows, retained.key), /disposed/)
})

test('a genuine smaller source proof cannot certify a larger initial row capability on the same Manager', async t => {
  const full = await fixtures.createOriginalSourceHistoryFixture(api, { sectors: 2 }),
    smaller = await fixtures.createOriginalSourceHistoryFixture(api)
  t.after(() => full.close())
  t.after(() => smaller.close())
  const paths = new Set(smaller.output.entities.entities.map((row: any) => row.relativePath))
  const source = await api.loadOriginalGroundSources(smaller.descriptor, {
    world: () => full.entries.filter((row: any) => paths.has(row.entity.sourcePath)),
    region: (mapId: string) => (mapId === fixtures.MAP ? smaller.census.loadedSectorRegion : null),
    async readBytes(name: string) {
      return smaller.files.get(name)
    },
    async readJson(name: string) {
      const bytes = smaller.files.get(name)
      return bytes ? JSON.parse(bytes.toString()) : undefined
    },
  })
  assert.equal(api.supportsOriginalSourceHistory(source), true)
  assert.throws(
    () => api.captureOriginalSourceHistory(source, full.initialRows, full.manager),
    /every nonprototype initial source row/,
  )
})

test('disposing the original initial registry revokes a retained history capability', async t => {
  const f = await fixtures.createOriginalSourceHistoryFixture(api)
  t.after(() => f.close())
  const history = capture(f)
  t.after(() => history.dispose())
  f.initial.dispose()
  assert.throws(() => api.readOriginalSourceHistory(history, f.initialRows, f.manager), /disposed|expired|initial/i)
})

module.exports = {}
