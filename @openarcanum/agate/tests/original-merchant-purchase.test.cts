// SPDX-License-Identifier: GPL-3.0-or-later
// Native ordering tests over bounded authored candidates and real ScriptEngine
// fault/commit machinery. Source admission and real ECS delivery are separate.
import type {
  OriginalMerchantPurchaseHost,
  OriginalMerchantPurchaseResult,
} from '../dist-types/server/trade/OriginalMerchantPurchase'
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
        "export * from './server/trade/OriginalMerchantPurchase';export {default as Engine} from './shared/scripting/ScriptEngine';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-merchant-purchase.ts',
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
  price: number
  worth: number
  hooks: number
  profit: number | null
}
function fixture() {
  let live: Ledger = { holder: 'stock', pc: 400, npc: 1143, price: 24, worth: 10, hooks: 0, profit: null }
  const engine = new api.Engine({
    host: { getObject: () => null, prepareObjectWrites: () => ({ apply() {}, rollback() {} }) },
    resolver: { contentIdentity: 'owned-purchase-order', resolve: () => undefined },
  })
  const calls: string[] = [],
    publications: string[] = []
  const prepare = (
    edit: (host: OriginalMerchantPurchaseHost, candidate: Ledger, draft: ScriptTransactionDraft) => void = () => {},
    swallow = false,
  ) => {
    let result: OriginalMerchantPurchaseResult | undefined
    const transaction = engine.prepareDraft((draft: ScriptTransactionDraft) => {
      const before = live,
        candidate = { ...live }
      let applied = false
      draft.enlist({
        apply() {
          assert.ok(live === before, 'purchase candidate is current')
          live = candidate
          applied = true
        },
        rollback() {
          if (applied) {
            assert.ok(live === candidate, 'purchase rollback owns candidate')
            live = before
            applied = false
          }
        },
        publish() {
          publications.push('purchase')
        },
      })
      const host: OriginalMerchantPurchaseHost = {
        guard: action => draft.guard(action),
        validateOffer() {
          calls.push('offer')
        },
        quote() {
          calls.push(`quote:${candidate.price}:${candidate.worth}`)
          return { price: candidate.price, worth: candidate.worth }
        },
        worth() {
          calls.push(`worth:${candidate.worth}`)
          return candidate.worth
        },
        funds() {
          calls.push(`funds:${candidate.pc}`)
          return candidate.pc
        },
        transferGoods() {
          calls.push('goods')
          candidate.hooks++
          candidate.holder = 'pc'
          return { ok: true, source: 'held', inventoryLocation: 3 }
        },
        transferPayment(amount) {
          calls.push(`payment:${amount}`)
          candidate.pc -= amount
          candidate.npc += amount
        },
        tradeReaction(profit) {
          calls.push(`reaction:${profit}`)
          candidate.profit = profit
        },
        assertDelivery() {
          calls.push('delivery')
          if (candidate.holder !== 'pc') throw Error('redirected goods')
        },
      }
      edit(host, candidate, draft)
      if (swallow) {
        try {
          result = api.stageOriginalMerchantPurchase(host)
        } catch {
          /* Real draft must remain poisoned. */
        }
      } else result = api.stageOriginalMerchantPurchase(host)
    })
    return { transaction, result }
  }
  return {
    engine,
    calls,
    publications,
    prepare,
    state: () => ({ ...live }),
    setFunds(value: number) {
      live.pc = value
    },
  }
}

test('native ordinary purchase checks funds, moves goods, rereads worth, pays captured price and requests reaction in source order', () => {
  const f = fixture(),
    p = f.prepare()
  assert.equal(f.state().holder, 'stock')
  assert.deepEqual(f.publications, [])
  assert.deepEqual(p.result, { ok: true, initialPrice: 24, paid: 24, worth: 10 })
  assert.deepEqual(f.calls, [
    'offer',
    'quote:24:10',
    'funds:400',
    'goods',
    'delivery',
    'worth:10',
    'funds:400',
    'payment:24',
    'reaction:14',
    'delivery',
  ])
  p.transaction.commit()
  assert.deepEqual(f.state(), { holder: 'pc', pc: 376, npc: 1167, price: 24, worth: 10, hooks: 1, profit: 14 })
  p.transaction.flushEffects()
  assert.deepEqual(f.publications, ['purchase'])
  f.engine.dispose()
})
test('item hooks change current worth without repricing the captured offer and Gold hooks precede its reaction', () => {
  const f = fixture(),
    p = f.prepare((host, candidate) => {
      const goods = host.transferGoods,
        pay = host.transferPayment
      host.transferGoods = () => {
        const moved = goods()
        candidate.price = 31
        candidate.worth = 12
        return moved
      }
      host.transferPayment = amount => {
        pay(amount)
        candidate.worth = 700
        f.calls.push('gold-hook')
      }
    })
  assert.deepEqual(p.result, { ok: true, initialPrice: 24, paid: 24, worth: 12 })
  p.transaction.commit()
  p.transaction.flushEffects()
  assert.equal(f.state().pc, 376)
  assert.equal(f.state().profit, 12)
  assert.equal(
    f.calls.filter(call => call.startsWith('quote:')).length,
    1,
    'ordinary goods transfer never enters the disjoint native0x10 reprice branch',
  )
  assert.ok(f.calls.indexOf('gold-hook') < f.calls.indexOf('reaction:12'))
  f.engine.dispose()
})
test('post-goods worth above the captured price suppresses trade reaction without increasing the charge', () => {
  const f = fixture(),
    p = f.prepare((host, candidate) => {
      const goods = host.transferGoods
      host.transferGoods = () => {
        const moved = goods()
        candidate.price = 999
        candidate.worth = 100
        return moved
      }
      host.quote = () => {
        f.calls.push('initial-only')
        return { price: 24, worth: 10 }
      }
    })
  assert.deepEqual(p.result, { ok: true, initialPrice: 24, paid: 24, worth: 100 })
  p.transaction.commit()
  assert.equal(f.state().pc, 376)
  assert.equal(f.state().profit, null)
  assert.equal(f.calls.filter(call => call === 'initial-only').length, 1)
  f.engine.dispose()
})
test('initial insufficient funds runs no item/payment/reaction hooks and exact-price funds suffice', () => {
  const f = fixture()
  f.setFunds(23)
  const rejected = f.prepare()
  assert.deepEqual(rejected.result, { ok: false, reason: 'insufficient-funds', hooksRan: false })
  rejected.transaction.rollback()
  assert.deepEqual(f.calls, ['offer', 'quote:24:10', 'funds:23'])
  assert.equal(f.state().hooks, 0)
  f.setFunds(24)
  const accepted = f.prepare()
  accepted.transaction.commit()
  accepted.transaction.flushEffects()
  assert.equal(f.state().pc, 0)
  f.engine.dispose()
})
test('legitimate permission veto retains preceding hook effects without moving or charging goods', () => {
  const f = fixture(),
    p = f.prepare((host, candidate) => {
      host.transferGoods = () => {
        candidate.hooks++
        return { ok: false, reason: 'script-veto' }
      }
    })
  assert.deepEqual(p.result, { ok: false, reason: 'script-veto', hooksRan: true })
  p.transaction.commit()
  p.transaction.flushEffects()
  assert.deepEqual(f.state(), { holder: 'stock', pc: 400, npc: 1143, price: 24, worth: 10, hooks: 1, profit: null })
  f.engine.dispose()
})
test('native removal and insertion rejections retain the hook candidate and report the original code', () => {
  for (const reason of ['cannot-remove', 'cannot-insert'] as const) {
    const f = fixture(),
      p = f.prepare((host, candidate) => {
        host.transferGoods = () => {
          candidate.hooks++
          return { ok: false, reason, code: 11 }
        }
      })
    assert.deepEqual(p.result, { ok: false, reason, code: 11, hooksRan: true })
    p.transaction.commit()
    p.transaction.flushEffects()
    assert.equal(f.state().pc, 400)
    assert.equal(f.state().holder, 'stock')
    assert.equal(f.state().hooks, 1)
    f.engine.dispose()
  }
})
test('changed funds after goods poison even a caught fault and preserve the complete prior ledger', () => {
  const f = fixture(),
    baseline = f.state()
  assert.throws(
    () =>
      f.prepare((host, candidate) => {
        const goods = host.transferGoods
        host.transferGoods = () => {
          const moved = goods()
          candidate.pc = 0
          return moved
        }
      }, true),
    /funds changed|fault|poison/i,
  )
  assert.deepEqual(f.state(), baseline)
  assert.deepEqual(f.publications, [])
  f.engine.dispose()
})
test('payment and reaction faults roll back staged goods, hooks and Gold before publication', () => {
  for (const where of ['transferPayment', 'tradeReaction'] as const) {
    const f = fixture(),
      baseline = f.state()
    assert.throws(
      () =>
        f.prepare((host, candidate) => {
          host[where] = () => {
            candidate.pc = 1
            candidate.npc = 9999
            throw Error('late native settlement fault')
          }
        }, true),
      /late native settlement fault|poison/i,
    )
    assert.deepEqual(f.state(), baseline)
    assert.deepEqual(f.publications, [])
    f.engine.dispose()
  }
})
test('redirected delivery after Gold hooks faults the entire candidate', () => {
  const f = fixture(),
    baseline = f.state()
  assert.throws(
    () =>
      f.prepare((host, candidate) => {
        const pay = host.transferPayment
        host.transferPayment = amount => {
          pay(amount)
          candidate.holder = 'elsewhere'
        }
      }),
    /redirected goods/,
  )
  assert.deepEqual(f.state(), baseline)
  f.engine.dispose()
})
test('asynchronous and invalid quote capabilities fail synchronously inside the real draft guard', () => {
  for (const value of [
    Promise.resolve({ price: 24, worth: 10 }),
    { price: -1, worth: 10 },
    { price: 3.5, worth: 10 },
    { price: 24, worth: 1 },
  ]) {
    const f = fixture(),
      baseline = f.state()
    assert.throws(
      () =>
        f.prepare(host => {
          host.quote = () => value as unknown as ReturnType<OriginalMerchantPurchaseHost['quote']>
        }, true),
      /synchronous|native amount|fault|poison/i,
    )
    assert.deepEqual(f.state(), baseline)
    assert.deepEqual(f.publications, [])
    f.engine.dispose()
  }
  for (const value of [Promise.resolve(10), 1, NaN, 2.5]) {
    const f = fixture(),
      baseline = f.state()
    assert.throws(
      () =>
        f.prepare(host => {
          host.worth = () => value as unknown as number
        }, true),
      /synchronous|native amount|fault|poison/i,
    )
    assert.deepEqual(f.state(), baseline)
    assert.deepEqual(f.publications, [])
    f.engine.dispose()
  }
})
