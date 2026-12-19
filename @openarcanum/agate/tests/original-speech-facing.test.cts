// SPDX-License-Identifier: GPL-3.0-or-later
import type * as Facing from '../src/server/authority/OriginalSpeechFacing'
import type * as Queue from '../src/server/authority/OriginalQueuedRun'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api: typeof Facing & typeof Queue
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../src')
  const result = await build({
    stdin: {
      contents:
        "export * from './server/authority/OriginalSpeechFacing.ts';export * from './server/authority/OriginalQueuedRun.ts'",
      resolveDir: root,
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const mod = new Module(__filename + '.bundle.cjs', module) as any
  mod.filename = __filename + '.bundle.cjs'
  mod.paths = module.paths
  mod._compile(result.outputFiles[0].text, mod.filename)
  api = mod.exports
})
function fixture() {
  const calls: unknown[] = [],
    state = { dead: false, main: false, rotation: 7, interrupt: 1, request: 1 }
  const host: Facing.OriginalSpeechFacingHost<string> = {
    guard: body => body(),
    isDead: actor => {
      calls.push(['dead', actor])
      return state.dead
    },
    hasMainGoal: actor => {
      calls.push(['main', actor])
      return state.main
    },
    interrupt: (...args) => {
      calls.push(['interrupt', ...args])
      return state.interrupt
    },
    rotationBetween: (...args) => {
      calls.push(['rotation', ...args])
      return state.rotation
    },
    requestTurn: (...args) => {
      calls.push(['request', ...args])
      return state.request
    },
  }
  return {
    calls,
    state,
    host,
    run: (listener: string | null = 'pc') => api.stageOriginalSpeechFacing(host, 'npc', listener),
  }
}

test('null listener, dead speaker and existing main goal preserve native lazy read order', () => {
  const nil = fixture()
  assert.deepEqual(nil.run(null), { kind: 'no-listener' })
  assert.deepEqual(nil.calls, [])
  const dead = fixture()
  dead.state.dead = true
  assert.deepEqual(dead.run(), { kind: 'dead-speaker' })
  assert.deepEqual(dead.calls, [['dead', 'npc']])
  const main = fixture()
  main.state.main = true
  assert.deepEqual(main.run(), { kind: 'main-goal' })
  assert.deepEqual(main.calls, [
    ['dead', 'npc'],
    ['main', 'npc'],
  ])
})

test('priority3 interruption precedes rotation query and goal53 request for all original directions', () => {
  for (let rotation = 0; rotation < 8; rotation++) {
    const f = fixture()
    f.state.rotation = rotation
    const result = f.run()
    assert.deepEqual(result, { kind: 'turn-requested', rotation })
    assert.ok(Object.isFrozen(result))
    assert.deepEqual(f.calls, [
      ['dead', 'npc'],
      ['main', 'npc'],
      ['interrupt', 'npc', 3, 0, 1],
      ['rotation', 'npc', 'pc'],
      ['request', 'npc', rotation],
    ])
  }
})

test('native refusal return values do not suppress the request or the caller presentation', () => {
  for (const interrupt of [0, 1])
    for (const request of [0, 1]) {
      const f = fixture()
      Object.assign(f.state, { interrupt, request })
      const result = f.run()
      f.calls.push('bubble')
      f.calls.push('audio')
      assert.equal(result.kind, 'turn-requested')
      assert.deepEqual(f.calls.slice(-3), [['request', 'npc', 7], 'bubble', 'audio'])
    }
})

test('the direction is sampled after interruption and neither result waits for facing completion', () => {
  const f = fixture()
  f.host.interrupt = () => {
    f.state.rotation = 2
    return 0
  }
  assert.deepEqual(f.run(), { kind: 'turn-requested', rotation: 2 })
  assert.equal(f.calls.filter(value => Array.isArray(value) && value[0] === 'request').length, 1)
})

test('all reached provider faults propagate inside the shared guard without inventing success', () => {
  for (const name of ['isDead', 'hasMainGoal', 'interrupt', 'rotationBetween', 'requestTurn'] as const) {
    const f = fixture(),
      error = Error('Owned ' + name)
    ;(f.host as any)[name] = () => {
      throw error
    }
    assert.throws(
      () => f.run(),
      caught => caught === error,
    )
  }
  for (const rotation of [-1, 8, NaN, 0.5]) {
    const f = fixture()
    f.state.rotation = rotation
    assert.throws(() => f.run(), /rotation0..7/)
    assert.equal(f.calls.length, 4)
  }
  for (const name of ['isDead', 'hasMainGoal'] as const) {
    const f = fixture()
    ;(f.host as any)[name] = () => 0
    assert.throws(() => f.run(), /boolean/)
  }
})

test('rejected asynchronous providers are consumed and refuse synchronously', async () => {
  for (const name of ['isDead', 'hasMainGoal', 'interrupt', 'rotationBetween', 'requestTurn'] as const) {
    const f = fixture()
    ;(f.host as any)[name] = () => Promise.reject(Error('Owned async ' + name))
    assert.throws(() => f.run(), /synchronously/)
  }
  await new Promise(resolve => setImmediate(resolve))
})

test('late request failure permits the common transaction guard to undo prior interruption', () => {
  const f = fixture()
  let writes = 0
  f.host.guard = body => {
    const before = writes
    try {
      return body()
    } catch (error) {
      writes = before
      throw error
    }
  }
  f.host.interrupt = () => {
    writes++
    return 1
  }
  f.host.requestTurn = () => {
    throw Error('Owned registration fault')
  }
  assert.throws(() => f.run(), /registration fault/)
  assert.equal(writes, 0)
})

test('composed native constructor queues53 at+5 without a synchronous pose edit and repeated speech keeps its goal', () => {
  const f = fixture(),
    actorId = 'npc',
    word = 0x2b100800
  const cold = api.createOriginalQueuedRunState(
    actorId,
    {
      flags: 1,
      capacity: 8,
      index: 0,
      count: 0,
      maximumSteps: 0,
      maximumLimit: 0,
      ownerDepth: 0,
      from: { low: 0, high: 0 },
      target: { low: 0, high: 0 },
      directions: Array(8).fill(0),
    },
    0,
    null,
  )
  let queued: Queue.OriginalQueuedRunState | null = null,
    scheduled = 0
  const constructor: Queue.OriginalQueuedTurnRequestHost = {
    guard: body => body(),
    rotation: () => (word >>> 11) & 7,
    admitTurn: () => 1,
    combatMode: () => 0,
    isActiveActor: () => true,
    hasHeader8ZeroGoal: () => Number(queued?.active ?? false),
    interruptPriority: () => 1,
    acquireTurnSlot: () => cold,
    goalAdded() {},
    scheduleTurn: (_context, delay) => {
      assert.equal(delay, 5)
      scheduled++
      return 1
    },
  }
  f.host.hasMainGoal = () => Boolean(queued?.active)
  f.host.requestTurn = (_actor, rotation) => {
    const result = api.requestOriginalQueuedTurn(actorId, rotation, 100, constructor)
    queued = result.state
    return result.nativeReturn
  }
  assert.equal(f.run().kind, 'turn-requested')
  assert.equal(word, 0x2b100800)
  assert.equal(queued?.active, true)
  assert.equal(queued?.dueAnimationMs, 105)
  assert.equal(queued?.frames[0]?.goal, 53)
  assert.equal(queued?.frames[0]?.rotation, 7)
  const before = JSON.stringify(queued)
  f.state.rotation = 4
  assert.deepEqual(f.run(), { kind: 'main-goal' })
  assert.equal(scheduled, 1)
  assert.equal(JSON.stringify(queued), before)
  // Owned constructor ports; the actual Source registry has separate live tests.
})
