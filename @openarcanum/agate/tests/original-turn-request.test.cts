// SPDX-License-Identifier: GPL-3.0-or-later
import type * as Turn from '../src/server/authority/OriginalTurnRequest'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api: typeof Turn
before(async () => {
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: "export * from './server/authority/OriginalTurnRequest'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      write: false,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
    })
  const mod = new Module(__filename + '.bundle.cjs', module) as any
  mod.filename = __filename + '.bundle.cjs'
  mod.paths = module.paths
  mod._compile(built.outputFiles[0].text, mod.filename)
  api = mod.exports
})
function fixture() {
  const calls: unknown[] = [],
    state = {
      rotation: 0,
      admit: 1,
      combat: 0,
      active: true,
      main: 0,
      capturedMain: 0,
      prepared: true,
      registration: 1 as 0 | 1,
    },
    goal = { direction: -1 }
  const host: Turn.OriginalTurnRequestHost<typeof goal> = {
    guard: body => body(),
    rotation: id => {
      calls.push(['rotation', id])
      return state.rotation
    },
    admitTurn: id => {
      calls.push(['admit', id])
      return state.admit
    },
    combatMode: () => {
      calls.push('combat')
      return state.combat
    },
    isActiveActor: id => {
      calls.push(['active', id])
      return state.active
    },
    hasHeader8ZeroGoal: (id, capture) => {
      calls.push(['main', id, capture])
      return capture ? state.capturedMain : state.main
    },
    prepareTurn: (id, direction) => {
      calls.push(['prepare', id, direction])
      if (!state.prepared) return null
      goal.direction = direction
      return goal
    },
    registerTurn: (id, actual) => {
      assert.equal(actual === goal, true, 'exact prepared goal')
      calls.push(['register', id, actual.direction])
      return state.registration
    },
  }
  return {
    calls,
    state,
    goal,
    host,
    run: (id: string | null = 'pc', direction = 3) => api.requestOriginalTurn(id, direction, host),
  }
}
test('null actor and already-facing actor do not reach later Source or goal providers', () => {
  const nil = fixture()
  assert.deepEqual(nil.run(null, NaN), { status: 'null-actor', nativeReturn: 0 })
  assert.deepEqual(nil.calls, [])
  const same = fixture()
  same.state.rotation = 3
  assert.deepEqual(same.run(), { status: 'at-target', nativeReturn: 1 })
  assert.deepEqual(same.calls, [['rotation', 'pc']])
})
test('inactive, other combat actor and main-goal branches preserve native short circuits', () => {
  const inactive = fixture()
  inactive.state.admit = 0
  assert.equal(inactive.run().status, 'admission-blocked')
  assert.deepEqual(inactive.calls, [
    ['rotation', 'pc'],
    ['admit', 'pc'],
  ])
  const other = fixture()
  other.state.combat = 1
  other.state.active = false
  assert.equal(other.run().status, 'other-combat-actor')
  assert.deepEqual(other.calls, [['rotation', 'pc'], ['admit', 'pc'], 'combat', ['active', 'pc']])
  const main = fixture()
  main.state.main = 1
  assert.equal(main.run().status, 'existing-header8-zero-goal')
  assert.deepEqual(main.calls, [['rotation', 'pc'], ['admit', 'pc'], 'combat', ['main', 'pc', 0]])
})
test('constructor refusal is native1 while reached registration refusal is native0', () => {
  const constructor = fixture()
  constructor.state.prepared = false
  assert.deepEqual(constructor.run(), { status: 'priority-refused', nativeReturn: 1 })
  assert.equal(constructor.calls.length, 5)
  const registration = fixture()
  registration.state.registration = 0
  assert.deepEqual(registration.run(), { status: 'registration-refused', nativeReturn: 0 })
  assert.deepEqual(registration.calls.slice(-3), [
    ['prepare', 'pc', 3],
    ['main', 'pc', 1],
    ['register', 'pc', 3],
  ])
})
test('the prepared direction precedes the second main-goal query, whose changed result still registers', () => {
  const f = fixture()
  f.state.capturedMain = 1
  const main = f.host.hasHeader8ZeroGoal
  f.host.hasHeader8ZeroGoal = (id, capture) => {
    if (capture) assert.equal(f.goal.direction, 3)
    return main(id, capture)
  }
  assert.deepEqual(f.run(), { status: 'registered', nativeReturn: 1 })
  assert.deepEqual(f.calls, [
    ['rotation', 'pc'],
    ['admit', 'pc'],
    'combat',
    ['main', 'pc', 0],
    ['prepare', 'pc', 3],
    ['main', 'pc', 1],
    ['register', 'pc', 3],
  ])
})
test('all eight directions and a true active-combat actor retain the same initialized request', () => {
  for (let direction = 0; direction < 8; direction++) {
    const f = fixture()
    f.state.rotation = (direction + 1) % 8
    f.state.combat = -1
    const result = f.run('npc', direction)
    assert.deepEqual(result, { status: 'registered', nativeReturn: 1 })
    assert.ok(Object.isFrozen(result))
    assert.equal(f.goal.direction, direction)
    assert.deepEqual(f.calls[3], ['active', 'npc'])
  }
})
test('signed native nonzero results remain true; only registration requires the exact boolean integer', () => {
  const f = fixture()
  f.state.admit = -7
  f.state.main = -1
  assert.equal(f.run().status, 'existing-header8-zero-goal')
  const bad = fixture()
  ;(bad.host.registerTurn as any) = () => 2
  assert.throws(() => bad.run(), /registration result0 or1/)
})
test('malformed actor, direction and reached native values fail without entering later ports', () => {
  for (const id of ['', 'bad\u0000id', 'x'.repeat(2049)]) {
    const f = fixture()
    assert.throws(() => f.run(id), /actor identity/)
    assert.deepEqual(f.calls, [])
  }
  for (const direction of [-1, 8, NaN, 1.5]) {
    const f = fixture()
    assert.throws(() => f.run('pc', direction))
    assert.deepEqual(f.calls, [])
  }
  for (const name of ['rotation', 'admitTurn', 'combatMode', 'hasHeader8ZeroGoal'] as const) {
    const f = fixture()
    ;(f.host as any)[name] = () => NaN
    assert.throws(() => f.run(), /signed32/)
  }
  const active = fixture()
  active.state.combat = 1
  ;(active.host.isActiveActor as any) = () => 1
  assert.throws(() => active.run(), /active-actor identity/)
  const goal = fixture()
  ;(goal.host.prepareTurn as any) = () => undefined
  assert.throws(() => goal.run(), /initialized goal object/)
})
test('faults at each reached provider escape unchanged', () => {
  for (const name of [
    'rotation',
    'admitTurn',
    'combatMode',
    'isActiveActor',
    'hasHeader8ZeroGoal',
    'prepareTurn',
    'registerTurn',
  ] as const) {
    const f = fixture(),
      error = Error('owned ' + name)
    f.state.combat = 1
    ;(f.host as any)[name] = () => {
      throw error
    }
    assert.throws(
      () => f.run(),
      caught => caught === error,
    )
  }
})
test('the second main-goal read can fault and rolls back earlier preparation in the actual host guard', () => {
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
  const prepare = f.host.prepareTurn
  f.host.prepareTurn = (...args) => {
    writes++
    return prepare(...args)
  }
  f.host.hasHeader8ZeroGoal = (_id, capture) => {
    if (capture) throw Error('owned scratch fault')
    return 0
  }
  assert.throws(() => f.run(), /scratch fault/)
  assert.equal(writes, 0)
  assert.equal(
    f.calls.some(row => Array.isArray(row) && row[0] === 'register'),
    false,
  )
})
test('rejected asynchronous providers refuse synchronously and consume their rejection', async () => {
  for (const name of [
    'rotation',
    'admitTurn',
    'combatMode',
    'isActiveActor',
    'hasHeader8ZeroGoal',
    'prepareTurn',
    'registerTurn',
  ] as const) {
    const f = fixture()
    f.state.combat = 1
    ;(f.host as any)[name] = () => Promise.reject(Error('owned async ' + name))
    assert.throws(() => f.run(), /synchronous/)
  }
  await new Promise(resolve => setImmediate(resolve))
})
test('guard replay, omission, result replacement and swallowed failures cannot manufacture a request result', () => {
  const replay = fixture()
  replay.host.guard = body => {
    body()
    return body()
  }
  assert.throws(() => replay.run(), /guard replay/)
  assert.equal(replay.calls.filter(row => Array.isArray(row) && row[0] === 'register').length, 1)
  const omitted = fixture()
  omitted.host.guard = (() => ({ status: 'registered', nativeReturn: 1 })) as any
  assert.throws(() => omitted.run(), /completed synchronous guard/)
  const replaced = fixture()
  replaced.host.guard = body => {
    body()
    return {} as any
  }
  assert.throws(() => replaced.run(), /completed synchronous guard/)
  const swallowed = fixture(),
    error = Error('owned swallowed fault')
  swallowed.host.prepareTurn = () => {
    throw error
  }
  swallowed.host.guard = body => {
    try {
      return body()
    } catch {
      return {} as any
    }
  }
  assert.throws(
    () => swallowed.run(),
    caught => caught === error,
  )
})
test('retained guard bodies cannot enter the request after a synchronous or asynchronous refusal', async () => {
  for (const asynchronous of [false, true]) {
    const f = fixture()
    let deferred: (() => unknown) | undefined
    f.host.guard = ((body: () => unknown) => {
      deferred = body
      return asynchronous ? Promise.reject(Error('owned async guard')) : undefined
    }) as any
    assert.throws(() => f.run(), asynchronous ? /synchronously/ : /completed synchronous guard/)
    assert.ok(deferred)
    assert.throws(() => deferred!(), /guard invocation expired/)
    assert.deepEqual(f.calls, [])
  }
  await new Promise(resolve => setImmediate(resolve))
})
