// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
let heal: typeof import('../src/shared/character/OriginalCritterFatigueHealing').planOriginalCritterFatigueHealing
before(async () => {
  const { build } = await import('esbuild'),
    Module = require('node:module') as any
  const built = await build({
    stdin: {
      contents: "export * from './@openarcanum/agate/src/shared/character/OriginalCritterFatigueHealing'",
      resolveDir: process.cwd(),
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(process.cwd())
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  heal = compiled.exports.planOriginalCritterFatigueHealing
})
test('native fatigue healing subtracts damage with signed32 wrap and retains queue requests', () => {
  const partial = heal({ damage: 28, healing: 25, maximum: 75 })
  assert.equal(partial.damageAfter, 3)
  assert.equal(partial.currentBefore, 47)
  assert.equal(partial.currentAfter, 72)
  assert.equal(partial.requestRecovery, true)
  assert.equal(partial.wakeRequired, false)
  const full = heal({ damage: 25, healing: 25, maximum: 75 })
  assert.equal(full.damageAfter, 0)
  assert.equal(full.currentAfter, 75)
  assert.equal(full.requestRecovery, false)
  assert.equal(full.writeRequired, true)
  assert.equal(Object.isFrozen(full), true)
})
test('native wake test follows current fatigue crossing zero rather than full healing', () => {
  assert.equal(heal({ damage: 80, healing: 6, maximum: 75 }).wakeRequired, true)
  assert.equal(heal({ damage: 80, healing: 5, maximum: 75 }).wakeRequired, false)
  assert.equal(heal({ damage: 80, healing: 1, maximum: 75 }).wakeRequired, false)
})
test('native nonpositive healing and zero damage skip setters including queue and wake', () => {
  for (const input of [
    { damage: 3, healing: 0, maximum: 50 },
    { damage: 3, healing: -4, maximum: 50 },
    { damage: 0, healing: 25, maximum: 50 },
  ]) {
    const p = heal(input)
    assert.equal(p.writeRequired, false)
    assert.equal(p.damageAfter, input.damage)
    assert.equal(p.requestRecovery, false)
    assert.equal(p.wakeRequired, false)
  }
})
test('fatigue arithmetic matches an independent BigInt model at signed32 boundaries', () => {
  const values = [-2147483648, -2147483647, -100, -1, 0, 1, 25, 2147483646, 2147483647]
  for (const damage of values)
    for (const healing of values)
      for (const maximum of [1, 50, 2147483647]) {
        const p = heal({ damage, healing, maximum }),
          writes = healing > 0 && damage !== 0,
          sub = writes ? Number(BigInt.asIntN(32, BigInt(damage) - BigInt(healing))) : null,
          after = sub === null ? damage : Math.max(0, sub),
          beforeCurrent = Number(BigInt.asIntN(32, BigInt(maximum) - BigInt(damage))),
          afterCurrent = Number(BigInt.asIntN(32, BigInt(maximum) - BigInt(after)))
        assert.equal(p.damageAfter, after)
        assert.equal(p.currentBefore, beforeCurrent)
        assert.equal(p.currentAfter, afterCurrent)
        assert.equal(p.wakeRequired, writes && beforeCurrent <= 0 && afterCurrent > 0)
      }
})
test('fatigue planner refuses accessor proxy extra and invalid words before evaluating suppliers', () => {
  let calls = 0
  for (const input of [
    { damage: 1, healing: 1, maximum: 50, extra: 0 },
    { damage: 1, healing: 1, maximum: NaN },
    { damage: 1, healing: 1, maximum: 2147483648 },
    Object.defineProperty({ healing: 1, maximum: 50 }, 'damage', {
      get() {
        calls++
        return 1
      },
      enumerable: true,
    }),
    new Proxy(
      { damage: 1, healing: 1, maximum: 50 },
      {
        get() {
          calls++
          throw Error('supplier')
        },
      },
    ),
  ])
    assert.throws(() => heal(input as any))
  assert.equal(calls, 0)
})
