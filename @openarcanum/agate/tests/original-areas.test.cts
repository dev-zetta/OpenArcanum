// SPDX-License-Identifier: GPL-3.0-or-later
import type * as Areas from '../dist-types/server/dialogue/OriginalAreas'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: typeof Areas
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const output = await build({
    stdin: {
      contents: "export * from './server/dialogue/OriginalAreas.ts';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'original-area-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as import('node:module') & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = (Module as typeof Module & { _nodeModulePaths(root: string): string[] })._nodeModulePaths(root)
  compiled._compile(output.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const source = (entry: string): Areas.OriginalAreaSource => ({ sourceEntry: entry, sha256: 'a'.repeat(64) })
const document = (): Areas.OriginalAreasDocument => ({
  format: 'openarcanum-original-areas',
  version: 1,
  sourceProfile: 'owned-area-v1',
  gamearea: {
    ...source('mes/gamearea.mes'),
    entries: [
      { id: 0, location: [0, 0] },
      { id: 1, location: [128, 128] },
      { id: 2, location: [256, 128] },
    ],
  },
  maplist: {
    ...source('rules/maplist.mes'),
    entries: [
      { id: 5000, areaId: 0, startMap: true },
      { id: 5017, areaId: 1, startMap: false },
      { id: 5018, areaId: 0, startMap: false },
    ],
  },
  sectors: [
    { ...source('maps/main/sector2_2.sec'), mapId: 5000, sector: [2, 2], townmapInfo: 3 },
    { ...source('maps/main/sector3_2.sec'), mapId: 5000, sector: [3, 2], townmapInfo: 3 },
    { ...source('maps/main/sector4_2.sec'), mapId: 5000, sector: [4, 2], townmapInfo: 5 },
  ],
})
const code =
  (expected: Areas.OriginalAreaError['code']) =>
  (error: unknown): boolean =>
    error instanceof api.OriginalAreaError && error.code === expected

test('explicit map areas bypass townmap lookup, including non-start map zero and null objects', () => {
  const areas = api.createOriginalAreas(document())
  assert.deepEqual(areas.areaOfObject(5017, [1, 1]).areaId, 1)
  assert.equal(areas.areaOfObject(5018, [1, 1]).areaId, 0)
  assert.equal(areas.areaOfObject(999, null).reason, 'null-object')
  assert.throws(() => areas.areaOfObject(999, [1, 1]), code('UNKNOWN_AREA_MAP'))
})

test('start-map area0 uses nearest Chebyshev origin and exact nonzero townmap identity', () => {
  const areas = api.createOriginalAreas(document())
  const found = areas.areaOfObject(5000, [190, 180])
  assert.equal(found.areaId, 1)
  assert.equal(found.reason, 'matching-townmap')
  assert.equal(found.nearestDistance, 62)
  assert.equal(found.townmapInfo, 3)
  assert.equal(found.provenance.length, 3, 'same origin/query SEC is deduplicated')
  assert.equal(areas.areaOfObject(5000, [200, 128]).areaId, 0, 'nearest area2 has different townmap5')
  assert.equal(areas.areaOfObject(5000, [200, 128]).reason, 'townmap-mismatch')
  assert.equal(areas.areaOfObject(5000, [256, 128]).areaId, 2)
})

test('strict distance ties keep the lower original ID, rather than nearest Euclidean origin', () => {
  const doc = document(),
    areas = api.createOriginalAreas(doc)
  assert.equal(areas.areaOfObject(5000, [192, 128]).areaId, 1, 'equal Chebyshev distances retain area1')
  const altered: Areas.OriginalAreasDocument = {
    ...doc,
    gamearea: {
      ...doc.gamearea,
      entries: [
        { id: 0, location: [0, 0] },
        { id: 1, location: [128, 128] },
        { id: 2, location: [140, 170] },
      ],
    },
  }
  const result = api.createOriginalAreas(altered).areaOfObject(5000, [170, 170])
  assert.equal(result.areaId, 2)
  assert.equal(result.nearestDistance, 30)
})

test('townmap zero is an original zero result, while undeclared source sectors fail', () => {
  const doc = document(),
    zero: Areas.OriginalAreasDocument = { ...doc, sectors: doc.sectors.map(row => ({ ...row, townmapInfo: 0 })) }
  const result = api.createOriginalAreas(zero).areaOfObject(5000, [160, 160])
  assert.equal(result.areaId, 0)
  assert.equal(result.reason, 'zero-townmap')
  assert.equal(result.nearestDistance, undefined)
  assert.throws(() => api.createOriginalAreas(doc).areaOfObject(5000, [64, 64]), code('UNDECLARED_AREA_SECTOR'))
  const missingOrigin = { ...doc, sectors: doc.sectors.filter(row => row.sector[0] !== 4) }
  assert.throws(
    () => api.createOriginalAreas(missingOrigin).areaOfObject(5000, [200, 128]),
    code('UNDECLARED_AREA_SECTOR'),
  )
})

test('area0 participates in nearest search and requires no separate origin-sector declaration', () => {
  const doc = document(),
    altered: Areas.OriginalAreasDocument = {
      ...doc,
      sectors: [...doc.sectors, { ...source('maps/main/sector0_0.sec'), mapId: 5000, sector: [0, 0], townmapInfo: 8 }],
    }
  const found = api.createOriginalAreas(altered).areaOfObject(5000, [40, 40])
  assert.equal(found.areaId, 0)
  assert.equal(found.reason, 'nearest-unknown')
  assert.equal(found.nearestDistance, 40)
})

test('catalogs are detached from their caller and resolution/provenance is immutable', () => {
  const doc = document(),
    areas = api.createOriginalAreas(doc)
  ;(doc.gamearea.entries[1]!.location as unknown as number[])[0] = 9999
  ;(doc.sectors[0] as { townmapInfo: number }).townmapInfo = 0
  ;(doc.maplist.entries[0] as { areaId: number }).areaId = 2
  const found = areas.areaOfObject(5000, [160, 160])
  assert.equal(found.areaId, 1)
  assert.equal(found.provenance[0]!.sourceEntry, 'rules/maplist.mes')
  assert.ok(
    Object.isFrozen(areas) &&
      Object.isFrozen(found) &&
      Object.isFrozen(found.provenance) &&
      found.provenance.every(Object.isFrozen),
  )
})

test('malformed or ambiguous catalogs fail before exposing a service', () => {
  const doc = document()
  const invalid: unknown[] = [
    null,
    { ...doc, version: 2 },
    { ...doc, extra: true },
    { ...doc, sourceProfile: '../invalid' },
    { ...doc, gamearea: { ...doc.gamearea, sha256: 'not-a-hash' } },
    { ...doc, gamearea: { ...doc.gamearea, sourceEntry: '../gamearea.mes' } },
    {
      ...doc,
      gamearea: {
        ...doc.gamearea,
        entries: [
          { id: 0, location: [0, 0] },
          { id: 2, location: [2, 2] },
        ],
      },
    },
    { ...doc, maplist: { ...doc.maplist, entries: [...doc.maplist.entries, doc.maplist.entries[0]] } },
    { ...doc, maplist: { ...doc.maplist, entries: doc.maplist.entries.map(row => ({ ...row, startMap: true })) } },
    { ...doc, maplist: { ...doc.maplist, entries: [{ id: 5000, areaId: 99, startMap: true }] } },
    { ...doc, sectors: [...doc.sectors, doc.sectors[0]] },
    { ...doc, sectors: [{ ...doc.sectors[0], mapId: 123 }] },
    { ...doc, sectors: [{ ...doc.sectors[0], townmapInfo: 0x100000000 }] },
  ]
  for (const value of invalid)
    assert.throws(() => api.createOriginalAreas(value as Areas.OriginalAreasDocument), code('INVALID_AREA_CATALOG'))
})

test('runtime coordinates require an explicit transpose; only unsigned original tile pairs are accepted', () => {
  const doc = document(),
    areas = api.createOriginalAreas({
      ...doc,
      sectors: [...doc.sectors, { ...source('maps/main/sector2_3.sec'), mapId: 5000, sector: [2, 3], townmapInfo: 3 }],
    })
  for (const value of [
    [-1, 0],
    [0.5, 0],
    [0, NaN],
    [0, 0, 0],
    [0, 0x100000000],
  ])
    assert.throws(() => areas.areaOfObject(5000, value as [number, number]), code('INVALID_AREA_LOCATION'))
  const runtimePosition = [160, 200] as const
  assert.equal(areas.areaOfObject(5000, [runtimePosition[1], runtimePosition[0]]).areaId, 0)
  assert.equal(areas.areaOfObject(5000, runtimePosition).areaId, 1)
})
