// SPDX-License-Identifier: GPL-3.0-or-later
// Owned staged ledger: proves the kernel/draft contract, not a retail wallet.
import type * as Gold from '../dist-types/server/trade/OriginalGoldTransfer'
import type { ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let gold: typeof Gold, Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default, flow: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export * as gold from './server/trade/OriginalGoldTransfer';export {default as Engine} from './shared/scripting/ScriptEngine';export {flow} from './shared/scripting/ScriptApi';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-gold-transfer.ts',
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
  ;({ gold, Engine, flow } = compiled.exports)
})

interface Pile {
  id: string
  ownerId: string | null
  quantity: number
  destroyed: boolean
  mapId: string
  location: [number, number]
}
interface Ledger {
  piles: Map<string, Pile>
  cache: Map<string, string | null>
  poses: Map<string, { mapId: string; location: [number, number] }>
  nextId: number
  hooks: number
}
function fixture(merchantQuantity: number | null = 4) {
  const piles = new Map<string, Pile>([
    ['pc-gold', { id: 'pc-gold', ownerId: 'pc', quantity: 10, destroyed: false, mapId: 'town', location: [1, 2] }],
  ])
  if (merchantQuantity !== null)
    piles.set('merchant-gold', {
      id: 'merchant-gold',
      ownerId: 'merchant',
      quantity: merchantQuantity,
      destroyed: false,
      mapId: 'town',
      location: [3, 4],
    })
  let live: Ledger = {
    piles,
    cache: new Map([
      ['pc', 'pc-gold'],
      ['merchant', merchantQuantity === null ? null : 'merchant-gold'],
    ]),
    poses: new Map([
      ['pc', { mapId: 'town', location: [1, 2] }],
      ['merchant', { mapId: 'town', location: [3, 4] }],
    ]),
    nextId: 1,
    hooks: 0,
  }
  let candidate: Ledger | undefined, activeDraft: ScriptTransactionDraft | undefined
  let onHook: (state: Ledger, ctx: any) => boolean = () => true
  const calls: unknown[] = []
  const engine = new Engine({
    host: {
      getObject(id) {
        return { id, type: id.endsWith('gold') ? 'Gold' : 'Npc', prototype: 1, location: [0, 0] }
      },
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
    },
    resolver: {
      contentIdentity: 'owned-gold-draft',
      resolve: id =>
        id === 'gold:insert'
          ? {
              id,
              name: id,
              realm: 'server',
              entryPoints: {
                0: ctx => {
                  candidate!.hooks++
                  return onHook(candidate!, ctx) ? flow.runDefault() : flow.skipDefault()
                },
              },
            }
          : undefined,
    },
  })
  function capabilities(draft: ScriptTransactionDraft, value: Ledger): Gold.OriginalGoldTransferHost {
    return {
      guard: action => draft.guard(action),
      readPile(ownerId) {
        calls.push(['read', ownerId])
        const id = value.cache.get(ownerId)
        if (!id) return null
        const row = value.piles.get(id)!
        assert.ok(row && !row.destroyed && row.ownerId === ownerId, 'cached handle must resolve reciprocal live Gold')
        return { id: row.id, ownerId, quantity: row.quantity }
      },
      invoke(request) {
        calls.push(request)
        assert.ok(Object.isFrozen(request))
        return draft.invoke({
          scriptId: 'gold:insert',
          attachmentPoint: request.attachmentPoint,
          triggererId: request.triggererId,
          attacheeId: request.attacheeId,
          extraId: request.extraObjectId,
          playerId: 'pc',
        })
      },
      setQuantity(id, quantity) {
        calls.push(['quantity', id, quantity])
        value.piles.get(id)!.quantity = quantity
      },
      destroy(id) {
        calls.push(['destroy', id])
        const row = value.piles.get(id)!,
          owner = row.ownerId!
        row.mapId = value.poses.get(owner)!.mapId
        row.location = [...value.poses.get(owner)!.location]
        row.destroyed = true
        row.ownerId = null
        if (value.cache.get(owner) === id) value.cache.set(owner, null)
      },
      recipientPose(owner) {
        calls.push(['pose', owner])
        return value.poses.get(owner)!
      },
      create(request) {
        calls.push(request)
        assert.ok(Object.isFrozen(request))
        assert.ok(Object.isFrozen(request.location))
        const id = `created-gold-${value.nextId++}`
        value.piles.set(id, {
          id,
          ownerId: null,
          quantity: request.quantity,
          destroyed: false,
          mapId: request.mapId,
          location: [...request.location],
        })
        return { id, quantity: request.quantity }
      },
      transferCreatedGold(id, owner) {
        calls.push(['normal-transfer', id, owner, -1])
        value.piles.get(id)!.ownerId = owner
        value.cache.set(owner, id)
        return { ok: true }
      },
    }
  }
  function prepare(
    amount: number,
    options: {
      toId?: string
      customize?: (host: Gold.OriginalGoldTransferHost, state: Ledger, draft: ScriptTransactionDraft) => void
      lateFault?: boolean
      catchFault?: boolean
    } = {},
  ) {
    let result: Gold.OriginalGoldTransferResult | undefined
    const transaction = engine.prepareDraft(draft => {
      const previous = live,
        next = structuredClone(live)
      candidate = next
      activeDraft = draft
      draft.enlist({
        apply() {
          assert.strictEqual(live, previous)
          live = next
        },
        rollback() {
          live = previous
        },
      })
      const host = capabilities(draft, next)
      options.customize?.(host, next, draft)
      try {
        result = gold.stageOriginalGoldTransfer(host, { fromId: 'pc', toId: options.toId ?? 'merchant', amount })
      } catch (error) {
        if (!options.catchFault) throw error
      }
      if (options.lateFault)
        draft.enlist({
          apply() {
            throw new Error('late purchase fault')
          },
          rollback() {},
        })
    })
    return {
      transaction,
      get result() {
        return result
      },
    }
  }
  return {
    prepare,
    engine,
    calls,
    setHook(fn: typeof onHook) {
      onHook = fn
    },
    get live() {
      return live
    },
    get candidate() {
      return candidate!
    },
    get draft() {
      return activeDraft
    },
  }
}

test('partial Gold debit is immutable, source-ordered and credits the selected recipient handle', () => {
  const source = { id: 'pc-gold', ownerId: 'pc', quantity: 10 },
    input = { fromId: 'pc', toId: 'merchant', amount: 3, sourcePile: source }
  const plan = gold.planOriginalGoldDebit(input)
  assert.deepEqual(plan, {
    kind: 'debit',
    sourcePile: source,
    credit: { fromId: 'pc', toId: 'merchant', sourcePileId: 'pc-gold', amount: 3 },
    intents: [
      {
        kind: 'insert-item-hook',
        point: 21,
        triggererId: 'merchant',
        attacheeId: 'pc-gold',
        extraId: null,
        defaultResult: 'ignored',
      },
      { kind: 'set-quantity', pileId: 'pc-gold', capturedQuantity: 10, quantity: 7 },
    ],
  })
  assert.ok(Object.isFrozen(plan) && Object.isFrozen(plan.intents))
  assert.equal(plan.kind, 'debit')
  if (plan.kind !== 'debit') throw new Error('missing debit')
  assert.ok(Object.isFrozen(plan.sourcePile) && Object.isFrozen(plan.credit))
  assert.notStrictEqual(plan.sourcePile, source)
  source.quantity = 99
  assert.equal(plan.sourcePile.quantity, 10)
  const f = fixture(),
    before = f.live,
    prepared = f.prepare(3)
  assert.strictEqual(f.live, before)
  assert.equal(f.live.piles.get('pc-gold')!.quantity, 10)
  assert.deepEqual(f.calls, [
    ['read', 'pc'],
    { attachmentPoint: 21, triggererId: 'merchant', attacheeId: 'pc-gold', extraObjectId: null },
    ['quantity', 'pc-gold', 7],
    ['read', 'merchant'],
    ['quantity', 'merchant-gold', 7],
  ])
  prepared.transaction.commit()
  assert.equal(f.live.piles.get('pc-gold')!.quantity, 7)
  assert.equal(f.live.piles.get('merchant-gold')!.quantity, 7)
  prepared.transaction.rollback()
  assert.strictEqual(f.live, before)
})

test('exact exhaustion uses high-level destruction without writing zero and creates fresh basic9056 at the recipient pose', () => {
  const f = fixture(null),
    before = f.live,
    prepared = f.prepare(10)
  assert.equal(prepared.result!.kind, 'staged')
  assert.strictEqual(f.live, before)
  assert.deepEqual(f.calls, [
    ['read', 'pc'],
    { attachmentPoint: 21, triggererId: 'merchant', attacheeId: 'pc-gold', extraObjectId: null },
    ['destroy', 'pc-gold'],
    ['read', 'merchant'],
    ['pose', 'merchant'],
    {
      kind: 'create-gold',
      result: 'created-credit-gold',
      basicPrototypeId: 9056,
      quantity: 10,
      mapId: 'town',
      location: [3, 4],
    },
    ['normal-transfer', 'created-gold-1', 'merchant', -1],
  ])
  prepared.transaction.commit()
  const spent = f.live.piles.get('pc-gold')!
  assert.equal(spent.destroyed, true)
  assert.equal(spent.quantity, 10)
  assert.equal(spent.ownerId, null)
  assert.equal(f.live.cache.get('pc'), null)
  assert.equal(f.live.cache.get('merchant'), 'created-gold-1')
  assert.equal(f.live.nextId, 2)
  prepared.transaction.rollback()
  assert.strictEqual(f.live, before)
  assert.equal(f.live.nextId, 1)
})

test('zero touches no host or object identity, and missing or insufficient real payer never mints', () => {
  const noHost = new Proxy(
    {},
    {
      get() {
        throw new Error('host must not be touched')
      },
    },
  ) as Gold.OriginalGoldTransferHost
  assert.deepEqual(gold.stageOriginalGoldTransfer(noHost, { amount: 0, fromId: '', toId: '' }), { kind: 'no-op' })
  for (const available of [null, 2]) {
    const f = fixture(null)
    if (available === null) f.live.cache.set('pc', null)
    else f.live.piles.get('pc-gold')!.quantity = available
    const before = structuredClone(f.live),
      prepared = f.prepare(3)
    assert.deepEqual(prepared.result, { kind: 'insufficient-funds', available: available ?? 0, amount: 3 })
    assert.deepEqual(f.calls, [['read', 'pc']])
    prepared.transaction.commit()
    assert.deepEqual(f.live, before)
    assert.equal(f.live.nextId, 1)
  }
})

test('InsertItem21 SkipDefault is ignored, payer quantity is captured and recipient is freshly resolved after the hook', () => {
  const f = fixture()
  f.setHook((state, ctx) => {
    assert.equal(ctx.triggerer.id, 'merchant')
    assert.equal(ctx.attachee.id, 'pc-gold')
    assert.equal(ctx.extra, null)
    assert.equal(ctx.playerObject.id, 'pc')
    state.piles.get('pc-gold')!.quantity = 99
    state.piles.get('merchant-gold')!.quantity = 40
    return false
  })
  const prepared = f.prepare(3)
  prepared.transaction.commit()
  assert.equal(f.live.piles.get('pc-gold')!.quantity, 7)
  assert.equal(f.live.piles.get('merchant-gold')!.quantity, 43)
  assert.equal(f.live.hooks, 1)
})

test('deferred credit follows hook-replaced recipient cache and current pose without scanning other piles', () => {
  const f = fixture()
  f.setHook(state => {
    state.cache.set('merchant', null)
    state.poses.set('merchant', { mapId: 'temple', location: [9, 12] })
    return true
  })
  const prepared = f.prepare(3)
  prepared.transaction.commit()
  assert.equal(f.live.piles.get('merchant-gold')!.quantity, 4)
  assert.equal(f.live.cache.get('merchant'), 'created-gold-1')
  assert.deepEqual(f.live.piles.get('created-gold-1'), {
    id: 'created-gold-1',
    ownerId: 'merchant',
    quantity: 3,
    destroyed: false,
    mapId: 'temple',
    location: [9, 12],
  })
})

test('self-transfer rereads the post-debit cache: partial restores quantity; full replaces the tombstoned object', () => {
  for (const amount of [3, 10]) {
    const f = fixture(),
      prepared = f.prepare(amount, { toId: 'pc' })
    prepared.transaction.commit()
    const id = f.live.cache.get('pc')!
    assert.equal(f.live.piles.get(id)!.quantity, 10)
    assert.equal(id, amount === 3 ? 'pc-gold' : 'created-gold-1')
    assert.equal(f.live.piles.get('pc-gold')!.destroyed, amount === 10)
  }
})

test('native full-debit Destroy2 veto is not observed: source retains payer and still stages recipient credit', () => {
  const f = fixture(),
    prepared = f.prepare(10, {
      customize(host) {
        host.destroy = id => {
          f.calls.push(['destroy-veto', id])
        }
      },
    })
  assert.equal(f.candidate.piles.get('pc-gold')!.quantity, 10)
  assert.equal(f.candidate.piles.get('pc-gold')!.destroyed, false)
  assert.equal(f.candidate.piles.get('merchant-gold')!.quantity, 14)
  // A purchase host must reject this nonconserving candidate before commit.
  assert.strictEqual(f.live.piles.get('pc-gold')!.quantity, 10)
  prepared.transaction.rollback()
  assert.equal(f.live.piles.get('merchant-gold')!.quantity, 4)
})

test('overflow aborts the whole prepared draft after the debit, including hook changes', () => {
  const f = fixture(gold.ORIGINAL_GOLD_MAX_QUANTITY),
    before = f.live,
    snapshot = f.engine.snapshot()
  assert.throws(() => f.prepare(3), /Gold quantity would overflow signed int32/)
  assert.strictEqual(f.live, before)
  assert.equal(f.live.piles.get('pc-gold')!.quantity, 10)
  assert.equal(f.live.hooks, 0)
  assert.deepEqual(f.engine.snapshot(), snapshot)
})

test('failed new-Gold insertion discards debit, tombstone, creation and allocation counter', () => {
  const f = fixture(null),
    before = f.live
  assert.throws(
    () =>
      f.prepare(10, {
        customize(host) {
          host.transferCreatedGold = () => ({ ok: false })
        },
      }),
    /Created Gold could not enter the recipient inventory/,
  )
  assert.strictEqual(f.live, before)
  assert.equal(f.live.nextId, 1)
  assert.equal(f.live.piles.size, 1)
  assert.equal(f.live.piles.get('pc-gold')!.destroyed, false)
})

test('caught kernel overflow and created-Gold insertion failure poison the enclosing draft', () => {
  for (const failure of ['overflow', 'insertion', 'async-mutation'] as const) {
    const f = fixture(failure === 'overflow' ? gold.ORIGINAL_GOLD_MAX_QUANTITY : null),
      before = f.live,
      snapshot = f.engine.snapshot()
    assert.throws(
      () =>
        f.prepare(failure === 'insertion' ? 10 : 3, {
          catchFault: true,
          customize(host) {
            if (failure === 'insertion') host.transferCreatedGold = () => ({ ok: false })
            if (failure === 'async-mutation') {
              const setQuantity = host.setQuantity
              host.setQuantity = (id, value) => {
                setQuantity(id, value)
                return Promise.resolve() as any
              }
            }
          },
        }),
      /overflow|could not enter|synchronously/,
    )
    assert.strictEqual(f.live, before)
    assert.equal(f.live.piles.get('pc-gold')!.quantity, 10)
    assert.equal(f.live.piles.get('pc-gold')!.destroyed, false)
    assert.equal(f.live.nextId, 1)
    assert.deepEqual(f.engine.snapshot(), snapshot)
  }
})

test('late purchase apply failure rolls back exact ledger/cache/pile references and allocator state', () => {
  const f = fixture(null),
    before = f.live,
    cache = before.cache,
    piles = before.piles,
    payer = piles.get('pc-gold')!,
    snapshot = f.engine.snapshot()
  const prepared = f.prepare(10, { lateFault: true })
  assert.throws(() => prepared.transaction.commit(), /late purchase fault/)
  assert.strictEqual(f.live, before)
  assert.strictEqual(f.live.cache, cache)
  assert.strictEqual(f.live.piles, piles)
  assert.strictEqual(f.live.piles.get('pc-gold'), payer)
  assert.equal(payer.quantity, 10)
  assert.equal(payer.destroyed, false)
  assert.equal(f.live.nextId, 1)
  assert.deepEqual(f.engine.snapshot(), snapshot)
})

test('nested InsertItem callback faults poison the ScriptDraft even when the driver catches settlement failure', () => {
  const f = fixture(),
    before = f.live
  f.setHook(state => {
    state.piles.get('pc-gold')!.quantity = 99
    throw new Error('source InsertItem fault')
  })
  assert.throws(() => f.prepare(3, { catchFault: true }), /source InsertItem fault/)
  assert.strictEqual(f.live, before)
  assert.equal(f.live.hooks, 0)
  assert.equal(f.live.piles.get('pc-gold')!.quantity, 10)
})

test('unreviewed Gold destruction fails closed before credit without a direct-delete bypass', () => {
  const f = fixture(),
    before = f.live
  assert.throws(
    () =>
      f.prepare(10, {
        customize(host) {
          host.destroy = () => {
            throw new Error('Gold profile has no reviewed Destroy2/Remove28')
          }
        },
      }),
    /no reviewed/,
  )
  assert.strictEqual(f.live, before)
  assert.equal(f.live.piles.get('merchant-gold')!.quantity, 4)
  assert.equal(f.calls.filter(call => Array.isArray(call) && call[0] === 'read').length, 1)
})

test('malformed and asynchronous host capabilities cannot commit partial settlement', () => {
  const corruptions: ((host: any) => void)[] = [
    host => {
      host.readPile = () => Promise.resolve(null)
    },
    host => {
      host.invoke = () => Promise.resolve(true)
    },
    host => {
      host.setQuantity = () => Promise.resolve()
    },
    host => {
      host.destroy = () => Promise.resolve()
    },
    host => {
      host.recipientPose = () => Promise.resolve({ mapId: 'town', location: [1, 2] })
    },
    host => {
      host.create = () => Promise.resolve({ id: 'fresh', quantity: 10 })
    },
    host => {
      host.create = () => ({ id: 'pc-gold', quantity: 10 })
    },
    host => {
      host.create = () => ({ id: 'fresh', quantity: 11 })
    },
    host => {
      host.transferCreatedGold = () => Promise.resolve({ ok: true })
    },
  ]
  for (const [index, corrupt] of corruptions.entries()) {
    const f = fixture(null),
      before = f.live
    assert.throws(
      () =>
        f.prepare(index === 2 ? 3 : 10, {
          customize(host) {
            corrupt(host)
          },
        }),
      /./,
      `capability ${index}`,
    )
    assert.strictEqual(f.live, before)
    assert.equal(f.live.nextId, 1)
    assert.equal(f.live.piles.get('pc-gold')!.quantity, 10)
  }
})

test('Gold values reject foreign owner handles, invalid identities and signed quantity bounds', () => {
  for (const amount of [-1, 0.5, NaN, 2 ** 31])
    assert.throws(() => gold.planOriginalGoldDebit({ amount, fromId: 'pc', toId: 'merchant', sourcePile: null }))
  for (const sourcePile of [
    { id: 'coins', ownerId: 'other', quantity: 10 },
    { id: '', ownerId: 'pc', quantity: 10 },
    { id: 'coins', ownerId: 'pc', quantity: -1 },
  ]) {
    assert.throws(() => gold.planOriginalGoldDebit({ amount: 1, fromId: 'pc', toId: 'merchant', sourcePile }))
  }
  const request = { fromId: 'pc', toId: 'merchant', sourcePileId: 'coins', amount: 1 }
  for (const location of [[-1, 0], [0.5, 0], [0, 2 ** 32], [0], null]) {
    assert.throws(() =>
      gold.planOriginalGoldCredit(request, { recipientPile: null, mapId: 'town', location: location as any }),
    )
  }
  const credit = gold.planOriginalGoldCredit(request, { recipientPile: null, mapId: 'town', location: [5, 6] })
  assert.ok(Object.isFrozen(credit) && Object.isFrozen(credit.intents))
  assert.ok(credit.intents.every(Object.isFrozen))
})

test('caught invalid amount poisons preceding purchase effects before any Gold capability runs', () => {
  for (const amount of [-1, 0.5, NaN, 2 ** 31]) {
    const f = fixture(),
      before = f.live
    assert.throws(
      () =>
        f.prepare(amount, {
          catchFault: true,
          customize(_host, candidate) {
            candidate.hooks = 123
          },
        }),
      /Gold quantity/,
    )
    assert.strictEqual(f.live, before)
    assert.equal(f.live.hooks, 0)
    assert.deepEqual(f.calls, [])
  }
})
