// SPDX-License-Identifier: GPL-3.0-or-later
// Owned six-word SEC metadata and real source admission. No lighting/audio/UI claim.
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
const writer =
  require('../../asset-converter/dist/src/maps/OriginalRegionWriter.cjs') as typeof import('../../asset-converter/lib/src/maps/OriginalRegionWriter.cjs')
type Metadata = import('@openarcanum/original-formats/maps/OriginalSector').OriginalSectorMetadata
type Marker = 0xaa0000 | 0xaa0001 | 0xaa0002 | 0xaa0003 | 0xaa0004
const { MAP } = owned
const POINT = [133, 259] as const
const DISTINCT: Metadata = {
  townmapInfo: -0x80000000,
  aptitudeAdjustment: -17,
  lightScheme: 1234567890,
  sounds: { flags: 0xfedcba98, musicScheme: -2, ambientScheme: 0x7fffffff },
}
const ZERO: Metadata = {
  townmapInfo: 0,
  aptitudeAdjustment: 0,
  lightScheme: 0,
  sounds: { flags: 0, musicScheme: 0, ambientScheme: 0 },
}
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
      sourcefile: 'owned-sector-metadata.ts',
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
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
function metadataBytes(value: Metadata): Buffer {
  const bytes = Buffer.alloc(24)
  bytes.writeInt32LE(value.townmapInfo, 0)
  bytes.writeInt32LE(value.aptitudeAdjustment, 4)
  bytes.writeInt32LE(value.lightScheme, 8)
  bytes.writeUInt32LE(value.sounds.flags, 12)
  bytes.writeInt32LE(value.sounds.musicScheme, 16)
  bytes.writeInt32LE(value.sounds.ambientScheme, 20)
  return bytes
}
interface Options {
  version?: 1 | 2 | 3
  marker?: Marker
  metadata?: Metadata
  duplicateTiles?: boolean
}
async function fixture(settings: Options = {}) {
  const version = settings.version ?? 2,
    marker = settings.marker ?? 0xaa0003
  const authored = owned.createOriginalTileScriptsFixture({
    version,
    sectionMarker: marker >= 0xaa0003 ? 0xaa0002 : (marker as 0xaa0000 | 0xaa0001 | 0xaa0002),
    ...(settings.duplicateTiles
      ? {
          tileScripts: [
            ...owned.DEFAULT_TILE_SCRIPT_NODES,
            { nodeFlags: 0, location: 323, flags: 0, counters: 0, scriptId: 44, next: 0 },
          ],
        }
      : {}),
  })
  const original = authored.sectorSources[0],
    parsed = sectors.parseOriginalSector(original.bytes, original.sourceEntry)
  const metadata = settings.metadata ?? DISTINCT,
    blockMask = Buffer.alloc(512)
  blockMask.writeUInt32LE(0x80000001)
  blockMask.writeUInt32LE(0xfedcba98, 508)
  let sectorSource = original
  if (marker >= 0xaa0003) {
    const before = Buffer.from(original.bytes).subarray(0, parsed.spans.objects.offset)
    before.writeUInt32LE(marker, parsed.spans.sectionMarker.offset)
    // Six raw little-endian words are authored independently of the SEC encoder.
    sectorSource = {
      ...original,
      bytes: Buffer.concat([
        before,
        metadataBytes(metadata),
        ...(marker === 0xaa0004 ? [blockMask] : []),
        Buffer.from(original.bytes).subarray(parsed.spans.objects.offset),
      ]),
    }
  }
  const options = { ...authored.options, sectorSources: [sectorSource] }
  const output =
    version === 1
      ? writer.prepareOriginalRegion({ ...options, includeGroundCensus: true })
      : version === 2
        ? writer.prepareOriginalNativeAggregateRegion(options)
        : writer.prepareOriginalNativeOverlayRegion(options)
  const sources = authored.sources.map(row => (row.sourceEntry === original.sourceEntry ? sectorSource : row))
  const files = new Map<string, Buffer>([...output.files].map(([name, bytes]) => [name, Buffer.from(bytes)]))
  const put = (name: string, value: unknown) => {
    const bytes = value instanceof Uint8Array ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    files.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const directory = 'OriginalGround/Owned/sector-metadata',
    refs = sources.map((row, index) => ({
      ...put(
        version === 1 && row.sourceEntry.endsWith('.mob')
          ? `${directory}/${row.sourceEntry.split('/').at(-1)}`
          : `${directory}/${index}.bin`,
        row.bytes,
      ),
      sourceEntry: row.sourceEntry,
    }))
  const census = output.groundCensus!,
    descriptor = {
      format: 'openarcanum-original-ground-sources',
      version,
      maps: [
        {
          mapId: MAP,
          ...(version === 1 ? { sourceDirectory: directory } : {}),
          census: put(`${MAP}/OriginalGroundCensus.json`, census),
          sources: refs,
        },
      ],
    }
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
  for (const [index, row] of output.entities.entities.entries()) {
    const entity = await manager.newEntity(
      `metadata:${fixtureOrdinal}:${index}`,
      JSON.parse(files.get(row.relativePath)!.toString()),
    )
    entity.sourcePath = row.relativePath
    entity.map = map
    world.push({ entity, role: 'source' })
  }
  fixtureOrdinal++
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
      return refs.filter(row => row.path.endsWith('.mob')).map(row => row.path)
    },
  }
  return {
    files,
    refs,
    sectorSource,
    metadata,
    manager,
    world,
    load: () => api.loadOriginalGroundSources(descriptor, reader),
  }
}
const values = (metadata: any) => [
  metadata.townmapInfo,
  metadata.aptitudeAdjustment,
  metadata.lightScheme,
  metadata.sounds.flags,
  metadata.sounds.musicScheme,
  metadata.sounds.ambientScheme,
]

for (const version of [1, 2, 3] as const)
  test(`source${version} retains exact compact SEC metadata signedness byte order and provenance`, async () => {
    const f = await fixture({ version }),
      sources = await f.load(),
      sector = sources.maps[0].scriptSectors[0],
      metadata = sector.metadata,
      catalog = api.captureOriginalTileScriptContent(sources)
    assert.ok(metadata)
    assert.deepEqual(values(metadata), values(DISTINCT))
    assert.equal(sector.sourceEntry, f.sectorSource.sourceEntry)
    assert.equal(sector.sourceSha256, hash(f.sectorSource.bytes))
    assert.equal(sector.sectionMarker, 0xaa0003)
    assert.equal(metadata.source.length, 24)
    const parsed = sectors.parseOriginalSector(f.sectorSource.bytes, f.sectorSource.sourceEntry)
    assert.deepEqual(metadata.source, parsed.spans.metadata)
    assert.equal(
      Buffer.from(f.sectorSource.bytes)
        .subarray(metadata.source.offset, metadata.source.offset + 24)
        .toString('hex'),
      metadataBytes(DISTINCT).toString('hex'),
    )
    assert.equal(catalog.lookupSector(MAP, POINT).sector.metadata === metadata, true)
    for (const row of [sector, metadata, metadata.sounds, metadata.source]) assert.equal(Object.isFrozen(row), true)
    assert.equal(Object.hasOwn(sector, 'objects'), false)
    assert.equal(Object.hasOwn(sector, 'groundAids'), false)
    assert.equal(Object.hasOwn(sector, 'lights'), false)
  })

test('SEC versions before AA0003 preserve metadata absence distinct from serialized all-zero values', async () => {
  for (const marker of [0xaa0000, 0xaa0001, 0xaa0002] as const) {
    const f = await fixture({ marker }),
      sources = await f.load(),
      catalog = api.captureOriginalTileScriptContent(sources),
      found = catalog.lookupSector(MAP, POINT)
    assert.equal(found.covered, true)
    assert.equal(found.sector.sectionMarker, marker)
    assert.equal(found.sector.metadata, null)
    assert.deepEqual(catalog.lookupSector('Unadmitted', POINT), { covered: false })
  }
  const f = await fixture({ metadata: ZERO }),
    sources = await f.load(),
    metadata = sources.maps[0].scriptSectors[0].metadata
  assert.notEqual(metadata, null)
  assert.deepEqual(values(metadata), [0, 0, 0, 0, 0, 0])
  assert.equal(metadata.source.length, 24)
})

test('AA0004 keeps its exact metadata span without retaining the following block-mask graph', async () => {
  const f = await fixture({ marker: 0xaa0004 }),
    sources = await f.load(),
    sector = sources.maps[0].scriptSectors[0],
    parsed = sectors.parseOriginalSector(f.sectorSource.bytes, f.sectorSource.sourceEntry)
  assert.equal(sector.sectionMarker, 0xaa0004)
  assert.deepEqual(values(sector.metadata), values(DISTINCT))
  assert.equal(sector.metadata.source.offset + sector.metadata.source.length, parsed.spans.blockMask.offset)
  assert.equal(parsed.blockMask.length, 128)
  assert.equal(parsed.blockMask[0], 0x80000001)
  assert.equal(parsed.blockMask[127], 0xfedcba98)
  assert.equal(Object.hasOwn(sector, 'blockMask'), false)
  assert.equal(Object.isFrozen(sector.metadata.sounds), true)
})

test('metadata source binding survives supplier mutation and does not consult duplicate tile nodes', async () => {
  const f = await fixture({ duplicateTiles: true }),
    sources = await f.load(),
    catalog = api.captureOriginalTileScriptContent(sources),
    identity = catalog.identity
  const first = catalog.lookupSector(MAP, [128, 256]),
    last = catalog.lookupSector(MAP, [191, 319]),
    metadata = first.sector.metadata
  assert.equal(first.covered, true)
  assert.equal(last.sector === first.sector, true)
  assert.deepEqual(first.sector.sector, { x: 4, y: 2 })
  assert.throws(() => catalog.lookup(MAP, POINT), /duplicate tile-script/)
  const ref = f.refs.find(row => row.sourceEntry.endsWith('.sec'))!,
    supplier = f.files.get(ref.path)!
  supplier.fill(0, metadata.source.offset, metadata.source.offset + 24)
  assert.deepEqual(values(catalog.lookupSector(MAP, POINT).sector.metadata), values(DISTINCT))
  assert.equal(catalog.identity, identity)
  assert.equal(catalog.lookupSector(MAP, POINT).sector.metadata === metadata, true)
  assert.equal(Object.isFrozen(metadata.sounds) && Object.isFrozen(metadata.source), true)
})

test('whole-SEC identity already binds metadata differences without a source/profile version change', async () => {
  const a = await fixture(),
    b = await fixture(),
    different = await fixture({ metadata: { ...DISTINCT, lightScheme: DISTINCT.lightScheme + 1 } })
  const one = await a.load(),
    two = await b.load(),
    changed = await different.load(),
    first = api.captureOriginalTileScriptContent(one),
    second = api.captureOriginalTileScriptContent(two),
    third = api.captureOriginalTileScriptContent(changed)
  assert.equal(a.world[0].entity.id !== b.world[0].entity.id, true)
  assert.equal(one.identity, two.identity)
  assert.equal(first.identity, second.identity)
  assert.notEqual(one.identity, changed.identity)
  assert.notEqual(first.identity, third.identity)
  assert.equal(first.profile, 'original-tile-script-content-v1')
  assert.equal(first.version, 1)
  assert.throws(() => first.assertBindings(two), /foreign/)
})

test('a metadata byte edit under an unchanged source declaration rejects before content capture', async () => {
  const f = await fixture(),
    ref = f.refs.find(row => row.sourceEntry.endsWith('.sec'))!,
    supplier = f.files.get(ref.path)!,
    parsed = sectors.parseOriginalSector(supplier, ref.sourceEntry)
  supplier[parsed.spans.metadata.offset + 12] ^= 1
  await assert.rejects(f.load(), /supplier hash differs/)
})
