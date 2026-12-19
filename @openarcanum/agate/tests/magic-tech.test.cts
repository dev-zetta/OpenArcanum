// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export * from './shared/character/MagicTech';
    export * from './shared/character/MagicTechRules'; export {creationMagicTechPoints} from './shared/character/CharacterCreation';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'magic-tech-tests.ts',
      loader: 'ts',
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

test('native aptitude truncates the combined numerator before sector adjustment and clamps effective points', () => {
  const aptitude = api.originalMagicTechAptitude
  assert.deepEqual(
    [
      [0, 0, 0],
      [0, 1, 0],
      [0, 9, 0],
      [0, 10, 0],
      [3, 1, 0],
      [1, 1, 0],
      [210, 0, 0],
      [0, 210, 0],
      [0, 1, 10],
    ].map(([magic, tech, sector]) => aptitude(magic, tech, sector)),
    [0, -5, -49, -55, 9, 0, 100, -100, 5],
  )
  // A signed32 sector addition wraps before the native final clamp.
  assert.equal(aptitude(1, 0, 2147483647), -100)
  for (const value of [-1, 211, 1.5, NaN, Infinity]) {
    assert.throws(() => aptitude(value, 0, 0))
    assert.throws(() => aptitude(0, value, 0))
  }
  for (const sector of [2147483648, -2147483649, NaN, 0.5]) assert.throws(() => aptitude(0, 0, sector))
})

test('original item effectiveness preserves complexity sign, zero bypass and noncritter identity', () => {
  const power = api.originalItemEffectivePower,
    effectiveness = api.originalItemEffectiveness
  assert.deepEqual(
    [
      [-65, -100],
      [-65, 0],
      [-65, 100],
      [50, -100],
      [50, -49],
      [50, -5],
      [50, 0],
      [50, 100],
    ].map(([complexity, aptitude]) => [power(complexity, aptitude), effectiveness(complexity, aptitude)]),
    [
      [-65, 100],
      [-32, 49],
      [0, 0],
      [0, 0],
      [0, 0],
      [22, 44],
      [25, 50],
      [50, 100],
    ],
  )
  assert.equal(effectiveness(0, null), 100)
  assert.equal(power(-65, null), -65)
  assert.equal(effectiveness(-65, null), 100)
  assert.equal(power(2147483647, 1), 0, 'addition uses signed32 overflow')
})

test('SCR91 implements literal signed multiplication and +50 rather than generic floating rounding', () => {
  const adjust = api.originalAdjustedItemPower
  assert.deepEqual(
    [
      [20, 50],
      [30, 50],
      [80, 50],
      [20, 44],
      [20, 0],
      [-1, 50],
      [-3, 50],
      [2147483647, 100],
      [-2147483648, 100],
    ].map(([value, effectiveness]) => adjust(value, effectiveness)),
    [10, 15, 40, 9, 0, 0, -1, 0, 0],
  )
  assert.equal(Object.is(adjust(-1, 50), -0), false)
  for (const value of [2147483648, -2147483649, NaN, 0.1]) assert.throws(() => adjust(value, 100))
})

const profile = () => ({
  format: 'openarcanum-magic-tech',
  version: 1,
  profile: 'original-aptitude-no-spells-v1',
  player: { id: '0', sourcePath: '16086.json', magicPoints: 0 },
  npcs: [{ id: 'Owned/Npc/partner.json', effectiveMagicPoints: 0, effectiveTechnologyPoints: 0 }],
  sectors: [{ mapId: 'Owned', x: 0, y: 0, adjustment: 0 }],
})
test('world inputs are detached immutable declarations with genuine parser admission', () => {
  const raw = profile(),
    parsed = api.parseMagicTechRules(raw)
  api.assertMagicTechRules(parsed)
  assert.equal(
    Object.isFrozen(parsed) &&
      Object.isFrozen(parsed.player) &&
      Object.isFrozen(parsed.npcs[0]) &&
      Object.isFrozen(parsed.sectors[0]),
    true,
  )
  raw.npcs[0]!.effectiveMagicPoints = 100
  raw.sectors[0]!.adjustment = 99
  assert.equal(parsed.npcs[0].effectiveMagicPoints, 0)
  assert.equal(parsed.sectors[0].adjustment, 0)
  assert.throws(() => api.assertMagicTechRules({ ...parsed }))
  assert.equal(api.parseMagicTechRules(null), null)
})

test('profiles reject duplicate identities, absent sectors, hidden fields and accessors without evaluating them', () => {
  let reads = 0
  const accessor = profile()
  Object.defineProperty(accessor.player, 'magicPoints', {
    get() {
      reads++
      return 0
    },
  })
  for (const invalid of [
    accessor,
    { ...profile(), hidden: 1 },
    { ...profile(), sectors: [] },
    { ...profile(), npcs: [profile().npcs[0], profile().npcs[0]] },
    { ...profile(), sectors: [profile().sectors[0], profile().sectors[0]] },
    { ...profile(), player: { ...profile().player, magicPoints: 1 } },
    { ...profile(), player: { ...profile().player, sourcePath: '../pc.json' } },
    { ...profile(), npcs: [{ ...profile().npcs[0], effectiveTechnologyPoints: 211 }] },
  ])
    assert.throws(() => api.parseMagicTechRules(invalid))
  assert.equal(reads, 0)
})
