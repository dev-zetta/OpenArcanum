// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalWeaponDamageHost } from '../src/server/combat/OriginalWeaponDamage'
import type { OriginalCombatContext } from '../src/server/combat/OriginalCombatContext'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: typeof import('../src/server/combat/OriginalWeaponDamage')
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: "export * from './@openarcanum/agate/src/server/combat/OriginalWeaponDamage'",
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
function fixture(overrides: Partial<OriginalWeaponDamageHost> = {}) {
  const calls: string[] = [],
    host: OriginalWeaponDamageHost = {
      guard: body => body(),
      intField: (id, field) => {
        calls.push(id + ':' + field.toString(16))
        return field === 0x14f ? 5 : field === 0x9e ? 30 : 0
      },
      intArrayField: (id, field, index) => {
        calls.push(id + ':' + field.toString(16) + ':' + index)
        return field === 0x74 ? 2 : field === 0x75 ? 8 : 0
      },
      damageBonus: () => {
        calls.push('bonus')
        return 0
      },
      meleeDamagePercent: () => {
        calls.push('percent')
        return 100
      },
      worn: () => {
        calls.push('gloves')
        return null
      },
      hasNaturalAttacks: () => {
        calls.push('natural')
        return 0
      },
      naturalAttackDamage: (_actor, index) => {
        calls.push('natural:' + index)
        return index % 2 ? 12 : 4
      },
      effectiveItemWeight: () => {
        calls.push('weight')
        return 101
      },
      adjustedMagicValue: (_item, _actor, value) => {
        calls.push('magic:' + value)
        return value
      },
      ...overrides,
    }
  return {
    host,
    calls,
    range: (channel = 0, skill = 0, mask = 0, weapon: string | null = 'bow') =>
      api.originalWeaponDamageRange(host, weapon, 'attacker', channel, skill, mask),
  }
}
test('4B5580 unarmed material injury reads HP even for flesh and caps injury below current life', () => {
  const context: OriginalCombatContext = {
    flags: 0x10000,
    attackerId: 'a',
    weaponId: null,
    targetId: 't',
    originalTargetId: 't',
    field30Id: null,
    skill: 2,
    targetLocation: undefined,
    hitLocation: 0,
    damage: [0, 0, 0, 0, 0],
    damageFlags: 0x200000,
    totalDamage: 0,
    difficulty: undefined,
  }
  for (const [material, hp, expected] of [
    [0, 10, 4],
    [1, 10, 3],
    [2, 10, 2],
    [3, 10, 1],
    [4, 10, 0],
    [5, 10, 5],
    [6, 10, 5],
    [12, 10, 5],
    [99, 10, 0],
    [5, 4, 3],
    [0, 1, 0],
    [4, 0, -1],
  ] as const) {
    const calls: string[] = [],
      result = api.originalUnarmedMaterialInjury(
        {
          guard: body => body(),
          material: id => {
            assert.equal(id, 't')
            calls.push('material')
            return material
          },
          currentHp: id => {
            assert.equal(id, 'a')
            calls.push('hp')
            return hp
          },
          applyInjury: (id, n) => {
            assert.equal(id, 'a')
            assert.equal(n, expected)
            calls.push('injury')
          },
        },
        context,
      )
    assert.equal(result, expected)
    assert.deepEqual(calls, expected > 0 ? ['material', 'hp', 'injury'] : ['material', 'hp'])
  }
})
test('4B5580 unarmed injury keeps early gates and refuses an armed branch without borrowing its item owner', () => {
  const context: OriginalCombatContext = {
      flags: 0x10000,
      attackerId: 'a',
      weaponId: null,
      targetId: 't',
      originalTargetId: 't',
      field30Id: null,
      skill: 2,
      targetLocation: undefined,
      hitLocation: 0,
      damage: [0, 0, 0, 0, 0],
      damageFlags: 0x200000,
      totalDamage: 0,
      difficulty: undefined,
    },
    host = {
      guard: <T,>(body: () => T) => body(),
      material: () => assert.fail('unreached material'),
      currentHp: () => assert.fail('unreached HP'),
      applyInjury: () => assert.fail('unreached injury'),
    }
  for (const patch of [{ attackerId: null }, { targetId: null }, { flags: 0 }, { damageFlags: 0 }, { skill: 0 }])
    assert.equal(api.originalUnarmedMaterialInjury(host, { ...context, ...patch }), 0)
  assert.throws(() => api.originalUnarmedMaterialInjury(host, { ...context, weaponId: 'weapon' }), /unarmed context/)
})
test('4B5580 equipped injury uses actual fragment category and signed complexity reduction in native read order', () => {
  const context: OriginalCombatContext = {
    flags: 0x10000,
    attackerId: 'a',
    weaponId: 'w',
    targetId: 't',
    originalTargetId: 't',
    field30Id: null,
    skill: 2,
    targetLocation: undefined,
    hitLocation: 0,
    damage: [0, 0, 0, 0, 0],
    damageFlags: 0x200000,
    totalDamage: 0,
    difficulty: undefined,
  }
  for (const [material, complexity, fragment, expected] of [
    [0, 0, 0x60000080, 4],
    [1, 50, 0x60000080, 2],
    [2, -50, 0x60000080, 1],
    [0, 75, 0x60000080, 1],
    [0, 150, 0x60000080, 0],
    [0, -150, 0x60000080, 0],
    [0, 0, 0x60000100, 2],
    [0, 0, 0x60000140, 3],
    [5, 0, 0x60000340, 4],
    [6, 0, 0x60000080, 0],
    [12, 0, 0x60000080, 5],
    [4, 0, 0x60000100, -2],
    [0, 0, 0x20000100, 4],
    [1, -0x80000000, 0x60000080, 21474839],
  ] as const) {
    const calls: string[] = [],
      result = api.originalWeaponMaterialInjury(
        {
          guard: body => body(),
          material: id => {
            assert.equal(id, 't')
            calls.push('material')
            return material
          },
          complexity: id => {
            assert.equal(id, 'w')
            calls.push('complexity')
            return complexity
          },
          useAidFragment: id => {
            assert.equal(id, 'w')
            calls.push('fragment')
            return fragment
          },
          applyInjury: (id, value) => {
            assert.equal(id, 'w')
            assert.equal(value, expected)
            calls.push('injury')
          },
        },
        context,
      )
    assert.equal(result, expected)
    assert.deepEqual(
      calls,
      expected > 0 ? ['material', 'complexity', 'fragment', 'injury'] : ['material', 'complexity', 'fragment'],
    )
  }
})
test('4B5580 equipped injury skips all suppliers at early gates and preserves reached owner failures', () => {
  const context: OriginalCombatContext = {
      flags: 0x10000,
      attackerId: 'a',
      weaponId: 'w',
      targetId: 't',
      originalTargetId: 't',
      field30Id: null,
      skill: 2,
      targetLocation: undefined,
      hitLocation: 0,
      damage: [0, 0, 0, 0, 0],
      damageFlags: 0x200000,
      totalDamage: 0,
      difficulty: undefined,
    },
    host = {
      guard: <T,>(body: () => T) => body(),
      material: () => assert.fail('early material'),
      complexity: () => assert.fail('early complexity'),
      useAidFragment: () => assert.fail('early fragment'),
      applyInjury: () => assert.fail('early write'),
    }
  for (const patch of [{ attackerId: null }, { targetId: null }, { flags: 0 }, { damageFlags: 0 }, { skill: 0 }])
    assert.equal(api.originalWeaponMaterialInjury(host, { ...context, ...patch }), 0)
  assert.throws(() => api.originalWeaponMaterialInjury(host, { ...context, weaponId: null }), /equipped context/)
  assert.throws(
    () =>
      api.originalWeaponMaterialInjury(
        {
          ...host,
          material: () => 0,
          complexity: () => 0,
          useAidFragment: () => 0x60000080,
          applyInjury: () => {
            throw Error('actual item HP owner')
          },
        },
        context,
      ),
    /actual item HP owner/,
  )
})
test('465F70 ranged channels preserve stored bounds and the reached zero magic provider', () => {
  const f = fixture()
  assert.deepEqual(f.range(2), { minimum: 2, maximum: 8 })
  assert.deepEqual(f.calls, ['bow:74:2', 'bow:75:2', 'bow:14f', 'bow:76:2', 'magic:0'])
  const masked = fixture({ adjustedMagicValue: () => assert.fail('scale mask skips magic') })
  assert.deepEqual(masked.range(4, 0, 0x20000), { minimum: 2, maximum: 8 })
  assert.deepEqual(masked.calls, ['bow:74:4', 'bow:75:4'])
})
test('465F70 magic adds to both bounds but uses the pre-adjustment triple upper cap', () => {
  assert.deepEqual(fixture({ adjustedMagicValue: () => 100 }).range(), { minimum: 24, maximum: 24 })
  assert.deepEqual(fixture({ adjustedMagicValue: () => -5 }).range(), { minimum: 0, maximum: 3 })
  assert.throws(
    () =>
      fixture({
        adjustedMagicValue: () => {
          throw Error('actual aptitude missing')
        },
      }).range(),
    /actual aptitude missing/,
  )
})
test('465F70 melee percentage precedes physical bonus and cannot lower a positive bound below one', () => {
  const f = fixture({ damageBonus: () => -100, meleeDamagePercent: () => 50 })
  assert.deepEqual(f.range(0, 2), { minimum: 1, maximum: 1 })
  assert.deepEqual(f.range(4, 2), { minimum: 1, maximum: 1 })
  assert.deepEqual(f.range(2, 2), { minimum: 2, maximum: 5 })
  assert.deepEqual(fixture({ damageBonus: () => 100, meleeDamagePercent: () => 50 }).range(0, 2), {
    minimum: 15,
    maximum: 15,
  })
})
test('465F70 ordinary unarmed damage uses gloves1007 and returns other channels before cap or magic', () => {
  const f = fixture({
    worn: () => {
      f.calls.push('gloves')
      return 'gloves'
    },
    damageBonus: () => 3,
  })
  assert.deepEqual(f.range(0, 2, 0, null), { minimum: 8, maximum: 38 })
  assert.deepEqual(f.calls, ['percent', 'gloves', 'gloves:9e', 'natural'])
  f.calls.length = 0
  assert.deepEqual(f.range(1, 2, 0, null), { minimum: 0, maximum: 0 })
  assert.deepEqual(f.calls, ['percent', 'gloves', 'gloves:9e', 'natural'])
  assert.deepEqual(fixture().range(4, 0, 0, null), { minimum: 1, maximum: 5 })
})
test('465F70 native natural attack indices remain channel pairs and retain unarmed double cap', () => {
  const f = fixture({ hasNaturalAttacks: () => 1, damageBonus: () => 100 })
  assert.deepEqual(f.range(3, 2, 0, null), { minimum: 4, maximum: 12 })
  assert.deepEqual(f.calls, ['percent', 'gloves', 'natural:6', 'natural:7'])
  assert.deepEqual(f.range(0, 2, 0, null), { minimum: 24, maximum: 24 })
})
test('462330 throwing flag10 reads stored channels without a weight query', () => {
  const f = fixture({
    intField: (_id, field) => (field === 0x14f ? 5 : 0x10),
    effectiveItemWeight: () => assert.fail('stored throwing weapon'),
  })
  assert.deepEqual(f.range(3, 3), { minimum: 2, maximum: 8 })
  assert.deepEqual(f.calls, ['bow:74:3', 'bow:75:3', 'bow:76:3', 'magic:0'])
})
test('462330 thrown ordinary items use effective weight only for physical damage', () => {
  const f = fixture({ intField: (_id, field) => (field === 0x14f ? 6 : assert.fail('nonweapon flags')) })
  assert.deepEqual(f.range(0, 3), { minimum: 2, maximum: 3 })
  assert.deepEqual(f.calls, ['weight'])
  f.calls.length = 0
  assert.deepEqual(f.range(4, 3), { minimum: 0, maximum: 0 })
  assert.deepEqual(f.calls, [])
})
test('465F70 preserves signed multiplication overflow and clamp order including negative caps', () => {
  const h = (low: number, high: number) =>
    fixture({ intArrayField: (_id, field) => (field === 0x74 ? low : field === 0x75 ? high : 0) })
  assert.deepEqual(h(0, 0x40000000).range(), { minimum: -0x40000000, maximum: -0x40000000 })
  assert.deepEqual(h(-4, 8).range(), { minimum: 0, maximum: 8 })
  assert.deepEqual(
    fixture({
      intArrayField: (_id, field) => (field === 0x74 ? 0 : field === 0x75 ? 0x7fffffff : 0),
      meleeDamagePercent: () => 2,
    }).range(2, 2),
    { minimum: 0, maximum: 0 },
  )
})
test('462330 signed rounding additions wrap before division and return integer zero', () => {
  const f = (weight: number) => fixture({ intField: () => 6, effectiveItemWeight: () => weight })
  assert.deepEqual(f(0x7fffffff).range(0, 3), { minimum: -128849016, maximum: -128849016 })
  assert.deepEqual(api.originalThrownDamageRange(f(-1).host, 'rock', 0), { minimum: 0, maximum: 0 })
})
test('465F70 rejects unavailable signed values and preserves reached provider faults', () => {
  assert.throws(() => fixture().range(5), /channel/)
  assert.throws(() => fixture().range(0, 2 ** 32), /signed32/)
  assert.throws(() => fixture({ intArrayField: () => NaN }).range(), /signed32/)
  assert.throws(
    () =>
      fixture({
        hasNaturalAttacks: () => {
          throw Error('natural attack owner')
        },
      }).range(0, 0, 0, null),
    /natural attack owner/,
  )
})
