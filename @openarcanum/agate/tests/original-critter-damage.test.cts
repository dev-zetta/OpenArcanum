// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored scalar witnesses; no retail actor, row text or grant.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof import('../src/shared/character/OriginalCritterDamage')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: "export * from './shared/character/OriginalCritterDamage'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-original-critter-damage.ts',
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
type Input = import('../src/shared/character/OriginalCritterDamage').OriginalEffectiveResistanceInput
type Channels = import('../src/shared/character/OriginalCritterDamage').OriginalDamageChannels
const invalid = { code: 'UNSUPPORTED_ORIGINAL_CRITTER_DAMAGE' }
const effect = (id: number, operator: number, value: number, cause = 3) => ({
  cause,
  changes: [{ id, operator, value }],
})
const resistance = (overrides: Partial<Input> = {}): Input => ({
  resistanceType: 0,
  base: 0,
  armor: [],
  effects: [],
  ...overrides,
})

test('SCRIPT60 places signed words in exactly one native damage channel and freezes the detached vector', () => {
  const expected = [
    [7, 0, 0, 0, 0],
    [0, 7, 0, 0, 0],
    [0, 0, 7, 0, 0],
    [0, 0, 0, 7, 0],
    [0, 0, 0, 0, 7],
  ]
  for (const type of [0, 1, 2, 3, 4] as const) {
    const value = api.originalScriptDamageChannels(7, type)
    assert.deepEqual(value, expected[type])
    assert.equal(Object.isFrozen(value), true)
  }
  assert.deepEqual(api.originalScriptDamageChannels(-0x80000000, 3), [0, 0, 0, -0x80000000, 0])
  assert.deepEqual(api.originalScriptDamageChannels(0x7fffffff, 0), [0x7fffffff, 0, 0, 0, 0])
  assert.deepEqual(api.originalScriptDamageChannels(-7, 1), [0, -7, 0, 0, 0])
  assert.equal(Object.is(api.originalScriptDamageChannels(-0, 4)[4], -0), false)
})
test('damage channels request different native resistance IDs and preserve the separate final Normal read', () => {
  assert.deepEqual(api.ORIGINAL_DAMAGE_RESISTANCE_ORDER, [0, 3, 2, 1, 0])
  assert.equal(Object.isFrozen(api.ORIGINAL_DAMAGE_RESISTANCE_ORDER), true)
  assert.deepEqual(
    ([0, 1, 2, 3, 4] as const).map(type => api.originalDamageResistanceType(type)),
    [0, 3, 2, 1, 0],
  )
  const channels: Channels = [100, 100, 100, 100, 100]
  // Family values Normal10/Fire20/Electrical30/Poison40 are queried in the
  // native damage order. Fatigue's separate Normal query can return40 here.
  assert.deepEqual(api.applyOriginalDamageResistance(channels, [10, 40, 30, 20, 10]), [90, 60, 70, 80, 93])
  assert.deepEqual(api.applyOriginalDamageResistance(channels, [10, 40, 30, 20, 40]), [90, 60, 70, 80, 70])
})
test('native resistance uses truncating signed division and IMUL wrap rather than owned Number multiplication', () => {
  assert.deepEqual(api.applyOriginalDamageResistance([1, 1, 1, 1, 1], [95, 95, 95, 95, 95]), [1, 1, 1, 1, 1])
  assert.deepEqual(api.applyOriginalDamageResistance([-9, -9, -9, -9, -9], [50, 50, 50, 50, 50]), [-5, -5, -5, -5, -6])
  const overflow = api.applyOriginalDamageResistance([0x7fffffff, 0, 0, 0, 0], [50, 0, 0, 0, 0])
  assert.equal(overflow[0], 0x7fffffff, 'native low-word product is-50, whose /100 truncates0')
  assert.equal(0x7fffffff - Math.trunc((0x7fffffff * 50) / 100), 1073741824, 'ordinary owned Number math differs')
  assert.deepEqual(
    api.applyOriginalDamageResistance([-0x80000000, 0, 0, 0, 0], [50, 0, 0, 0, 0]),
    [-0x80000000, 0, 0, 0, 0],
  )
})
test('effective resistance adds reviewed armor then Poison CN before the existing native effect fold', () => {
  const armor = [
    { adjustment: 3, magicAdjustment: 5 },
    { adjustment: 4, magicAdjustment: -2 },
  ]
  assert.equal(
    api.effectiveOriginalDamageResistance(
      resistance({ resistanceType: 3, base: 10, armor, constitution: 8, effects: [effect(3, 0, 7)] }),
    ),
    47,
  )
  assert.equal(
    api.effectiveOriginalDamageResistance(
      resistance({ resistanceType: 1, base: 10, armor, effects: [effect(3, 0, 7)] }),
    ),
    20,
    'Poison ID3 is not Fire ID1',
  )
  assert.equal(
    api.effectiveOriginalDamageResistance(
      resistance({ resistanceType: 3, base: 10, constitution: 8, effects: [effect(3, 1, 2), effect(3, 0, 3)] }),
    ),
    63,
  )
  assert.equal(
    api.effectiveOriginalDamageResistance(resistance({ resistanceType: 3, base: 10, constitution: 3 })),
    10,
    'negative CN bonus is skipped',
  )
})
test('base armor and Poison bonus arithmetic wraps as signed32 before the final clamp', () => {
  assert.equal(
    api.effectiveOriginalDamageResistance(
      resistance({ base: 0x7fffffff, armor: [{ adjustment: 1, magicAdjustment: 0 }] }),
    ),
    0,
  )
  assert.equal(
    api.effectiveOriginalDamageResistance(
      resistance({ base: -0x80000000, armor: [{ adjustment: -1, magicAdjustment: 0 }] }),
    ),
    95,
  )
  assert.equal(
    api.effectiveOriginalDamageResistance(resistance({ resistanceType: 3, constitution: -0x80000000 })),
    95,
    'native (CN-4)*5 wraps positive',
  )
  assert.equal(api.effectiveOriginalDamageResistance(resistance({ base: 0x7fffffff, effects: [effect(0, 0, 1)] })), 0)
})
test('effective resistance clamps after all effect families and retains repeated innate causes', () => {
  assert.equal(api.effectiveOriginalDamageResistance(resistance({ base: 100 })), 95)
  assert.equal(api.effectiveOriginalDamageResistance(resistance({ base: -1 })), 0)
  assert.equal(
    api.effectiveOriginalDamageResistance(resistance({ base: -20, effects: [effect(0, 3, 8), effect(0, 4, 6)] })),
    6,
  )
  const rows = [0, 1, 2, 9].map(cause => effect(1, 0, 3, cause)),
    repeated = effect(1, 0, 2)
  assert.equal(
    api.effectiveOriginalDamageResistance(
      resistance({ resistanceType: 1, base: 10, effects: [...rows, repeated, repeated] }),
    ),
    26,
  )
  assert.equal(api.effectiveOriginalDamageResistance(resistance({ resistanceType: 4, base: 10, effects: rows })), 10)
})
test('resistance delegates effect IDIV faults and preserves native unknown operator no-ops', () => {
  assert.equal(api.effectiveOriginalDamageResistance(resistance({ base: 12, effects: [effect(0, 99, 500)] })), 12)
  for (const input of [
    resistance({ base: 1, effects: [effect(0, 2, 0)] }),
    resistance({ base: -0x80000000, effects: [effect(0, 2, -1)] }),
  ])
    assert.throws(() => api.effectiveOriginalDamageResistance(input), {
      code: 'UNSUPPORTED_ORIGINAL_CRITTER_RESOURCES',
    })
})
test('fire worn-slot selection follows each native branch across signed hit-word boundaries', () => {
  const input = [
    [0, 1006],
    [1, 1000],
    [2, 1007],
    [3, 1008],
    [-1, 1006],
    [4, 1006],
    [-0x80000000, 1006],
    [0x7fffffff, 1006],
  ] as const
  for (const [hit, slot] of input) assert.equal(api.originalFireDamageWornSlot(hit), slot)
})
test('detached arithmetic preserves inputs and freezes outputs without returning actors or providers', () => {
  const input: Channels = [10, 20, 30, 40, 50],
    reads: Channels = [5, 10, 15, 20, 25],
    before = JSON.stringify({ input, reads }),
    after = api.applyOriginalDamageResistance(input, reads)
  assert.equal(JSON.stringify({ input, reads }), before)
  assert.equal(Object.isFrozen(after), true)
  assert.equal(Reflect.set(after, '0', 999), false)
  const value = resistance({ base: 3, armor: [{ adjustment: 2, magicAdjustment: 1 }], effects: [effect(0, 1, 2)] }),
    snapshot = JSON.stringify(value)
  assert.equal(api.effectiveOriginalDamageResistance(value), 12)
  assert.equal(JSON.stringify(value), snapshot)
})
test('malformed scalar words channel IDs and effective-read bounds reject without numeric coercion', () => {
  for (const value of [NaN, Infinity, 0.5, 0x80000000, -0x80000001]) {
    assert.throws(() => api.originalScriptDamageChannels(value, 0), invalid)
    assert.throws(() => api.originalFireDamageWornSlot(value), invalid)
    assert.throws(() => api.effectiveOriginalDamageResistance(resistance({ base: value })), invalid)
  }
  for (const type of [-1, 5, 1.5]) {
    assert.throws(() => api.originalScriptDamageChannels(1, type as any), invalid)
    assert.throws(() => api.originalDamageResistanceType(type as any), invalid)
  }
  for (const value of [-1, 96])
    assert.throws(() => api.applyOriginalDamageResistance([1, 1, 1, 1, 1], [value, 0, 0, 0, 0]), invalid)
  assert.throws(() => api.effectiveOriginalDamageResistance(resistance({ resistanceType: 3 })), invalid)
  assert.throws(() => api.effectiveOriginalDamageResistance({ ...resistance(), extra: 1 } as any), invalid)
  let conversions = 0
  assert.throws(
    () =>
      api.originalScriptDamageChannels(
        {
          valueOf() {
            conversions++
            return 2
          },
        } as any,
        0,
      ),
    invalid,
  )
  assert.equal(conversions, 0)
})
test('ordinary own-data admission refuses getters sparse arrays and Proxy traps without invoking them', () => {
  let calls = 0
  const value = resistance()
  Object.defineProperty(value, 'base', {
    get() {
      calls++
      return 0
    },
  })
  assert.throws(() => api.effectiveOriginalDamageResistance(value), invalid)
  const armor = { adjustment: 1, magicAdjustment: 0 }
  Object.defineProperty(armor, 'magicAdjustment', {
    get() {
      calls++
      return 0
    },
  })
  assert.throws(() => api.effectiveOriginalDamageResistance(resistance({ armor: [armor] })), invalid)
  const channels = [1, 2, 3, 4, 5]
  Object.defineProperty(channels, '2', {
    get() {
      calls++
      return 3
    },
  })
  assert.throws(() => api.applyOriginalDamageResistance(channels as any, [0, 0, 0, 0, 0]), invalid)
  assert.throws(() => api.applyOriginalDamageResistance(Array(5) as any, [0, 0, 0, 0, 0]), invalid)
  const proxy = new Proxy(resistance(), {
    ownKeys() {
      calls++
      return []
    },
    getPrototypeOf() {
      calls++
      return Object.prototype
    },
    get() {
      calls++
      return 0
    },
  })
  assert.throws(() => api.effectiveOriginalDamageResistance(proxy), invalid)
  const nested = effect(0, 0, 1)
  Object.defineProperty(nested.changes[0]!, 'value', {
    get() {
      calls++
      return 1
    },
  })
  assert.throws(() => api.effectiveOriginalDamageResistance(resistance({ effects: [nested] })), {
    code: 'UNSUPPORTED_ORIGINAL_CRITTER_RESOURCES',
  })
  assert.equal(calls, 0)
})
test('bounded arrays admit nine worn contributions and reject extra slots fields and effect capacity', () => {
  const nine = Array.from({ length: 9 }, () => ({ adjustment: 1, magicAdjustment: 0 }))
  assert.equal(api.effectiveOriginalDamageResistance(resistance({ armor: nine })), 9)
  assert.throws(() => api.effectiveOriginalDamageResistance(resistance({ armor: [...nine, nine[0]!] })), invalid)
  const extra = [0, 0, 0, 0, 0] as number[] & { unused?: number }
  extra.unused = 1
  assert.throws(() => api.applyOriginalDamageResistance(extra as any, [0, 0, 0, 0, 0]), invalid)
  assert.throws(
    () =>
      api.effectiveOriginalDamageResistance(
        resistance({ armor: [{ adjustment: 1, magicAdjustment: 0, actor: {} } as any] }),
      ),
    invalid,
  )
  assert.throws(
    () =>
      api.effectiveOriginalDamageResistance(
        resistance({ effects: Array.from({ length: 401 }, () => effect(0, 0, 1)) }),
      ),
    { code: 'UNSUPPORTED_ORIGINAL_CRITTER_RESOURCES' },
  )
})

export type {}
