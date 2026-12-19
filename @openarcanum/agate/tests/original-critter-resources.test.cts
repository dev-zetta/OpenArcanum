// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof import('../dist-types/shared/character/OriginalCritterResources')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const output = await build({
    stdin: {
      contents: "export * from './shared/character/OriginalCritterResources'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'original-critter-resources-tests.ts',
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
  compiled._compile(output.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
type Effect = import('../dist-types/shared/character/OriginalCritterResources').OriginalResourceEffect
const ordinary = { background: 0 as const, poisonLevel: 0 as const }
const change = (operator: number, value: number, id = 0) => ({ id, operator, value })
const effect = (changes: Effect['changes'], cause = 3): Effect => ({ cause, changes })
const hp = (changes = {}) => ({
  points: 0,
  adjustment: 0,
  level: 1,
  strength: 8,
  willpower: 8,
  specialEffects: [] as Effect[],
  ...changes,
})
const ft = (changes = {}) => ({
  points: 0,
  adjustment: 0,
  level: 1,
  constitution: 8,
  willpower: 8,
  specialEffects: [] as Effect[],
  ...changes,
})

test('effect operators aggregate by family before percentage, multiplication, division, addition and bounds', () => {
  const rows = [effect([change(0, 7), change(2, 2), change(5, -25), change(1, 3)])]
  assert.equal(api.foldOriginalResourceEffects(100, 0, rows), 119)
  assert.equal(api.foldOriginalResourceEffects(100, 0, [effect([...rows[0].changes].reverse())]), 119)
  assert.equal(api.foldOriginalResourceEffects(100, 1, rows), 100, 'different effect attribute IDs do not leak')
})
test('native signed arithmetic wraps every collected and applied ADD/IMUL before truncating division', () => {
  assert.equal(api.foldOriginalResourceEffects(0x7fffffff, 0, [effect([change(0, 1)])]), -0x80000000)
  assert.equal(
    api.foldOriginalResourceEffects(0x7fffffff, 0, [effect([change(5, 100)])]),
    -2,
    'percentage product wraps before division by100',
  )
  assert.equal(api.foldOriginalResourceEffects(-5, 0, [effect([change(5, -50)])]), -2)
  assert.equal(api.foldOriginalResourceEffects(-11, 0, [effect([change(2, 2), change(2, 3)])]), -1)
  assert.equal(api.foldOriginalResourceEffects(3, 0, [effect([change(1, 0x7fffffff), change(1, 2)])]), -6)
  assert.equal(api.foldOriginalResourceEffects(1, 0, [effect([change(0, 0x7fffffff), change(0, 1)])]), -0x7fffffff)
})
test('repeated effects remain repeated and only exact innate cause words are optionally skipped', () => {
  const repeated = effect([change(0, 2)])
  assert.equal(api.foldOriginalResourceEffects(1, 0, [repeated, repeated]), 5)
  const rows = [0, 1, 2, 9, 8, 3].map(cause => effect([change(0, 1)], cause))
  assert.equal(api.foldOriginalResourceEffects(10, 0, rows), 16)
  assert.equal(api.foldOriginalResourceEffects(10, 0, rows, { ignoreInnate: true }), 12)
})
test('bound operators preserve native -1 sentinel and apply the upper bound after the lower bound', () => {
  assert.equal(
    api.foldOriginalResourceEffects(0, 0, [effect([change(3, 8), change(3, 10), change(4, 7), change(4, 5)])]),
    5,
  )
  assert.equal(api.foldOriginalResourceEffects(-8, 0, [effect([change(3, -1)])]), -8)
  assert.equal(api.foldOriginalResourceEffects(8, 0, [effect([change(4, -1)])]), 8)
  assert.equal(api.foldOriginalResourceEffects(-8, 0, [effect([change(3, -1), change(3, -2)])]), -2)
  assert.equal(api.foldOriginalResourceEffects(6, 0, [effect([change(-1, 100), change(6, 100)])]), 6)
})
test('native invalid IDIV inputs reject explicitly instead of producing Infinity or silently wrapping quotient overflow', () => {
  for (const [value, rows] of [
    [1, [effect([change(2, 0)])]],
    [-0x80000000, [effect([change(2, -1)])]],
    [1, [effect([change(2, 65536), change(2, 65536)])]],
  ] as const) {
    assert.throws(() => api.foldOriginalResourceEffects(value, 0, rows), {
      code: 'UNSUPPORTED_ORIGINAL_CRITTER_RESOURCES',
    })
  }
})
test('resource stat folding clamps only selected native stats with actual race caps and level zero allowed', () => {
  const bonus = [effect([change(0, 100, 0), change(0, 100, 2), change(0, 100, 6), change(0, 100, 17)])]
  const caps = [
    [0, 20, 20, 20],
    [1, 21, 21, 20],
    [2, 20, 20, 21],
    [4, 20, 20, 22],
    [6, 21, 21, 20],
    [7, 24, 20, 20],
    [8, 20, 20, 21],
    [9, 26, 20, 20],
    [10, 22, 22, 20],
  ] as const
  for (const [race, strength, constitution, willpower] of caps) {
    assert.deepEqual(
      [0, 2, 6].map(id => api.effectiveOriginalResourceStat(8, id as 0 | 2 | 6, race, bonus, ordinary)),
      [strength, constitution, willpower],
    )
  }
  assert.equal(api.effectiveOriginalResourceStat(-4, 17, 0, [], ordinary), 0)
  assert.equal(api.effectiveOriginalResourceStat(8, 17, 0, bonus, ordinary), 51)
  assert.equal(api.effectiveOriginalResourceStat(-8, 0, 0, [], ordinary), 1)
  assert.throws(() => api.effectiveOriginalResourceStat(8, 1 as any, 0, [], ordinary))
  assert.throws(() => api.effectiveOriginalResourceStat(8, 0, 0, [], { background: 66, poisonLevel: 0 } as any))
  assert.throws(() => api.effectiveOriginalResourceStat(8, 0, 0, [], { background: 0, poisonLevel: 100 } as any))
})
test('independently authored PC64 and NPC82+68 arithmetic witnesses retain source damage without granting actor admission', () => {
  // These scalar witnesses mirror the retained source audit. They are owned
  // ordinary data, not copied retail documents or a minted source capability.
  const pc: Effect[] = [effect([], 0)]
  const npc: Effect[] = [effect([change(0, 1, 0), change(0, -1, 4)], 2), effect([change(0, 2, 6), change(0, -2, 2)], 0)]
  const pcStats = [0, 2, 6, 17].map(id =>
    api.effectiveOriginalResourceStat(id === 17 ? 1 : 8, id as 0 | 2 | 6 | 17, 0, pc, ordinary),
  )
  const npcStats = [0, 2, 6, 17].map(id =>
    api.effectiveOriginalResourceStat(id === 17 ? 12 : 8, id as 0 | 2 | 6 | 17, 4, npc, ordinary),
  )
  assert.deepEqual(pcStats, [8, 8, 8, 1])
  assert.deepEqual(npcStats, [9, 6, 10, 12])
  const pcHp = api.originalMaximumHitPoints(hp()),
    pcFt = api.originalMaximumFatigue(ft({ constitution: pcStats[1] }))
  const npcHp = api.originalMaximumHitPoints(
    hp({ adjustment: 2, strength: npcStats[0], level: npcStats[3], willpower: npcStats[2] }),
  )
  const npcFt = api.originalMaximumFatigue(
    ft({ constitution: npcStats[1], level: npcStats[3], willpower: npcStats[2] }),
  )
  assert.deepEqual([pcHp, pcFt, npcHp, npcFt], [30, 30, 58, 50])
  assert.deepEqual([api.originalCurrentResource(npcHp, 3), api.originalCurrentResource(npcFt, 0)], [55, 50])
  assert.equal(Object.hasOwn(api, 'captureActor'), false)
})
test('points and adjustments use separate native fields, and special maxHP/maxFT changes use distinct IDs', () => {
  assert.equal(api.originalMaximumHitPoints(hp({ points: 2, adjustment: -3 })), 35)
  assert.equal(api.originalMaximumFatigue(ft({ points: 3, adjustment: 4 })), 46)
  const rows = [effect([change(0, 10, 0), change(1, 2, 1)])]
  assert.equal(api.originalMaximumHitPoints(hp({ specialEffects: rows })), 40)
  assert.equal(api.originalMaximumFatigue(ft({ specialEffects: rows })), 60)
})
test('maximum and current-resource paths retain negative values and signed overflow without a positivity clamp', () => {
  assert.equal(api.originalMaximumHitPoints(hp({ adjustment: -40 })), -10)
  assert.equal(api.originalMaximumFatigue(ft({ adjustment: -50 })), -20)
  assert.equal(api.originalMaximumHitPoints(hp({ points: 0x20000000 })), -0x80000000 + 30)
  assert.equal(api.originalCurrentResource(10, 12), -2)
  assert.equal(api.originalCurrentResource(-0x80000000, 1), 0x7fffffff)
  assert.equal(api.originalCurrentResource(0x7fffffff, -1), -0x80000000)
})
test('input data stays untouched and nested effect metadata is copied before arithmetic', () => {
  const rows = [effect([change(0, 3), change(1, 2)])],
    before = JSON.stringify(rows),
    input = hp({ specialEffects: rows }),
    inputBefore = JSON.stringify(input)
  assert.equal(api.originalMaximumHitPoints(input), 63)
  assert.equal(JSON.stringify(rows), before)
  assert.equal(JSON.stringify(input), inputBefore)
})
test('bounded ordinary-data admission rejects malformed words, oversized lists and effect records', () => {
  for (const value of [NaN, Infinity, 0.5, 0x80000000, -0x80000001])
    assert.throws(() => api.originalCurrentResource(value, 0))
  assert.throws(() =>
    api.foldOriginalResourceEffects(
      1,
      0,
      Array.from({ length: 401 }, () => effect([])),
    ),
  )
  assert.throws(() => api.foldOriginalResourceEffects(1, 0, [effect(Array.from({ length: 8 }, () => change(0, 1)))]))
  assert.throws(() => api.originalMaximumHitPoints({ ...hp(), health: 5 } as any))
  assert.throws(() => api.foldOriginalResourceEffects(1, 0, [effect([])], { ignoreInnate: 1 } as any))
})
test('own-data readers reject record/index accessors, sparse/custom arrays and extra symbols without invoking getters', () => {
  let calls = 0
  const input = hp()
  Object.defineProperty(input, 'points', {
    get() {
      calls++
      return 0
    },
  })
  assert.throws(() => api.originalMaximumHitPoints(input))
  assert.equal(calls, 0)
  const rows = [effect([])]
  Object.defineProperty(rows, '0', {
    get() {
      calls++
      return effect([])
    },
  })
  assert.throws(() => api.foldOriginalResourceEffects(1, 0, rows))
  assert.equal(calls, 0)
  const hole = Array(1) as Effect[]
  assert.throws(() => api.foldOriginalResourceEffects(1, 0, hole))
  const custom = [effect([])]
  Object.setPrototypeOf(custom, {})
  assert.throws(() => api.foldOriginalResourceEffects(1, 0, custom))
  const extra: any = effect([])
  extra[Symbol('extra')] = 1
  assert.throws(() => api.foldOriginalResourceEffects(1, 0, [extra]))
  const handler = {
    getPrototypeOf() {
      calls++
      throw new Error('proxy trap must not run')
    },
    ownKeys() {
      calls++
      throw new Error('proxy trap must not run')
    },
    getOwnPropertyDescriptor() {
      calls++
      throw new Error('proxy trap must not run')
    },
    get() {
      calls++
      throw new Error('proxy trap must not run')
    },
  }
  assert.throws(() => api.originalMaximumHitPoints(new Proxy(hp(), handler)), {
    code: 'UNSUPPORTED_ORIGINAL_CRITTER_RESOURCES',
  })
  assert.throws(() => api.foldOriginalResourceEffects(1, 0, new Proxy([], handler)), {
    code: 'UNSUPPORTED_ORIGINAL_CRITTER_RESOURCES',
  })
  assert.throws(() => api.foldOriginalResourceEffects(1, 0, [new Proxy(effect([]), handler)]), {
    code: 'UNSUPPORTED_ORIGINAL_CRITTER_RESOURCES',
  })
  assert.equal(calls, 0)
})
