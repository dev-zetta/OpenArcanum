// SPDX-License-Identifier: GPL-3.0-or-later
// Numeric native branch only: these ports grant no real Source pickup authority.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: "export * from './server/authority/OriginalNpcAgendaPickup'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'native-agenda-loose-pickup-tests.ts',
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
const run = (host: any) => api.tryOriginalNpcAgendaLooseItemPickup(host)
type Row = { readonly id: string; flags?: any; worth?: any; insertion?: any; distance?: any }
function fixture(rows: readonly Row[], queueResult: any = 1) {
  const actor = {},
    query = {},
    calls: string[] = [],
    byHandle = new Map<object, Row>(),
    handles = rows.map(row => {
      const handle = {}
      byHandle.set(handle, row)
      return handle
    })
  let index = 0,
    selected: object | undefined
  const row = (value: object) => {
    const found = byHandle.get(value)
    assert.ok(found)
    return found
  }
  const host = {
    actor,
    openLooseItems() {
      calls.push('open')
      return query
    },
    nextLooseItem(value: object) {
      assert.equal(value === query, true)
      const handle = handles[index++]
      calls.push(handle ? 'next:' + row(handle).id : 'end')
      return handle ?? null
    },
    itemFlags(value: object) {
      const current = row(value)
      calls.push('flags:' + current.id)
      return current.flags ?? 0
    },
    itemWorth(value: object) {
      const current = row(value)
      calls.push('worth:' + current.id)
      return current.worth ?? 1
    },
    checkInsertion(value: object, owner: object, locationOutput: number) {
      assert.equal(owner === actor, true)
      assert.equal(locationOutput, 0)
      const current = row(value)
      calls.push('insert:' + current.id)
      return current.insertion ?? 0
    },
    distance(owner: object, value: object) {
      assert.equal(owner === actor, true)
      const current = row(value)
      calls.push('distance:' + current.id)
      return current.distance ?? 1n
    },
    queuePickup(owner: object, value: object) {
      assert.equal(owner === actor, true)
      selected = value
      calls.push('queue:' + row(value).id)
      return queueResult
    },
    releaseLooseItems(value: object) {
      assert.equal(value === query, true)
      calls.push('release')
    },
  }
  return { host, calls, handles, selected: () => selected }
}
function observed(body: () => unknown) {
  try {
    return { failed: false, value: body() }
  } catch (error) {
    return { failed: true, error }
  }
}

test('loose pickup preserves lazy flag worth insertion distance order and queues before releasing', () => {
  const f = fixture([
    { id: 'flag', flags: 0x10 },
    { id: 'worthless', worth: 0 },
    { id: 'blocked', insertion: 1 },
    { id: 'first', worth: -1, distance: 100n },
    { id: 'near', distance: 3n },
    { id: 'tie', distance: 3n },
  ])
  assert.equal(run(f.host), true)
  assert.equal(f.selected() === f.handles[4], true)
  assert.deepEqual(f.calls, [
    'open',
    'next:flag',
    'flags:flag',
    'next:worthless',
    'flags:worthless',
    'worth:worthless',
    'next:blocked',
    'flags:blocked',
    'worth:blocked',
    'insert:blocked',
    'next:first',
    'flags:first',
    'worth:first',
    'insert:first',
    'distance:first',
    'next:near',
    'flags:near',
    'worth:near',
    'insert:near',
    'distance:near',
    'next:tie',
    'flags:tie',
    'worth:tie',
    'insert:tie',
    'distance:tie',
    'end',
    'queue:near',
    'release',
  ])
})
test('loose pickup compares signed HIGH and unsigned LOW exactly and retains first ties beyond Number precision', () => {
  for (const [distances, winner] of [
    [[-1n, 0n, -2n], 2],
    [[0xffffffffn, 0x100000000n, 0xfffffffen], 2],
    [[0x80000000n, 0x7fffffffn, 0xffffffffn], 1],
    [[0x20000000000001n, 0x20000000000000n, 0x20000000000000n], 1],
    [[0x7fffffffffffffffn, -0x8000000000000000n, -0x8000000000000000n], 1],
    [[-0x100000000n, -1n, -0x100000001n], 2],
  ] as const) {
    const f = fixture(distances.map((distance, index) => ({ id: String(index), distance })))
    assert.equal(run(f.host), true)
    assert.equal(f.selected() === f.handles[winner], true)
    assert.equal(f.calls.filter(call => call.startsWith('distance:')).length, 3)
  }
})
test('loose pickup reads even the first eligible distance and releases after its exact failure', () => {
  const f = fixture([{ id: 'first' }]),
    fault = Error('first distance failure')
  f.host.distance = () => {
    f.calls.push('distance:first')
    throw fault
  }
  const result = observed(() => run(f.host))
  assert.equal(result.failed, true)
  assert.equal(result.error === fault, true)
  assert.deepEqual(f.calls, [
    'open',
    'next:first',
    'flags:first',
    'worth:first',
    'insert:first',
    'distance:first',
    'release',
  ])
})
test('loose pickup queue failure is a continued miss with one attempt and no next-best retry', () => {
  for (const result of [0, -0]) {
    const f = fixture(
      [
        { id: 'near', distance: 1n },
        { id: 'far', distance: 2n },
      ],
      result,
    )
    assert.equal(run(f.host), false)
    assert.equal(f.selected() === f.handles[0], true)
    assert.deepEqual(f.calls.slice(-3), ['end', 'queue:near', 'release'])
  }
  for (const result of [1, -1, 0x80000000, 0xffffffff]) {
    const f = fixture([{ id: 'only' }], result)
    assert.equal(run(f.host), true)
    assert.deepEqual(f.calls.slice(-2), ['queue:only', 'release'])
  }
})
test('empty and wholly excluded loose queries release and explicitly continue without a queue or container call', () => {
  for (const rows of [
    [],
    [
      { id: 'flag', flags: 0x80000 },
      { id: 'zero', worth: 0 },
      { id: 'insert', insertion: -1 },
    ],
  ]) {
    const f = fixture(rows)
    assert.equal(run(f.host), false)
    assert.equal(f.selected(), undefined)
    assert.equal(f.calls.at(-1), 'release')
    assert.equal(
      f.calls.some(call => call.startsWith('queue:')),
      false,
    )
  }
})
test('loose pickup handles are opaque identities separate from numeric AIDs and never inspected', () => {
  let touched = 0,
    next = 0
  const opaque = () =>
      new Proxy(
        {},
        {
          get() {
            touched++
            throw Error('opaque handle property read')
          },
        },
      ),
    actor = opaque(),
    query = opaque(),
    item = opaque(),
    calls: string[] = []
  const host = {
    actor,
    openLooseItems: () => query,
    nextLooseItem(cap: object) {
      assert.equal(cap === query, true)
      return next++ === 0 ? item : null
    },
    itemFlags(value: object) {
      assert.equal(value === item, true)
      return 0
    },
    itemWorth: () => 1,
    checkInsertion(value: object, owner: object, locationOutput: number) {
      assert.equal(value === item && owner === actor, true)
      assert.equal(locationOutput, 0)
      return 0
    },
    distance: () => 1n,
    queuePickup(owner: object, value: object) {
      assert.equal(owner === actor && value === item, true)
      calls.push('queue')
      return 1
    },
    releaseLooseItems(value: object) {
      assert.equal(value === query, true)
      calls.push('release')
    },
  }
  assert.equal(run(host), true)
  assert.equal(touched, 0)
  assert.deepEqual(calls, ['queue', 'release'])
})
test('loose pickup port faults including thrown undefined preserve identity and still release once', () => {
  for (const port of ['nextLooseItem', 'itemFlags', 'itemWorth', 'checkInsertion', 'distance', 'queuePickup'] as const)
    for (const fault of [Error('port ' + port), undefined]) {
      const f = fixture([{ id: 'only' }])
      ;(f.host as any)[port] = () => {
        f.calls.push('fault:' + port)
        throw fault
      }
      const result = observed(() => run(f.host))
      assert.equal(result.failed, true)
      assert.equal(result.error === fault, true)
      assert.equal(f.calls.filter(call => call === 'release').length, 1)
      assert.equal(f.calls.at(-1), 'release')
    }
})
test('loose pickup release faults keep one identity and primary then cleanup ordering', () => {
  for (const primary of [Error('body'), undefined])
    for (const cleanup of [Error('release'), undefined]) {
      const f = fixture([{ id: 'only' }])
      f.host.queuePickup = () => {
        f.calls.push('queue')
        throw primary
      }
      f.host.releaseLooseItems = () => {
        f.calls.push('release')
        throw cleanup
      }
      const result = observed(() => run(f.host))
      assert.equal(result.failed, true)
      assert.equal(result.error instanceof AggregateError, true)
      const errors = (result.error as AggregateError).errors
      assert.equal(errors.length, 2)
      assert.equal(errors[0] === primary, true)
      assert.equal(errors[1] === cleanup, true)
      assert.deepEqual(f.calls.slice(-2), ['queue', 'release'])
    }
  for (const cleanup of [Error('release only'), undefined]) {
    const f = fixture([{ id: 'only' }])
    f.host.releaseLooseItems = () => {
      f.calls.push('release')
      throw cleanup
    }
    const result = observed(() => run(f.host))
    assert.equal(result.failed, true)
    assert.equal(result.error === cleanup, true)
    assert.deepEqual(f.calls.slice(-2), ['queue:only', 'release'])
  }
})
test('loose query acquisition failure owns no release and malformed rows release before refusal', () => {
  const f = fixture([]),
    fault = Error('open failed')
  f.host.openLooseItems = () => {
    throw fault
  }
  const result = observed(() => run(f.host))
  assert.equal(result.failed, true)
  assert.equal(result.error === fault, true)
  assert.deepEqual(f.calls, [])
  const other = fixture([])
  ;(other.host as any).nextLooseItem = () => 37
  const rejected = observed(() => run(other.host))
  assert.equal(rejected.failed, true)
  assert.equal((rejected.error as any).code, 'UNSUPPORTED_ORIGINAL_NPC_AGENDA_PICKUP')
  assert.deepEqual(other.calls, ['open', 'release'])
})
test('malformed numeric pickup ports refuse without coercion or then reads and release the actual query', () => {
  let touched = 0
  const poison = Object.defineProperty({}, 'then', {
      get() {
        touched++
        throw Error('then read')
      },
    }),
    proxy = new Proxy(
      {},
      {
        get() {
          touched++
          throw Error('coercion read')
        },
      },
    )
  for (const [port, values] of [
    ['itemFlags', [poison, proxy, Promise.resolve(0), 0.5]],
    ['itemWorth', [poison, proxy, 0x80000000]],
    ['checkInsertion', [poison, proxy, true]],
    ['distance', [0, poison, proxy, 0x8000000000000000n, -0x8000000000000001n]],
    ['queuePickup', [poison, proxy, Promise.resolve(1)]],
  ] as const)
    for (const value of values) {
      const f = fixture([{ id: 'only' }])
      ;(f.host as any)[port] = () => value
      const result = observed(() => run(f.host))
      assert.equal(result.failed, true)
      assert.equal((result.error as any).code, 'UNSUPPORTED_ORIGINAL_NPC_AGENDA_PICKUP')
      assert.equal(f.calls.at(-1), 'release')
    }
  assert.equal(touched, 0)
})
test('loose pickup re-reads current ports for each invocation and rejects nonvoid query release', () => {
  const f = fixture([{ id: 'only' }])
  let flags = 0x10,
    worth = 0,
    next = 0
  f.host.nextLooseItem = () => (next++ % 2 === 0 ? f.handles[0]! : null)
  f.host.itemFlags = () => flags
  f.host.itemWorth = () => worth
  assert.equal(run(f.host), false)
  flags = 0
  assert.equal(run(f.host), false)
  worth = -5
  assert.equal(run(f.host), true)
  ;(f.host as any).releaseLooseItems = () => Promise.resolve()
  const result = observed(() => run(f.host))
  assert.equal(result.failed, true)
  assert.match((result.error as Error).message, /void synchronous query release required/)
})
export type {}
