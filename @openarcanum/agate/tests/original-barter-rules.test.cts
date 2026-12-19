// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalBarterItemFacts, OriginalPcBuyQuoteFacts } from '../dist-types/server/trade/OriginalBarterRules'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let rules: typeof import('../dist-types/server/trade/OriginalBarterRules')
before(async () => {
  const { build } = await import('esbuild')
  const root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents: "export * from './server/trade/OriginalBarterRules.ts';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'original-barter-rules-tests.ts',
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
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  rules = compiled.exports
})
// Owned numerical fixtures exercise the recovered rules, not retail content.
const item = (changes: Partial<OriginalBarterItemFacts> = {}): OriginalBarterItemFacts => ({
  type: 10,
  magicTechComplexity: 0,
  itemFlags: 0,
  worth: 11,
  inventoryLocation: 17,
  ...changes,
})
const quote = (changes: Partial<OriginalPcBuyQuoteFacts> = {}): OriginalPcBuyQuoteFacts => ({
  item: item(),
  buyerHaggleTraining: 0,
  buyerHaggleEffectiveness: 18,
  retailPriceMultiplier: 93,
  effectiveReaction: 53,
  ...changes,
})
const invalid = (action: () => unknown) =>
  assert.throws(
    action,
    (error: unknown) => error instanceof rules.OriginalBarterRulesError && error.code === 'INVALID_BARTER_FACTS',
  )
const overflow = (action: () => unknown) =>
  assert.throws(
    action,
    (error: unknown) =>
      error instanceof rules.OriginalBarterRulesError && error.code === 'UNSUPPORTED_BARTER_ARITHMETIC',
  )

test('identification uses signed complexity and only Identified bit, across the original item type interval', () => {
  for (const type of [5, 8, 14]) {
    assert.equal(rules.originalItemIsIdentified(item({ type, magicTechComplexity: -1 })), true)
    assert.equal(rules.originalItemIsIdentified(item({ type, magicTechComplexity: 0 })), true)
    assert.equal(rules.originalItemIsIdentified(item({ type, magicTechComplexity: 1, itemFlags: 0x180 })), false)
    assert.equal(rules.originalItemIsIdentified(item({ type, magicTechComplexity: 1, itemFlags: 0x181 })), true)
  }
  for (const type of [0, 4, 15, 17]) assert.equal(rules.originalItemIsIdentified(item({ type, itemFlags: 1 })), false)
  assert.equal(rules.originalItemIsIdentified(item({ magicTechComplexity: 1, itemFlags: -2147483647 })), true)
  assert.equal(rules.originalItemIsIdentified(item({ magicTechComplexity: 1, itemFlags: 0x80000001 })), true)
  assert.equal(rules.originalItemIsIdentified(null), false)
})
test('unidentified quote worth is 300 before the identified minimum of two', () => {
  assert.equal(rules.originalItemWorth(item({ magicTechComplexity: 1, worth: -5 })), 300)
  assert.equal(rules.originalItemWorth(null), 300)
  assert.equal(rules.originalItemWorth(item({ worth: -5 })), 2)
  assert.equal(rules.originalItemWorth(item({ worth: 1 })), 2)
  assert.equal(rules.originalItemWorth(item({ worth: 2 })), 2)
  assert.equal(rules.originalItemWorth(item({ magicTechComplexity: 1, itemFlags: 1, worth: 19 })), 19)
})
test('Haggle points and training come from independent original skill-word bit ranges', () => {
  assert.equal(rules.originalHaggleBase(67), 12)
  assert.equal(rules.originalHaggleTraining(67), 1)
  assert.equal(rules.originalHaggleBase(0xc0), 0)
  assert.equal(rules.originalHaggleTraining(0xc0), 3)
  assert.equal(rules.originalHaggleBase(-1), 252)
  assert.equal(rules.originalHaggleTraining(-1), 3)
  assert.equal(rules.originalHaggleBase(0x10003), 12)
  assert.equal(rules.originalHaggleTraining(0x10003), 0)
})
test('effect-adjusted Haggle is clamped before the exact Willpower cap table is applied', () => {
  const expected = [3, 3, 3, 3, 3, 7, 7, 7, 11, 11, 11, 15, 15, 15, 19, 19, 19, 20, 20, 20]
  assert.deepEqual(
    expected.map((_, index) => rules.originalHaggleLevel(252, index + 1)),
    expected,
  )
  assert.equal(rules.originalHaggleLevel(-7, 20), 0)
  assert.equal(rules.originalHaggleLevel(5, 8), 5)
  assert.equal(rules.originalHaggleLevel(20, -99), 3)
  assert.equal(rules.originalHaggleLevel(20, 99), 20)
})
test('extraordinary Intelligence precedes local difficulty and the final Haggle effectiveness cap', () => {
  const facts = { effectiveSkillLevel: 0, effectiveIntelligence: 19, isLocalPc: true, difficulty: 1 as const }
  assert.equal(rules.originalHaggleEffectiveness(facts), 10)
  assert.equal(rules.originalHaggleEffectiveness({ ...facts, difficulty: 0 }), 15)
  assert.equal(rules.originalHaggleEffectiveness({ ...facts, difficulty: 2 }), 8)
  assert.equal(rules.originalHaggleEffectiveness({ ...facts, effectiveIntelligence: 20, difficulty: 2 }), 15)
  assert.equal(rules.originalHaggleEffectiveness({ ...facts, effectiveSkillLevel: 20, effectiveIntelligence: 20 }), 95)
  assert.equal(
    rules.originalHaggleEffectiveness({ ...facts, effectiveSkillLevel: 20, effectiveIntelligence: 20, difficulty: 2 }),
    75,
  )
})
test('difficulty changes only the local-PC branch and is never inferred from missing facts', () => {
  const facts = { effectiveSkillLevel: 3, effectiveIntelligence: 8, isLocalPc: false, difficulty: 0 as const }
  assert.equal(rules.originalHaggleEffectiveness(facts), 22)
  assert.equal(rules.originalHaggleEffectiveness({ ...facts, difficulty: 2 }), 22)
  invalid(() => rules.originalHaggleEffectiveness({ ...facts, difficulty: undefined! }))
  invalid(() => rules.originalHaggleEffectiveness({ ...facts, isLocalPc: undefined! }))
})
test('reaction price preserves its 49/50 branch and five-point division steps', () => {
  const reactions = [-1, 0, 49, 50, 51, 52, 53, 99, 100, 101]
  const prices = [202, 202, 103, 101, 101, 101, 99, 81, 80, 80]
  assert.deepEqual(
    reactions.map(reaction => rules.originalReactionPrice(101, reaction)),
    prices,
  )
  assert.equal(rules.originalReactionPrice(-101, 49), -103)
  assert.equal(rules.originalReactionPrice(-1, 100), 0)
})
test('Master Haggle bypasses both WontSell and exactly the nine worn locations', () => {
  for (const inventoryLocation of [1000, 1008]) {
    assert.equal(rules.originalPcCanBuyFromNpc(item({ inventoryLocation }), 2), false)
    assert.equal(rules.originalPcCanBuyFromNpc(item({ inventoryLocation, itemFlags: 2 }), 3), true)
  }
  for (const inventoryLocation of [-1, 999, 1009])
    assert.equal(rules.originalPcCanBuyFromNpc(item({ inventoryLocation }), 2), true)
  assert.equal(rules.originalPcCanBuyFromNpc(item({ itemFlags: 2 }), 0), false)
  assert.equal(rules.originalPcCanBuyFromNpc(item({ itemFlags: 0x180 }), 0), true)
})
test('NPC quote truncates markup before applying reaction and then the minimum price', () => {
  // 11 + trunc((100-18)*93*11/10000) = 19;
  // reaction53 gives factor99 and trunc(19*99/100) = 18.
  assert.equal(rules.originalPcBuyQuote(quote()), 18)
  assert.equal(
    rules.originalPcBuyQuote(
      quote({
        item: item({ worth: 100 }),
        buyerHaggleEffectiveness: 30,
        retailPriceMultiplier: 100,
        effectiveReaction: 0,
      }),
    ),
    340,
  )
  assert.equal(
    rules.originalPcBuyQuote(
      quote({
        item: item({ worth: 100 }),
        buyerHaggleEffectiveness: 95,
        retailPriceMultiplier: 100,
        effectiveReaction: 100,
      }),
    ),
    101,
  )
  assert.equal(
    rules.originalPcBuyQuote(quote({ item: item({ worth: 0 }), retailPriceMultiplier: 0, effectiveReaction: 100 })),
    3,
  )
})
test('unidentified item worth participates in the full quote instead of exposing raw worth', () => {
  const facts = quote({
    item: item({ magicTechComplexity: 1, worth: 1 }),
    buyerHaggleEffectiveness: 10,
    retailPriceMultiplier: 100,
    effectiveReaction: 50,
  })
  assert.equal(rules.originalPcBuyQuote(facts), 570)
  assert.equal(rules.originalPcBuyQuote({ ...facts, item: { ...facts.item, itemFlags: 1 } }), 3)
})
test('Gold and ineligible stock return zero without evaluating overflowing price arithmetic', () => {
  assert.equal(rules.originalPcBuyQuote(quote({ item: item({ type: 8 }), retailPriceMultiplier: 2147483647 })), 0)
  assert.equal(rules.originalPcBuyQuote(quote({ item: item({ itemFlags: 2 }), retailPriceMultiplier: 2147483647 })), 0)
  assert.equal(rules.originalPcBuyQuote(quote({ item: item({ inventoryLocation: 1008 }) })), 0)
})
test('negative retail input follows truncation and source minimum rather than a floating markup', () => {
  assert.equal(
    rules.originalPcBuyQuote(
      quote({ retailPriceMultiplier: -13, buyerHaggleEffectiveness: 12, effectiveReaction: 50 }),
    ),
    12,
  )
})
test('verified effect result, Willpower, Intelligence and difficulty can feed the reusable quote kernel', () => {
  const base = rules.originalHaggleBase(67)
  const level = rules.originalHaggleLevel(base, 8) // Caller explicitly reviewed identity effects for this fixture.
  const effectiveness = rules.originalHaggleEffectiveness({
    effectiveSkillLevel: level,
    effectiveIntelligence: 20,
    isLocalPc: true,
    difficulty: 1,
  })
  assert.equal(level, 7)
  assert.equal(effectiveness, 48)
  assert.equal(
    rules.originalPcBuyQuote(
      quote({ buyerHaggleTraining: rules.originalHaggleTraining(67), buyerHaggleEffectiveness: effectiveness }),
    ),
    15,
  )
})
test('overflow is an explicit unsupported policy at original signed DWORD multiplication boundaries', () => {
  assert.equal(rules.originalReactionPrice(10737418, 0), 21474836)
  overflow(() => rules.originalReactionPrice(10737419, 0))
  overflow(() => rules.originalPcBuyQuote(quote({ retailPriceMultiplier: 2147483647 })))
  overflow(() => rules.originalPcBuyQuote(quote({ item: item({ worth: 10000000 }), retailPriceMultiplier: 100 })))
  assert.equal(rules.originalReactionPrice(-10737418, 0), -21474836)
  overflow(() => rules.originalReactionPrice(-10737419, 0))
})
test('unreviewed shape, noninteger values and impossible derived ranges fail explicitly', () => {
  invalid(() => rules.originalItemWorth(item({ itemFlags: -2147483649 })))
  invalid(() => rules.originalItemWorth(item({ magicTechComplexity: NaN })))
  invalid(() => rules.originalItemWorth(item({ worth: 1.5 })))
  invalid(() => rules.originalHaggleBase(0x100000000))
  invalid(() => rules.originalHaggleLevel(undefined!, 8))
  invalid(() =>
    rules.originalHaggleEffectiveness({
      effectiveSkillLevel: 21,
      effectiveIntelligence: 8,
      isLocalPc: true,
      difficulty: 1,
    }),
  )
  invalid(() => rules.originalPcCanBuyFromNpc(item(), 4))
  invalid(() => rules.originalPcBuyQuote(quote({ item: item({ type: 15 }) })))
  invalid(() => rules.originalPcBuyQuote(quote({ buyerHaggleEffectiveness: 96 })))
  invalid(() => rules.originalPcBuyQuote(quote({ effectiveReaction: undefined! })))
})
