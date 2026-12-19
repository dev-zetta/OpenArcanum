// SPDX-License-Identifier: GPL-3.0-or-later
// Authored scalar host facts and real ScriptEngine participants exercise the
// native sale predicate. These fixtures grant no ECS/source-world admission.
import type * as Sale from '../src/server/trade/OriginalMerchantSaleEligibility'
import type {
  ScriptDefinition,
  ScriptTransactionDraft,
  ServerScriptContext,
} from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let sale: typeof Sale, Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const built = await build({
    stdin: {
      contents:
        "export * as sale from './server/trade/OriginalMerchantSaleEligibility'; export {default as Engine} from './shared/scripting/ScriptEngine';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-original-sale-eligibility.ts',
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
  ;({ sale, Engine } = compiled.exports)
})
type Host = Parameters<typeof Sale.acceptOriginalMerchantSale>[0]
interface Facts {
  rawWorth: number
  derivedWorth: number
  currentAid: number
  prototypeAid: number
  training: number
  buyResult: number
  sourceAccepted: boolean
  npcFlags: number
  itemFlags: number
  destroyed: boolean
  hookWrites: number
}
const request = () => ({ itemId: 'item', merchantId: 'npc', sellerId: 'pc' })
const ordinaryOrder = [
  'worth:item',
  'aid:item',
  'training:pc',
  'BuyObject17:npc:pc:item',
  'source:item:npc',
  'npcFlags:npc',
  'itemFlags:item',
]
function fixture(overrides: Partial<Facts> = {}) {
  let live: Facts = {
    rawWorth: 25,
    derivedWorth: 300,
    currentAid: 0x10000000,
    prototypeAid: 0x10000000,
    training: 0,
    buyResult: 1,
    sourceAccepted: true,
    npcFlags: 0,
    itemFlags: 0,
    destroyed: false,
    hookWrites: 0,
    ...overrides,
  }
  const objects = new Map(
    ['item', 'npc', 'pc'].map(id => [
      id,
      Object.freeze({ id, type: id === 'item' ? 'Generic' : id === 'npc' ? 'Npc' : 'Pc' }),
    ]),
  )
  const pending = new WeakMap<ScriptTransactionDraft, Facts>(),
    calls: string[] = [],
    hookRequests: { attacheeId: string; triggererId: string; extraObjectId: string }[] = []
  const published: string[] = [],
    messages: string[] = []
  let active: ScriptTransactionDraft | undefined
  const settings = {
    hook: undefined as undefined | ((ctx: ServerScriptContext, candidate: Facts) => void),
    sourceHook: undefined as undefined | ((candidate: Facts) => void),
  }
  const current = (draft: ScriptTransactionDraft): Facts => {
    draft.gameClockMs()
    return pending.get(draft) ?? live
  }
  const stage = (draft: ScriptTransactionDraft): Facts => {
    let candidate = pending.get(draft)
    if (!candidate) {
      const previous = live
      candidate = { ...previous }
      const captured = candidate
      let applied = false
      pending.set(draft, candidate)
      draft.enlist({
        apply() {
          assert.equal(live === previous, true, 'sale participant owns its baseline')
          live = captured
          applied = true
        },
        preflightRollback() {
          if (applied) assert.equal(live === captured, true, 'sale participant owns its committed facts')
        },
        rollback() {
          if (applied) {
            live = previous
            applied = false
          }
        },
        publish() {
          published.push('sale-facts')
        },
      })
    }
    return candidate
  }
  const definition: ScriptDefinition = {
    id: 'owned:sale',
    name: 'Owned BuyObject17',
    realm: 'server',
    entryPoints: {
      0(ctx) {
        ctx.shared.variable(7).value = ctx.game.random(1, 100)
        ctx.ui.message('earlier staged script')
        stage(active!).hookWrites++
      },
      17(ctx) {
        assert.equal(ctx.attachee?.id, 'npc')
        assert.equal(ctx.triggerer?.id, 'pc')
        assert.equal(ctx.extra?.id, 'item')
        assert.equal(ctx.attachee?.type, 'Npc')
        assert.equal(ctx.triggerer?.type, 'Pc')
        assert.equal(ctx.extra?.type, 'Generic')
        settings.hook?.(ctx, stage(active!))
      },
    },
  }
  const engine = new Engine({
    seed: 123,
    randomProfile: 'original-lcg15-v1',
    host: {
      getObject: id => objects.get(id) ?? null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation: value => {
        assert.ok(value.type === 'message')
        messages.push(value.text)
      },
    },
    resolver: {
      contentIdentity: 'owned-sale-eligibility',
      resolve: id => (id === definition.id ? definition : undefined),
    },
  })
  function host(draft: ScriptTransactionDraft): Host {
    return {
      guard: draft.guard.bind(draft),
      readRawWorth(id) {
        assert.equal(id, 'item')
        calls.push(`worth:${id}`)
        return current(draft).rawWorth
      },
      readCurrentAid(id) {
        assert.equal(id, 'item')
        calls.push(`aid:${id}`)
        return current(draft).currentAid
      },
      readSellerHaggleTraining(id) {
        assert.equal(id, 'pc')
        calls.push(`training:${id}`)
        return current(draft).training as 0 | 1 | 2 | 3
      },
      invokeBuyObject(value) {
        assert.deepEqual(Object.keys(value).sort(), ['attacheeId', 'extraObjectId', 'triggererId'])
        assert.equal(value.attacheeId, 'npc')
        assert.equal(value.triggererId, 'pc')
        assert.equal(value.extraObjectId, 'item')
        calls.push(`BuyObject17:${value.attacheeId}:${value.triggererId}:${value.extraObjectId}`)
        hookRequests.push({ ...value })
        draft.invoke({
          scriptId: definition.id,
          entryLine: 17,
          attachmentPoint: 17,
          attacheeId: value.attacheeId,
          triggererId: value.triggererId,
          extraId: value.extraObjectId,
        })
        return current(draft).buyResult
      },
      acceptsInventorySource(itemId, merchantId) {
        assert.equal(itemId, 'item')
        assert.equal(merchantId, 'npc')
        calls.push(`source:${itemId}:${merchantId}`)
        if (settings.sourceHook) settings.sourceHook(stage(draft))
        return current(draft).sourceAccepted
      },
      readNpcFlags(id) {
        assert.equal(id, 'npc')
        calls.push(`npcFlags:${id}`)
        return current(draft).npcFlags
      },
      readItemFlags(id) {
        assert.equal(id, 'item')
        calls.push(`itemFlags:${id}`)
        return current(draft).itemFlags
      },
    }
  }
  const prepare = <T,>(action: (value: Host, draft: ScriptTransactionDraft) => T, lateFault = false) => {
    let result!: T
    const tx = engine.prepareDraft(draft => {
      active = draft
      try {
        result = action(host(draft), draft)
        if (lateFault)
          draft.enlist({
            apply() {
              throw Error('owned late sale participant fault')
            },
            rollback() {},
          })
      } finally {
        active = undefined
      }
    })
    return { tx, result }
  }
  return { engine, calls, hookRequests, settings, published, messages, prepare, stage, live: () => live }
}
const evaluate = (f: ReturnType<typeof fixture>, lateFault = false) =>
  f.prepare(host => sale.acceptOriginalMerchantSale(host, request()), lateFault)

test('ordinary sale reads native facts in order and invokes BuyObject17 with exact merchant, seller and extra identities', () => {
  const f = fixture(),
    before = f.live(),
    snapshot = JSON.stringify(f.engine.snapshot()),
    prepared = evaluate(f)
  assert.equal(prepared.result, true)
  assert.deepEqual(f.calls, ordinaryOrder)
  assert.deepEqual(f.hookRequests, [{ attacheeId: 'npc', triggererId: 'pc', extraObjectId: 'item' }])
  assert.equal(f.live() === before, true, 'preparation leaves live facts untouched')
  assert.equal(JSON.stringify(f.engine.snapshot()), snapshot)
  prepared.tx.commit()
  assert.deepEqual(f.published, [])
  assert.deepEqual(f.messages, [])
})

test('raw worth zero rejects before every other capability despite derived worth300; signed nonzero worth proceeds', () => {
  const zero = fixture({ rawWorth: 0, derivedWorth: 300, training: 3, npcFlags: 0x4000 })
  assert.equal(evaluate(zero).result, false)
  assert.deepEqual(zero.calls, ['worth:item'])
  for (const rawWorth of [-0x80000000, -1, 1, 0x7fffffff]) {
    const f = fixture({ rawWorth })
    assert.equal(evaluate(f).result, true, `signed raw worth ${rawWorth}`)
    assert.deepEqual(f.calls, ordinaryOrder)
  }
})

test('only current AID kind6 bit0x400 destroyed ART vetoes before training, including Expert and Fence', () => {
  for (const currentAid of [0x60000400, 0x60000401, 0x6fffffff])
    for (const training of [0, 2, 3]) {
      const f = fixture({ currentAid, training, npcFlags: 0x4000 })
      assert.equal(evaluate(f).result, false)
      assert.deepEqual(f.calls, ['worth:item', 'aid:item'])
    }
  for (const currentAid of [0, 0x400, 0x50000400, 0x60000000, 0x600003ff, 0x70000400]) {
    const f = fixture({ currentAid })
    assert.equal(evaluate(f).result, true)
    assert.deepEqual(f.calls, ordinaryOrder)
  }
  const f = fixture({ prototypeAid: 0x60000400, destroyed: true })
  assert.equal(evaluate(f).result, true, 'authored destruction/prototype metadata cannot replace the current AID word')
  const staged = fixture()
  const prepared = staged.prepare((host, draft) => {
    staged.stage(draft).currentAid = 0x60000400
    return sale.acceptOriginalMerchantSale(host, request())
  })
  assert.equal(prepared.result, false, 'a prior real participant current-AID change is visible')
  assert.deepEqual(staged.calls, ['worth:item', 'aid:item'])
})

test('signed and uint32 AID/flag storage share native normalization and unrelated high bits do not veto', () => {
  for (const currentAid of [0x80000400, 0x80000400 | 0, 0xe0000400, 0xe0000400 | 0, 0xffffffff, -1]) {
    const f = fixture({ currentAid })
    assert.equal(evaluate(f).result, true)
    assert.deepEqual(f.calls, ordinaryOrder)
  }
  for (const npcFlags of [0x80004000, 0x80004000 | 0])
    for (const itemFlags of [0x80008000, 0x80008000 | 0]) {
      const f = fixture({ npcFlags, itemFlags })
      assert.equal(evaluate(f).result, true)
      assert.deepEqual(f.calls, ordinaryOrder.slice(0, -1), 'Fence accepts before reading item flags')
    }
  for (const itemFlags of [0x80008000, 0x80008000 | 0]) {
    const f = fixture({ npcFlags: 0x80000000 | 0, itemFlags })
    assert.equal(evaluate(f).result, false)
    assert.deepEqual(f.calls, ordinaryOrder)
  }
})

test('only native BuyObject result1 allows the source buy list, whose refusal stops before Fence/Stolen', () => {
  for (const buyResult of [0, 2, -1, -0x80000000, 0x7fffffff]) {
    const f = fixture({ buyResult })
    assert.equal(evaluate(f).result, false)
    assert.deepEqual(f.calls, ordinaryOrder.slice(0, 4))
    assert.equal(f.hookRequests.length, 1)
  }
  const f = fixture({ sourceAccepted: false, npcFlags: 0x4000 })
  assert.equal(evaluate(f).result, false)
  assert.deepEqual(f.calls, ordinaryOrder.slice(0, 5))
})

test('Expert and Master bypass exactly BuyObject17 and source acceptance while retaining raw/AID and final Stolen gates', () => {
  for (const training of [2, 3])
    for (const [npcFlags, itemFlags, accepted] of [
      [0, 0, true],
      [0, 0x8000, false],
      [0x4000, 0x8000, true],
    ] as const) {
      const f = fixture({ training, buyResult: 0, sourceAccepted: false, npcFlags, itemFlags })
      const prepared = f.prepare(host => {
        host.invokeBuyObject = () => {
          throw Error('Expert must bypass BuyObject17')
        }
        host.acceptsInventorySource = () => {
          throw Error('Expert must bypass the source buy list')
        }
        return sale.acceptOriginalMerchantSale(host, request())
      })
      assert.equal(prepared.result, accepted)
      assert.equal(f.hookRequests.length, 0)
      assert.deepEqual(f.calls, [
        'worth:item',
        'aid:item',
        'training:pc',
        'npcFlags:npc',
        ...(npcFlags & 0x4000 ? [] : ['itemFlags:item']),
      ])
    }
  const apprentice = fixture({ training: 1 })
  assert.equal(evaluate(apprentice).result, true)
  assert.deepEqual(apprentice.calls, ordinaryOrder)
})

test('final Fence/Stolen reads observe changes from both real BuyObject hooks and later source acceptance', () => {
  const fence = fixture({ itemFlags: 0x8000 })
  fence.settings.hook = (_ctx, facts) => {
    facts.npcFlags = 0x4000
  }
  const fenced = fence.prepare(host => {
    host.readItemFlags = () => {
      throw Error('Fence must short circuit item flags')
    }
    return sale.acceptOriginalMerchantSale(host, request())
  })
  assert.equal(fenced.result, true)
  assert.deepEqual(fence.calls, ordinaryOrder.slice(0, -1))
  const cleared = fixture({ npcFlags: 0x4000 })
  cleared.settings.hook = (_ctx, facts) => {
    facts.npcFlags = 0
  }
  cleared.settings.sourceHook = facts => {
    facts.itemFlags = 0x8000
  }
  assert.equal(evaluate(cleared).result, false)
  assert.deepEqual(cleared.calls, ordinaryOrder)
  const laterFence = fixture({ npcFlags: 0x4000, itemFlags: 0x8000 })
  laterFence.settings.hook = (_ctx, facts) => {
    facts.npcFlags = 0
  }
  laterFence.settings.sourceHook = facts => {
    facts.npcFlags = 0x4000
  }
  assert.equal(evaluate(laterFence).result, true)
  assert.deepEqual(laterFence.calls, ordinaryOrder.slice(0, -1))
  const cleaned = fixture({ itemFlags: 0x8000 })
  cleaned.settings.sourceHook = facts => {
    facts.itemFlags = 0
  }
  assert.equal(evaluate(cleaned).result, true)
  assert.deepEqual(cleaned.calls, ordinaryOrder)
})

test('early worth/AID/training are captured once while post-hook source and final flags use current candidate facts', () => {
  const f = fixture()
  f.settings.hook = (_ctx, facts) => {
    facts.rawWorth = 0
    facts.currentAid = 0x60000400
    facts.training = 3
  }
  const prepared = evaluate(f)
  assert.equal(prepared.result, true)
  assert.deepEqual(f.calls, ordinaryOrder)
  prepared.tx.commit()
  assert.equal(f.live().rawWorth, 0)
  assert.equal(f.live().currentAid, 0x60000400)
  assert.equal(f.live().training, 3)
})

test('ordinary refusal preserves valid staged BuyObject effects for its caller to commit or roll back', () => {
  const f = fixture({ sourceAccepted: false }),
    before = f.live(),
    snapshot = JSON.stringify(f.engine.snapshot())
  f.settings.hook = (ctx, facts) => {
    facts.hookWrites++
    ctx.shared.variable(8).value = ctx.game.random(1, 100)
    ctx.ui.message('BuyObject17 staged')
  }
  const prepared = evaluate(f)
  assert.equal(prepared.result, false)
  assert.equal(f.live() === before, true)
  prepared.tx.commit()
  assert.equal(f.live().hookWrites, 1)
  assert.notEqual(JSON.stringify(f.engine.snapshot()), snapshot)
  assert.deepEqual(f.published, [])
  assert.deepEqual(f.messages, [])
  prepared.tx.rollback()
  assert.equal(f.live() === before, true)
  assert.equal(JSON.stringify(f.engine.snapshot()), snapshot)
  assert.deepEqual(f.published, [])
  assert.deepEqual(f.messages, [])
})

test('every invalid callback result poisons caught failures and discards earlier real participant, script and RNG writes', async () => {
  const common: (() => unknown)[] = [
    () => undefined,
    () => null,
    () => '1',
    () => true,
    () => 1n,
    () => ({}),
    () => new Number(1),
    () => Promise.resolve(1),
    () => ({ then() {} }),
    () => Promise.reject(Error('owned invalid async sale read')),
  ]
  const numeric = [() => NaN, () => Infinity, () => 1.25]
  const cases: { name: Exclude<keyof Host, 'guard'>; bad: (() => unknown)[] }[] = [
    { name: 'readRawWorth', bad: [...common, ...numeric, () => -0x80000001, () => 0x80000000] },
    { name: 'readCurrentAid', bad: [...common, ...numeric, () => -0x80000001, () => 0x100000000] },
    { name: 'readSellerHaggleTraining', bad: [...common, ...numeric, () => -1, () => 4] },
    { name: 'invokeBuyObject', bad: [...common, ...numeric, () => -0x80000001, () => 0x80000000] },
    { name: 'acceptsInventorySource', bad: [...common.filter((_value, index) => index !== 3), () => 0, () => 1] },
    { name: 'readNpcFlags', bad: [...common, ...numeric, () => -0x80000001, () => 0x100000000] },
    { name: 'readItemFlags', bad: [...common, ...numeric, () => -0x80000001, () => 0x100000000] },
  ]
  for (const { name, bad } of cases)
    for (const makeBad of bad) {
      const f = fixture(),
        before = f.live(),
        facts = JSON.stringify(before),
        snapshot = JSON.stringify(f.engine.snapshot())
      let caught = false
      assert.throws(
        () =>
          f.prepare((host, draft) => {
            draft.invoke({ scriptId: 'owned:sale', entryLine: 0 })
            ;(host as any)[name] = () => makeBad()
            try {
              sale.acceptOriginalMerchantSale(host, request())
            } catch {
              caught = true
            }
          }),
        `${name} rejects invalid runtime output even when its caller catches the fault`,
      )
      assert.equal(caught, true)
      assert.equal(f.live() === before, true, `${name} preserves the live identity`)
      assert.equal(JSON.stringify(f.live()), facts)
      assert.equal(JSON.stringify(f.engine.snapshot()), snapshot)
      assert.deepEqual(f.published, [])
      assert.deepEqual(f.messages, [])
    }
  await new Promise<void>(resolve => setImmediate(resolve))
})

test('late participant failure and explicit committed rollback restore hook state, native RNG and script cells without publication', () => {
  for (const lateFault of [true, false]) {
    const f = fixture(),
      before = f.live(),
      snapshot = JSON.stringify(f.engine.snapshot())
    f.settings.hook = (ctx, facts) => {
      facts.hookWrites++
      facts.npcFlags = 0x4000
      ctx.shared.variable(9).value = ctx.game.random(1, 100)
      ctx.ui.message('late sale effect')
    }
    const prepared = evaluate(f, lateFault)
    assert.equal(prepared.result, true)
    assert.equal(f.live() === before, true)
    if (lateFault) assert.throws(() => prepared.tx.commit(), /owned late sale participant fault/)
    else {
      prepared.tx.commit()
      assert.equal(f.live().hookWrites, 1)
      assert.notEqual(JSON.stringify(f.engine.snapshot()), snapshot)
      prepared.tx.rollback()
    }
    assert.equal(f.live() === before, true, 'failed or rewound sale restores the exact bounded host identity')
    assert.equal(JSON.stringify(f.engine.snapshot()), snapshot)
    assert.deepEqual(f.published, [])
    assert.deepEqual(f.messages, [])
  }
})
