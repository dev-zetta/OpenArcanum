// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: "export * from './server/combat/OriginalAttackFleePath'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} as any }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
function fixture() {
  const calls: any[] = [],
    bank = {
      capacity: 100,
      flags: 0x8083,
      directions: [7, 7, 7, 7, 7, 7, 7, 7, 3, 4, 5, 6],
      ownerDepth: 3,
      index: 7,
      count: 2,
      maximumSteps: 12,
      maximumLimit: 20,
      from: { low: 1, high: 2 },
      target: { low: 3, high: 4 },
    },
    options = {
      targetFlags: 0,
      spellFlags: 0,
      slotFlags: 0x400,
      x: 0,
      y: 0,
      ready: 1,
      count: 8,
      partial: 0,
      range: 9,
      aid: 0x2a100020,
      rotation: 2,
    },
    h: any = {
      guard: (body: () => any) => body(),
      sourceId: () => 'actor',
      targetId: () => 'threat',
      legacyNetworkFlags: () => 0,
      clientPath() {
        throw Error('unexpected client')
      },
      range: () => options.range,
      depth: () => 1,
      slotFlags: () => options.slotFlags,
      intField: (id: string, key: number) =>
        id === 'threat'
          ? options.targetFlags
          : key === 0x14
            ? options.spellFlags
            : key === 1
              ? options.aid
              : key === 3
                ? options.x
                : options.y,
      location: (id: string) => (id === 'actor' ? { low: 12, high: 20 } : { low: 10, high: 20 }),
      direction: (from: any, to: any) => {
        calls.push(['direction', from, to])
        return 2
      },
      nextLocation: (from: any, direction: number) => {
        assert.equal(direction, 2)
        calls.push('step')
        return { low: from.low + 1, high: from.high }
      },
      setFrameTarget: (to: any) => {
        calls.push(['frame-target', to])
      },
      preparePath: (r: any, mode: number) => {
        calls.push(['prepare', r.flags, r.maximumSteps, mode])
        assert.equal(r.directions === bank.directions, true)
        return options.ready
      },
      findPath: (r: any) => {
        calls.push(['find', r.flags])
        for (let i = 0; i < options.count; i++) r.directions[i + r.directionOffset] = 2
        r.partialCount = options.partial
        return options.count
      },
      artRotation: (aid: number) => {
        calls.push(['rotation', aid])
        return options.rotation
      },
      withRotation: (aid: number, direction: number) => {
        calls.push(['with-rotation', aid, direction])
        return 0x2a101820
      },
      installAid: (id: string, aid: number) => {
        calls.push(['install', id, aid])
      },
      isPc: () => 0,
      stopAction: () => {
        calls.push('stop')
      },
      refreshAi: () => {
        calls.push('refresh')
      },
    }
  return { calls, bank, options, h, run: () => api.originalAttackFleePath(h, bank) }
}
test('flee path projects range plus one away from the actual threat and uses normal common path flags and retained maxima', () => {
  const f = fixture()
  assert.equal(f.run(), 1)
  assert.equal(f.calls.filter(v => v === 'step').length, 10)
  assert.deepEqual(f.calls[0], ['direction', { low: 10, high: 20 }, { low: 12, high: 20 }])
  assert.deepEqual(
    f.calls.find(v => Array.isArray(v) && v[0] === 'frame-target'),
    ['frame-target', { low: 20, high: 20 }],
  )
  assert.deepEqual(f.calls.at(-2), ['prepare', 0x78, 17, 1])
  assert.deepEqual(f.calls.at(-1), ['find', 0x78])
  assert.equal(f.bank.ownerDepth, 1)
  assert.equal(f.bank.maximumSteps, 17)
  assert.equal(f.bank.maximumLimit, 20)
  assert.equal(f.bank.count, 8)
  assert.equal(f.bank.index, 0)
  assert.equal(f.bank.flags, 0x8080)
  assert.deepEqual(f.bank.from, { low: 12, high: 20 })
  assert.deepEqual(f.bank.target, { low: 20, high: 20 })
  assert.deepEqual(f.bank.directions, [2, 2, 2, 2, 2, 2, 2, 2, 3, 4, 5, 6])
})
test('flee target Off gate leaves the complete existing path and frame target untouched', () => {
  const f = fixture(),
    before = structuredClone(f.bank)
  f.options.targetFlags = 2
  assert.equal(f.run(), 0)
  assert.deepEqual(f.bank, before)
  assert.deepEqual(f.calls, [])
})
test('refused flee preparation preserves count index locations and byte suffix while retaining earlier numeric initialization', () => {
  const f = fixture(),
    old = structuredClone(f.bank)
  f.options.ready = 0
  assert.equal(f.run(), 0)
  assert.equal(f.bank.ownerDepth, 1)
  assert.equal(f.bank.maximumSteps, 17)
  assert.equal(f.bank.count, old.count)
  assert.equal(f.bank.index, old.index)
  assert.equal(f.bank.flags, old.flags)
  assert.deepEqual(f.bank.directions, old.directions)
  assert.deepEqual(f.bank.from, old.from)
  assert.deepEqual(f.bank.target, old.target)
  assert.equal(f.calls.at(-1), 'stop')
})
test('empty actual flee search writes new locations and zero count before the non-PC stop without resetting stale index or flags', () => {
  const f = fixture()
  f.options.count = 0
  assert.equal(f.run(), 0)
  assert.equal(f.bank.count, 0)
  assert.equal(f.bank.index, 7)
  assert.equal(f.bank.flags, 0x8083)
  assert.deepEqual(f.bank.target, { low: 20, high: 20 })
  assert.equal(f.calls.at(-1), 'stop')
})
test('positive partial flee output sets20 before its real AI cleanup port and preserves the faulting prefix for rollback', () => {
  const f = fixture()
  f.options.partial = 1
  f.h.refreshAi = () => {
    assert.equal(f.bank.flags, 0x80a3)
    assert.equal(f.bank.count, 8)
    assert.equal(f.bank.index, 7)
    throw Error('actual goal cleanup')
  }
  assert.throws(f.run, /actual goal cleanup/)
  assert.equal(f.bank.index, 7)
})
test('flee flags preserve spell6 and exact slot78 without reaching ART ports between centered path operations', () => {
  const f = fixture()
  f.options.spellFlags = 0x20000
  assert.equal(f.run(), 1)
  assert.deepEqual(
    f.calls.find(v => Array.isArray(v) && v[0] === 'prepare'),
    ['prepare', 0x7e, 17, 1],
  )
  assert.equal(
    f.calls.some(v => Array.isArray(v) && ['rotation', 'install', 'with-rotation'].includes(v[0])),
    false,
  )
})
test('flee map-edge and asynchronous solver results are explicit faults and never become empty valid paths', () => {
  const f = fixture()
  f.h.nextLocation = () => null
  assert.throws(f.run, /map-edge/)
  assert.equal(
    f.calls.some(v => Array.isArray(v) && v[0] === 'frame-target'),
    false,
  )
  const g = fixture()
  g.h.findPath = () => Promise.resolve(8)
  assert.throws(g.run, /DWORD/)
  assert.equal(g.bank.count, 2)
})
test('flee range increment preserves signed32 overflow and rejects an excessive actual target projection budget', () => {
  const f = fixture()
  f.options.range = 0x7fffffff
  assert.equal(f.run(), 1)
  assert.equal(f.calls.includes('step'), false)
  assert.deepEqual(f.bank.target, { low: 10, high: 20 })
  const g = fixture()
  g.options.range = 2000
  assert.throws(g.run, /execution budget/)
})
test('noncentered flee reserves byte0 and one solver step while matching rotation advances index without adding to count', () => {
  const f = fixture()
  f.options.x = -3
  assert.equal(f.run(), 1)
  assert.deepEqual(
    f.calls.find(v => Array.isArray(v) && v[0] === 'prepare'),
    ['prepare', 0x78, 16, 1],
  )
  assert.equal(f.bank.maximumSteps, 17)
  assert.equal(f.bank.count, 8)
  assert.equal(f.bank.index, 1)
  assert.equal(f.bank.flags, 0x8080)
  assert.deepEqual(f.bank.directions, [7, 2, 2, 2, 2, 2, 2, 2, 2, 4, 5, 6])
  assert.deepEqual(f.calls.at(-1), ['rotation', f.options.aid])
})
test('noncentered flee reverse tail discards rotated ART return and installs the original word before writing reserved byte', () => {
  const f = fixture()
  f.options.y = 1
  f.options.rotation = 6
  f.h.installAid = (id: string, aid: number) => {
    assert.equal(f.bank.directions[0], 7)
    assert.equal(f.bank.index, 0)
    assert.equal(f.bank.flags, 0x8080)
    f.calls.push(['install', id, aid])
  }
  assert.equal(f.run(), 1)
  assert.equal(f.bank.count, 8)
  assert.equal(f.bank.index, 0)
  assert.equal(f.bank.directions[0], 2)
  assert.deepEqual(f.calls.slice(-3), [
    ['rotation', f.options.aid],
    ['with-rotation', f.options.aid, 2],
    ['install', 'actor', f.options.aid],
  ])
})
test('flee path initializes maxima from the first LOCATION then reads the actual solver start again before preparation', () => {
  const f = fixture()
  let reads = 0
  f.h.location = (id: string) => (id === 'threat' ? { low: 10, high: 20 } : { low: reads++ === 0 ? 12 : 13, high: 20 })
  assert.equal(f.run(), 1)
  assert.equal(reads, 2)
  assert.equal(f.bank.maximumSteps, 17)
  assert.deepEqual(f.bank.from, { low: 13, high: 20 })
})
test('noncentered flee refusal and empty output keep ART lazy and preserve the reserved prefix', () => {
  for (const ready of [0, 1]) {
    const f = fixture()
    f.options.x = 4
    f.options.ready = ready
    f.options.count = 0
    const prior = structuredClone(f.bank)
    assert.equal(f.run(), 0)
    assert.equal(f.bank.index, prior.index)
    assert.equal(f.bank.flags, prior.flags)
    assert.equal(f.bank.directions[0], prior.directions[0])
    assert.equal(f.bank.count, ready ? 0 : prior.count)
    assert.equal(f.calls.at(-1), 'stop')
    assert.equal(
      f.calls.some(v => Array.isArray(v) && v[0] === 'rotation'),
      false,
    )
  }
})
test('noncentered flee compares a signed byte and retains the uncommitted numeric prefix when the ART install faults', () => {
  const f = fixture()
  f.options.y = -2
  f.options.rotation = 6
  const solver = f.h.findPath
  f.h.findPath = (request: any) => {
    const n = solver(request)
    request.directions[1] = 0xfe
    return n
  }
  f.h.installAid = () => {
    throw Error('actual ART install failed')
  }
  assert.throws(f.run, /actual ART install failed/)
  assert.equal(f.bank.index, 0)
  assert.equal(f.bank.count, 8)
  assert.equal(f.bank.directions[0], 7)
  assert.deepEqual(f.calls.at(-1), ['with-rotation', f.options.aid, 2])
  const g = fixture()
  g.options.x = 1
  g.h.artRotation = () => Promise.resolve(2)
  assert.throws(g.run, /signed32/)
  assert.equal(g.bank.directions[0], 7)
})
