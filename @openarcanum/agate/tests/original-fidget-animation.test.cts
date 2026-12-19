// SPDX-License-Identifier: GPL-3.0-or-later
// Authored scalar/call-order controls. These fixtures grant no Source writes.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof import('../src/server/combat/OriginalFidgetAnimation')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: "export * from './server/combat/OriginalFidgetAnimation'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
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
  const events: unknown[][] = [],
    s = {
      source: 'pc' as string | null,
      argument: -1,
      aid: 0x28000007,
      flags: 0x8d,
      interval: 77,
      type: 15,
      objectFlags: 0,
      critterFlags: 0,
      flagsDb: 2,
      distance: 30n,
      combat: 0,
      frame: 0,
      status: 0,
      fps: 12,
      actionFrame: 4,
      frames: 8,
    }
  const call = (name: string, ...args: unknown[]) => {
    events.push([name, ...args])
  }
  const host: import('../src/server/combat/OriginalFidgetAnimation').OriginalFidgetAnimationHost = {
    guard: <T,>(body: () => T) => body(),
    sourceId: () => s.source,
    animationArgument() {
      call('argument')
      return s.argument
    },
    slotFlags: () => s.flags,
    setSlotFlags(value) {
      call('flags', value)
      s.flags = value
    },
    setFrameIntervalMs(value) {
      call('interval', value)
      s.interval = value
    },
    partyAnchor() {
      call('40DA50')
      return 'anchor'
    },
    distance(source, target) {
      call('441AE0', source, target)
      return s.distance
    },
    intField(source, field) {
      call('406CA0', source, field)
      switch (field) {
        case 1:
          return s.aid
        case 0x14:
          return s.objectFlags
        case 0x14f:
          return s.type
        case 0xda:
          return s.critterFlags
        case 0xdb:
          return s.flagsDb
      }
    },
    setArtFrame(aid, frame) {
      call('502C40', aid, frame)
      return aid & ~7
    },
    critterAnimation(aid) {
      call('503E20', aid)
      return 0
    },
    installAid(source, aid) {
      call('43EB30', source, aid)
      s.aid = aid
    },
    artInfo(aid) {
      call('5030B0', aid)
      return { status: s.status, fps: s.fps, actionFrame: s.actionFrame, frameCount: s.frames }
    },
    artFrame(aid) {
      call('502B50', aid)
      return s.frame
    },
    advanceArtFrame(source) {
      call('43F7F0', source)
    },
    artType(aid) {
      call('502700', aid)
      return 2
    },
    voice(source, kind) {
      call('4F0ED0', source, kind)
      return -1
    },
    playVoice(sound, enabled, source) {
      call('41B930', sound, enabled, source)
    },
    inCombatMode(source) {
      call('4B3D50', source)
      return s.combat
    },
    assertion(address, line, role) {
      call('assert', address, line, role)
    },
    debugBreak() {
      call('44EEE0')
    },
    reportNullGoal() {
      call('null-goal')
    },
    reportArtFailure(aid) {
      call('art-failure', aid)
    },
  }
  return { s, events, host, names: () => events.map(row => row[0]) }
}
test('fidget callbacks keep null diagnostics and animation bit query separate from actor providers', () => {
  const f = fixture()
  f.s.source = null
  assert.equal(api.beginOriginalFidgetAnimation(f.host), 0)
  assert.deepEqual(f.events, [['assert', '0042CDF0', 0x24c8, 'object'], ['44EEE0'], ['null-goal']])
  f.events.length = 0
  assert.equal(api.updateOriginalFidgetAnimation(f.host), 0)
  assert.deepEqual(f.events, [['assert', '0042CF40', 0x250a, 'object'], ['44EEE0'], ['null-goal']])
  f.events.length = 0
  assert.equal(api.continueOriginalFidgetAnimation(f.host), 0)
  assert.deepEqual(f.events, [['assert', '004298D0', 0x1b06, 'source'], ['44EEE0']])
  f.events.length = 0
  assert.equal(api.needsOriginalFidgetAnimation(f.host), 1)
  f.s.flags |= 0x10
  assert.equal(api.needsOriginalFidgetAnimation(f.host), 0)
  assert.equal(f.events.length, 0)
})
test('fidget begin keeps inclusive distance30 and resets current frame before the object status refusal', () => {
  const far = fixture()
  far.s.distance = 31n
  assert.equal(api.beginOriginalFidgetAnimation(far.host), 0)
  assert.deepEqual(far.names(), ['40DA50', '441AE0'])
  const f = fixture()
  f.s.objectFlags = 0x10000
  assert.equal(api.beginOriginalFidgetAnimation(f.host), 0)
  assert.deepEqual(f.events, [
    ['40DA50'],
    ['441AE0', 'pc', 'anchor'],
    ['argument'],
    ['406CA0', 'pc', 1],
    ['502C40', 0x28000007, 0],
    ['406CA0', 'pc', 0x14],
  ])
  const admitted = fixture()
  admitted.s.distance = -(1n << 63n)
  assert.equal(api.beginOriginalFidgetAnimation(admitted.host), 1)
  const explicit = fixture()
  explicit.s.argument = 0x28000006
  assert.equal(api.beginOriginalFidgetAnimation(explicit.host), 1)
  assert.equal(explicit.names().includes('502C40'), false)
  assert.equal(explicit.s.aid, 0x28000006)
})
test('fidget begin queries critter animation before incapacitation and uses raw FPS without attack speed adjustment', () => {
  const blocked = fixture()
  blocked.s.critterFlags = 0x40
  assert.equal(api.beginOriginalFidgetAnimation(blocked.host), 0)
  assert.deepEqual(blocked.names().slice(-2), ['503E20', '406CA0'])
  assert.equal(blocked.names().includes('43EB30'), false)
  const f = fixture()
  assert.equal(api.beginOriginalFidgetAnimation(f.host), 1)
  assert.equal(f.s.interval, 83)
  assert.equal(f.s.flags, 0x91)
  assert.deepEqual(f.names(), [
    '40DA50',
    '441AE0',
    'argument',
    '406CA0',
    '502C40',
    '406CA0',
    '406CA0',
    '503E20',
    '406CA0',
    '43EB30',
    '5030B0',
    'interval',
    'flags',
  ])
  const noncritter = fixture()
  noncritter.s.type = 5
  noncritter.s.critterFlags = 0x60
  assert.equal(api.beginOriginalFidgetAnimation(noncritter.host), 1)
  assert.equal(noncritter.names().includes('503E20'), false)
  const tinyInterval = fixture()
  tinyInterval.s.fps = 0xffffffff
  assert.equal(api.beginOriginalFidgetAnimation(tinyInterval.host), 1)
  assert.equal(tinyInterval.s.interval, 0)
})
test('fidget ART failure never reads unwritten FPS and zero FPS faults after the real install', () => {
  const f = fixture()
  f.host.artInfo = () => ({
    status: 1,
    get fps(): number {
      throw Error('unwritten fps')
    },
  })
  assert.equal(api.beginOriginalFidgetAnimation(f.host), 1)
  assert.equal(f.s.interval, 100)
  assert.deepEqual(f.names().slice(-3), ['art-failure', 'interval', 'flags'])
  const zero = fixture()
  zero.s.fps = 0
  assert.throws(() => api.beginOriginalFidgetAnimation(zero.host), /division by zero/)
  assert.equal(zero.names().includes('43EB30'), true)
  assert.equal(zero.s.interval, 77)
  assert.equal(zero.s.flags, 0x8d)
  const missing = fixture()
  missing.host.artInfo = () => ({ status: 0 })
  assert.throws(() => api.beginOriginalFidgetAnimation(missing.host), /unavailable ART field: fps/)
})
test('fidget update plays voice3 at frame1 before marking the action frame and advancing', () => {
  const f = fixture()
  f.s.frame = 1
  f.s.actionFrame = 2
  f.s.flags = 0x90
  assert.equal(api.updateOriginalFidgetAnimation(f.host), 1)
  assert.equal(f.s.flags, 0x94)
  assert.deepEqual(f.names(), [
    '406CA0',
    '406CA0',
    '406CA0',
    '406CA0',
    '5030B0',
    '502B50',
    '4F0ED0',
    '41B930',
    'flags',
    '43F7F0',
  ])
  assert.deepEqual(
    f.events.find(row => row[0] === '41B930'),
    ['41B930', -1, 1, 'pc'],
  )
  const noAction = fixture()
  noAction.s.frame = 0
  noAction.s.actionFrame = 0
  noAction.s.flags = 0x10
  assert.equal(api.updateOriginalFidgetAnimation(noAction.host), 1)
  assert.equal(noAction.s.flags, 0x10)
})
test('fidget terminal frame queries ART type without resetting ART and preserves unrelated slot flags', () => {
  const f = fixture()
  f.s.frame = 7
  f.s.flags = 0x94
  f.host.artType = aid => {
    f.events.push(['502700', aid])
    f.s.flags |= 0x20
    return 2
  }
  f.host.artInfo = () => ({
    status: 0,
    frameCount: 8,
    get actionFrame(): number {
      throw Error('unused last-frame action')
    },
  })
  assert.equal(api.updateOriginalFidgetAnimation(f.host), 0)
  assert.equal(f.s.flags, 0xa4)
  assert.deepEqual(f.names().slice(-3), ['502B50', '502700', 'flags'])
  assert.equal(f.names().includes('502C40'), false)
  const failed = fixture()
  failed.s.flags = 0x94
  failed.host.artInfo = () => ({ status: 1 })
  assert.equal(api.updateOriginalFidgetAnimation(failed.host), 0)
  assert.equal(failed.s.flags, 0x84)
  assert.equal(failed.names().includes('502B50'), false)
  assert.equal(failed.names().includes('502700'), false)
  const blocked = fixture()
  blocked.s.objectFlags = 0x10000
  assert.equal(api.updateOriginalFidgetAnimation(blocked.host), 0)
  assert.deepEqual(blocked.names(), ['406CA0'])
  assert.equal(blocked.s.flags, 0x8d)
})
test('fidget continuation keeps combat short circuit and the distinct strict distance30 boundary', () => {
  const combat = fixture()
  combat.s.combat = 1
  combat.host.intField = () => {
    throw Error('combat must short circuit')
  }
  assert.equal(api.continueOriginalFidgetAnimation(combat.host), 1)
  assert.deepEqual(combat.names(), ['4B3D50'])
  const unflagged = fixture()
  unflagged.s.flagsDb = 0
  assert.equal(api.continueOriginalFidgetAnimation(unflagged.host), 0)
  assert.deepEqual(unflagged.names(), ['4B3D50', '406CA0'])
  for (const [value, result] of [
    [29n, 1],
    [30n, 0],
    [31n, 0],
    [-1n, 1],
  ] as const) {
    const f = fixture()
    f.s.distance = value
    assert.equal(api.continueOriginalFidgetAnimation(f.host), result)
  }
})
test('fidget callbacks reject async scalar ports guard replay foreign ART getters and invalid distance without proxy execution', async () => {
  const asyncPort = fixture()
  asyncPort.host.installAid = () => Promise.reject(Error('async native'))
  assert.throws(() => api.beginOriginalFidgetAnimation(asyncPort.host), /synchronously/)
  const replay = fixture()
  replay.host.guard = <T,>(body: () => T) => {
    body()
    return body()
  }
  assert.throws(() => api.needsOriginalFidgetAnimation(replay.host), /guard replay/)
  const skipped = fixture()
  skipped.host.guard = <T,>(_body: () => T) => 0 as T
  assert.throws(() => api.needsOriginalFidgetAnimation(skipped.host), /guard did not return/)
  const asynchronousGuard = fixture()
  asynchronousGuard.host.guard = (<T,>(body: () => T) => Promise.resolve(body())) as any
  assert.throws(() => api.needsOriginalFidgetAnimation(asynchronousGuard.host), /synchronously/)
  const distance = fixture()
  distance.s.distance = 1n << 63n
  assert.throws(() => api.beginOriginalFidgetAnimation(distance.host), /signed64 distance/)
  let traps = 0
  const proxy = fixture()
  proxy.host.artInfo = () =>
    new Proxy(
      { status: 0 },
      {
        getPrototypeOf() {
          traps++
          throw Error('proxy')
        },
        get() {
          traps++
          throw Error('proxy')
        },
      },
    )
  assert.throws(() => api.beginOriginalFidgetAnimation(proxy.host), /ART out buffer/)
  assert.equal(traps, 0)
  let getter = 0
  const art = fixture()
  art.host.artInfo = () => ({
    get status(): number {
      getter++
      throw Error('getter')
    },
  })
  assert.throws(() => api.beginOriginalFidgetAnimation(art.host), /unavailable ART field: status/)
  assert.equal(getter, 0)
  await Promise.resolve()
})
