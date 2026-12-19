// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored scalar contexts and hand-derived integer witnesses.
// No source map, viewport, entity or clear-ray permission is minted here.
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
      contents: `export * from './server/authority/OriginalSpellGeometry'; export * from './server/authority/OriginalSpellAdmission';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'original-spell-geometry-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const loc = (low: number, high: number) => ({ low, high })
const iso = (x = 0n, y = 0n) => ({ mode: 'isometric', origin: { x, y }, limits: { x: 1000n, y: 2000n }, zoom: 0 })
const top = (zoom = 10, x = 1000n, y = 2000n) => ({
  mode: 'top-down',
  origin: { x, y },
  limits: { x: 1000n, y: 2000n },
  zoom,
})
const points = (bytes: Uint8Array) => {
  const output: [number, number][] = []
  for (let index = 0; index < bytes.length; index += 2)
    output.push([(bytes[index] << 24) >> 24, (bytes[index + 1] << 24) >> 24])
  return output
}
const unsupported = (fn: () => unknown) => assert.throws(fn, { code: 'UNSUPPORTED_ORIGINAL_SPELL_GEOMETRY' })

test('isometric projection retains native low/high axes and explicit nonzero origin', () => {
  const geometry = iso(123n, -77n)
  assert.deepEqual(api.originalSpellLocationXY(loc(3, 7), geometry), { x: 243n, y: 123n })
  assert.deepEqual(api.originalSpellLocationXY(loc(0, 0), geometry), { x: 83n, y: -77n })
  assert.deepEqual(api.originalSpellLocationXY(loc(0xffffffff, 0xffffffff), geometry), { x: 83n, y: 171798691723n })
})
test('projection wraps signed64 ADD rather than losing integer precision', () => {
  const geometry = iso(0x7ffffffffffffff0n, 0x7ffffffffffffff0n)
  assert.deepEqual(api.originalSpellLocationXY(loc(0, 2), geometry), {
    x: -9223372036854775784n,
    y: -9223372036854775784n,
  })
})
test('isometric centers invert with nonzero origin and signed64 shift', () => {
  const geometry = iso(123n, -77n)
  assert.deepEqual(api.originalSpellLocationAt({ x: 283n, y: 143n }, geometry), loc(3, 7))
  assert.deepEqual(api.originalSpellLocationAt({ x: 123n, y: -57n }, geometry), loc(0, 0))
  // Odd screen x is arithmetic-shifted before the two divisions.
  assert.deepEqual(api.originalSpellLocationAt({ x: 124n, y: -57n }, geometry), loc(0, 0))
})
test('unprojection fails without an output at map edges and asymmetric native guards', () => {
  assert.equal(api.originalSpellLocationAt({ x: 0n, y: -40n }, iso()), null)
  assert.equal(api.originalSpellLocationAt({ x: 0n, y: 0x80000000n }, iso()), null)
  assert.equal(api.originalSpellLocationAt({ x: 0n, y: -0x80000001n }, iso()), null)
  const geometry = { ...iso(), limits: { x: 3n, y: 7n } }
  assert.equal(api.originalSpellLocationAt({ x: 160n, y: 220n }, geometry), null)
  // Source first guard is lower-only, and second is upper-only. High words
  // are not silently discarded before those guards.
  assert.deepEqual(
    api.originalSpellLocationAt(
      { x: -0x200000000n, y: 0n },
      { ...iso(), limits: { x: 0x100000000n, y: 0x100000000n } },
    ),
    loc(0, 0),
  )
})
test('top-down zoom uses native signed division and explicit origin', () => {
  const geometry = top()
  assert.deepEqual(api.originalSpellLocationXY(loc(3, 7), geometry), { x: 970n, y: 2070n })
  assert.deepEqual(api.originalSpellLocationAt({ x: 975n, y: 2075n }, geometry), loc(3, 7))
  assert.deepEqual(api.originalSpellLocationAt({ x: 1009n, y: 1999n }, geometry), loc(0, 0))
  assert.equal(api.originalSpellLocationAt({ x: 1019n, y: 2000n }, geometry), null)
  unsupported(() => api.originalSpellLocationAt({ x: 0n, y: 0n }, top(0)))
})
test('neighbor applies all eight literal switch destinations with exact limits', () => {
  const geometry = iso(),
    expected = [
      [9, 19],
      [9, 20],
      [9, 21],
      [10, 21],
      [11, 21],
      [11, 20],
      [11, 19],
      [10, 19],
    ]
  expected.forEach(([x, y], direction) =>
    assert.deepEqual(api.originalSpellLocationInDirection(loc(10, 20), direction, geometry), loc(x, y)),
  )
  assert.equal(api.originalSpellLocationInDirection(loc(0, 0), 0, geometry), null)
  assert.equal(api.originalSpellLocationInDirection(loc(999, 1999), 4, geometry), null)
  assert.deepEqual(api.originalSpellLocationInDirection(loc(10, 20), 8, geometry), loc(10, 20))
  assert.deepEqual(api.originalSpellLocationInDirection(loc(10, 20), -1, geometry), loc(10, 20))
})
test('neighbor retains carry/borrow rather than wrapping into the opposite map edge', () => {
  const geometry = { ...iso(), limits: { x: 0x100000000n, y: 0x100000000n } }
  assert.deepEqual(
    api.originalSpellLocationInDirection(loc(0xfffffffe, 0xfffffffe), 4, geometry),
    loc(0xffffffff, 0xffffffff),
  )
  assert.equal(api.originalSpellLocationInDirection(loc(0xffffffff, 0xffffffff), 4, geometry), null)
  assert.equal(api.originalSpellLocationInDirection(loc(0, 0), 1, geometry), null)
})
test('rotation uses the native half-slope ties, all octants and same-location five', () => {
  const from = loc(10, 20),
    targets = [
      [9, 19],
      [9, 20],
      [9, 21],
      [10, 21],
      [11, 21],
      [11, 20],
      [11, 19],
      [10, 19],
    ]
  targets.forEach(([x, y], direction) => assert.equal(api.originalSpellRotationBetween(from, loc(x, y)), direction))
  assert.equal(api.originalSpellRotationBetween(from, from), 5)
  assert.equal(api.originalSpellRotationBetween(from, loc(14, 22)), 4)
  assert.equal(api.originalSpellRotationBetween(from, loc(15, 22)), 5)
  assert.equal(api.originalSpellRotationBetween(loc(0xffffffff, 0), loc(0, 1)), 1)
})
test('straight path includes initial callback and pads the last partial sample', () => {
  const geometry = top(1, 0n, 0n)
  assert.deepEqual(points(api.originalSpellStraightPath(loc(10, 10), loc(20, 10), geometry)), [
    [-9, 0],
    [-1, 0],
  ])
  assert.deepEqual(points(api.originalSpellStraightPath(loc(10, 10), loc(19, 10), geometry)), [[-9, 0]])
  assert.deepEqual(points(api.originalSpellStraightPath(loc(10, 10), loc(10, 10), geometry)), [[0, 0]])
  assert.deepEqual(points(api.originalSpellStraightPath(loc(20, 10), loc(10, 10), geometry)), [
    [9, 0],
    [1, 0],
  ])
})
test('native line tie selects the minor step before the sample and supports both major axes', () => {
  const geometry = top(1, 0n, 0n)
  assert.deepEqual(points(api.originalSpellStraightPath(loc(10, 10), loc(20, 15), geometry)), [
    [-9, 5],
    [-1, 0],
  ])
  assert.deepEqual(points(api.originalSpellStraightPath(loc(10, 10), loc(15, 20), geometry)), [
    [-5, 9],
    [0, 1],
  ])
  assert.deepEqual(points(api.originalSpellStraightPath(loc(20, 15), loc(10, 10), geometry)), [
    [9, -5],
    [1, 0],
  ])
})
test('path native byte capacity permits exactly100 samples and then returns zero', () => {
  const geometry = top(1, 0n, 0n),
    exact = api.originalSpellStraightPath(loc(0, 0), loc(999, 0), geometry)
  assert.equal(exact.length, 200)
  assert.deepEqual(points(exact).slice(0, 2), [
    [-9, 0],
    [-10, 0],
  ])
  assert.deepEqual(points(exact).at(-1), [-10, 0])
  assert.equal(api.originalSpellStraightPath(loc(0, 0), loc(1000, 0), geometry).length, 0)
  assert.equal(api.originalSpellStraightPath(loc(0, 0), loc(0xffffffff, 0), geometry).length, 0)
})
test('isometric path bytes are invariant under a shared origin translation', () => {
  const from = loc(3, 7),
    to = loc(4, 8),
    bytes = api.originalSpellStraightPath(from, to, iso())
  assert.deepEqual(points(bytes), [
    [0, 9],
    [0, 10],
    [0, 10],
    [0, 10],
    [0, 1],
  ])
  assert.deepEqual(api.originalSpellStraightPath(from, to, iso(500000000000n, -500000000000n)), bytes)
  assert.notEqual(api.originalSpellStraightPath(from, to, iso()), bytes)
})
test('returned path is detached and native parameter records are immutable inputs', () => {
  const from = Object.freeze(loc(3, 7)),
    to = Object.freeze(loc(4, 8)),
    geometry = Object.freeze({
      mode: 'isometric',
      origin: Object.freeze({ x: 0n, y: 0n }),
      limits: Object.freeze({ x: 1000n, y: 2000n }),
      zoom: 0,
    })
  const first = api.originalSpellStraightPath(from, to, geometry)
  first[0] = 123
  assert.equal(api.originalSpellStraightPath(from, to, geometry)[0], 0)
  assert.deepEqual(from, loc(3, 7))
})
test('ordinary-data admission rejects traps, invalid words and missing explicit globals', () => {
  let gets = 0
  const proxy = new Proxy(
    {},
    {
      get() {
        gets++
        throw new Error('trap')
      },
      ownKeys() {
        gets++
        throw new Error('trap')
      },
      getPrototypeOf() {
        gets++
        throw new Error('trap')
      },
    },
  )
  unsupported(() => api.originalSpellLocationXY(loc(0, 0), proxy))
  unsupported(() => api.originalSpellLocationXY(proxy, iso()))
  const accessor = {
    low: 0,
    get high() {
      gets++
      return 0
    },
  }
  unsupported(() => api.originalSpellLocationXY(accessor, iso()))
  unsupported(() => api.originalSpellLocationAt({ x: 0n, y: 0n }, { ...iso(), origin: proxy }))
  assert.equal(gets, 0)
  unsupported(() => api.originalSpellLocationXY(loc(-1, 0), iso()))
  unsupported(() => api.originalSpellLocationXY(loc(0, 0), { ...iso(), limits: { x: 0n, y: 1n } }))
  unsupported(() => api.originalSpellLocationXY(loc(0, 0), { ...iso(), limits: { x: 0x100000001n, y: 1n } }))
  unsupported(() => api.originalSpellLocationXY(loc(0, 0), { ...iso(), origin: { x: 0, y: 0n } }))
  unsupported(() => api.originalSpellLocationXY(loc(0, 0), { mode: 'isometric' }))
})
test('real geometry delegates compose with admission and cleanup every reached query', () => {
  const geometry = iso(123n, -77n),
    source = { id: 'source' },
    queries = new Set<object>(),
    seen: { low: number; high: number }[] = []
  const host = {
    sameActor: (a: object, b: object) => a === b,
    objectLocation: () => loc(3, 7),
    objectOffsetX: () => 0,
    objectOffsetY: () => 0,
    pathMakeStraight: (a: any, b: any) => api.originalSpellStraightPath(a, b, geometry),
    locationXY: (at: any) => api.originalSpellLocationXY(at, geometry),
    locationAt: (point: any) => {
      const at = api.originalSpellLocationAt(point, geometry)
      assert.notEqual(at, null, 'failed native out-parameter must not become a clear ray')
      return at
    },
    rotationBetween: api.originalSpellRotationBetween,
    locationInDirection: (at: any, direction: number) => api.originalSpellLocationInDirection(at, direction, geometry),
    queryLocation: (at: any) => {
      seen.push(at)
      const query = {}
      queries.add(query)
      return query
    },
    handles: () => [],
    cleanupQuery: (query: object) => assert.equal(queries.delete(query), true),
  }
  assert.deepEqual(api.traceOriginalSpellProjectileRay(source, loc(4, 8), host), {
    cost: 0,
    blocker: null,
    blockerType: null,
  })
  assert.ok(seen.length > 0)
  assert.equal(queries.size, 0)
  assert.deepEqual(seen[0], loc(3, 7))
})
