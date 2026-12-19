// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored strings only; no retained retail effect row text.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof import('../src/shared/character/OriginalEffectRules') &
  typeof import('../src/shared/character/OriginalCritterResources')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents:
        "export * from './shared/character/OriginalEffectRules'; export {foldOriginalResourceEffects} from './shared/character/OriginalCritterResources'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-original-effect-rules.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const invalid = { code: 'UNSUPPORTED_ORIGINAL_EFFECT_RULE' }

test('effect parser returns all six native categories and preserves native symbol indices', () => {
  const row = api.parseOriginalEffectRule(
    'race -2 persuasion +1 armtrap +3 resistmagic +4 expertisetherapeutics *2 xpgain +5',
  )
  assert.deepEqual(row, {
    stats: [{ id: 27, operator: 0, value: -2 }],
    basicSkills: [{ id: 11, operator: 0, value: 1 }],
    techSkills: [{ id: 3, operator: 0, value: 3 }],
    resistances: [{ id: 4, operator: 0, value: 4 }],
    expertise: [{ id: 7, operator: 1, value: 2 }],
    special: [{ id: 9, operator: 0, value: 5 }],
  })
  const extra = api.parseOriginalEffectRule(
    'xpsUNUSED +1 fateUNUSED +2 unspentUNUSED +3 expertisegun_smithy +4 heal +5',
  )
  assert.deepEqual(
    extra.stats.map(change => change.id),
    [18, 20, 21],
  )
  assert.equal(extra.expertise[0]!.id, 4)
  assert.equal(extra.basicSkills[0]!.id, 10)
  assert.equal(Object.isFrozen(row), true)
  for (const changes of Object.values(row)) {
    assert.equal(Object.isFrozen(changes), true)
    for (const change of changes) assert.equal(Object.isFrozen(change), true)
  }
})
test('all six operator words remain compatible with the existing generic native fold', () => {
  const row = api.parseOriginalEffectRule('st +7 st *3 st /2 st min 10 st max 200 st -25%')
  assert.deepEqual(
    row.stats.map(change => [change.id, change.operator, change.value]),
    [
      [0, 0, 7],
      [0, 1, 3],
      [0, 2, 2],
      [0, 3, 10],
      [0, 4, 200],
      [0, 5, -25],
    ],
  )
  assert.equal(api.foldOriginalResourceEffects(100, 0, [{ cause: 3, changes: row.stats }]), 119)
})
test('ASCII symbol case and native mixed-case bound quirk are preserved without Unicode folding', () => {
  const row = api.parseOriginalEffectRule('ST min -3 sT MiN +4 St MIN 9 st mIN 10 st MaX -1')
  assert.deepEqual(
    row.stats.map(change => [change.operator, change.value]),
    [
      [3, -3],
      [3, 4],
      [4, 9],
      [4, 10],
      [4, -1],
    ],
  )
  assert.throws(() => api.parseOriginalEffectRule('ſt +1'), invalid)
  assert.throws(() => api.parseOriginalEffectRule('ｓｔ +1'), invalid)
})
test('only native ASCII space and comma delimiters are skipped including repeated and trailing delimiters', () => {
  assert.deepEqual(
    api.parseOriginalEffectRule(' ,,, st,+1,,,heal, min, -2, ,'),
    api.parseOriginalEffectRule('st +1 heal min -2'),
  )
  const empty = api.parseOriginalEffectRule(' , ,,,, ')
  assert.deepEqual(
    Object.values(empty).map(changes => changes.length),
    [0, 0, 0, 0, 0, 0],
  )
  assert.deepEqual(api.parseOriginalEffectRule(''), empty)
  for (const text of ['st\t+1', 'st +1\n', 'st +1\r', 'st\v+1', 'st\u00a0+1', 'st +1\0'])
    assert.throws(() => api.parseOriginalEffectRule(text), invalid)
})
test('interleaved repeats retain every category-local change in authored order', () => {
  const row = api.parseOriginalEffectRule('st +1 heal +2 st -3 maxhps +4 heal /2 st +1')
  assert.deepEqual(row.stats, [
    { id: 0, operator: 0, value: 1 },
    { id: 0, operator: 0, value: -3 },
    { id: 0, operator: 0, value: 1 },
  ])
  assert.deepEqual(row.basicSkills, [
    { id: 10, operator: 0, value: 2 },
    { id: 10, operator: 2, value: 2 },
  ])
  assert.equal(
    api.foldOriginalResourceEffects(10, 0, [
      { cause: 3, changes: row.stats },
      { cause: 3, changes: row.stats },
    ]),
    8,
  )
})
test('signed32 boundaries and zero division syntax stay separate from arithmetic evaluation faults', () => {
  const row = api.parseOriginalEffectRule('st -2147483648 st +2147483647 st *-1 st /0 st min -0 st +0002%')
  assert.deepEqual(
    row.stats.map(change => change.value),
    [-2147483648, 2147483647, -1, 0, 0, 2],
  )
  assert.equal(Object.is(row.stats[4]!.value, -0), false)
  assert.throws(() => api.foldOriginalResourceEffects(5, 0, [{ cause: 3, changes: row.stats }]), {
    code: 'UNSUPPORTED_ORIGINAL_CRITTER_RESOURCES',
  })
  for (const text of ['st +2147483648', 'st -2147483649', 'st *2147483648', 'st /-2147483649', 'st min 2147483648'])
    assert.throws(() => api.parseOriginalEffectRule(text), invalid)
})
test('unknown missing malformed and trailing tokens refuse instead of emulating native atoi junk or partial writes', () => {
  for (const text of [
    'unknown +1',
    'st',
    'st min',
    'st max',
    'st 2',
    'st =2',
    'st +',
    'st --1',
    'st ++1',
    'st +1.5',
    'st +1e2',
    'st +1junk',
    'st +1%%',
    'st *2%',
    'st /',
    'st min +2%',
    'st +1 dangling',
    'st +1 +2',
    'st min +1 max',
    'st +1;',
  ]) {
    assert.throws(() => api.parseOriginalEffectRule(text), invalid, text)
  }
  assert.deepEqual(
    api.parseOriginalEffectRule('st +1').stats,
    [{ id: 0, operator: 0, value: 1 }],
    'a failed parse carries no partial state into the next call',
  )
})
test('seven records per category are admitted independently and bounded text never coerces input objects', () => {
  const seven = Array.from({ length: 7 }, () => 'st +1').join(' ')
  assert.equal(api.parseOriginalEffectRule(seven).stats.length, 7)
  assert.equal(
    api.parseOriginalEffectRule(seven + ' ' + Array.from({ length: 7 }, () => 'heal +1').join(' ')).basicSkills.length,
    7,
  )
  for (const name of ['st', 'heal', 'repair', 'resistfire', 'expertiseanatomical', 'maxhps'])
    assert.throws(() => api.parseOriginalEffectRule(Array.from({ length: 8 }, () => name + ' +1').join(' ')), invalid)
  assert.deepEqual(
    Object.values(api.parseOriginalEffectRule(' '.repeat(4096))).map(changes => changes.length),
    [0, 0, 0, 0, 0, 0],
  )
  assert.throws(() => api.parseOriginalEffectRule(' '.repeat(4097)), invalid)
  let conversions = 0
  assert.throws(
    () =>
      api.parseOriginalEffectRule({
        toString() {
          conversions++
          return 'st +1'
        },
      } as any),
    invalid,
  )
  assert.equal(conversions, 0)
})
test('native category3 resistances and category5 special changes fold independently with their own IDs', () => {
  const row = api.parseOriginalEffectRule(
    'resistfire +9 resistfire *2 resistfire /3 maxhps +7 maxhps +5% maxhps min 8 maxhps max 1000',
  )
  assert.equal(api.foldOriginalResourceEffects(60, 1, [{ cause: 3, changes: row.resistances }]), 49)
  assert.equal(api.foldOriginalResourceEffects(20, 0, [{ cause: 3, changes: row.special }]), 28)
  assert.equal(
    api.foldOriginalResourceEffects(20, 1, [{ cause: 3, changes: row.special }]),
    20,
    'maxhps ID0 does not change maxfatigue ID1',
  )
})
test('special critical hit ID3 and critical fail ID5 fold independently from category family numbers and stats', () => {
  const row = api.parseOriginalEffectRule('crithitchance +5 crithitchance *2 critfailchance -3')
  assert.deepEqual(row.special, [
    { id: 3, operator: 0, value: 5 },
    { id: 3, operator: 1, value: 2 },
    { id: 5, operator: 0, value: -3 },
  ])
  assert.equal(api.foldOriginalResourceEffects(10, 3, [{ cause: 3, changes: row.special }]), 25)
  assert.equal(api.foldOriginalResourceEffects(10, 5, [{ cause: 3, changes: row.special }]), 7)
  assert.equal(api.foldOriginalResourceEffects(10, 3, [{ cause: 3, changes: row.stats }]), 10)
})
