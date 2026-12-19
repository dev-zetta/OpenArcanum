// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: typeof import('../src/server/combat/OriginalActorPathParameters')
before(async () => {
  const { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: "export * from './server/combat/OriginalActorPathParameters'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', result.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports as typeof api
})
function fixture(
  overrides: Partial<
    Record<
      Exclude<
        keyof import('../src/server/combat/OriginalActorPathParameters').OriginalActorPathParametersHost,
        'guard'
      >,
      unknown
    >
  > = {},
) {
  const values: Record<string, unknown> = {
      actorPresent: true,
      objectType: 15,
      spellFlags: 0,
      canOpenDoors: 1,
      isBiped: 1,
      concealed: 0,
      effectiveProwling: 0,
      fireResistance: 0,
      effectiveStrength: 8,
      inCombat: 0,
      ...overrides,
    },
    calls: string[] = [],
    host: any = { guard: <T,>(body: () => T): T => body() }
  for (const key of Object.keys(values))
    host[key] = () => {
      calls.push(key)
      return values[key]
    }
  return { host, calls, values }
}
test('425BF0 PC and NPC preserve existing flags and native field read order', () => {
  const pc = fixture(),
    a = api.prepareOriginalActorPath(1, 1, pc.host)
  assert.deepEqual(a, { nativeReturn: 1, flags: 0x411 })
  assert.equal(Object.isFrozen(a), true)
  assert.deepEqual(pc.calls, [
    'actorPresent',
    'objectType',
    'spellFlags',
    'canOpenDoors',
    'isBiped',
    'concealed',
    'fireResistance',
    'effectiveStrength',
    'inCombat',
  ])
  const npc = fixture({ objectType: 16, canOpenDoors: 0, isBiped: 0, concealed: 1, effectiveProwling: 0 })
  assert.deepEqual(api.prepareOriginalActorPath(0x80000000, 1, npc.host), { nativeReturn: 1, flags: 0x80000616 })
  assert.deepEqual(npc.calls.slice(0, 4), ['actorPresent', 'objectType', 'objectType', 'spellFlags'])
})
test('noncritter and immobilized paths do not reach unrelated stat or capability ports', () => {
  const other = fixture({ objectType: 3 }),
    blocked = fixture({ spellFlags: 0x1000000 })
  assert.deepEqual(api.prepareOriginalActorPath(0x80000201, 1, other.host), { nativeReturn: 1, flags: 0x80000201 })
  assert.deepEqual(other.calls, ['actorPresent', 'objectType', 'objectType'])
  assert.deepEqual(api.prepareOriginalActorPath(7, 1, blocked.host), { nativeReturn: 0, flags: 7 })
  assert.deepEqual(blocked.calls, ['actorPresent', 'objectType', 'spellFlags'])
})
test('concealment reads effective Prowling lazily and only values below one add bit200', () => {
  for (const level of [-1, 0, 1, 20]) {
    const f = fixture({ concealed: 1, effectiveProwling: level, fireResistance: 95 })
    assert.equal(api.prepareOriginalActorPath(0, 0, f.host).flags, level < 1 ? 0x200 : 0)
    assert.equal(f.calls.filter(key => key === 'effectiveProwling').length, 1)
  }
  const ordinary = fixture({ effectiveProwling: undefined })
  api.prepareOriginalActorPath(0, 0, ordinary.host)
  assert.equal(ordinary.calls.includes('effectiveProwling'), false)
})
test('fire avoidance honors exact45 threshold and short circuits the Strength read', () => {
  const resistant = fixture({ fireResistance: 45, effectiveStrength: undefined })
  assert.equal(api.prepareOriginalActorPath(0, 0, resistant.host).flags, 0)
  assert.equal(resistant.calls.includes('effectiveStrength'), false)
  for (const strength of [0, 1, -1]) {
    const f = fixture({ fireResistance: 44, effectiveStrength: strength })
    assert.equal(api.prepareOriginalActorPath(0, 0, f.host).flags, strength === 0 ? 0 : 0x400)
  }
})
test('mode zero skips combat reads; any other signed mode adds10 only outside combat', () => {
  const zero = fixture({ fireResistance: 95, inCombat: undefined })
  assert.equal(api.prepareOriginalActorPath(0, 0, zero.host).flags, 0)
  assert.equal(zero.calls.includes('inCombat'), false)
  for (const mode of [1, -1, 2])
    for (const combat of [0, 1]) {
      const f = fixture({ fireResistance: 95, inCombat: combat })
      assert.equal(api.prepareOriginalActorPath(0, mode, f.host).flags, combat ? 0 : 0x10)
    }
})
test('missing actor and noninteger fields fail before a path can be accepted', () => {
  const absent = fixture({ actorPresent: false })
  assert.throws(() => api.prepareOriginalActorPath(0, 1, absent.host), /nonnull/)
  assert.deepEqual(absent.calls, ['actorPresent'])
  for (const [key, value] of [
    ['spellFlags', 1.5],
    ['fireResistance', NaN],
    ['effectiveStrength', Infinity],
    ['inCombat', false],
  ] as const) {
    const f = fixture({ [key]: value })
    assert.throws(() => api.prepareOriginalActorPath(0, 1, f.host), /DWORD/)
  }
})
test('asynchronous or accessor ports are rejected and an internally caught fault cannot become success', () => {
  const asyncPort = fixture()
  asyncPort.host.fireResistance = async () => 0
  assert.throws(() => api.prepareOriginalActorPath(0, 1, asyncPort.host), /synchronous port/)
  const promised = fixture()
  promised.host.fireResistance = () => Promise.resolve(0)
  assert.throws(() => api.prepareOriginalActorPath(0, 1, promised.host), /synchronous port result/)
  const getter = fixture()
  let reads = 0
  Object.defineProperty(getter.host, 'isBiped', {
    get() {
      reads++
      throw Error('unreached')
    },
  })
  assert.throws(() => api.prepareOriginalActorPath(0, 1, getter.host), /own DATA/)
  assert.equal(reads, 0)
  const caught = fixture()
  caught.host.effectiveStrength = () => {
    throw Error('owned parameter fault')
  }
  caught.host.guard = (body: () => unknown) => {
    try {
      return body()
    } catch {
      return { nativeReturn: 1, flags: 0 }
    }
  }
  assert.throws(() => api.prepareOriginalActorPath(0, 1, caught.host), /owned parameter fault/)
})
test('replayed or skipped guards and expired retained ports cannot repeat native reads', () => {
  const replay = fixture()
  replay.host.guard = (body: () => unknown) => {
    body()
    return body()
  }
  assert.throws(() => api.prepareOriginalActorPath(0, 1, replay.host), /replay/)
  const skipped = fixture()
  skipped.host.guard = () => ({ nativeReturn: 1, flags: 0 })
  assert.throws(() => api.prepareOriginalActorPath(0, 1, skipped.host), /completed/)
  const escaped = fixture()
  let retained: (() => unknown) | undefined
  escaped.host.guard = (body: () => unknown) => {
    retained = body
    return body()
  }
  api.prepareOriginalActorPath(0, 1, escaped.host)
  const count = escaped.calls.length
  assert.throws(() => retained!(), /replay/)
  assert.equal(escaped.calls.length, count)
})
export type {}
