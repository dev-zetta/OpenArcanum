// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(r: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    b = await build({
      stdin: {
        contents: "export * from './@openarcanum/agate/src/server/combat/OriginalSourceAptitude'",
        resolveDir: root,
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
  m._compile(b.outputFiles[0]!.text, m.filename)
  api = m.exports
})
const terms = (magic = 0, tech = 0, effects: any[] = []) => ({
  profile: 'original-source-aptitude-terms-v1',
  magicPoints: magic,
  technologyPoints: tech,
  race: 0,
  background: 0,
  effects,
})
test('Source aptitude folds native point slots before sector and final aptitude effects with signed truncation', () => {
  const t = terms(1, 0, [
    {
      cause: 2,
      changes: [
        { id: 23, operator: 0, value: 1 },
        { id: 22, operator: 1, value: 2 },
        { id: 16, operator: 0, value: 4 },
      ],
    },
  ])
  let calls = 0
  assert.equal(
    api.evaluateOriginalSourceAptitude(t, () => {
      calls++
      return 3
    }),
    11,
  )
  assert.equal(calls, 1)
  assert.equal(
    api.evaluateOriginalSourceAptitude(terms(1, 1), () => 0),
    0,
    'native signed division has no negative zero',
  )
})
test('Source aptitude applies native point bounds and final effect bounds without treating sector metadata as neutral', () => {
  for (const [magic, tech, sector, expected] of [
    [0, 0, 37, 37],
    [210, 0, 0, 100],
    [0, 210, 0, -100],
    [-20, -10, 13, 13],
    [999, 0, -1000, 50],
  ] as const)
    assert.equal(
      api.evaluateOriginalSourceAptitude(terms(magic, tech), () => sector),
      expected,
    )
  assert.equal(
    api.evaluateOriginalSourceAptitude(
      terms(0, 0, [{ cause: 0, changes: [{ id: 16, operator: 0, value: 300 }] }]),
      () => -250,
    ),
    50,
  )
  const overflow = terms()
  assert.equal(
    api.evaluateOriginalSourceAptitude(overflow, () => 2147483647),
    100,
  )
  assert.throws(
    () =>
      api.evaluateOriginalSourceAptitude(terms(), () => {
        throw Error('missing captured sector')
      }),
    /missing captured sector/,
  )
})
test('Source aptitude refuses unsupported background race and unknown scalar terms instead of inventing values', () => {
  for (const change of [
    (t: any) => (t.background = 62),
    (t: any) => (t.race = 11),
    (t: any) => (t.magicPoints = undefined),
    (t: any) => (t.technologyPoints = NaN),
  ]) {
    const t = terms()
    change(t)
    assert.throws(() => api.evaluateOriginalSourceAptitude(t, () => 0))
  }
})
