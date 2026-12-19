// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalImpactSoundHost } from '../src/server/combat/OriginalImpactSound'
import type { OriginalCombatContext } from '../src/server/combat/OriginalCombatContext'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: typeof import('../src/server/combat/OriginalImpactSound') &
  typeof import('../src/server/combat/OriginalHitEffects')
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents:
          "export * from './@openarcanum/agate/src/server/combat/OriginalImpactSound';export * from './@openarcanum/agate/src/server/combat/OriginalHitEffects'",
        resolveDir: path.resolve(__dirname, '../../..'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      write: false,
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports as typeof api
})
function sound(overrides: Partial<OriginalImpactSoundHost> = {}) {
  const calls: string[] = [],
    host: OriginalImpactSoundHost = {
      guard: body => body(),
      intField: (id, field) => {
        calls.push(id + ':' + field.toString(16))
        return field === 0x21 ? 4060 : field === 0x14f ? 15 : id === 'bow' ? 2 : 4
      },
      worn: (id, slot) => {
        calls.push(id + ':worn:' + slot)
        return null
      },
      effectiveItemWeight: () => assert.fail('wood needs no weight query'),
      lookupSound: id => {
        calls.push('lookup:' + id)
        return 16
      },
      random: () => {
        calls.push('rng')
        return 1
      },
      ...overrides,
    }
  return {
    host,
    calls,
    run: (event: 4 | 5 | 6 = 4, item: string | null = 'bow', target: string | null = 'pc') =>
      api.originalImpactSound(host, item, 'attacker', target, event),
  }
}
test('4F0BF0 muted hit sound consumes selection and material fallback rolls in native order', () => {
  const f = sound()
  assert.equal(f.run(), 7081)
  assert.deepEqual(f.calls, ['bow:21', 'rng', 'lookup:4065', 'pc:14f', 'pc:worn:1006', 'pc:1e', 'bow:1e', 'rng'])
})
test('4F0BF0 successful lookup skips equipment material and the second sound roll', () => {
  const f = sound({
    lookupSound: id => {
      f.calls.push('lookup:' + id)
      return 0
    },
  })
  assert.equal(f.run(), 4065)
  assert.deepEqual(f.calls, ['bow:21', 'rng', 'lookup:4065'])
  assert.equal(f.run(6), 4066)
  assert.deepEqual(f.calls.slice(3), ['bow:21', 'lookup:4066'])
})
test('4F0BF0 miss sound preserves null weapon and zero-base branches without querying target', () => {
  assert.equal(sound().run(5), 4063)
  const zero = sound({ intField: () => 0 })
  assert.equal(zero.run(5), 4010)
  assert.equal(zero.run(5, null), 4010)
  const f = sound()
  assert.equal(f.run(4, 'bow', null), -1)
  assert.deepEqual(f.calls, ['bow:21'])
})
test('4F0BF0 armor1006 supplies target material and metal weight2001 selects the heavy category', () => {
  const f = (weight: number) =>
    sound({
      intField: (id, field) => (field === 0x21 ? 0 : field === 0x14f ? 15 : id === 'bow' ? 5 : id === 'armor' ? 0 : 4),
      worn: () => 'armor',
      effectiveItemWeight: () => weight,
      random: () => 0,
    })
  assert.equal(f(2000).run(), 7029)
  assert.equal(f(2001).run(), 7049)
  assert.equal(api.originalImpactSound(f(2000).host, null, 'attacker', 'pc', 4), 7009)
})
test('4F0BF0 critical hit fallback uses one roll and invalid providers fault', () => {
  const f = sound()
  assert.equal(f.run(6), 7081)
  assert.equal(f.calls.filter(c => c === 'rng').length, 1)
  assert.throws(() => sound({ random: () => 2 }).run(), /RNG/)
  assert.throws(
    () =>
      sound({
        lookupSound: () => {
          throw Error('missing sound owner')
        },
      }).run(),
    /missing sound owner/,
  )
  assert.throws(
    () => sound({ intField: (_id, field) => (field === 0x14f ? 4 : field === 0x21 ? 0 : 14) }).run(),
    /material/,
  )
})
const context = (
  damage: [number, number, number, number, number] = [3, 0, 0, 0, 0],
  flags = 2,
): OriginalCombatContext => ({
  flags,
  attackerId: 'attacker',
  weaponId: 'bow',
  skill: 0,
  targetId: 'pc',
  originalTargetId: 'pc',
  field30Id: 'attacker',
  targetLocation: { low: 1, high: 1 },
  hitLocation: 0,
  damage,
  damageFlags: 0,
  totalDamage: 3,
  difficulty: undefined,
})
function hit(c: OriginalCombatContext, effect = 0) {
  const calls: string[] = []
  const result = api.originalHitEffects(
    {
      guard: body => body(),
      objectType: id => {
        calls.push('type:' + id)
        return 15
      },
      weaponEffect: (ctx, source, target, component) => {
        assert.equal(ctx === c, true)
        calls.push('weapon:' + source + ':' + target + ':' + component)
        return effect
      },
      zeroDamageEffect: () => {
        calls.push('zero')
      },
      damageEffect: (_target, kind, unused, ctx) => {
        assert.equal(unused, 0)
        assert.equal(ctx === c, true)
        calls.push('damage:' + kind)
      },
    },
    c,
  )
  return { calls, result }
}
test('4B6930 chooses the largest of four channels with earliest ties and ignores Fatigue', () => {
  assert.deepEqual(hit(context([5, 5, 2, 4, 100])), { calls: ['type:pc', 'weapon:bow:pc:3', 'damage:1'], result: 1 })
  assert.deepEqual(hit(context([1, 2, 9, 3, 100])), { calls: ['type:pc', 'weapon:bow:pc:3', 'damage:3'], result: 3 })
  assert.deepEqual(hit(context([0, 0, 0, 0, 100])), { calls: ['type:pc', 'weapon:bow:pc:3', 'zero'], result: 1 })
})
test('4B6930 nonzero weapon effect suppresses ordinary hit effect but preserves selected return', () => {
  assert.deepEqual(hit(context([1, 2, 3, 9, 0]), 1), { calls: ['type:pc', 'weapon:bow:pc:3'], result: 4 })
  assert.deepEqual(hit(context([10, 0, 0, 0, 0], 6)), { calls: ['type:pc', 'weapon:bow:pc:3', 'zero'], result: 6 })
})
test('4B6930 flags80 suppresses only positive damage effects and misses remain inert', () => {
  assert.deepEqual(hit(context([3, 0, 0, 0, 0], 0x82)), { calls: ['type:pc', 'weapon:bow:pc:3'], result: 1 })
  assert.deepEqual(hit(context([0, 0, 0, 0, 0], 0x82)), { calls: ['type:pc', 'weapon:bow:pc:3', 'zero'], result: 1 })
  assert.deepEqual(hit(context([3, 0, 0, 0, 0], 0)), { calls: ['type:pc'], result: 0 })
  const c = context()
  c.targetId = null
  assert.deepEqual(hit(c), { calls: [], result: 0 })
})
