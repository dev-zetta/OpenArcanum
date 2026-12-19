// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
type Host = import('../dist-types/server/combat/OriginalFatigueDamage').OriginalFatigueDamageHost
let api: typeof import('../dist-types/server/combat/OriginalFatigueDamage')
before(async () => {
  const { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: "export * from './@openarcanum/agate/src/server/combat/OriginalFatigueDamage'",
        resolveDir: path.resolve(__dirname, '../../..'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      write: false,
    }),
    module = { exports: {} }
  new Function('require', 'module', 'exports', result.outputFiles[0]!.text)(require, module, module.exports)
  api = module.exports as typeof api
})

function fixture(damage = 0, type = 15, prototype = 0) {
  const state = { damage, notifications: 0, timers: 0, stopped: 0, worn: 0, knockdowns: 0, turns: 0 },
    trace: string[] = []
  const same = (actor: string | null) => assert.equal(actor, 'player')
  const host: Host = {
    guard: body => {
      const before = { ...state }
      try {
        return body()
      } catch (error) {
        Object.assign(state, before)
        throw error
      }
    },
    objectType: actor => {
      same(actor)
      trace.push('type')
      return type
    },
    unconscious: actor => {
      same(actor)
      trace.push('unconscious')
      return Number(30 - state.damage < 1)
    },
    setDamage: (actor, value) => {
      same(actor)
      trace.push('write:' + value)
      state.damage = value
    },
    notify: actor => {
      same(actor)
      trace.push('notify')
      state.notifications++
    },
    isPrototype: actor => {
      same(actor)
      trace.push('prototype')
      return prototype
    },
    scheduleRecovery: (actor, subtype, delay) => {
      same(actor)
      assert.equal(subtype, 0)
      assert.equal(delay, 80000)
      trace.push('schedule')
      state.timers++
      return 1
    },
    stopUnconsciousSpells: actor => {
      same(actor)
      trace.push('spells')
      state.stopped++
    },
    triggerWornUnconsciousEffects: (attacker, victim) => {
      assert.equal(attacker, null)
      same(victim)
      trace.push('worn')
      state.worn++
    },
    requestKnockdown: actor => {
      same(actor)
      trace.push('knockdown')
      state.knockdowns++
      return 1
    },
    endTurn: actor => {
      same(actor)
      trace.push('end-turn')
      state.turns++
    },
  }
  return { host, state, trace }
}

test('45D5A0 writes and notifies before scheduling positive conscious fatigue', () => {
  const f = fixture(3)
  assert.equal(api.setOriginalCritterFatigueDamage(f.host, 'player', 4), 4)
  assert.deepEqual(f.trace, ['type', 'unconscious', 'write:4', 'notify', 'prototype', 'schedule', 'unconscious'])
  assert.equal(f.state.damage, 4)
  assert.equal(f.state.notifications, 1)
  assert.equal(f.state.timers, 1)
  assert.equal(f.state.knockdowns, 0)
})
test('45D5A0 preserves the second type query for NPCs and rejects other types before mutation', () => {
  const npc = fixture(0, 16)
  assert.equal(api.setOriginalCritterFatigueDamage(npc.host, 'player', 1), 1)
  assert.deepEqual(npc.trace.slice(0, 3), ['type', 'type', 'unconscious'])
  const other = fixture(3, 10)
  assert.equal(api.setOriginalCritterFatigueDamage(other.host, 'player', 99), 0)
  assert.deepEqual(other.trace, ['type', 'type'])
  assert.equal(other.state.damage, 3)
})
test('negative signed32 damage clamps to zero but still writes and notifies', () => {
  for (const requested of [-1, -2147483648, 0]) {
    const f = fixture(4)
    assert.equal(api.setOriginalCritterFatigueDamage(f.host, 'player', requested), 0)
    assert.deepEqual(f.trace, ['type', 'unconscious', 'write:0', 'notify'])
    assert.equal(f.state.damage, 0)
  }
})
test('equal positive damage notifies and requests recovery again without inventing a delta', () => {
  const f = fixture(3)
  assert.equal(api.setOriginalCritterFatigueDamage(f.host, 'player', 3), 3)
  assert.equal(f.state.notifications, 1)
  assert.equal(f.state.timers, 1)
  assert.equal(f.state.damage, 3)
})
test('prototype guard skips the timer and exhaustion tail after the write and notification', () => {
  const f = fixture(29, 15, 1)
  assert.equal(api.setOriginalCritterFatigueDamage(f.host, 'player', 30), 30)
  assert.deepEqual(f.trace, ['type', 'unconscious', 'write:30', 'notify', 'prototype'])
  assert.equal(f.state.timers, 0)
  assert.equal(f.state.knockdowns, 0)
})
test('exactly zero fatigue enters the ordered spell, worn, knockdown and turn tail', () => {
  const f = fixture(29)
  assert.equal(api.setOriginalCritterFatigueDamage(f.host, 'player', 30), 30)
  assert.deepEqual(f.trace, [
    'type',
    'unconscious',
    'write:30',
    'notify',
    'prototype',
    'schedule',
    'unconscious',
    'spells',
    'worn',
    'knockdown',
    'end-turn',
  ])
  assert.deepEqual(f.state, { damage: 30, notifications: 1, timers: 1, stopped: 1, worn: 1, knockdowns: 1, turns: 1 })
})
test('failed native timer and knockdown return values do not suppress subsequent operations', () => {
  const f = fixture(29),
    schedule = f.host.scheduleRecovery,
    knockdown = f.host.requestKnockdown
  f.host.scheduleRecovery = (...args) => {
    schedule(...args)
    return 0
  }
  f.host.requestKnockdown = (...args) => {
    knockdown(...args)
    return 0
  }
  assert.equal(api.setOriginalCritterFatigueDamage(f.host, 'player', 30), 30)
  assert.equal(f.state.turns, 1)
  assert.equal(f.state.knockdowns, 1)
  assert.equal(f.state.timers, 1)
})
test('already unconscious actors do not repeat the fall transition on more damage', () => {
  const f = fixture(30)
  assert.equal(api.setOriginalCritterFatigueDamage(f.host, 'player', 2147483647), 2147483647)
  assert.deepEqual(f.trace, ['type', 'unconscious', 'write:2147483647', 'notify', 'prototype', 'schedule'])
  assert.equal(f.state.knockdowns, 0)
})
test('recovery from unconsciousness changes damage without fabricating a wake or fall request', () => {
  for (const damageAfter of [32, 29, 0]) {
    const f = fixture(35)
    assert.equal(api.setOriginalCritterFatigueDamage(f.host, 'player', damageAfter), damageAfter)
    assert.equal(f.state.damage, damageAfter)
    assert.equal(f.state.stopped, 0)
    assert.equal(f.state.knockdowns, 0)
    assert.equal(f.state.turns, 0)
    assert.equal(f.trace.filter(row => row === 'unconscious').length, 1)
  }
})
test('unconsciousness is read after scheduling rather than inferred from the requested damage', () => {
  const f = fixture(29),
    schedule = f.host.scheduleRecovery
  f.host.scheduleRecovery = (...args) => {
    const result = schedule(...args)
    f.state.damage = 29
    return result
  }
  assert.equal(api.setOriginalCritterFatigueDamage(f.host, 'player', 30), 30)
  assert.equal(f.state.knockdowns, 0)
  assert.equal(f.trace.at(-1), 'unconscious')
})
for (const operation of [
  'stopUnconsciousSpells',
  'triggerWornUnconsciousEffects',
  'requestKnockdown',
  'endTurn',
] as const) {
  test(
    'unavailable ' + operation + ' rolls back the shared transaction instead of publishing partial exhaustion',
    () => {
      const f = fixture(29),
        before = { ...f.state }
      f.host[operation] = (() => {
        throw Error('missing ' + operation)
      }) as never
      assert.throws(() => api.setOriginalCritterFatigueDamage(f.host, 'player', 30), new RegExp('missing ' + operation))
      assert.deepEqual(f.state, before)
    },
  )
}
test('invalid signed32 inputs and results fail in the transaction before publication', () => {
  for (const requested of [NaN, Infinity, 0.5, 2147483648, -2147483649]) {
    const f = fixture(3)
    assert.throws(() => api.setOriginalCritterFatigueDamage(f.host, 'player', requested), /signed32/)
    assert.equal(f.state.damage, 3)
    assert.deepEqual(f.trace, [])
  }
  const f = fixture(29)
  f.host.requestKnockdown = () => NaN
  assert.throws(() => api.setOriginalCritterFatigueDamage(f.host, 'player', 30), /signed32/)
  assert.equal(f.state.damage, 29)
  assert.equal(f.state.timers, 0)
})
test('asynchronous host operations fault the transaction and do not escape as unhandled rejections', () => {
  const f = fixture(29),
    before = { ...f.state }
  f.host.stopUnconsciousSpells = (() =>
    Promise.reject(Error('asynchronous spell cancellation'))) as unknown as Host['stopUnconsciousSpells']
  assert.throws(() => api.setOriginalCritterFatigueDamage(f.host, 'player', 30), /synchronously/)
  assert.deepEqual(f.state, before)
})
test('the driver requires one actual synchronous guard invocation', () => {
  const missing = fixture()
  missing.host.guard = (() => 0) as Host['guard']
  assert.throws(
    () => api.setOriginalCritterFatigueDamage(missing.host, 'player', 1),
    /actual synchronous transaction guard/,
  )
  const replay = fixture()
  replay.host.guard = body => {
    body()
    return body()
  }
  assert.throws(() => api.setOriginalCritterFatigueDamage(replay.host, 'player', 1), /guard replay/)
  const asynchronous = fixture()
  asynchronous.host.guard = (() => Promise.resolve(0)) as unknown as Host['guard']
  assert.throws(() => api.setOriginalCritterFatigueDamage(asynchronous.host, 'player', 1), /synchronously/)
})
