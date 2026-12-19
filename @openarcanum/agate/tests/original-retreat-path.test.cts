// SPDX-License-Identifier: GPL-3.0-or-later
// Owned grids exercise the actual recovered greedy/collision/geometry kernels.
// These numeric results are not evidence of an enrolled actor's physical move.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    out = await build({
      stdin: {
        contents:
          "export * from './server/authority/OriginalRunPlanner';export * from './server/authority/OriginalRetreatPath';export * from './server/authority/OriginalNpcActionDispatch';export * from './server/authority/OriginalSpellGeometry';export * from './server/authority/OriginalNpcPlanningSearch'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} as any }
  new Function('require', 'module', 'exports', out.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
type Point = readonly [number, number]
const geometry = { mode: 'isometric', origin: { x: 0n, y: 0n }, limits: { x: 64n, y: 64n }, zoom: 1 },
  actor = { low: 1, high: 1 },
  nil = { low: 0, high: 0 },
  packed = (p: Point) => ({ low: p[0], high: p[1] })
function fixture() {
  const projections: number[] = [],
    flags: number[] = [],
    blocked = new Set<string>(),
    greedy = {
      directionToward: (from: Point, target: Point) => api.originalSpellRotationBetween(packed(from), packed(target)),
      adjacent: (from: Point, direction: number) => {
        const next = api.originalSpellLocationInDirection(packed(from), direction, geometry)
        assert.ok(next)
        return [next.low, next.high]
      },
      collisionFlags: (value: number) => {
        flags.push(value)
        return 0
      },
      terrainBlocked: (p: Point) => (blocked.has(p.join(',')) ? 1 : 0),
      collision: () => ({ blocked: 0, softPenalty: 0 }),
      restrictionObject: () => nil,
      objectRestricts: () => {
        throw Error('unexpected restriction')
      },
      specialRestriction: () => nil,
    },
    host = {
      greedy,
      advanceInDirection: (from: Point, direction: number, distance: number) => {
        projections.push(direction)
        const result = api.originalSpellLocationAdvance(packed(from), direction, distance, geometry)
        return [result.location.low, result.location.high]
      },
    },
    request = { actor, from: [20, 20], target: [22, 20], flags: 0x800, maximumSteps: 100, retreatDistance: 7 }
  return { projections, flags, blocked, host, request, run: () => api.findOriginalRetreatPath(request, host) }
}
test('retreat projection preserves last valid output and signed nonpositive or huge step counts', () => {
  assert.deepEqual(api.originalSpellLocationAdvance({ low: 2, high: 3 }, 0, 10, geometry), {
    location: { low: 0, high: 1 },
    status: 0,
  })
  assert.deepEqual(api.originalSpellLocationAdvance({ low: 2, high: 3 }, 0, 2, geometry), {
    location: { low: 0, high: 1 },
    status: 1,
  })
  assert.deepEqual(api.originalSpellLocationAdvance({ low: 63, high: 63 }, 4, 1, geometry), {
    location: { low: 63, high: 63 },
    status: 0,
  })
  assert.deepEqual(api.originalSpellLocationAdvance({ low: 2, high: 3 }, 99, 0x7fffffff, geometry), {
    location: { low: 2, high: 3 },
    status: 1,
  })
  assert.deepEqual(api.originalSpellLocationAdvance({ low: 2, high: 3 }, 5, 0x7fffffff, geometry), {
    location: { low: 63, high: 3 },
    status: 0,
  })
  for (const distance of [0, -1, -0x80000000])
    assert.deepEqual(api.originalSpellLocationAdvance({ low: 64, high: 64 }, 0, distance, geometry), {
      location: { low: 64, high: 64 },
      status: 1,
    })
  assert.throws(() => api.originalSpellLocationAdvance({ low: 2, high: 3 }, 0, 0x80000000, geometry), /signed DWORD/)
})
test('retreat uses the opposite native direction and retains input partial count on greedy success', () => {
  const f = fixture(),
    result = f.run()
  assert.deepEqual(result, {
    count: 5,
    partialCount: 7,
    writtenDirections: [1, 1, 1, 1, 1],
    target: [15, 20],
    flags: 0x800,
  })
  assert.deepEqual(f.projections, [1])
  assert.deepEqual(f.flags, [0])
  assert.equal(f.request.target[0], 22)
  assert.equal(
    Object.isFrozen(result) && Object.isFrozen(result.target) && Object.isFrozen(result.writtenDirections),
    true,
  )
})
test('retreat exact range and negative-distance refusals clear800 before touching any projection or greedy port', () => {
  for (const distance of [-1, 0, 2]) {
    const f = fixture()
    f.request.retreatDistance = distance
    f.request.flags = 0x980
    f.host.greedy.directionToward = () => {
      throw Error('unexpected direction')
    }
    assert.deepEqual(f.run(), {
      count: 0,
      partialCount: distance,
      writtenDirections: [],
      target: [22, 20],
      flags: 0x180,
    })
    assert.deepEqual(f.projections, [])
    assert.deepEqual(f.flags, [])
  }
})
test('retreat tries all eight offsets in native order without a weighted search', () => {
  const f = fixture()
  f.host.greedy.terrainBlocked = () => 1
  assert.deepEqual(f.run(), { count: 0, partialCount: 0, writtenDirections: [5], target: [25, 20], flags: 0x800 })
  assert.deepEqual(f.projections, [1, 2, 0, 3, 7, 4, 6, 5])
  assert.deepEqual(f.flags, new Array(8).fill(0))
})
test('retreat retries the longest failed destination after restoring800 and preserves its rejected byte', () => {
  const f = fixture()
  for (const p of [
    [19, 19],
    [19, 21],
    [20, 21],
    [20, 19],
    [21, 21],
    [21, 19],
    [21, 20],
    [17, 20],
  ])
    f.blocked.add(p.join(','))
  assert.deepEqual(f.run(), { count: 0, partialCount: 2, writtenDirections: [1, 1, 1], target: [15, 20], flags: 0x800 })
  assert.deepEqual(f.projections, [1, 2, 0, 3, 7, 4, 6, 5])
  assert.deepEqual(f.flags, [0, 0, 0, 0, 0, 0, 0, 0, 0x800])
})
test('retreat packet mutations preserve early no-write partials and the stale shared direction suffix', () => {
  const f = fixture()
  f.request.from = [2, 10]
  f.request.target = [0, 10]
  f.request.retreatDistance = 8
  let attempt = 0
  const original = f.host.advanceInDirection
  f.host.advanceInDirection = (from, direction, distance) => {
    attempt++
    return original(from, direction, distance)
  }
  f.host.greedy.terrainBlocked = (p: Point) =>
    attempt < 8 && Math.max(Math.abs(p[0] - 2), Math.abs(p[1] - 10)) >= (attempt === 6 || attempt === 7 ? 2 : 4) ? 1 : 0
  const result = f.run()
  assert.equal(result.count, 2)
  assert.deepEqual(result.target, [0, 10])
  assert.deepEqual(result.writtenDirections, [1, 1, 3, 3])
  assert.equal(result.partialCount, 1)
  assert.equal(result.flags, 0x800)
  const stale = fixture()
  stale.request.retreatDistance = 40
  stale.request.from = [32, 32]
  stale.request.target = [33, 32]
  // Projection reaches the edge. Native greedy success does not clear the
  // caller's input distance, even though the accepted route is shorter.
  const edge = stale.run()
  assert.equal(edge.count, 32)
  assert.equal(edge.partialCount, 40)
  assert.deepEqual(edge.target, [0, 32])
})
test('retreat preserves native tied partial selection and map-edge no-write or unsigned-underflow outcomes', () => {
  const tie = fixture()
  tie.host.greedy.terrainBlocked = (p: Point) => (Math.max(Math.abs(p[0] - 20), Math.abs(p[1] - 20)) >= 3 ? 1 : 0)
  assert.deepEqual(tie.run(), {
    count: 0,
    partialCount: 2,
    writtenDirections: [1, 1, 1],
    target: [15, 20],
    flags: 0x800,
  })
  const corner = fixture()
  corner.request.from = [0, 0]
  corner.request.target = [1, 1]
  corner.request.retreatDistance = 3
  corner.host.greedy.terrainBlocked = () => 1
  const blocked = corner.run()
  assert.equal(blocked.count, 0)
  assert.equal(blocked.partialCount, 0)
  assert.deepEqual(blocked.target, [0, 0])
  assert.equal(corner.flags.at(-1), 0x800)
  const underflow = fixture()
  underflow.request.from = [0, 0]
  underflow.request.target = [1, 1]
  underflow.request.retreatDistance = 3
  underflow.request.flags = 0x801
  assert.deepEqual(underflow.run(), {
    count: 0xffffffff,
    partialCount: 3,
    writtenDirections: [],
    target: [0, 0],
    flags: 0x801,
  })
})
test('retreat dispatcher bypasses ordinary destination gates and preserves its uncapped route length', () => {
  const f = fixture()
  f.request.from = [40, 20]
  f.request.target = [42, 20]
  f.request.retreatDistance = 22
  const result = api.findOriginalRunPath(f.request, {
    ...f.host,
    destinationBlocked() {
      throw Error('ordinary gate reached')
    },
    weighted: {
      beginSearch() {
        throw Error('weighted search reached')
      },
    },
  })
  assert.equal(result.count, 20)
  assert.equal(result.writtenDirections.length, 20)
  assert.deepEqual(result.target, [20, 20])
  assert.throws(
    () => api.findOriginalRunPath({ ...f.request, retreatDistance: undefined }, f.host),
    /signed32 retreat distance/,
  )
  assert.throws(() => api.findOriginalRunPath(f.request, { greedy: f.host.greedy }), /native800 needs/)
  assert.throws(() => api.findOriginalRetreatPath({ ...f.request, flags: 0 }, f.host), /retreat solver flag/)
})
function image() {
  const rows: any[] = [
      {
        handle: actor,
        type: 16,
        baseFlags: 0,
        currentArt: null,
        spellFlags: 0,
        dead: false,
        portal: null,
        sceneryGoals: 'empty',
      },
    ],
    terrain: any[] = []
  for (let high = 0; high < 64; high++)
    for (let low = 0; low < 64; low++) terrain.push({ location: [low, high], blocked: 0, ignoreBlocked: 0 })
  return { limits: [64, 64], coverage: [[0, 0]], rows, loaded: [] as any[], terrain, pcLeader: null }
}
const budget = { window: 37, count: 2, elapsed: 4, initialized: true },
  policy = { npcSearchCountLimit: 0, npcSearchElapsedLimit: 0 }
test('retreat planning image uses current native collision rows and preserves weighted budget while avoiding the threat tile', () => {
  const data = image(),
    f = fixture()
  data.rows.push({ ...data.rows[0], handle: { low: 2, high: 1 }, dead: null })
  data.loaded.push({ location: [22, 20], rows: [1] }) // unavailable threat life must not be queried as an ordinary destination
  const straight = api.searchOriginalNpcPlanningImage(data, f.request, budget, policy)
  assert.deepEqual(straight.path.target, [15, 20])
  assert.equal(straight.path.count, 5)
  assert.deepEqual(straight.budget, budget)
  assert.deepEqual(straight.lifeRows, [])
  data.rows.push({ ...data.rows[0], handle: { low: 3, high: 1 } })
  data.loaded.push({ location: [19, 20], rows: [2] })
  const diverted = api.searchOriginalNpcPlanningImage(data, f.request, budget, policy)
  // The live west-side blocker also excludes the adjoining diagonals under
  // the actual43FE00 corner rules, so native direction3 is the first escape.
  assert.deepEqual(diverted.path.target, [20, 25])
  assert.equal(diverted.path.count, 5)
  assert.equal(diverted.lifeRows.includes(2), true)
  assert.deepEqual(diverted.budget, budget)
})
test('retreat planning image refuses missing operands accessors and ordinary requests with a stray distance', () => {
  const data = image(),
    f = fixture(),
    { retreatDistance, ...plain } = f.request
  assert.throws(
    () => api.searchOriginalNpcPlanningImage(data, plain, budget, policy),
    /retreat flag and input distance/,
  )
  assert.throws(
    () => api.searchOriginalNpcPlanningImage(data, { ...f.request, flags: 0 }, budget, policy),
    /retreat flag and input distance/,
  )
  let touched = 0
  const getter = { ...f.request }
  Object.defineProperty(getter, 'retreatDistance', {
    get() {
      touched++
      return 7
    },
  })
  assert.throws(() => api.searchOriginalNpcPlanningImage(data, getter, budget, policy), /accessor refused/)
  assert.equal(touched, 0)
})
function action() {
  const f = fixture(),
    trace: any[] = [],
    packet = Array(17).fill(0),
    threat = { low: 2, high: 1 },
    context = {
      actor,
      target: threat,
      state: 1,
      action: 0,
      spell: 10000,
      category: -1,
      item: null,
      leader: null,
      targetMode: -1,
    },
    host = {
      guard: (body: () => void) => body(),
      packet: () => {
        trace.push('packet')
        return packet
      },
      npcFlags: () => {
        trace.push('flags')
        return 0x50000041
      },
      setNpcFlags: (_who: any, value: number) => {
        trace.push(['write', value])
      },
      distance: () => {
        trace.push('distance')
        return 2n
      },
      location: (who: any) => {
        trace.push('location')
        return packed(who === actor ? [20, 20] : [22, 20])
      },
      findPath: (request: any) => {
        trace.push(['search', request])
        return api.findOriginalRetreatPath(request, f.host)
      },
      requestMove: (_who: any, target: any) => {
        trace.push(['move', target])
        return 0
      },
    }
  return { f, trace, packet, context, host }
}
test('retreat action uses packet15 default range and queues the rewritten destination without clearing a normal refusal', () => {
  const a = action()
  api.runOriginalNpcRetreatAction(a.host, a.context)
  assert.deepEqual(
    a.trace.map(t => (Array.isArray(t) ? t[0] : t)),
    ['packet', 'flags', 'distance', 'location', 'location', 'search', 'move'],
  )
  const request = a.trace.find(t => Array.isArray(t) && t[0] === 'search')[1]
  assert.equal(request.retreatDistance, 5)
  assert.equal(request.flags, 0x800)
  assert.equal(request.maximumSteps, 100)
  assert.deepEqual(a.trace.at(-1), ['move', { low: 17, high: 20 }])
  assert.deepEqual(a.f.projections, [1])
})
test('retreat action preserves absent override laziness and clears the captured word at the inclusive range boundary', () => {
  const absent = action()
  absent.host.npcFlags = () => 0x40000041
  api.runOriginalNpcRetreatAction(absent.host, absent.context)
  assert.deepEqual(absent.trace, ['packet'])
  const equal = action()
  equal.packet[15] = 2
  api.runOriginalNpcRetreatAction(equal.host, equal.context)
  assert.deepEqual(equal.trace, ['packet', 'flags', 'distance', ['write', 0x40000041]])
  const negative = action()
  negative.packet[15] = -99
  negative.host.distance = () => 5n
  api.runOriginalNpcRetreatAction(negative.host, negative.context)
  assert.deepEqual(negative.trace, ['packet', 'flags', ['write', 0x40000041]])
})
test('retreat action keeps a signed64 distant threat comparison and clears only the override on failed search', () => {
  const far = action()
  far.host.distance = () => 0x100000000n
  api.runOriginalNpcRetreatAction(far.host, far.context)
  assert.deepEqual(far.trace, ['packet', 'flags', ['write', 0x40000041]])
  const failed = action()
  failed.f.host.greedy.terrainBlocked = () => 1
  api.runOriginalNpcRetreatAction(failed.host, failed.context)
  assert.deepEqual(failed.trace.at(-1), ['write', 0x40000041])
  assert.equal(
    failed.trace.some(t => Array.isArray(t) && t[0] === 'move'),
    false,
  )
})
test('retreat action retains caught faults and rejects replay or context replacement before movement publication', () => {
  const fault = action()
  fault.host.findPath = () => {
    throw Error('actual retreat search fault')
  }
  fault.host.guard = (body: () => void) => {
    try {
      body()
    } catch {}
  }
  assert.throws(() => api.runOriginalNpcRetreatAction(fault.host, fault.context), /actual retreat search fault/)
  assert.equal(
    fault.trace.some(t => Array.isArray(t) && t[0] === 'move'),
    false,
  )
  const replay = action()
  replay.host.guard = (body: () => void) => {
    body()
    body()
  }
  assert.throws(() => api.runOriginalNpcRetreatAction(replay.host, replay.context), /guard replay/)
  const changed = action(),
    find = changed.host.findPath
  changed.host.findPath = request => {
    const value = find(request)
    changed.context.actor = { low: 77, high: 1 }
    return value
  }
  assert.throws(() => api.runOriginalNpcRetreatAction(changed.host, changed.context), /actor changed/)
  assert.equal(
    changed.trace.some(t => Array.isArray(t) && t[0] === 'move'),
    false,
  )
})
