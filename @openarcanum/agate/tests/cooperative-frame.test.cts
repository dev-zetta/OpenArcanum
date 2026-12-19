// SPDX-License-Identifier: GPL-3.0-or-later
// Scheduling fixtures only; these generators confer no Source authority.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof import('../src/server/authority/CooperativeFrame')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      entryPoints: [path.join(root, '@openarcanum/agate/src/server/authority/CooperativeFrame.ts')],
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
const job = () => new Promise<void>(resolve => setImmediate(resolve))
test('cooperative frames preserve ordered boundaries and return values across actual event-loop jobs', async () => {
  const driver = new api.CooperativeFrame(),
    seen: string[] = []
  function* frame(): Generator<void, number, void> {
    seen.push('first')
    setImmediate(() => seen.push('job1'))
    yield
    seen.push('second')
    setImmediate(() => seen.push('job2'))
    yield
    seen.push('done')
    return 17
  }
  const pending = driver.run(frame())
  assert.equal(driver.busy, true)
  assert.deepEqual(seen, ['first'])
  assert.equal(await pending, 17)
  assert.equal(driver.busy, false)
  assert.deepEqual(seen, ['first', 'job1', 'second', 'job2', 'done'])
})
test('cooperative frames refuse reentry and cancel through delegated cleanup before idle', async () => {
  const driver = new api.CooperativeFrame(),
    seen: string[] = []
  function* child(): Generator<void, void, void> {
    try {
      seen.push('commit')
      yield
      seen.push('unwanted')
    } finally {
      seen.push('child-close')
    }
  }
  function* parent(): Generator<void, void, void> {
    try {
      yield* child()
    } finally {
      seen.push('parent-close')
    }
  }
  const pending = driver.run(parent())
  assert.throws(() => driver.run(parent()), /already in progress/)
  const idle = driver.whenIdle().then(() => {
    assert.equal(driver.busy, false)
    seen.push('idle')
  })
  assert.equal(driver.cancel(), true)
  assert.equal(await pending, undefined)
  await idle
  assert.deepEqual(seen, ['commit', 'child-close', 'parent-close', 'idle'])
  assert.equal(driver.cancel(), false)
})
test('cooperative frame errors close the generator and allow a fresh frame without swallowing the fault', async () => {
  const driver = new api.CooperativeFrame(),
    fault = new Error('owned failure')
  let closed = 0
  function* failed(): Generator<void, void, void> {
    try {
      yield
      throw fault
    } finally {
      closed++
    }
  }
  const pending = driver.run(failed())
  await assert.rejects(pending, error => error === fault)
  await driver.whenIdle()
  assert.equal(closed, 1)
  assert.equal(driver.busy, false)
  assert.equal(
    await driver.run(
      (function* () {
        return 23
      })(),
    ),
    23,
  )
})
test('synchronous compatibility executes the same ordered boundaries without scheduling jobs', async () => {
  const seen: number[] = []
  function* frame(): Generator<void, number, void> {
    seen.push(1)
    yield
    seen.push(2)
    yield
    return 3
  }
  assert.equal(api.runSynchronousFrame(frame()), 3)
  assert.deepEqual(seen, [1, 2])
  await job()
  assert.deepEqual(seen, [1, 2])
})
test('cooperative frames reject proxy and foreign iterators without invoking supplied methods', async () => {
  const driver = new api.CooperativeFrame()
  let calls = 0
  const foreign = {
    next() {
      calls++
      return { done: true, value: 3 }
    },
    return() {
      calls++
      return { done: true, value: undefined }
    },
    [Symbol.iterator]() {
      calls++
      return this
    },
  } as unknown as Generator<void, number, void>
  await assert.rejects(driver.run(foreign), /Generator|incompatible|cleanup/)
  assert.equal(calls, 0)
  const actual = (function* (): Generator<void, number, void> {
      return 3
    })(),
    proxy = new Proxy(actual, {
      get() {
        calls++
        throw Error('supplier trap')
      },
    })
  await assert.rejects(driver.run(proxy), /generator|cleanup/)
  assert.equal(calls, 0)
  assert.equal(driver.busy, false)
})
test('cooperative frames reject value-bearing boundaries and yielding cleanup', async () => {
  const driver = new api.CooperativeFrame()
  let closed = false
  const invalid = (function* () {
    try {
      yield 4
    } finally {
      closed = true
    }
  })() as unknown as Generator<void, void, void>
  await assert.rejects(driver.run(invalid), /without a value/)
  assert.equal(closed, true)
  const cleanup = (function* (): Generator<void, void, void> {
    try {
      yield
    } finally {
      yield
    }
  })()
  const pending = driver.run(cleanup)
  driver.cancel()
  await assert.rejects(pending, /cleanup must complete synchronously/)
  assert.equal(driver.busy, false)
})
