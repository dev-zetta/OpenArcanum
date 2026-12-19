// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const refs = require(
  process.env.ORIGINAL_OBJECT_REFERENCES_TEST_MODULE || '../../dist/src/maps/OriginalObjectReferences.cjs',
) as typeof import('../src/maps/OriginalObjectReferences.cjs')
const objects = require('../../dist/src/maps/OriginalObject.cjs') as typeof import('../src/maps/OriginalObject.cjs')
type Input = import('../src/maps/OriginalObjectReferences.cjs').OriginalObjectReferenceInput
type Lookup = import('../src/maps/OriginalObjectReferences.cjs').OriginalObjectReferenceLookup
type Id = import('../src/maps/OriginalObject.cjs').OriginalObjectId
type Value = import('../src/maps/OriginalObject.cjs').OriginalFieldValue
function rawId(tag: number, seed = 31) {
  const bytes = Buffer.from(Array.from({ length: 24 }, (_, index) => (seed + index * 7) & 255))
  bytes.writeInt16LE(tag)
  return bytes
}
const id = (tag = 2, seed = 31) => objects.decodeOriginalObjectId(rawId(tag, seed))
function sparse(rows: readonly (readonly [number, Id])[], bitsetId = 0x7351) {
  const mask: number[] = []
  for (const [slot] of rows) {
    while (mask.length <= slot >>> 5) mask.push(0)
    mask[slot >>> 5] = (mask[slot >>> 5]! | (1 << (slot & 31))) >>> 0
  }
  return {
    kind: 'sparse-array' as const,
    elementSize: 24,
    serializedBitsetId: bitsetId,
    mask,
    entries: rows.map(([slot, value]) => ({ slot, bytes: value.raw, value })),
  }
}
const npc = (ownFields: Readonly<Record<string, Value>> = {}, internalFlags = 1): Input => ({
  typeId: 16,
  ownFields,
  internalFlags,
})
const item = (parent: Value, internalFlags = 1): Input => ({
  typeId: 14,
  ownFields: { ITEM_PARENT: parent },
  internalFlags,
})
function word(value: number) {
  const b = Buffer.alloc(4)
  b.writeUInt32LE(value >>> 0)
  return b
}
function headerId(tag: number, value: number) {
  const b = Buffer.alloc(24)
  b.writeInt16LE(tag)
  b.writeUInt32LE(value, 8)
  return b
}
// Independent native field layout: NPC Base36/2mask, Critter33/2mask,
// NPC25/1mask. Serialized ah238 precedes h281, unlike restore's phase order.
function sourceNpc() {
  const leader = rawId(2, 77),
    rows = [rawId(2, 21), rawId(2, 22), rawId(2, 23)],
    count = Buffer.alloc(2)
  count.writeUInt16LE(2)
  const bytes = Buffer.concat([
    word(119),
    headerId(1, 17139),
    rawId(2, 90),
    word(16),
    count,
    word(0),
    word(0),
    word(1 << 20),
    word(0),
    word(1 << 1),
    Buffer.from([1]),
    word(24),
    word(3),
    word(0x7351),
    ...rows,
    word(3),
    word(0x80000001),
    word(0),
    word(1),
    Buffer.from([1]),
    leader,
  ])
  return { bytes, record: objects.parseOriginalMobile(bytes, 'owned/reference-order.mob') }
}
function frozen(value: unknown) {
  if (!value || typeof value !== 'object') return
  assert.ok(Object.isFrozen(value), 'derived data is frozen')
  for (const child of Object.values(value)) frozen(child)
}

test('primary scalar/array field lists exactly cover the wire schemas and exclude transients', () => {
  const scalar = [70, 80, 88, 230, 232, 233, 234, 235, 236, 281, 283, 284, 294],
    arrays = [60, 238, 241, 297, 304]
  assert.deepEqual(refs.ORIGINAL_SCALAR_REFERENCE_FIELDS, scalar)
  assert.deepEqual(refs.ORIGINAL_ARRAY_REFERENCE_FIELDS, arrays)
  const all = objects.ORIGINAL_OBJECT_SCHEMAS.flatMap(schema => schema.sections.flatMap(section => section.fields))
  assert.deepEqual(
    [...new Set(all.filter(f => f.storage === 'h').map(f => f.id))].sort((a, b) => a - b),
    scalar,
  )
  assert.deepEqual(
    [...new Set(all.filter(f => f.storage === 'ah').map(f => f.id))].sort((a, b) => a - b),
    arrays,
  )
  assert.ok(
    [...scalar, ...arrays].every(id => id < 0x139),
    'normal fields only',
  )
  assert.ok(Object.isFrozen(refs.ORIGINAL_SCALAR_REFERENCE_FIELDS))
  assert.ok(Object.isFrozen(refs.ORIGINAL_ARRAY_REFERENCE_FIELDS))
})

test('actual parsed NPC restores scalar before lower-ID array and preserves source hashes and sparse holes', () => {
  const { bytes, record } = sourceNpc(),
    hash = createHash('sha256').update(bytes).digest('hex'),
    calls: unknown[] = []
  assert.equal(record.fieldSpans.CRITTER_INVENTORY_LIST_IDX!.offset < record.fieldSpans.NPC_LEADER!.offset, true)
  const result = refs.restoreOriginalObjectReferences(
    { typeId: record.typeId, ownFields: record.fields, internalFlags: 0x80000001 },
    (value, at) => {
      calls.push([at.phase, at.fieldId, at.fieldName, at.slot])
      assert.ok(Object.isFrozen(value))
      assert.ok(Object.isFrozen(at))
      return { low: calls.length, high: 7 }
    },
  )
  assert.deepEqual(calls, [
    ['scalar', 281, 'NPC_LEADER', null],
    ['array', 238, 'CRITTER_INVENTORY_LIST_IDX', 0],
    ['array', 238, 'CRITTER_INVENTORY_LIST_IDX', 31],
    ['array', 238, 'CRITTER_INVENTORY_LIST_IDX', 64],
  ])
  const array = result.ownFields.CRITTER_INVENTORY_LIST_IDX as ReturnType<typeof sparse>
  assert.deepEqual(
    array.entries.map(row => row.slot),
    [0, 31, 64],
  )
  assert.deepEqual(array.mask, [0x80000001, 0, 1])
  assert.equal(array.serializedBitsetId, 0x7351)
  assert.deepEqual(
    result.writes.map(row => [row.fieldId, row.slot]),
    [
      [281, null],
      [238, 0],
      [238, 31],
      [238, 64],
    ],
  )
  assert.equal(result.internalFlagsBefore, 0x80000001)
  assert.equal(result.internalFlagsAfter, 0x80000000)
  assert.equal(result.operations.at(-1)!.operation, 'clear-internal-flag')
  assert.equal(record.sourceSha256, hash)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), hash)
  assert.equal((record.fields.NPC_LEADER as Id).kind, 'guid')
  assert.equal(Object.hasOwn(result, 'sourceSha256'), false)
  assert.equal(result.format, 'openarcanum-original-object-reference-restoration')
  frozen(result)
})

test('internal bit0x1 alone gates conversion and signed DWORD words normalize without callbacks', () => {
  let calls = 0
  for (const flags of [0, 2, 0xfffffffe, -2]) {
    const parent = id(),
      result = refs.restoreOriginalObjectReferences(item(parent, flags), () => {
        calls++
        return null
      })
    assert.equal((result.ownFields.ITEM_PARENT as Id).raw, parent.raw)
    assert.equal(result.writes.length, 0)
    assert.deepEqual(result.operations, [{ operation: 'gate', enabled: false }])
    assert.equal(result.internalFlagsAfter, flags >>> 0)
  }
  assert.equal(calls, 0)
})

test('inherited references never resolve while successful empty passes still clear the internal bit', () => {
  const result = refs.restoreOriginalObjectReferences(npc({}, -1), () => {
    throw Error('inherited field lookup')
  })
  assert.equal(result.internalFlagsAfter, 0xfffffffe)
  assert.equal(result.writes.length, 0)
  assert.deepEqual(result.ownFields, {})
  const skips = result.operations.filter(row => row.operation === 'skip-field')
  assert.ok(skips.length > 0)
  assert.ok(skips.every(row => row.operation === 'skip-field' && row.reason === 'inherited'))
})

test('explicit null field pointers and null ObjectIDs remain distinct and never invoke lookup', () => {
  const nullId = id(0),
    fields = {
      NPC_LEADER: null,
      NPC_SUBSTITUTE_INVENTORY: nullId,
      CRITTER_FOLLOWER_IDX: null,
      NPC_REACTION_PC_IDX: sparse([[5, nullId]]),
    }
  const result = refs.restoreOriginalObjectReferences(npc(fields), () => {
    throw Error('null lookup')
  })
  assert.equal(result.ownFields.NPC_LEADER, null)
  assert.equal(result.ownFields.CRITTER_FOLLOWER_IDX, null)
  assert.equal((result.ownFields.NPC_SUBSTITUTE_INVENTORY as Id).raw, nullId.raw)
  assert.equal(result.writes.length, 0)
  const observations = result.operations.filter(row => row.operation === 'reference')
  assert.equal(observations.length, 2)
  assert.ok(observations.every(row => row.operation === 'reference' && row.status === 'unchanged-null' && !row.written))
  assert.equal(result.internalFlagsAfter, 0)
})

test('every admitted nonnull ObjectID kind reaches the cache host with exact field context', () => {
  for (const tag of [-2, -1, 1, 2, 3]) {
    const original = id(tag),
      calls: unknown[] = []
    const result = refs.restoreOriginalObjectReferences(item(original), (value, at) => {
      calls.push([value.kind, at])
      return { low: 0x87654321, high: 0xfedcba98 }
    })
    assert.equal(calls.length, 1)
    assert.deepEqual(calls[0], [original.kind, { phase: 'scalar', fieldId: 88, fieldName: 'ITEM_PARENT', slot: null }])
    const expected = Buffer.from(original.raw, 'hex')
    expected.writeInt16LE(-2)
    expected.writeUInt32LE(0x87654321, 8)
    expected.writeUInt32LE(0xfedcba98, 12)
    assert.equal((result.ownFields.ITEM_PARENT as Id).raw, expected.toString('hex'))
    assert.equal(original.raw, rawId(tag).toString('hex'))
  }
})

test('failed or zero64 resolution preserves all22 non-tag bytes and active sparse slots', () => {
  for (const answer of [null, { low: 0, high: 0 }]) {
    const original = id(3),
      result = refs.restoreOriginalObjectReferences(
        npc({
          NPC_LEADER: original,
          CRITTER_INVENTORY_LIST_IDX: sparse([
            [3, original],
            [70, id(0)],
          ]),
        }),
        () => answer,
      )
    assert.deepEqual(
      result.writes.map(row => [row.fieldId, row.slot, row.status]),
      [
        [281, null, 'unresolved'],
        [238, 3, 'unresolved'],
      ],
    )
    assert.ok(result.writes.every(row => row.output.raw.slice(4) === row.input.raw.slice(4)))
    const array = result.ownFields.CRITTER_INVENTORY_LIST_IDX as ReturnType<typeof sparse>
    assert.deepEqual(
      array.entries.map(row => row.slot),
      [3, 70],
    )
    assert.equal(array.entries[1]!.value.kind, 'null')
    assert.equal(array.mask.length, 3)
  }
})

test('identical successful handle writes remain observable writes', () => {
  const bytes = rawId(-2)
  bytes.writeUInt32LE(17, 8)
  bytes.writeUInt32LE(83, 12)
  const original = objects.decodeOriginalObjectId(bytes)
  const result = refs.restoreOriginalObjectReferences(item(original), () => ({ low: 17, high: 83 }))
  assert.equal(result.writes.length, 1)
  assert.equal(result.writes[0]!.input.raw, result.writes[0]!.output.raw)
})

test('all own inputs are snapshotted before the first callback can change later references', () => {
  const first = id(2, 3),
    second = id(2, 4),
    source = { NPC_LEADER: first, CRITTER_INVENTORY_LIST_IDX: sparse([[2, second]]) }
  const input = { typeId: 16, ownFields: source, internalFlags: 3 },
    calls: string[] = []
  const result = refs.restoreOriginalObjectReferences(input, (value, at) => {
    calls.push(value.raw)
    if (at.phase === 'scalar') {
      input.internalFlags = 0
      source.NPC_LEADER = id(0)
      source.CRITTER_INVENTORY_LIST_IDX.mask[0] = 0
      source.CRITTER_INVENTORY_LIST_IDX.entries[0]!.slot = 9
      source.CRITTER_INVENTORY_LIST_IDX.entries[0]!.bytes = id(0).raw
      source.CRITTER_INVENTORY_LIST_IDX.entries[0]!.value = id(0)
    }
    return { low: 1, high: 0 }
  })
  assert.deepEqual(calls, [first.raw, second.raw])
  assert.equal(result.internalFlagsAfter, 2)
  assert.deepEqual(
    (result.ownFields.CRITTER_INVENTORY_LIST_IDX as ReturnType<typeof sparse>).entries.map(row => row.slot),
    [2],
  )
})

test('sparse bytes/value, mask membership, count, order and element size must agree before callbacks', () => {
  let calls = 0
  const good = sparse([
    [0, id()],
    [35, id(2, 41)],
  ])
  const invalid = [
    { ...good, elementSize: 4 },
    { ...good, entries: [...good.entries].reverse() },
    { ...good, entries: [good.entries[0]!] },
    { ...good, mask: [0, 8] },
    { ...good, entries: [{ ...good.entries[0]!, bytes: id(0).raw }, good.entries[1]!] },
    { ...good, entries: [{ ...good.entries[0]!, value: { ...id(), kind: 'null' } }, good.entries[1]!] },
  ]
  for (const value of invalid)
    assert.throws(
      () =>
        refs.restoreOriginalObjectReferences(npc({ CRITTER_INVENTORY_LIST_IDX: value as Value }), () => {
          calls++
          return null
        }),
      /sparse|ObjectID/,
    )
  assert.equal(calls, 0)
})

test('wrong-type, transient, malformed nonreference and decoded-ID fields reject without lookup', () => {
  let calls = 0
  const hiddenLeader = Object.defineProperty({}, 'NPC_LEADER', { value: id(), enumerable: false })
  const hiddenTransient = Object.defineProperty({}, 'TEMP_ID', { value: 3, enumerable: false })
  for (const fields of [
    { NPC_LEADER: id() },
    { TEMP_ID: 3 },
    { FLAGS: 'bad' },
    { ITEM_PARENT: { ...id(), id: 'wrong' } },
    hiddenLeader,
    hiddenTransient,
  ]) {
    assert.throws(
      () =>
        refs.restoreOriginalObjectReferences(
          { typeId: 14, ownFields: fields as unknown as Record<string, Value>, internalFlags: 1 },
          () => {
            calls++
            return null
          },
        ),
      /field|INT32|ObjectID/,
    )
  }
  assert.equal(calls, 0)
})

test('own-field and sparse array getters, proxies and extra array properties are never invoked', () => {
  let reads = 0,
    calls = 0
  const fields = {
    get NPC_LEADER(): never {
      reads++
      throw Error('getter')
    },
  }
  assert.throws(
    () =>
      refs.restoreOriginalObjectReferences(npc(fields), () => {
        calls++
        return null
      }),
    /accessors/,
  )
  const rows = sparse([[0, id()]])
  Object.defineProperty(rows.entries, '0', {
    get() {
      reads++
      throw Error('row getter')
    },
  })
  assert.throws(
    () =>
      refs.restoreOriginalObjectReferences(npc({ CRITTER_INVENTORY_LIST_IDX: rows }), () => {
        calls++
        return null
      }),
    /accessors/,
  )
  const extra = sparse([])
  Object.defineProperty(extra.mask, 'extra', { value: 7 })
  assert.throws(
    () =>
      refs.restoreOriginalObjectReferences(npc({ CRITTER_INVENTORY_LIST_IDX: extra }), () => {
        calls++
        return null
      }),
    /extra array/,
  )
  const proxy = new Proxy(
    { NPC_LEADER: id() },
    {
      get() {
        reads++
        throw Error('proxy')
      },
      getPrototypeOf() {
        reads++
        throw Error('proxy')
      },
    },
  )
  assert.throws(
    () =>
      refs.restoreOriginalObjectReferences(npc(proxy), () => {
        calls++
        return null
      }),
    /nonproxy/,
  )
  assert.equal(reads, 0)
  assert.equal(calls, 0)
})

test('array length limits reject before enumerating unsupported sparse data', () => {
  const value = sparse([])
  value.entries.length = 65537
  assert.throws(
    () => refs.restoreOriginalObjectReferences(npc({ CRITTER_INVENTORY_LIST_IDX: value }), () => null),
    /length limit/,
  )
  for (const flags of [NaN, Infinity, 0.5, -0x80000001, 0x100000000])
    assert.throws(() => refs.restoreOriginalObjectReferences(npc({}, flags), () => null), /DWORD/)
})

test('a late cache fault returns no partial restoration and does not claim callback rollback', () => {
  const source = npc({ NPC_LEADER: id(), NPC_SUBSTITUTE_INVENTORY: id(2, 99) }),
    before = JSON.stringify(source),
    seen: number[] = [],
    fault = Error('late cache fault')
  let result: unknown
  assert.throws(
    () => {
      result = refs.restoreOriginalObjectReferences(source, (_value, at) => {
        seen.push(at.fieldId)
        if (at.fieldId === 294) throw fault
        return { low: 1, high: 0 }
      })
    },
    error => error === fault,
  )
  assert.equal(result, undefined)
  assert.deepEqual(seen, [281, 294])
  assert.equal(JSON.stringify(source), before)
  assert.equal(
    refs.restoreOriginalObjectReferences(source, () => null).internalFlagsAfter,
    0,
    'fault releases the explicit pass guard',
  )
})

test('caught recursive containing-pass failures poison the outer restoration', () => {
  const source = item(id())
  let caught = 0,
    result: unknown
  assert.throws(() => {
    result = refs.restoreOriginalObjectReferences(source, () => {
      try {
        refs.restoreOriginalObjectReferences(item(id(0)), () => null)
      } catch {
        caught++
      }
      return { low: 7, high: 9 }
    })
  }, /reentrant/)
  assert.equal(caught, 1)
  assert.equal(result, undefined)
  assert.equal(refs.restoreOriginalObjectReferences(source, () => null).writes.length, 1)
})

test('asynchronous, proxy and accessor lookup results reject without hidden callback execution', async () => {
  let calls = 0,
    reads = 0
  const asyncLookup = async () => {
    calls++
    return null
  }
  assert.throws(() => refs.restoreOriginalObjectReferences(item(id()), asyncLookup as unknown as Lookup), /synchronous/)
  const callback = new Proxy(() => null, {
    apply() {
      calls++
      return null
    },
  })
  assert.throws(() => refs.restoreOriginalObjectReferences(item(id()), callback), /nonproxy/)
  assert.throws(
    () =>
      refs.restoreOriginalObjectReferences(item(id()), (() =>
        Promise.reject(Error('discarded async cache fault'))) as unknown as Lookup),
    /synchronously/,
  )
  assert.throws(
    () =>
      refs.restoreOriginalObjectReferences(item(id()), (() => ({
        get low() {
          reads++
          return 1
        },
        high: 0,
      })) as Lookup),
    /accessors/,
  )
  assert.equal(calls, 0)
  assert.equal(reads, 0)
  await Promise.resolve()
})

test('restored views, writes, trace, sparse rows and untouched nonreference fields are detached and frozen', () => {
  const source = npc({
      FLAGS: 17,
      LOCATION: { kind: 'int64', low: 9, high: 8 },
      CRITTER_INVENTORY_LIST_IDX: sparse([[63, id()]]),
    }),
    before = JSON.stringify(source)
  const result = refs.restoreOriginalObjectReferences(source, () => ({ low: 8, high: 3 }))
  frozen(result)
  assert.equal(Reflect.set(result.ownFields, 'FLAGS', 0), false)
  const array = result.ownFields.CRITTER_INVENTORY_LIST_IDX as ReturnType<typeof sparse>
  assert.equal(Reflect.set(array.entries[0]!, 'slot', 0), false)
  assert.equal(Reflect.set(array.entries[0]!.value, 'raw', '00'), false)
  assert.deepEqual(result.ownFields.LOCATION, { kind: 'int64', low: 9, high: 8 })
  assert.equal(JSON.stringify(source), before)
})
