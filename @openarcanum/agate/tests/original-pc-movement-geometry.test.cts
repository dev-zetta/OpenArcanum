// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  OriginalPcPlanningData,
  OriginalNpcPlanningRow,
  OriginalPcMovementGeometryRequest,
} from '../dist-types/server/authority/OriginalNpcPlanningSearch'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let query: typeof import('../dist-types/server/authority/OriginalNpcPlanningSearch').queryOriginalPcMovementGeometry
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    out = await build({
      stdin: {
        contents:
          "export {queryOriginalPcMovementGeometry} from './@openarcanum/agate/src/server/authority/OriginalNpcPlanningSearch'",
        resolveDir: root,
        loader: 'ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
      _compile(text: string, file: string): void
    }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(out.outputFiles[0]!.text, compiled.filename)
  query = compiled.exports.queryOriginalPcMovementGeometry
})
const handle = (low: number) => ({ low, high: 1 })
function row(id: number, type: number, extra: Partial<OriginalNpcPlanningRow> = {}): OriginalNpcPlanningRow {
  return {
    handle: handle(id),
    type,
    baseFlags: 0,
    currentArt: null,
    spellFlags: null,
    dead: null,
    portal: null,
    sceneryGoals: 'unavailable',
    ...extra,
  }
}
const wall = (id: number, piece: number, rotation = 5) =>
  row(id, 0, { currentArt: (0x10000000 | (piece << 14) | (rotation << 11)) >>> 0, spellFlags: 0 })
const portal = (id: number, extra: Partial<OriginalNpcPlanningRow> = {}) =>
  row(id, 1, {
    currentArt: (0x30000400 | (1 << 11)) >>> 0,
    portal: { flags: 1, open: false, unlock: 'bound' },
    ...extra,
  })
function fixture() {
  const rows = [row(1, 15)],
    loaded: { location: readonly [number, number]; rows: number[] }[] = []
  const data: OriginalPcPlanningData = {
      limits: [64, 64],
      coverage: [[0, 0]],
      rows,
      loaded,
      terrain: [],
      pcLeader: null,
      restrictionMode: 0,
    },
    request: OriginalPcMovementGeometryRequest = { actor: handle(1), from: [10, 10], direction: 5 }
  return { data, rows, loaded, request, run: (kind: 'scenery' | 'blocker' = 'scenery') => query(data, request, kind) }
}
test('PC scenery keeps linked Portal order after the complete current Wall query', () => {
  const f = fixture()
  f.rows.push(wall(2, 10), portal(3), portal(4))
  f.loaded.push({ location: [10, 10], rows: [1, 3, 2] })
  const before = JSON.stringify(f.data),
    r = f.run()
  assert.equal(r.matched, 1)
  assert.deepEqual(r.target, handle(4))
  assert.deepEqual(r.reachedRows, [1, 3])
  assert.deepEqual(r.portalStateRows, [])
  assert.deepEqual(r.portalPermissionRows, [])
  assert.equal(r.queries, 2)
  assert.equal(JSON.stringify(f.data), before)
})
test('a later hard Wall beats an earlier soft Wall without reading Portal state', () => {
  const f = fixture()
  f.rows.push(wall(2, 10), wall(3, 9), portal(4))
  f.loaded.push({ location: [10, 10], rows: [1, 2, 3] })
  const r = f.run()
  assert.equal(r.matched, 0)
  assert.equal(r.target, null)
  assert.deepEqual(r.reachedRows, [1, 2])
  assert.equal(r.queries, 1)
})
test('PC scenery checks the reverse-facing neighbor only after current Walls', () => {
  const f = fixture()
  f.rows.push(wall(2, 10, 1), portal(3))
  f.loaded.push({ location: [11, 10], rows: [1, 2] })
  const r = f.run()
  assert.equal(r.matched, 1)
  assert.deepEqual(r.target, handle(3))
  assert.equal(r.queries, 3)
})
test('a soft Wall with no Portal still matches and clears the frame blocker', () => {
  const f = fixture()
  f.rows.push(wall(2, 10))
  f.loaded.push({ location: [10, 10], rows: [1] })
  const r = f.run()
  assert.equal(r.matched, 1)
  assert.equal(r.target, null)
})
test('even directions do not acquire scenery lists or consume unavailable fields', () => {
  const f = fixture()
  f.rows.push(row(2, 0))
  f.loaded.push({ location: [10, 10], rows: [1] })
  const r = query(f.data, { ...f.request, direction: 0 }, 'scenery')
  assert.equal(r.matched, 0)
  assert.equal(r.queries, 0)
  assert.deepEqual(r.reachedRows, [])
})
test('PC blocker returns the original Portal class without reading bound Unlock or life', () => {
  const f = fixture()
  f.rows.push(portal(2))
  f.loaded.push({ location: [11, 10], rows: [1] })
  const r = f.run('blocker')
  assert.equal(r.matched, 1)
  assert.deepEqual(r.target, handle(2))
  assert.deepEqual(r.portalStateRows, [1])
  assert.deepEqual(r.portalPermissionRows, [])
  assert.deepEqual(r.lifeRows, [])
  assert.deepEqual(r.absentUnlockRows, [])
})
test('hard Wall collision is not reclassified as a Portal blocker', () => {
  const f = fixture()
  f.rows.push(wall(2, 9))
  f.loaded.push({ location: [10, 10], rows: [1] })
  const r = f.run('blocker')
  assert.equal(r.matched, 0)
  assert.equal(r.target, null)
})
test('queries require covered neighbor sectors and original direction and PC identity', () => {
  const f = fixture()
  assert.throws(
    () => query({ ...f.data, limits: [128, 64] }, { ...f.request, from: [63, 10] }, 'scenery'),
    /outside complete loaded coverage/,
  )
  assert.throws(() => query(f.data, { ...f.request, direction: -1 }, 'scenery'), /unsigned scalar/)
  assert.throws(() => query(f.data, { ...f.request, direction: 8 }, 'blocker'), /unsigned scalar/)
  f.rows[0] = row(1, 16)
  assert.throws(() => f.run(), /PC mover/)
})
test('geometry request accessors and proxies cannot run providers', () => {
  const f = fixture()
  let calls = 0
  const request = { ...f.request }
  Object.defineProperty(request, 'direction', {
    enumerable: true,
    get() {
      calls++
      return 5
    },
  })
  assert.throws(() => query(f.data, request, 'scenery'), /accessor/)
  assert.throws(
    () =>
      query(
        f.data,
        new Proxy(f.request, {
          ownKeys() {
            calls++
            return []
          },
        }),
        'blocker',
      ),
    /scalar DATA/,
  )
  assert.equal(calls, 0)
})
