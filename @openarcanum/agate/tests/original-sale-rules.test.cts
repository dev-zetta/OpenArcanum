// SPDX-License-Identifier: GPL-3.0-or-later
// Owned numeric fixtures for the primary PC-seller arithmetic branch.
import type { OriginalPcSellQuoteFacts } from '../src/server/trade/OriginalBarterRules'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let quote: typeof import('../src/server/trade/OriginalBarterRules')['originalPcSellQuote']
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents:
        "export {originalPcSellQuote as quote} from './@openarcanum/agate/src/server/trade/OriginalBarterRules';",
      resolveDir: root,
      sourcefile: 'owned-original-sale-rules.ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  ;({ quote } = compiled.exports)
})
function facts(change: Partial<OriginalPcSellQuoteFacts> = {}): OriginalPcSellQuoteFacts {
  return {
    item: { type: 9, magicTechComplexity: 0, itemFlags: 0, worth: 10, inventoryLocation: 17 },
    sellerHaggleEffectiveness: 10,
    retailPriceMultiplier: 90,
    currentHp: 1,
    maxHp: 1,
    ...change,
  }
}
function item(worth: number, extra: Partial<OriginalPcSellQuoteFacts['item']> = {}) {
  return { ...facts().item, worth, ...extra }
}
const arithmetic = (error: unknown) =>
  !!error && typeof error === 'object' && Reflect.get(error, 'code') === 'UNSUPPORTED_BARTER_ARITHMETIC'

test('PC-seller quote uses seller Haggle and dealer retail without a reaction-price factor', () => {
  assert.equal(quote(facts()), 5, 'worth10/Haggle10/retail90/full item HP gives5 before any merchant-cash clamp')
  const sale = facts()
  Object.defineProperty(sale, 'effectiveReaction', {
    get() {
      throw Error('PC-seller quote must never read a reaction-price input')
    },
  })
  assert.equal(quote(sale), 5)
  assert.equal(quote(facts({ retailPriceMultiplier: 100 })), 5)
  assert.equal(quote(facts({ retailPriceMultiplier: -1 })), 5, 'retail reduction runs only above100')
  assert.equal(quote(facts({ sellerHaggleEffectiveness: 95 })), 9)
  assert.equal(quote(facts({ item: item(25), sellerHaggleEffectiveness: 11 })), 13)
  assert.equal(
    quote(facts({ item: item(25), sellerHaggleEffectiveness: 12 })),
    14,
    'native halves odd effectiveness before worth multiplication',
  )
})
test('sale retail reduction truncates negative eighths then adjusted worth before Haggle', () => {
  for (const [retail, expected] of [
    [100, 55],
    [101, 55],
    [102, 55],
    [103, 54],
    [200, 34],
    [369, 0],
    [370, 0],
  ])
    assert.equal(quote(facts({ item: item(100), retailPriceMultiplier: retail })), expected, 'retail=' + retail)
  assert.equal(
    quote(facts({ item: item(11), retailPriceMultiplier: 103, sellerHaggleEffectiveness: 95 })),
    9,
    'native first truncates99% of11 to10; combining the fractions incorrectly yields10',
  )
  const zero = quote(facts({ item: item(1), retailPriceMultiplier: 370 }))
  assert.equal(zero, 0)
  assert.equal(Object.is(zero, -0), false, 'signed truncation does not leak JS negative zero')
})
test('sale worth follows identification while raw-zero eligibility stays a separate source gate', () => {
  assert.equal(
    quote(facts({ item: item(10, { magicTechComplexity: 1 }) })),
    165,
    'unidentified worth300 replaces raw worth',
  )
  assert.equal(quote(facts({ item: item(10, { magicTechComplexity: 1, itemFlags: 1 }) })), 5)
  assert.equal(
    quote(facts({ item: item(10, { magicTechComplexity: 1, itemFlags: -2147483647 }) })),
    5,
    'signed bit31 plus Identified remains identified',
  )
  assert.equal(quote(facts({ item: item(-7) })), 2, 'identified quote worth has native minimum2')
  assert.equal(
    quote(facts({ item: item(0) })),
    2,
    'arithmetic alone does not run the separate raw-worth0 acceptance gate',
  )
  assert.equal(quote(facts({ item: item(10, { type: 8 }) })), 0, 'ordinary Gold cannot be sold by this branch')
})
test('damaged item scaling runs before the native negative and one-price adjustments', () => {
  assert.equal(quote(facts({ item: item(100), currentHp: 2, maxHp: 3 })), 36)
  assert.equal(quote(facts({ item: item(100), currentHp: 5, maxHp: 3 })), 55, 'current>=max does not scale')
  assert.equal(
    quote(facts({ item: item(2), sellerHaggleEffectiveness: 0 })),
    2,
    'pre-HP price1 becomes2 only at the final gate',
  )
  assert.equal(
    quote(facts({ item: item(2), sellerHaggleEffectiveness: 0, currentHp: 1, maxHp: 2 })),
    0,
    'scaling pre-minimum price1 byhalf yields0, not2',
  )
  assert.equal(quote(facts({ item: item(100), currentHp: -1, maxHp: 1 })), 0)
  assert.equal(
    quote(facts({ currentHp: 0, maxHp: 0 })),
    5,
    'native no-clamp HP branch skips division when current==max',
  )
  assert.equal(
    quote(facts({ currentHp: -2, maxHp: -1 })),
    10,
    'pure arithmetic preserves signed source HP inputs; authority admission remains separate',
  )
  assert.throws(
    () => quote(facts({ currentHp: -1, maxHp: 0 })),
    arithmetic,
    'native division-by-zero path is a controlled modern rejection',
  )
})
test('sale arithmetic rejects overflowing native intermediates rather than wrapping a payout', () => {
  assert.throws(
    () => quote(facts({ retailPriceMultiplier: 0x7fffffff })),
    arithmetic,
    'threefold retail subtraction overflows',
  )
  assert.throws(
    () => quote(facts({ item: item(0x7fffffff), retailPriceMultiplier: 103 })),
    arithmetic,
    'retail adjusted-worth multiplication overflows',
  )
  assert.throws(
    () => quote(facts({ item: item(0x7fffffff), retailPriceMultiplier: 90 })),
    arithmetic,
    'Haggle-worth multiplication overflows',
  )
  assert.throws(
    () => quote(facts({ item: item(100), currentHp: 0x7ffffffe, maxHp: 0x7fffffff })),
    arithmetic,
    'damaged current-HP multiplication overflows',
  )
  assert.throws(
    () => quote(facts({ item: item(2), sellerHaggleEffectiveness: 0, currentHp: -0x80000000, maxHp: -1 })),
    arithmetic,
    'native MIN_INT/-1 quotient is rejected',
  )
})
test('sell quote requires bounded native facts instead of defaulting missing fields', () => {
  for (const change of [
    { sellerHaggleEffectiveness: -1 },
    { sellerHaggleEffectiveness: 96 },
    { retailPriceMultiplier: NaN },
    { currentHp: undefined },
    { maxHp: 0x80000000 },
    { currentHp: 0.5 },
    { item: item(10, { type: 15 }) },
  ])
    assert.throws(
      () => quote(facts(change as Partial<OriginalPcSellQuoteFacts>)),
      error => !!error && typeof error === 'object' && Reflect.get(error, 'code') === 'INVALID_BARTER_FACTS',
    )
})
