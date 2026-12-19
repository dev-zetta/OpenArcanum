// SPDX-License-Identifier: GPL-3.0-or-later
// Owned SEC headers/nodes and real Manager hydration; no retail data or script execution.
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
const { MAP } = owned
let api: any,
  fixtureOrdinal = 0
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalGroundSources';
    export * from './server/authority/OriginalTileScriptContent'; export {default as Manager} from './shared/entity/Manager';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-tile-scripts.ts',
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
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
const hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex')
function words(values: readonly number[]) {
  const bytes = Buffer.alloc(values.length * 4)
  values.forEach((value, index) => bytes.writeUInt32LE(value >>> 0, index * 4))
  return bytes
}
const nodeWords = [0x80000001, 5 * 64 + 3, 0xfedcba98, 0x44332211, -7, 0xffffffff]
type Settings = {
  plain?: boolean
  duplicate?: boolean
  sectionMarker?: 0xaa0000 | 0xaa0001 | 0xaa0002
  sectorScript?: import('./fixtures/original-tile-scripts.cts').OwnedTileScriptHeader | null
}
async function fixture(version: 1 | 2 | 3 = 2, settings: Settings = {}) {
  const authored = owned.createOriginalTileScriptsFixture({
    version,
    ...(settings.sectionMarker === undefined ? {} : { sectionMarker: settings.sectionMarker }),
    ...(settings.sectorScript === undefined ? {} : { sectorScript: settings.sectorScript }),
    ...(settings.plain ? { sectionMarker: 0xaa0000 as const } : {}),
    ...(settings.duplicate
      ? {
          tileScripts: [
            ...owned.DEFAULT_TILE_SCRIPT_NODES,
            { nodeFlags: 0, location: 323, flags: 9, counters: 10, scriptId: 99, next: 0 },
          ],
        }
      : {}),
  })
  const { output, census, descriptor } = authored,
    files = authored.dataFiles,
    refs = authored.references,
    sectorSource = authored.sectorSources[0]
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(name: string) {
          const bytes = files.get(name)
          return bytes ? JSON.parse(bytes.toString()) : null
        },
      },
    })
  for (const row of output.entities.prototypes)
    await manager.loadPrototype(String(row.document.Base.prototype), row.relativePath)
  const map: any = { id: MAP, entityManager: manager, world: { events }, engine: { events } },
    world: any[] = []
  const prefix = 'tiles:' + ++fixtureOrdinal + ':'
  for (const [index, row] of output.entities.entities.entries()) {
    const entity = await manager.newEntity(prefix + index, JSON.parse(files.get(row.relativePath)!.toString()))
    entity.sourcePath = row.relativePath
    entity.map = map
    world.push({ entity, role: 'source' })
  }
  const reader = {
    world: () => world,
    region: (id: string) => (id === MAP ? census.loadedSectorRegion : null),
    async readBytes(name: string) {
      return files.get(name)
    },
    async readJson(name: string) {
      const bytes = files.get(name)
      return bytes ? JSON.parse(bytes.toString()) : undefined
    },
    async listFiles() {
      return refs.filter((row: any) => row.path.endsWith('.mob')).map((row: any) => row.path)
    },
  }
  return {
    files,
    refs,
    descriptor,
    reader,
    manager,
    world,
    sectorSource,
    load: () => api.loadOriginalGroundSources(descriptor, reader),
  }
}

test('all three source profiles retain exact compact SEC script records and source spans', async () => {
  for (const version of [1, 2, 3] as const) {
    const f = await fixture(version),
      sources = await f.load(),
      cap = api.captureOriginalTileScriptContent(sources),
      sector = sources.maps[0].scriptSectors[0]
    assert.deepEqual(cap.summary, { maps: 1, sectors: 1, tileScripts: 3, sectorScripts: 1 })
    assert.equal(cap.profile, 'original-tile-script-content-v1')
    assert.equal(cap.version, 1)
    api.assertOriginalTileScriptContent(cap, sources)
    cap.assertBindings(sources)
    assert.equal(sector.sourceEntry, f.sectorSource.sourceEntry)
    assert.equal(sector.sourceSha256, hash(f.sectorSource.bytes))
    assert.deepEqual(sector.sector, { x: 4, y: 2 })
    assert.equal(sector.sectionMarker, 0xaa0002)
    const script = sector.tileScripts[0]
    assert.deepEqual(
      [
        script.ordinal,
        script.nodeFlags,
        script.location,
        script.x,
        script.y,
        script.flags,
        script.counters,
        script.scriptId,
        script.next,
      ],
      [0, 0x80000001, 323, 3, 5, 0xfedcba98, 0x44332211, -7, 0xffffffff],
    )
    assert.equal(
      Buffer.from(f.sectorSource.bytes)
        .subarray(script.source.offset, script.source.offset + script.source.length)
        .toString('hex'),
      words(nodeWords).toString('hex'),
    )
    assert.equal(script.source.length, 24)
    assert.deepEqual([...words([script.counters])], [0x11, 0x22, 0x33, 0x44])
    const header = sector.sectorScript
    const sectorLookup = cap.lookupSector(MAP, [133, 259])
    assert.equal(sectorLookup.covered, true)
    assert.equal(sectorLookup.script === header, true)
    assert.deepEqual(
      [header.flags, header.counters, header.scriptId, header.source.length],
      [0x91234567, 0xa1b2c3d4, -1, 12],
    )
    assert.equal(
      Buffer.from(f.sectorSource.bytes)
        .subarray(header.source.offset, header.source.offset + 12)
        .toString('hex'),
      words([0x91234567, 0xa1b2c3d4, -1]).toString('hex'),
    )
  }
})
test('runtime axes transpose once and coverage distinguishes absent tile from absent sector/map', async () => {
  const f = await fixture(),
    sources = await f.load(),
    cap = api.captureOriginalTileScriptContent(sources)
  // Original SEC x4,y2; original local x3,y5 => runtime x133,y259.
  const hit = cap.lookup(MAP, [133, 259])
  assert.equal(hit.covered, true)
  assert.equal(hit.script.ordinal, 0)
  assert.equal(hit.script.scriptId, -7)
  assert.equal(cap.lookup(MAP, [128, 256]).script.scriptId, 0, 'zero IDs remain records rather than absence')
  assert.equal(cap.lookup(MAP, [191, 319]).script.ordinal, 2, 'last local cell remains in the same original sector')
  const absent = cap.lookup(MAP, [134, 259])
  assert.equal(absent.covered, true)
  assert.equal(absent.script, null)
  assert.equal(absent.sector === hit.sector, true)
  assert.deepEqual(cap.lookup(MAP, [259, 133]), { covered: false })
  assert.deepEqual(cap.lookup('Unadmitted', [133, 259]), { covered: false })
  assert.deepEqual(cap.lookup(MAP, [192, 319]), { covered: false })
})
test('reached duplicate raw tile locations fail without hiding other records or inventing an order', async () => {
  const f = await fixture(2, { duplicate: true }),
    cap = api.captureOriginalTileScriptContent(await f.load())
  assert.equal(cap.summary.tileScripts, 4)
  assert.deepEqual(
    cap.maps[0].sectors[0].tileScripts.map((row: any) => row.ordinal),
    [0, 1, 2, 3],
  )
  assert.throws(() => cap.lookup(MAP, [133, 259]), /duplicate tile-script/)
  assert.equal(cap.lookup(MAP, [128, 256]).script.ordinal, 1)
  assert.equal(cap.lookup(MAP, [134, 259]).script, null)
})
test('sector lookup preserves original axes and exact boundaries independently of local tile position', async () => {
  const f = await fixture(),
    sources = await f.load(),
    cap = api.captureOriginalTileScriptContent(sources),
    identity = cap.identity
  const first = cap.lookupSector(MAP, [128, 256]),
    last = cap.lookupSector(MAP, [191, 319]),
    withoutTile = cap.lookupSector(MAP, [134, 259])
  assert.equal(first.covered, true)
  assert.equal(last.covered, true)
  assert.equal(withoutTile.covered, true)
  assert.equal(first.sector === sources.maps[0].scriptSectors[0], true)
  assert.equal(first.sector === last.sector && last.sector === withoutTile.sector, true)
  assert.deepEqual(first.sector.sector, { x: 4, y: 2 })
  assert.equal(first.script === first.sector.sectorScript, true)
  for (const location of [
    [127, 256],
    [192, 256],
    [128, 255],
    [128, 320],
    [259, 133],
  ])
    assert.deepEqual(cap.lookupSector(MAP, location), { covered: false })
  assert.deepEqual(cap.lookupSector('Unadmitted', [128, 256]), { covered: false })
  assert.equal(cap.identity, identity)
})
test('sector lookup distinguishes covered null header from zero and negative raw script IDs', async () => {
  const absent = await fixture(2, { sectionMarker: 0xaa0001, sectorScript: null }),
    empty = api.captureOriginalTileScriptContent(await absent.load()).lookupSector(MAP, [133, 259])
  assert.equal(empty.covered, true)
  assert.equal(empty.script, null)
  assert.equal(empty.sector.sectionMarker, 0xaa0001)
  for (const scriptId of [0, -2147483648, 321]) {
    const f = await fixture(2, { sectorScript: { flags: 0xffffffff, counters: 0x10203040, scriptId } }),
      sources = await f.load(),
      cap = api.captureOriginalTileScriptContent(sources),
      found = cap.lookupSector(MAP, [133, 259])
    assert.equal(found.covered, true)
    assert.equal(found.script.scriptId, scriptId)
    assert.deepEqual([found.script.flags, found.script.counters], [0xffffffff, 0x10203040])
    assert.equal(found.script === sources.maps[0].scriptSectors[0].sectorScript, true)
    const span = found.script.source,
      raw = Buffer.from(f.sectorSource.bytes).subarray(span.offset, span.offset + span.length)
    assert.equal(raw.toString('hex'), words([0xffffffff, 0x10203040, scriptId]).toString('hex'))
    assert.equal(
      Object.isFrozen(found) && Object.isFrozen(found.sector) && Object.isFrozen(found.script) && Object.isFrozen(span),
      true,
    )
  }
})
test('sector metadata remains frozen and source-bound when its tile location has duplicate nodes', async () => {
  const f = await fixture(2, { duplicate: true }),
    sources = await f.load(),
    cap = api.captureOriginalTileScriptContent(sources),
    found = cap.lookupSector(MAP, [133, 259])
  assert.throws(() => cap.lookup(MAP, [133, 259]), /duplicate tile-script/)
  assert.equal(found.covered, true)
  assert.equal(found.script.scriptId, -1)
  assert.equal(found.sector === sources.maps[0].scriptSectors[0], true)
  const before = [found.script.flags, found.script.counters, found.script.scriptId],
    ref = f.refs.find((row: any) => row.sourceEntry.endsWith('.sec'))!,
    bytes = f.files.get(ref.path)!
  bytes.fill(0, found.script.source.offset, found.script.source.offset + 12)
  const after = cap.lookupSector(MAP, [133, 259])
  assert.deepEqual([after.script.flags, after.script.counters, after.script.scriptId], before)
  assert.equal(after.script === found.script, true)
  assert.equal(Object.isFrozen(after) && Object.isFrozen(after.script) && Object.isFrozen(after.script.source), true)
})
test('compact metadata is deeply frozen and lossless after original supplier buffers change', async () => {
  const f = await fixture(),
    sources = await f.load(),
    cap = api.captureOriginalTileScriptContent(sources),
    sector = cap.maps[0].sectors[0],
    script = sector.tileScripts[0],
    identity = sources.identity
  for (const value of [
    cap,
    cap.summary,
    cap.maps,
    cap.maps[0],
    cap.maps[0].sectors,
    sector,
    sector.sector,
    sector.tileScripts,
    script,
    script.source,
    sector.sectorScript,
    sector.sectorScript.source,
  ])
    assert.equal(Object.isFrozen(value), true)
  const ref = f.refs.find((row: any) => row.sourceEntry.endsWith('.sec'))!,
    bytes = f.files.get(ref.path)!
  bytes.fill(0, script.source.offset, script.source.offset + 24)
  assert.equal(cap.lookup(MAP, [133, 259]).script.counters, 0x44332211)
  assert.equal(cap.lookup(MAP, [133, 259]).script.nodeFlags, 0x80000001)
  assert.equal(sources.identity, identity)
  assert.equal(Object.hasOwn(sector, 'groundAids'), false)
  assert.equal(Object.hasOwn(sector, 'objects'), false)
  assert.equal(Object.hasOwn(cap, 'world'), false)
  assert.equal(Object.hasOwn(cap, 'invoke'), false)
})
test('catalog brands and exact source bindings reject clones and independent equivalent worlds', async () => {
  const a = await fixture(),
    b = await fixture(),
    first = await a.load(),
    second = await b.load(),
    one = api.captureOriginalTileScriptContent(first),
    two = api.captureOriginalTileScriptContent(second)
  assert.equal(a.world[0].entity.id !== b.world[0].entity.id, true)
  assert.equal(one.identity, two.identity)
  assert.throws(() => api.captureOriginalTileScriptContent({ ...first }), /uncaptured/)
  assert.throws(() => api.assertOriginalTileScriptContent({ ...one }), /unminted/)
  assert.throws(() => one.assertBindings(second), /foreign/)
  assert.throws(() => api.assertOriginalTileScriptContent(one, second), /foreign/)
  assert.equal(one.lookup(MAP, [133, 259]).script.scriptId, -7)
  assert.equal(two.lookup(MAP, [133, 259]).script.scriptId, -7)
})
test('old SEC section versions preserve covered absence with no invented sector header', async () => {
  const f = await fixture(1, { plain: true }),
    cap = api.captureOriginalTileScriptContent(await f.load()),
    answer = cap.lookup(MAP, [133, 259])
  assert.deepEqual(cap.summary, { maps: 1, sectors: 1, tileScripts: 0, sectorScripts: 0 })
  assert.equal(answer.covered, true)
  assert.equal(answer.script, null)
  assert.equal(answer.sector.sectionMarker, 0xaa0000)
  assert.equal(answer.sector.sectorScript, null)
})
test('runtime query rejects accessors/proxies and malformed coordinates without reading getters', async () => {
  const f = await fixture(),
    cap = api.captureOriginalTileScriptContent(await f.load())
  let called = 0
  const getter = [133, 259]
  Object.defineProperty(getter, '0', {
    get() {
      called++
      return 133
    },
  })
  assert.throws(() => cap.lookup(MAP, getter), /data fields/)
  assert.equal(called, 0)
  const proxy = new Proxy([133, 259], {
    get() {
      called++
      throw Error('unreachable')
    },
  })
  assert.throws(() => cap.lookup(MAP, proxy), /plain runtime/)
  assert.equal(called, 0)
  for (const position of [
    [-1, 1],
    [1, NaN],
    [1, 2, 3],
    [1.5, 2],
    [0x100000000, 2],
  ])
    assert.throws(() => cap.lookup(MAP, position), /runtime position/)
  const extra = [133, 259] as number[] & { extra?: number }
  extra.extra = 1
  assert.throws(() => cap.lookup(MAP, extra), /exact runtime/)
  assert.throws(() => cap.lookupSector(MAP, getter), /data fields/)
  assert.equal(called, 0)
  assert.throws(() => cap.lookupSector(MAP, proxy), /plain runtime/)
  assert.equal(called, 0)
  for (const position of [
    [-1, 1],
    [1, NaN],
    [1, 2, 3],
    [1.5, 2],
    [0x100000000, 2],
  ])
    assert.throws(() => cap.lookupSector(MAP, position), /runtime position/)
  assert.throws(() => cap.lookupSector(MAP, extra), /exact runtime/)
  for (const mapId of ['', null, 'x'.repeat(1025), 'bad\0map']) {
    assert.throws(() => cap.lookup(mapId, [133, 259]), /map identity/)
    assert.throws(() => cap.lookupSector(mapId, [133, 259]), /map identity/)
  }
})
test('unverified script-byte edits cannot mint content through an unchanged source declaration', async () => {
  const f = await fixture(),
    ref = f.refs.find((row: any) => row.sourceEntry.endsWith('.sec'))!,
    bytes = f.files.get(ref.path)!
  const parsed = sectors.parseOriginalSector(bytes, ref.sourceEntry)
  bytes[parsed.tileScripts[0].source.offset + 12] ^= 1
  await assert.rejects(f.load(), /supplier hash differs/)
})
