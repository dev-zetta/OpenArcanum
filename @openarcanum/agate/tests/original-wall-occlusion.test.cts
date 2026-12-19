// SPDX-License-Identifier: GPL-3.0-or-later
import type * as WallApi from '../dist-types/shared/render/OriginalWallOcclusion'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: typeof WallApi
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const output = await build({
    stdin: {
      contents: "export * from './shared/render/OriginalWallOcclusion'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-wall-occlusion.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(output.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})

// Independently authored small rays. No retail pattern arrays or bytes live here.
function source() {
  const bytes = new Uint8Array(5328),
    view = new DataView(bytes.buffer),
    base = 0x5a3e80
  const word = (address: number, value: number) => view.setInt32(address - base, value, true)
  word(0x5a3e90, 1)
  bytes.fill(1, 20, 36)
  bytes.set([1, 2, 4, 8], 36)
  const cell = (n: number, x: number, y: number, flags = 0) => {
    const a = 0x5a3ea8 + n * 12
    word(a, flags)
    word(a + 4, x)
    word(a + 8, y)
  }
  const pattern = (
    n: number,
    options: {
      flags?: number
      a?: number
      b?: number
      edgeA?: number
      edgeB?: number
      direction?: number
      suppress?: number[]
      quadrants?: number[][]
    } = {},
  ) => {
    const a = 0x5a3ff0 + n * 144
    word(a, options.flags ?? 0)
    word(a + 4, options.a ?? 26)
    word(a + 8, options.b ?? 26)
    word(a + 12, options.edgeA ?? 0)
    word(a + 16, options.edgeB ?? 0)
    word(a + 20, options.direction ?? 0)
    for (let j = 0; j < 10; j++) word(a + 24 + j * 4, options.suppress?.[j] ?? -1)
    for (let q = 0; q < 4; q++)
      for (let j = 0; j < 5; j++) word(a + 64 + q * 20 + j * 4, options.quadrants?.[q]?.[j] ?? -1)
  }
  for (let n = 0; n < 27; n++) cell(n, 1000 + n * 20, 1000)
  for (let n = 0; n < 34; n++) pattern(n)
  for (let n = 0; n < 8; n++) {
    word(0x5a5310 + n * 4, 1)
    word(0x5a5330 + n * 4, 0)
  }
  return { bytes, word, cell, pattern, parse: () => api.parseOriginalWallOcclusionProfile(bytes) }
}
function facts(
  id: string,
  location: readonly [number, number],
  rotation = 0,
  wallFlags = 0,
): WallApi.OriginalOcclusionWall {
  return { id, rotation, wallFlags, location, sectorId: `${location[0] >>> 6},${location[1] >>> 6}` }
}
function host(rows: WallApi.OriginalOcclusionWall[]) {
  const byId = new Map(rows.map(row => [row.id, row])),
    queries: number[][] = [],
    reads: string[] = [],
    roofs: number[][] = []
  const value: WallApi.OriginalWallOcclusionHost = {
    query(location) {
      queries.push([...location])
      return rows.filter(row => row.location[0] === location[0] && row.location[1] === location[1])
    },
    readWall(id) {
      reads.push(id)
      const row = byId.get(id)
      if (!row) throw Error('missing owned wall')
      return row
    },
    normalizeRoof(location) {
      const normalized = [location[0] - (location[0] % 4) + 2, location[1] - (location[1] % 4) + 2] as const
      roofs.push([...location])
      return normalized
    },
  }
  return { value, byId, queries, reads, roofs }
}
const near = (points: number[][]) => points.filter(row => row[0] < 1000 && row[1] < 1000)

test('private table parser copies bytes, preserves source fields and freezes detached rows', () => {
  const f = source()
  f.cell(0, -7, 11, 123)
  f.pattern(0, { flags: 0x30001, a: 0, suppress: [3, -1, 4] })
  f.bytes[10] = 99
  const p = f.parse()
  f.bytes.fill(255)
  assert.deepEqual(
    [p.byteLength, p.enabled, p.cells.length, p.patterns.length, p.directions.length],
    [5328, true, 27, 34, 8],
  )
  assert.deepEqual(p.cells[0], { sourceFlags: 123, offset: [-7, 11] })
  assert.deepEqual([p.patterns[0].sourceFlags, p.patterns[0].flags, p.quadrantWindow[10]], [0x30001, 1, 99])
  for (const row of [
    p,
    p.cells,
    p.cells[0],
    p.cells[0].offset,
    p.patterns[0].suppress,
    p.patterns[0].quadrantSuppress[0],
  ])
    assert.equal(Object.isFrozen(row), true)
  assert.throws(() => new api.OriginalWallOcclusion({ ...p }), /Unbranded/)
})

test('parser rejects byte proxy before traps and malformed fixed-layout indices', () => {
  let traps = 0
  const proxy = new Proxy(new Uint8Array(5328), {
    get() {
      traps++
      throw Error('unexpected byte access')
    },
  })
  assert.throws(() => api.parseOriginalWallOcclusionProfile(proxy), /intrinsic byte array/)
  assert.equal(traps, 0)
  assert.throws(
    () => api.parseOriginalWallOcclusionProfile(new Uint16Array(2664) as unknown as Uint8Array),
    /intrinsic byte array/,
  )
  assert.throws(() => api.parseOriginalWallOcclusionProfile(new Uint8Array(5312)), /5328/)
  for (const change of [
    (f: ReturnType<typeof source>) => f.word(0x5a3e90, 2),
    (f: ReturnType<typeof source>) => f.pattern(0, { a: 27 }),
    (f: ReturnType<typeof source>) => f.pattern(0, { direction: 8 }),
    (f: ReturnType<typeof source>) => f.pattern(0, { suppress: [-2] }),
  ]) {
    const f = source()
    change(f)
    assert.throws(() => f.parse(), /Invalid wall profile/)
  }
})

test('signed negative remainders use the retained prefix rather than wrapped quadrant indices', () => {
  const f = source()
  f.bytes[10] = 0x61
  f.bytes[15] = 0x02
  const state = new api.OriginalWallOcclusion(f.parse()),
    h = host([])
  assert.deepEqual([state.refresh([0, 0], h.value).anchor, state.snapshot().mask], [[2, 2], 0x61])
  assert.deepEqual([state.refresh([1, 1], h.value).anchor, state.snapshot().mask], [[2, 2], 0x02])
})

test('boundary query preserves all ordered wall adjustments and X branch precedence', () => {
  const f = source(),
    h = host([facts('first', [6, 6], 4), facts('second', [6, 6], 5), facts('third', [6, 6], 2)])
  const state = new api.OriginalWallOcclusion(f.parse()),
    value = state.refresh([6, 6], h.value)
  assert.deepEqual(h.queries[0], [6, 6])
  assert.deepEqual(value.anchor, [1, 2])
  assert.equal(h.queries.filter(row => row[0] === 6 && row[1] === 6).length, 1)
})

test('repeated boundary decrements retain native signed X packing underflow', () => {
  const f = source(),
    h = host(Array.from({ length: 8 }, (_, n) => facts(String(n), [2, 6], 4)))
  const state = new api.OriginalWallOcclusion(f.parse()),
    value = state.refresh([2, 6], h.value)
  assert.deepEqual(value.anchor, [0xfffffff7, 0xffffffff])
})

test('anchor cache uses mask overlap and disabled refresh retains existing state', () => {
  const f = source()
  f.bytes[20] = 3
  f.bytes[21] = 1
  const state = new api.OriginalWallOcclusion(f.parse()),
    h = host([])
  assert.equal(state.refresh([6, 6], h.value).recomputed, true)
  h.queries.length = 0
  assert.equal(state.refresh([7, 6], h.value).recomputed, false)
  assert.equal(state.snapshot().mask, 3)
  assert.equal(h.queries.length, 1) // Y-boundary query still precedes cache check.
  state.setEnabled(false)
  h.queries.length = 0
  const disabled = state.refresh([100, 100], h.value)
  assert.deepEqual([disabled.recomputed, disabled.mask, h.queries.length], [false, 3, 0])
})

test('first 22 nonfade rays stop on an empty head while fade rays continue through gaps', () => {
  const f = source()
  f.cell(0, 0, 0)
  f.pattern(0, { a: 0 })
  const noFade = host([])
  new api.OriginalWallOcclusion(f.parse()).refresh([3, 3], noFade.value)
  assert.deepEqual(near(noFade.queries), [[3, 2]])
  f.pattern(0, { flags: 1, a: 0 })
  const gap = host([facts('last', [5, 2])]),
    result = new api.OriginalWallOcclusion(f.parse()).refresh([3, 3], gap.value)
  assert.deepEqual(near(gap.queries), [
    [3, 2],
    [4, 2],
    [5, 2],
  ])
  assert.deepEqual(
    result.walls.map(row => [row.id, row.sideFlags]),
    [['last', 6]],
  )
})

test('complete rays suppress later rows globally and through each matching quadrant mask', () => {
  const f = source()
  f.cell(0, 0, 0)
  f.cell(1, 0, 10)
  f.cell(2, 0, 20)
  f.pattern(0, { a: 0, suppress: [1], quadrants: [[2]] })
  f.pattern(1, { flags: 1, a: 1 })
  f.pattern(2, { flags: 1, a: 2 })
  const h = host([facts('a', [3, 2]), facts('b', [4, 2]), facts('c', [5, 2])])
  new api.OriginalWallOcclusion(f.parse()).refresh([3, 3], h.value)
  assert.deepEqual(near(h.queries), [
    [3, 2],
    [4, 2],
    [5, 2],
  ])
})

test('a gap prevents suppression and the final twelve rows always query three cells', () => {
  const f = source()
  f.cell(0, 0, 0)
  f.cell(1, 0, 10)
  f.pattern(0, { a: 0, suppress: [22] })
  f.pattern(22, { a: 1 })
  const h = host([])
  new api.OriginalWallOcclusion(f.parse()).refresh([3, 3], h.value)
  assert.deepEqual(near(h.queries), [
    [3, 2],
    [3, 12],
    [4, 12],
    [5, 12],
  ])
})

test('rays use only the first returned wall and crossing sector coordinates remain exact', () => {
  const f = source()
  f.cell(0, 0, 0)
  f.pattern(0, { flags: 1, a: 0 })
  const first = facts('first', [64, 62]),
    second = facts('second', [64, 62])
  const h = host([first, second]),
    result = new api.OriginalWallOcclusion(f.parse()).refresh([65, 63], h.value)
  assert.deepEqual(near(h.queries).slice(0, 3), [
    [63, 62],
    [64, 62],
    [65, 62],
  ])
  assert.deepEqual(
    result.walls.map(row => [row.id, row.sectorId]),
    [['first', '1,0']],
  )
})

test('corner pass visits every row, selects rotation pairs and replaces earlier requests', () => {
  const f = source()
  f.cell(0, 0, 0)
  f.cell(1, 1, 0)
  f.pattern(0, { flags: 1, a: 0, b: 1, edgeB: 0x12 })
  const h = host([facts('left', [3, 2], 1), facts('right', [3, 2], 3)]),
    result = new api.OriginalWallOcclusion(f.parse()).refresh([3, 3], h.value)
  // left was the ray head (type0 -> both), then receives corner type2 -> right.
  assert.deepEqual(
    result.walls.map(row => [row.id, row.sideFlags]),
    [
      ['left', 4],
      ['right', 2],
    ],
  )
  assert.deepEqual(near(h.queries), [
    [3, 2],
    [4, 2],
    [5, 2],
    [3, 2],
  ])
})

test('protected walls still acquire/release shared roof references without flag writes', () => {
  const f = source()
  f.cell(0, 0, 0)
  f.pattern(0, { flags: 1, a: 0 })
  const a = facts('a', [3, 2], 0, 1),
    b = facts('b', [4, 2], 0, 0),
    h = host([a, b])
  const state = new api.OriginalWallOcclusion(f.parse()),
    initial = state.refresh([3, 3], h.value)
  assert.deepEqual(
    initial.walls.map(row => [row.id, row.sideFlags, row.protected]),
    [
      ['a', 0, true],
      ['b', 6, false],
    ],
  )
  assert.deepEqual(
    initial.changes.map(row => row.id),
    ['b'],
  )
  assert.deepEqual(
    initial.roofRequests.map(row => [row.location, row.enabled]),
    [
      [[2, 2], true],
      [[6, 2], true],
    ],
  )
  const reset = state.reset(h.value)
  assert.deepEqual(
    reset.changes.map(row => [row.id, row.sideFlags]),
    [['b', 0]],
  )
  assert.deepEqual(
    reset.roofRequests.map(row => row.enabled),
    [false, false],
  )
  assert.equal(reset.walls.length, 0)
})

test('same normalized roof emits only zero-to-one and one-to-zero request edges', () => {
  const f = source()
  f.cell(0, 0, 0)
  f.pattern(0, { flags: 1, a: 0 })
  const h = host([facts('a', [3, 2]), facts('b', [4, 2])])
  h.value.normalizeRoof = () => [2, 2]
  const state = new api.OriginalWallOcclusion(f.parse()),
    initial = state.refresh([3, 3], h.value)
  assert.deepEqual(initial.roofs, [{ location: [2, 2], count: 2 }])
  assert.equal(initial.roofRequests.length, 1)
  const reset = state.reset(h.value)
  assert.deepEqual(reset.roofRequests, [{ location: [2, 2], enabled: false }])
})

test('flush rereads current protection/source flags and retains the literal native comparison', () => {
  const f = source()
  f.cell(0, 0, 0)
  f.pattern(0, { flags: 1, a: 0 })
  const h = host([facts('wall', [3, 2], 0, 6)])
  const state = new api.OriginalWallOcclusion(f.parse()),
    value = state.refresh([3, 3], h.value)
  // Source already contains the same side bits, but native compares 6 to flags&~6=0.
  assert.equal(value.changes.length, 1)
  h.byId.set('wall', facts('wall', [3, 2], 0, 1))
  assert.equal(state.reset(h.value).changes.length, 0)
  assert.deepEqual(h.reads, ['wall', 'wall'])
})

test('callback faults/reentry and async queries publish no partial local state', () => {
  const f = source(),
    state = new api.OriginalWallOcclusion(f.parse()),
    h = host([])
  const throwing = {
    ...h.value,
    query() {
      throw Error('owned query fault')
    },
  }
  assert.throws(() => state.refresh([7, 7], throwing), /owned query fault/)
  assert.deepEqual([state.snapshot().anchor, state.snapshot().mask], [[0, 0], 0])
  assert.throws(
    () =>
      state.refresh([7, 7], {
        ...h.value,
        query() {
          state.setEnabled(false)
          return []
        },
      }),
    /reentry/,
  )
  assert.throws(
    () =>
      state.refresh([7, 7], {
        ...h.value,
        query: (() => Promise.resolve([])) as unknown as WallApi.OriginalWallOcclusionHost['query'],
      }),
    /bounded Wall query/,
  )
  assert.equal(state.refresh([7, 7], h.value).recomputed, true)
})

test('query snapshots preserve caller arrays, duplicate IDs reject, and disposed state rejects use', () => {
  const f = source(),
    state = new api.OriginalWallOcclusion(f.parse()),
    a = facts('a', [6, 6])
  const rows = Object.freeze([a, a]),
    h = host([])
  assert.throws(() => state.refresh([6, 6], { ...h.value, query: () => rows }), /Duplicate Wall/)
  assert.equal(rows.length, 2)
  state.dispose()
  assert.throws(() => state.snapshot(), /disposed/)
  assert.throws(() => state.refresh([0, 0], h.value), /disposed/)
})

test('native wall capacity is a modern fail-closed boundary without half-published requests', () => {
  const f = source()
  f.cell(0, 0, 0)
  f.cell(1, 1, 0)
  f.pattern(0, { flags: 1, a: 0, b: 1, edgeB: 3 })
  const h = host(Array.from({ length: 257 }, (_, n) => facts(String(n), [3, 2])))
  const state = new api.OriginalWallOcclusion(f.parse())
  assert.throws(() => state.refresh([3, 3], h.value), /Wall tracking capacity exceeded/)
  assert.deepEqual([state.snapshot().walls.length, state.snapshot().roofs.length, state.snapshot().mask], [0, 0, 0])
})
