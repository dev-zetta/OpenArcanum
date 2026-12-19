// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents:
          "export * from './@openarcanum/agate/src/server/combat/OriginalWeaponRange';export {originalTalkDistance} from './@openarcanum/agate/src/server/dialogue/OriginalDialogueRange'",
        resolveDir: path.resolve(__dirname, '../../..'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      write: false,
    })
  const m = { exports: {} }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
test('original range uses unsigned Chebyshev distance across the signed word boundary', () => {
  assert.equal(api.originalTalkDistance([1, 1], [4, 5]), 4)
  assert.equal(api.originalTalkDistance([0xffffffff, 0], [0, 0x80000000]), 0xffffffff)
  assert.equal(api.originalTalkDistance([0x80000001, 0x80000000], [0x7fffffff, 0x80000002]), 2)
  assert.throws(() => api.originalTalkDistance([-1, 0], [0, 0]))
  assert.throws(() => api.originalTalkDistance([0, 0], [0x100000000, 0]))
})
test('465E30 range preserves native field order signed overflow and nonweapon early return', () => {
  const order: string[] = [],
    host = {
      objectType: () => {
        order.push('type')
        return 5
      },
      field: (n: number) => {
        order.push('field' + n.toString(16))
        return n === 0x79 ? 0x7fffffff : 1
      },
      complexity: () => {
        order.push('complexity')
        return 0
      },
      wearerType: () => assert.fail('zero complexity'),
      aptitude: () => assert.fail('zero complexity'),
    }
  assert.equal(api.originalWeaponRange(host), -0x80000000)
  assert.deepEqual(order, ['type', 'field7a', 'complexity', 'field79'])
  assert.equal(api.originalWeaponRange({ objectType: () => 4, field: () => assert.fail('nonweapon') }), 1)
})
test('465E30 applies magical and technological range through actual aptitude ports', () => {
  const range = (complexity: number, aptitude: number, value = 20) =>
    api.originalWeaponRange({
      objectType: () => 5,
      field: (n: number) => (n === 0x79 ? 10 : value),
      complexity: () => complexity,
      wearerType: () => 16,
      aptitude: () => aptitude,
    })
  assert.deepEqual(
    [-20, 0, 20].map(a => range(20, a)),
    [10, 20, 30],
  )
  assert.deepEqual(
    [-20, 0, 20].map(a => range(-20, a)),
    [10, 20, 30],
  )
  assert.equal(range(20, 0, 0), 10)
  assert.throws(
    () =>
      api.originalWeaponRange({
        objectType: () => 5,
        field: () => 0,
        complexity: () => 20,
        wearerType: () => 16,
        aptitude: () => {
          throw Error('unowned aptitude')
        },
      }),
    /unowned/,
  )
})
test('4622A0 throwing range preserves expert threshold weight tenths and signed truncation', () => {
  const range = (strength: number, training: number, weight: number) =>
    api.originalThrownRange({
      strength: () => strength,
      throwingTraining: () => training,
      effectiveItemWeight: () => weight,
    })
  assert.deepEqual(
    [0, 1, 2, 3].map(t => range(11, t, 100)),
    [11, 11, 16, 16],
  )
  assert.equal(range(11, 0, 109), 11)
  assert.equal(range(11, 0, 110), 10)
  assert.equal(range(1, 0, -100), 10)
  assert.equal(range(0, 2, 10), 1)
  const order: string[] = []
  assert.equal(
    api.originalThrownRange({
      strength: () => {
        order.push('ST')
        return 11
      },
      throwingTraining: () => {
        order.push('training')
        return 2
      },
      effectiveItemWeight: () => {
        order.push('weight')
        return 100
      },
    }),
    16,
  )
  assert.deepEqual(order, ['ST', 'training', 'weight'])
})
