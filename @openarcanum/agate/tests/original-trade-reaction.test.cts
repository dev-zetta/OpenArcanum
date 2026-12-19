// SPDX-License-Identifier: GPL-3.0-or-later
// Owned purchase/reaction state; no supplied game payloads.
import type * as Trade from '../dist-types/server/trade/OriginalTradeReaction'
import type { ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let trade: typeof Trade, Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export * as trade from './server/trade/OriginalTradeReaction';export {default as Engine} from './shared/scripting/ScriptEngine';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-trade-reaction.ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  ;({ trade, Engine } = compiled.exports)
})

function fixture(reaction = 101) {
  const calls: unknown[] = []
  const host: Trade.OriginalTradeReactionHost = {
    guard: action => action(),
    effectiveReaction(npcId, pcId) {
      calls.push(['read', npcId, pcId])
      return reaction
    },
    adjust(npcId, pcId, delta) {
      calls.push(['adjust', npcId, pcId, delta])
    },
  }
  return { host, calls }
}
const request = (profit: number): Trade.OriginalTradeReactionRequest => ({ npcId: 'merchant', pcId: 'buyer', profit })
function engine() {
  return new Engine({
    host: {
      getObject: () => null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
    },
    resolver: { contentIdentity: 'owned-trade-reaction', resolve: () => undefined },
  })
}

test('negative profit keeps source division, zero-quotient discontinuity and loss clamp', () => {
  const cases = [
    [-1, -2],
    [-99, -2],
    [-100, -1],
    [-199, -1],
    [-200, -2],
    [-2999, -29],
    [-3000, -30],
    [-3100, -30],
    [-2147483648, -30],
  ]
  for (const [profit, expected] of cases)
    assert.equal(trade.originalTradeReactionDelta(profit!), expected, `profit ${profit}`)
})

test('small nonnegative profit requests no adjustment or reaction facts', () => {
  for (const profit of [0, -0, 1, 49, 50]) {
    const f = fixture()
    f.host.effectiveReaction = () => {
      throw new Error('source branch must not read reaction')
    }
    f.host.adjust = () => {
      throw new Error('source branch must not adjust')
    }
    const result = trade.stageOriginalTradeReaction(f.host, request(profit))
    assert.deepEqual(result, { delta: 0 })
    assert.ok(Object.isFrozen(result))
    assert.deepEqual(f.calls, [])
    assert.equal(trade.originalTradeReactionDelta(profit), 0)
  }
})

test('positive benefit requires native category0 at reaction101, not neutral or favorable100', () => {
  for (const reaction of [-2147483648, 0, 1, 20, 21, 40, 41, 60, 61, 80, 81, 100]) {
    const f = fixture(reaction)
    assert.deepEqual(trade.stageOriginalTradeReaction(f.host, request(1000)), { delta: 0 })
    assert.deepEqual(f.calls, [['read', 'merchant', 'buyer']])
  }
  assert.equal(trade.originalTradeReactionDelta(1000, 101), 15)
  assert.equal(trade.originalTradeReactionDelta(1000, 2147483647), 15)
})

test('positive profit preserves piecewise thresholds including999 to1000 jump', () => {
  const cases = [
    [51, 1],
    [79, 1],
    [80, 2],
    [119, 2],
    [120, 3],
    [159, 3],
    [160, 4],
    [199, 4],
    [200, 5],
    [299, 5],
    [300, 6],
    [899, 11],
    [900, 12],
    [999, 12],
    [1000, 15],
    [2147483647, 15],
  ]
  for (const [profit, expected] of cases)
    assert.equal(trade.originalTradeReactionDelta(profit!, 101), expected, `profit ${profit}`)
})

test('numeric facts reject malformed or overflowing signed inputs only when the source branch reads them', () => {
  const invalid = [NaN, Infinity, -Infinity, 0.5, -0.5, 2147483648, -2147483649, '51', null, undefined]
  for (const value of invalid) {
    assert.throws(() => trade.originalTradeReactionDelta(value as number), /profit must be a signed int32/)
    assert.throws(
      () => trade.originalTradeReactionDelta(51, value as number),
      /effective reaction must be a signed int32/,
    )
  }
  assert.equal(trade.originalTradeReactionDelta(-10, NaN), -2)
  assert.equal(trade.originalTradeReactionDelta(50, NaN), 0)
})

test('negative profit reads no reaction and always delegates the penalty to the actual reaction service', () => {
  const f = fixture()
  f.host.effectiveReaction = () => {
    throw new Error('negative profit must not read reaction')
  }
  assert.deepEqual(trade.stageOriginalTradeReaction(f.host, request(-100)), { delta: -1 })
  assert.deepEqual(f.calls, [['adjust', 'merchant', 'buyer', -1]])
})

test('positive adjustment reads current candidate reaction and reports a request even if the host suppresses it', () => {
  const f = fixture(33)
  let current = 33,
    unchanged = 10
  f.host.effectiveReaction = (npc, pc) => {
    f.calls.push(['read', npc, pc])
    return current
  }
  f.host.adjust = (npc, pc, delta) => {
    f.calls.push(['suppressed', npc, pc, delta]) /* Reviewed downstream rule can suppress it. */
  }
  current = 101 // A preceding purchase stage changed the same candidate facts.
  assert.deepEqual(trade.stageOriginalTradeReaction(f.host, request(200)), { delta: 5 })
  assert.equal(unchanged, 10)
  assert.deepEqual(f.calls, [
    ['read', 'merchant', 'buyer'],
    ['suppressed', 'merchant', 'buyer', 5],
  ])
})

test('actual ScriptEngine stages purchase and reaction together and restores exact references on a later failure', () => {
  const script = engine(),
    before = { coins: 30, reaction: 101 },
    calls: unknown[] = []
  let live = before
  function prepare(lateFault = false) {
    return script.prepareDraft(draft => {
      const candidate = { ...live, coins: 20 }
      draft.enlist({
        apply() {
          assert.strictEqual(live, before)
          live = candidate
        },
        rollback() {
          live = before
        },
      })
      trade.stageOriginalTradeReaction(
        {
          guard: action => draft.guard(action),
          effectiveReaction(npc, pc) {
            calls.push(['read', npc, pc, candidate.coins])
            return candidate.reaction
          },
          adjust(npc, pc, delta) {
            calls.push(['adjust', npc, pc, delta])
            candidate.reaction += delta
          },
        },
        request(200),
      )
      if (lateFault)
        draft.enlist({
          apply() {
            throw new Error('later purchase participant failed')
          },
          rollback() {},
        })
    })
  }
  const prepared = prepare()
  assert.strictEqual(live, before)
  assert.deepEqual(calls, [
    ['read', 'merchant', 'buyer', 20],
    ['adjust', 'merchant', 'buyer', 5],
  ])
  prepared.commit()
  assert.deepEqual(live, { coins: 20, reaction: 106 })
  prepared.rollback()
  assert.strictEqual(live, before)
  const failing = prepare(true)
  assert.throws(() => failing.commit(), /later purchase participant failed/)
  assert.strictEqual(live, before)
  assert.deepEqual(live, { coins: 30, reaction: 101 })
})

test('caught numeric and host callback faults poison earlier purchase stages in the actual ScriptEngine', () => {
  const corruptions: ((host: Trade.OriginalTradeReactionHost, candidate: { paid: number; effects: number }) => void)[] =
    [
      host => {
        host.effectiveReaction = () => NaN
      },
      host => {
        host.effectiveReaction = () => {
          throw new Error('reaction read fault')
        }
      },
      (host, candidate) => {
        host.adjust = () => {
          candidate.effects++
          throw new Error('reaction write fault')
        }
      },
      (host, candidate) => {
        host.adjust = (() => {
          candidate.effects++
          return { applied: true }
        }) as unknown as typeof host.adjust
      },
    ]
  for (const corrupt of corruptions) {
    const script = engine(),
      before = { paid: 0, effects: 0 }
    let live = before
    assert.throws(
      () =>
        script.prepareDraft(draft => {
          const candidate = { paid: 10, effects: 0 },
            f = fixture()
          draft.enlist({
            apply() {
              live = candidate
            },
            rollback() {
              live = before
            },
          })
          f.host.guard = action => draft.guard(action)
          corrupt(f.host, candidate)
          try {
            trade.stageOriginalTradeReaction(f.host, request(200))
          } catch {
            /* Editable driver suppresses the immediate fault. */
          }
        }),
      /signed int32|reaction read fault|reaction write fault|synchronously/,
    )
    assert.strictEqual(live, before)
    assert.deepEqual(live, { paid: 0, effects: 0 })
  }
  const script = engine()
  assert.throws(
    () =>
      script.prepareDraft(draft => {
        const f = fixture()
        f.host.guard = action => draft.guard(action)
        try {
          trade.stageOriginalTradeReaction(f.host, request(2147483648))
        } catch {
          /* Must remain poisoned. */
        }
      }),
    /profit must be a signed int32/,
  )
})

test('asynchronous read/write callbacks reject synchronously and consume later rejection without committing', async () => {
  for (const key of ['effectiveReaction', 'adjust'] as const) {
    for (const rejected of [false, true]) {
      const script = engine(),
        before = { paid: 0 }
      let live = before
      assert.throws(
        () =>
          script.prepareDraft(draft => {
            const candidate = { paid: 10 },
              f = fixture()
            f.host.guard = action => draft.guard(action)
            draft.enlist({
              apply() {
                live = candidate
              },
              rollback() {
                live = before
              },
            })
            const callback = () =>
              rejected ? Promise.reject(new Error('later rejected capability')) : Promise.resolve(101)
            if (key === 'effectiveReaction')
              f.host.effectiveReaction = callback as unknown as typeof f.host.effectiveReaction
            else f.host.adjust = callback as unknown as typeof f.host.adjust
            try {
              trade.stageOriginalTradeReaction(f.host, request(200))
            } catch {
              /* Poison survives a caught host failure. */
            }
          }),
        /host capabilities must finish synchronously/,
      )
      assert.strictEqual(live, before)
    }
  }
  await new Promise<void>(resolve => setImmediate(resolve))
})

test('invalid requests require a guard and retained identities, and expired hosts run no callbacks', () => {
  const f = fixture()
  assert.throws(
    () =>
      trade.stageOriginalTradeReaction(
        { ...f.host, guard: undefined } as unknown as Trade.OriginalTradeReactionHost,
        request(0),
      ),
    /draft fault guard/,
  )
  for (const value of [
    null,
    [],
    { npcId: '', pcId: 'buyer', profit: 200 },
    { npcId: 'merchant', pcId: 'buyer\n', profit: 200 },
    { npcId: 'merchant', pcId: 'x'.repeat(257), profit: 200 },
  ]) {
    assert.throws(
      () => trade.stageOriginalTradeReaction(f.host, value as Trade.OriginalTradeReactionRequest),
      /invalid request|retained NPC\/PC identity/,
    )
  }
  const script = engine()
  let retained: Trade.OriginalTradeReactionHost | undefined,
    callbackRan = false
  const prepared = script.prepareDraft((draft: ScriptTransactionDraft) => {
    retained = {
      guard: action => draft.guard(action),
      effectiveReaction() {
        callbackRan = true
        return 101
      },
      adjust() {
        callbackRan = true
      },
    }
  })
  assert.throws(() => trade.stageOriginalTradeReaction(retained!, request(200)), /no longer active/)
  assert.equal(callbackRan, false)
  prepared.commit()
})
