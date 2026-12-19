// SPDX-License-Identifier: GPL-3.0-or-later
// Source ordering over bounded authored candidates and actual ScriptEngine.
// Real source admission, ECS transfer and currency are separate integration.
import type {
  OriginalMerchantSaleHost,
  OriginalMerchantSaleResult,
} from '../dist-types/server/trade/OriginalMerchantSale'
import type { ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path'),
  Module = require('node:module')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents:
        "export * from './server/trade/OriginalMerchantSale';export {default as Engine} from './shared/scripting/ScriptEngine';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-merchant-sale.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
interface Ledger {
  holder: string
  pc: number
  npc: number
  quoted: number
  price: number
  worth: number
  identified: boolean
  hooks: number
  profit: number | null
}
function fixture(cash = 1167) {
  let live: Ledger = {
    holder: 'pc',
    pc: 376,
    npc: cash,
    quoted: 5,
    price: Math.min(5, cash),
    worth: 10,
    identified: false,
    hooks: 0,
    profit: null,
  }
  const engine = new api.Engine({
    host: { getObject: () => null, prepareObjectWrites: () => ({ apply() {}, rollback() {} }) },
    resolver: { contentIdentity: 'owned-sale-order', resolve: () => undefined },
  })
  const calls: string[] = [],
    publications: string[] = []
  const prepare = (
    edit: (host: OriginalMerchantSaleHost, candidate: Ledger, draft: ScriptTransactionDraft) => void = () => {},
    swallow = false,
  ) => {
    let result: OriginalMerchantSaleResult | undefined
    const transaction = engine.prepareDraft((draft: ScriptTransactionDraft) => {
      const before = live,
        candidate = { ...live }
      let applied = false
      draft.enlist({
        apply() {
          assert.ok(live === before, 'sale candidate is current')
          live = candidate
          applied = true
        },
        rollback() {
          if (applied) {
            assert.ok(live === candidate, 'sale rollback owns candidate')
            live = before
            applied = false
          }
        },
        publish() {
          publications.push('sale')
        },
      })
      const host: OriginalMerchantSaleHost = {
        guard: action => draft.guard(action),
        validateOffer() {
          calls.push('offer')
        },
        quote() {
          calls.push(`quote:${candidate.quoted}:${candidate.price}`)
          return { quotedPrice: candidate.quoted, price: candidate.price }
        },
        funds() {
          calls.push(`funds:${candidate.npc}`)
          return candidate.npc
        },
        transferGoods() {
          calls.push('goods')
          candidate.hooks++
          candidate.holder = 'stock'
          return { ok: true, source: 'held', inventoryLocation: 4 }
        },
        worth() {
          calls.push(`worth:${candidate.worth}`)
          return candidate.worth
        },
        transferPayment(value) {
          calls.push(`payment:${value}`)
          candidate.npc -= value
          candidate.pc += value
        },
        tradeReaction(value) {
          calls.push(`reaction:${value}`)
          candidate.profit = value
        },
        identifySoldItem() {
          calls.push('identify')
          candidate.identified = true
        },
        assertDelivery() {
          calls.push('delivery')
          if (candidate.holder !== 'stock') throw Error('redirected sold goods')
        },
      }
      edit(host, candidate, draft)
      if (swallow) {
        try {
          result = api.stageOriginalMerchantSale(host)
        } catch {}
      } else result = api.stageOriginalMerchantSale(host)
    })
    return { transaction, result }
  }
  return { engine, calls, publications, prepare, state: () => ({ ...live }) }
}
test('native ordinary sale moves goods, captures worth, pays reverse Gold, requests opposite profit and identifies in order', () => {
  const f = fixture(),
    prepared = f.prepare()
  assert.deepEqual(prepared.result, { ok: true, quotedPrice: 5, paid: 5, worth: 10 })
  assert.deepEqual(f.calls, [
    'offer',
    'quote:5:5',
    'funds:1167',
    'goods',
    'delivery',
    'worth:10',
    'funds:1167',
    'payment:5',
    'reaction:5',
    'identify',
    'delivery',
  ])
  assert.equal(f.state().holder, 'pc')
  prepared.transaction.commit()
  prepared.transaction.flushEffects()
  assert.equal(f.state().holder, 'stock')
  assert.equal(f.state().pc, 381)
  assert.equal(f.state().npc, 1162)
  assert.equal(f.state().identified, true)
  assert.deepEqual(f.publications, ['sale'])
  f.engine.dispose()
})
test('positive native quote clamps to exact merchant cash including zero, with zero skipping payment and reaction', () => {
  for (const cash of [0, 3, 5]) {
    const f = fixture(cash),
      prepared = f.prepare()
    assert.deepEqual(prepared.result, { ok: true, quotedPrice: 5, paid: cash, worth: 10 })
    prepared.transaction.commit()
    assert.equal(f.state().npc, 0)
    assert.equal(f.state().pc, 376 + cash)
    assert.equal(f.state().identified, true)
    assert.equal(
      f.calls.some(call => call.startsWith('payment:')),
      cash > 0,
    )
    assert.equal(
      f.calls.some(call => call.startsWith('reaction:')),
      cash > 0,
    )
    f.engine.dispose()
  }
})
test('goods hooks cannot reprice a captured sale, and Gold hooks follow the captured worth used by reaction', () => {
  const f = fixture(),
    p = f.prepare((host, candidate) => {
      const goods = host.transferGoods,
        pay = host.transferPayment
      host.transferGoods = () => {
        const result = goods()
        candidate.quoted = 99
        candidate.price = 99
        candidate.worth = 13
        return result
      }
      host.transferPayment = value => {
        pay(value)
        candidate.worth = 1
        f.calls.push('gold-hook')
      }
    })
  assert.deepEqual(p.result, { ok: true, quotedPrice: 5, paid: 5, worth: 13 })
  p.transaction.commit()
  assert.equal(f.state().pc, 381)
  assert.equal(f.state().profit, 8)
  assert.equal(f.calls.filter(call => call.startsWith('quote:')).length, 1)
  assert.ok(f.calls.indexOf('gold-hook') < f.calls.indexOf('reaction:8'))
  assert.ok(f.calls.indexOf('reaction:8') < f.calls.indexOf('identify'))
  f.engine.dispose()
})
test('legitimate transfer rejection preserves preceding hook effects without payment or identification', () => {
  for (const reason of ['script-veto', 'cannot-remove', 'cannot-insert'] as const) {
    const f = fixture(),
      p = f.prepare((host, candidate) => {
        host.transferGoods = () => {
          candidate.hooks++
          return reason === 'script-veto' ? { ok: false, reason } : { ok: false, reason, code: 11 }
        }
      })
    assert.equal(p.result?.ok, false)
    p.transaction.commit()
    assert.equal(f.state().hooks, 1)
    assert.equal(f.state().holder, 'pc')
    assert.equal(f.state().pc, 376)
    assert.equal(f.state().npc, 1167)
    assert.equal(f.state().identified, false)
    f.engine.dispose()
  }
})
test('funds exhausted by goods hooks poison even caught faults and roll back every pending effect', () => {
  const f = fixture(),
    baseline = f.state()
  assert.throws(
    () =>
      f.prepare((host, candidate) => {
        const goods = host.transferGoods
        host.transferGoods = () => {
          const moved = goods()
          candidate.npc = 0
          return moved
        }
      }, true),
    /funds changed|fault|poison/i,
  )
  assert.deepEqual(f.state(), baseline)
  assert.deepEqual(f.publications, [])
  f.engine.dispose()
})
test('payment, reaction and identification faults roll back delivery, Gold and script candidate before publication', () => {
  for (const point of ['transferPayment', 'tradeReaction', 'identifySoldItem'] as const) {
    const f = fixture(),
      baseline = f.state()
    assert.throws(
      () =>
        f.prepare((host, candidate) => {
          host[point] = () => {
            candidate.pc = 1
            candidate.identified = true
            throw Error('late sale fault')
          }
        }, true),
      /late sale fault|poison/i,
    )
    assert.deepEqual(f.state(), baseline)
    assert.deepEqual(f.publications, [])
    f.engine.dispose()
  }
})
test('incorrect clamp, zero native quote, async host results and post-identification redirection fault safely', () => {
  const edits: Array<(host: OriginalMerchantSaleHost, candidate: Ledger) => void> = [
    host => {
      host.quote = () => ({ quotedPrice: 5, price: 4 })
    },
    host => {
      host.quote = () => ({ quotedPrice: 0, price: 0 })
    },
    host => {
      host.worth = () => Promise.resolve(10) as unknown as number
    },
    (host, candidate) => {
      host.identifySoldItem = () => {
        candidate.identified = true
        candidate.holder = 'other'
      }
    },
  ]
  for (const edit of edits) {
    const f = fixture(),
      baseline = f.state()
    assert.throws(() => f.prepare(edit, true), /clamp|native amount|synchronous|redirected|fault|poison/i)
    assert.deepEqual(f.state(), baseline)
    assert.deepEqual(f.publications, [])
    f.engine.dispose()
  }
})
