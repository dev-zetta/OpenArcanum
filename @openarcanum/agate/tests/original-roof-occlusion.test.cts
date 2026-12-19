// SPDX-License-Identifier: GPL-3.0-or-later
import type * as RoofApi from '../dist-types/shared/render/OriginalRoofOcclusion'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: typeof RoofApi
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const output = await build({
    stdin: {
      contents: "export * from './shared/render/OriginalRoofOcclusion'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-roof-occlusion.ts',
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
type Point = RoofApi.OriginalRoofPoint
const EMPTY = 0xffffffff,
  FILL = 0x2000,
  FADE = 0x1000
// Owned table and shade values. No retail table/MES bytes are redistributed.
function profile(coverage: Uint8Array = new Uint8Array(208).fill(1)) {
  return api.parseOriginalRoofOcclusionProfile(coverage, { full: 241, partial: 113, transparent: 7 })
}
function aid(piece = 8, flags = 0) {
  return (
    (0xa0000000 | (3 << 19) | ((piece < 9 ? piece : piece - 9) << 14) | (2 << 4) | (piece >= 9 ? 1 : 0) | flags) >>> 0
  )
}
function fixture(rows: readonly (readonly [number, number, number])[], unknown: readonly Point[] = []) {
  const cells = new Map(rows.map(([x, y, word]) => [`${x},${y}`, word])),
    queries: number[][] = [],
    uncovered = new Set(unknown.map(p => p.join(',')))
  const host: RoofApi.OriginalRoofHost = {
    readRoof(location) {
      queries.push([...location])
      return uncovered.has(location.join(','))
        ? { covered: false }
        : { covered: true, aid: cells.get(location.join(',')) ?? EMPTY }
    },
  }
  return { cells, queries, uncovered, host }
}
const locations = (changes: readonly RoofApi.OriginalRoofChange[]) => changes.map(row => [...row.location])

test('profile captures coverage and source shade bytes, freezes rows and rejects forged branding', () => {
  const bytes = new Uint8Array(208),
    shades = { full: 241, partial: 113, transparent: 7 }
  bytes[17] = 9
  const p = api.parseOriginalRoofOcclusionProfile(bytes, shades)
  bytes.fill(255)
  shades.full = 0
  assert.deepEqual([p.coverage.length, p.coverage[17], p.coverage[18], p.shades.full], [208, 9, 0, 241])
  for (const row of [p, p.coverage, p.shades]) assert.equal(Object.isFrozen(row), true)
  assert.throws(() => new api.OriginalRoofOcclusion({ ...p }), /Unbranded/)
  assert.throws(() => api.originalRoofShadeCorners({ ...p }, 0), /Unbranded/)
})

test('profile rejects aliased byte kinds, proxies without reads and invalid dimensions/shades', () => {
  let traps = 0
  const proxy = new Proxy(new Uint8Array(208), {
    get() {
      traps++
      throw Error('unexpected getter')
    },
  })
  assert.throws(() => api.parseOriginalRoofOcclusionProfile(proxy, { full: 1, partial: 2, transparent: 3 }), /208/)
  assert.equal(traps, 0)
  assert.throws(() => profile(new Uint16Array(104) as unknown as Uint8Array), /208/)
  assert.throws(() => profile(new Uint8Array(207)), /208/)
  assert.throws(
    () =>
      api.parseOriginalRoofOcclusionProfile(new Uint8Array(new SharedArrayBuffer(208)), {
        full: 1,
        partial: 2,
        transparent: 3,
      }),
    /Shared/,
  )
  for (const value of [-1, 256, 1.5, NaN])
    assert.throws(
      () => api.parseOriginalRoofOcclusionProfile(new Uint8Array(208), { full: value, partial: 2, transparent: 3 }),
      /shade/,
    )
})

test('Roof selectors preserve full source AIDs and distinguish fill from fade', () => {
  for (let piece = 0; piece < 13; piece++) {
    assert.equal(api.originalRoofPiece(aid(piece)), piece)
    assert.equal(api.originalRoofFill(aid(piece, FILL)), true)
    assert.equal(api.originalRoofFade(aid(piece, FILL)), false)
    assert.equal(api.originalRoofFade(aid(piece, FADE)), true)
    assert.equal(api.originalRoofFill(aid(piece, FADE)), false)
  }
  for (const word of [EMPTY, 0, 0x10000000])
    assert.deepEqual(
      [api.originalRoofPiece(word), api.originalRoofFill(word), api.originalRoofFade(word)],
      [-1, false, false],
    )
  assert.deepEqual(api.normalizeOriginalRoofLocation([0, 1]), [2, 2])
  assert.deepEqual(api.normalizeOriginalRoofLocation([0xffffffff, 0xffffffff]), [0xfffffffe, 0xfffffffe])
})

test('all thirteen piece decisions use the original local X/Y, independently of coverage bytes', () => {
  // Each row lists fill=true localX values, with four original-Y rows.
  const expected = [
    ['', '', '012', '012'],
    ['012', '012', '012', '012'],
    ['', '', '0123', '0123'],
    ['012', '012', '0123', '0123'],
    ['012', '012', '012', ''],
    ['0123', '0123', '0123', '012'],
    ['23', '23', '0123', '0123'],
    ['', '', '23', '23'],
    ['0123', '0123', '0123', '0123'],
    ['23', '23', '23', ''],
    ['0123', '0123', '0123', ''],
    ['23', '23', '23', '23'],
    ['0123', '0123', '0123', '23'],
  ]
  for (let piece = 0; piece < 13; piece++)
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        const h = fixture([[10, 10, aid(piece)]]),
          state = new api.OriginalRoofOcclusion(profile(new Uint8Array(208)))
        const result = state.refresh([8 + x, 8 + y], h.host),
          wanted = expected[piece][y].includes(String(x))
        assert.equal(result.changes.length, wanted ? 1 : 0, `piece${piece} local${x},${y}`)
        assert.equal(api.originalRoofFill(state.aid([8 + x, 8 + y], h.host)), wanted)
        assert.equal(h.cells.get('10,10'), aid(piece), 'source word unchanged')
      }
})

test('native write-before-depth-first flood order and loop termination preserve the connected topology', () => {
  const points: Point[] = [
    [10, 10],
    [14, 10],
    [14, 14],
    [10, 14],
    [6, 10],
    [10, 6],
  ]
  const h = fixture(points.map(([x, y]) => [x, y, aid()])),
    state = new api.OriginalRoofOcclusion(profile())
  const result = state.refresh([10, 10], h.host)
  assert.deepEqual(locations(result.changes), [
    [10, 10],
    [14, 10],
    [14, 14],
    [10, 14],
    [6, 10],
    [10, 6],
  ])
  assert.equal(result.cells.length, 6)
  assert.equal(h.queries.length < 100, true)
  assert.equal(
    result.changes.every(row => row.previousAid === aid() && row.aid === (aid() | FILL) >>> 0),
    true,
  )
  assert.equal(
    [...h.cells.values()].every(word => word === aid()),
    true,
  )
})

test('entered-direction barriers stop only the exact native segments', () => {
  const cases: [Point, number[]][] = [
    [
      [6, 10],
      [0, 1, 4],
    ],
    [
      [10, 14],
      [0, 2, 7],
    ],
    [
      [14, 10],
      [9, 11, 7],
    ],
    [
      [10, 6],
      [4, 10, 9],
    ],
  ]
  for (const [neighbor, barriers] of cases)
    for (let piece = 0; piece < 13; piece++) {
      const h = fixture([
          [10, 10, aid()],
          [neighbor[0], neighbor[1], aid(piece)],
        ]),
        state = new api.OriginalRoofOcclusion(profile())
      state.refresh([10, 10], h.host)
      assert.equal(
        api.originalRoofFill(state.aid(neighbor, h.host)),
        !barriers.includes(piece),
        `neighbor${neighbor.join(',')} piece${piece}`,
      )
    }
})

test('matching fill returns before neighbor reads, and missing current roof returns without a flood', () => {
  for (const word of [aid(8, FILL), EMPTY]) {
    const h = fixture([[10, 10, word]]),
      state = new api.OriginalRoofOcclusion(profile())
    assert.equal(state.refresh([10, 10], h.host).changes.length, 0)
    assert.deepEqual(h.queries, [[10, 10]])
  }
})

test('fill transitions preserve fade/palette/number/flip and remove overrides when source is restored', () => {
  const source = aid(1, FILL | FADE),
    h = fixture([[10, 10, source]]),
    state = new api.OriginalRoofOcclusion(profile())
  const off = state.refresh([11, 10], h.host)
  assert.equal(off.changes[0].aid, (source & ~FILL) >>> 0)
  assert.equal(off.cells[0].sourceAid, source)
  const on = state.refresh([10, 10], h.host)
  assert.equal(on.changes[0].aid, source)
  assert.equal(on.cells.length, 0)
  assert.equal(h.cells.get('10,10'), source)
})

test('separate fade requests retain fill, ordered duplicate transitions and world isolation', () => {
  const source = aid(3, FILL),
    h = fixture([[10, 10, source]]),
    a = new api.OriginalRoofOcclusion(profile()),
    b = new api.OriginalRoofOcclusion(profile())
  const result = a.applyFades(
    [
      { location: [8, 9], enabled: true },
      { location: [10, 10], enabled: false },
      { location: [9, 11], enabled: true },
    ],
    h.host,
  )
  assert.deepEqual(
    result.changes.map(row => row.aid),
    [(source | FADE) >>> 0, source, (source | FADE) >>> 0],
  )
  assert.equal(api.originalRoofFill(a.aid([10, 10], h.host)), true)
  assert.equal(api.originalRoofFade(a.aid([10, 10], h.host)), true)
  assert.equal(b.aid([10, 10], h.host), source)
  assert.equal(h.cells.get('10,10'), source)
  assert.equal(Object.isFrozen(result), true)
  assert.equal(Object.isFrozen(result.cells[0].location), true)
})

test('known-empty fade-on preserves the native unchanged write attempt without inventing a roof', () => {
  const h = fixture([]),
    state = new api.OriginalRoofOcclusion(profile())
  const result = state.applyFades([{ location: [10, 10], enabled: true }], h.host)
  assert.deepEqual(result.changes, [{ location: [10, 10], sourceAid: EMPTY, previousAid: EMPTY, aid: EMPTY }])
  assert.equal(result.cells.length, 0)
  assert.equal(state.applyFades([{ location: [10, 10], enabled: false }], h.host).changes.length, 0)
})

test('coverage reads the original +3 cell and exact supplied segment/Y/X byte rather than a fill approximation', () => {
  const bytes = new Uint8Array(208)
  bytes[7 * 16 + 2 * 4 + 1] = 19
  const h = fixture([[10, 14, aid(7)]]),
    state = new api.OriginalRoofOcclusion(profile(bytes))
  assert.equal(state.covers([6, 11], 0, false, h.host), true)
  assert.deepEqual(h.queries, [[10, 14]])
  assert.equal(state.covers([7, 11], 0, false, h.host), false)
  assert.equal(state.covers([6, 11], 1, true, h.host), false)
})

test('coverage distinguishes ignored fade from fill suppression and preserves source-initial fade', () => {
  const h = fixture([[10, 10, aid(8, FADE)]]),
    state = new api.OriginalRoofOcclusion(profile())
  assert.equal(state.covers([6, 6], 0, false, h.host), false)
  assert.equal(state.covers([6, 6], 0, true, h.host), true)
  state.refresh([10, 10], h.host)
  assert.equal(state.covers([6, 6], 0, true, h.host), false)
})

test('disabled coverage does not read the host but fill/fade state still updates', () => {
  const h = fixture([[10, 10, aid()]]),
    state = new api.OriginalRoofOcclusion(profile())
  state.setEnabled(false)
  assert.equal(state.covers([6, 6], 0, true, h.host), false)
  assert.equal(h.queries.length, 0)
  assert.equal(state.refresh([10, 10], h.host).changes.length, 1)
  assert.equal(state.applyFades([{ location: [10, 10], enabled: true }], h.host).changes.length, 1)
  state.setEnabled(true)
  assert.equal(state.snapshot().enabled, true)
})

test('flood signed LOCATION borrow retains the high-word OR rather than independent coordinate wrap', () => {
  const h = fixture([[2, 6, aid()]]),
    state = new api.OriginalRoofOcclusion(profile())
  state.refresh([2, 6], h.host)
  assert.equal(
    h.queries.some(([x, y]) => x === 0xfffffffe && y === 0xfffffffe),
    true,
  )
  assert.equal(
    h.queries.some(([x, y]) => x === 0xfffffffe && y === 6),
    false,
  )
})

test('unknown sectors roll back a partially staged flood and preserve an earlier successful fade', () => {
  const h = fixture(
      [
        [10, 10, aid()],
        [14, 10, aid()],
      ],
      [[18, 10]],
    ),
    state = new api.OriginalRoofOcclusion(profile())
  state.applyFades([{ location: [10, 10], enabled: true }], h.host)
  const before = state.snapshot()
  assert.throws(() => state.refresh([10, 10], h.host), /Uncovered roof cell 18,10/)
  assert.deepEqual(state.snapshot(), before)
  assert.equal(api.originalRoofFill(state.aid([10, 10], h.host)), false)
  assert.equal(h.cells.get('10,10'), aid())
})

test('host exceptions/reentry and later source mutation reject without publishing pending overrides', () => {
  const h = fixture([[10, 10, aid()]]),
    state = new api.OriginalRoofOcclusion(profile())
  const bad: RoofApi.OriginalRoofHost = {
    readRoof() {
      state.snapshot()
      return { covered: true, aid: aid() }
    },
  }
  assert.throws(() => state.refresh([10, 10], bad), /reentry/)
  assert.equal(state.snapshot().cells.length, 0)
  const throwing: RoofApi.OriginalRoofHost = {
    readRoof() {
      throw Error('owned read failure')
    },
  }
  assert.throws(() => state.refresh([10, 10], throwing), /owned read failure/)
  assert.equal(state.snapshot().cells.length, 0)
  state.applyFades([{ location: [10, 10], enabled: true }], h.host)
  const before = state.snapshot()
  h.cells.set('10,10', aid(7))
  assert.throws(() => state.aid([10, 10], h.host), /Source Roof ART changed/)
  assert.deepEqual(state.snapshot(), before)
})

test('a later failed fade request and unsupported source AID cannot commit earlier requests', () => {
  const h = fixture([
      [10, 10, aid()],
      [14, 10, 0x10000000],
    ]),
    state = new api.OriginalRoofOcclusion(profile())
  assert.throws(
    () =>
      state.applyFades(
        [
          { location: [10, 10], enabled: true },
          { location: [14, 10], enabled: true },
        ],
        h.host,
      ),
    /Invalid source/,
  )
  assert.equal(state.snapshot().cells.length, 0)
  assert.equal(state.aid([10, 10], h.host), aid())
  const asyncHost = {
    async readRoof() {
      return { covered: true, aid: aid() }
    },
  } as unknown as RoofApi.OriginalRoofHost
  assert.throws(() => state.refresh([10, 10], asyncHost), /Uncovered/)
})

test('reset restores source baselines and dispose releases state/rejects all subsequent operations', () => {
  const h = fixture([[10, 10, aid()]]),
    state = new api.OriginalRoofOcclusion(profile())
  state.refresh([10, 10], h.host)
  const prior = state.snapshot()
  state.reset()
  assert.equal(state.snapshot().cells.length, 0)
  assert.equal(prior.cells.length, 1)
  h.cells.set('10,10', aid(1))
  assert.equal(state.aid([10, 10], h.host), aid(1))
  state.dispose()
  state.dispose()
  for (const action of [
    () => state.snapshot(),
    () => state.refresh([10, 10], h.host),
    () => state.aid([10, 10], h.host),
    () => state.covers([10, 10], 0, true, h.host),
    () => state.reset(),
  ])
    assert.throws(action, /Disposed/)
})

test('shade corners preserve all thirteen native ART byte arrangements before GPU remapping', () => {
  const p = profile(),
    f = 241,
    m = 113,
    t = 7
  const expected = [
    [t, m, m, t],
    [m, f, m, t],
    [t, m, f, m],
    [m, f, f, m],
    [m, m, t, t],
    [f, f, m, m],
    [m, m, f, f],
    [t, t, m, m],
    [f, f, f, f],
    [m, t, t, m],
    [f, m, t, m],
    [m, t, m, f],
    [f, m, m, f],
  ]
  for (let n = 0; n < 13; n++) {
    const corners = api.originalRoofShadeCorners(p, n)
    assert.deepEqual(corners, expected[n])
    assert.equal(Object.isFrozen(corners), true)
  }
  assert.throws(() => api.originalRoofShadeCorners(p, 13), /segment/)
})
