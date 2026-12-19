// SPDX-License-Identifier: GPL-3.0-or-later
// Owned object identities and draft state; no original game payloads.
import type * as Transfer from '../dist-types/server/trade/OriginalWholeItemTransfer'
import type { ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let transfer: typeof Transfer, Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export * as transfer from './server/trade/OriginalWholeItemTransfer';export {default as Engine} from './shared/scripting/ScriptEngine';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-whole-item-transfer.ts',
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
  ;({ transfer, Engine } = compiled.exports)
})

function fixture(parent: string | null = 'shop-stock') {
  const calls: unknown[] = [],
    item = { parent, inventoryLocation: parent ? 9 : -1, permissionEffects: 0 }
  const host: Transfer.OriginalWholeItemTransferHost = {
    guard: prepare => prepare(),
    parent(id) {
      assert.equal(id, 'parcel')
      calls.push('parent')
      return item.parent
    },
    invoke(request) {
      calls.push(request)
      item.permissionEffects++
      return true
    },
    checkRemove(id) {
      assert.equal(id, 'parcel')
      calls.push('check-remove')
      return 0
    },
    checkInsert(id, recipient) {
      assert.equal(id, 'parcel')
      assert.equal(recipient, 'buyer')
      calls.push('check-insert')
      return { code: 0, inventoryLocation: 14 }
    },
    remove(id) {
      assert.equal(id, 'parcel')
      calls.push(['remove', item.parent])
      item.parent = null
      item.inventoryLocation = -1
    },
    pickup(id, recipient) {
      assert.equal(id, 'parcel')
      calls.push(['pickup', recipient])
    },
    insert(id, recipient, location) {
      assert.equal(id, 'parcel')
      calls.push(['insert', recipient, location])
      item.parent = recipient
      item.inventoryLocation = location
    },
    cancelDecay(id) {
      assert.equal(id, 'parcel')
      calls.push(['cancel-decay', item.parent])
    },
    scheduleDecay(id, delay) {
      assert.equal(id, 'parcel')
      calls.push(['schedule-decay', delay, item.parent])
    },
  }
  return { host, calls, item }
}

test('held whole transfer preserves native hook identities and default-slot operation order', () => {
  const f = fixture(),
    result = transfer.transferOriginalWholeItem(f.host, 'parcel', 'buyer')
  assert.deepEqual(result, { ok: true, source: 'held', inventoryLocation: 14 })
  assert.deepEqual(f.calls, [
    'parent',
    { attachmentPoint: 32, triggererId: 'shop-stock', attacheeId: 'buyer', extraObjectId: 'parcel' },
    'check-remove',
    'check-insert',
    ['remove', 'shop-stock'],
    ['insert', 'buyer', 14],
    ['cancel-decay', 'buyer'],
    ['schedule-decay', 172800000, 'buyer'],
  ])
  assert.equal(f.item.parent, 'buyer')
})

test('ground or freshly created item invokes Get4 and never performs held-removal checks', () => {
  const f = fixture(null)
  assert.deepEqual(transfer.transferOriginalWholeItem(f.host, 'parcel', 'buyer'), {
    ok: true,
    source: 'ground',
    inventoryLocation: 14,
  })
  assert.deepEqual(f.calls, [
    'parent',
    { attachmentPoint: 4, triggererId: 'buyer', attacheeId: 'parcel', extraObjectId: null },
    'check-insert',
    ['pickup', 'buyer'],
    ['insert', 'buyer', 14],
    ['cancel-decay', 'buyer'],
  ])
})

test('permission veto retains its own effects and performs no checks or ownership move', () => {
  for (const parent of ['shop-stock', null]) {
    const f = fixture(parent),
      invoke = f.host.invoke
    f.host.invoke = request => {
      invoke(request)
      return false
    }
    assert.deepEqual(transfer.transferOriginalWholeItem(f.host, 'parcel', 'buyer'), {
      ok: false,
      reason: 'script-veto',
    })
    assert.equal(f.item.permissionEffects, 1)
    assert.equal(f.item.parent, parent)
    assert.equal(f.calls.length, 2)
  }
})

test('native NoDrop rejection occurs after Transfer32 and before capacity or grid checks', () => {
  const f = fixture()
  f.host.checkRemove = () => {
    f.calls.push('no-drop')
    return transfer.originalWholeItemRemoveCheck(0x20, 9)
  }
  assert.deepEqual(transfer.transferOriginalWholeItem(f.host, 'parcel', 'buyer'), {
    ok: false,
    reason: 'cannot-remove',
    code: 11,
  })
  assert.equal(f.calls.length, 3)
  assert.equal(f.item.permissionEffects, 1)
  assert.equal(f.item.parent, 'shop-stock')
})

test('removal fields preserve NoDrop precedence and reject unreviewed worn restrictions', () => {
  assert.equal(transfer.originalWholeItemRemoveCheck(0x20, 1000), 11)
  assert.equal(transfer.originalWholeItemRemoveCheck(0x80000020, 1008), 11)
  assert.equal(transfer.originalWholeItemRemoveCheck(-2147483616, 1000), 11)
  for (const location of [1000, 1008])
    assert.throws(() => transfer.originalWholeItemRemoveCheck(0, location), /unequip policy/)
  for (const location of [-1, 0, 999, 1009]) assert.equal(transfer.originalWholeItemRemoveCheck(0, location), 0)
  for (const [flags, location] of [
    [2 ** 32, 0],
    [0, 2 ** 31],
    [0.5, 4],
    [0, NaN],
  ])
    assert.throws(() => transfer.originalWholeItemRemoveCheck(flags, location))
})

test('capacity, grid and source restriction rejections retain permission effects without removal', () => {
  for (const code of [1, 2, 15]) {
    const f = fixture()
    f.host.checkInsert = () => {
      f.calls.push('rejected-insert')
      return { code }
    }
    assert.deepEqual(transfer.transferOriginalWholeItem(f.host, 'parcel', 'buyer'), {
      ok: false,
      reason: 'cannot-insert',
      code,
    })
    assert.equal(f.item.parent, 'shop-stock')
    assert.equal(f.item.permissionEffects, 1)
    assert.equal(f.calls.length, 4)
  }
})

test('Transfer hook uses captured source while remove resolves its current candidate parent', () => {
  const f = fixture(),
    invoke = f.host.invoke
  f.host.invoke = request => {
    invoke(request)
    f.item.parent = 'hook-moved-stock'
    return true
  }
  transfer.transferOriginalWholeItem(f.host, 'parcel', 'buyer')
  assert.deepEqual(f.calls[1], {
    attachmentPoint: 32,
    triggererId: 'shop-stock',
    attacheeId: 'buyer',
    extraObjectId: 'parcel',
  })
  assert.deepEqual(f.calls[4], ['remove', 'hook-moved-stock'])
})

test('decay policy observes item placement after insertion hook rather than the requested owner', () => {
  const f = fixture(),
    insert = f.host.insert
  f.host.insert = (...args) => {
    insert(...args)
    f.item.parent = null
  }
  transfer.transferOriginalWholeItem(f.host, 'parcel', 'buyer')
  assert.deepEqual(f.calls.slice(-2), [
    ['cancel-decay', null],
    ['schedule-decay', 172800000, null],
  ])
})

test('conditional cancellation preserves an existing timer when a ground insertion hook keeps the item eligible', () => {
  const f = fixture(null),
    insert = f.host.insert
  let timer: object | null = { deadline: 12345 },
    scheduled = 0
  const before = timer
  f.host.insert = (...args) => {
    insert(...args)
    f.item.parent = null
  }
  f.host.cancelDecay = () => {
    if (f.item.parent !== null) timer = null
  }
  f.host.scheduleDecay = () => {
    scheduled++
  }
  transfer.transferOriginalWholeItem(f.host, 'parcel', 'buyer')
  assert.strictEqual(timer, before)
  assert.equal(scheduled, 0)
})

test('a permission hook dropping a held item keeps the captured held path and fresh removal', () => {
  const f = fixture(),
    invoke = f.host.invoke
  f.host.invoke = request => {
    invoke(request)
    f.item.parent = null
    return true
  }
  transfer.transferOriginalWholeItem(f.host, 'parcel', 'buyer')
  assert.deepEqual(f.calls[1], {
    attachmentPoint: 32,
    triggererId: 'shop-stock',
    attacheeId: 'buyer',
    extraObjectId: 'parcel',
  })
  assert.deepEqual(f.calls[4], ['remove', null])
  assert.deepEqual(f.calls.slice(-2), [
    ['cancel-decay', 'buyer'],
    ['schedule-decay', 172800000, 'buyer'],
  ])
  assert.equal(
    f.calls.some(row => Array.isArray(row) && row[0] === 'pickup'),
    false,
  )
})

test('malformed or asynchronous approval and insertion decisions fail before ownership mutations', () => {
  const corruptions: ((host: Transfer.OriginalWholeItemTransferHost) => void)[] = [
    host => {
      host.invoke = (() => Promise.resolve(true)) as unknown as typeof host.invoke
    },
    host => {
      host.checkRemove = () => -1
    },
    host => {
      host.checkRemove = (() => Promise.resolve(0)) as unknown as typeof host.checkRemove
    },
    host => {
      host.checkInsert = () => ({ code: NaN })
    },
    host => {
      host.checkInsert = () => ({ code: 0 })
    },
    host => {
      host.checkInsert = () => ({ code: 0, inventoryLocation: 960 })
    },
    host => {
      host.checkInsert = () => ({ code: 0, inventoryLocation: 1000 })
    },
    host => {
      host.checkInsert = (() =>
        Promise.resolve({ code: 0, inventoryLocation: 4 })) as unknown as typeof host.checkInsert
    },
  ]
  for (const corrupt of corruptions) {
    const f = fixture()
    corrupt(f.host)
    assert.throws(() => transfer.transferOriginalWholeItem(f.host, 'parcel', 'buyer'))
    assert.equal(f.item.parent, 'shop-stock')
  }
})

test('invalid retained identities fail before invoking game capabilities', () => {
  for (const id of ['', 'bad\u0000id', 'x'.repeat(2049)]) {
    const f = fixture()
    assert.throws(() => transfer.transferOriginalWholeItem(f.host, id, 'buyer'))
    assert.throws(() => transfer.transferOriginalWholeItem(f.host, 'parcel', id))
    assert.deepEqual(f.calls, [])
  }
})

test('whole transfer shares actual ScriptEngine preparation, commit and rollback with other effects', () => {
  const engine = new Engine({
    host: {
      getObject: () => null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
    },
    resolver: { contentIdentity: 'owned-transfer-drafts', resolve: () => undefined },
  })
  let state = { parent: 'shop-stock', coins: 30, reaction: 0 }
  const prepare = (lateFault = false) =>
    engine.prepareDraft((draft: ScriptTransactionDraft) => {
      const before = state,
        candidate = { ...state },
        f = fixture()
      f.host.guard = draft.guard
      draft.enlist({
        apply() {
          assert.strictEqual(state, before)
          state = candidate
        },
        rollback() {
          state = before
        },
      })
      f.host.invoke = () => {
        candidate.reaction++
        return true
      }
      f.host.insert = (_id, owner) => {
        candidate.parent = owner
        candidate.coins -= 12
      }
      transfer.transferOriginalWholeItem(f.host, 'parcel', 'buyer')
      if (lateFault)
        draft.enlist({
          apply() {
            throw new Error('late currency failure')
          },
          rollback() {},
        })
    })
  const before = state,
    prepared = prepare()
  assert.strictEqual(state, before)
  assert.deepEqual(state, { parent: 'shop-stock', coins: 30, reaction: 0 })
  prepared.commit()
  assert.deepEqual(state, { parent: 'buyer', coins: 18, reaction: 1 })
  prepared.rollback()
  assert.strictEqual(state, before)
  const failed = prepare(true)
  assert.throws(() => failed.commit(), /late currency failure/)
  assert.strictEqual(state, before)
  assert.deepEqual(state, { parent: 'shop-stock', coins: 30, reaction: 0 })
})

test('a thrown insertion hook abandons all earlier draft state before commit', () => {
  const engine = new Engine({
    host: {
      getObject: () => null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
    },
    resolver: { contentIdentity: 'owned-transfer-fault', resolve: () => undefined },
  })
  const committed = { parent: 'shop-stock', hookEffects: 0 }
  assert.throws(
    () =>
      engine.prepareDraft(draft => {
        const candidate = { ...committed },
          f = fixture()
        f.host.guard = draft.guard
        draft.enlist({
          apply() {
            Object.assign(committed, candidate)
          },
          rollback() {},
        })
        f.host.invoke = () => {
          candidate.hookEffects++
          return true
        }
        f.host.remove = () => {
          candidate.parent = ''
        }
        f.host.insert = () => {
          throw new Error('InsertItem fault')
        }
        transfer.transferOriginalWholeItem(f.host, 'parcel', 'buyer')
      }),
    /InsertItem fault/,
  )
  assert.deepEqual(committed, { parent: 'shop-stock', hookEffects: 0 })
})

test('a driver catching helper-owned rejection faults cannot commit earlier permission effects', () => {
  const engine = new Engine({
    host: {
      getObject: () => null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
    },
    resolver: { contentIdentity: 'owned-transfer-caught-fault', resolve: () => undefined },
  })
  let committed = 0
  assert.throws(
    () =>
      engine.prepareDraft(draft => {
        let candidate = 0
        const f = fixture()
        f.host.guard = draft.guard
        draft.enlist({
          apply() {
            committed = candidate
          },
          rollback() {
            committed = 0
          },
        })
        f.host.invoke = () => {
          candidate++
          return true
        }
        f.host.checkInsert = () => ({ code: 0, inventoryLocation: 1000 })
        try {
          transfer.transferOriginalWholeItem(f.host, 'parcel', 'buyer')
        } catch {
          /* Editable driver accidentally suppresses the error. */
        }
      }),
    /ordinary insertion/,
  )
  assert.equal(committed, 0)
})

test('draft guard returns synchronous values, preserves the first fault and revokes retained callbacks', () => {
  const engine = new Engine({
    host: {
      getObject: () => null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
    },
    resolver: { contentIdentity: 'owned-guard-contract', resolve: () => undefined },
  })
  let retained: ScriptTransactionDraft | null = null,
    callbackRan = false
  const prepared = engine.prepareDraft(draft => {
    retained = draft
    assert.deepEqual(
      draft.guard(() => ({ value: draft.guard(() => 7) })),
      { value: 7 },
    )
  })
  assert.throws(
    () =>
      retained!.guard(() => {
        callbackRan = true
      }),
    /no longer active/,
  )
  assert.equal(callbackRan, false)
  prepared.commit()
  let fault: unknown
  assert.throws(
    () =>
      engine.prepareDraft(draft => {
        try {
          draft.guard(() => {
            throw new Error('first orchestration fault')
          })
        } catch (error) {
          fault = error
        }
        try {
          draft.guard(() => {
            callbackRan = true
          })
        } catch (error) {
          assert.strictEqual(error, fault)
        }
      }),
    /first orchestration fault/,
  )
  assert.equal(callbackRan, false)
})

test('draft guard rejects asynchronous and noncallable preparation even when caught by the driver', async () => {
  const engine = new Engine({
    host: {
      getObject: () => null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
    },
    resolver: { contentIdentity: 'owned-guard-sync', resolve: () => undefined },
  })
  for (const callback of [
    () => Promise.resolve(7),
    () => Promise.reject(new Error('invalid async host rejection')),
    () => ({ then() {} }),
    null,
  ]) {
    assert.throws(
      () =>
        engine.prepareDraft(draft => {
          try {
            draft.guard(callback as () => unknown)
          } catch {
            /* The draft remains poisoned. */
          }
        }),
      /promise|synchronous host preparation/,
    )
  }
  await new Promise<void>(resolve => setImmediate(resolve))
})
