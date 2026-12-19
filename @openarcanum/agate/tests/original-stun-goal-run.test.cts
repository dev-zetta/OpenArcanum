// SPDX-License-Identifier: GPL-3.0-or-later
// Numeric common-event fixtures only; no actor or mutable Source authority.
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
        contents:
          "export * from './@openarcanum/agate/src/server/authority/OriginalStunGoalRun';export * from './@openarcanum/agate/src/server/authority/OriginalActorGoalData'",
        resolveDir: root,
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
  m._compile(result.outputFiles[0]!.text, m.filename)
  api = m.exports
})
function fixture(cycles = 6) {
  const events: any[] = [],
    self = { low: 17, high: 3 },
    data = api.patchOriginalStunGoalCycles(api.initializeOriginalActorGoalData(self, 57), cycles)
  let frame = 0
  const host = {
    guard: (body: () => unknown) => body(),
    validateActor: (id: string) => assert.equal(id, 'pc'),
    validate: (c: any) => assert.equal(c.data === c.state.data, true),
    recover: (c: any, row: any) => {
      events.push(['recover', row.callback])
      return 1
    },
    needsGetUp: () => 0,
    needsUnconceal: () => 0,
    beginAnimation: (c: any) => {
      events.push('begin')
      frame = 0
      c.state.flags |= 16
      c.state.frameIntervalMs = 166
      return 1
    },
    updateAnimation: (c: any) => {
      events.push('update')
      if (++frame >= 8) {
        c.state.flags &= ~16
        return 0
      }
      return 1
    },
    finishCycle: (c: any) => {
      events.push('cycle')
      c.state.cycles = (c.state.cycles - 1) | 0
      return c.state.cycles <= 0 ? 1 : 0
    },
    debitAction: (_c: any, cost: number) => {
      events.push(['AP', cost])
      return 1
    },
    cleanupRoot: () => {
      events.push('cleanup')
      return 1
    },
    resetPathOnTerminate: () => {
      events.push('path')
    },
    rawInterruptMode: () => 0,
    cancelAnimationEvents: () => {
      events.push('cancel')
    },
    freeSlot: () => {
      events.push('free')
    },
    afterInterrupt: () => {
      events.push('post')
    },
    budgetInterrupt: () => {
      events.push('budget')
    },
  }
  return {
    events,
    host,
    state: api.createOriginalStunGoalRun('pc', data, 100, 76),
    step: (s: any, clock: number, base = 'current') => api.stepOriginalStunGoalRun(s, clock, base, host),
  }
}
function event(f: ReturnType<typeof fixture>, s: any, clock = s.dueNative) {
  for (let i = 0; i < 200; i++) {
    const r = f.step(s, clock)
    s = r.state
    if (!s.process) return s
  }
  throw Error('unbounded event')
}
test('stun57 constructor requires genuine initialized57 packet and keeps the actual frame38 counter', () => {
  const f = fixture()
  assert.equal(f.state.cycles, 6)
  assert.equal(f.state.data.goalType, 57)
  assert.equal(f.state.data.knownWords[38], 6)
  assert.equal(f.state.dueNative, 105)
  assert.equal(Object.isFrozen(f.state), true)
  assert.throws(() => api.createOriginalStunGoalRun('pc', structuredClone(f.state.data), 100, 76), /initialized/)
  assert.throws(
    () => api.patchOriginalStunGoalCycles(api.initializeOriginalActorGoalData({ low: 1, high: 2 }, 2), 6),
    /stun57/,
  )
})
test('stun57 runs six actual cycles with native frame delays and complete cleanup ordering', () => {
  const f = fixture()
  let s = f.state,
    count = 0
  while (s.active && count++ < 80) s = event(f, s)
  assert.equal(s.active, false)
  assert.equal(s.cycles, 0)
  assert.equal(f.events.filter(x => x === 'cycle').length, 6)
  assert.equal(f.events.filter(x => x === 'begin').length, 6)
  assert.deepEqual(f.events.filter(x => typeof x === 'string').slice(-7), [
    'cycle',
    'cleanup',
    'path',
    'cancel',
    'cleanup',
    'free',
    'post',
  ])
  assert.equal(
    f.events.some(x => Array.isArray(x) && x[0] === 'AP'),
    false,
    'successful animation does not take debit failure row',
  )
})
test('stun57 preserves arbitrary callback/control boundaries through numeric save/read', () => {
  const f = fixture(2)
  let s = f.state
  for (let i = 0; i < 5; i++) {
    const r = f.step(s, 105)
    s = api.readOriginalStunGoalState(JSON.parse(JSON.stringify(r.state)))
  }
  assert.equal(s.process !== null, true)
  assert.equal(s.cycles, 2)
  const expected = event(f, s, 105)
  assert.equal(expected.dueNative, 105 + 8, 'begin row yields with native zero-delay8 ticks')
  const updated = event(f, expected)
  assert.equal(updated.dueNative, expected.dueNative + 166 * 8)
  const bad = structuredClone(s)
  bad.cycles = '6'
  assert.throws(() => api.readOriginalStunGoalState(bad))
  bad.cycles = 2
  bad.data.goalType = 2
  assert.throws(() => api.readOriginalStunGoalState(bad))
})
test('stun57 external interruption cancels and cleans its exact continuation without post-event callback', () => {
  const f = fixture(),
    interrupted = api.interruptOriginalStunGoalRun(f.state, 100)
  const s = event(f, interrupted, 100)
  assert.equal(s.active, false)
  assert.deepEqual(
    f.events.filter(x => typeof x === 'string'),
    ['cancel', 'cleanup', 'free'],
  )
  assert.equal(f.state.active, true)
})
test('stun57 refuses unowned get-up/unconceal child stacks instead of pretending the branch completed', () => {
  for (const which of ['needsGetUp', 'needsUnconceal']) {
    const f = fixture()
    f.host[which] = () => 1
    assert.throws(() => event(f, f.state), /child.*owner/)
  }
})
test('stun57 rejects guard replay and stale clock/base without mutating its input', () => {
  const f = fixture(),
    before = JSON.stringify(f.state)
  f.host.guard = (body: () => unknown) => {
    body()
    return body()
  }
  assert.throws(() => f.step(f.state, 105), /replay/)
  assert.equal(JSON.stringify(f.state), before)
  const g = fixture(),
    started = g.step(g.state, 105).state
  assert.throws(() => g.step(started, 106), /clock\/base/)
  assert.throws(() => g.step(started, 105, 'previous-event'), /clock\/base/)
})
