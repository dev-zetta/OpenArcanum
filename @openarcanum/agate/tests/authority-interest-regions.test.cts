// SPDX-License-Identifier: GPL-3.0-or-later
// Pure projection checks; callers remain responsible for exact authoritative
// actor admission, pending poses and world/map identities.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: "export * from './server/authority/AuthorityInterestRegions';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-authority-interest-regions.ts',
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
const actor = (actorId = 'controlled:0', mapId = 'Owned', x = 12, y = 9) => ({ actorId, mapId, location: [x, y] })

test('the named modern policy projects fixed authority regions in the existing world coordinate convention', () => {
  assert.equal(api.AUTHORITY_INTEREST_PROFILE, 'approved-interest-regions-v1')
  assert.equal(api.AUTHORITY_INTEREST_REGION_WIDTH, 1280)
  assert.equal(api.AUTHORITY_INTEREST_REGION_HEIGHT, 900)
  // Independent arithmetic: ((12-9)*40, (12+9)*20)=(120,420).
  assert.deepEqual(api.authorityInterestRegions('Owned', [actor()]), [{ x: -520, y: -30, width: 1280, height: 900 }])
  assert.deepEqual(api.authorityInterestRegions('Other', [actor()]), [])
  assert.deepEqual(api.authorityInterestRegions('Owned', []), [])
})

test('map-scoped multiple controlled actors yield deterministic unique regions regardless of input order', () => {
  const rows = [
    actor('a', 'Owned', 20, 10),
    actor('b', 'Other', 40, 20),
    actor('c', 'Owned', 1, 2),
    actor('d', 'Owned', 20, 10),
  ]
  const result = api.authorityInterestRegions('Owned', rows)
  assert.deepEqual(result, [
    { x: -680, y: -390, width: 1280, height: 900 },
    { x: -240, y: 150, width: 1280, height: 900 },
  ])
  assert.deepEqual(api.authorityInterestRegions('Owned', [...rows].reverse()), result)
  assert.deepEqual(api.authorityInterestRegions('Other', rows), [{ x: 160, y: 750, width: 1280, height: 900 }])
})

test('regions are frozen detached values and never expose or freeze authoritative actor inputs', () => {
  const row = actor(),
    actors = [row],
    result = api.authorityInterestRegions('Owned', actors)
  assert.equal(Object.isFrozen(result), true)
  assert.equal(Object.isFrozen(result[0]), true)
  assert.equal(Object.isFrozen(actors), false)
  assert.equal(Object.isFrozen(row), false)
  assert.equal(Object.isFrozen(row.location), false)
  row.location[0] = 50
  row.mapId = 'Other'
  actors.push(actor('later'))
  assert.deepEqual(result, [{ x: -520, y: -30, width: 1280, height: 900 }])
  assert.deepEqual(Object.keys(result[0]).sort(), ['height', 'width', 'x', 'y'])
})

test('the actor-only projection excludes camera/observer metadata and rejects duplicate actor identities', () => {
  for (const row of [
    { ...actor(), camera: [1000, 1000] },
    { ...actor(), observers: 20 },
    { ...actor(), role: 'observer' },
  ]) {
    assert.throws(() => api.authorityInterestRegions('Owned', [row]), /authoritative actor pose/)
  }
  assert.throws(
    () => api.authorityInterestRegions('Owned', [actor(), actor('controlled:0', 'Other', 50, 60)]),
    /duplicate authoritative actor pose/,
  )
  // The helper cannot authenticate a literal actorId. Callers choose the exact
  // controlled actors; no observer count or client viewport is part of its API.
})

test('invalid, sparse, accessor-backed or oversized projections fail before they can grant regions', () => {
  for (const point of [[-1, 0], [NaN, 0], [Infinity, 0], [0.5, 0], [0x80000000, 0], [0], [0, 0, 0]]) {
    assert.throws(
      () => api.authorityInterestRegions('Owned', [{ ...actor(), location: point }]),
      /authoritative actor pose/,
    )
  }
  assert.throws(
    () => api.authorityInterestRegions('Owned', [{ ...actor('foreign', 'Other'), location: [NaN, 0] }]),
    /authoritative actor pose/,
    'even out-of-map inputs must be valid projections',
  )
  for (const mapId of ['', 'bad\nmap', null])
    assert.throws(() => api.authorityInterestRegions(mapId, []), /authoritative actor projection/)
  assert.throws(() => api.authorityInterestRegions('Owned', new Array(1)), /authoritative actor projection/)
  assert.throws(
    () =>
      api.authorityInterestRegions(
        'Owned',
        Array.from({ length: 4097 }, (_, index) => actor(String(index))),
      ),
    /authoritative actor projection/,
  )
  let reads = 0
  const row = Object.defineProperty({ actorId: 'controlled:0', mapId: 'Owned' }, 'location', {
    enumerable: true,
    get() {
      reads++
      return [12, 9]
    },
  })
  assert.throws(() => api.authorityInterestRegions('Owned', [row]), /authoritative actor pose/)
  const rows = Object.defineProperty(new Array(1), '0', {
    enumerable: true,
    get() {
      reads++
      return actor()
    },
  })
  assert.throws(() => api.authorityInterestRegions('Owned', rows), /plain authoritative actor array/)
  assert.equal(reads, 0, 'plain data validation does not invoke projection accessors')
})

test('large admitted coordinates preserve exact modern geometry without native signed32 wrapping', () => {
  assert.deepEqual(api.authorityInterestRegions('Owned', [actor('edge', 'Owned', 0x7fffffff, 0)]), [
    { x: 85899345240, y: 42949672490, width: 1280, height: 900 },
  ])
})

test('actor accessors cannot shrink the projection and omit invalid or duplicate later actors', () => {
  for (const later of [{ ...actor('invalid'), location: [NaN, 0] }, actor()]) {
    let reads = 0
    const rows = [actor(), later]
    Object.defineProperty(rows, '0', {
      enumerable: true,
      configurable: true,
      get() {
        reads++
        rows.length = 1
        return actor()
      },
    })
    assert.throws(() => api.authorityInterestRegions('Owned', rows), /plain authoritative actor array/)
    assert.equal(reads, 0, 'projection entry accessors are rejected without invocation')
    assert.equal(rows.length, 2, 'a malformed later actor cannot be removed while granting a region')
  }
  let reads = 0
  const first = actor(),
    rows = [first, { ...actor('invalid'), location: [NaN, 0] }]
  Object.defineProperty(first, 'location', {
    enumerable: true,
    configurable: true,
    get() {
      reads++
      rows.length = 1
      return [12, 9]
    },
  })
  assert.throws(() => api.authorityInterestRegions('Owned', rows), /authoritative actor pose/)
  assert.equal(reads, 0, 'actor data fields never invoke accessors either')
  assert.equal(rows.length, 2)
})
