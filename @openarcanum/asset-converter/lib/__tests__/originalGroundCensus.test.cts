// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const api = require(
  process.env.ORIGINAL_GROUND_CENSUS_TEST_MODULE || '../../dist/src/maps/OriginalGroundCensus.cjs',
) as typeof import('../src/maps/OriginalGroundCensus.cjs')
const writer = require(
  process.env.ORIGINAL_REGION_WRITER_TEST_MODULE || '../../dist/src/maps/OriginalRegionWriter.cjs',
) as typeof import('../src/maps/OriginalRegionWriter.cjs')
import type { OriginalGroundCensusSourceBundle } from '../src/maps/OriginalGroundCensus.cjs'

const {
  createOriginalGroundCensusFixture: fixture,
  MAP,
  PREFIX,
  OWNER,
  HELD,
  OFF,
  OUTSIDE,
} = require('./fixtures/original-ground-census.cts') as import('./fixtures/original-ground-census.cts').OwnedOriginalGroundCensusFixtures
const clone = <T,>(value: T): T => structuredClone(value)
const fault = (action: () => unknown, detail: RegExp) => assert.throws(action, detail)

test('writer opt-in emits complete SEC and selected MOB closure while declaring every map MOB input', () => {
  const f = fixture(),
    map = JSON.parse(f.output.files.get(`${MAP}/Map.json`)!.toString())
  assert.equal(map.originalGroundCensus, `${MAP}/OriginalGroundCensus.json`)
  assert.deepEqual(JSON.parse(f.output.files.get(map.originalGroundCensus)!.toString()), f.census)
  assert.equal(f.census.sourceProfile, 'archive-editor-mob-v1')
  assert.equal(f.census.ordering, 'source-record-census-only')
  assert.equal(f.census.mobiles.length, 4)
  assert.equal(f.census.objects.length, 6)
  assert.equal(
    f.census.objects.some(row => row.sourceEntry.endsWith(`${OUTSIDE}.mob`)),
    false,
  )
  const held = f.census.objects.find(row => row.sourceEntry.endsWith(`${HELD}.mob`))!
  assert.equal(held.nonSpatialInventory, true)
  assert.equal(held.relativePath.includes('/Sector/1/4/'), true)
  assert.equal(
    f.census.objects.some(row => row.sourceEntry.endsWith(`${OFF}.mob`)),
    true,
  )
  const ordinary = writer.prepareOriginalRegion(f.options)
  assert.equal(ordinary.groundCensus, undefined)
  assert.equal(ordinary.files.has(`${MAP}/OriginalGroundCensus.json`), false)
  assert.equal(
    Object.hasOwn(JSON.parse(ordinary.files.get(`${MAP}/Map.json`)!.toString()), 'originalGroundCensus'),
    false,
  )
  for (const [name, bytes] of ordinary.files)
    if (name !== `${MAP}/Map.json`) assert.equal(bytes.equals(f.output.files.get(name)!), true, name)
})

test('runtime census retains only loaded unlisted-item reviews while auditing every map MOB', () => {
  const f = fixture(true),
    reviewed = f.options.reviewedUnlistedItems!
  assert.equal(reviewed.length, 2)
  assert.equal(f.census.mobiles.length, 7)
  assert.equal(f.census.objects.length, 7)
  assert.deepEqual(f.census.reviewedUnlistedItems, [reviewed[0]])
  const proof = api.verifyOriginalGroundCensusSourceBundle(f.census, f.bundle)
  assert.equal(proof.objects.length, 7)
  assert.deepEqual(proof.census.reviewedUnlistedItems, [reviewed[0]])
  assert.equal(
    f.census.mobiles.some(row => row.sourceEntry.endsWith(`${reviewed[1].itemId}.mob`)),
    true,
  )
  assert.equal(
    proof.objects.some(row => row.census.sourceEntry.endsWith(`${reviewed[1].itemId}.mob`)),
    false,
  )
})

test('out-of-region unlisted reviews still require exact original source identity before scoping', () => {
  const f = fixture(true),
    reviewed = f.options.reviewedUnlistedItems!.map(row => ({ ...row }))
  reviewed[1].sourceSha256 = '0'.repeat(64)
  fault(
    () => writer.prepareOriginalRegion({ ...f.options, includeGroundCensus: true, reviewedUnlistedItems: reviewed }),
    /reviewed unlisted inventory source mismatch/,
  )
})

test('SEC global ordinals and source spans survive mixed types and indistinguishable prototype/LOCATION pairs', () => {
  const f = fixture(),
    rows = f.census.objects.filter(row => row.storage === 'static')
  assert.deepEqual(
    rows.map(row => [row.ordinal, row.typeOrdinal, row.typeId]),
    [
      [0, 0, 2],
      [1, 0, 14],
      [2, 1, 2],
    ],
  )
  assert.equal(rows[0].relativePath === rows[2].relativePath, false)
  assert.equal(rows[0].source.offset + rows[0].source.length, rows[1].source.offset)
  assert.equal(rows[1].source.offset + rows[1].source.length, rows[2].source.offset)
  assert.equal(rows[2].source.offset + rows[2].source.length, f.bundle.sectorSources[0].bytes.length - 4)
  const other = writer.prepareOriginalRegion({
    ...f.options,
    includeGroundCensus: true,
    mobileSources: [...f.options.mobileSources].reverse(),
    expectedMobileEntries: [...f.options.expectedMobileEntries].reverse(),
    prototypes: new Map([...f.options.prototypes].reverse()),
  })
  assert.deepEqual(other.groundCensus, f.census)
})

test('actual source bytes and candidate documents mint an immutable private proof, not a descriptor-shaped permission', () => {
  const f = fixture(),
    supplied = clone(f.census) as any,
    proof = api.verifyOriginalGroundCensusSourceBundle(supplied, f.bundle)
  assert.doesNotThrow(() => api.assertOriginalGroundCensusProof(proof))
  for (const forged of [supplied, { ...proof }, clone(proof)])
    fault(() => api.assertOriginalGroundCensusProof(forged), /unminted source proof/)
  assert.equal(proof.objects.length, 6)
  assert.equal(Object.isFrozen(proof.objects[0].effectiveFields), true)
  const row = proof.objects.find(row => row.census.sourceEntry.endsWith(`${HELD}.mob`))!
  assert.equal(row.effectiveFields.FLAGS, 0x1000)
  assert.equal(api.originalGroundCensusObject(proof, row.census.relativePath) === row, true)
  assert.equal(api.matchesOriginalGroundCensusDocument(proof, row.census.relativePath, row.projectedDocument), true)
  const altered = clone(row.projectedDocument)
  altered.Item.worth = 999
  assert.equal(api.matchesOriginalGroundCensusDocument(proof, row.census.relativePath, altered), false)
  assert.equal(api.matchesOriginalGroundCensusDocument(proof, 'absent', {}), false)
  const identity = proof.identity
  supplied.objects.length = 0
  f.bundle.projectedDocuments.get(row.census.relativePath).Item.worth = 123
  f.bundle.mobileSources[0].bytes[0] ^= 1
  assert.equal(proof.identity, identity)
  assert.equal(proof.census.objects.length, 6)
  assert.equal(api.matchesOriginalGroundCensusDocument(proof, row.census.relativePath, row.projectedDocument), true)
  assert.equal(
    api.matchesOriginalGroundCensusDocument(
      proof,
      row.census.relativePath,
      f.bundle.projectedDocuments.get(row.census.relativePath),
    ),
    false,
  )
})

test('verification rejects changed SEC/MOB/PRO bytes before source projection callbacks', () => {
  for (const kind of ['sectorSources', 'mobileSources', 'prototypeSources'] as const) {
    const f = fixture(),
      rows = f.bundle[kind].map(row => ({ sourceEntry: row.sourceEntry, bytes: Buffer.from(row.bytes) }))
    rows[0].bytes[0] ^= 1
    let calls = 0
    fault(
      () =>
        api.verifyOriginalGroundCensusSourceBundle(f.census, {
          ...f.bundle,
          [kind]: rows,
          resolveArt: raw => {
            calls++
            return f.bundle.resolveArt(raw)
          },
        }),
      /source byte hash differs/,
    )
    assert.equal(calls, 0)
  }
})

test('independent complete map MOB inventory cannot omit even an unselected outside-region member', () => {
  const f = fixture(),
    outside = f.census.mobiles.find(row => row.sourceEntry.endsWith(`${OUTSIDE}.mob`))!
  fault(
    () =>
      api.verifyOriginalGroundCensusSourceBundle(f.census, {
        ...f.bundle,
        expectedMobileEntries: f.bundle.expectedMobileEntries.filter(entry => entry !== outside.sourceEntry),
      }),
    /incomplete mobile census|map MOB inventory differs/,
  )
  const truncated = clone(f.census) as any
  truncated.mobiles = truncated.mobiles.filter((row: any) => row.sourceEntry !== outside.sourceEntry)
  fault(
    () =>
      api.verifyOriginalGroundCensusSourceBundle(truncated, {
        ...f.bundle,
        mobileSources: f.bundle.mobileSources.filter(row => row.sourceEntry !== outside.sourceEntry),
      }),
    /incomplete mobile census|map MOB inventory differs/,
  )
})

test('source regeneration rejects repeated ordinals, substituted paths/spans/types and forged projection hashes', () => {
  const f = fixture()
  const mutations: ((value: any) => void)[] = [
    value => {
      value.objects = value.objects.filter((row: any) => !(row.storage === 'static' && row.ordinal === 1))
    },
    value => {
      const rows = value.objects.filter((row: any) => row.storage === 'static')
      rows[1].ordinal = 0
    },
    value => {
      value.objects[0].relativePath = `${MAP}/Sector/2/4/Container/forged.json`
    },
    value => {
      value.objects[0].source.offset++
    },
    value => {
      value.objects[0].type = 'Scenery'
    },
    value => {
      value.objects[0].projectedDocumentSha256 = '0'.repeat(64)
    },
    value => {
      value.objects.reverse()
    },
    value => {
      value.sourceProfile = 'native-aggregate-mob'
    },
  ]
  for (const mutate of mutations) {
    const forged = clone(f.census)
    mutate(forged)
    fault(() => api.verifyOriginalGroundCensusSourceBundle(forged, f.bundle), /Original ground census/)
  }
})

test('actual candidate document census and every source-projected field remain exact', () => {
  const f = fixture(),
    [path, document] = [...f.bundle.projectedDocuments][0]
  for (const change of ['missing', 'extra', 'private', 'source'] as const) {
    const docs = new Map([...f.bundle.projectedDocuments].map(([name, value]) => [name, clone(value)]))
    if (change === 'missing') docs.delete(path)
    if (change === 'extra') docs.set('extra', {})
    if (change === 'private') docs.get(path).UnexpectedGameplay = { inventory: [] }
    if (change === 'source') docs.get(path).Base.flags = ['Off']
    fault(
      () => api.verifyOriginalGroundCensusSourceBundle(f.census, { ...f.bundle, projectedDocuments: docs }),
      /actual projected document census differs|actual converted document differs/,
    )
  }
  const reordered = Object.fromEntries(Object.entries(document).reverse())
  const proof = api.verifyOriginalGroundCensusSourceBundle(f.census, {
    ...f.bundle,
    projectedDocuments: new Map(f.bundle.projectedDocuments).set(path, reordered),
  })
  assert.equal(api.matchesOriginalGroundCensusDocument(proof, path, reordered), true)
})

test('constructor copies precede opaque ART resolution and parsed source facts are frozen', () => {
  const f = fixture(),
    supplied = clone(f.census) as any,
    path = f.bundle.projectedDocuments.keys().next().value!
  let calls = 0
  const proof = api.verifyOriginalGroundCensusSourceBundle(supplied, {
    ...f.bundle,
    resolveArt: (raw, _field, source) => {
      calls++
      assert.equal(Object.isFrozen(source.fields), true)
      supplied.objects.length = 0
      f.bundle.projectedDocuments.get(path).Injected = true
      f.bundle.sectorSources[0].bytes[0] = 99
      return f.bundle.resolveArt(raw)
    },
  })
  assert.equal(calls > 0, true)
  assert.equal(proof.census.objects.length, 6)
  assert.equal(api.matchesOriginalGroundCensusDocument(proof, path, f.bundle.projectedDocuments.get(path)), false)
})

test('descriptor and document getters/proxies/sparse arrays reject without invoking caller code', () => {
  const f = fixture()
  let calls = 0
  const getter = clone(f.census)
  Object.defineProperty(getter, 'objects', {
    get() {
      calls++
      return []
    },
  })
  const proxy = new Proxy(
    {},
    {
      ownKeys() {
        calls++
        return []
      },
      getPrototypeOf() {
        calls++
        return Object.prototype
      },
    },
  )
  fault(() => api.readOriginalGroundCensus(getter), /plain data/)
  fault(() => api.readOriginalGroundCensus(proxy), /proxy/)
  const sparse = clone(f.census) as any
  sparse.objects = new Array(1)
  fault(() => api.readOriginalGroundCensus(sparse), /dense data/)
  const docs = new Map(f.bundle.projectedDocuments),
    path = docs.keys().next().value!
  docs.set(path, proxy)
  fault(
    () => api.verifyOriginalGroundCensusSourceBundle(f.census, { ...f.bundle, projectedDocuments: docs }),
    /proxies/,
  )
  assert.equal(calls, 0)
})

test('rejected asynchronous ART projections fault synchronously and consume their rejection', async () => {
  const f = fixture()
  fault(
    () =>
      api.verifyOriginalGroundCensusSourceBundle(f.census, {
        ...f.bundle,
        resolveArt: (() =>
          Promise.reject(
            new Error('unreviewed asynchronous ART'),
          )) as unknown as OriginalGroundCensusSourceBundle['resolveArt'],
      }),
    /finish synchronously/,
  )
  await Promise.resolve()
  await Promise.resolve()
})
