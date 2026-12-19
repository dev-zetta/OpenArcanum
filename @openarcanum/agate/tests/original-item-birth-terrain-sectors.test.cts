// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored SEC/MES bytes; these tests grant no retail admission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Api = typeof import('../dist-types/server/authority/OriginalItemBirthTerrain')
type Point = [number, number]
let api: Api
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export * from './@openarcanum/agate/src/server/authority/OriginalItemBirthTerrain';`,
      resolveDir: root,
      sourcefile: 'owned-sector-terrain.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const hash = (value: string | Uint8Array): string => createHash('sha256').update(value).digest('hex')
const DRY = 0x180,
  WET = 0x00400180
function fixture() {
  const files = new Map<string, Buffer>(),
    reads = new Map<string, number>()
  const namesBytes = Buffer.from('{0}{dry 5}\n{1}{wet/s 7}\n{100}{out 5}\n{200}{ind 5}\n{300}{inf 5}\n')
  const names = { path: 'source/tilename.mes', sha256: hash(namesBytes), sourceEntry: 'art/tile/tilename.mes' }
  files.set(names.path, namesBytes)
  function sector(x: number, y: number, changes: readonly [number, number][] = [], lights = 0) {
    const packed = ((BigInt(y) << 26n) | BigInt(x)).toString(),
      ground = Buffer.alloc(4096 * 4)
    for (let index = 0; index < 4096; index++) ground.writeUInt32LE(DRY, index * 4)
    for (const [index, aid] of changes) ground.writeUInt32LE(aid, index * 4)
    const header = Buffer.alloc(4 + lights * 48)
    header.writeUInt32LE(lights)
    const tail = Buffer.alloc(12)
    tail.writeUInt32LE(1)
    tail.writeUInt32LE(0xaa0000, 4)
    const bytes = Buffer.concat([header, ground, tail]),
      ref = { path: `source/${packed}.sec`, sha256: hash(bytes), sourceEntry: `maps/owned/${packed}.sec` }
    files.set(ref.path, bytes)
    return ref
  }
  const descriptor = (
    rows: readonly { mapId: string; sector: ReturnType<typeof sector>; tileNames?: typeof names }[],
  ) => ({
    format: 'openarcanum-original-item-birth-terrain',
    version: 2,
    profile: 'original-sec-tile-metadata-v1',
    sectors: rows.map(row => ({ mapId: row.mapId, sector: row.sector, tileNames: row.tileNames ?? names })),
  })
  const reader = {
    async readBytes(name: string) {
      reads.set(name, (reads.get(name) ?? 0) + 1)
      const bytes = files.get(name)
      return bytes && Buffer.from(bytes)
    },
  }
  return { files, reads, names, sector, descriptor, reader }
}
test('sector terrain preserves native axis transposition and per-point source identity without eager witnesses', async () => {
  const source = fixture(),
    point: Point = [135, 203],
    index = 7 * 64 + 11
  const sector = source.sector(
    3,
    2,
    [
      [index, WET],
      [index + 1, 0xb6000800],
    ],
    1,
  )
  const catalog = await api.loadOriginalItemBirthTerrains(
    source.descriptor([{ mapId: 'Owned', sector }]),
    source.reader,
  )
  assert.ok(catalog)
  api.assertOriginalItemBirthTerrains(catalog)
  assert.equal(catalog.tiles.length, 0)
  assert.equal(catalog.sectors.length, 1)
  assert.deepEqual(
    { x: catalog.sectors[0]!.sector.x, y: catalog.sectors[0]!.sector.y, offset: catalog.sectors[0]!.groundSpan.offset },
    { x: 3, y: 2, offset: 52 },
  )
  const wet = catalog.terrainAt('Owned', point),
    dry = catalog.terrainAt('Owned', [135, 202]),
    facade = catalog.terrainAt('Owned', [135, 204])
  api.assertOriginalItemBirthTerrain(wet)
  assert.deepEqual(
    {
      index: wet.tileIndex,
      raw: wet.rawId,
      offset: wet.groundSpan.offset,
      flags: wet.metadata,
      mes: wet.mesId,
      wet: wet.wading,
    },
    { index, raw: WET, offset: 52 + index * 4, flags: 2, mes: 1, wet: true },
  )
  assert.equal(dry.wading, false)
  assert.equal(facade.wading, true)
  assert.equal(catalog.terrainAt('Owned', point) === wet, true, 'recent point witness is reused')
  const captured = api.captureOriginalItemBirthTerrain({
    mapId: 'Owned',
    location: point,
    sector: { bytes: source.files.get(sector.path)!, ...sector },
    tileNames: { bytes: source.files.get(source.names.path)!, ...source.names },
  })
  assert.equal(wet.identity, captured.identity, 'lazy capture retains the explicit v1 witness identity')
  assert.deepEqual(api.originalItemBirthBaseFlags(['Wading', 'Flat'], dry), ['Flat', 'Dynamic'])
  assert.deepEqual(api.originalItemBirthBaseFlags(['Flat'], wet), ['Flat', 'Dynamic', 'Wading'])
  assert.deepEqual(api.originalItemBirthBaseFlags(['DisallowWading'], wet), ['DisallowWading', 'Dynamic'])
  assert.deepEqual(api.originalItemBirthBaseFlags(['Wading', 'DisallowWading'], dry), [
    'Wading',
    'DisallowWading',
    'Dynamic',
  ])
  assert.equal(Object.isFrozen(wet) && Object.isFrozen(wet.location) && Object.isFrozen(wet.groundSpan), true)
  assert.equal(
    Object.isFrozen(catalog) && Object.isFrozen(catalog.sectors) && Object.isFrozen(catalog.sectors[0]!.sector),
    true,
  )
  assert.throws(() => api.assertOriginalItemBirthTerrain(structuredClone(wet)), /uncaptured/)
  assert.throws(() => catalog.terrainAt('Other', point), /no captured terrain sector/)
  assert.throws(() => catalog.terrainAt('Owned', [203, 135]), /no captured terrain sector/)
  assert.throws(() => catalog.terrainAt('Owned', [-1, 203]), /invalid map or native location/)
  assert.throws(() => catalog.terrainAt('Owned', [135, 0x80000000]), /invalid map or native location/)
})
test('v1 explicit coverage and original identity formulas remain unchanged', async () => {
  const source = fixture(),
    sector = source.sector(3, 2),
    point: Point = [135, 203]
  const descriptor = {
    format: 'openarcanum-original-item-birth-terrain',
    version: 1,
    profile: 'original-sec-tile-metadata-v1',
    tiles: [
      { mapId: 'Owned', location: point, sector, tileNames: source.names },
      { mapId: 'Owned', location: [136, 203], sector, tileNames: source.names },
    ],
  }
  const catalog = await api.loadOriginalItemBirthTerrains(descriptor, source.reader)
  assert.ok(catalog)
  const expected = descriptor.tiles.map(row =>
    hash(
      JSON.stringify([
        'original-item-birth-terrain-v1',
        row.mapId,
        row.location,
        sector.sha256,
        sector.sourceEntry,
        4 + ((row.location[0]! % 64) * 64 + (row.location[1]! % 64)) * 4,
        DRY,
        source.names.sha256,
        source.names.sourceEntry,
        0,
        0,
      ]),
    ),
  )
  assert.deepEqual(
    catalog.tiles.map(tile => tile.identity),
    expected,
  )
  assert.equal(catalog.identity, hash(JSON.stringify(['original-item-birth-terrains-v1', expected])))
  assert.equal(catalog.sectors.length, 0, 'explicit v1 coverage never grants a whole sector')
  assert.throws(() => catalog.terrainAt('Owned', [137, 203]), /no captured terrain witness/)
  assert.equal(source.reads.get(sector.path), 1)
  assert.equal(source.reads.get(source.names.path), 1)
})
test('location admission rejects serializers and accessors before cache keying or copying', async () => {
  const source = fixture(),
    sector = source.sector(3, 2, [[0, WET]])
  const catalog = await api.loadOriginalItemBirthTerrains(
    source.descriptor([{ mapId: 'Owned', sector }]),
    source.reader,
  )
  assert.ok(catalog)
  let serialized = 0,
    accessed = 0,
    proxyAccessed = 0
  const poison: Point = [128, 192]
  Object.defineProperty(poison, 'toJSON', {
    value() {
      serialized++
      return [129, 192]
    },
  })
  const getter: Point = [128, 192]
  Object.defineProperty(getter, '0', {
    get() {
      accessed++
      return 128
    },
    enumerable: true,
    configurable: true,
  })
  const proxy = new Proxy([128, 192] as Point, {
    get() {
      proxyAccessed++
      throw Error('point proxy trap')
    },
    getOwnPropertyDescriptor() {
      proxyAccessed++
      throw Error('point proxy trap')
    },
  })
  const revoked = Proxy.revocable([128, 192] as Point, {})
  revoked.revoke()
  const sparse = Array(2) as Point
  sparse[1] = 192
  const extra: Point = [128, 192]
  Object.defineProperty(extra, Symbol('extra'), { value: true })
  const custom: Point = [128, 192]
  Object.setPrototypeOf(custom, {
    toJSON() {
      serialized++
      return [129, 192]
    },
  })
  const inputAt = (point: Point) => ({
    mapId: 'Owned',
    location: point,
    sector: { bytes: source.files.get(sector.path)!, ...sector },
    tileNames: { bytes: source.files.get(source.names.path)!, ...source.names },
  })
  for (const point of [poison, getter, proxy, revoked.proxy, sparse, extra, custom]) {
    assert.throws(() => catalog.terrainAt('Owned', point), /invalid map or native location/)
    assert.throws(() => api.captureOriginalItemBirthTerrain(inputAt(point)), /invalid map or native location/)
    const descriptor = {
      format: 'openarcanum-original-item-birth-terrain',
      version: 1,
      profile: 'original-sec-tile-metadata-v1',
      tiles: [{ mapId: 'Owned', location: point, sector, tileNames: source.names }],
    }
    await assert.rejects(
      api.loadOriginalItemBirthTerrains(descriptor, source.reader),
      /invalid terrain tile declaration/,
    )
  }
  assert.deepEqual({ serialized, accessed, proxyAccessed }, { serialized: 0, accessed: 0, proxyAccessed: 0 })
  const dry = catalog.terrainAt('Owned', [129, 192]),
    wet = catalog.terrainAt('Owned', Object.freeze([128, 192]) as unknown as Point)
  assert.deepEqual([...dry.location], [129, 192])
  assert.equal(dry.wading, false)
  assert.deepEqual([...wet.location], [128, 192])
  assert.equal(wet.wading, true)
  assert.equal(
    catalog.terrainAt('Owned', [129, 192]) === dry,
    true,
    'clean lookup cannot retrieve the rejected point under a forged key',
  )
})
test('sector catalogs reuse source reads, isolate maps, and keep canonical identity independent of order and cache', async () => {
  const source = fixture(),
    first = source.sector(3, 2),
    second = source.sector(3, 3, [[0, WET]])
  const rows = [
    { mapId: 'Other', sector: first },
    { mapId: 'Owned', sector: second },
    { mapId: 'Owned', sector: first },
  ]
  const catalog = await api.loadOriginalItemBirthTerrains(source.descriptor(rows), source.reader)
  assert.ok(catalog)
  assert.equal(source.reads.get(first.path), 1)
  assert.equal(source.reads.get(second.path), 1)
  assert.equal(source.reads.get(source.names.path), 1)
  const identity = catalog.identity,
    retained = catalog.terrainAt('Owned', [128, 192])
  const independent = catalog.terrainAt('Other', [128, 192])
  assert.equal(retained === independent, false, 'same SEC bytes cannot share a map-bound witness')
  assert.notEqual(retained.identity, independent.identity)
  assert.equal(catalog.terrainAt('Owned', [192, 192]).wading, true)
  // Fill beyond the fixed witness cache while retaining only bounded scalars.
  for (let index = 0; index < 4096; index++)
    catalog.terrainAt('Owned', [128 + Math.floor(index / 64), 192 + (index % 64)])
  catalog.terrainAt('Owned', [192, 193])
  catalog.terrainAt('Owned', [192, 194])
  const recaptured = catalog.terrainAt('Owned', [128, 192])
  assert.equal(recaptured === retained, false, 'least recently used witness is evicted after the bounded cache fills')
  assert.equal(recaptured.identity, retained.identity)
  api.assertOriginalItemBirthTerrain(retained)
  assert.equal(catalog.identity, identity)
  assert.equal(catalog.tiles.length, 0)
  const reversed = await api.loadOriginalItemBirthTerrains(source.descriptor([...rows].reverse()), source.reader)
  assert.ok(reversed)
  assert.equal(reversed.identity, identity)
  assert.deepEqual(
    reversed.sectors.map(sector => sector.identity),
    catalog.sectors.map(sector => sector.identity),
  )
  assert.equal(
    reversed.terrainAt('Owned', [128, 192]) === recaptured,
    false,
    'separate world catalogs never share a mutable witness cache',
  )
  // Caller mutations after intake cannot alter live metadata or coverage.
  source.files.get(first.path)!.fill(0)
  assert.equal(catalog.terrainAt('Owned', [129, 193]).wading, false)
  assert.equal(catalog.identity, identity)
})
test('sector catalog identity binds source metadata and source entries while permitting file relocation', async () => {
  const source = fixture(),
    sector = source.sector(3, 2),
    descriptor = source.descriptor([{ mapId: 'Owned', sector }])
  const original = await api.loadOriginalItemBirthTerrains(descriptor, source.reader)
  assert.ok(original)
  const moved = structuredClone(descriptor)
  moved.sectors[0]!.sector.path = 'moved/sector.sec'
  moved.sectors[0]!.tileNames.path = 'moved/names.mes'
  source.files.set('moved/sector.sec', source.files.get(sector.path)!)
  source.files.set('moved/names.mes', source.files.get(source.names.path)!)
  const relocated = await api.loadOriginalItemBirthTerrains(moved, source.reader)
  assert.ok(relocated)
  assert.equal(relocated.identity, original.identity, 'packaging paths do not replace native source identities')
  const renamed = structuredClone(descriptor)
  renamed.sectors[0]!.tileNames.sourceEntry = 'art/tile/other.mes'
  const renamedCatalog = await api.loadOriginalItemBirthTerrains(renamed, source.reader)
  assert.ok(renamedCatalog)
  assert.notEqual(renamedCatalog.identity, original.identity)
  const changed = structuredClone(descriptor),
    bytes = Buffer.from('{0}{dry/s 5}\n')
  changed.sectors[0]!.tileNames.path = 'source/changed.mes'
  changed.sectors[0]!.tileNames.sha256 = hash(bytes)
  source.files.set('source/changed.mes', bytes)
  const altered = await api.loadOriginalItemBirthTerrains(changed, source.reader)
  assert.ok(altered)
  assert.notEqual(altered.identity, original.identity)
  assert.equal(altered.terrainAt('Owned', [128, 192]).wading, true)
  assert.notEqual(altered.terrainAt('Owned', [128, 192]).identity, original.terrainAt('Owned', [128, 192]).identity)
})
test('sector intake rejects exact-schema, provenance, collision, coordinate and metadata failures', async () => {
  const source = fixture(),
    sector = source.sector(3, 2),
    valid = source.descriptor([{ mapId: 'Owned', sector }])
  const badSchema: unknown[] = [
    { ...valid, tiles: [] },
    { ...valid, version: 3 },
    { ...valid, profile: 'unreviewed' },
    { ...valid, sectors: [] },
    { ...valid, sectors: Array.from({ length: 4097 }, () => valid.sectors[0]) },
    { ...valid, sectors: [{ ...valid.sectors[0], location: [128, 192] }] },
    { ...valid, sectors: [{ ...valid.sectors[0], mapId: 'maps/Owned' }] },
    { ...valid, sectors: [{ ...valid.sectors[0], sector: { ...sector, path: '../source.sec' } }] },
  ]
  for (const descriptor of badSchema)
    await assert.rejects(api.loadOriginalItemBirthTerrains(descriptor, source.reader), /invalid terrain/)
  await assert.rejects(
    api.loadOriginalItemBirthTerrains(
      source.descriptor([
        { mapId: 'Owned', sector },
        { mapId: 'Owned', sector },
      ]),
      source.reader,
    ),
    /duplicate or conflicting/,
  )
  const collision = structuredClone(valid)
  collision.sectors.push({ ...collision.sectors[0]!, sector: { ...sector, path: 'source/alias.sec' } })
  source.files.set('source/alias.sec', source.files.get(sector.path)!)
  await assert.rejects(api.loadOriginalItemBirthTerrains(collision, source.reader), /duplicate or conflicting/)
  const badHash = structuredClone(valid)
  badHash.sectors[0]!.sector.sha256 = '0'.repeat(64)
  await assert.rejects(api.loadOriginalItemBirthTerrains(badHash, source.reader), /hash differs/)
  const absent = structuredClone(valid)
  absent.sectors[0]!.tileNames.path = 'source/missing.mes'
  await assert.rejects(api.loadOriginalItemBirthTerrains(absent, source.reader), /missing bounded/)
  await assert.rejects(
    api.loadOriginalItemBirthTerrains(valid, {
      async readBytes() {
        throw Error('owned reader rejection')
      },
    }),
    /owned reader rejection/,
  )
  const conflicting = structuredClone(valid)
  conflicting.sectors.push({
    ...conflicting.sectors[0]!,
    mapId: 'Other',
    sector: { ...sector, sourceEntry: 'maps/elsewhere/0.sec' },
  })
  await assert.rejects(api.loadOriginalItemBirthTerrains(conflicting, source.reader), /conflicting source file/)
  const outside = source.sector(0x2000000, 0)
  await assert.rejects(
    api.loadOriginalItemBirthTerrains(source.descriptor([{ mapId: 'Owned', sector: outside }]), source.reader),
    /native location bounds/,
  )
  const unknown = source.sector(4, 2, [[4095, 0x00800180]])
  await assert.rejects(
    api.loadOriginalItemBirthTerrains(source.descriptor([{ mapId: 'Owned', sector: unknown }]), source.reader),
    /metadata is unresolved/,
  )
  const unsupported = source.sector(5, 2, [[4095, 0x10000000]])
  await assert.rejects(
    api.loadOriginalItemBirthTerrains(source.descriptor([{ mapId: 'Owned', sector: unsupported }]), source.reader),
    /Unsupported ground family/,
  )
  assert.equal(await api.loadOriginalItemBirthTerrains(null, source.reader), null)
})
test('sector intake enforces source closure and individual byte bounds before retaining a catalog', async () => {
  const source = fixture(),
    sector = source.sector(3, 2),
    oversized = source.descriptor([{ mapId: 'Owned', sector }])
  source.files.set(sector.path, Buffer.alloc(8 * 1024 * 1024 + 1))
  await assert.rejects(api.loadOriginalItemBirthTerrains(oversized, source.reader), /missing bounded source file/)
  const bounded = fixture(),
    shared = bounded.sector(3, 2),
    names = Buffer.alloc(4 * 1024 * 1024, 32)
  const prefix = Buffer.from('{0}{dry 5}\n')
  prefix.copy(names)
  const rows = Array.from({ length: 17 }, (_, index) => {
    const tileNames = { path: `source/names-${index}.mes`, sourceEntry: 'art/tile/tilename.mes', sha256: hash(names) }
    bounded.files.set(tileNames.path, names)
    return { mapId: `Owned${index}`, sector: shared, tileNames }
  })
  await assert.rejects(
    api.loadOriginalItemBirthTerrains(bounded.descriptor(rows), bounded.reader),
    /closure exceeds bounded intake/,
  )
})
