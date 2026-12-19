// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const api = require(
  process.env.ORIGINAL_PERMANENT_ID_CACHE_TEST_MODULE || '../../dist/src/maps/OriginalPermanentIdCache.cjs',
) as typeof import('../src/maps/OriginalPermanentIdCache.cjs')
type Handle = import('../src/maps/OriginalReferenceConversion.cjs').OriginalReferenceHandle
function id(tag = 2, a = 1, b = 0, c = 0, d = 0): Buffer {
  const bytes = Buffer.alloc(24, 0x63)
  bytes.writeInt16LE(tag)
  bytes.writeUInt32LE(a >>> 0, 8)
  bytes.writeUInt32LE(b >>> 0, 12)
  bytes.writeInt32LE(c | 0, 16)
  bytes.writeInt32LE(d | 0, 20)
  return bytes
}
const compare = api.compareOriginalObjectIds

test('signed tag order and equivalent null blocked and handle payloads match the native comparator', () => {
  const tags = [-2, -1, 0, 1, 2, 3]
  for (const [index, tag] of tags.entries()) {
    assert.equal(compare(id(tag), id(tag)), 0)
    if (index) {
      assert.equal(compare(id(tags[index - 1]), id(tag)), -1)
      assert.equal(compare(id(tag), id(tags[index - 1])), 1)
    }
  }
  for (const tag of [-2, -1, 0]) {
    const left = id(tag, 0, 1, -2, 3),
      right = id(tag, 0xffffffff, 0xffffffff, 4, -5)
    right.fill(0xa9, 2, 8)
    assert.equal(compare(left, right), 0)
    assert.equal(compare(right, left), 0)
  }
})

test('prototype and GUID fields compare numeric unsigned components rather than raw byte strings', () => {
  assert.equal(compare(id(1, 1), id(1, 256)), -1)
  assert.equal(compare(id(1, 0x7fffffff), id(1, 0x80000000)), -1)
  const prototype = id(1, 77),
    prototypePadding = Buffer.from(prototype)
  prototypePadding.fill(0xa1, 2, 8)
  prototypePadding.fill(0xb2, 12)
  assert.equal(compare(prototype, prototypePadding), 0)
  assert.equal(compare(id(2, 1), id(2, 256)), -1)
  assert.equal(compare(id(2, 0x7fffffff), id(2, 0x80000000)), -1)
  const base = id(2, 1, 0),
    greater12 = Buffer.from(base),
    greater14 = Buffer.from(base)
  greater12.writeUInt16LE(0x8000, 12)
  greater14.writeUInt16LE(0x7fff, 12)
  greater14.writeUInt16LE(0xffff, 14)
  assert.equal(compare(greater12, greater14), 1, 'unsigned ushort12 has priority')
  const smaller14 = Buffer.from(base),
    larger14 = Buffer.from(base)
  smaller14.writeUInt16LE(0x7fff, 14)
  larger14.writeUInt16LE(0x8000, 14)
  assert.equal(compare(smaller14, larger14), -1)
  for (let offset = 16; offset < 24; offset++) {
    const left = Buffer.from(base),
      right = Buffer.from(base)
    left[offset] = 0x7f
    right[offset] = 0x80
    left.fill(0xff, offset + 1)
    right.fill(0, offset + 1)
    assert.equal(compare(left, right), -1, `unsigned GUID byte ${offset} before its tail`)
  }
  const padding = Buffer.from(base)
  padding.fill(0xff, 2, 8)
  assert.equal(compare(base, padding), 0)
})

test('positions compare unsigned Y then X and signed TEMP_ID then map', () => {
  assert.equal(compare(id(3, 0xffffffff, 1, 99, 99), id(3, 0, 2, -99, -99)), -1, 'Y precedes X')
  assert.equal(compare(id(3, 0, 0x80000000), id(3, 0xffffffff, 0x7fffffff)), 1, 'Y is unsigned')
  assert.equal(compare(id(3, 0x80000000, 4), id(3, 0x7fffffff, 4)), 1, 'X is unsigned')
  assert.equal(compare(id(3, 5, 7, -1, 999), id(3, 5, 7, 0, -999)), -1, 'TEMP_ID is signed and precedes map')
  assert.equal(compare(id(3, 5, 7, -2147483648, 9), id(3, 5, 7, 2147483647, -9)), -1)
  assert.equal(compare(id(3, 5, 7, 3, -1), id(3, 5, 7, 3, 0)), -1, 'map is signed')
  assert.equal(compare(id(3, 5, 7, 3, -2147483648), id(3, 5, 7, 3, 2147483647)), -1)
  const original = id(3, 5, 7, -1, -2),
    padded = Buffer.from(original)
  padded.fill(0x98, 2, 8)
  assert.equal(compare(original, padded), 0)
})

test('unsorted insertion binary-searches exact keys and equivalent set updates one cached handle', () => {
  const cache = new api.OriginalPermanentIdCache({ isValidHandle: () => true })
  for (const value of [256, 4, 0x80000000, 1, 0xffffffff, 77]) cache.set(id(1, value), { low: value, high: 1 })
  assert.equal(cache.size, 6)
  for (const value of [1, 4, 77, 256, 0x80000000, 0xffffffff])
    assert.deepEqual(cache.lookupCached(id(1, value)), { low: value, high: 1 })
  assert.equal(cache.lookupCached(id(1, 66)), null)
  const changedPadding = id(1, 4)
  changedPadding.fill(0x11, 2, 8)
  changedPadding.fill(0xcc, 12)
  cache.set(changedPadding, { low: 17, high: 91 })
  assert.equal(cache.size, 6)
  assert.deepEqual(cache.lookupCached(id(1, 4)), { low: 17, high: 91 })
  cache.set(id(-2, 1, 2), { low: 1, high: 2 })
  cache.set(id(-2, 3, 4), { low: 9, high: 8 })
  assert.equal(cache.size, 7)
  assert.deepEqual(cache.lookupCached(id(-2, 999, 888)), { low: 9, high: 8 })
})

test('invalid and zero handles are not returned and stale entries can become valid without deleting them', () => {
  let valid = true,
    calls = 0
  const cache = new api.OriginalPermanentIdCache({
    isValidHandle: value => {
      calls++
      assert.equal(Object.isFrozen(value), true)
      return valid
    },
  })
  cache.set(id(2, 19), { low: 27, high: 61 })
  cache.set(id(2, 23), { low: 0, high: 0 })
  assert.equal(cache.lookupCached(id(2, 999)), null)
  assert.equal(cache.lookupCached(id(2, 23)), null)
  assert.equal(calls, 0)
  const first = cache.lookupCached(id(2, 19))!
  assert.deepEqual(first, { low: 27, high: 61 })
  assert.equal(calls, 1)
  valid = false
  assert.equal(cache.lookupCached(id(2, 19)), null)
  assert.equal(cache.size, 2)
  valid = true
  assert.equal(cache.lookupCached(id(2, 19)) === first, true)
})

test('keys and handles are detached, frozen and isolated per cache world, and clear permits reuse', () => {
  const one = new api.OriginalPermanentIdCache({ isValidHandle: () => true }),
    two = new api.OriginalPermanentIdCache({ isValidHandle: () => true })
  const bytes = id(2, 29),
    expected = Buffer.from(bytes),
    supplied = { low: 41, high: 43 }
  one.set(bytes, supplied)
  bytes.fill(0)
  supplied.low = 999
  const result = one.lookupCached(expected)!
  assert.deepEqual(result, { low: 41, high: 43 })
  assert.equal(Object.isFrozen(result), true)
  assert.equal(Reflect.set(result, 'low', 0), false)
  assert.equal(two.lookupCached(expected), null)
  two.set(expected, { low: 71, high: 73 })
  assert.deepEqual(one.lookupCached(expected), { low: 41, high: 43 })
  one.clear()
  assert.equal(one.size, 0)
  assert.equal(one.lookupCached(expected), null)
  assert.equal(two.size, 1)
  assert.deepEqual(two.lookupCached(expected), { low: 71, high: 73 })
  one.set(expected, { low: 83, high: 89 })
  assert.deepEqual(one.lookupCached(expected), { low: 83, high: 89 })
})

test('explicit entry bound limits new keys but permits key-equivalent updates and clear', () => {
  const cache = new api.OriginalPermanentIdCache({ isValidHandle: () => true, maxEntries: 1 })
  cache.set(id(1, 1), { low: 1, high: 1 })
  cache.set(id(1, 1), { low: 2, high: 2 })
  assert.throws(() => cache.set(id(1, 2), { low: 3, high: 3 }), /admission bound exceeded/)
  assert.equal(cache.size, 1)
  assert.deepEqual(cache.lookupCached(id(1, 1)), { low: 2, high: 2 })
  cache.clear()
  cache.set(id(1, 2), { low: 3, high: 3 })
  assert.equal(cache.size, 1)
  for (const maxEntries of [0, -1, 1.5, 100001, Infinity, null, undefined]) {
    assert.throws(
      () => new api.OriginalPermanentIdCache({ isValidHandle: () => true, maxEntries: maxEntries as number }),
      /admission bound/,
    )
  }
})

test('validator faults and attempted reentrant set clear or lookup do not change installed cache data', () => {
  let operation: 'set' | 'clear' | 'lookup' | 'fault' | 'valid' = 'valid'
  const original = Error('validator fault')
  let cache: InstanceType<typeof api.OriginalPermanentIdCache>
  cache = new api.OriginalPermanentIdCache({
    isValidHandle: () => {
      if (operation === 'fault') throw original
      if (operation !== 'valid') {
        try {
          if (operation === 'set') cache.set(id(1, 99), { low: 9, high: 9 })
          if (operation === 'clear') cache.clear()
          if (operation === 'lookup') cache.lookupCached(id(1, 1))
        } catch {
          /* An attempted mutation still invalidates the outer read. */
        }
      }
      return true
    },
  })
  cache.set(id(1, 1), { low: 1, high: 2 })
  operation = 'fault'
  assert.throws(
    () => cache.lookupCached(id(1, 1)),
    error => error === original,
  )
  for (operation of ['set', 'clear', 'lookup'] as const) {
    assert.throws(() => cache.lookupCached(id(1, 1)), /reentrant/)
    assert.equal(cache.size, 1)
  }
  operation = 'valid'
  assert.deepEqual(cache.lookupCached(id(1, 1)), { low: 1, high: 2 })
  assert.equal(cache.lookupCached(id(1, 99)), null)
})

test('raw view capture ignores shadow slots and rejects proxy malformed IDs without executing traps', () => {
  let reads = 0
  const original = id(3, 9, 19, -1, -2),
    padded = Buffer.concat([Buffer.alloc(7, 0xa1), original, Buffer.alloc(5, 0xa2)])
  const view = new Uint8Array(padded.buffer, padded.byteOffset + 7, 24)
  for (const key of ['buffer', 'byteOffset', 'byteLength', 'length'])
    Object.defineProperty(view, key, {
      get() {
        reads++
        throw Error('intrinsic slots required')
      },
    })
  const cache = new api.OriginalPermanentIdCache({ isValidHandle: () => true })
  cache.set(view, { low: 9, high: 19 })
  assert.equal(compare(view, original), 0)
  assert.deepEqual(cache.lookupCached(original), { low: 9, high: 19 })
  assert.equal(reads, 0)
  const proxy = new Proxy(original, {
    get() {
      reads++
      throw Error('proxy')
    },
    getPrototypeOf() {
      reads++
      throw Error('proxy prototype')
    },
  })
  for (const bytes of [proxy, Buffer.alloc(23), Buffer.alloc(25), {}, null, id(19)]) {
    assert.throws(() => compare(bytes as Uint8Array, original))
    assert.throws(() => cache.lookupCached(bytes as Uint8Array))
    assert.throws(() => cache.set(bytes as Uint8Array, { low: 1, high: 1 }))
  }
  assert.equal(reads, 0)
  assert.equal(cache.size, 1)
})

test('constructor and handle data reject callbacks accessors proxies and invalid DWORD values', () => {
  let reads = 0,
    calls = 0
  const proxy = new Proxy(() => true, {
    apply() {
      calls++
      return true
    },
    get() {
      reads++
      throw Error('callback property')
    },
  })
  for (const isValidHandle of [
    proxy,
    null,
    1,
    async () => {
      calls++
      return true
    },
  ]) {
    assert.throws(
      () => new api.OriginalPermanentIdCache({ isValidHandle: isValidHandle as (handle: Handle) => boolean }),
    )
  }
  assert.throws(
    () =>
      new api.OriginalPermanentIdCache({
        get isValidHandle() {
          reads++
          return () => true
        },
      }),
  )
  const cache = new api.OriginalPermanentIdCache({ isValidHandle: () => true })
  const accessor = {
      get low() {
        reads++
        return 1
      },
      high: 2,
    },
    resultProxy = new Proxy(
      { low: 1, high: 2 },
      {
        get() {
          reads++
          throw Error('handle proxy')
        },
        getPrototypeOf() {
          reads++
          throw Error('handle prototype')
        },
      },
    )
  for (const value of [
    accessor,
    resultProxy,
    { low: 1 },
    { low: 1, high: 2, extra: true },
    { low: -1, high: 0 },
    { low: 0, high: 0x100000000 },
    { low: 0.5, high: 1 },
  ]) {
    assert.throws(() => cache.set(id(), value as Handle))
  }
  assert.equal(reads, 0)
  assert.equal(calls, 0)
  assert.equal(cache.size, 0)
})

test('validator results must be synchronous booleans without consulting result accessors', async () => {
  let reads = 0
  for (const value of [
    undefined,
    1,
    null,
    {
      get then() {
        reads++
        throw Error('then')
      },
    },
    new Proxy({}, {}),
  ]) {
    const cache = new api.OriginalPermanentIdCache({
      isValidHandle: (() => value) as unknown as (handle: Handle) => boolean,
    })
    cache.set(id(), { low: 1, high: 2 })
    assert.throws(() => cache.lookupCached(id()), /boolean/)
  }
  for (const value of [Promise.resolve(true), Promise.reject(Error('discarded validity fault'))]) {
    const cache = new api.OriginalPermanentIdCache({
      isValidHandle: (() => value) as unknown as (handle: Handle) => boolean,
    })
    cache.set(id(), { low: 1, high: 2 })
    assert.throws(() => cache.lookupCached(id()), /synchronously/)
  }
  assert.equal(reads, 0)
  await Promise.resolve()
})
