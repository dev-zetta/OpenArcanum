// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  OriginalKeyAccessHost,
  OriginalKeyInventory,
  OriginalKeyItem,
} from '../dist-types/server/authority/OriginalKeyAccess'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let source: typeof import('../dist-types/server/authority/OriginalKeyAccess')
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents: "export * from './server/authority/OriginalKeyAccess.ts';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'original-key-access-tests.ts',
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
  source = compiled.exports
})
function fixture() {
  const types = new Map<string, number>([
      ['pc', 15],
      ['actor', 16],
      ['leader', 16],
    ]),
    followers = new Map<string, string[]>()
  const inventories = new Map<string, OriginalKeyInventory>(),
    items = new Map<string, OriginalKeyItem>(),
    calls: string[] = []
  let ultimate: string | null = null,
    immediate: string | null = null
  const host: OriginalKeyAccessHost = {
    actorType: id => {
      calls.push(`type:${id}`)
      return types.get(id)!
    },
    pcLeaderId: id => {
      calls.push(`pcLeader:${id}`)
      return ultimate
    },
    leaderId: id => {
      calls.push(`leader:${id}`)
      return immediate
    },
    activeFollowers: id => {
      calls.push(`followers:${id}`)
      return followers.get(id) ?? []
    },
    inventory: id => {
      calls.push(`inventory:${id}`)
      return inventories.get(id) ?? { count: 0, entries: [] }
    },
    item: id => {
      calls.push(`item:${id}`)
      return items.get(id)!
    },
  }
  const key = (owner: string, id: string, keyId: number) => {
    inventories.set(owner, { count: 1, entries: [{ slot: 0, id }] })
    items.set(id, { type: 'Key', keyId })
  }
  return {
    host,
    types,
    followers,
    inventories,
    items,
    calls,
    key,
    leaders: (pc: string | null, leader: string | null) => {
      ultimate = pc
      immediate = leader
    },
    run: (actor = 'pc', lock = 90) => source.originalKeyAccess(host, actor, lock),
  }
}
const unavailable = (): never => {
  throw new Error('an unreachable capability was observed')
}

test('oversized arrays reject before allocating or enumerating their property descriptors', () => {
  const f = fixture()
  let enumerations = 0
  const oversized = new Proxy(Array(4097).fill('actor') as string[], {
    ownKeys(target) {
      enumerations++
      return Reflect.ownKeys(target)
    },
  })
  f.host.activeFollowers = () => oversized
  assert.throws(() => f.run(), { code: 'ORIGINAL_KEY_ACCESS_UNSUPPORTED' })
  assert.equal(enumerations, 0)
})

test('a root match avoids party expansion and all later item reads', () => {
  const f = fixture()
  f.items.set('key', { type: 'Key', keyId: 90 })
  f.inventories.set('pc', {
    count: 2,
    entries: [
      { slot: 0, id: 'key' },
      { slot: 1, id: 'unread' },
    ],
  })
  f.host.pcLeaderId = unavailable
  f.host.leaderId = unavailable
  f.host.activeFollowers = unavailable
  assert.equal(f.run(), true)
  assert.deepEqual(f.calls, ['type:pc', 'inventory:pc', 'item:key'])
})

test('NPC root selection prefers ultimate PC, then immediate leader, then the actor', () => {
  for (const [ultimate, immediate, root] of [
    ['pc', 'leader', 'pc'],
    [null, 'leader', 'leader'],
    [null, null, 'actor'],
  ] as const) {
    const f = fixture()
    f.leaders(ultimate, immediate)
    f.key(root, `key:${root}`, 90)
    if (ultimate) f.host.leaderId = unavailable
    assert.equal(f.run('actor'), true)
    assert.deepEqual(
      f.calls.filter(value => value.startsWith('inventory:')),
      [`inventory:${root}`],
    )
  }
})

test('native DWORD comparison supports negative patterns and either nonzero universal ID1', () => {
  for (const [lock, key, expected] of [
    [-1, 0xffffffff, true],
    [0x80000001, -0x7fffffff, true],
    [-1, -2, false],
    [1, -2, true],
    [-2, 1, true],
    [1, 0, false],
    [0, 1, false],
    [0, 0, false],
  ] as const) {
    const f = fixture()
    f.key('pc', 'key', key!)
    assert.equal(f.run('pc', lock), expected, `raw lock${lock}/key${key}`)
    if (lock === 0)
      assert.equal(
        f.calls.some(value => value.startsWith('inventory:')),
        false,
      )
  }
})

test('inventory scans logical0..<count, skips sparse holes and ignores stored rows outside count', () => {
  const f = fixture()
  f.items.set('other', { type: 'Other' })
  f.items.set('key', { type: 'Key', keyId: 90 })
  f.inventories.set('pc', {
    count: 2,
    entries: [
      { slot: 1, id: 'key' },
      { slot: 0, id: 'other' },
    ],
  })
  assert.equal(f.run(), true)
  assert.deepEqual(
    f.calls.filter(value => value.startsWith('item:')),
    ['item:other', 'item:key'],
  )
  const sparse = fixture()
  sparse.inventories.set('pc', { count: 1, entries: [{ slot: 7, id: 'universal' }] })
  sparse.host.item = unavailable
  assert.equal(sparse.run(), false)
  assert.equal(sparse.calls.includes('followers:pc'), true)
})

test('keyring count is stored-entry length, not highest slot or an invented count', () => {
  const f = fixture()
  f.inventories.set('pc', { count: 1, entries: [{ slot: 0, id: 'ring' }] })
  f.items.set('ring', {
    type: 'KeyRing',
    keys: [
      { slot: 0, keyId: 41 },
      { slot: 7, keyId: 90 },
    ],
  })
  assert.equal(f.run(), false, 'native count2 queries logical0 and1; slot7 is not examined')
  assert.equal(f.run('pc', 41), true)
  f.items.set('ring', {
    type: 'KeyRing',
    keys: [
      { slot: 1, keyId: 90 },
      { slot: 7, keyId: 1 },
    ],
  })
  assert.equal(f.run(), true, 'logical hole0 is zero; stored slot1 is reached')
})

test('keyring values remain lazy after a match or outside the native logical scan', () => {
  let reads = 0
  const deferred = {
    slot: 7,
    get keyId(): number {
      reads++
      throw new Error('unreachable key value')
    },
  }
  const f = fixture()
  f.inventories.set('pc', { count: 1, entries: [{ slot: 0, id: 'ring' }] })
  f.items.set('ring', { type: 'KeyRing', keys: [{ slot: 0, keyId: 90 }, deferred] })
  assert.equal(f.run(), true)
  assert.equal(reads, 0)
  assert.equal(f.run('pc', 91), false)
  assert.equal(reads, 0)
  f.items.set('ring', {
    type: 'KeyRing',
    keys: [
      { slot: 0, keyId: 0 },
      { slot: 1, keyId: NaN },
    ],
  })
  assert.throws(() => f.run(), /native DWORD/)
})

test('complete follower construction precedes inventory scans, with all siblings before each subtree', () => {
  const f = fixture()
  for (const id of ['a', 'b', 'a1', 'a2', 'aa', 'b1']) f.types.set(id, 16)
  f.followers.set('pc', ['a', 'b'])
  f.followers.set('a', ['a1', 'a2'])
  f.followers.set('a1', ['aa'])
  f.followers.set('b', ['b1'])
  f.key('a2', 'key:a2', 90)
  assert.equal(f.run(), true)
  assert.deepEqual(
    f.calls.filter(value => value.startsWith('followers:')),
    ['followers:pc', 'followers:a', 'followers:a1', 'followers:aa', 'followers:a2', 'followers:b', 'followers:b1'],
  )
  assert.deepEqual(
    f.calls.filter(value => value.startsWith('inventory:')),
    ['inventory:pc', 'inventory:a', 'inventory:b', 'inventory:a1', 'inventory:a2'],
  )
  assert.ok(
    f.calls.indexOf('followers:b1') < f.calls.indexOf('inventory:a'),
    'the full native list exists before its first holder scan',
  )
})

test('a later follower cycle cannot be hidden by an early follower key', () => {
  const f = fixture()
  f.types.set('a', 16)
  f.types.set('b', 16)
  f.followers.set('pc', ['a', 'b'])
  f.followers.set('b', ['pc'])
  f.key('a', 'key:a', 90)
  assert.throws(() => f.run(), /follower cycle/)
  assert.deepEqual(
    f.calls.filter(value => value.startsWith('inventory:')),
    ['inventory:pc'],
  )
})

test('lock0 still resolves the root and builds followers while skipping every inventory query', () => {
  const f = fixture()
  f.types.set('a', 16)
  f.followers.set('pc', ['a'])
  f.host.inventory = unavailable
  f.host.item = unavailable
  assert.equal(f.run('pc', 0), false)
  assert.deepEqual(
    f.calls.filter(value => value.startsWith('followers:')),
    ['followers:pc', 'followers:a'],
  )
})

test('empty inventories avoid reading their unreachable entries projection', () => {
  let reads = 0
  const f = fixture()
  f.host.inventory = () => ({
    count: 0,
    get entries(): readonly { slot: number; id: string }[] {
      reads++
      throw new Error('unreachable entries')
    },
  })
  assert.equal(f.run(), false)
  assert.equal(reads, 0)
})

test('duplicate slots, item IDs and follower identities reject unrepresentable source graphs', () => {
  const duplicateSlot = fixture()
  duplicateSlot.inventories.set('pc', {
    count: 2,
    entries: [
      { slot: 0, id: 'a' },
      { slot: 0, id: 'b' },
    ],
  })
  assert.throws(() => duplicateSlot.run(), /duplicate inventory/)
  const duplicateId = fixture()
  duplicateId.inventories.set('pc', {
    count: 2,
    entries: [
      { slot: 0, id: 'a' },
      { slot: 1, id: 'a' },
    ],
  })
  assert.throws(() => duplicateId.run(), /duplicate inventory/)
  const duplicateFollower = fixture()
  duplicateFollower.types.set('a', 16)
  duplicateFollower.followers.set('pc', ['a', 'a'])
  assert.throws(() => duplicateFollower.run(), /repeated identity/)
  const duplicateRing = fixture()
  duplicateRing.inventories.set('pc', { count: 1, entries: [{ slot: 0, id: 'ring' }] })
  duplicateRing.items.set('ring', {
    type: 'KeyRing',
    keys: [
      { slot: 0, keyId: 90 },
      { slot: 0, keyId: 91 },
    ],
  })
  assert.throws(() => duplicateRing.run(), /duplicate keyring slot/)
})

test('follower arrays reject accessor-shrink tricks before calling any element getter', () => {
  const f = fixture()
  let invoked = false
  const rows = ['a', 'bad']
  Object.defineProperty(rows, '0', {
    get: () => {
      invoked = true
      rows.length = 1
      return 'a'
    },
  })
  f.host.activeFollowers = () => rows
  assert.throws(() => f.run(), /own data fields/)
  assert.equal(invoked, false)
})

test('invalid roots, follower types, numbers and asynchronous capabilities fail explicitly', () => {
  const wrongPc = fixture()
  wrongPc.leaders('leader', null)
  assert.throws(() => wrongPc.run('actor'), /ultimate PC leader/)
  const self = fixture()
  self.leaders(null, 'actor')
  assert.throws(() => self.run('actor'), /leader cycle/)
  const other = fixture()
  other.types.set('pc', 3)
  assert.throws(() => other.run(), /native PC or NPC/)
  const pcFollower = fixture()
  pcFollower.types.set('another-pc', 15)
  pcFollower.followers.set('pc', ['another-pc'])
  assert.throws(() => pcFollower.run(), /actual NPC/)
  for (const lock of [NaN, 1.5, -0x80000001, 0x100000000])
    assert.throws(() => fixture().run('pc', lock), source.OriginalKeyAccessUnsupportedError)
  const async = fixture()
  async.host.activeFollowers = () => Promise.resolve([]) as unknown as readonly string[]
  assert.throws(() => async.run(), /synchronously/)
})

test('bounded rows, logical counts, depth and shared descendants fail without fuzzy fallback', () => {
  const count = fixture()
  count.inventories.set('pc', { count: 4097, entries: [] })
  assert.throws(() => count.run(), /inventory count/)
  const rows = fixture()
  rows.host.activeFollowers = () => Array.from({ length: 4097 }, (_, index) => `npc:${index}`)
  assert.throws(() => rows.run(), /length/)
  const holders = fixture()
  holders.host.actorType = id => (id === 'pc' ? 15 : 16)
  holders.host.activeFollowers = id => (id === 'pc' ? Array.from({ length: 4096 }, (_, index) => `npc:${index}`) : [])
  assert.throws(() => holders.run(), /holder budget/)
  for (const size of [128, 129]) {
    const f = fixture()
    let parent = 'pc'
    for (let index = 1; index < size; index++) {
      const id = `npc:${index}`
      f.types.set(id, 16)
      f.followers.set(parent, [id])
      parent = id
    }
    if (size === 128) assert.equal(f.run(), false)
    else assert.throws(() => f.run(), /depth budget/)
  }
  const shared = fixture()
  for (const id of ['a', 'b', 'shared']) shared.types.set(id, 16)
  shared.followers.set('pc', ['a', 'b'])
  shared.followers.set('a', ['shared'])
  shared.followers.set('b', ['shared'])
  assert.throws(() => shared.run(), /repeated identity/)
})

test('bounded total work rejects repeated full keyring scans instead of running unbounded', () => {
  const f = fixture(),
    keys = Array.from({ length: 4096 }, (_, slot) => ({ slot, keyId: 0 }))
  f.inventories.set('pc', {
    count: 17,
    entries: Array.from({ length: 17 }, (_, slot) => ({ slot, id: `ring:${slot}` })),
  })
  f.host.item = () => ({ type: 'KeyRing', keys })
  assert.throws(() => f.run(), /work budget/)
})
