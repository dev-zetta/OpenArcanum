// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const api = require(
  process.env.ORIGINAL_OBJECT_POOL_TEST_MODULE || '../../dist/src/maps/OriginalObjectPool.cjs',
) as typeof import('../src/maps/OriginalObjectPool.cjs')
type Handle = import('../src/maps/OriginalObjectPool.cjs').OriginalObjectHandle
type State = import('../src/maps/OriginalObjectPool.cjs').OriginalObjectPoolState
const nil: Handle = { low: 0, high: 0 }
const pool = (seed = 1, maxSlots?: number) =>
  new api.OriginalObjectPool(
    maxSlots === undefined ? { initialGeneration: seed } : { initialGeneration: seed, maxSlots },
  )
// Independently written native bitfield oracle: slot<<29, generation<<3, marker2.
function handle(slot: number, generation: number, spare = 0): Handle {
  return { low: ((slot % 8) * 0x20000000 + generation * 8 + spare + 2) >>> 0, high: Math.floor(slot / 8) }
}
function mutable(state: State): State {
  return JSON.parse(JSON.stringify(state)) as State
}

test('explicit seed helper masks clock words and initialization separates native capacities from modern admission', () => {
  assert.equal(api.createOriginalPoolInitialGeneration(0), 1)
  assert.equal(api.createOriginalPoolInitialGeneration(0x3fffff), 0x7fffff)
  assert.equal(api.createOriginalPoolInitialGeneration(0x400000), 1)
  assert.equal(api.createOriginalPoolInitialGeneration(-1), 0x7fffff)
  assert.equal(api.createOriginalPoolInitialGeneration(0xffffffff), 0x7fffff)
  const f = pool(17, 1),
    state = f.snapshot()
  assert.equal(state.capacity, 8192)
  assert.equal(state.freeCapacity, 4096)
  assert.equal(state.liveCount, 0)
  assert.equal(state.nextGeneration, 17)
  assert.equal(state.headers.length, 0)
  assert.equal(state.freeIndices.length, 0)
  assert.equal(state.requestedHandle.low, 0)
  assert.equal(state.requestedHandle.high, 0)
  assert.equal(f.allocate()!.low, 138)
  assert.equal(f.allocate(), null)
  for (const word of [NaN, Infinity, 0.5, -0x80000001, 0x100000000])
    assert.throws(() => api.createOriginalPoolInitialGeneration(word))
})

test('known DWORD handles cross the low-word slot boundary and native walk is descending H only', () => {
  const f = pool(7),
    allocated: Handle[] = []
  for (let index = 0; index < 10; index++) allocated.push(f.allocate()!)
  assert.equal(allocated[0]!.low, 0x3a)
  assert.equal(allocated[0]!.high, 0)
  assert.equal(allocated[7]!.low, 0xe0000072)
  assert.equal(allocated[7]!.high, 0)
  assert.equal(allocated[8]!.low, 0x7a)
  assert.equal(allocated[8]!.high, 1)
  assert.equal(f.slotOf(allocated[8]!), 8)
  f.release(allocated[7]!)
  f.release(allocated[2]!)
  const rows = f.walk()
  assert.equal(rows.map(row => row.slot).join(','), '9,8,6,5,4,3,1,0')
  assert.equal(rows[0]!.header, 0x1048)
  assert.equal(rows[0]!.handle.low, 0x20000082)
  assert.equal(rows[0]!.handle.high, 1)
  assert.equal(Object.isFrozen(rows), true)
  assert.equal(Object.isFrozen(rows[0]), true)
  assert.equal(Object.isFrozen(rows[0]!.handle), true)
})

test('generation wraps after 23 bits and stale handles cannot release the LIFO reused slot', () => {
  const f = pool(0x7fffff),
    first = f.allocate()!,
    second = f.allocate()!
  assert.equal(first.low, 0x3fffffa)
  assert.equal(second.low, 0x2000000a)
  assert.equal(f.snapshot().nextGeneration, 2)
  f.release(first)
  f.release(second)
  assert.equal(f.snapshot().headers.join(','), '80,80')
  assert.equal(f.snapshot().freeIndices.join(','), '0,1')
  const reused = f.allocate()!
  assert.equal(f.slotOf(reused), 1)
  assert.equal(reused.low, 0x20000012)
  assert.equal(f.isValidHandle(first), false)
  assert.equal(f.isValidHandle(second), false)
  assert.equal(f.isValidHandle(reused), true)
  const before = JSON.stringify(f.snapshot())
  assert.throws(() => f.release(second), /current non-NULL/)
  assert.throws(() => f.release(nil), /current non-NULL/)
  assert.equal(JSON.stringify(f.snapshot()), before)
  assert.equal(f.allocate()!.low, 0x1a)
})

test('native NULL validity is separate from marker generation and admitted signed slot checks', () => {
  const f = pool(),
    current = f.allocate()!
  assert.equal(f.isValidHandle(nil), true)
  assert.equal(
    f.isValidHandle({ low: current.low | 0x1c000000, high: current.high }),
    true,
    'native spare bits are not validity keys',
  )
  assert.equal(f.isValidHandle({ low: current.low ^ 1, high: 0 }), false)
  assert.equal(f.isValidHandle(handle(0, 2)), false)
  assert.equal(f.isValidHandle({ low: 2, high: 0xffffffff }), false)
  assert.equal(f.isValidHandle(handle(100000, 1)), false)
  for (const value of [nil, { low: 3, high: 0 }, { low: 2, high: 0xffffffff }, handle(100000, 1)])
    assert.throws(() => f.slotOf(value), /admitted domain/)
  f.release(current)
  assert.equal(f.isValidHandle(current), false)
  const nativeBound = pool(1, 0x200000)
  assert.equal(nativeBound.slotOf({ low: 0xe3fffffa, high: 0x3ffff }), 0x1fffff)
  assert.equal(
    nativeBound.isValidHandle({ low: 0xe3fffffa, high: 0x3ffff }),
    false,
    'extracting an admitted slot does not make it allocated',
  )
  assert.throws(() => nativeBound.slotOf(handle(0x200000, 1)), /admitted domain/)
})

test('issued handles retain their shape without carrying pool membership or generation', () => {
  const issuer = pool(24, 2),
    first = issuer.allocate()!,
    second = issuer.allocate()!
  const foreign = pool(24, 1)
  assert.equal(foreign.isValidHandle(first), false, 'the other pool has no live slot yet')
  foreign.allocate()
  assert.equal(foreign.isValidHandle(first), true, 'the same words identify its live slot')
  assert.equal(foreign.isValidHandle(second), false, 'the other pool still enforces its own bound')
  assert.throws(() => issuer.isValidHandle(new Proxy(first, {})), /plain own data/)
  assert.throws(() => issuer.isValidHandle(Object.freeze({ ...first, extra: true })), /unexpected or missing data keys/)
  issuer.release(first)
  const replacement = issuer.allocate()!
  assert.equal(issuer.slotOf(replacement), issuer.slotOf(first))
  assert.equal(issuer.isValidHandle(first), false, 'reusing the slot did not carry the old generation')
  assert.equal(issuer.isValidHandle(replacement), true)
})

test('a replaced freeze retains its receiver and cannot certify handle shape', () => {
  const issuer = pool(),
    descriptor = Object.getOwnPropertyDescriptor(Object, 'freeze')!
  let receiver: unknown, issued: Handle
  Object.defineProperty(Object, 'freeze', {
    ...descriptor,
    value(this: unknown, value: unknown) {
      receiver = this
      return value
    },
  })
  try {
    issued = issuer.allocate()!
  } finally {
    Object.defineProperty(Object, 'freeze', descriptor)
  }
  assert.equal(receiver === Object, true)
  Object.defineProperty(issued, 'low', {
    get() {
      throw Error('Handle accessor was read')
    },
  })
  assert.throws(() => issuer.isValidHandle(issued), /accessors are unsupported/)
})

test('DWORD decoding matches the signed 64-bit slot and generation layout', () => {
  const f = pool(0x7ffff8, 32),
    allocated = Array.from({ length: 18 }, () => f.allocate()!)
  const native = BigInt.asIntN,
    saved = f.snapshot()
  for (const high of [0, 1, 2, 3, 0x3ffff, 0x40000, 0x7fffffff, 0x80000000, 0xffffffff]) {
    for (let lowSlot = 0; lowSlot < 8; lowSlot++) {
      const low = allocated[(high * 8 + lowSlot) % allocated.length]!.low & 0x3ffffff
      for (const spare of [0, 0x14000000, 0x1c000000]) {
        const value = { low: (lowSlot * 0x20000000 + low + spare) >>> 0, high }
        const word = native(64, (BigInt(high) << 32n) | BigInt(value.low))
        const slot = Number(word >> 29n),
          generation = Number((word >> 3n) & 0x7fffffn)
        assert.equal(f.isValidHandle(value), slot >= 0 && saved.headers[slot] === ((generation << 8) | 0x48))
        if (slot >= 0 && slot < 32) assert.equal(f.slotOf(value), slot)
        else assert.throws(() => f.slotOf(value), /admitted domain/)
      }
    }
  }
})

test('capacity and free stack grow at their independently verified native block sizes', () => {
  const f = pool(1, 9000),
    values: Handle[] = []
  for (let index = 0; index < 8192; index++) values.push(f.allocate()!)
  assert.equal(f.snapshot().capacity, 8192)
  values.push(f.allocate()!)
  assert.equal(f.snapshot().capacity, 16384)
  for (let index = 0; index < 4096; index++) f.release(values[index]!)
  assert.equal(f.snapshot().freeCapacity, 4096)
  f.release(values[4096]!)
  assert.equal(f.snapshot().freeCapacity, 6144)
  assert.equal(f.snapshot().freeIndices.length, 4097)
  assert.equal(f.slotOf(f.allocate()!), 4096)
  assert.equal(f.snapshot().freeCapacity, 6144, 'popping does not shrink native backing capacity')
})

test('request extends every intermediate P slot and uses the exact requested words without advancing generation', () => {
  const f = pool(11, 9000),
    wanted = handle(8200, 0, 0x10000000)
  assert.equal(f.request(wanted), true)
  const pending = f.snapshot()
  assert.equal(pending.capacity, 16384)
  assert.equal(pending.freeCapacity, 10240)
  assert.equal(pending.headers.length, 8201)
  assert.equal(pending.freeIndices.length, 8201)
  assert.equal(pending.freeIndices[0], 0)
  assert.equal(pending.freeIndices[8200], 8200)
  assert.equal(
    pending.headers.every(value => value === 0x50),
    true,
  )
  const restored = api.OriginalObjectPool.fromSnapshot(pending, { maxSlots: 9000 }),
    received = restored.allocate()!
  assert.equal(received.low, wanted.low)
  assert.equal(received.high, wanted.high)
  assert.equal(Object.isFrozen(received), true)
  assert.equal(restored.isValidHandle(received), true)
  assert.equal(restored.snapshot().headers[8200], 0x48)
  assert.equal(restored.snapshot().nextGeneration, 11)
  assert.equal(restored.walk()[0]!.handle.low, 2, 'walk regenerates canonical handle rather than spare request bits')
  assert.equal(restored.walk()[0]!.handle.high, 1025)
  assert.equal(restored.slotOf(restored.allocate()!), 8199)
})

test('non-top requested reuse preserves the native H free prefix duplicate indices and counter discrepancy', () => {
  // 004E5530 does not remove the chosen free entry; 004E4E60 merely decrements
  // the prefix. Repairing it would hide a native requested-handle quirk.
  const f = pool(1, 3),
    zero = f.allocate()!,
    one = f.allocate()!,
    two = f.allocate()!
  f.release(zero)
  f.release(two)
  assert.equal(f.request(handle(0, 71)), true)
  const requested = f.allocate()!
  assert.equal(requested.low, 570)
  assert.equal(f.snapshot().freeIndices.join(','), '0')
  assert.equal(f.snapshot().headers[0], 0x4748)
  const next = f.allocate()!
  assert.equal(f.slotOf(next), 0)
  assert.equal(f.isValidHandle(requested), false)
  assert.equal(f.snapshot().liveCount, 3)
  assert.equal(f.walk().length, 2)
  f.release(next)
  assert.equal(f.request(handle(2, 99)), true)
  f.allocate()
  f.release(one)
  assert.equal(f.snapshot().freeIndices.join(','), '1')
  // Retain an H free entry, then release that H while another slot stays live:
  // this gives a reachable duplicate prefix, accepted verbatim on rewind.
  const g = pool(1, 4),
    a = g.allocate()!,
    b = g.allocate()!,
    c = g.allocate()!,
    d = g.allocate()!
  g.release(a)
  g.release(b)
  g.release(c)
  g.request(handle(0, 17))
  const again = g.allocate()!
  assert.equal(g.snapshot().freeIndices.join(','), '0,1')
  g.release(again)
  assert.equal(g.snapshot().freeIndices.join(','), '0,1,0')
  const clone = api.OriginalObjectPool.fromSnapshot(g.snapshot(), { maxSlots: 4 })
  assert.equal(JSON.stringify(clone.snapshot()), JSON.stringify(g.snapshot()))
  assert.equal(clone.isValidHandle(d), true)
  assert.equal(clone.slotOf(clone.allocate()!), 0)
})

test('failed requests preserve pending request and all metadata; a later valid request replaces it', () => {
  const f = pool(1, 3),
    existing = f.allocate()!
  assert.equal(f.request(handle(1, 19)), true)
  const before = JSON.stringify(f.snapshot())
  for (const value of [nil, { low: 3, high: 0 }, existing, handle(3, 1), { low: 2, high: 0xffffffff }]) {
    assert.equal(f.request(value), false)
    assert.equal(JSON.stringify(f.snapshot()), before)
  }
  assert.equal(f.request(handle(2, 23)), true)
  assert.equal(f.allocate()!.low, 0x400000ba)
  assert.equal(f.snapshot().requestedHandle.low, 0)
  assert.equal(f.snapshot().freeIndices.join(','), '1')
})

test('bounded restored native anomaly never silently repairs a requested free-prefix underflow', () => {
  const f = pool(1, 4),
    a = f.allocate()!,
    b = f.allocate()!
  f.allocate()
  f.release(a)
  f.release(b)
  f.request(handle(0, 7))
  f.allocate()
  f.allocate()
  assert.equal(f.snapshot().liveCount, 3)
  assert.equal(f.snapshot().freeIndices.length, 0)
  assert.equal(f.snapshot().headers[1], 0x50)
  assert.equal(f.request(handle(1, 11)), true, 'native request sees P even though free count is zero')
  const saved = f.snapshot(),
    clone = api.OriginalObjectPool.fromSnapshot(saved, { maxSlots: 4 })
  assert.throws(() => f.allocate(), /underflow free prefix/)
  assert.throws(() => clone.allocate(), /underflow free prefix/)
  assert.equal(JSON.stringify(f.snapshot()), JSON.stringify(saved))
  assert.equal(JSON.stringify(clone.snapshot()), JSON.stringify(saved))
})

test('snapshots are detached immutable save values and rewind replays allocation generation independently', () => {
  const f = pool(29),
    a = f.allocate()!,
    b = f.allocate()!
  f.release(a)
  const saved = f.snapshot(),
    cloneInput = mutable(saved),
    clone = api.OriginalObjectPool.fromSnapshot(cloneInput)
  assert.equal(Object.isFrozen(saved), true)
  assert.equal(Object.isFrozen(saved.headers), true)
  assert.equal(Object.isFrozen(saved.freeIndices), true)
  assert.equal(Object.isFrozen(saved.requestedHandle), true)
  assert.equal(Reflect.set(saved.headers, '0', 0), false)
  ;(cloneInput.headers as number[])[0] = 0
  const nextOne = f.allocate()!,
    nextTwo = clone.allocate()!
  assert.equal(nextOne.low, nextTwo.low)
  assert.equal(nextOne.high, nextTwo.high)
  assert.equal(clone.isValidHandle(b), true)
  assert.equal(saved.headers[0], 0x50)
  clone.release(nextTwo)
  assert.equal(f.isValidHandle(nextOne), true)
  assert.equal(clone.isValidHandle(nextTwo), false)
  const rewind = api.OriginalObjectPool.fromSnapshot(saved)
  assert.equal(rewind.allocate()!.low, nextOne.low)
})

test('native first-walk zero live-counter gate is retained independently of saved H status', () => {
  // Snapshot admission preserves bounded numeric/header state, rather than
  // claiming to prove that arbitrary restored bytes have a native history.
  const state: State = {
    version: 1,
    nextGeneration: 2,
    capacity: 8192,
    freeCapacity: 4096,
    liveCount: 0,
    headers: [0x148],
    freeIndices: [0],
    requestedHandle: nil,
  }
  const f = api.OriginalObjectPool.fromSnapshot(state)
  assert.equal(f.isValidHandle(handle(0, 1)), true)
  assert.equal(f.walk().length, 0, '004E53C0 returns before scanning when live counter is zero')
  assert.throws(() => f.release(handle(0, 1)), /current non-NULL/)
  assert.equal(f.snapshot().liveCount, 0)
})

test('per-world pool validity makes permanent-ID cache stale entries miss after native slot reuse', () => {
  const cacheApi = require(
    process.env.ORIGINAL_PERMANENT_ID_CACHE_TEST_MODULE || '../../dist/src/maps/OriginalPermanentIdCache.cjs',
  ) as typeof import('../src/maps/OriginalPermanentIdCache.cjs')
  const f = pool(37),
    other = pool(51),
    cache = new cacheApi.OriginalPermanentIdCache({ isValidHandle: value => f.isValidHandle(value) })
  const id = Buffer.alloc(24)
  id.writeInt16LE(2)
  id.writeUInt32LE(0x12345678, 8)
  const first = f.allocate()!
  cache.set(id, first)
  assert.equal(cache.lookupCached(id)!.low, first.low)
  f.release(first)
  assert.equal(cache.lookupCached(id), null)
  assert.equal(cache.size, 1)
  const fresh = f.allocate()!
  assert.equal(fresh.low === first.low, false)
  assert.equal(cache.lookupCached(id), null)
  cache.set(id, fresh)
  assert.equal(cache.lookupCached(id)!.low, fresh.low)
  assert.equal(other.isValidHandle(fresh), false)
  cache.set(id, nil)
  assert.equal(f.isValidHandle(nil), true)
  assert.equal(cache.lookupCached(id), null)
})

test('constructor and restore reject unknown proxy accessor and malformed option data without reading getters', () => {
  let reads = 0
  const getter = {
    get initialGeneration() {
      reads++
      return 1
    },
  }
  const proxy = new Proxy(
    { initialGeneration: 1 },
    {
      get() {
        reads++
        throw Error('proxy')
      },
      ownKeys() {
        reads++
        return []
      },
    },
  )
  for (const value of [
    getter,
    proxy,
    {},
    { initialGeneration: 0 },
    { initialGeneration: 0x800000 },
    { initialGeneration: 1.5 },
    { initialGeneration: 1, extra: true },
    { initialGeneration: 1, maxSlots: undefined },
  ]) {
    assert.throws(
      () => new api.OriginalObjectPool(value as import('../src/maps/OriginalObjectPool.cjs').OriginalObjectPoolOptions),
    )
  }
  for (const maximum of [0, -1, 0.5, Infinity, 0x200001]) assert.throws(() => pool(1, maximum))
  const f = pool(),
    state = f.snapshot()
  assert.throws(() =>
    api.OriginalObjectPool.fromSnapshot(state, {
      get maxSlots() {
        reads++
        return 1
      },
    }),
  )
  assert.throws(() => api.OriginalObjectPool.fromSnapshot(state, { extra: true } as object))
  assert.equal(reads, 0)
})

test('handle admission rejects getters proxies hidden keys and invalid DWORDs atomically', () => {
  let reads = 0
  const f = pool(),
    current = f.allocate()!,
    before = JSON.stringify(f.snapshot())
  const hidden = Object.defineProperty({ ...current }, 'extra', { value: true })
  const proxy = new Proxy(current, {
    get() {
      reads++
      throw Error('proxy')
    },
    ownKeys() {
      reads++
      return []
    },
  })
  for (const value of [
    {
      get low() {
        reads++
        return 2
      },
      high: 0,
    },
    proxy,
    hidden,
    {},
    null,
    { low: -1, high: 0 },
    { low: 2, high: 0x100000000 },
    { low: 2, high: 0.5 },
    Promise.resolve(current),
  ]) {
    for (const operation of [
      (v: Handle) => f.isValidHandle(v),
      (v: Handle) => f.slotOf(v),
      (v: Handle) => f.release(v),
      (v: Handle) => f.request(v),
    ])
      assert.throws(() => operation(value as Handle))
    assert.equal(JSON.stringify(f.snapshot()), before)
  }
  assert.equal(reads, 0)
})

test('snapshot admission rejects absent hidden accessor sparse and inconsistent state before installing anything', () => {
  const f = pool(),
    a = f.allocate()!,
    b = f.allocate()!
  f.release(a)
  const saved = f.snapshot(),
    before = JSON.stringify(saved)
  const states: unknown[] = [
    null,
    { ...saved, version: 2 },
    { ...saved, extra: 1 },
    { ...saved, nextGeneration: 0 },
    { ...saved, capacity: 8191 },
    { ...saved, freeCapacity: 4097 },
    { ...saved, liveCount: 2 },
    { ...saved, headers: [0x50] },
    { ...saved, headers: [0x150, 0x248] },
    { ...saved, headers: [0x50, 0x80000048] },
    { ...saved, freeIndices: [2] },
    { ...saved, freeIndices: [-1] },
    { ...saved, requestedHandle: b },
    { ...saved, requestedHandle: handle(5, 1) },
    { ...saved, freeIndices: Array(1) },
  ]
  let reads = 0
  states.push(
    new Proxy(saved, {
      ownKeys() {
        reads++
        return []
      },
    }),
  )
  states.push({
    ...saved,
    get liveCount() {
      reads++
      return 1
    },
  })
  const accessor = [0x50, 0x248]
  Object.defineProperty(accessor, '0', {
    get() {
      reads++
      return 0x50
    },
  })
  states.push({ ...saved, headers: accessor })
  const hidden = [0x50, 0x248]
  Object.defineProperty(hidden, Symbol('hidden'), { value: true })
  states.push({ ...saved, headers: hidden })
  for (const value of states) assert.throws(() => api.OriginalObjectPool.fromSnapshot(value as State))
  assert.equal(reads, 0)
  assert.equal(JSON.stringify(f.snapshot()), before)
  assert.throws(() => api.OriginalObjectPool.fromSnapshot(saved, { maxSlots: 1 }), /admission bound/)
})
