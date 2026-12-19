// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof import('../dist-types/server/trade/OriginalDialogueMoney')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: "export * from './server/trade/OriginalDialogueMoney'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        loader: 'ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function fixture(balances: Record<string, number> = { pc: 400, npc: 20 }) {
  const selected = new Map<string, string>(),
    quantities = new Map<string, number>(),
    trace: unknown[][] = []
  for (const [owner, amount] of Object.entries(balances)) {
    selected.set(owner, owner + '-gold')
    quantities.set(owner + '-gold', amount)
  }
  let serial = 0,
    vetoDestroy = false,
    vetoInsert = false,
    insertHook: (() => void) | undefined
  const host = {
    guard: <T,>(action: () => T): T => action(),
    readPile: (owner: string) => {
      trace.push(['read', owner])
      const id = selected.get(owner)
      return id ? { id, quantity: quantities.get(id)! } : null
    },
    notifyInsertItem: (id: string, owner: string) => {
      trace.push(['Insert21', id, owner])
      insertHook?.()
      return !vetoInsert
    },
    setQuantity: (id: string, quantity: number) => {
      trace.push(['set', id, quantity])
      quantities.set(id, quantity)
    },
    destroy: (id: string) => {
      trace.push(['Destroy2', id])
      if (!vetoDestroy) for (const [owner, pile] of selected) if (pile === id) selected.delete(owner)
    },
    createAtRecipient: (owner: string, quantity: number) => {
      const id = 'created-' + ++serial
      trace.push(['create9056', owner, quantity, id])
      quantities.set(id, quantity)
      return id
    },
    transferCreated: (id: string, owner: string) => {
      trace.push(['transfer', id, owner])
      if (!vetoInsert) selected.set(owner, id)
      return !vetoInsert
    },
  }
  return {
    host,
    trace,
    selected,
    quantities,
    balance: (id: string) => quantities.get(selected.get(id)!) ?? 0,
    veto: (destroy: boolean, insert: boolean) => {
      vetoDestroy = destroy
      vetoInsert = insert
    },
    hook: (callback: () => void) => {
      insertHook = callback
    },
  }
}
test('DLG positive money credits the selected PC pile without a payer or Insert21 hook', () => {
  const f = fixture()
  assert.equal(api.transferOriginalScriptGold(f.host, null, 'pc', 200), true)
  assert.equal(f.balance('pc'), 600)
  assert.equal(f.balance('npc'), 20)
  assert.deepEqual(f.trace, [
    ['read', 'pc'],
    ['set', 'pc-gold', 600],
  ])
})
test('native missing cached payer falls through to credit but an insufficient existing pile does not', () => {
  const missing = fixture({ npc: 20 })
  assert.equal(api.transferOriginalScriptGold(missing.host, 'pc', 'npc', 1000), true)
  assert.equal(missing.balance('npc'), 1020)
  const present = fixture()
  assert.equal(api.transferOriginalScriptGold(present.host, 'pc', 'npc', 1000), false)
  assert.deepEqual(present.trace, [['read', 'pc']])
  assert.equal(present.balance('npc'), 20)
})
test('partial debit uses the pre-hook quantity and resolves credit fresh after the hook', () => {
  const f = fixture()
  f.hook(() => {
    f.quantities.set('pc-gold', 999)
    f.quantities.set('npc-gold', 70)
  })
  assert.equal(api.transferOriginalScriptGold(f.host, 'pc', 'npc', 200), true)
  assert.deepEqual(f.trace, [
    ['read', 'pc'],
    ['Insert21', 'pc-gold', 'npc'],
    ['set', 'pc-gold', 200],
    ['read', 'npc'],
    ['set', 'npc-gold', 270],
  ])
  assert.equal(f.balance('pc'), 200)
  assert.equal(f.balance('npc'), 270)
})
test('full debit calls high-level destruction and preserves its veto while continuing credit', () => {
  const f = fixture()
  f.veto(true, true)
  assert.equal(api.transferOriginalScriptGold(f.host, 'pc', 'npc', 400), true)
  assert.equal(f.balance('pc'), 400)
  assert.equal(f.balance('npc'), 420)
  assert.equal(
    f.trace.some(row => row[0] === 'Destroy2'),
    true,
  )
  assert.equal(
    f.trace.some(row => row[0] === 'set' && row[1] === 'pc-gold'),
    false,
  )
})
test('new credit creates basic9056 and ignores the normal transfer veto', () => {
  const f = fixture({})
  f.veto(false, true)
  assert.equal(api.transferOriginalScriptGold(f.host, null, 'pc', 200), true)
  assert.deepEqual(f.trace, [
    ['read', 'pc'],
    ['create9056', 'pc', 200, 'created-1'],
    ['transfer', 'created-1', 'pc'],
  ])
  assert.equal(f.balance('pc'), 0)
  assert.equal(f.quantities.get('created-1'), 200)
})
test('self transfer reads the post-debit recipient, including after a full destruction', () => {
  const partial = fixture()
  api.transferOriginalScriptGold(partial.host, 'pc', 'pc', 200)
  assert.equal(partial.balance('pc'), 400)
  const full = fixture()
  api.transferOriginalScriptGold(full.host, 'pc', 'pc', 400)
  assert.equal(full.balance('pc'), 400)
  assert.equal(full.selected.get('pc'), 'created-1')
})
test('a null recipient performs only the native debit, while zero touches no capabilities', () => {
  const f = fixture()
  assert.equal(api.transferOriginalScriptGold(f.host, 'pc', null, 200), true)
  assert.deepEqual(f.trace, [
    ['read', 'pc'],
    ['set', 'pc-gold', 200],
  ])
  f.trace.length = 0
  assert.equal(api.transferOriginalScriptGold(f.host, null, null, 0), true)
  assert.deepEqual(f.trace, [])
})
test('overflow, invalid quantities and non-synchronous decisions fault through the enclosing guard', () => {
  const f = fixture({ pc: 0x7fffffff })
  assert.throws(() => api.transferOriginalScriptGold(f.host, null, 'pc', 1), /INT32/)
  for (const amount of [-1, 0x80000000, NaN, 0.5])
    assert.throws(() => api.transferOriginalScriptGold(f.host, null, 'pc', amount), /INT32/)
  const invalid = fixture()
  const host = { ...invalid.host, notifyInsertItem: () => undefined as unknown as boolean }
  assert.throws(() => api.transferOriginalScriptGold(host, 'pc', 'npc', 1), /decision/)
  assert.deepEqual(invalid.trace, [['read', 'pc']])
})
test('negative DLG uses sampled PC balance and direct followers even when the PC transfer returned false', () => {
  const trace: unknown[][] = [],
    balances: Record<string, number> = { pc: 400, waiting: 1000, jilted: 0 }
  api.applyOriginalDialogueMoney(
    {
      guard: action => action(),
      money: id => {
        trace.push(['money', id])
        return balances[id]!
      },
      directFollowers: id => {
        trace.push(['followers', id])
        return ['waiting', 'jilted']
      },
      transfer: (from, to, amount) => {
        trace.push(['transfer', from, to, amount])
        return from !== 'pc'
      },
    },
    'pc',
    'npc',
    -1000,
  )
  assert.deepEqual(trace, [
    ['money', 'pc'],
    ['transfer', 'pc', 'npc', 1000],
    ['followers', 'pc'],
    ['money', 'waiting'],
    ['transfer', 'waiting', 'npc', 600],
  ])
})
test('follower snapshot is acquired after PC transfer and balances are sampled before each ignored result', () => {
  const trace: unknown[][] = [],
    followers = ['first', 'second', 'third'],
    balances: Record<string, number> = { pc: 10, first: 20, second: 30, third: 50 }
  api.applyOriginalDialogueMoney(
    {
      guard: action => action(),
      money: id => {
        trace.push(['money', id])
        return balances[id]!
      },
      directFollowers: () => {
        trace.push(['followers'])
        return followers
      },
      transfer: (from, to, amount) => {
        trace.push(['transfer', from, to, amount])
        if (from) balances[from] = 0
        if (from === 'first') followers.splice(1)
        return false
      },
    },
    'pc',
    'npc',
    -100,
  )
  assert.deepEqual(trace, [
    ['money', 'pc'],
    ['transfer', 'pc', 'npc', 100],
    ['followers'],
    ['money', 'first'],
    ['transfer', 'first', 'npc', 90],
    ['money', 'second'],
    ['transfer', 'second', 'npc', 70],
    ['money', 'third'],
    ['transfer', 'third', 'npc', 40],
  ])
})
test('positive, zero and already-covered DLG effects never enumerate followers', () => {
  const trace: unknown[][] = [],
    host = {
      guard: <T,>(action: () => T) => action(),
      money: () => 400,
      directFollowers: (): readonly string[] => {
        assert.fail('unexpected follower enumeration')
      },
      transfer: (from: string | null, to: string, amount: number) => {
        trace.push([from, to, amount])
        return false
      },
    }
  api.applyOriginalDialogueMoney(host, 'pc', 'npc', 200)
  api.applyOriginalDialogueMoney(host, 'pc', 'npc', 0)
  api.applyOriginalDialogueMoney(host, 'pc', 'npc', -400)
  assert.deepEqual(trace, [
    [null, 'pc', 200],
    ['pc', 'npc', 400],
  ])
})
export type {}
