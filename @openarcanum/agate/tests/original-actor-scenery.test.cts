// SPDX-License-Identifier: GPL-3.0-or-later
// Numeric4273B0 controls only; no Source query/actor permission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: "export * from './@openarcanum/agate/src/server/authority/OriginalActorScenery'",
        resolveDir: root,
        loader: 'ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function fixture() {
  const events: any[] = [],
    here = { low: 10, high: 20 },
    next = { low: 10, high: 21 },
    current: any[] = [],
    neighbor: any[] = [],
    portals: any[] = []
  const host = {
    withObjects(at: any, mask: number, body: (rows: any[]) => any) {
      const key = at === here ? 'here' : 'next'
      events.push(['query', key, mask])
      try {
        return body(mask === 2 ? portals : at === here ? current : neighbor)
      } finally {
        events.push(['release', key, mask])
      }
    },
    currentArt(row: any) {
      events.push(['art', row.id])
      if (row.fail) throw Error('reached unsupported wall')
      return row.aid
    },
    validatePortal(row: any) {
      events.push(['portal', row.id])
    },
    locationInDirection(at: any, dir: number) {
      events.push(['neighbor', dir])
      assert.equal(at === here, true)
      return next
    },
  }
  return { events, here, next, current, neighbor, portals, host }
}
const wall = (id: string, piece: number, rotation = 2) => ({
  id,
  aid: (0x10000000 | (piece << 14) | (rotation << 11)) >>> 0,
})
test('original4273B0 even directions do not acquire walls portals or neighbor geometry', () => {
  for (const dir of [0, 2, 4, 6]) {
    const f = fixture()
    assert.deepEqual(api.queryOriginalActorScenery(f.here, dir, f.host), { matched: 0, target: null })
    assert.deepEqual(f.events, [])
  }
})
test('original4273B0 every soft piece returns first Portal after releasing current Walls and never asks a neighbor', () => {
  for (const piece of [10, 13, 14, 17, 18, 19]) {
    const f = fixture(),
      first = { id: 'first' },
      later = { id: 'later' }
    f.current.push(wall('soft', piece))
    f.portals.push(first, later)
    const r = api.queryOriginalActorScenery(f.here, 3, f.host)
    assert.equal(r.matched, 1)
    assert.equal(r.target === first, true)
    assert.deepEqual(f.events, [
      ['query', 'here', 1],
      ['art', 'soft'],
      ['release', 'here', 1],
      ['query', 'here', 2],
      ['portal', 'first'],
      ['release', 'here', 2],
    ])
  }
})
test('original4273B0 every hard piece overrides earlier soft pieces and stops before later wall suppliers', () => {
  for (const piece of [9, 11, 12, 15, 16, 20]) {
    const f = fixture()
    f.current.push(wall('soft', 10), wall('hard', piece), { id: 'unreached', fail: true })
    assert.deepEqual(api.queryOriginalActorScenery(f.here, 3, f.host), { matched: 0, target: null })
    assert.deepEqual(f.events, [
      ['query', 'here', 1],
      ['art', 'soft'],
      ['art', 'hard'],
      ['release', 'here', 1],
    ])
  }
})
test('original4273B0 ignores other facings and matches the opposite neighbor seam with an empty Portal bucket', () => {
  const f = fixture()
  f.current.push(wall('away', 9, 6))
  f.neighbor.push(wall('reverse-soft', 17, 6))
  assert.deepEqual(api.queryOriginalActorScenery(f.here, 3, f.host), { matched: 1, target: null })
  assert.deepEqual(f.events, [
    ['query', 'here', 1],
    ['art', 'away'],
    ['release', 'here', 1],
    ['neighbor', 3],
    ['query', 'next', 1],
    ['art', 'reverse-soft'],
    ['release', 'next', 1],
    ['query', 'next', 2],
    ['release', 'next', 2],
  ])
})
test('original4273B0 neighbor hard pieces and map boundaries return no seam without a Portal query', () => {
  const f = fixture()
  f.neighbor.push(wall('reverse-hard', 20, 6))
  assert.deepEqual(api.queryOriginalActorScenery(f.here, 3, f.host), { matched: 0, target: null })
  assert.equal(
    f.events.some(row => row[0] === 'query' && row[2] === 2),
    false,
  )
  const edge = fixture()
  edge.host.locationInDirection = () => null as any
  assert.deepEqual(api.queryOriginalActorScenery(edge.here, 3, edge.host), { matched: 0, target: null })
  assert.deepEqual(edge.events, [
    ['query', 'here', 1],
    ['release', 'here', 1],
  ])
})
test('original4273B0 failed wall reads still release their query before propagating failure', () => {
  const f = fixture()
  f.current.push({ id: 'bad', fail: true })
  assert.throws(() => api.queryOriginalActorScenery(f.here, 3, f.host), /reached unsupported wall/)
  assert.deepEqual(f.events, [
    ['query', 'here', 1],
    ['art', 'bad'],
    ['release', 'here', 1],
  ])
})
test('original502880 keeps fixed-zero shift9 and shift11 ART families distinct', () => {
  for (const family of [0, 5, 6, 8, 10, 11])
    assert.equal(api.originalActorSceneryArtRotation(((family << 28) | 0x3e00) >>> 0), 0)
  for (const family of [9, 14]) assert.equal(api.originalActorSceneryArtRotation(((family << 28) | (5 << 9)) >>> 0), 5)
  for (const family of [1, 2, 3, 4, 7, 12, 13, 15])
    assert.equal(api.originalActorSceneryArtRotation(((family << 28) | (6 << 11)) >>> 0), 6)
})
