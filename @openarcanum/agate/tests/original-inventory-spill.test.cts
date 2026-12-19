// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Ports = import('../src/server/trade/OriginalInventorySpill').OriginalInventorySpillHost &
  import('../src/server/trade/OriginalInventorySpill').OriginalInvulnerableInventorySpillHost
let api: typeof import('../src/server/trade/OriginalInventorySpill')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const out = await build({
    stdin: {
      contents: "export * from './@openarcanum/agate/src/server/trade/OriginalInventorySpill'",
      resolveDir: root,
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const m = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(s: string, f: string): void
  }
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(out.outputFiles[0]!.text, m.filename)
  api = m.exports
})
function fixture(type = 15, initial = ['first', 'last']) {
  const rows = [...initial],
    trace: string[] = [],
    at: [number, number] = [0xffffffff, 0x80000000]
  const state = { type, basic: 16086, containerFlags: 0, stored: initial.length, failure: 0 }
  const spells = new Map<string, number>(),
    flags = new Map<string, number>(),
    base = new Map<string, number>()
  const host: Ports = {
    guard: fn => fn(),
    objectType: id => {
      assert.equal(id, 'holder')
      trace.push('type')
      return state.type
    },
    containerFlags: () => {
      trace.push('container-flags')
      return state.containerFlags
    },
    generateInventory: () => {
      trace.push('generate')
    },
    storedCount: (_id, field) => {
      trace.push('stored:' + field)
      return state.stored
    },
    arrayLength: (_id, field) => {
      trace.push('length:' + field)
      return rows.length
    },
    countMismatch: (_id, actual, stored) => {
      trace.push(`mismatch:${actual}:${stored}`)
    },
    currentLocation: () => {
      trace.push('location')
      return at
    },
    itemAt: (_id, field, i) => {
      trace.push(`item:${field}:${i}`)
      assert.ok(i >= 0 && i < rows.length)
      return rows[i]!
    },
    spellFlags: id => {
      trace.push('spells:' + id)
      return spells.get(id) ?? 0
    },
    itemFlags: id => {
      trace.push('flags:' + id)
      return flags.get(id) ?? 0
    },
    forceRemove: (id, holder) => {
      assert.equal(holder, 'holder')
      trace.push('remove:' + id)
      rows.splice(rows.indexOf(id), 1)
    },
    consumeRemovalFailure: () => {
      trace.push('failure')
      const v = state.failure
      state.failure = 0
      return v
    },
    ground: (id, point) => {
      trace.push('ground:' + id)
      assert.deepEqual(point, [0xffffffff, 0x80000000])
    },
    fullRedrop: (id, point) => {
      trace.push('redrop:' + id)
      assert.deepEqual(point, [0xffffffff, 0x80000000])
    },
    destroy: id => {
      trace.push('destroy:' + id)
    },
    basicPrototype: () => {
      trace.push('basic')
      return state.basic
    },
    objectFlags: id => {
      trace.push('base:' + id)
      return base.get(id) ?? 0
    },
  }
  return { host, rows, trace, at, state, spells, flags, base }
}
const effects = (f: ReturnType<typeof fixture>) => f.trace.filter(x => /^(remove|ground|redrop|destroy):/.test(x))

test('spill visits the native array backwards so compaction cannot skip items', () => {
  const f = fixture(16, ['a', 'b', 'c'])
  api.spillOriginalInventory(f.host, 'holder', 1)
  assert.deepEqual(effects(f), ['remove:c', 'redrop:c', 'remove:b', 'redrop:b', 'remove:a', 'redrop:a'])
  assert.equal(f.rows.length, 0)
  assert.deepEqual(
    f.trace.filter(x => x.startsWith('item:')),
    ['item:238:2', 'item:238:1', 'item:238:0'],
  )
})
test('empty Critter still reads independent counts and LOCATION with no item ports', () => {
  const f = fixture(15, [])
  api.spillOriginalInventory(f.host, 'holder', 0)
  assert.deepEqual(f.trace, ['type', 'stored:237', 'length:238', 'location'])
})
test('count mismatch diagnoses and uses actual array length rather than guessed stored count', () => {
  const f = fixture()
  f.state.stored = 99
  api.spillOriginalInventory(f.host, 'holder', 1)
  assert.deepEqual(f.trace.slice(0, 5), ['type', 'stored:237', 'length:238', 'mismatch:2:99', 'location'])
  assert.equal(f.rows.length, 0)
})
test('Container generation precedes native list/count reads and selects fields3B/3C', () => {
  const f = fixture(2, [])
  f.state.containerFlags = 0x200
  f.host.generateInventory = () => {
    f.trace.push('generate')
    f.rows.push('new')
    f.state.stored = 1
  }
  api.spillOriginalInventory(f.host, 'holder', 0)
  assert.deepEqual(f.trace.slice(0, 6), ['type', 'container-flags', 'generate', 'stored:59', 'length:60', 'location'])
  assert.deepEqual(effects(f), ['remove:new', 'ground:new'])
})
test('ordinary Container never generates or reads Critter fields', () => {
  const f = fixture(2, ['a'])
  api.spillOriginalInventory(f.host, 'holder', 1)
  assert.deepEqual(f.trace.slice(0, 5), ['type', 'container-flags', 'stored:59', 'length:60', 'location'])
})
test('noninventory types stop before flags, counts, generation and LOCATION', () => {
  for (const type of [-1, 0, 1, 3, 4, 14, 17, 0x7fffffff]) {
    const f = fixture(type)
    api.spillOriginalInventory(f.host, 'holder', 1)
    assert.deepEqual(f.trace, ['type'])
  }
})
test('zero mode uses direct4415C0 without junk-pile queries or redrop decay', () => {
  const f = fixture()
  api.spillOriginalInventory(f.host, 'holder', 0)
  assert.deepEqual(effects(f), ['remove:last', 'ground:last', 'remove:first', 'ground:first'])
})
test('any nonzero signed native mode selects full466E50, including negative values', () => {
  for (const mode of [1, 2, -1, -2147483648, 2147483647]) {
    const f = fixture(15, ['a'])
    api.spillOriginalInventory(f.host, 'holder', mode)
    assert.deepEqual(effects(f), ['remove:a', 'redrop:a'])
  }
})
test('Summoned and NoDisplay flags ground then destroy instead of redropping', () => {
  const f = fixture(15, ['summon', 'hidden', 'normal'])
  f.spells.set('summon', 0x4000)
  f.flags.set('hidden', 0x10)
  api.spillOriginalInventory(f.host, 'holder', 1)
  assert.deepEqual(effects(f), [
    'remove:normal',
    'redrop:normal',
    'remove:hidden',
    'ground:hidden',
    'destroy:hidden',
    'remove:summon',
    'ground:summon',
    'destroy:summon',
  ])
})
test('NoDrop is not the NoDisplay destruction flag; forced spill bypasses UI Drop5/checkRemove', () => {
  const f = fixture(15, ['a'])
  f.flags.set('a', 0x20)
  api.spillOriginalInventory(f.host, 'holder', 1)
  assert.deepEqual(effects(f), ['remove:a', 'redrop:a'])
})
test('flags are snapshotted before removal notifications can change them', () => {
  const f = fixture()
  f.spells.set('last', 0x4000)
  const remove = f.host.forceRemove
  f.host.forceRemove = (id, holder) => {
    remove(id, holder)
    f.spells.set(id, 0)
    f.flags.set('first', 0x10)
  }
  api.spillOriginalInventory(f.host, 'holder', 1)
  assert.deepEqual(effects(f), [
    'remove:last',
    'ground:last',
    'destroy:last',
    'remove:first',
    'ground:first',
    'destroy:first',
  ])
})
test('LOCATION is captured once and detached before Remove28 can move the holder', () => {
  const f = fixture(),
    remove = f.host.forceRemove
  f.host.forceRemove = (id, holder) => {
    remove(id, holder)
    f.at[0] = 7
    f.at[1] = 9
  }
  api.spillOriginalInventory(f.host, 'holder', 1)
  assert.equal(f.trace.filter(x => x === 'location').length, 1)
})
test('read-and-clear removal failure suppresses only this item and continues earlier native rows', () => {
  const f = fixture(),
    remove = f.host.forceRemove
  f.host.forceRemove = (id, holder) => {
    remove(id, holder)
    if (id === 'last') f.state.failure = -7
  }
  f.flags.set('last', 0x10)
  api.spillOriginalInventory(f.host, 'holder', 1)
  assert.deepEqual(effects(f), ['remove:last', 'remove:first', 'redrop:first'])
  assert.equal(f.state.failure, 0)
  assert.equal(f.trace.filter(x => x === 'failure').length, 2)
})
test('native removal return is ignored; only the separate latch suppresses placement', () => {
  const f = fixture(15, ['a']),
    remove = f.host.forceRemove
  f.host.forceRemove = (id, holder) => {
    remove(id, holder)
    return 0
  }
  api.spillOriginalInventory(f.host, 'holder', 1)
  assert.deepEqual(effects(f), ['remove:a', 'redrop:a'])
})
test('destruction veto/result cannot stop processing the remaining inventory', () => {
  const f = fixture()
  f.flags.set('last', 0x10)
  f.host.destroy = id => {
    f.trace.push('destroy:' + id)
    return false
  }
  api.spillOriginalInventory(f.host, 'holder', 1)
  assert.deepEqual(effects(f), ['remove:last', 'ground:last', 'destroy:last', 'remove:first', 'redrop:first'])
})
test('each earlier item is read from the live array after nested removal effects', () => {
  const f = fixture(),
    remove = f.host.forceRemove
  f.host.forceRemove = (id, holder) => {
    remove(id, holder)
    if (id === 'last') f.rows[0] = 'replacement'
  }
  api.spillOriginalInventory(f.host, 'holder', 1)
  assert.deepEqual(effects(f), ['remove:last', 'redrop:last', 'remove:replacement', 'redrop:replacement'])
})
test('Invulnerable tail skips junk-pile basic3023 before even reading TYPE', () => {
  const f = fixture()
  f.state.basic = 3023
  api.spillOriginalInvulnerableInventory(f.host, 'holder', 1)
  assert.deepEqual(f.trace, ['basic'])
})
test('Invulnerable tail tests object bit22, independent of Inventory/item Persistent flags', () => {
  const f = fixture(16, ['normal', 'immune', 'inventory', 'persistent'])
  f.base.set('immune', 0x400000)
  f.base.set('inventory', 0x1000)
  f.flags.set('persistent', 0x2000)
  api.spillOriginalInvulnerableInventory(f.host, 'holder', 1)
  assert.deepEqual(effects(f), ['remove:immune', 'redrop:immune'])
  assert.deepEqual(f.rows, ['normal', 'inventory', 'persistent'])
  assert.equal(
    f.trace.some(x => x === 'failure' || x.startsWith('spells:') || x.startsWith('flags:') || x.startsWith('destroy:')),
    false,
  )
})
test('Invulnerable tail never reads the removal latch and still places after native nonzero failure', () => {
  const f = fixture(15, ['a'])
  f.base.set('a', 0x400000)
  f.state.failure = 1
  f.host.consumeRemovalFailure = () => {
    throw Error('unreached467E70')
  }
  api.spillOriginalInvulnerableInventory(f.host, 'holder', 0)
  assert.deepEqual(effects(f), ['remove:a', 'ground:a'])
  assert.equal(f.state.failure, 1)
})
test('Invulnerable tail shares Container generation and count mismatch semantics', () => {
  const f = fixture(2, ['a'])
  f.state.basic = 3024
  f.state.containerFlags = 0x200
  f.state.stored = 7
  f.base.set('a', 0x400000)
  api.spillOriginalInvulnerableInventory(f.host, 'holder', -1)
  assert.deepEqual(f.trace.slice(0, 8), [
    'basic',
    'type',
    'container-flags',
    'generate',
    'stored:59',
    'length:60',
    'mismatch:1:7',
    'location',
  ])
  assert.deepEqual(effects(f), ['remove:a', 'redrop:a'])
})
test('asynchronous leaves fault immediately without continuing later effects', () => {
  const f = fixture()
  f.host.forceRemove = () => Promise.resolve(1)
  assert.throws(() => api.spillOriginalInventory(f.host, 'holder', 1), /synchronous/)
  assert.deepEqual(effects(f), [])
})
test('omitted/replayed/unfinished guard bodies are rejected', () => {
  const absent = fixture()
  absent.host.guard = () => undefined as never
  assert.throws(() => api.spillOriginalInventory(absent.host, 'holder', 1), /guard/)
  const twice = fixture()
  twice.host.guard = fn => {
    fn()
    return fn()
  }
  assert.throws(() => api.spillOriginalInventory(twice.host, 'holder', 1), /guard replay/)
  const swallowed = fixture()
  swallowed.host.forceRemove = () => {
    throw Error('fault')
  }
  swallowed.host.guard = fn => {
    try {
      return fn()
    } catch {
      return undefined as never
    }
  }
  assert.throws(() => api.spillOriginalInventory(swallowed.host, 'holder', 1), /guard/)
})
test('invalid counts, modes and sparse/non-DATA locations fault before item mutation', () => {
  for (const count of [-1, 65537, NaN, 1.5]) {
    const f = fixture()
    f.host.arrayLength = () => count
    assert.throws(() => api.spillOriginalInventory(f.host, 'holder', 1))
    assert.deepEqual(effects(f), [])
  }
  for (const mode of [NaN, 1.5, 0x80000000]) {
    const f = fixture()
    assert.throws(() => api.spillOriginalInventory(f.host, 'holder', mode))
    assert.deepEqual(f.trace, [])
  }
  for (const value of [[1], [1, 2, 3], [-1, 2], [1, 0x100000000], Object.assign(new Array(9), { 0: 1, 1: 2 })]) {
    const f = fixture()
    f.host.currentLocation = () => value as [number, number]
    assert.throws(() => api.spillOriginalInventory(f.host, 'holder', 1))
    assert.deepEqual(effects(f), [])
  }
})
