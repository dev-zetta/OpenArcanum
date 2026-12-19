// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let load: (raw: unknown) => any
const declaration = (days = 0, milliseconds = 0) => ({
  format: 'openarcanum-item-decay',
  version: 1,
  profile: 'owned-game-time-origin-v1',
  origin: { days, milliseconds },
  initialProcessCount: 1,
  editor: false,
})
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    entryPoints: [path.join(root, '@openarcanum/agate/src/server/authority/OwnedItemDecayClock.ts')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  load = compiled.exports.loadOwnedItemDecayClock
})
test('owned decay origin carries days and wraps only the unsigned day word', () => {
  assert.equal(load(null), null)
  assert.equal(load(undefined), null)
  assert.deepEqual(load(declaration(3, 86399999)).dateTime(1), { days: 4, milliseconds: 0 })
  assert.deepEqual(load(declaration(0xffffffff, 86399999)).dateTime(2), { days: 0, milliseconds: 1 })
})
test('maximum safe candidate clock uses exact integer arithmetic without Number date overflow', () => {
  const cap = load(declaration(0xffffffff, 123)),
    total = 0xffffffffn * 86400000n + 123n + BigInt(Number.MAX_SAFE_INTEGER)
  assert.deepEqual(cap.dateTime(Number.MAX_SAFE_INTEGER), {
    days: Number((total / 86400000n) & 0xffffffffn),
    milliseconds: Number(total % 86400000n),
  })
  for (const bad of [-1, 0.5, Infinity, Number.MAX_SAFE_INTEGER + 1])
    assert.throws(() => cap.dateTime(bad), /candidate integer/)
})
test('declaration is detached, identity includes policy and source origin, and DateTime is frozen', () => {
  const raw = declaration(9, 200),
    cap = load(raw),
    same = load(declaration(9, 200))
  raw.origin.days = 55
  raw.origin.milliseconds = 300
  assert.equal(cap.identity, same.identity)
  assert.notEqual(cap.identity, load(declaration(9, 201)).identity)
  assert.deepEqual(cap.dateTime(0), { days: 9, milliseconds: 200 })
  assert.equal(Object.isFrozen(cap.dateTime(1)), true)
})
test('accessor-backed declarations and invalid initializer/date words are rejected without running getters', () => {
  let called = 0
  const raw = declaration()
  Object.defineProperty(raw.origin, 'days', {
    enumerable: true,
    get() {
      called++
      return 0
    },
  })
  assert.throws(() => load(raw), /declaration/)
  assert.equal(called, 0)
  for (const bad of [
    { ...declaration(), initialProcessCount: 0 },
    { ...declaration(), editor: true },
    declaration(-1),
    declaration(0, 86400000),
    { ...declaration(), extra: true },
  ])
    assert.throws(() => load(bad), /declaration/)
})
