// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  OriginalAmmoInsertionHost,
  OriginalAmmoInsertionResult,
} from '../dist-types/server/trade/OriginalAmmoInsertion'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let insert: (
  host: OriginalAmmoInsertionHost,
  item: string,
  recipient: string,
  location: number,
) => OriginalAmmoInsertionResult
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: "export {insertOriginalAmmo} from './server/trade/OriginalAmmoInsertion';",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'original-ammo-insertion-tests.ts',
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
  insert = compiled.exports.insertOriginalAmmo
})
/** Controlled same-draft effects only. These callbacks supply no Source,
 * incarnation, hooks or inventory permission; real owners must prove them. */
function fixture(holder: 'Pc' | 'Npc' | 'Container' = 'Npc', match: string | null = null) {
  const initial = {
    quantities: { incoming: 2, stack: 5, old: 100, current: 7 } as Record<string, number>,
    entries: [] as { id: string; location: number }[],
    cache: null as string | null,
    ground: false,
    destroyed: false,
    checkWield: false,
    fanout: 0,
    notifies: 0,
    tail: 0,
  }
  let committed = structuredClone(initial),
    draft = structuredClone(initial),
    poisoned = false,
    fault: unknown,
    guards = 0
  const trace: any[][] = [],
    control = { match, veto: false, notifyResult: undefined as unknown }
  const host: OriginalAmmoInsertionHost = {
    guard<T>(body: () => T): T {
      guards++
      if (poisoned) throw fault
      try {
        return body()
      } catch (error) {
        poisoned = true
        fault = error
        throw error
      }
    },
    holderType(id) {
      trace.push(['holder', id])
      return holder
    },
    encumbrance(id) {
      trace.push(['encumbrance', id])
      return 2
    },
    findMatchingStack(id, to) {
      trace.push(['find', id, to])
      return control.match
    },
    quantity(id) {
      trace.push(['quantity', id])
      return draft.quantities[id]!
    },
    setQuantity(id, value) {
      trace.push(['set', id, value])
      draft.quantities[id] = value
    },
    groundIncomingAtRecipient(id, to) {
      trace.push(['ground', id, to])
      draft.ground = true
    },
    cacheIncoming(id, to) {
      trace.push(['cache', id, to])
      draft.cache = id
    },
    append(id, to, location) {
      trace.push(['append', id, to, location])
      draft.entries.push({ id, location })
    },
    checkEncumbrance(id, prior) {
      trace.push(['check-encumbrance', id, prior])
    },
    markCheckWield(id) {
      trace.push(['check-wield', id])
      draft.checkWield = true
    },
    inventoryChanged(id) {
      trace.push(['changed', id])
      draft.fanout++
    },
    notifyInsert(id, to) {
      trace.push(['insert21', id, to])
      draft.notifies++
      return control.notifyResult
    },
    destroy(id) {
      trace.push(['destroy2', id])
      if (!control.veto) draft.destroyed = true
    },
    finishAppend(id, to, location) {
      trace.push(['tail', id, to, location])
      draft.tail++
    },
  }
  return {
    host,
    trace,
    control,
    get draft() {
      return draft
    },
    get committed() {
      return committed
    },
    get guards() {
      return guards
    },
    commit() {
      if (poisoned) throw fault
      committed = structuredClone(draft)
    },
    rollback() {
      draft = structuredClone(committed)
    },
    initial,
  }
}

test('native Ammo NPC append caches before dense append and preserves the complete CheckWield and Insert tail order', () => {
  const f = fixture(),
    result = insert(f.host, 'incoming', 'npc', 17)
  assert.deepEqual(f.trace, [
    ['holder', 'npc'],
    ['encumbrance', 'npc'],
    ['find', 'incoming', 'npc'],
    ['cache', 'incoming', 'npc'],
    ['append', 'incoming', 'npc', 17],
    ['check-encumbrance', 'npc', 2],
    ['check-wield', 'npc'],
    ['changed', 'npc'],
    ['insert21', 'incoming', 'npc'],
    ['tail', 'incoming', 'npc', 17],
  ])
  assert.deepEqual(result, { sourceId: 'incoming', heldId: 'incoming', merged: false })
  assert.ok(Object.isFrozen(result))
  assert.equal(f.guards, 1)
  assert.deepEqual(f.committed, f.initial)
  f.commit()
  assert.deepEqual(f.committed.entries, [{ id: 'incoming', location: 17 }])
  assert.equal(f.committed.cache, 'incoming')
  assert.equal(f.committed.checkWield, true)
  assert.equal(f.committed.quantities.incoming, 2)
})

test('native Ammo PC append keeps cache and encumbrance ordering without setting NPC CheckWield', () => {
  const f = fixture('Pc')
  insert(f.host, 'incoming', 'pc', 119)
  f.commit()
  assert.deepEqual(
    f.trace.map(row => row[0]),
    ['holder', 'encumbrance', 'find', 'cache', 'append', 'check-encumbrance', 'changed', 'insert21', 'tail'],
  )
  assert.equal(f.committed.checkWield, false)
  assert.equal(f.committed.cache, 'incoming')
  assert.equal(f.committed.entries[0]!.location, 119)
  assert.equal(f.committed.tail, 1)
})

test('native Ammo Container append skips critter cache encumbrance and CheckWield capabilities', () => {
  const f = fixture('Container')
  f.host.encumbrance = () => {
    throw new Error('Container must not read encumbrance')
  }
  f.host.cacheIncoming = () => {
    throw new Error('Container must not touch a Critter cache')
  }
  f.host.checkEncumbrance = () => {
    throw new Error('Container must not check Critter encumbrance')
  }
  f.host.markCheckWield = () => {
    throw new Error('Container must not set CheckWield')
  }
  insert(f.host, 'incoming', 'container', 959)
  f.commit()
  assert.deepEqual(f.trace, [
    ['holder', 'container'],
    ['find', 'incoming', 'container'],
    ['append', 'incoming', 'container', 959],
    ['changed', 'container'],
    ['insert21', 'incoming', 'container'],
    ['tail', 'incoming', 'container', 959],
  ])
  assert.equal(f.committed.cache, null)
  assert.equal(f.committed.quantities.incoming, 2)
})

test('native Ammo merge uses signed32 addition and a Destroy veto retains the positive incoming pile without append effects', () => {
  const f = fixture('Npc', 'stack')
  f.draft.quantities.stack = 2147483647
  f.control.veto = true
  f.control.notifyResult = false
  const result = insert(f.host, 'incoming', 'npc', 18)
  f.commit()
  assert.deepEqual(f.trace, [
    ['holder', 'npc'],
    ['encumbrance', 'npc'],
    ['find', 'incoming', 'npc'],
    ['quantity', 'incoming'],
    ['quantity', 'stack'],
    ['set', 'stack', -2147483647],
    ['ground', 'incoming', 'npc'],
    ['changed', 'npc'],
    ['insert21', 'incoming', 'npc'],
    ['destroy2', 'incoming'],
  ])
  assert.deepEqual(result, { sourceId: 'incoming', heldId: 'stack', merged: true })
  assert.equal(f.committed.quantities.stack, -2147483647)
  assert.equal(f.committed.quantities.incoming, 2)
  assert.equal(f.committed.ground, true)
  assert.equal(f.committed.destroyed, false)
  assert.equal(f.committed.cache, null)
  assert.equal(f.committed.checkWield, false)
  assert.equal(f.committed.tail, 0)
  assert.deepEqual(f.committed.entries, [])
})

test('native Ammo insertion performs a fresh stack lookup after earlier room removal and reached encumbrance providers', () => {
  const f = fixture('Npc', 'old'),
    earlierRoomMatch = f.control.match
  // The enclosing617F0 operation owns these earlier providers. Their result is
  // intentionally not passed as authority to this66640 insertion invocation.
  f.trace.push(['outer-room', earlierRoomMatch])
  f.control.match = null
  f.trace.push(['outer-removal'])
  f.host.encumbrance = id => {
    f.trace.push(['encumbrance', id])
    f.control.match = 'current'
    return 1
  }
  const result = insert(f.host, 'incoming', 'npc', 12)
  f.commit()
  assert.equal(earlierRoomMatch, 'old')
  assert.equal(result.heldId, 'current')
  assert.equal(result.merged, true)
  assert.deepEqual(f.trace.slice(0, 5), [
    ['outer-room', 'old'],
    ['outer-removal'],
    ['holder', 'npc'],
    ['encumbrance', 'npc'],
    ['find', 'incoming', 'npc'],
  ])
  assert.equal(f.committed.quantities.old, 100)
  assert.equal(f.committed.quantities.current, 9)
  assert.equal(f.committed.entries.length, 0)
})

test('native Ammo merge captures both amounts before grounding and ignores ordinary Insert results while retaining the selected recipient', () => {
  for (const insertResult of [false, true, null, 23, undefined]) {
    const f = fixture('Container', 'stack')
    f.control.notifyResult = insertResult
    const ground = f.host.groundIncomingAtRecipient,
      notify = f.host.notifyInsert
    f.host.groundIncomingAtRecipient = (id, to) => {
      ground(id, to)
      f.draft.quantities.incoming = 37
    }
    f.host.notifyInsert = (id, to) => {
      const result = notify(id, to)
      f.control.match = 'current'
      return result
    }
    const result = insert(f.host, 'incoming', 'container', 5)
    f.commit()
    assert.equal(f.committed.quantities.stack, 7)
    assert.equal(f.committed.quantities.incoming, 37)
    assert.equal(result.heldId, 'stack')
    assert.equal(f.committed.destroyed, true)
    assert.equal(f.committed.tail, 0)
    assert.equal(f.committed.checkWield, false)
    assert.deepEqual(
      f.trace.filter(row => row[0] === 'quantity'),
      [
        ['quantity', 'incoming'],
        ['quantity', 'stack'],
      ],
    )
  }
})

test('a reached Ammo insertion fault poisons the same draft even when the caller catches it and rolls back prior credit', () => {
  const f = fixture('Npc', 'stack'),
    fault = new Error('real ground provider failure')
  f.host.groundIncomingAtRecipient = () => {
    throw fault
  }
  let caught: unknown
  try {
    insert(f.host, 'incoming', 'npc', 8)
  } catch (error) {
    caught = error
  }
  assert.strictEqual(caught, fault)
  assert.equal(f.draft.quantities.stack, 7)
  assert.deepEqual(f.committed, f.initial)
  assert.throws(
    () => f.commit(),
    error => error === fault,
  )
  assert.throws(
    () => insert(f.host, 'incoming', 'npc', 8),
    error => error === fault,
  )
  f.rollback()
  assert.deepEqual(f.draft, f.initial)
  assert.equal(
    f.trace.some(row => ['append', 'changed', 'insert21', 'destroy2', 'tail'].includes(row[0])),
    false,
  )
})

test('invalid Ammo insertion state and asynchronous or valued mutations fail at reached boundaries without granting a merge or append', () => {
  for (const mode of [
    'location',
    'holder',
    'encumbrance',
    'self-match',
    'bad-quantity',
    'valued-mutation',
    'async-insert',
  ]) {
    const f = fixture('Npc', mode === 'location' || mode === 'holder' || mode === 'encumbrance' ? null : 'stack')
    if (mode === 'holder') f.host.holderType = (() => 'Scenery') as any
    if (mode === 'encumbrance') f.host.encumbrance = () => 7
    if (mode === 'self-match') f.control.match = 'incoming'
    if (mode === 'bad-quantity') f.host.quantity = () => 1.5
    if (mode === 'valued-mutation') f.host.setQuantity = (() => false) as any
    if (mode === 'async-insert') f.host.notifyInsert = () => Promise.resolve(false)
    assert.throws(
      () => insert(f.host, 'incoming', 'npc', mode === 'location' ? 960 : 0),
      (error: any) => error.code === 'UNSUPPORTED_OPERATION',
    )
    assert.throws(() => f.commit())
    assert.deepEqual(f.committed, f.initial)
    assert.equal(
      f.trace.some(row => row[0] === 'tail'),
      false,
    )
    if (mode === 'location') assert.equal(f.trace.length, 0)
    if (mode === 'encumbrance')
      assert.equal(
        f.trace.some(row => row[0] === 'find'),
        false,
      )
  }
})

test('Ammo insertion refuses custom thenables getters Proxies and object results without dispatch after prior merge credit', async () => {
  for (const mode of ['thenable', 'getter', 'proxy', 'function', 'plain-object']) {
    const f = fixture('Npc', 'stack')
    let getterCalls = 0,
      thenCalls = 0,
      proxyTraps = 0,
      outsideEffects = 0
    const then = (resolve: (value: boolean) => void) => {
      thenCalls++
      outsideEffects++
      f.draft.quantities.stack = 999
      resolve(false)
    }
    let result: unknown
    if (mode === 'thenable') result = { then }
    else if (mode === 'getter')
      result = Object.defineProperty({}, 'then', {
        get() {
          getterCalls++
          return then
        },
      })
    else if (mode === 'proxy')
      result = new Proxy(
        { then },
        {
          get(target, key, receiver) {
            proxyTraps++
            return Reflect.get(target, key, receiver)
          },
          getPrototypeOf(target) {
            proxyTraps++
            return Reflect.getPrototypeOf(target)
          },
          getOwnPropertyDescriptor(target, key) {
            proxyTraps++
            return Reflect.getOwnPropertyDescriptor(target, key)
          },
          has(target, key) {
            proxyTraps++
            return Reflect.has(target, key)
          },
          ownKeys(target) {
            proxyTraps++
            return Reflect.ownKeys(target)
          },
        },
      )
    else if (mode === 'function')
      result = Object.defineProperty(
        () => {
          outsideEffects++
        },
        'then',
        {
          get() {
            getterCalls++
            return then
          },
        },
      )
    else result = { native: 'ignored' }
    f.control.notifyResult = result
    assert.throws(
      () => insert(f.host, 'incoming', 'npc', 4),
      (error: any) => error.code === 'UNSUPPORTED_OPERATION',
    )
    // Native credit/ground/fanout already reached before the invalid Insert21
    // result. Caught rejection must poison them and never assimilate the value.
    assert.equal(f.draft.quantities.stack, 7)
    assert.equal(f.draft.ground, true)
    assert.equal(f.draft.fanout, 1)
    assert.equal(f.draft.notifies, 1)
    assert.throws(() => f.commit())
    assert.deepEqual(f.committed, f.initial)
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(getterCalls, 0)
    assert.equal(thenCalls, 0)
    assert.equal(proxyTraps, 0)
    assert.equal(outsideEffects, 0)
    assert.equal(f.draft.quantities.stack, 7)
    assert.equal(
      f.trace.some(row => ['destroy2', 'append', 'tail'].includes(row[0])),
      false,
    )
    f.rollback()
    assert.deepEqual(f.draft, f.initial)
  }
})
