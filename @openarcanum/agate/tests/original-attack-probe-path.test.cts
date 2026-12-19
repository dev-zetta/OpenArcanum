// SPDX-License-Identifier: GPL-3.0-or-later
// Numeric426500/426560 only. Source authority remains a separate real scene.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export {originalAttackProbePath} from './@openarcanum/agate/src/server/combat/OriginalAttackProbePath'",
        resolveDir: root,
        loader: 'ts',
        sourcefile: 'probe-path-tests.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const m = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(built.outputFiles[0]!.text, m.filename)
  api = m.exports
})
function fixture() {
  const trace: any[] = [],
    requests: any[] = [],
    o: any = {
      id: 'actor',
      from: { low: 5, high: 8 },
      target: { low: 36, high: 25 },
      flags: 1,
      objectFlags: 0,
      aid: 0x2a102020,
      x: 0,
      y: 0,
      open: 1,
      biped: 1,
      concealed: 0,
      sneak: 1,
      next: { low: 6, high: 8 },
      terrain: 0,
      collision: 0,
      prepared: 1,
      count: 3,
      pc: 0,
    }
  const host = {
    guard: (body: () => unknown) => body(),
    sourceId: () => o.id,
    targetLocation: () => o.target,
    flags: () => o.flags,
    location: (id: string) => {
      trace.push(['location', id])
      return o.from
    },
    intField(id: string, field: number) {
      trace.push(['field', field])
      return field === 0x14 ? o.objectFlags : field === 1 ? o.aid : field === 3 ? o.x : o.y
    },
    canOpenDoors() {
      trace.push(['open'])
      return o.open
    },
    isBiped() {
      trace.push(['biped'])
      return o.biped
    },
    concealed() {
      trace.push(['concealed'])
      return o.concealed
    },
    effectiveSneak() {
      trace.push(['sneak'])
      return o.sneak
    },
    nextLocation(from: unknown, rotation: number) {
      trace.push(['next', rotation])
      return o.next
    },
    pathCollisionFlags(flags: number) {
      trace.push(['collision-flags', flags])
      return 44
    },
    terrainUnavailable() {
      trace.push(['terrain'])
      return o.terrain
    },
    collides() {
      trace.push(['collision'])
      return o.collision
    },
    preparePath(request: any, mode: number) {
      assert.equal(mode, 1)
      trace.push(['prepare'])
      requests.push(request)
      o.onPrepare?.(request)
      return o.prepared
    },
    findPath(request: any) {
      trace.push(['find'])
      assert.equal(request.directions.length, 0)
      for (let i = 0; i < o.count; i++) request.directions[i + request.directionOffset] = (i + 1) % 8
      request.partialCount = o.count
      return o.count
    },
    isPc() {
      trace.push(['pc'])
      return o.pc
    },
    stopAction() {
      trace.push(['stop'])
    },
    assertionFailed(address: string, line: number) {
      trace.push(['assert', address, line])
      throw Error('native assertion')
    },
  }
  return { o, trace, requests, host, run: () => api.originalAttackProbePath(host) }
}
test('probe owns fresh local output with known initializer fields and native distance estimate', () => {
  const f = fixture()
  assert.equal(f.run(), 1)
  const r = f.requests[0]
  assert.deepEqual([r.maximumSteps, r.flags, r.directionOffset], [129, 1, 0])
  assert.deepEqual(r.from, { low: 5, high: 8 })
  assert.deepEqual(r.target, { low: 36, high: 25 })
  assert.deepEqual(r.directions, [1, 2, 3])
  assert.equal(
    f.trace.some(r => r[0] === 'stop'),
    false,
  )
  assert.deepEqual(f.trace.slice(0, 8), [
    ['location', 'actor'],
    ['field', 0x14],
    ['open'],
    ['biped'],
    ['concealed'],
    ['field', 1],
    ['field', 3],
    ['field', 4],
  ])
})
test('probe repeated invocations never reuse previous local output or grown maximum', () => {
  const f = fixture()
  assert.equal(f.run(), 1)
  assert.equal(f.run(), 1)
  assert.equal(f.requests.length, 2)
  assert.equal(f.requests[0].directions === f.requests[1].directions, false)
  assert.deepEqual(
    f.requests.map(r => r.maximumSteps),
    [129, 129],
  )
})
test('probe native1000 flag overrides request maximum to200 without guessing old stack bytes', () => {
  const f = fixture()
  f.o.flags = 0x1001
  assert.equal(f.run(), 1)
  assert.equal(f.requests[0].maximumSteps, 200)
})
test('probe applies object door biped and concealed skill flags before mode1 preparation', () => {
  const f = fixture()
  f.o.objectFlags = 0x20000
  f.o.open = 0
  f.o.biped = 0
  f.o.concealed = 1
  f.o.sneak = 0
  assert.equal(f.run(), 1)
  assert.equal(f.requests[0].flags, 0x207)
  assert.equal(f.trace.filter(r => r[0] === 'sneak').length, 1)
})
test('probe mode1 preparation may add flags and gets the private output alias', () => {
  const f = fixture()
  f.o.onPrepare = (r: any) => {
    assert.equal(Object.hasOwn(r, 'partialCount'), false)
    assert.deepEqual(r.directions, [])
    r.flags |= 0x410
  }
  assert.equal(f.run(), 1)
  assert.equal(f.requests[0].flags, 0x411)
})
test('probe failed preparation skips solver and stops only a non-PC source', () => {
  for (const pc of [0, 1]) {
    const f = fixture()
    f.o.prepared = 0
    f.o.pc = pc
    assert.equal(f.run(), 0)
    assert.equal(
      f.trace.some(r => r[0] === 'find'),
      false,
    )
    assert.equal(
      f.trace.some(r => r[0] === 'stop'),
      pc === 0,
    )
  }
})
test('probe no-route result preserves original PC stop-action branch', () => {
  for (const pc of [0, 1]) {
    const f = fixture()
    f.o.count = 0
    f.o.pc = pc
    assert.equal(f.run(), 0)
    assert.equal(
      f.trace.some(r => r[0] === 'find'),
      true,
    )
    assert.equal(
      f.trace.some(r => r[0] === 'stop'),
      pc === 0,
    )
  }
})
test('probe noncentered missing neighbor returns before solver and stop-action', () => {
  const f = fixture()
  f.o.x = 1
  f.o.next = null
  assert.equal(f.run(), 0)
  assert.equal(f.requests.length, 0)
  assert.equal(
    f.trace.some(r => r[0] === 'stop' || r[0] === 'terrain'),
    false,
  )
})
test('probe noncentered terrain and collision early returns retain lazy ordering', () => {
  const terrain = fixture()
  terrain.o.y = 1
  terrain.o.terrain = 1
  assert.equal(terrain.run(), 0)
  assert.equal(
    terrain.trace.some(r => r[0] === 'collision'),
    false,
  )
  const collision = fixture()
  collision.o.x = 1
  collision.o.collision = 1
  assert.equal(collision.run(), 0)
  assert.equal(collision.requests.length, 0)
})
test('probe noncentered success uses shifted buffer and keeps native count without prefix inflation', () => {
  const f = fixture()
  f.o.x = 1
  f.o.aid = 0x2a103820
  f.o.count = 2
  assert.equal(f.run(), 1)
  const r = f.requests[0]
  assert.equal(r.maximumSteps, 128)
  assert.equal(r.directionOffset, 1)
  assert.deepEqual(r.from, { low: 6, high: 8 })
  assert.deepEqual(r.directions, [7, 1, 2])
  assert.equal(r.partialCount, 2)
})
test('probe rotation decoder preserves zero and alternate art-type shifts', () => {
  for (const [aid, rotation] of [
    [0x0fffffff, 0],
    [0x5fffffff, 0],
    [0x6fffffff, 0],
    [0x8fffffff, 0],
    [0xafffffff, 0],
    [0xbfffffff, 0],
    [0x90000a00, 5],
    [0xe0000c00, 6],
    [0x20001800, 3],
  ]) {
    const f = fixture()
    f.o.x = 1
    f.o.aid = aid
    assert.equal(f.run(), 1)
    assert.equal(f.requests[0].directions[0], rotation)
  }
})
test('probe NULL assertion and preparation faults never reach later providers', () => {
  const f = fixture()
  f.o.id = null
  assert.throws(f.run, /native assertion/)
  assert.deepEqual(f.trace, [['assert', '00426500', 0x118d]])
  const bad = fixture(),
    marker = Error('prepare fault')
  bad.o.onPrepare = () => {
    throw marker
  }
  assert.throws(bad.run, (e: unknown) => e === marker)
  assert.equal(
    bad.trace.some(r => r[0] === 'find' || r[0] === 'stop'),
    false,
  )
})
