// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type State = import('../src/server/authority/OriginalBloodGoalRun').OriginalBloodGoalState
let api: typeof import('../src/server/authority/OriginalBloodGoalRun') &
  typeof import('../src/server/authority/OriginalActorGoalData')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    out = await build({
      stdin: {
        contents:
          "export * from './@openarcanum/agate/src/server/authority/OriginalBloodGoalRun';export * from './@openarcanum/agate/src/server/authority/OriginalActorGoalData'",
        resolveDir: root,
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const m = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(s: string, f: string): void
  }
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(out.outputFiles[0]!.text, m.filename)
  api = m.exports
})
function fixture() {
  const trace: string[] = [],
    o = { frame: 0, blocked: false },
    data = api.patchOriginalBloodGoalArt(api.initializeOriginalActorGoalData({ low: 41, high: 7 }, 0), 0x400003c0)
  const record = (s: string) => {
      trace.push(s)
    },
    host: import('../src/server/authority/OriginalBloodGoalRun').OriginalBloodGoalHost = {
      guard: fn => fn(),
      validateActor: id => assert.equal(id, 'owned:blood'),
      validate: c => assert.equal(c.state.data === c.data, true),
      recover: () => 1,
      needsGetUp: () => 0,
      concealed: () => 0,
      beginAnimation: c => {
        record('begin')
        if (o.blocked) return 0
        o.frame = 0
        c.state.frameIntervalMs = 125
        c.state.flags = (c.state.flags & ~12) | 16
        return 1
      },
      updateAnimation: c => {
        if (o.blocked) return 0
        if (o.frame === 3) {
          c.state.flags &= ~16
          return 0
        }
        record('frame' + ++o.frame)
        return 1
      },
      debitAction: (_c, n) => {
        assert.equal(n, 4)
        record('AP')
        return 1
      },
      cleanupRoot: (_c, n) => {
        assert.equal(n, 1)
        record('cleanup')
        return 1
      },
      resetPathOnPop: (_c, n) => {
        assert.equal(n, 0x30000000)
        record('pop')
      },
      resetPathOnTerminate: () => record('terminate'),
      goalRemoved: () => record('removed'),
      rawInterruptMode: () => 0,
      cancelAnimationEvents: () => record('cancel'),
      freeSlot: () => record('free'),
      afterInterrupt: () => record('post'),
      budgetInterrupt: () => {
        throw Error('unexpected budget')
      },
    }
  return { data, o, trace, host, state: api.createOriginalBloodGoalRun('owned:blood', data, 100, 76) }
}
function event(f: ReturnType<typeof fixture>, input: State, clock = input.dueNative): State {
  let state = input
  for (let i = 0; i < 100; i++) {
    const r = api.stepOriginalBloodGoalRun(state, clock, 'current', f.host)
    state = api.readOriginalBloodGoalState(JSON.parse(JSON.stringify(r.state)))
    if (!state.process) return state
  }
  throw Error('blood event failed to yield')
}
test('blood goal0 binds genuine initialized DWORD18 and preserves the independent DWORD30', () => {
  const f = fixture()
  assert.equal(f.data.knownWords[18], 0x400003c0)
  assert.equal(f.data.knownWords[30], api.initializeOriginalActorGoalData({ low: 41, high: 7 }, 0).knownWords[30])
  assert.equal(f.state.dueNative, 105)
  assert.throws(() => api.createOriginalBloodGoalRun('owned:blood', structuredClone(f.data), 100, 76), /initialized/)
  assert.throws(
    () => api.patchOriginalBloodGoalArt(api.initializeOriginalActorGoalData({ low: 1, high: 2 }, 31), 0x400003c0),
    /goal0/,
  )
})
test('blood goal0 follows native frame timing, retains its final frame and pops exactly once', () => {
  const f = fixture()
  let s = event(f, f.state)
  assert.equal(s.dueNative, 113)
  assert.equal(f.o.frame, 0)
  s = event(f, s)
  assert.equal(s.dueNative, 1113)
  assert.equal(f.o.frame, 1)
  s = event(f, s)
  assert.equal(s.dueNative, 2113)
  s = event(f, s)
  assert.equal(f.o.frame, 3)
  s = event(f, s)
  assert.equal(s.active, false)
  assert.equal(s.process, null)
  assert.equal(f.o.frame, 3)
  assert.deepEqual(f.trace, [
    'begin',
    'frame1',
    'frame2',
    'frame3',
    'cleanup',
    'pop',
    'removed',
    'cancel',
    'free',
    'post',
  ])
  assert.equal(event(f, s) === s, false) // diagnostic read is detached, with no native callback replay
  assert.equal(f.trace.length, 10)
})
test('blocked begin follows native cost4 and forward/reverse cleanup without a frame write', () => {
  const f = fixture()
  f.o.blocked = true
  const s = event(f, f.state)
  assert.equal(s.active, false)
  assert.equal(f.o.frame, 0)
  assert.deepEqual(f.trace, ['begin', 'AP', 'cleanup', 'terminate', 'cancel', 'cleanup', 'free', 'post'])
})
test('external interruption cancels, reverses cleanup and frees without the event post tail', () => {
  const f = fixture(),
    s = api.interruptOriginalBloodGoalRun(f.state, 100),
    done = event(f, s, 100)
  assert.equal(done.active, false)
  assert.deepEqual(f.trace, ['cancel', 'cleanup', 'free'])
})
