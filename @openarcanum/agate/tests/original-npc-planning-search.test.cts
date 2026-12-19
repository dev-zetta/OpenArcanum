// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  OriginalNpcPlanningData,
  OriginalNpcPlanningRow,
} from '../dist-types/server/authority/OriginalNpcPlanningSearch'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { performance } = require('node:perf_hooks') as typeof import('node:perf_hooks')
let search: typeof import('../dist-types/server/authority/OriginalNpcPlanningSearch').searchOriginalNpcPlanningImage
let windowOpen: typeof import('../dist-types/server/authority/OriginalNpcPlanningSearch').originalNpcPlanningWindowOpen
let approachCount: typeof import('../dist-types/server/authority/SourceNpcPortalApproach').sourceNpcPortalApproachCount
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    out = await build({
      stdin: {
        contents:
          "export {searchOriginalNpcPlanningImage,originalNpcPlanningWindowOpen} from './@openarcanum/agate/src/server/authority/OriginalNpcPlanningSearch';export {sourceNpcPortalApproachCount} from './@openarcanum/agate/src/server/authority/SourceNpcPortalApproach'",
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
  compiled._compile(out.outputFiles[0]!.text, compiled.filename)
  search = compiled.exports.searchOriginalNpcPlanningImage
  windowOpen = compiled.exports.originalNpcPlanningWindowOpen
  approachCount = compiled.exports.sourceNpcPortalApproachCount
})
const handle = (low: number) => ({ low, high: 1 }),
  mover = handle(1)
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
function fixture() {
  const rows: OriginalNpcPlanningRow[] = [row(1, 16, { dead: false })],
    loaded: { location: readonly [number, number]; rows: number[] }[] = [],
    terrain: { location: readonly [number, number]; blocked: 0 | 1; ignoreBlocked: 0 | 1 }[] = []
  for (let high = 0; high < 64; high++)
    for (let low = 0; low < 64; low++) terrain.push({ location: [low, high], blocked: 0, ignoreBlocked: 0 })
  const data: OriginalNpcPlanningData = { limits: [64, 64], coverage: [[0, 0]], rows, loaded, terrain, pcLeader: null }
  const add = (at: readonly [number, number], value: OriginalNpcPlanningRow) => {
    const index = rows.push(value) - 1,
      bucket = loaded.find(b => b.location[0] === at[0] && b.location[1] === at[1])
    if (bucket) bucket.rows.push(index)
    else loaded.push({ location: at, rows: [index] })
    return index
  }
  return {
    data,
    rows,
    loaded,
    terrain,
    add,
    run(
      flags = 0,
      target: readonly [number, number] = [12, 10],
      budget = { window: 0, count: 0, elapsed: 0 },
      policy = { npcSearchCountLimit: 10, npcSearchElapsedLimit: 250 },
    ) {
      return search(data, { actor: mover, from: [10, 10], target, flags, maximumSteps: 32 }, budget, policy)
    },
  }
}
test('scalar search preserves the straight native route and eight-direction batch cap', () => {
  const f = fixture(),
    result = f.run(0, [20, 10])
  assert.equal(result.path.count, 8)
  assert.deepEqual(result.path.writtenDirections, new Array(10).fill(5))
  assert.equal(result.path.partialCount, 0)
  assert.deepEqual(result.budget, { window: 0, count: 0, elapsed: 0 })
  assert.equal(result.leaderRead, false)
  assert.equal(
    Object.isFrozen(result) && Object.isFrozen(result.path.writtenDirections) && Object.isFrozen(result.reachedRows),
    true,
  )
  f.add([11, 10], row(2, 3))
  assert.equal(f.run(0x20).path.count, 0)
  assert.equal(result.path.count, 8)
})
test('destination gates retain loaded order and skip Off and NoBlock before unavailable life', () => {
  const f = fixture()
  f.add([12, 10], row(2, 16, { baseFlags: 2 }))
  f.add([12, 10], row(3, 16, { baseFlags: 0x400 }))
  f.add([12, 10], row(4, 16, { dead: true }))
  const result = f.run(0x10)
  assert.equal(result.path.count, 2)
  assert.equal(result.reachedRows.includes(1), false)
  assert.equal(result.reachedRows.includes(3), true)
  f.add([12, 10], row(5, 16, { dead: false }))
  assert.equal(f.run().path.count, 0)
  const other = fixture()
  other.add([12, 10], row(2, 16))
  other.add([12, 10], row(3, 16, { dead: false }))
  assert.throws(() => other.run(), /canonical life unavailable/)
})
test('native Wall orientation and collision flags are used without a replacement grid rule', () => {
  const f = fixture()
  f.add([10, 10], row(2, 0, { currentArt: (0x10000000 | (5 << 11)) >>> 0, spellFlags: 0 }))
  const blocked = f.run(0x20)
  assert.equal(blocked.path.count, 0)
  assert.deepEqual(blocked.path.writtenDirections, [5])
  f.rows[1] = row(2, 0, { currentArt: (0x10000000 | (3 << 11)) >>> 0, spellFlags: 0 })
  assert.equal(f.run().path.count, 2)
  f.rows[1] = row(2, 0, { currentArt: (0x10000000 | (5 << 11) | (10 << 14)) >>> 0, spellFlags: null })
  assert.equal(f.run(0x20).path.count, 0) // soft penalty stops greedy
  assert.equal(f.run(0x24).path.count, 0) // window blocking is a hard blocker
})
test('unadmitted life refuses only on the reached native critter branch', () => {
  const f = fixture()
  f.add([11, 10], row(2, 16))
  assert.equal(f.run(0x10).path.count, 2)
  assert.throws(() => f.run(), /canonical life unavailable/)
  f.rows[1] = row(2, 16, { baseFlags: 2 })
  assert.equal(f.run().path.count, 2)
})
test('ordinary NPC planning reaches a cardinal Portal approach while target bypass preserves its original corner shortcut', () => {
  const f = fixture(),
    target = [9, 14] as const
  f.add([9, 13], row(2, 0, { currentArt: 0x10056900, spellFlags: 0 })) // owned left doorway jamb, piece21/rotation5
  // The owned building wall leaves its opening at14. Without this wall a
  // valid route can also approach from the other side of the isolated jamb.
  for (let high = 0; high < 13; high++) f.add([9, high], row(4 + high, 0, { currentArt: 0x10002800, spellFlags: 0 }))
  f.add(target, row(3, 1, { currentArt: 0x30000400, portal: { flags: 9, open: false, unlock: 'unbound' } }))
  const ordinary = f.run(0x10, target),
    interactive = f.run(0x11, target),
    vectors = [
      [-1, -1],
      [-1, 0],
      [-1, 1],
      [0, 1],
      [1, 1],
      [1, 0],
      [1, -1],
      [0, -1],
    ] as const
  const walk = (directions: readonly number[], count: number) => {
    let at = [10, 10]
    const points = [at]
    for (const direction of directions.slice(0, count)) {
      const d = vectors[direction]!
      at = [at[0]! + d[0], at[1]! + d[1]]
      points.push(at)
    }
    return points
  }
  const route = walk(ordinary.path.writtenDirections, ordinary.path.count),
    bypassed = walk(interactive.path.writtenDirections, interactive.path.count)
  assert.deepEqual(route.at(-1), target)
  assert.deepEqual(route.at(-2), [10, 14])
  assert.deepEqual(bypassed.at(-1), [10, 13])
  assert.equal(interactive.path.writtenDirections.at(-1), 2)
  assert.equal(
    route.some(at => at[0] === 9 && at[1] === 13),
    false,
    'the solid jamb remains blocked',
  )
  const accepted = walk(
    ordinary.path.writtenDirections,
    approachCount({ low: 10, high: 10 }, { low: 9, high: 14 }, ordinary.path.count, ordinary.path.writtenDirections),
  )
  assert.deepEqual(accepted.at(-1), [10, 14], 'server NPC stops outside after checking the complete Portal edge')
  assert.equal(
    ordinary.path.writtenDirections[accepted.length - 1],
    1,
    'the checked target step remains in the buffer but is not executed',
  )
})
test('server Portal approach preserves full intermediate batches and omits exactly the final checked target step', () => {
  const f = fixture(),
    target = { low: 28, high: 10 },
    policy = { npcSearchCountLimit: 10, npcSearchElapsedLimit: 250 }
  let from = { low: 10, high: 10 },
    steps = 0
  for (const expected of [8, 8, 1]) {
    const result = search(
      f.data,
      { actor: mover, from: [from.low, from.high], target: [target.low, target.high], flags: 0x10, maximumSteps: 64 },
      { window: 0, count: 0, elapsed: 0 },
      policy,
    )
    const count = approachCount(from, target, result.path.count, result.path.writtenDirections)
    assert.equal(count, expected)
    for (const direction of result.path.writtenDirections.slice(0, count)) {
      assert.equal(direction, 5)
      from = { low: from.low + 1, high: from.high }
      steps++
    }
  }
  assert.deepEqual(from, { low: 27, high: 10 })
  assert.equal(steps, 17)
  for (const distance of [8, 9]) {
    const to = { low: 10 + distance, high: 10 },
      result = f.run(0x10, [to.low, to.high])
    assert.equal(
      approachCount({ low: 10, high: 10 }, to, result.path.count, result.path.writtenDirections),
      distance === 8 ? 7 : 8,
    )
  }
  const unread = new Proxy([], {
    get() {
      assert.fail('failed search must not consume direction bytes')
    },
  })
  assert.equal(approachCount({ low: 10, high: 10 }, target, 0, unread), 0)
  assert.throws(() => approachCount({ low: 10, high: 10 }, target, 9, []), /bounded unsigned/)
})
test('Portal Unlock is lazy across open, damaged, busted and forced-blocking branches', () => {
  const f = fixture(),
    aid = (0x30000000 | (5 << 11)) >>> 0,
    index = f.add([10, 10], row(2, 1, { currentArt: aid, portal: { flags: 0, open: true, unlock: 'bound' } }))
  const open = f.run()
  assert.equal(open.path.count, 2)
  assert.deepEqual(open.portalStateRows, [index])
  assert.deepEqual(open.portalPermissionRows, [])
  assert.equal(open.leaderRead, false)
  f.rows[index] = row(2, 1, { currentArt: aid, portal: { flags: 0, open: true, unlock: 'unavailable' } })
  assert.equal(f.run().path.count, 2)
  f.rows[index] = row(2, 1, { currentArt: aid, portal: { flags: 0, open: false, unlock: 'unavailable' } })
  assert.throws(() => f.run(), /original Unlock3 source slot unavailable/)
  f.rows[index] = row(2, 1, { currentArt: aid | 0x200, portal: { flags: 0, open: false, unlock: 'bound' } })
  const damaged = f.run()
  assert.equal(damaged.path.count, 2)
  assert.deepEqual(damaged.portalStateRows, [])
  assert.deepEqual(damaged.portalPermissionRows, [])
  f.rows[index] = row(2, 1, { currentArt: aid, portal: { flags: 0x80, open: false, unlock: 'bound' } })
  assert.deepEqual(f.run().absentUnlockRows, [])
  f.rows[index] = row(2, 1, { currentArt: aid, portal: { flags: 0, open: false, unlock: 'bound' } })
  assert.throws(() => f.run(), /Unlock3 requires script execution/)
  const forced = f.run(0x22)
  assert.deepEqual(forced.absentUnlockRows, [])
  assert.deepEqual(forced.portalStateRows, [index])
  assert.deepEqual(forced.portalPermissionRows, [])
  f.rows[index] = row(2, 1, { currentArt: aid, portal: { flags: 0, open: false, unlock: 'unbound' } })
  const result = f.run()
  assert.equal(result.path.count, 2)
  assert.deepEqual(result.absentUnlockRows, [index])
  assert.deepEqual(result.portalPermissionRows, [index])
  f.rows[index] = row(2, 1, { currentArt: aid, portal: { flags: 2, open: false, unlock: 'unbound' } })
  const jammed = f.run(0x20)
  assert.equal(jammed.path.count, 0)
  assert.deepEqual(jammed.absentUnlockRows, [index])
  f.rows[index] = row(2, 1, { currentArt: aid, portal: { flags: 0x10, open: false, unlock: 'unbound' } })
  assert.throws(() => f.run(), /Portal hour unavailable/)
})
test('first Trap order and the unled NPC restriction branch remain native', () => {
  const f = fixture()
  f.add([11, 10], row(2, 17, { baseFlags: 0x1000400 }))
  f.add([11, 10], row(3, 17, { baseFlags: 0x400 }))
  const unled = f.run()
  assert.equal(unled.path.count, 2)
  assert.equal(unled.leaderRead, true)
  f.loaded[0]!.rows.reverse()
  assert.equal(f.run(0x20).path.count, 0)
  f.rows.push(row(4, 15, { dead: false }))
  const led = { ...f.data, pcLeader: handle(4) }
  assert.throws(
    () =>
      search(
        led,
        { actor: mover, from: [10, 10], target: [12, 10], flags: 0, maximumSteps: 32 },
        { window: 0, count: 0, elapsed: 0 },
        { npcSearchCountLimit: 10, npcSearchElapsedLimit: 250 },
      ),
    /PC-led restriction mode/,
  )
})
test('Scenery fire goal availability is tested only when the special restriction flag reaches it', () => {
  const f = fixture(),
    index = f.add([11, 10], row(2, 3, { baseFlags: 0x400 }))
  assert.equal(f.run().path.count, 2)
  assert.throws(() => f.run(0x400), /Scenery fire goals unavailable/)
  f.rows[index] = row(2, 3, { baseFlags: 0x400, sceneryGoals: 'empty' })
  assert.equal(f.run(0x400).path.count, 2)
})
test('weighted fallback routes around a blocker and uses the captured real search clock', () => {
  const f = fixture()
  f.add([11, 10], row(2, 3))
  const result = f.run()
  assert.equal(result.path.count >= 2, true)
  assert.equal(result.path.writtenDirections.length, result.path.count)
  assert.equal(result.budget.count, 1)
  assert.equal(result.budget.window > 0, true)
  assert.equal(result.budget.elapsed >= 0, true)
  const current = () => Math.floor(performance.now()) >>> 0
  const denied = f.run(0, [12, 10], { window: current(), count: 11, elapsed: 0 })
  assert.equal(denied.path.count, 0)
  assert.equal(denied.budget.count, 11)
  const timeDenied = f.run(0, [12, 10], { window: current(), count: 0, elapsed: 251 })
  assert.equal(timeDenied.path.count, 0)
  assert.equal(timeDenied.budget.elapsed, 251)
  const boundary = f.run(0, [12, 10], { window: current(), count: 10, elapsed: 250 })
  assert.equal(boundary.path.count >= 2, true)
  assert.equal(boundary.budget.count, 11)
  const reset = f.run(0, [12, 10], { window: (current() - 1001) >>> 0, count: 11, elapsed: 251 })
  assert.equal(reset.path.count >= 2, true)
  assert.equal(reset.budget.count, 1)
})
test('missing terrain and weighted light retain explicit reached refusals', () => {
  const f = fixture()
  f.terrain.length = 0
  assert.throws(() => f.run(), /terrain cell unavailable/)
  assert.equal(f.run(0x48).path.count, 2)
  const other = fixture()
  assert.throws(() => other.run(0x200), /native light numeric query unavailable/)
})
test('accessors, unknown proxies, duplicate handles and sparse arrays never become scalar image inputs', () => {
  const f = fixture()
  let calls = 0
  const get = { ...f.data }
  Object.defineProperty(get, 'rows', {
    enumerable: true,
    get() {
      calls++
      return f.rows
    },
  })
  assert.throws(
    () =>
      search(
        get as any,
        { actor: mover, from: [10, 10], target: [12, 10], flags: 0, maximumSteps: 32 },
        { window: 0, count: 0, elapsed: 0 },
        { npcSearchCountLimit: 10, npcSearchElapsedLimit: 250 },
      ),
    /accessor refused/,
  )
  const proxy = new Proxy(f.data, {
    ownKeys() {
      calls++
      return []
    },
  })
  assert.throws(
    () =>
      search(
        proxy,
        { actor: mover, from: [10, 10], target: [12, 10], flags: 0, maximumSteps: 32 },
        { window: 0, count: 0, elapsed: 0 },
        { npcSearchCountLimit: 10, npcSearchElapsedLimit: 250 },
      ),
    /scalar DATA/,
  )
  assert.equal(calls, 0)
  f.rows.push(row(1, 16, { dead: false }))
  assert.throws(() => f.run(), /duplicate image handle/)
  f.rows.pop()
  f.loaded.push({ location: [11, 10], rows: new Array(1) })
  assert.throws(() => f.run(), /dense DATA/)
})

test('explicit initialized-zero search window remains distinct from legacy cold DATA without a clock substitution', () => {
  const f = fixture(),
    request = { actor: mover, from: [10, 10] as const, target: [12, 10] as const, flags: 0, maximumSteps: 32 },
    policy = { npcSearchCountLimit: 10, npcSearchElapsedLimit: 250 },
    legacy = { window: 0, count: 0, elapsed: 0 },
    initialized = { window: 0, count: 11, elapsed: -2147483648, initialized: true }
  // This real greedy route does not reach the lazy weighted-search clock.
  // The numeric parser must nevertheless preserve the exact zero anchor bit.
  const a = search(f.data, request, legacy, policy),
    b = search(f.data, request, initialized, policy)
  assert.deepEqual(a.path, b.path)
  assert.deepEqual(a.budget, legacy)
  assert.deepEqual(b.budget, initialized)
  assert.equal(Object.hasOwn(a.budget, 'initialized'), false)
  assert.equal(Object.hasOwn(b.budget, 'initialized'), true)
  let calls = 0
  const accessor = { ...initialized }
  Object.defineProperty(accessor, 'initialized', {
    get() {
      calls++
      return true
    },
    enumerable: true,
  })
  assert.throws(() => search(f.data, request, accessor, policy), /accessor/)
  assert.equal(calls, 0)
})

test('Source Window state uses current artwork frame without inventing Door permission', () => {
  const f = fixture(),
    aid = (0x30000000 | (5 << 11)) >>> 0,
    index = f.add([10, 10], row(2, 1, { currentArt: aid }))
  const closed = f.run(0x22)
  assert.equal(closed.path.count, 0)
  assert.deepEqual(closed.portalStateRows, [index])
  assert.deepEqual(closed.portalPermissionRows, [])
  f.rows[index] = row(2, 1, { currentArt: aid | (1 << 14) })
  const open = f.run(0x22)
  assert.equal(open.path.count, 2)
  assert.deepEqual(open.portalStateRows, [index])
  assert.deepEqual(open.portalPermissionRows, [])
  f.rows[index] = row(2, 1, { currentArt: aid })
  assert.throws(() => f.run(), /Portal permission unavailable/)
})
test('Window frame reading never supplies an unavailable interactive Door state', () => {
  const f = fixture(),
    aid = (0x30000000 | 0x400 | (5 << 11)) >>> 0
  f.add([10, 10], row(2, 1, { currentArt: aid | (3 << 14) }))
  assert.throws(() => f.run(0x22), /Portal state unavailable/)
})

test('Window artwork state preserves known frames and refuses interactive Door and other families', () => {
  const aid = 868747264
  assert.equal(windowOpen(aid), false)
  assert.equal(windowOpen(aid | (31 << 14)), true)
  assert.equal(windowOpen(aid | 0x400), null)
  assert.equal(windowOpen(aid | 0x400 | (1 << 14)), null)
  assert.equal(windowOpen(null), null)
  assert.equal(windowOpen(0x10000000), null)
})
test('live Window Portal permission retains Jammed flags and reserves original absent Unlock before blocking', () => {
  const f = fixture(),
    aid = (0x30000000 | (5 << 11)) >>> 0,
    index = f.add(
      [10, 10],
      row(2, 1, { currentArt: aid, portal: { flags: 2, open: windowOpen(aid)!, unlock: 'unbound' } }),
    )
  const jammed = f.run(0x20)
  assert.equal(jammed.path.count, 0)
  assert.deepEqual(jammed.portalStateRows, [index])
  assert.deepEqual(jammed.portalPermissionRows, [index])
  assert.deepEqual(jammed.absentUnlockRows, [index])
  f.rows[index] = row(2, 1, { currentArt: aid, portal: { flags: 2, open: false, unlock: 'bound' } })
  assert.throws(() => f.run(0x20), /Unlock3 requires script execution/)
  f.rows[index] = row(2, 1, { currentArt: aid, portal: { flags: 2, open: false, unlock: 'unavailable' } })
  assert.throws(() => f.run(0x20), /Unlock3 source slot unavailable/)
})
