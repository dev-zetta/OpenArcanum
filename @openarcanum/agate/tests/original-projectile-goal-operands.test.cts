// SPDX-License-Identifier: GPL-3.0-or-later
// Owned local DATA patches; these tests grant no live actor or scheduler role.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: "export * from './server/authority/OriginalActorGoalData'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        loader: 'ts',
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
  m._compile(built.outputFiles[0]!.text, m.filename)
  api = m.exports
})
const self = { low: 17, high: 23 },
  source = { low: 31, high: 47 },
  target = { low: 61, high: 71 },
  at = { low: 90220, high: 84132 }
test('projectile operands retain exact initialized words and patch both targets source location and original missile AID', () => {
  const initial = api.initializeOriginalActorGoalData(self, 36),
    before = JSON.stringify(initial),
    patched = api.patchOriginalProjectileGoalOperands(initial, source, target, at, 0x40000000)
  assert.equal(JSON.stringify(initial), before)
  assert.equal(patched.nativeByteLength, 376)
  assert.deepEqual(patched.self, self)
  assert.equal(patched.goalType, 36)
  const expected = {
    ...initial.knownWords,
    4: 61,
    5: 71,
    8: 61,
    9: 71,
    10: 31,
    11: 47,
    12: 90220,
    13: 84132,
    36: 0x40000000,
  }
  assert.deepEqual({ ...patched.knownWords }, expected)
  for (const i of [1, 17, 41, 43]) assert.equal(Object.hasOwn(patched.knownWords, i), false)
  assert.equal(Object.isFrozen(patched) && Object.isFrozen(patched.knownWords), true)
})
test('projectile speed occupies DWORD38 without replacing original missile AID or inventing unknown stack words', () => {
  const operands = api.patchOriginalProjectileGoalOperands(
      api.initializeOriginalActorGoalData(self, 36),
      source,
      target,
      at,
      0x40000000,
    ),
    after = api.patchOriginalProjectileGoalWeaponValue(operands, 0xffffffff)
  assert.equal(after.knownWords[38], 0xffffffff)
  assert.equal(after.knownWords[36], 0x40000000)
  assert.deepEqual({ ...after.knownWords }, { ...operands.knownWords, 38: 0xffffffff })
  assert.equal(operands.knownWords[38], 0)
})
test('numeric operand patching rejects copied or nonprojectile initialized DATA and unknown handle suppliers', () => {
  const data = api.initializeOriginalActorGoalData(self, 36)
  assert.throws(
    () => api.patchOriginalProjectileGoalOperands({ ...data }, source, target, at, 0x40000000),
    /actual initialized/,
  )
  assert.throws(
    () => api.patchOriginalProjectileGoalWeaponValue(api.initializeOriginalActorGoalData(self, 19), 0),
    /goal36/,
  )
  let touches = 0
  const bad = new Proxy(
    {},
    {
      get() {
        touches++
        throw Error('foreign supplier')
      },
      getOwnPropertyDescriptor() {
        touches++
        throw Error('foreign descriptor')
      },
    },
  )
  assert.throws(() => api.patchOriginalProjectileGoalOperands(data, bad, target, at, 0x40000000))
  assert.equal(touches, 0)
  const accessor = {
    get low() {
      touches++
      return 1
    },
    high: 0,
  }
  assert.throws(() => api.patchOriginalProjectileGoalOperands(data, source, target, accessor, 0x40000000), /DATA/)
  assert.equal(touches, 0)
  for (const value of [-1, NaN, 0x100000000]) {
    assert.throws(() => api.patchOriginalProjectileGoalWeaponValue(data, value), /DWORD/)
    assert.throws(() => api.patchOriginalProjectileGoalOperands(data, source, target, at, value), /DWORD/)
  }
})
test('independent projectile local DATA cannot cross-write each other and a null target stays an exact zero handle', () => {
  const a = api.initializeOriginalActorGoalData(self, 36),
    b = api.initializeOriginalActorGoalData({ low: 18, high: 23 }, 36),
    after = api.patchOriginalProjectileGoalOperands(a, source, { low: 0, high: 0 }, at, 0x40000000)
  assert.deepEqual([after.knownWords[4], after.knownWords[5], after.knownWords[8], after.knownWords[9]], [0, 0, 0, 0])
  assert.equal(b.knownWords[10], 0)
  assert.equal(b.knownWords[36], 0)
  assert.equal(a.knownWords[10], 0)
  assert.equal(after.self.low, 17)
})
