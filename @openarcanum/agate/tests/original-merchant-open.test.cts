// SPDX-License-Identifier: GPL-3.0-or-later
// Owned host candidates compose real ScriptDraft, Gold and arrangement kernels.
import type * as Merchant from '../dist-types/server/trade/OriginalMerchantOpen'
import type {
  ScriptTransactionDraft,
  ServerScriptContext,
  ScriptDefinition,
} from '../dist-types/shared/scripting/ScriptApi'
import type { OriginalGoldTransferHost } from '../dist-types/server/trade/OriginalGoldTransfer'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let merchant: typeof Merchant,
  Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default,
  gold: typeof import('../dist-types/server/trade/OriginalGoldTransfer'),
  arrangement: typeof import('../dist-types/server/trade/OriginalInventoryArrangement'),
  flow: typeof import('../dist-types/shared/scripting/ScriptApi').flow
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export * as merchant from './server/trade/OriginalMerchantOpen';export * as gold from './server/trade/OriginalGoldTransfer';export * as arrangement from './server/trade/OriginalInventoryArrangement';export {default as Engine} from './shared/scripting/ScriptEngine';export {flow} from './shared/scripting/ScriptApi';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-merchant-open.ts',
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
  ;({ merchant, gold, arrangement, Engine, flow } = compiled.exports)
})
interface Item {
  id: string
  type: 'Gold' | 'Generic'
  ownerId: string | null
  quantity: number
  flags: number
  location: number
  columns: number
  rows: number
  destroyed: boolean
}
interface State {
  generation: number
  dialogue: boolean
  met: boolean
  substitute: string | null
  leader: string | null
  pcLeader: string | null
  items: Map<string, Item>
  inventories: Map<string, string[]>
  cache: Map<string, string | null>
  leases: Map<string, Merchant.OriginalMerchantLease>
  timers: { type: 22; targetId: string; dueGameMs: number }[]
  allocator: number
  otherOwners: number
  stolen: boolean
  stockLocked: boolean
  trapAttachment: string
}
const request = (): Merchant.OriginalMerchantOpenRequest => ({
  sessionId: 'owned:session',
  ownerGeneration: 7,
  pcId: 'pc',
  merchantId: 'merchant',
})
function fixture() {
  const row = (id: string, ownerId: string, type: Item['type'] = 'Generic', quantity = 0, location = 3): Item => ({
    id,
    type,
    ownerId,
    quantity,
    flags: 0x180,
    location,
    columns: type === 'Gold' ? 2 : 1,
    rows: id === 'wine' ? 3 : 1,
    destroyed: false,
  })
  const items = [
    row('pc-gold', 'pc', 'Gold', 400),
    ...Array.from({ length: 7 }, (_, index) => row(`merchant-item-${index}`, 'merchant')),
    row('stock-gold', 'stock', 'Gold', 1143, 0),
    row('wine', 'stock', 'Generic', 0, 17),
    row('herb', 'stock', 'Generic', 0, 4),
    row('other', 'other-stock', 'Generic'),
  ]
  let state: State = {
    generation: 7,
    dialogue: true,
    met: false,
    substitute: 'stock',
    leader: null,
    pcLeader: null,
    items: new Map(items.map(item => [item.id, item])),
    inventories: new Map(
      ['pc', 'merchant', 'stock', 'other-stock'].map(owner => [
        owner,
        items.filter(item => item.ownerId === owner).map(item => item.id),
      ]),
    ),
    cache: new Map([
      ['pc', 'pc-gold'],
      ['merchant', null],
    ]),
    leases: new Map(),
    timers: [
      { type: 22, targetId: 'stock', dueGameMs: 1 },
      { type: 22, targetId: 'other-stock', dueGameMs: 2 },
    ],
    allocator: 0,
    otherOwners: 0,
    stolen: false,
    stockLocked: true,
    trapAttachment: 'owned:trap',
  }
  let current: { after: State; sealed: boolean; fingerprint: string; baseline: string; before: State } | undefined,
    hook: ((ctx: ServerScriptContext, candidate: State) => void) | null = null,
    destroyVeto = false,
    refreshEligible = true,
    fault = '',
    badResult: unknown = undefined,
    dragged = false
  const calls: unknown[][] = [],
    messages: string[] = []
  const encode = (value: State) =>
    JSON.stringify({
      ...value,
      items: [...value.items],
      inventories: [...value.inventories],
      cache: [...value.cache],
      leases: [...value.leases],
    })
  const candidate = () => {
    assert.ok(current)
    return current.after
  }
  const mutation = (name: string, ...args: unknown[]) => {
    calls.push([name, ...args])
    if (fault === name) throw new Error('owned host failed ' + name)
    return badResult
  }
  const definition: ScriptDefinition = {
    id: 'owned:gold-hook',
    name: 'Owned Gold Insert21',
    realm: 'server',
    entryPoints: {
      0: ctx => {
        calls.push(['insert21', ctx.attachee!.id, ctx.triggerer!.id])
        ctx.ui.message('Owned Gold hook')
        hook?.(ctx, candidate())
        return flow.skipDefault()
      },
    },
  }
  const script = new Engine({
    host: {
      getObject: id => {
        const item = current?.after.items.get(id) ?? state.items.get(id)
        return item
          ? { id, type: item.type, prototype: item.type === 'Gold' ? 9076 : 9007 }
          : ['pc', 'merchant'].includes(id)
            ? { id, type: id === 'pc' ? 'Pc' : 'Npc' }
            : null
      },
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation: value => {
        assert.ok(value.type === 'message')
        messages.push(value.text)
      },
      finalizeDraft() {
        if (current) {
          current.fingerprint = encode(current.after)
          current.sealed = true
        }
      },
    },
    resolver: {
      contentIdentity: 'owned-merchant-opening',
      resolve: id => (id === definition.id ? definition : undefined),
    },
  })
  script.registerAttachment('stock-gold#21', { scriptId: definition.id })
  function host(draft: ScriptTransactionDraft): Merchant.OriginalMerchantOpenHost {
    const firstGold = (owner: string) => {
      const after = candidate(),
        id =
          owner === 'stock' || owner === 'other-stock'
            ? after.inventories.get(owner)!.find(id => after.items.get(id)!.type === 'Gold')
            : after.cache.get(owner)
      const item = id ? after.items.get(id)! : null
      return item && !item.destroyed ? { id: item.id, ownerId: owner, quantity: item.quantity } : null
    }
    const goldHost: OriginalGoldTransferHost = {
      guard: action => draft.guard(action),
      readPile: firstGold,
      invoke(value) {
        const binding = draft.attachmentBinding(`${value.attacheeId}#21`)
        return binding
          ? draft.invoke({
              scriptId: binding.scriptId,
              attachmentId: binding.id,
              attachmentPoint: 21,
              triggererId: value.triggererId,
              attacheeId: value.attacheeId,
              playerId: 'pc',
            })
          : true
      },
      setQuantity(id, quantity) {
        candidate().items.get(id)!.quantity = quantity
      },
      destroy(id) {
        if (destroyVeto) return
        const item = candidate().items.get(id)!
        item.destroyed = true
        candidate().inventories.set(
          item.ownerId!,
          candidate()
            .inventories.get(item.ownerId!)!
            .filter(entry => entry !== id),
        )
        if (candidate().cache.get(item.ownerId!) === id) candidate().cache.set(item.ownerId!, null)
        item.ownerId = null
      },
      recipientPose: () => ({ mapId: 'Owned', location: [3, 9] }),
      create(value) {
        const id = `born-gold-${++candidate().allocator}`
        candidate().items.set(id, row(id, '', 'Gold', value.quantity))
        candidate().items.get(id)!.ownerId = null
        return { id, quantity: value.quantity }
      },
      transferCreatedGold(id, owner) {
        const item = candidate().items.get(id)!
        item.ownerId = owner
        candidate().inventories.get(owner)!.push(id)
        candidate().cache.set(owner, id)
        return { ok: true }
      },
    }
    return {
      guard: action => draft.guard(action),
      assertCanOpen(value) {
        mutation('admission')
        assert.equal(value.ownerGeneration, candidate().generation)
        assert.equal(value.pcId, 'pc')
        assert.equal(value.merchantId, 'merchant')
      },
      stageDialogueClose(pc, npc) {
        const result = mutation('dialogue-close', pc, npc)
        candidate().dialogue = false
        candidate().met = true
        return result as void
      },
      readHolderType(owner) {
        calls.push(['holder', owner])
        return owner === 'pc' ? 'Pc' : owner === 'merchant' ? 'Npc' : 'Container'
      },
      resolveSubstitute() {
        calls.push(['substitute', candidate().substitute])
        return candidate().substitute
      },
      readFirstGold(owner) {
        const pile = firstGold(owner)
        calls.push(['gold-scan', owner, pile?.id ?? null])
        return pile
      },
      stageGoldTransfer(value) {
        const result = mutation('gold-transfer', value)
        assert.equal(firstGold(value.fromId)!.id, value.pileId)
        const staged = gold.stageOriginalGoldTransfer(goldHost, {
          fromId: value.fromId,
          toId: value.toId,
          amount: value.amount,
        })
        assert.equal(staged.kind, 'staged')
        return result as void
      },
      readImmediateLeader() {
        calls.push(['immediate-leader'])
        return candidate().leader
      },
      readPcLeader() {
        calls.push(['pc-leader'])
        return candidate().pcLeader
      },
      readInventory(owner) {
        calls.push(['inventory', owner])
        return candidate().inventories.get(owner)!
      },
      stageIdentify(id) {
        const result = mutation('identify', id)
        candidate().items.get(id)!.flags |= 1
        return result as void
      },
      stageLease(lease) {
        const result = mutation('lease', lease)
        candidate().leases.set(lease.pcId, lease)
        return result as void
      },
      readLease(pc) {
        return candidate().leases.get(pc) ?? null
      },
      readUiOwnerCount() {
        calls.push(['ui-owner-count'])
        return candidate().otherOwners + candidate().leases.size
      },
      stageRepairInventory(owner) {
        const result = mutation('repair', owner),
          ids = candidate().inventories.get(owner)!
        // Explicit already-valid owned inventory proof for5761D0's no-op path.
        assert.equal(new Set(ids).size, ids.length)
        assert.ok(ids.every(id => candidate().items.get(id)!.ownerId === owner))
        return result as void
      },
      stageArrangeInventory(owner, direction) {
        mutation('arrange', owner, direction)
        return arrangement.stageOriginalInventoryArrangement(
          {
            guard: action => draft.guard(action),
            readHolderType: () => (owner === 'merchant' ? 'Npc' : 'Container'),
            readEntries: () =>
              candidate()
                .inventories.get(owner)!
                .map(id => ({ id, inventoryLocation: candidate().items.get(id)!.location })),
            readFootprint: id => {
              const item = candidate().items.get(id)!
              return { columns: item.columns, rows: item.rows }
            },
            stageLocations(_owner, locations) {
              for (const location of locations)
                candidate().items.get(location.id)!.location = location.inventoryLocation
            },
          },
          { ownerId: owner, direction },
        )
      },
      stageStockRefresh(owner) {
        const result = mutation('refresh-gate', owner)
        if (refreshEligible) {
          candidate().timers = candidate().timers.filter(timer => timer.targetId !== owner)
          candidate().timers.push({
            type: 22,
            targetId: owner,
            dueGameMs: draft.gameClockMs() + draft.random(43200000, 86400000),
          })
        }
        return result as void
      },
      stageClearItemStolen(pc) {
        const result = mutation('stolen', pc)
        candidate().stolen = false
        return result as void
      },
      stageReleaseLease(lease) {
        const result = mutation('release', lease)
        candidate().leases.delete(lease.pcId)
        return result as void
      },
      assertNoDraggedItem() {
        mutation('drag')
        if (dragged) throw new Error('owned drag still active')
      },
    }
  }
  function prepare<T>(
    action: (value: Merchant.OriginalMerchantOpenHost, draft: ScriptTransactionDraft) => T,
    lateFault = false,
  ) {
    let result!: T
    const tx = script.prepareDraft(draft => {
      const before = state,
        baseline = encode(before),
        after = structuredClone(before),
        row = { before, after, baseline, sealed: false, fingerprint: '' }
      current = row
      draft.enlist({
        apply() {
          assert.ok(row.sealed)
          assert.strictEqual(state, before)
          assert.equal(encode(state), baseline)
          state = after
        },
        preflightRollback() {
          assert.strictEqual(state, after)
          assert.equal(encode(state), row.fingerprint)
        },
        rollback() {
          if (state === after) state = before
        },
      })
      result = action(host(draft), draft)
      if (lateFault)
        draft.enlist({
          apply() {
            throw new Error('owned late apply fault')
          },
          rollback() {},
        })
    })
    return { tx, result }
  }
  return {
    script,
    calls,
    messages,
    prepare,
    get state() {
      return state
    },
    get current() {
      return candidate()
    },
    get hook() {
      return hook
    },
    set hook(value: typeof hook) {
      hook = value
    },
    get destroyVeto() {
      return destroyVeto
    },
    set destroyVeto(value: boolean) {
      destroyVeto = value
    },
    get refreshEligible() {
      return refreshEligible
    },
    set refreshEligible(value: boolean) {
      refreshEligible = value
    },
    get fault() {
      return fault
    },
    set fault(value: string) {
      fault = value
    },
    get badResult() {
      return badResult
    },
    set badResult(value: unknown) {
      badResult = value
    },
    get dragged() {
      return dragged
    },
    set dragged(value: boolean) {
      dragged = value
    },
  }
}
const open = (f: ReturnType<typeof fixture>, lateFault = false) =>
  f.prepare(host => merchant.stageOriginalMerchantOpen(host, request()), lateFault)

test('native opening stages close, real Gold, identifyALL, lease, repairs, arrangement and saved refresh in order', () => {
  const f = fixture(),
    before = f.state,
    originalStock = [...before.inventories.get('stock')!],
    script = f.script.snapshot(),
    { tx, result } = open(f)
  assert.strictEqual(f.state, before)
  assert.deepEqual(f.script.snapshot(), script)
  assert.deepEqual(f.messages, [])
  assert.deepEqual(result, { ...request(), mode: 'barter', stockId: 'stock' })
  assert.ok(Object.isFrozen(result))
  const effects = f.calls.filter(call =>
    [
      'dialogue-close',
      'gold-transfer',
      'insert21',
      'identify',
      'lease',
      'repair',
      'arrange',
      'refresh-gate',
      'stolen',
    ].includes(String(call[0])),
  )
  assert.deepEqual(
    effects.map(call => call[0]),
    [
      'dialogue-close',
      'gold-transfer',
      'insert21',
      ...Array(10).fill('identify'),
      'lease',
      'repair',
      'repair',
      'arrange',
      'refresh-gate',
      'stolen',
    ],
  )
  assert.deepEqual(effects.find(call => call[0] === 'gold-transfer')![1], {
    fromId: 'stock',
    toId: 'merchant',
    pileId: 'stock-gold',
    amount: 1143,
  })
  tx.commit()
  assert.equal(f.state.dialogue, false)
  assert.equal(f.state.met, true)
  assert.equal(f.state.items.get('stock-gold')!.destroyed, true)
  assert.equal(f.state.items.get('stock-gold')!.quantity, 1143)
  const npcGold = f.state.items.get(f.state.cache.get('merchant')!)!
  assert.equal(npcGold.quantity, 1143)
  assert.equal(npcGold.flags, 0x181)
  assert.deepEqual(f.state.inventories.get('merchant'), [...before.inventories.get('merchant')!, npcGold.id])
  assert.deepEqual(
    f.state.inventories.get('stock'),
    originalStock.filter(id => id !== 'stock-gold'),
  )
  assert.equal(f.state.items.get('wine')!.location, 0)
  assert.equal(f.state.items.get('wine')!.flags, 0x181)
  assert.equal(f.state.stockLocked, true)
  assert.equal(f.state.trapAttachment, 'owned:trap')
  assert.equal(f.state.timers.filter(timer => timer.targetId === 'stock').length, 1)
  assert.deepEqual(
    f.state.timers.find(timer => timer.targetId === 'other-stock'),
    before.timers[1],
  )
  assert.ok(f.state.timers.find(timer => timer.targetId === 'stock')!.dueGameMs >= 43200000)
  assert.ok(f.state.timers.find(timer => timer.targetId === 'stock')!.dueGameMs <= 86400000)
  tx.flushEffects()
  assert.deepEqual(f.messages, ['Owned Gold hook'])
})

test('Gold hooks retarget the later substitute while identification uses the captured first holder and identifies newly born Gold', () => {
  const f = fixture()
  f.hook = (ctx, state) => {
    assert.equal(ctx.attachee!.id, 'stock-gold')
    assert.equal(ctx.triggerer!.id, 'merchant')
    state.substitute = 'other-stock'
  }
  const { tx, result } = open(f)
  tx.commit()
  assert.equal(result.stockId, 'other-stock')
  assert.equal(f.state.items.get('wine')!.flags & 1, 1)
  assert.equal(f.state.items.get('other')!.flags & 1, 0)
  assert.equal(f.state.items.get(f.state.cache.get('merchant')!)!.flags & 1, 1)
  assert.deepEqual(
    f.calls.filter(call => call[0] === 'substitute'),
    [
      ['substitute', 'stock'],
      ['substitute', 'other-stock'],
    ],
  )
  assert.deepEqual(
    f.calls.filter(call => call[0] === 'repair').map(call => call[1]),
    ['pc', 'other-stock'],
  )
})

test('typed Gold sweep rereads the current source list and credits multiple retained piles in native order', () => {
  const f = fixture(),
    source = f.state.items.get('stock-gold')!
  f.state.items.set('second-stock-gold', { ...source, id: 'second-stock-gold', quantity: 37, location: 6 })
  f.state.inventories.get('stock')!.push('second-stock-gold')
  open(f).tx.commit()
  assert.deepEqual(
    f.calls
      .filter(call => call[0] === 'gold-transfer')
      .map(call => (call[1] as { pileId: string; amount: number }).amount),
    [1143, 37],
  )
  assert.equal(f.state.items.get(f.state.cache.get('merchant')!)!.quantity, 1180)
  assert.equal(f.state.items.get('stock-gold')!.destroyed, true)
  assert.equal(f.state.items.get('second-stock-gold')!.destroyed, true)
  assert.equal(
    f.state.inventories.get('stock')!.some(id => f.state.items.get(id)!.type === 'Gold'),
    false,
  )
  assert.equal(
    f.state.allocator,
    1,
    'second credit uses the real cached merchant Gold instead of another wallet or pile',
  )
})

test('recursive PC leader gates identifyALL independently of the immediate exact-PC arrangement exemption', () => {
  for (const [leader, pcLeader, identifies, arranges] of [
    [null, null, true, true],
    ['pc', 'pc', false, false],
    ['other-npc', null, true, true],
    ['other-npc', 'pc', false, true],
  ] as const) {
    const f = fixture()
    f.state.leader = leader
    f.state.pcLeader = pcLeader
    open(f).tx.commit()
    assert.equal(
      f.calls.some(call => call[0] === 'identify'),
      identifies,
    )
    assert.equal(
      f.calls.some(call => call[0] === 'arrange'),
      arranges,
    )
    assert.equal(f.state.items.get('stock-gold')!.destroyed, true, 'Gold sweep precedes the identify leader gate')
  }
})

test('absent substitute uses merchant stock without inventing a Gold sweep or losing identification', () => {
  const f = fixture()
  f.state.substitute = null
  const { tx, result } = open(f)
  tx.commit()
  assert.equal(result.stockId, 'merchant')
  assert.equal(
    f.calls.some(call => call[0] === 'gold-scan'),
    false,
  )
  assert.equal(f.state.items.get('stock-gold')!.destroyed, false)
  assert.deepEqual(
    f.calls.filter(call => call[0] === 'inventory'),
    [['inventory', 'merchant']],
  )
})

test('two UI owners skip arrangement and a native no-room result preserves every icon position while opening', () => {
  const shared = fixture()
  shared.state.otherOwners = 1
  open(shared).tx.commit()
  assert.equal(
    shared.calls.some(call => call[0] === 'arrange'),
    false,
  )
  const full = fixture()
  full.state.items.get('wine')!.columns = 11
  const location = full.state.items.get('wine')!.location
  open(full).tx.commit()
  assert.equal(full.state.items.get('wine')!.location, location)
  assert.equal(full.state.leases.size, 1)
})

test('ineligible native refresh gate preserves saved matching events and consumes no scheduling RNG', () => {
  const f = fixture()
  f.refreshEligible = false
  const before = f.state.timers,
    rng = f.script.snapshot().rng
  open(f).tx.commit()
  assert.deepEqual(f.state.timers, before)
  assert.equal(f.script.snapshot().rng, rng)
  assert.equal(f.calls.filter(call => call[0] === 'refresh-gate').length, 1)
})

test('Destroy veto fails nonprogressing sweep and rolls back Gold credit/births, identification, meeting and hook messages', () => {
  const f = fixture()
  f.destroyVeto = true
  const before = f.state,
    script = f.script.snapshot()
  assert.throws(
    () =>
      f.prepare(host => {
        try {
          merchant.stageOriginalMerchantOpen(host, request())
        } catch {}
      }),
    /did not progress/,
  )
  assert.strictEqual(f.state, before)
  assert.equal(f.state.allocator, 0)
  assert.deepEqual(f.script.snapshot(), script)
  assert.deepEqual(f.messages, [])
})

test('zero/negative/wrong-owner Gold and oversized or malformed inventory facts cannot produce a partial opening', () => {
  for (const corrupt of ['zero', 'negative', 'owner', 'duplicate', 'sparse', 'oversized']) {
    const f = fixture(),
      before = f.state
    assert.throws(() =>
      f.prepare(host => {
        if (corrupt === 'zero') f.current.items.get('stock-gold')!.quantity = 0
        if (corrupt === 'negative') f.current.items.get('stock-gold')!.quantity = -1
        if (corrupt === 'owner') host.readFirstGold = () => ({ id: 'stock-gold', ownerId: 'foreign', quantity: 1143 })
        if (corrupt === 'duplicate') host.readInventory = () => ['wine', 'wine']
        if (corrupt === 'sparse') host.readInventory = () => Array(2)
        if (corrupt === 'oversized') host.readInventory = () => Array(961)
        try {
          merchant.stageOriginalMerchantOpen(host, request())
        } catch {}
      }),
    )
    assert.strictEqual(f.state, before)
    assert.deepEqual(f.messages, [])
  }
})

test('every required source capability is mandatory and callback faults identify their operation while poisoning caught errors', () => {
  for (const name of [
    'stageGoldTransfer',
    'stageIdentify',
    'stageRepairInventory',
    'stageArrangeInventory',
    'stageStockRefresh',
    'stageClearItemStolen',
  ] as const) {
    const f = fixture(),
      before = f.state
    assert.throws(
      () =>
        f.prepare(host => {
          ;(host as any)[name] = undefined
          try {
            merchant.stageOriginalMerchantOpen(host, request())
          } catch {}
        }),
      /missing/,
    )
    assert.strictEqual(f.state, before)
    assert.equal(
      f.calls.some(call => call[0] === 'dialogue-close'),
      false,
    )
  }
  for (const [fault, operation] of [
    ['dialogue-close', 'dialogue-close'],
    ['gold-transfer', 'gold-transfer'],
    ['identify', 'identify'],
    ['repair', 'repair-pc'],
    ['arrange', 'arrange-inventory'],
    ['refresh-gate', 'stock-refresh'],
    ['stolen', 'item-stolen'],
  ]) {
    const f = fixture()
    f.fault = fault!
    const before = f.state,
      script = f.script.snapshot()
    assert.throws(
      () =>
        f.prepare(host => {
          try {
            merchant.stageOriginalMerchantOpen(host, request())
          } catch {}
        }),
      (error: any) => error.message.includes(`Original merchant ${operation}:`),
    )
    assert.strictEqual(f.state, before)
    assert.deepEqual(f.script.snapshot(), script)
    assert.deepEqual(f.messages, [])
  }
})

test('asynchronous reads/effects and malformed effect or arrangement results reject without unhandled rejection or partial commit', async () => {
  for (const kind of ['effect', 'async-effect', 'async-read', 'arrangement']) {
    const f = fixture(),
      before = f.state
    assert.throws(() =>
      f.prepare(host => {
        if (kind === 'effect') f.badResult = true
        if (kind === 'async-effect') f.badResult = Promise.reject(new Error('owned late effect'))
        if (kind === 'async-read') host.resolveSubstitute = (() => Promise.reject(new Error('owned late read'))) as any
        if (kind === 'arrangement')
          host.stageArrangeInventory = (() => ({
            kind: 'arranged',
            locations: [{ id: 'wine', inventoryLocation: -1 }],
          })) as any
        try {
          merchant.stageOriginalMerchantOpen(host, request())
        } catch {}
      }),
    )
    assert.strictEqual(f.state, before)
    assert.deepEqual(f.messages, [])
  }
  await new Promise<void>(resolve => setImmediate(resolve))
})

test('late participant failure and reversible opening restore exact state, Gold objects, allocator, saved refresh and RNG', () => {
  const f = fixture(),
    before = f.state,
    items = before.items,
    script = f.script.snapshot(),
    failed = open(f, true)
  assert.throws(() => failed.tx.commit(), /owned late apply fault/)
  assert.strictEqual(f.state, before)
  assert.strictEqual(f.state.items, items)
  assert.deepEqual(f.script.snapshot(), script)
  assert.deepEqual(f.messages, [])
  const success = open(f)
  success.tx.commit()
  success.tx.rollback()
  assert.strictEqual(f.state, before)
  assert.strictEqual(f.state.items, items)
  assert.deepEqual(f.script.snapshot(), script)
})

test('private owner generation and a late superseded source ledger reject before replacement or stale rollback', () => {
  const f = fixture(),
    before = f.state,
    prepared = open(f)
  f.state.generation++
  assert.throws(() => prepared.tx.commit())
  assert.strictEqual(f.state, before)
  assert.equal(f.state.leases.size, 0)
  const g = fixture(),
    opened = open(g)
  opened.tx.commit()
  const committed = g.script.snapshot(),
    current = g.state
  g.state.items.get('wine')!.flags |= 2
  assert.throws(() => opened.tx.rollback())
  assert.strictEqual(g.state, current)
  assert.deepEqual(g.script.snapshot(), committed)
})

test('a late opening callback cannot replace the owner lease and publish a stale successful trade view', () => {
  const f = fixture(),
    before = f.state,
    script = f.script.snapshot()
  assert.throws(
    () =>
      f.prepare(host => {
        const clear = host.stageClearItemStolen
        host.stageClearItemStolen = pc => {
          clear(pc)
          const lease = f.current.leases.get(pc)!
          f.current.leases.set(pc, { ...lease, sessionId: 'owned:replacement', ownerGeneration: 8 })
        }
        try {
          merchant.stageOriginalMerchantOpen(host, request())
        } catch {}
      }),
    /superseded/,
  )
  assert.strictEqual(f.state, before)
  assert.deepEqual(f.script.snapshot(), script)
  assert.deepEqual(f.messages, [])
})

test('captured request and callback identities survive input mutation and opening remains isolated between worlds', () => {
  const f = fixture(),
    other = fixture(),
    input = request()
  const prepared = f.prepare(host => {
    const prior = host.assertCanOpen
    host.assertCanOpen = value => {
      prior(value)
      ;(input as any).merchantId = 'other'
      host.stageStockRefresh = () => {
        throw new Error('replaced callback')
      }
    }
    return merchant.stageOriginalMerchantOpen(host, input)
  })
  prepared.tx.commit()
  assert.equal(prepared.result.merchantId, 'merchant')
  assert.equal(f.state.leases.size, 1)
  assert.equal(other.state.leases.size, 0)
})

test('close releases the exact private lease to world without invoking dialogue or any source82 continuation', () => {
  const f = fixture(),
    opened = open(f)
  opened.tx.commit()
  f.calls.length = 0
  const before = f.state,
    closed = f.prepare(host => merchant.stageOriginalMerchantClose(host, opened.result))
  assert.strictEqual(f.state, before)
  assert.deepEqual(closed.result, { kind: 'closed', destination: 'world' })
  assert.ok(Object.isFrozen(closed.result))
  closed.tx.commit()
  assert.equal(f.state.leases.size, 0)
  assert.equal(f.state.met, true)
  assert.equal(f.state.dialogue, false)
  assert.deepEqual(
    f.calls.map(call => call[0]),
    ['drag', 'release'],
  )
  closed.tx.rollback()
  assert.strictEqual(f.state, before)
  assert.equal(f.state.leases.size, 1)
})

test('stale generation/session/PC/merchant/stock or active drag cannot release a newer lease', () => {
  for (const change of [
    { ownerGeneration: 8 },
    { sessionId: 'new-session' },
    { pcId: 'foreign' },
    { merchantId: 'foreign' },
    { stockId: 'foreign' },
  ]) {
    const f = fixture(),
      opened = open(f)
    opened.tx.commit()
    const before = f.state
    assert.throws(
      () =>
        f.prepare(host => {
          try {
            merchant.stageOriginalMerchantClose(host, { ...opened.result, ...change })
          } catch {}
        }),
      /stale/,
    )
    assert.strictEqual(f.state, before)
    assert.equal(f.state.leases.size, 1)
  }
  const f = fixture(),
    opened = open(f)
  opened.tx.commit()
  f.dragged = true
  const before = f.state
  assert.throws(
    () =>
      f.prepare(host => {
        try {
          merchant.stageOriginalMerchantClose(host, opened.result)
        } catch {}
      }),
    /owned drag/,
  )
  assert.strictEqual(f.state, before)
  assert.equal(f.state.leases.size, 1)
})
