// SPDX-License-Identifier: GPL-3.0-or-later
// Owned query ports; actual native geometry, greedy and weighted kernels.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    bundle = await build({
      stdin: {
        contents:
          "export * from './server/authority/OriginalRunPlanner'; export * from './server/authority/OriginalSpellGeometry'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-run-planner.ts',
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
  compiled._compile(bundle.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
type Point = readonly [number, number]
const geometry = { mode: 'isometric', origin: { x: 0n, y: 0n }, limits: { x: 100n, y: 100n }, zoom: 1 }
const handle = { low: 37, high: 2 },
  nil = { low: 0, high: 0 },
  at = (p: Point) => ({ low: p[0], high: p[1] }),
  key = (p: Point) => p.join(',')
function fixture() {
  const events: any[] = [],
    blocked = new Set<string>(),
    soft = new Set<string>(),
    state = { destination: 0, budget: true },
    adjacent = (p: Point, d: number) => {
      const next = api.originalSpellLocationInDirection(at(p), d, geometry)
      return next ? ([next.low, next.high] as Point) : null
    },
    terrain = (p: Point, ignore: boolean) => {
      events.push(['terrain', ...p, ignore])
      return blocked.has(key(p)) ? 1 : 0
    },
    collision = (actor: any, p: Point, d: number, flags: number) => {
      assert.deepEqual(actor, handle)
      events.push(['collision', ...p, d, flags])
      const next = adjacent(p, d)!
      return { blocked: 0, softPenalty: soft.has(key(next)) ? 1 : 0 }
    },
    common = {
      collisionFlags(flags: number) {
        events.push(['flags', flags])
        return (flags & 2 ? 1 : 0) | (flags & 4 ? 2 : 0) | (flags & 0x10 ? 4 : 0)
      },
      terrainBlocked: terrain,
      restrictionObject(p: Point) {
        events.push(['trap', ...p])
        return nil
      },
      objectRestricts() {
        throw Error('unexpected nonnull Trap')
      },
      specialRestriction(p: Point) {
        events.push(['special', ...p])
        return nil
      },
    },
    greedy = {
      ...common,
      directionToward(from: Point, target: Point) {
        events.push(['direction', ...from])
        return api.originalSpellRotationBetween(at(from), at(target))
      },
      adjacent(p: Point, d: number) {
        const next = adjacent(p, d)
        assert.equal(next !== null, true)
        return next
      },
      collision,
    },
    weighted = {
      ...common,
      beginSearch(actor: any) {
        assert.deepEqual(actor, handle)
        events.push('begin')
        return state.budget
          ? {
              admitted: true,
              finish() {
                events.push('finish')
              },
            }
          : { admitted: false }
      },
      adjacent,
      collision(actor: any, p: Point, d: number, flags: number) {
        const value = collision(actor, p, d, flags)
        return { status: value.blocked, blocker: nil, classification: 0, softPenalty: value.softPenalty }
      },
      lightValue(p: Point) {
        events.push(['light', ...p])
        return 40
      },
    },
    host = {
      greedy,
      weighted,
      destinationBlocked(p: Point) {
        events.push(['destination', ...p])
        return state.destination
      },
    }
  return {
    events,
    blocked,
    soft,
    state,
    host,
    run(target: Point = [24, 20], flags = 0, maximumSteps = 200, from: Point = [20, 20]) {
      return api.findOriginalRunPath({ actor: handle, from, target, flags, maximumSteps }, host)
    },
  }
}
function walk(from: Point, directions: readonly number[]): Point[] {
  const points: Point[] = [from]
  for (const d of directions) {
    const next = api.originalSpellLocationInDirection(at(points.at(-1)!), d, geometry)
    assert.equal(next !== null, true)
    points.push([next.low, next.high])
  }
  return points
}
const count = (f: ReturnType<typeof fixture>, name: string) =>
  f.events.filter(row => row === name || (Array.isArray(row) && row[0] === name)).length
test('equal LOCATION exits before target terrain, destination or either search', () => {
  const f = fixture()
  assert.deepEqual(f.run([20, 20]), { count: 0, partialCount: 0, writtenDirections: [] })
  assert.deepEqual(f.events, [])
})
test('target terrain precedes the distinct occupancy gate and both skip all searches on refusal', () => {
  const f = fixture()
  f.blocked.add('24,20')
  assert.equal(f.run().count, 0)
  assert.deepEqual(f.events, [['terrain', 24, 20, false]])
  const g = fixture()
  g.state.destination = 1
  assert.deepEqual(g.run(), { count: 0, partialCount: 0, writtenDirections: [] })
  assert.deepEqual(g.events, [
    ['terrain', 24, 20, false],
    ['destination', 24, 20],
  ])
})
test('terrain-ignore still checks destination objects; flag1 and flag40 bypass both target gates', () => {
  const f = fixture()
  f.blocked.add('24,20')
  f.state.destination = 1
  assert.equal(f.run([24, 20], 8).count, 0)
  assert.deepEqual(f.events, [['destination', 24, 20]])
  for (const flags of [1, 0x40]) {
    const g = fixture()
    g.blocked.add('24,20')
    g.state.destination = 1
    const result = g.run([24, 20], flags)
    assert.equal(result.count, flags === 1 ? 3 : 4)
    assert.equal(count(g, 'destination'), 0)
    assert.equal(
      g.events.some(row => Array.isArray(row) && row[0] === 'terrain' && row[1] === 24 && row[2] === 20),
      false,
    )
  }
})
test('actual greedy success exposes eight steps while preserving every written direction', () => {
  const f = fixture(),
    result = f.run([31, 20])
  assert.equal(result.count, 8)
  assert.equal(result.partialCount, 0)
  assert.deepEqual(result.writtenDirections, new Array(11).fill(5))
  assert.equal(count(f, 'begin'), 0)
  assert.deepEqual(f.events.slice(0, 4), [
    ['terrain', 31, 20, false],
    ['destination', 31, 20],
    ['flags', 0],
    ['direction', 20, 20],
  ])
  assert.equal(Object.isFrozen(result) && Object.isFrozen(result.writtenDirections), true)
})
test('greedy rejection reaches actual weighted detour and retains its prior partial-count write', () => {
  const f = fixture()
  f.blocked.add('22,20')
  const result = f.run()
  assert.equal(result.count > 0, true)
  assert.equal(result.partialCount, 1)
  assert.equal(count(f, 'begin'), 1)
  assert.equal(count(f, 'finish'), 1)
  const points = walk([20, 20], result.writtenDirections)
  assert.deepEqual(points.at(-1), [24, 20])
  assert.equal(
    points.some(p => key(p) === '22,20'),
    false,
  )
  assert.equal(
    result.writtenDirections.some((d: number) => d !== 5),
    true,
  )
})
test('soft window cost rejects greedy but is a traversable weighted cost', () => {
  const f = fixture()
  f.soft.add('21,20')
  const result = f.run([22, 20])
  assert.equal(result.count > 0, true)
  assert.equal(count(f, 'begin'), 1)
  assert.equal(count(f, 'finish'), 1)
  assert.deepEqual(walk([20, 20], result.writtenDirections).at(-1), [22, 20])
  assert.equal(result.partialCount, 0)
})
test('failed fallback preserves rejected greedy byte and nonzero partial prefix', () => {
  const f = fixture(),
    result = f.run([24, 20], 0, 2)
  assert.deepEqual(result, { count: 0, partialCount: 2, writtenDirections: [5, 5] })
  assert.equal(count(f, 'begin'), 1)
  assert.equal(count(f, 'finish'), 1)
  const g = fixture()
  for (let x = 19; x <= 21; x++) for (let y = 19; y <= 21; y++) if (x !== 20 || y !== 20) g.blocked.add(`${x},${y}`)
  assert.deepEqual(g.run(), { count: 0, partialCount: 0, writtenDirections: [5] })
  assert.equal(count(g, 'finish'), 1)
})
test('greedy-only refusal retains its writes and never consumes fallback budget', () => {
  const f = fixture()
  f.blocked.add('22,20')
  assert.deepEqual(f.run([24, 20], 0x20), { count: 0, partialCount: 1, writtenDirections: [5, 5] })
  assert.equal(count(f, 'begin'), 0)
})
test('darkness flag bypasses greedy; fallback admission and its early refusal stay observable', () => {
  const f = fixture(),
    result = f.run([22, 20], 0x200)
  assert.equal(result.count, 2)
  assert.equal(count(f, 'direction'), 0)
  assert.equal(count(f, 'begin'), 1)
  assert.equal(count(f, 'light') > 0, true)
  const g = fixture()
  g.state.budget = false
  assert.deepEqual(g.run([22, 20], 0x200), { count: 0, partialCount: 0, writtenDirections: [] })
  assert.equal(count(g, 'begin'), 1)
  assert.equal(count(g, 'finish'), 0)
  assert.equal(count(g, 'flags'), 0)
  const h = fixture()
  assert.deepEqual(h.run([22, 20], 0x220), { count: 0, partialCount: 0, writtenDirections: [] })
  assert.equal(count(h, 'begin'), 0)
  assert.equal(count(h, 'direction'), 0)
})
test('flag1 single-tile omission falls through to weighted and still reports zero', () => {
  const f = fixture()
  assert.deepEqual(f.run([21, 20], 1), { count: 0, partialCount: 0, writtenDirections: [5] })
  assert.equal(count(f, 'begin'), 1)
  assert.equal(count(f, 'finish'), 1)
})
test('greedy inclusive32 and fallback strict31 distance gates retain their different budget effects', () => {
  const f = fixture()
  assert.equal(f.run([52, 20]).count, 8)
  assert.equal(count(f, 'begin'), 0)
  const g = fixture()
  assert.equal(g.run([52, 20], 0x200).count, 0)
  assert.equal(count(g, 'begin'), 1)
  assert.equal(count(g, 'finish'), 0)
  const h = fixture()
  assert.equal(h.run([53, 20]).count, 0)
  assert.equal(count(h, 'begin'), 1)
  assert.equal(count(h, 'finish'), 0)
  assert.equal(count(h, 'direction'), 0)
})
test('unimplemented solver profiles and asynchronous destination results refuse explicitly', () => {
  for (const flags of [0x80, 0x100, 0x1000, 0x2000]) {
    const f = fixture()
    assert.throws(() => f.run([22, 20], flags), /another native solver profile/)
    assert.deepEqual(f.events, [])
  }
  const retreat = fixture()
  assert.throws(() => retreat.run([22, 20], 0x800), /native800 needs its input distance/)
  assert.deepEqual(retreat.events, [])
  const f = fixture()
  f.host.destinationBlocked = (() => Promise.resolve(0)) as any
  assert.throws(() => f.run(), /synchronous signed native result/)
  assert.equal(count(f, 'direction'), 0)
  assert.equal(count(f, 'begin'), 0)
  const g = fixture()
  assert.throws(() => g.run([22, 20], 0, 4097), /bounded direction buffer/)
  assert.deepEqual(g.events, [])
})

test('shared native prefix is terminal for clear adjacent and entry gates without weighted clock access', () => {
  const f = fixture(),
    request = { actor: handle, from: [20, 20], target: [21, 20], flags: 0, maximumSteps: 200 },
    prefix = api.findOriginalRunPathPrefix(request, f.host)
  assert.deepEqual(prefix.path, { count: 1, partialCount: 0, writtenDirections: [5] })
  assert.equal(prefix.needsWeighted, false)
  assert.equal(count(f, 'begin'), 0)
  assert.deepEqual(f.events, [
    ['terrain', 21, 20, false],
    ['destination', 21, 20],
    ['flags', 0],
    ['direction', 20, 20],
    ['terrain', 21, 20, false],
    ['collision', 20, 20, 5, 0],
    ['trap', 21, 20],
  ])
  const blocked = fixture()
  blocked.state.destination = 1
  assert.deepEqual(api.findOriginalRunPathPrefix(request, blocked.host).path, {
    count: 0,
    partialCount: 0,
    writtenDirections: [],
  })
  assert.equal(api.findOriginalRunPathPrefix({ ...request, target: [20, 20] }, fixture().host).needsWeighted, false)
})

test('shared prefix preserves flag1, darkness and rejected bytes for the exact weighted continuation', () => {
  const request = { actor: handle, from: [20, 20], target: [21, 20], flags: 1, maximumSteps: 200 },
    f = fixture(),
    prefix = api.findOriginalRunPathPrefix(request, f.host)
  assert.equal(prefix.needsWeighted, true)
  assert.deepEqual(prefix.path, { count: 0, partialCount: 0, writtenDirections: [5] })
  assert.equal(count(f, 'begin'), 0)
  const g = fixture()
  g.soft.add('21,20')
  const rejected = api.findOriginalRunPathPrefix({ ...request, flags: 0 }, g.host)
  assert.equal(rejected.needsWeighted, true)
  assert.deepEqual(rejected.path, { count: 0, partialCount: 0, writtenDirections: [5] })
  assert.equal(count(g, 'begin'), 0)
  const darkness = fixture(),
    dark = api.findOriginalRunPathPrefix({ ...request, flags: 0x200 }, darkness.host)
  assert.equal(dark.needsWeighted, true)
  assert.deepEqual(dark.path.writtenDirections, [])
  assert.equal(count(darkness, 'direction'), 0)
  assert.equal(count(darkness, 'begin'), 0)
  assert.equal(api.findOriginalRunPathPrefix({ ...request, flags: 0x220 }, fixture().host).needsWeighted, false)
})

export type {}
