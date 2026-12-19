// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(p: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: "export * from './@openarcanum/agate/src/server/combat/OriginalFate'",
        resolveDir: root,
        sourcefile: 'owned-original-fate-tests.ts',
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
  m._compile(result.outputFiles[0]!.text, m.filename)
  api = m.exports
})
function fixture(flags = 0, points = 2, notify = true) {
  const trace: any[] = [],
    state = { flags, points },
    host = {
      guard: (body: () => unknown) => body(),
      flags: () => {
        trace.push('flags')
        return state.flags
      },
      writeFlags: (value: number) => {
        trace.push(['flags', value])
        state.flags = value
      },
      points: () => {
        trace.push('points')
        return state.points
      },
      writePoints: (value: number) => {
        trace.push(['points', value])
        state.points = Math.max(0, Math.min(100, value))
      },
      immediate: (choice: number) => {
        trace.push(['immediate', choice])
      },
      notify: notify
        ? (choice: number) => {
            trace.push(['notify', choice])
          }
        : null,
    }
  return { state, trace, host }
}
test('Fate masks preserve all twelve literal entries and reject indexes beyond the native table', () => {
  assert.deepEqual(
    Array.from({ length: 12 }, (_, i) => api.originalFateMask(i)),
    [0, 1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024],
  )
  for (const n of [-1, 12, 13, NaN, 1.2, '2', undefined, Promise.resolve(2)])
    assert.throws(() => api.originalFateMask(n), /choice/)
  const f = fixture(0x80000402)
  assert.equal(api.originalFateIsSelected(f.host, 2), 2)
  assert.equal(api.originalFateIsSelected(f.host, 11), 1024)
  assert.equal(api.originalFateIsSelected(f.host, 0), 0)
})
test('selecting Fate reserves a point before setting its bit and duplicate selections never charge twice', () => {
  const f = fixture(0x80000000, 2)
  assert.equal(api.selectOriginalFate(f.host, 2), 1)
  assert.deepEqual(f.trace, ['flags', 'points', ['points', 1], ['flags', 0x80000002]])
  f.trace.length = 0
  assert.equal(api.selectOriginalFate(f.host, 2), 0)
  assert.deepEqual(f.trace, ['flags'])
  assert.equal(f.state.points, 1)
  const empty = fixture(0, 0)
  assert.equal(api.selectOriginalFate(empty.host, 3), 0)
  assert.deepEqual(empty.trace, ['flags', 'points'])
})
test('Fate cancellation clears only its selected bit before reading and refunding the bank', () => {
  const f = fixture(0x80000406, 99)
  assert.equal(api.cancelOriginalFate(f.host, 3), 1)
  assert.deepEqual(f.trace, ['flags', ['flags', 0x80000402], 'points', ['points', 100]])
  f.trace.length = 0
  assert.equal(api.cancelOriginalFate(f.host, 3), 0)
  assert.deepEqual(f.trace, ['flags'])
  const full = fixture(2, 100)
  assert.equal(api.cancelOriginalFate(full.host, 2), 1)
  assert.equal(full.state.points, 100)
  assert.deepEqual(full.trace.at(-1), ['points', 101])
})
test('consuming Fate preserves the bank and calls the optional callback only after clearing the bit', () => {
  const f = fixture(6, 3)
  assert.equal(api.useOriginalFate(f.host, 2), 1)
  assert.deepEqual(f.trace, ['flags', ['flags', 4], ['notify', 2]])
  assert.equal(f.state.points, 3)
  f.trace.length = 0
  assert.equal(api.useOriginalFate(f.host, 2), 0)
  assert.deepEqual(f.trace, ['flags'])
  const silent = fixture(4, 1, false)
  assert.equal(api.useOriginalFate(silent.host, 3), 1)
  assert.deepEqual(silent.trace, ['flags', ['flags', 0]])
})
test('immediate Fate choice zero spends the bank then runs its operations and notification without selecting a bit', () => {
  const f = fixture(0x80000002)
  assert.equal(api.selectOriginalFate(f.host, 0), 1)
  assert.deepEqual(f.trace, ['flags', 'points', ['points', 1], ['immediate', 0], ['notify', 0]])
  assert.equal(f.state.flags, 0x80000002)
  for (const fn of [api.cancelOriginalFate, api.useOriginalFate]) {
    const f = fixture(0xffffffff)
    assert.equal(fn(f.host, 0), 0)
    assert.deepEqual(f.trace, ['flags'])
  }
})
test('Fate kernel propagates reached provider faults and refuses async or unwritten native results', () => {
  const marker = Error('reached clear fault'),
    f = fixture(2)
  assert.throws(
    () =>
      api.useOriginalFate(
        {
          ...f.host,
          writeFlags() {
            throw marker
          },
        },
        2,
      ),
    (e: unknown) => e === marker,
  )
  assert.equal(
    f.trace.some(r => Array.isArray(r) && r[0] === 'notify'),
    false,
  )
  for (const value of [undefined, NaN, 1.5, Promise.resolve(2)])
    assert.throws(() => api.useOriginalFate({ ...f.host, flags: () => value }, 2), /DWORD/)
  assert.throws(
    () => api.selectOriginalFate({ ...f.host, flags: () => 0, points: () => Promise.resolve(1) }, 2),
    /signed32/,
  )
  assert.throws(() => api.useOriginalFate({ ...f.host, writeFlags: () => Promise.resolve() }, 2), /synchronously/)
})
