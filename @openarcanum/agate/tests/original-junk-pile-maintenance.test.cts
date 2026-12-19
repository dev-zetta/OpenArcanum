// SPDX-License-Identifier: GPL-3.0-or-later
// Owned scalar kernel fixtures. No source allocation, gameplay or native claim.
import type { OriginalJunkPileMaintenanceHost } from '../src/server/trade/OriginalJunkPileMaintenance'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof import('../src/server/trade/OriginalJunkPileMaintenance') &
  typeof import('../src/server/trade/OriginalDialogueItemDrop')
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export * from './server/trade/OriginalJunkPileMaintenance';export * from './server/trade/OriginalDialogueItemDrop';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-junk-pile-kernel.ts',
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
  api = compiled.exports
})
function fixture(count = 1) {
  const state = {
    active: false,
    flags: 0,
    network: 0,
    basic: 3023,
    count,
    entries: ['z-survivor'],
    location: [10, 11],
    destroyed: false,
  }
  const trace: string[] = []
  const host: OriginalJunkPileMaintenanceHost = {
    guard: action => action(),
    maintenanceActive() {
      trace.push('active')
      return state.active
    },
    setMaintenanceActive(active) {
      trace.push(`latch:${active}`)
      state.active = active
    },
    executionFlags() {
      trace.push('flags')
      return state.flags
    },
    networkMaintenanceCheck(id) {
      trace.push(`network:${id}`)
      return state.network
    },
    basicPrototype(id) {
      trace.push(`basic:${id}`)
      return state.basic
    },
    storedInventoryCount(id) {
      trace.push(`count:${id}`)
      return state.count
    },
    orderedInventoryItem(id, index) {
      trace.push(`item:${id}:${index}`)
      return state.entries[index]!
    },
    forceRemove(id) {
      trace.push(`Remove28:${id}`)
      state.entries = []
      state.count = 0
    },
    currentLocation(id) {
      trace.push(`location:${id}`)
      return state.location as [number, number]
    },
    destroy(id) {
      trace.push(`Destroy2:${id}`)
      state.destroyed = true
    },
    fullRedrop(id, point) {
      trace.push(`466E50:${id}:${point.join(',')}`)
    },
  }
  return { state, trace, host }
}
test('active latch and raw bit0 network refusal return before source reads or entering the latch', () => {
  const active = fixture()
  active.state.active = true
  assert.equal(api.maintainOriginalJunkPile(active.host, 'pile'), 0)
  assert.deepEqual(active.trace, ['active'])
  for (const flags of [1, 3, -2147483647]) {
    const f = fixture()
    f.state.flags = flags
    f.state.network = 7
    assert.equal(api.maintainOriginalJunkPile(f.host, 'pile'), 0)
    assert.deepEqual(f.trace, ['active', 'flags', 'network:pile'])
    assert.equal(f.state.active, false)
  }
  const unavailable = fixture()
  unavailable.state.flags = 1
  unavailable.host.networkMaintenanceCheck = () => {
    throw Error('unsupported native network leaf')
  }
  assert.throws(() => api.maintainOriginalJunkPile(unavailable.host, 'pile'), /unsupported native network leaf/)
  assert.equal(
    unavailable.trace.some(row => row.startsWith('latch:')),
    false,
  )
})
test('only basic3023 stored counts0 and1 act; empty Destroy2 veto still returns1 and releases the latch', () => {
  for (const count of [-1, 2, 12]) {
    const f = fixture(count)
    assert.equal(api.maintainOriginalJunkPile(f.host, 'pile'), 0)
    assert.equal(
      f.trace.some(row => row.startsWith('Destroy2:')),
      false,
    )
    assert.equal(f.state.active, false)
  }
  const other = fixture(0)
  other.state.basic = 3043
  assert.equal(api.maintainOriginalJunkPile(other.host, 'pile'), 0)
  assert.equal(other.trace.includes('count:pile'), false)
  const empty = fixture(0)
  empty.host.destroy = id => {
    empty.trace.push(`Destroy2-veto:${id}`)
    return false
  }
  assert.equal(api.maintainOriginalJunkPile(empty.host, 'pile'), 1)
  assert.equal(empty.state.destroyed, false)
  assert.deepEqual(empty.trace, [
    'active',
    'flags',
    'latch:true',
    'basic:pile',
    'count:pile',
    'Destroy2-veto:pile',
    'latch:false',
  ])
})
test('singleton captures current LOCATION after Remove28 and before Destroy2 mutations, ignoring synchronous leaf results', () => {
  const f = fixture(),
    first = f.host.forceRemove
  f.host.forceRemove = id => {
    first(id)
    f.state.location = [20, 21]
    return false
  }
  f.host.destroy = id => {
    f.trace.push(`Destroy2:${id}`)
    f.state.location[0] = 90
    return false
  }
  f.host.fullRedrop = (id, point) => {
    assert.equal(Object.isFrozen(point), true)
    f.trace.push(`466E50:${id}:${point.join(',')}`)
    return false
  }
  assert.equal(api.maintainOriginalJunkPile(f.host, 'pile'), 1)
  assert.deepEqual(f.trace, [
    'active',
    'flags',
    'latch:true',
    'basic:pile',
    'count:pile',
    'item:pile:0',
    'Remove28:z-survivor',
    'location:pile',
    'Destroy2:pile',
    '466E50:z-survivor:20,21',
    'latch:false',
  ])
  assert.equal(f.state.active, false)
})
test('vetoed pile receives its survivor through the real full redrop kernel while recursive maintenance stays suppressed', () => {
  const f = fixture(),
    nested: number[] = [],
    remove = f.host.forceRemove
  f.host.forceRemove = id => {
    remove(id)
    nested.push(api.maintainOriginalJunkPile(f.host, 'pile'))
  }
  f.host.destroy = id => {
    f.trace.push(`Destroy2-veto:${id}`)
    nested.push(api.maintainOriginalJunkPile(f.host, id))
    return false
  }
  f.host.fullRedrop = (id, point) =>
    api.dropOriginalDialogueItem(
      {
        guard: action => action(),
        executionFlags: () => 0,
        defer() {
          assert.fail('local drop must not defer')
        },
        queryContainers: () => ['pile'],
        basicPrototype: () => 3023,
        freeSlot: () => 0,
        directInsert(item, pile, slot) {
          f.trace.push(`66640:${item}:${pile}:${slot}`)
          f.state.entries = [item]
          f.state.count = 1
          nested.push(api.maintainOriginalJunkPile(f.host, pile))
        },
        groundItems() {
          assert.fail('existing vetoed pile must be tried before ground collection')
        },
        create() {
          assert.fail('existing vetoed pile must be reused')
        },
        transfer() {
          assert.fail('no ordinary transfer permission belongs here')
        },
        ground() {
          assert.fail('direct insertion must not become a ground fallback')
        },
        scheduleDecay(item, ms) {
          f.trace.push(`schedule:${item}:${ms}`)
        },
      },
      id,
      point,
    )
  assert.equal(api.maintainOriginalJunkPile(f.host, 'pile'), 1)
  assert.deepEqual(nested, [0, 0, 0])
  assert.deepEqual(f.state.entries, ['z-survivor'])
  assert.equal(f.state.destroyed, false)
  assert.equal(f.state.active, false)
  assert.equal(f.trace.filter(row => row === 'latch:true').length, 1)
  assert.equal(f.trace.includes('66640:z-survivor:pile:0'), true)
  assert.equal(f.trace.includes('schedule:z-survivor:172800000'), true)
})
test('Remove28 may already destroy the pile; the high-level repeated-destroy leaf and full redrop are still reached', () => {
  const f = fixture()
  let hooks = 0,
    redrops = 0
  f.host.forceRemove = () => {
    f.state.destroyed = true
    hooks++
  }
  f.host.destroy = () => {
    if (!f.state.destroyed) {
      hooks++
      f.state.destroyed = true
    }
  }
  f.host.fullRedrop = () => {
    redrops++
  }
  assert.equal(api.maintainOriginalJunkPile(f.host, 'pile'), 1)
  assert.equal(hooks, 1)
  assert.equal(redrops, 1)
  assert.equal(f.state.active, false)
})
test('each reached leaf failure releases the shared latch and permits an independent later attempt', () => {
  for (const leaf of ['forceRemove', 'currentLocation', 'destroy', 'fullRedrop'] as const) {
    const f = fixture(),
      original = f.host[leaf]
    Object.defineProperty(f.host, leaf, {
      value() {
        throw Error(`owned ${leaf} failure`)
      },
      writable: true,
      configurable: true,
    })
    assert.throws(() => api.maintainOriginalJunkPile(f.host, 'pile'), new RegExp(`owned ${leaf} failure`))
    assert.equal(f.state.active, false)
    Object.defineProperty(f.host, leaf, { value: original, writable: true, configurable: true })
    f.state.count = 1
    f.state.entries = ['z-survivor']
    assert.equal(api.maintainOriginalJunkPile(f.host, 'pile'), 1)
    assert.equal(f.state.active, false)
  }
})
