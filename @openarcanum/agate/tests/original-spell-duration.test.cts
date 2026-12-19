// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
let duration: typeof import('../src/server/authority/OriginalSpellDuration').originalFixedTechnologyDurationMilliseconds,
  plan: typeof import('../src/server/authority/OriginalSpellDuration').planOriginalFixedTechnologyDuration,
  deadline: typeof import('../src/server/authority/OriginalSpellDuration').originalSpellScheduledDeadline,
  interruptedAction: typeof import('../src/server/authority/OriginalSpellDuration').originalSpellInterruptedAction
before(async () => {
  const { build } = await import('esbuild'),
    Module = require('node:module') as any
  const built = await build({
    stdin: {
      contents: "export * from './@openarcanum/agate/src/server/authority/OriginalSpellDuration'",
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
  duration = compiled.exports.originalFixedTechnologyDurationMilliseconds
  plan = compiled.exports.planOriginalFixedTechnologyDuration
  deadline = compiled.exports.originalSpellScheduledDeadline
  interruptedAction = compiled.exports.originalSpellInterruptedAction
})
test('Invigorator fixed period60 uses480000 game milliseconds and ordinary aptitude differences do not shorten it', () => {
  for (const parent of [-100, 0, 100, null])
    for (const target of [-100, 0, 100, null]) assert.equal(duration(60, parent, target), 480000)
  assert.equal(duration(0, 0, 0), null)
  assert.equal(duration(1, null, null), 8000)
})
test('fixed-duration plans mark End and unresistable before publishing event5/1', () => {
  const before = {
      runId: 17,
      action: 0 as const,
      flags: 5,
      triggerCounter: 0,
      period: 60,
      parentAptitude: 0,
      targetAptitude: 0,
    },
    after = plan(before)!
  assert.deepEqual(after, {
    action: 2,
    flags: 21,
    triggerCounter: 0,
    delayMilliseconds: 480000,
    event: { type: 5, runId: 17, mode: 1 },
  })
  assert.equal(before.action, 0)
  assert.equal(before.flags, 5)
  assert.equal(Object.isFrozen(after), true)
  assert.equal(Object.isFrozen(after.event), true)
  assert.deepEqual(Object.keys(after.event).sort(), ['mode', 'runId', 'type'])
})
test('positive trigger counters decrement without prematurely setting End; negative counters take End', () => {
  const input = {
    runId: 0,
    action: 3 as const,
    flags: 4,
    triggerCounter: 2,
    period: 60,
    parentAptitude: null,
    targetAptitude: null,
  }
  assert.deepEqual(plan(input), {
    action: 3,
    flags: 4,
    triggerCounter: 1,
    delayMilliseconds: 480000,
    event: { type: 5, runId: 0, mode: 1 },
  })
  assert.equal(plan({ ...input, triggerCounter: 1 })!.action, 3)
  assert.equal(plan({ ...input, triggerCounter: -1 })!.action, 2)
  assert.equal(plan({ ...input, period: 0 }), null)
})
test('native duration DWORD arithmetic matches independent BigInt calculations at signed overflow boundaries', () => {
  const native = (period: number, parent: number, target: number) => {
    if (period === 0) return null
    let value = BigInt.asUintN(32, BigInt(period) * 1000n)
    const difference = BigInt.asIntN(
      32,
      parent > target ? BigInt(parent) - BigInt(target) : BigInt(target) - BigInt(parent),
    )
    if (value !== 0n && difference < 0n) {
      const denominator = BigInt.asUintN(32, difference + 100n)
      if (denominator === 0n) throw Error('DIV')
      value = BigInt.asUintN(32, value * 100n) / denominator
    }
    return Number(BigInt.asUintN(32, value * 8n))
  }
  for (const period of [-2147483648, -1, 0, 1, 60, 536870912, 2147483647])
    for (const parent of [-2147483648, -100, 0, 100, 2147483647])
      for (const target of [-2147483549, -1, 0, 2147483647]) {
        let expected: number | null
        try {
          expected = native(period, parent, target)
        } catch {
          assert.throws(() => duration(period, parent, target), /DIV/)
          continue
        }
        assert.equal(duration(period, parent, target), expected, JSON.stringify({ period, parent, target }))
      }
})
test('native unsigned division faults are retained rather than clamped or normalized', () => {
  assert.throws(() => duration(60, 2147483647, -2147483549), /DIV by zero/)
  assert.equal(duration(536870912, 2147483647, -2147483549), 0)
})
test('invalid native words, run slots, action paths and already-unresistable plans are refused', () => {
  for (const value of [NaN, Infinity, 1.5, 2147483648, -2147483649])
    assert.throws(() => duration(value, 0, 0), /signed32/)
  assert.throws(() => duration(60, Infinity, 0), /signed32/)
  const good = {
    runId: 0,
    action: 0 as const,
    flags: 1,
    triggerCounter: 0,
    period: 60,
    parentAptitude: 0,
    targetAptitude: 0,
  }
  for (const patch of [
    { runId: -1 },
    { runId: 512 },
    { action: 2 },
    { flags: -1 },
    { flags: 4294967296 },
    { flags: 17 },
    { triggerCounter: NaN },
  ])
    assert.throws(() => plan({ ...good, ...patch } as any))
})
test('run+148 receives the queued deadline from the current game clock rather than supplying a base', () => {
  const now = { days: 7, milliseconds: 54000000 }
  assert.deepEqual(deadline(now, 480000), { days: 7, milliseconds: 54480000 })
  assert.deepEqual(deadline(now, 0), now)
  assert.deepEqual(now, { days: 7, milliseconds: 54000000 })
  assert.deepEqual(deadline({ days: 7, milliseconds: 86000000 }, 400000), { days: 7, milliseconds: 86400000 })
  assert.deepEqual(deadline({ days: 7, milliseconds: 86000000 }, 400001), { days: 8, milliseconds: 1 })
})
test('deadline DWORD wrapping agrees with an independent BigInt calculation', () => {
  for (const days of [0, 1, 4294967295])
    for (const milliseconds of [0, 54000000, 86400000, 4294967295])
      for (const delta of [0, 1, 480000, 4294967295]) {
        const sum = BigInt.asUintN(32, BigInt(milliseconds) + BigInt(delta)),
          carry = sum > 86400000n ? sum / 86400000n : 0n,
          expected = {
            days: Number(BigInt.asUintN(32, BigInt(days) + carry)),
            milliseconds: Number(carry ? sum % 86400000n : sum),
          }
        assert.deepEqual(deadline({ days, milliseconds }, delta), expected)
      }
})
test('deadline inputs refuse getters proxies extra fields and invalid words without consulting suppliers', () => {
  let calls = 0
  const get = Object.defineProperty({ days: 0 }, 'milliseconds', {
    get() {
      calls++
      return 1
    },
    enumerable: true,
  })
  for (const value of [
    get,
    { days: 0, milliseconds: -1 },
    { days: 0, milliseconds: 1, extra: 0 },
    new Proxy(
      { days: 0, milliseconds: 1 },
      {
        get() {
          calls++
          throw Error('supplier')
        },
      },
    ),
  ])
    assert.throws(() => deadline(value as any, 480000))
  assert.throws(() => deadline({ days: 0, milliseconds: 0 }, -1))
  assert.equal(calls, 0)
})
test('processed Begin interruption selects empty EndCallback while Maintain reaches real End', () => {
  assert.equal(interruptedAction(0, 4, 2), 4)
  assert.equal(interruptedAction(1, 4, 2), 2)
  assert.equal(interruptedAction(0, 2, 0), 3)
  assert.equal(interruptedAction(1, 2, 0), 3)
  assert.equal(interruptedAction(0, 0, 0), 2)
  assert.equal(interruptedAction(3, 4, 2), 4)
  assert.throws(() => interruptedAction(0, -1, 2))
  assert.throws(() => interruptedAction(0, 4, NaN))
})
