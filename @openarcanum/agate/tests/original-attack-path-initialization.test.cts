// SPDX-License-Identifier: GPL-3.0-or-later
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
        contents:
          "export {initializeOriginalAttackPath} from './@openarcanum/agate/src/server/combat/OriginalAttackPathInitialization'",
        resolveDir: root,
        loader: 'ts',
        sourcefile: 'path-initialization-tests.ts',
      },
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
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function bank(maximumSteps = 0, maximumLimit = 0) {
  return {
    flags: 1,
    directions: Array.from({ length: 200 }, () => 7),
    index: 0,
    count: 0,
    ownerDepth: 1,
    from: { low: 0, high: 0 },
    target: { low: 0, high: 0 },
    maximumSteps,
    maximumLimit,
    capacity: 200,
  }
}
test('native approach initializes the real distance60 maximum at200 without inventing directions or endpoints', () => {
  const p = bank(),
    buffer = p.directions,
    before = JSON.stringify({ ...p, maximumSteps: 200 })
  assert.equal(api.initializeOriginalAttackPath(p, { low: 90220, high: 84131 }, { low: 90237, high: 84191 }), 200)
  assert.equal(p.directions === buffer, true)
  assert.equal(JSON.stringify(p), before)
  assert.equal(p.maximumLimit, 0)
})
test('native approach expands a short existing maximum by five before assigning its derived absolute limit', () => {
  const p = bank(10, 0)
  assert.equal(api.initializeOriginalAttackPath(p, { low: 100, high: 100 }, { low: 105, high: 102 }), 15)
  assert.equal(p.maximumLimit, 25)
})
test('native approach clamps an existing maximum to its positive established absolute limit', () => {
  const p = bank(10, 8)
  assert.equal(api.initializeOriginalAttackPath(p, { low: 100, high: 100 }, { low: 105, high: 102 }), 8)
  assert.equal(p.maximumLimit, 8)
})
test('native approach recomputes an absent absolute limit and can shrink a previous longer maximum', () => {
  const p = bank(195, 0)
  assert.equal(api.initializeOriginalAttackPath(p, { low: 100, high: 100 }, { low: 102, high: 100 }), 13)
  assert.equal(p.maximumLimit, 13)
})
test('native approach keeps a full200 byte bank bounded and initializes a same-location request at five', () => {
  const full = bank(200, 200)
  assert.equal(api.initializeOriginalAttackPath(full, { low: 100, high: 100 }, { low: 160, high: 100 }), 200)
  assert.equal(full.maximumLimit, 200)
  const same = bank()
  assert.equal(api.initializeOriginalAttackPath(same, { low: 100, high: 100 }, { low: 100, high: 100 }), 5)
})
test('native approach refuses corrupted bank bounds and overflowing unsupported estimates before changing maxima', () => {
  for (const p of [
    { ...bank(), capacity: 0 },
    { ...bank(), maximumSteps: -1 },
    { ...bank(), maximumLimit: 201 },
  ]) {
    const before = JSON.stringify(p)
    assert.throws(() => api.initializeOriginalAttackPath(p, { low: 1, high: 1 }, { low: 2, high: 2 }), {
      code: 'UNSUPPORTED_ORIGINAL_ATTACK_PATH_INITIALIZATION',
    })
    assert.equal(JSON.stringify(p), before)
  }
  const p = bank()
  assert.throws(() => api.initializeOriginalAttackPath(p, { low: 0, high: 0 }, { low: 0xffffffff, high: 0 }), {
    code: 'UNSUPPORTED_ORIGINAL_ATTACK_PATH_INITIALIZATION',
  })
  assert.equal(p.maximumSteps, 0)
})

test('native approach does not query an overflowing distance when a positive established limit already decides the result', () => {
  const p = bank(10, 8)
  assert.equal(api.initializeOriginalAttackPath(p, { low: 0, high: 0 }, { low: 0xffffffff, high: 0 }), 8)
  assert.equal(p.maximumLimit, 8)
})
