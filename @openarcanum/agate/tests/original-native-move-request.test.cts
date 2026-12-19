// SPDX-License-Identifier: GPL-3.0-or-later
// Numeric request oracles. These controlled ports grant no Source authority.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let request: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: "export {requestOriginalNativeMove} from './server/authority/OriginalNativeMoveRequest'",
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
  request = m.exports.requestOriginalNativeMove
})
const target = { low: 90218, high: 84131 }
function fixture() {
  const trace: unknown[][] = [],
    goal = {},
    state = { target: { low: 1, high: 2 }, value: 17, child: 53, due: 123, pathFlags: 0 },
    o = { admitted: 1, existing: null as object | null, allocated: goal as object | null, added: 1 },
    host = {
      guard<T>(body: () => T): T {
        const old = structuredClone(state)
        try {
          return body()
        } catch (error) {
          Object.assign(state, old)
          throw error
        }
      },
      admit(id: string) {
        trace.push(['admit', id])
        return o.admitted
      },
      compatibleGoal(id: string) {
        trace.push(['compatible', id])
        return o.existing
      },
      goalLocation(record: object) {
        assert.equal(record === goal, true)
        trace.push(['location'])
        return state.target
      },
      retarget(record: object, location: any) {
        assert.equal(record === goal, true)
        trace.push(['retarget'])
        state.target = { ...location }
        state.pathFlags |= 4
      },
      prepareGoal(id: string, idGoal: number) {
        trace.push(['prepare', id, idGoal])
        return o.allocated
      },
      setGoalLocation(record: object, location: any) {
        assert.equal(record === goal, true)
        trace.push(['setLocation'])
        state.target = { ...location }
      },
      setGoalValue(record: object, value: number) {
        assert.equal(record === goal, true)
        trace.push(['setValue'])
        state.value = value
      },
      addGoal(record: object) {
        assert.equal(record === goal, true)
        trace.push(['add'])
        return o.added
      },
    }
  return { trace, goal, state, o, host }
}
test('native move request keeps NULL and refused admission lazy before LOCATION or opaque goal suppliers', () => {
  let touches = 0
  const bad = new Proxy(
    {},
    {
      get() {
        touches++
        throw Error('read')
      },
      ownKeys() {
        touches++
        throw Error('keys')
      },
    },
  )
  const absent = fixture()
  assert.equal(request(null, bad, NaN, absent.host), 0)
  assert.deepEqual(absent.trace, [])
  const refused = fixture()
  refused.o.admitted = 0
  assert.equal(request('actor', bad, NaN, refused.host), 0)
  assert.deepEqual(refused.trace, [['admit', 'actor']])
  assert.equal(touches, 0)
})
test('native move request initializes a new goal7 with exact packed LOCATION and signed value before scheduling', () => {
  const f = fixture()
  assert.equal(request('actor', target, -2147483648, f.host), 1)
  assert.deepEqual(f.trace, [
    ['admit', 'actor'],
    ['compatible', 'actor'],
    ['prepare', 'actor', 7],
    ['setLocation'],
    ['setValue'],
    ['add'],
  ])
  assert.deepEqual(f.state.target, target)
  assert.equal(f.state.value, -2147483648)
  const missing = fixture()
  missing.o.allocated = null
  assert.equal(request('actor', target, 7, missing.host), 0)
  assert.equal(
    missing.trace.some(x => x[0] === 'add'),
    false,
  )
  const refused = fixture()
  refused.o.added = 0
  assert.equal(request('actor', target, 7, refused.host), 0)
})
test('native compatible movement retarget preserves opaque value child and due while identical target performs no write', () => {
  const f = fixture()
  f.o.existing = f.goal
  assert.equal(request('actor', target, NaN, f.host), 1)
  assert.deepEqual(f.state, { target, value: 17, child: 53, due: 123, pathFlags: 4 })
  assert.deepEqual(f.trace, [['admit', 'actor'], ['compatible', 'actor'], ['location'], ['retarget']])
  f.trace.length = 0
  assert.equal(request('actor', { ...target }, NaN, f.host), 1)
  assert.deepEqual(f.trace, [['admit', 'actor'], ['compatible', 'actor'], ['location']])
})
test('native move request rejects LOCATION accessors proxies extra fields and non-DWORD halves without dispatch', () => {
  let touches = 0
  const accessor = Object.defineProperty({ high: 1 }, 'low', {
      enumerable: true,
      get() {
        touches++
        throw Error('get')
      },
    }),
    proxy = new Proxy(target, {
      get() {
        touches++
        throw Error('get')
      },
      ownKeys() {
        touches++
        throw Error('keys')
      },
    })
  for (const location of [
    accessor,
    proxy,
    { ...target, extra: 0 },
    { low: -1, high: 0 },
    { low: 0x100000000, high: 0 },
    { low: 1.5, high: 0 },
    Object.create(target),
  ]) {
    const f = fixture()
    assert.throws(() => request('actor', location, 0, f.host), { code: 'UNSUPPORTED_ORIGINAL_NATIVE_MOVE_REQUEST' })
    assert.deepEqual(f.trace, [['admit', 'actor']])
  }
  assert.equal(touches, 0)
  const f = fixture()
  assert.equal(request('actor', { low: 0xffffffff, high: 0x80000000 }, 0, f.host), 1)
  assert.deepEqual(f.state.target, { low: 0xffffffff, high: 0x80000000 })
})
test('native movement faults unwind guarded initialization and refuse asynchronous scalar or opaque results', () => {
  const f = fixture(),
    before = structuredClone(f.state),
    marker = Error('late scheduler fault')
  f.host.addGoal = () => {
    throw marker
  }
  assert.throws(
    () => request('actor', target, 42, f.host),
    (error: unknown) => error === marker,
  )
  assert.deepEqual(f.state, before)
  for (const port of ['admit', 'compatibleGoal', 'prepareGoal', 'setGoalLocation', 'setGoalValue', 'addGoal']) {
    const a = fixture()
    ;(a.host as any)[port] = () => Promise.resolve(1)
    assert.throws(() => request('actor', target, 42, a.host), { code: 'UNSUPPORTED_ORIGINAL_NATIVE_MOVE_REQUEST' })
    assert.deepEqual(a.state, before)
  }
  const invalid = fixture()
  assert.throws(() => request('actor', target, 0x80000000, invalid.host), {
    code: 'UNSUPPORTED_ORIGINAL_NATIVE_MOVE_REQUEST',
  })
  assert.deepEqual(invalid.state, before)
})
export type {}
