// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(p: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    b = await build({
      stdin: {
        contents: "export * from './@openarcanum/agate/src/server/combat/OriginalArmorClass'",
        resolveDir: root,
        sourcefile: 'owned-original-armor-class.ts',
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
  m._compile(b.outputFiles[0]!.text, m.filename)
  api = m.exports
})
test('original armor class queries all native worn slots skips nonArmor and keeps contribution fold then derived adjustment', () => {
  const events: any[] = [],
    host = {
      guard: (f: () => unknown) => f(),
      baseArmorClass() {
        events.push('base')
        return 2
      },
      worn(slot: number) {
        events.push(['worn', slot])
        return slot === 1000 ? 'hat' : slot === 1004 ? 'bow' : slot === 1006 ? 'shirt' : null
      },
      objectType(id: string) {
        events.push(['type', id])
        return id === 'bow' ? 5 : 7
      },
      armorAdjustment(id: string) {
        events.push(['ordinary', id])
        return id === 'hat' ? 3 : 5
      },
      armorMagicAdjustment(id: string) {
        events.push(['magic', id])
        return id === 'hat' ? 2 : 4
      },
      adjustedMagicValue(id: string, n: number) {
        events.push(['adjust', id, n])
        return n / 2
      },
      foldArmorEffects(n: number) {
        events.push(['effect', n])
        return n + 3
      },
      effectiveArmorAdjustment() {
        events.push('stat10')
        return 1
      },
    }
  assert.equal(api.originalCritterArmorClass(host), 17)
  assert.deepEqual(
    events.filter(e => Array.isArray(e) && e[0] === 'worn').map(e => e[1]),
    [1000, 1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008],
  )
  assert.deepEqual(events.slice(-2), [['effect', 13], 'stat10'])
  assert.equal(
    events.some(e => Array.isArray(e) && e[0] === 'ordinary' && e[1] === 'bow'),
    false,
  )
})
test('native armor effects affect the outer sum and derived DX separately and final armor clamps0..95', () => {
  const effects = [{ cause: 0, changes: [{ id: 10, operator: 0, value: 3 }] }],
    source = { profile: 'original-source-pc64-armor-class-v1', base: 2, dexterity: 8, effects }
  assert.equal(api.originalArmorClassStat(source), 1)
  const host = {
    guard: (f: () => unknown) => f(),
    baseArmorClass: () => 2,
    worn: () => null,
    objectType: () => 7,
    armorAdjustment: () => 0,
    armorMagicAdjustment: () => 0,
    adjustedMagicValue: () => 0,
    foldArmorEffects: (n: number) => n + 3,
    effectiveArmorAdjustment: () => api.originalArmorClassStat(source),
  }
  assert.equal(api.originalCritterArmorClass(host), 6)
  assert.equal(
    api.originalCritterArmorClass({
      ...host,
      baseArmorClass: () => -100,
      foldArmorEffects: (n: number) => n,
      effectiveArmorAdjustment: () => -9,
    }),
    0,
  )
  assert.equal(
    api.originalCritterArmorClass({
      ...host,
      baseArmorClass: () => 100,
      foldArmorEffects: (n: number) => n,
      effectiveArmorAdjustment: () => 95,
    }),
    95,
  )
  assert.equal(
    api.originalCritterArmorClass({
      ...host,
      baseArmorClass: () => 0x7fffffff,
      foldArmorEffects: (n: number) => n,
      effectiveArmorAdjustment: () => 1,
    }),
    0,
    'native addition wraps before final clamp',
  )
})
test('NPC armor derives stat10 from racial effective DX and folds armor effects independently of the outer contribution', () => {
  const source = (change: any = {}) => ({
    profile: 'original-source-npc-armor-class-v1',
    base: 2,
    rawDexterity: 8,
    race: 4,
    effects: [],
    ...change,
  })
  assert.equal(api.originalNpcArmorClassStat(source()), -2)
  for (const [race, maximum] of [
    [0, 20],
    [2, 21],
    [3, 21],
    [5, 22],
    [8, 21],
  ] as const)
    assert.equal(api.originalNpcArmorClassStat(source({ race, rawDexterity: 50 })), maximum - 10)
  const effects = [
      {
        cause: 0,
        changes: [
          { id: 1, operator: 0, value: 3 },
          { id: 10, operator: 0, value: 3 },
        ],
      },
    ],
    terms = source({ effects })
  assert.equal(api.originalNpcArmorClassStat(terms), 4, 'DX11 minus10 followed by independent stat10 plus3')
  assert.equal(
    api.originalCritterArmorClass({
      guard: (body: () => unknown) => body(),
      baseArmorClass: () => 2,
      worn: () => null,
      foldArmorEffects: (n: number) => n + 3,
      effectiveArmorAdjustment: () => api.originalNpcArmorClassStat(terms),
    }),
    9,
  )
  assert.equal(api.originalNpcArmorClassStat(source({ rawDexterity: -20 })), -9)
  assert.throws(() => api.originalNpcArmorClassStat(source({ race: 11 })), /race/)
  assert.throws(
    () => api.originalNpcArmorClassStat({ ...source(), profile: 'original-source-pc64-armor-class-v1' }),
    /NPC armor source/,
  )
})
test('item magic adjustment preserves complexity rereads aptitude midpoint clamp and technological subtraction', () => {
  for (const [complexity, aptitude, value, expected] of [
    [20, 100, 10, 10],
    [20, -100, 10, 0],
    [20, 0, 10, 5],
    [-20, -100, 10, 0],
    [-20, 100, 10, 10],
    [-20, 0, 10, 5],
    [3, 0, 10, 3],
  ] as const) {
    const events: string[] = []
    assert.equal(
      api.originalItemAdjustedMagicValue(
        {
          complexity() {
            events.push('complexity')
            return complexity
          },
          wearerType() {
            events.push('type')
            return 15
          },
          aptitude() {
            events.push('aptitude')
            return aptitude
          },
        },
        value,
      ),
      expected,
    )
    assert.deepEqual(events, ['complexity', 'complexity', 'type', 'aptitude', 'complexity'])
  }
  let calls = 0
  assert.equal(
    api.originalItemAdjustedMagicValue(
      {
        complexity: () => 0,
        wearerType() {
          calls++
          throw Error('unreached')
        },
        aptitude() {
          calls++
          throw Error('unreached')
        },
      },
      13,
    ),
    13,
  )
  assert.equal(calls, 0)
  assert.equal(
    api.originalItemAdjustedMagicValue(
      {
        complexity: () => 20,
        wearerType: () => 5,
        aptitude() {
          throw Error('noncritter must skip aptitude')
        },
      },
      9,
    ),
    9,
  )
})
test('original armor arithmetic rejects invalid scalar providers and faults on reached native IDIV', () => {
  const values = [1, 1, 0]
  assert.throws(
    () =>
      api.originalItemAdjustedMagicValue(
        { complexity: () => values.shift(), wearerType: () => 15, aptitude: () => 0 },
        10,
      ),
    /IDIV/,
  )
  assert.throws(
    () => api.originalArmorClassStat({ profile: 'original-source-pc64-armor-class-v1', dexterity: 21, effects: [] }),
    /Dexterity/,
  )
  const marker = Error('real Source armor fault'),
    host = {
      guard: (f: () => unknown) => f(),
      baseArmorClass: () => 0,
      worn: () => null,
      foldArmorEffects() {
        throw marker
      },
      effectiveArmorAdjustment() {
        throw Error('unreached')
      },
    }
  assert.throws(
    () => api.originalCritterArmorClass(host),
    (e: unknown) => e === marker,
  )
  assert.throws(() => api.originalCritterArmorClass({ ...host, baseArmorClass: () => NaN }), /signed32/)
})
