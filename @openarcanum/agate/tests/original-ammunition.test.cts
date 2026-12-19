// SPDX-License-Identifier: GPL-3.0-or-later
// Pure ports of retained465820/465870/4658E0/4B65D0; these controlled hosts
// grant no World, Source, transfer permission, lifecycle or persistence proof.
import type { OriginalAmmunitionHost } from '../src/server/trade/OriginalAmmunition'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof import('../src/server/trade/OriginalAmmunition')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: "export * from './server/trade/OriginalAmmunition.ts'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'original-ammunition-test.ts',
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
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})

function fixture() {
  const calls: string[] = [],
    types = new Map([
      ['from', 'Pc'],
      ['to', 'Npc'],
      ['box', 'Container'],
      ['source', 'Ammo'],
      ['dest', 'Ammo'],
      ['late', 'Ammo'],
      ['wall', 'Scenery'],
    ]),
    caches = new Map([
      ['from:0', 'source'],
      ['to:0', 'dest'],
    ]),
    quantities = new Map([
      ['source', 10],
      ['dest', 4],
      ['late', 8],
    ])
  let client = false,
    leader: string | null = 'pc',
    weaponType = 0,
    consumption = 1,
    created: string | null = 'created',
    depth = 0,
    guards = 0,
    poison: unknown,
    insert: (request: Parameters<OriginalAmmunitionHost['invokeInsert']>[0]) => unknown = () => false,
    destroy: (id: string) => void = () => {},
    transfer: (id: string | null, to: string) => unknown = () => false
  const value: OriginalAmmunitionHost = {
    guard<T>(action: () => T): T {
      guards++
      depth++
      try {
        return action()
      } catch (error) {
        poison = error
        throw error
      } finally {
        depth--
      }
    },
    objectType(id) {
      calls.push('type:' + id)
      return types.get(id) ?? 'Scenery'
    },
    pcLeader(id) {
      calls.push('leader:' + id)
      return leader
    },
    weaponAmmoType(id) {
      calls.push('weapon-type:' + id)
      return weaponType
    },
    weaponAmmoConsumption(id) {
      calls.push('consumption:' + id)
      return consumption
    },
    cachedAmmo(id, kind) {
      calls.push('cache:' + id + ':' + kind)
      return caches.get(id + ':' + kind) ?? null
    },
    containerAmmo(id, kind) {
      calls.push('container:' + id + ':' + kind)
      return caches.get(id + ':' + kind) ?? null
    },
    quantity(id) {
      calls.push('quantity:' + id)
      const n = quantities.get(id)
      if (n === undefined) throw Error('Unallocated test pile ' + id)
      return n
    },
    multiplayerClient() {
      calls.push('client')
      return client
    },
    invokeInsert(request) {
      calls.push('insert:' + request.triggererId + ':' + request.attacheeId)
      assert.ok(depth > 0)
      return insert(request)
    },
    setQuantity(id, n) {
      calls.push('set:' + id + ':' + n)
      assert.ok(depth > 0)
      quantities.set(id, n)
    },
    destroy(id) {
      calls.push('destroy:' + id)
      assert.ok(depth > 0)
      destroy(id)
    },
    createAmmo(n, kind, id) {
      calls.push('create:' + n + ':' + kind + ':' + id)
      assert.ok(depth > 0)
      return created
    },
    transferCreated(id, to) {
      calls.push('transfer:' + id + ':' + to)
      assert.ok(depth > 0)
      return transfer(id, to)
    },
    inventoryChanged(id) {
      calls.push('changed:' + id)
      assert.ok(depth > 0)
    },
  }
  return {
    value,
    calls,
    types,
    caches,
    quantities,
    configure(options: {
      client?: boolean
      leader?: string | null
      weaponType?: number
      consumption?: number
      created?: string | null
    }) {
      if (options.client !== undefined) client = options.client
      if (Object.hasOwn(options, 'leader')) leader = options.leader!
      if (options.weaponType !== undefined) weaponType = options.weaponType
      if (options.consumption !== undefined) consumption = options.consumption
      if (Object.hasOwn(options, 'created')) created = options.created!
    },
    onInsert(fn: typeof insert) {
      insert = fn
    },
    onDestroy(fn: typeof destroy) {
      destroy = fn
    },
    onTransfer(fn: typeof transfer) {
      transfer = fn
    },
    guards: () => guards,
    depth: () => depth,
    poison: () => poison,
  }
}

test('native ammunition tables preserve all four cache fields and basic prototypes', () => {
  // Supplied PE005B32A0/005B32B0, not converted7058..7061 effective instances.
  assert.deepEqual(
    api.ORIGINAL_AMMO_TYPES.map(x => [x.id, x.cacheField, x.cacheProperty, x.prototype]),
    [
      [0, 233, 'arrowsId', 7038],
      [1, 234, 'bulletsId', 7039],
      [2, 235, 'powerCellsId', 7040],
      [3, 236, 'fuelId', 7041],
    ],
  )
  assert.equal(api.ORIGINAL_NO_AMMO, 10000)
})

test('Ammo quantity bypasses kind while critters and containers retain exact native lookup order', () => {
  const f = fixture()
  assert.equal(api.originalAmmoQuantity(f.value, 'source', NaN), 10)
  assert.deepEqual(f.calls, ['type:source', 'quantity:source'])
  f.calls.length = 0
  assert.equal(api.originalAmmoObject(f.value, 'source', NaN), null)
  assert.deepEqual(f.calls, ['type:source'])
  for (const kind of [0, 1, 2, 3]) {
    f.caches.set('from:' + kind, 'source')
    f.caches.set('box:' + kind, 'dest')
    f.calls.length = 0
    assert.equal(api.originalAmmoQuantity(f.value, 'from', kind), 10)
    assert.deepEqual(f.calls, ['type:from', 'type:from', 'cache:from:' + kind, 'quantity:source'])
    f.calls.length = 0
    assert.equal(api.originalAmmoQuantity(f.value, 'box', kind), 4)
    assert.deepEqual(f.calls, ['type:box', 'type:box', 'container:box:' + kind, 'quantity:dest'])
  }
  f.calls.length = 0
  assert.equal(api.originalAmmoQuantity(f.value, 'wall', NaN), 0)
  assert.deepEqual(f.calls, ['type:wall', 'type:wall'])
  f.caches.delete('from:0')
  f.calls.length = 0
  assert.equal(api.originalAmmoQuantity(f.value, 'from', 0), 0)
  assert.deepEqual(f.calls, ['type:from', 'type:from', 'cache:from:0'])
})

test('leaderless NPC and no-ammo exemptions precede unused weapon quantity and count fields', () => {
  const f = fixture()
  f.types.set('from', 'Npc')
  f.configure({ leader: null })
  assert.equal(api.consumeOriginalAmmo(f.value, null, 'from', NaN), true)
  assert.deepEqual(f.calls, ['type:from', 'leader:from'])
  f.calls.length = 0
  f.configure({ leader: 'pc', weaponType: 10000 })
  assert.equal(api.consumeOriginalAmmo(f.value, null, 'from', NaN), true)
  assert.deepEqual(f.calls, ['type:from', 'leader:from', 'weapon-type:null'])
  f.calls.length = 0
  f.types.set('from', 'Pc')
  assert.equal(api.consumeOriginalAmmo(f.value, 'weapon', 'from', NaN), true)
  assert.deepEqual(f.calls, ['type:from', 'weapon-type:weapon'])
  assert.equal(f.guards(), 3)
  assert.equal(f.depth(), 0)
})

test('zero transfer precedes client gating and a native client refuses before any object reads', () => {
  const f = fixture()
  f.configure({ client: true })
  assert.equal(api.transferOriginalAmmo(f.value, '', '', 0, NaN, ''), true)
  assert.deepEqual(f.calls, [])
  assert.equal(api.transferOriginalAmmo(f.value, '', '', 2, NaN, ''), false)
  assert.deepEqual(f.calls, ['client'])
  assert.equal(f.guards(), 2)
})

test('signed insufficiency returns before Insert21 debit recipient lookup or fanout', () => {
  const f = fixture()
  f.quantities.set('source', 2)
  assert.equal(api.transferOriginalAmmo(f.value, 'from', 'to', 3, 0), false)
  assert.deepEqual(f.calls, ['client', 'type:from', 'cache:from:0', 'quantity:source'])
  assert.equal(f.quantities.get('source'), 2)
  assert.equal(f.quantities.get('dest'), 4)
  f.calls.length = 0
  f.quantities.set('source', -3)
  assert.equal(api.transferOriginalAmmo(f.value, 'from', 'to', -2, 0), false)
  assert.deepEqual(f.calls, ['client', 'type:from', 'cache:from:0', 'quantity:source'])
})

test('transfer captures debit before Insert21 and resolves the recipient again after its ignored result', () => {
  const f = fixture()
  let insertion: unknown
  f.onInsert(request => {
    insertion = request
    f.quantities.set('source', 100)
    f.caches.set('to:0', 'late')
    return false
  })
  assert.equal(api.transferOriginalAmmo(f.value, 'from', 'to', 3, 0), true)
  assert.deepEqual(insertion, { attachmentPoint: 21, triggererId: 'to', attacheeId: 'source', extraObjectId: null })
  assert.deepEqual(f.calls, [
    'client',
    'type:from',
    'cache:from:0',
    'quantity:source',
    'insert:to:source',
    'set:source:7',
    'type:to',
    'cache:to:0',
    'quantity:late',
    'set:late:11',
    'changed:from',
    'changed:to',
  ])
  assert.equal(f.quantities.get('source'), 7, 'pre-hook10, not modified100, is debited')
  assert.equal(f.quantities.get('dest'), 4)
  assert.equal(f.quantities.get('late'), 11)
})

test('equal debit invokes high-level Destroy and its veto leaves positive source while credit continues', () => {
  const f = fixture()
  f.quantities.set('source', 5)
  let destroyCalls = 0
  f.onDestroy(id => {
    assert.equal(id, 'source')
    destroyCalls++ /* controlled Destroy2 veto: keep allocation/quantity */
  })
  assert.equal(api.transferOriginalAmmo(f.value, 'from', 'to', 5, 0), true)
  assert.equal(destroyCalls, 1)
  assert.equal(f.quantities.get('source'), 5)
  assert.equal(f.quantities.get('dest'), 9)
  assert.deepEqual(f.calls, [
    'client',
    'type:from',
    'cache:from:0',
    'quantity:source',
    'insert:to:source',
    'destroy:source',
    'type:to',
    'cache:to:0',
    'quantity:dest',
    'set:dest:9',
    'changed:from',
    'changed:to',
  ])
})

test('explicit source pile bypasses source lookup and NULL recipient skips Insert21 but retains both notifications', () => {
  const f = fixture()
  assert.equal(api.transferOriginalAmmo(f.value, 'wall', null, 2, NaN, 'source'), true)
  assert.deepEqual(f.calls, ['client', 'quantity:source', 'set:source:8', 'changed:wall', 'changed:null'])
  assert.equal(f.quantities.get('source'), 8)
})

test('missing source still credits and failed creation transfer is ignored without minting a permission', () => {
  const f = fixture()
  f.caches.delete('from:0')
  assert.equal(api.transferOriginalAmmo(f.value, 'from', 'to', 3, 0), true)
  assert.deepEqual(f.calls, [
    'client',
    'type:from',
    'cache:from:0',
    'type:to',
    'cache:to:0',
    'quantity:dest',
    'set:dest:7',
    'changed:from',
    'changed:to',
  ])
  f.calls.length = 0
  f.caches.delete('to:0')
  f.configure({ created: null })
  let transferArgs: unknown
  f.onTransfer((id, to) => {
    transferArgs = [id, to]
    return false
  })
  assert.equal(api.transferOriginalAmmo(f.value, null, 'to', 3, 0), true)
  assert.deepEqual(transferArgs, [null, 'to'])
  assert.deepEqual(f.calls, [
    'client',
    'type:to',
    'cache:to:0',
    'create:3:0:to',
    'transfer:null:to',
    'changed:null',
    'changed:to',
  ])
  // This is native orchestration only. A real owner must authorize a missing
  // source/create operation before exposing it to any public intention.
})

test('self and shared cached-pile aliases preserve fresh credit reads and duplicate native fanout', () => {
  for (const recipient of ['from', 'to']) {
    const f = fixture()
    f.caches.set(recipient + ':0', 'source')
    assert.equal(api.transferOriginalAmmo(f.value, 'from', recipient, 3, 0), true)
    assert.equal(f.quantities.get('source'), 10, 'fresh post-debit7 is credited3')
    assert.deepEqual(f.calls.slice(-2), ['changed:from', 'changed:' + recipient])
    assert.deepEqual(
      f.calls.filter(x => x.startsWith('quantity:')),
      ['quantity:source', 'quantity:source'],
    )
  }
  const f = fixture()
  f.caches.set('to:0', 'source')
  f.quantities.set('source', 5)
  assert.equal(api.transferOriginalAmmo(f.value, 'from', 'to', 5, 0), true)
  assert.equal(f.quantities.get('source'), 10, 'veto-preserved same allocation receives native credit too')
  const empty = fixture()
  assert.equal(api.transferOriginalAmmo(empty.value, null, null, 1, NaN), true)
  assert.deepEqual(empty.calls, ['client', 'changed:null', 'changed:null'], 'both literal NULL notifications remain')
})

test('native signed ADD SUB and IMUL wrap rather than clamp or reject mathematical overflow', () => {
  const credit = fixture()
  credit.quantities.set('dest', 0x7fffffff)
  assert.equal(api.transferOriginalAmmo(credit.value, null, 'to', 1, 0), true)
  assert.equal(credit.quantities.get('dest'), -0x80000000)
  const debit = fixture()
  debit.quantities.set('source', 0x7fffffff)
  assert.equal(api.transferOriginalAmmo(debit.value, 'from', null, -1, 0), true)
  assert.equal(debit.quantities.get('source'), -0x80000000)
  const product = fixture()
  product.quantities.set('source', 5)
  product.configure({ consumption: 0x40000000 })
  assert.equal(api.consumeOriginalAmmo(product.value, 'weapon', 'from', 2), true)
  assert.equal(product.quantities.get('source'), -2147483643)
  assert.equal(product.guards(), 2, 'consume and its transfer retain the same host guard')
  const zero = fixture()
  zero.configure({ consumption: 0x40000000 })
  assert.equal(api.consumeOriginalAmmo(zero.value, 'weapon', 'from', 4), true)
  assert.equal(zero.calls.includes('quantity:source'), true, 'quantity is sampled before IMUL wraps to0')
  assert.equal(zero.calls.includes('client'), false, 'the nested zero transfer returns before multiplayer')
  assert.equal(zero.quantities.get('source'), 10)
})

test('consume insufficiency precedes transfer and destroy-all skips consumption and count validation', () => {
  const f = fixture()
  f.configure({ consumption: 3 })
  f.quantities.set('source', 2)
  assert.equal(api.consumeOriginalAmmo(f.value, 'weapon', 'from', 1), false)
  assert.deepEqual(f.calls, [
    'type:from',
    'weapon-type:weapon',
    'type:from',
    'type:from',
    'cache:from:0',
    'quantity:source',
    'consumption:weapon',
  ])
  f.calls.length = 0
  assert.equal(api.consumeOriginalAmmo(f.value, 'weapon', 'from', NaN, true), true)
  assert.equal(f.calls.includes('consumption:weapon'), false)
  assert.equal(f.calls.includes('destroy:source'), true)
  assert.deepEqual(f.calls.slice(-2), ['changed:from', 'changed:null'])
  f.calls.length = 0
  f.quantities.set('source', 0)
  assert.equal(api.consumeOriginalAmmo(f.value, 'weapon', 'from', NaN, true), true)
  assert.equal(f.calls.includes('client'), false)
  assert.equal(f.calls.includes('destroy:source'), false)
})

test('consume ignores a false transfer result after its own quantity check', () => {
  const f = fixture()
  f.configure({ client: true })
  assert.equal(api.consumeOriginalAmmo(f.value, 'weapon', 'from', 1), true)
  assert.equal(f.quantities.get('source'), 10)
  assert.equal(f.calls.at(-1), 'client')
  assert.equal(
    f.calls.some(x => x.startsWith('changed:')),
    false,
  )
  assert.equal(f.guards(), 2)
})

test('reached callback faults stay in the shared guard and asynchronous Insert21 never reaches debit', () => {
  const f = fixture(),
    fault = Error('actual controlled Insert21 failure')
  f.onInsert(() => {
    throw fault
  })
  assert.throws(
    () => api.transferOriginalAmmo(f.value, 'from', 'to', 3, 0),
    (error: unknown) => error === fault,
  )
  assert.equal(f.poison() === fault, true)
  assert.equal(f.depth(), 0)
  assert.equal(f.quantities.get('source'), 10)
  assert.equal(
    f.calls.some(x => x.startsWith('changed:')),
    false,
  )
  const async = fixture()
  let invoked = 0
  async.onInsert(() => ({
    then() {
      invoked++
    },
  }))
  assert.throws(() => api.transferOriginalAmmo(async.value, 'from', 'to', 3, 0), /asynchronous/)
  assert.equal(invoked, 0)
  assert.equal(async.quantities.get('source'), 10)
  assert.equal(
    async.calls.some(x => x.startsWith('set:') || x.startsWith('changed:')),
    false,
  )
})
