// SPDX-License-Identifier: GPL-3.0-or-later
// Numeric DWORD owner only. These capabilities grant no Source action/UI.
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
        contents: "export * from './server/authority/OriginalPickupCounter'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'original-pickup-counter-tests.ts',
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
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const invalid = (body: () => unknown) => assert.throws(body, { code: 'INVALID_ORIGINAL_PICKUP_COUNTER' })

test('native pickup counter starts1, changes through its real controller, and isolates two lifetimes', () => {
  const a = api.createOriginalPickupCounter(),
    b = api.createOriginalPickupCounter()
  assert.equal(Object.isFrozen(a) && Object.isFrozen(a.counter) && Object.isFrozen(a.controller), true)
  assert.equal(api.readOriginalPickupCounter(a.counter), 1)
  assert.equal(api.readOriginalPickupCounter(b.counter), 1)
  assert.equal(api.decrementOriginalPickupCounter(a.controller), 0)
  assert.equal(api.readOriginalPickupCounter(a.counter), 0)
  assert.equal(api.readOriginalPickupCounter(b.counter), 1)
  assert.equal(api.decrementOriginalPickupCounter(a.controller), -1)
  assert.equal(api.readOriginalPickupCounter(a.counter), -1)
  assert.equal(api.incrementOriginalPickupCounter(a.controller), 0)
  assert.equal(api.incrementOriginalPickupCounter(a.controller), 1)
  api.disposeOriginalPickupCounter(a.counter)
  api.disposeOriginalPickupCounter(b.counter)
})
test('native INC and DEC wrap signed DWORD endpoints without clamps or token arithmetic', () => {
  for (const [input, inc, dec] of [
    [0, 1, -1],
    [1, 2, 0],
    [-1, 0, -2],
    [0x7fffffff, -0x80000000, 0x7ffffffe],
    [-0x80000000, -0x7fffffff, 0x7fffffff],
  ] as const) {
    assert.equal(api.incrementOriginalPickupCounterWord(input), inc)
    assert.equal(api.decrementOriginalPickupCounterWord(input), dec)
  }
  assert.equal(api.decrementOriginalPickupCounterWord(api.incrementOriginalPickupCounterWord(0x7fffffff)), 0x7fffffff)
})
test('pickup uses nonzero but native container-removal follow-up uses signed-positive', () => {
  for (const [word, pickup, removal] of [
    [-0x80000000, true, false],
    [-1, true, false],
    [0, false, false],
    [1, true, true],
    [0x7fffffff, true, true],
  ] as const) {
    assert.equal(api.originalPickupCounterPermitsPickup(word), pickup)
    assert.equal(api.originalPickupCounterPermitsContainerRemoval(word), removal)
  }
})
test('numeric words reject malformed/coercible objects without reading their properties', () => {
  let effects = 0
  const proxy = new Proxy(
      {},
      {
        get() {
          effects++
          throw Error('operand must not be read')
        },
      },
    ),
    thenable = Object.defineProperty({}, 'then', {
      get() {
        effects++
        throw Error('no promise dispatch')
      },
    })
  for (const value of [
    null,
    undefined,
    false,
    '1',
    1n,
    NaN,
    Infinity,
    -Infinity,
    0.5,
    0x80000000,
    -0x80000001,
    proxy,
    thenable,
    Promise.resolve(1),
  ]) {
    for (const operation of [
      api.incrementOriginalPickupCounterWord,
      api.decrementOriginalPickupCounterWord,
      api.originalPickupCounterPermitsPickup,
      api.originalPickupCounterPermitsContainerRemoval,
    ])
      invalid(() => operation(value))
  }
  assert.equal(effects, 0)
})
test('only exact factory owner/controller pairs are admitted and revocation cannot reach a replacement', () => {
  const a = api.createOriginalPickupCounter(),
    b = api.createOriginalPickupCounter()
  let effects = 0
  const proxy = new Proxy(a.counter, {
      get() {
        effects++
        throw Error('no proxy read')
      },
    }),
    revoked = Proxy.revocable({}, {})
  revoked.revoke()
  for (const fake of [
    {},
    { ...a.counter },
    a.controller,
    a,
    a.counter === b.counter ? null : b.controller,
    proxy,
    revoked.proxy,
  ])
    invalid(() => api.readOriginalPickupCounter(fake))
  for (const fake of [{}, { ...a.controller }, a.counter, a, proxy, revoked.proxy]) {
    invalid(() => api.incrementOriginalPickupCounter(fake))
    invalid(() => api.decrementOriginalPickupCounter(fake))
  }
  invalid(() => api.disposeOriginalPickupCounter({}))
  api.disposeOriginalPickupCounter(a.counter)
  api.disposeOriginalPickupCounter(a.counter)
  invalid(() => api.readOriginalPickupCounter(a.counter))
  invalid(() => api.decrementOriginalPickupCounter(a.controller))
  invalid(() => api.incrementOriginalPickupCounter(a.controller))
  assert.equal(api.readOriginalPickupCounter(b.counter), 1)
  assert.equal(api.decrementOriginalPickupCounter(b.controller), 0)
  assert.equal(effects, 0)
  api.disposeOriginalPickupCounter(b.counter)
})
