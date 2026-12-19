// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const conversion = require(
  process.env.ORIGINAL_REFERENCE_CONVERSION_TEST_MODULE || '../../dist/src/maps/OriginalReferenceConversion.cjs',
) as typeof import('../src/maps/OriginalReferenceConversion.cjs')
type Lookup = import('../src/maps/OriginalReferenceConversion.cjs').OriginalReferenceLookup
function id(tag: number): Buffer {
  const bytes = Buffer.from(Array.from({ length: 24 }, (_, index) => (index * 11 + 23) & 0xff))
  bytes.writeInt16LE(tag)
  return bytes
}
function bytesOf(value: import('../src/maps/OriginalObject.cjs').OriginalObjectId) {
  return Buffer.from(value.raw, 'hex')
}

test('null skips lookup and preserves all24 bytes including nonzero padding and union', () => {
  const bytes = id(0),
    before = Buffer.from(bytes)
  let calls = 0
  const result = conversion.convertOriginalObjectReference(bytes, () => {
    calls++
    throw Error('null must not resolve')
  })
  assert.equal(calls, 0)
  assert.equal(result.status, 'unchanged-null')
  assert.equal(result.written, false)
  assert.equal(result.input === result.output, true)
  assert.equal(result.input.kind, 'null')
  assert.equal(result.input.raw, before.toString('hex'))
  assert.equal(result.output.raw, before.toString('hex'))
  assert.equal(bytes.equals(before), true)
})

test('every nonnull decoder kind resolves by changing only kind and the two handle words', () => {
  const kinds = [
    [-1, 'blocked'],
    [-2, 'handle'],
    [1, 'prototype'],
    [2, 'guid'],
    [3, 'position'],
  ] as const
  for (const [tag, kind] of kinds) {
    const bytes = id(tag),
      original = Buffer.from(bytes)
    let calls = 0
    const result = conversion.convertOriginalObjectReference(bytes, decoded => {
      calls++
      assert.equal(decoded.kind, kind)
      assert.equal(decoded.raw, original.toString('hex'))
      assert.equal(Object.isFrozen(decoded), true)
      return { low: 0x12345678, high: 0xfedcba98 }
    })
    const expected = Buffer.from(original)
    expected.writeInt16LE(-2)
    expected.writeUInt32LE(0x12345678, 8)
    expected.writeUInt32LE(0xfedcba98, 12)
    assert.equal(calls, 1)
    assert.equal(result.status, 'resolved')
    assert.equal(result.written, true)
    assert.equal(result.input.raw, original.toString('hex'))
    assert.equal(result.output.raw, expected.toString('hex'))
    assert.equal(result.output.kind, 'handle')
    assert.equal(bytes.equals(original), true)
    assert.equal(bytesOf(result.output).subarray(2, 8).equals(original.subarray(2, 8)), true)
    assert.equal(bytesOf(result.output).subarray(16).equals(original.subarray(16)), true)
  }
})

test('failed and zero64 lookups clear only the signed16 kind for all nonnull input kinds', () => {
  for (const tag of [-1, -2, 1, 2, 3])
    for (const lookup of [() => null, () => ({ low: 0, high: 0 })]) {
      const bytes = id(tag),
        expected = Buffer.from(bytes)
      expected.writeInt16LE(0)
      const result = conversion.convertOriginalObjectReference(bytes, lookup)
      assert.equal(result.status, 'unresolved')
      assert.equal(result.written, true)
      assert.equal(result.output.kind, 'null')
      assert.equal(result.output.raw, expected.toString('hex'))
      assert.equal(bytesOf(result.output).subarray(2).equals(bytes.subarray(2)), true, 'all22 non-tag bytes retained')
      assert.equal(result.input.raw, bytes.toString('hex'))
    }
})

test('either nonzero DWORD is a successful handle and repeated equal writes remain written', () => {
  for (const value of [
    { low: 1, high: 0 },
    { low: 0, high: 1 },
    { low: 0xffffffff, high: 0xffffffff },
  ]) {
    const bytes = id(-2)
    bytes.writeUInt32LE(value.low, 8)
    bytes.writeUInt32LE(value.high, 12)
    const result = conversion.convertOriginalObjectReference(bytes, () => value)
    assert.equal(result.status, 'resolved')
    assert.equal(result.written, true)
    assert.equal(result.input.raw, result.output.raw)
    assert.equal(result.input === result.output, false, 'a performed write returns a distinct decoded result')
  }
})

test('caller input and returned handle mutation during lookup cannot rewrite the captured ObjectID', () => {
  const original = id(2),
    padded = Buffer.concat([Buffer.alloc(7, 0xa1), original, Buffer.alloc(9, 0xa2)])
  const input = new Uint8Array(padded.buffer, padded.byteOffset + 7, 24),
    returned = { low: 29, high: 71 }
  const result = conversion.convertOriginalObjectReference(input, decoded => {
    input.fill(0)
    assert.equal(decoded.raw, original.toString('hex'))
    assert.equal(Reflect.set(decoded, 'raw', 'overwritten'), false)
    return returned
  })
  returned.low = 999
  returned.high = 888
  const expected = Buffer.from(original)
  expected.writeInt16LE(-2)
  expected.writeUInt32LE(29, 8)
  expected.writeUInt32LE(71, 12)
  assert.equal(result.input.raw, original.toString('hex'))
  assert.equal(result.output.raw, expected.toString('hex'))
  assert.equal(padded[6], 0xa1)
  assert.equal(padded[31], 0xa2)
  const failed = conversion.convertOriginalObjectReference(original, () => {
    original.fill(0)
    return null
  })
  assert.equal(failed.output.raw.slice(4), failed.input.raw.slice(4))
})

test('conversion and decoded IDs are immutable without retaining result objects or mutable byte views', () => {
  const result = conversion.convertOriginalObjectReference(id(3), () => ({ low: 17, high: 91 }))
  for (const value of [result, result.input, result.output]) assert.equal(Object.isFrozen(value), true)
  assert.equal(Reflect.set(result, 'status', 'unresolved'), false)
  assert.equal(Reflect.set(result.output, 'low', 0), false)
  assert.equal(Reflect.set(result.input, 'kind', 'null'), false)
  assert.deepEqual(Object.keys(result).sort(), ['input', 'output', 'status', 'written'])
})

test('intrinsic typed-array slots ignore shadow accessors and byte/proxy admission never executes getters', () => {
  let reads = 0,
    calls = 0
  const input = id(1)
  for (const key of ['buffer', 'byteOffset', 'byteLength', 'length'])
    Object.defineProperty(input, key, {
      get() {
        reads++
        throw Error('shadowed slot')
      },
    })
  const result = conversion.convertOriginalObjectReference(input, () => {
    calls++
    return null
  })
  assert.equal(result.status, 'unresolved')
  assert.equal(reads, 0)
  assert.equal(calls, 1)
  const proxy = new Proxy(id(1), {
    get() {
      reads++
      throw Error('proxy read')
    },
    getPrototypeOf() {
      reads++
      throw Error('proxy prototype')
    },
  })
  assert.throws(() => conversion.convertOriginalObjectReference(proxy, () => null), /nonproxy/)
  assert.equal(reads, 0)
  const revoked = Proxy.revocable(id(1), {})
  revoked.revoke()
  assert.throws(() => conversion.convertOriginalObjectReference(revoked.proxy, () => null), /nonproxy/)
  for (const bytes of [
    Buffer.alloc(0),
    Buffer.alloc(23),
    Buffer.alloc(25),
    new DataView(new ArrayBuffer(24)),
    {},
    null,
  ]) {
    assert.throws(() =>
      conversion.convertOriginalObjectReference(bytes as Uint8Array, () => {
        calls++
        return null
      }),
    )
  }
  assert.equal(calls, 1)
})

test('invalid callback and handle result shapes reject without invoking accessors or proxy traps', () => {
  let reads = 0,
    calls = 0
  const callback = new Proxy(() => null, {
    apply() {
      calls++
      return null
    },
    get() {
      reads++
      throw Error('callback property')
    },
  })
  for (const lookup of [
    callback,
    null,
    {},
    7,
    async () => {
      calls++
      return null
    },
  ]) {
    assert.throws(() => conversion.convertOriginalObjectReference(id(1), lookup as Lookup), /synchronous nonproxy/)
  }
  assert.equal(calls, 0)
  assert.equal(reads, 0)
  const accessor = {
    get low() {
      reads++
      return 1
    },
    high: 0,
  }
  const thenable = {
    low: 1,
    high: 0,
    get then() {
      reads++
      throw Error('then accessor')
    },
  }
  const proxy = new Proxy(
    { low: 1, high: 0 },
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
    thenable,
    proxy,
    undefined,
    false,
    2,
    [],
    { low: 1 },
    { low: 1, high: 0, extra: 3 },
    Object.create({ low: 1, high: 0 }),
  ]) {
    assert.throws(() => conversion.convertOriginalObjectReference(id(1), (() => value) as Lookup))
  }
  assert.equal(reads, 0)
  for (const word of [-1, 0x100000000, 0.5, NaN, Infinity, '1', null, new Number(1)]) {
    assert.throws(
      () => conversion.convertOriginalObjectReference(id(1), (() => ({ low: word, high: 0 })) as Lookup),
      /unsigned DWORD/,
    )
    assert.throws(
      () => conversion.convertOriginalObjectReference(id(1), (() => ({ low: 0, high: word })) as Lookup),
      /unsigned DWORD/,
    )
  }
})

test('asynchronous results reject and ordinary lookup exceptions propagate unchanged', async () => {
  assert.throws(
    () =>
      conversion.convertOriginalObjectReference(id(1), (() =>
        Promise.resolve({ low: 1, high: 2 })) as unknown as Lookup),
    /synchronously/,
  )
  assert.throws(
    () =>
      conversion.convertOriginalObjectReference(id(1), (() =>
        Promise.reject(Error('discarded asynchronous fault'))) as unknown as Lookup),
    /synchronously/,
  )
  const original = Error('synchronous lookup fault')
  assert.throws(
    () =>
      conversion.convertOriginalObjectReference(id(2), () => {
        throw original
      }),
    error => error === original,
  )
  // Let rejected-Promise bookkeeping finish within this test. No unhandled
  // callback result may escape into a later conversion or test.
  await Promise.resolve()
})

test('unsupported and zero GUID input IDs reject before lookup with no fabricated converted result', () => {
  let calls = 0
  const unknown = id(19),
    zero = Buffer.alloc(24)
  zero.writeInt16LE(2)
  for (const bytes of [unknown, zero])
    assert.throws(() =>
      conversion.convertOriginalObjectReference(bytes, () => {
        calls++
        return { low: 1, high: 1 }
      }),
    )
  assert.equal(calls, 0)
})
