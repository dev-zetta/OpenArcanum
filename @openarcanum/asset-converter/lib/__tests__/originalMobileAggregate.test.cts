const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const aggregates = require(
  process.env.ORIGINAL_MOBILE_AGGREGATE_TEST_MODULE || '../../dist/src/maps/OriginalMobileAggregate.cjs',
) as typeof import('../src/maps/OriginalMobileAggregate.cjs')
const objects = require(
  process.env.ORIGINAL_OBJECT_TEST_MODULE || '../../dist/src/maps/OriginalObject.cjs',
) as typeof import('../src/maps/OriginalObject.cjs')

const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
function word(value: number) {
  const bytes = Buffer.alloc(4)
  bytes.writeUInt32LE(value >>> 0)
  return bytes
}
function int64(low: number, high: number) {
  return Buffer.concat([Buffer.from([1]), word(low), word(high)])
}
function oid(type: number, payload?: Buffer) {
  const bytes = Buffer.alloc(24, 0x53)
  bytes.writeInt16LE(type)
  if (payload) payload.copy(bytes, 8)
  return bytes
}
function guid() {
  return oid(2, Buffer.from('123456789abcdef01234567890abcdef', 'hex'))
}
/** Owned native bytes in wire order; neither an aggregate nor object encoder supplies the fixture. */
function mobile(typeId: number, overrides: Record<string, Buffer> = {}) {
  const schema = objects.ORIGINAL_OBJECT_SCHEMAS[typeId]!
  const masks: Buffer[] = [],
    payloads: Buffer[] = []
  for (const section of schema.sections) {
    const mask = Buffer.alloc(Math.ceil(section.fields.length / 32) * 4)
    section.fields.forEach((field, bit) => {
      if (!Object.hasOwn(overrides, field.name)) return
      const offset = (bit >>> 5) * 4
      mask.writeUInt32LE((mask.readUInt32LE(offset) | (1 << (bit & 31))) >>> 0, offset)
      payloads.push(overrides[field.name]!)
    })
    masks.push(mask)
  }
  const count = Buffer.alloc(2)
  count.writeUInt16LE(Object.keys(overrides).length)
  return Buffer.concat([word(119), oid(1, word(17256)), guid(), word(typeId), count, ...masks, ...payloads])
}
function objectIdArray(slot: number, value: Buffer) {
  return Buffer.concat([Buffer.from([1]), word(24), word(1), word(0xfedcba98), value, word(1), word(1 << slot)])
}
const opaqueHeader = () => Buffer.from('00ff7f8053c196a5020140e0aa551137', 'hex')
function aggregate(...records: Buffer[]) {
  return Buffer.concat([opaqueHeader(), ...records])
}
function deepFrozen(value: unknown) {
  if (value === null || typeof value !== 'object') return
  assert.equal(Object.isFrozen(value), true)
  for (const child of Object.values(value)) deepFrozen(child)
}

test('aggregate preserves opaque header, native stream order, duplicate GUIDs and distinct types with the same NAME', () => {
  const records = [
    mobile(16, { NAME: word(2001), OFFSET_X: word(11), LOCATION: int64(23, 41) }),
    mobile(2, { NAME: word(2001), OFFSET_X: word(22), LOCATION: int64(23, 41) }),
    mobile(14, { NAME: word(2001), OFFSET_X: word(33), LOCATION: int64(23, 41) }),
  ]
  const bytes = aggregate(...records),
    sourceEntry = 'owned/maps/qrmvs-420-1zjcnpgN'
  const parsed = aggregates.parseOriginalMobileAggregate(bytes, sourceEntry)
  assert.equal(parsed.format, 'openarcanum-original-mobile-aggregate')
  assert.equal(parsed.version, 1)
  assert.equal(parsed.sourceEntry, sourceEntry)
  assert.equal(parsed.sourceSha256, sha256(bytes))
  assert.deepEqual(parsed.source, { offset: 0, length: bytes.length })
  assert.deepEqual(parsed.header, { bytes: opaqueHeader().toString('hex'), source: { offset: 0, length: 16 } })
  assert.deepEqual(
    parsed.objects.map(row => [row.ordinal, row.typeId, row.type, row.fields.NAME, row.fields.OFFSET_X]),
    [
      [0, 16, 'Npc', 2001, 11],
      [1, 2, 'Container', 2001, 22],
      [2, 14, 'Generic', 2001, 33],
    ],
  )
  assert.deepEqual(
    parsed.objects.map(row => row.serializedId.raw),
    [guid().toString('hex'), guid().toString('hex'), guid().toString('hex')],
  )
  let offset = 16
  parsed.objects.forEach((row, index) => {
    const record = records[index]!
    assert.equal(row.storage, 'mobile')
    assert.equal(row.sourceEntry, sourceEntry)
    assert.deepEqual(row.source, { offset, length: record.length })
    assert.equal(row.sourceSha256, sha256(record))
    for (const section of row.sections)
      assert.ok(
        section.source.offset >= offset + 58 && section.source.offset + section.source.length <= offset + record.length,
      )
    for (const span of Object.values(row.fieldSpans))
      assert.ok(span.offset >= offset + 58 && span.offset + span.length <= offset + record.length)
    offset += record.length
  })
  assert.equal(offset, bytes.length)
  deepFrozen(parsed)
})

test('aggregate hashes and spans are relative to the supplied view and retained data does not alias it', () => {
  const record = mobile(2, { NAME: word(42), OFFSET_Y: word(-17), LOCATION: int64(7, 19) })
  const bytes = aggregate(record),
    parent = Buffer.concat([Buffer.alloc(9, 0x71), bytes, Buffer.alloc(13, 0x72)])
  const view = new Uint8Array(parent.buffer, parent.byteOffset + 9, bytes.length)
  const parsed = aggregates.parseOriginalMobileAggregate(view, 'owned/view')
  assert.deepEqual(parsed.source, { offset: 0, length: bytes.length })
  assert.deepEqual(parsed.header.source, { offset: 0, length: 16 })
  assert.deepEqual(parsed.objects[0]!.source, { offset: 16, length: record.length })
  assert.equal(parsed.sourceSha256, sha256(bytes))
  assert.equal(parsed.objects[0]!.sourceSha256, sha256(record))
  const retained = JSON.stringify(parsed)
  view.fill(0)
  assert.equal(JSON.stringify(parsed), retained)
  assert.equal(parsed.objects[0]!.fields.OFFSET_Y, -17)
  assert.deepEqual(parsed.objects[0]!.fields.LOCATION, { kind: 'int64', low: 7, high: 19 })
  assert.equal(parent[8], 0x71)
  assert.equal(parent[9 + bytes.length], 0x72)
})

test('a 16-byte empty stream is valid and header changes affect provenance without inventing magic validation', () => {
  for (const header of [Buffer.alloc(16), opaqueHeader(), Buffer.alloc(16, 0xff)]) {
    const parsed = aggregates.parseOriginalMobileAggregate(header)
    assert.deepEqual(parsed.objects, [])
    assert.equal(parsed.header.bytes, header.toString('hex'))
    assert.deepEqual(parsed.source, { offset: 0, length: 16 })
    assert.equal(parsed.sourceSha256, sha256(header))
    deepFrozen(parsed)
  }
  const original = aggregate(mobile(2, { NAME: word(19) })),
    changed = Buffer.from(original)
  changed[7] ^= 0xff
  const before = aggregates.parseOriginalMobileAggregate(original),
    after = aggregates.parseOriginalMobileAggregate(changed)
  assert.notEqual(after.sourceSha256, before.sourceSha256)
  assert.notEqual(after.header.bytes, before.header.bytes)
  assert.deepEqual(after.objects, before.objects)
})

test('nested sparse entry rows retain immutable slot, bytes and ObjectID value data', () => {
  const bytes = aggregate(mobile(2, { CONTAINER_INVENTORY_LIST_IDX: objectIdArray(3, guid()) }))
  const parsed = aggregates.parseOriginalMobileAggregate(bytes)
  const sparse = parsed.objects[0]!.fields
    .CONTAINER_INVENTORY_LIST_IDX as import('../src/maps/OriginalObject.cjs').OriginalSparseArray
  const entry = sparse.entries[0]!
  assert.equal(entry.slot, 3)
  assert.equal(entry.bytes, guid().toString('hex'))
  assert.equal(typeof entry.value, 'object')
  assert.equal((entry.value as { kind: string }).kind, 'guid')
  deepFrozen(parsed)
  const retained = JSON.stringify(sparse)
  assert.equal(Reflect.set(entry, 'slot', 31), false)
  assert.equal(Reflect.set(entry, 'bytes', '00'.repeat(24)), false)
  assert.equal(Reflect.set(entry, 'value', 'changed'), false)
  assert.equal(Reflect.set(entry.value as object, 'id', 'changed'), false)
  assert.equal(JSON.stringify(sparse), retained)
})

test('source labels are bounded strings and proxy inputs are rejected before invoking traps', () => {
  const bytes = aggregate()
  assert.equal(aggregates.parseOriginalMobileAggregate(bytes).sourceEntry, '<memory>')
  assert.equal(aggregates.parseOriginalMobileAggregate(bytes, 'x'.repeat(1024)).sourceEntry, 'x'.repeat(1024))
  for (const label of ['', 'x'.repeat(1025), 'owned\0aggregate', 19, null, false]) {
    assert.throws(() => aggregates.parseOriginalMobileAggregate(bytes, label as string))
  }
  let labelReads = 0
  const label = Object.create(null)
  Object.defineProperty(label, 'toString', {
    get() {
      labelReads++
      throw new Error('must not coerce source labels')
    },
  })
  Object.defineProperty(label, Symbol.toPrimitive, {
    get() {
      labelReads++
      throw new Error('must not coerce source labels')
    },
  })
  assert.throws(() => aggregates.parseOriginalMobileAggregate(bytes, label as string))
  assert.equal(labelReads, 0)
  let traps = 0
  const proxy = new Proxy(bytes, {
    get() {
      traps++
      throw new Error('must not inspect proxy properties')
    },
    getPrototypeOf() {
      traps++
      throw new Error('must not inspect proxy prototype')
    },
  })
  assert.throws(() => aggregates.parseOriginalMobileAggregate(proxy))
  assert.equal(traps, 0)
  const revoked = Proxy.revocable(bytes, {})
  revoked.revoke()
  assert.throws(() => aggregates.parseOriginalMobileAggregate(revoked.proxy))
})

test('every partial header or record prefix and malformed trailing record rejects the complete parse', () => {
  const record = mobile(2, { NAME: word(39), FLAGS: word(2), LOCATION: int64(17, 31) }),
    bytes = aggregate(record)
  for (let length = 0; length < bytes.length; length++) {
    // With no count/footer, the complete 16-byte header is a valid empty aggregate.
    if (length === 16) continue
    assert.throws(() => aggregates.parseOriginalMobileAggregate(bytes.subarray(0, length)), `prefix ${length}`)
  }
  for (let length = 1; length < record.length; length++) {
    const candidate = Buffer.concat([bytes, record.subarray(0, length)])
    assert.throws(() => aggregates.parseOriginalMobileAggregate(candidate), `partial second record ${length}`)
  }
  const wrongVersion = Buffer.from(record)
  wrongVersion.writeUInt32LE(118)
  for (const trailing of [Buffer.from([0]), word(0), wrongVersion]) {
    assert.throws(() => aggregates.parseOriginalMobileAggregate(Buffer.concat([bytes, trailing])))
  }
})

test('mobile records reject unsupported types, static IDs and malformed prototype/GUID identities', () => {
  const record = mobile(2)
  const mutate = (edit: (bytes: Buffer) => void) => {
    const bytes = Buffer.from(record)
    edit(bytes)
    return bytes
  }
  const candidates = [
    mutate(bytes => bytes.writeUInt32LE(18, 52)),
    mutate(bytes => bytes.writeUInt32LE(0xffffffff, 52)),
    mutate(bytes => bytes.writeInt16LE(0, 4)),
    mutate(bytes => bytes.writeUInt32LE(0, 12)),
    ...[-2, -1, 0, 1, 3, 4].map(type => mutate(bytes => bytes.writeInt16LE(type, 28))),
    mutate(bytes => bytes.fill(0, 36, 52)),
  ]
  for (const [index, invalid] of candidates.entries()) {
    assert.throws(() => aggregates.parseOriginalMobileAggregate(aggregate(record, invalid)), `identity/type ${index}`)
  }
  assert.throws(() => aggregates.parseOriginalMobileAggregate('bytes' as unknown as Uint8Array))
  assert.throws(() => aggregates.parseOriginalMobileAggregate(null as unknown as Uint8Array))
})

test('aggregate byte and record admission limits reject oversized input without returning a partial census', () => {
  assert.deepEqual(aggregates.ORIGINAL_MOBILE_AGGREGATE_LIMITS, {
    maxBytes: 64 * 1024 * 1024,
    maxRecords: 100000,
    maxMapNameBytes: 255,
  })
  assert.equal(Object.isFrozen(aggregates.ORIGINAL_MOBILE_AGGREGATE_LIMITS), true)
  assert.throws(
    () =>
      aggregates.parseOriginalMobileAggregate(Buffer.alloc(aggregates.ORIGINAL_MOBILE_AGGREGATE_LIMITS.maxBytes + 1)),
    /byte limit/,
  )
  // One bounded ~7 MiB fixture exercises the count cap; duplicate GUIDs remain valid stream records.
  const record = mobile(2),
    records = aggregates.ORIGINAL_MOBILE_AGGREGATE_LIMITS.maxRecords + 1
  const bytes = Buffer.alloc(16 + record.length * records)
  opaqueHeader().copy(bytes)
  bytes.fill(record, 16)
  assert.ok(bytes.length < 8 * 1024 * 1024)
  assert.throws(() => aggregates.parseOriginalMobileAggregate(bytes), /record limit/)
})

test('native filename letters use the executable wrap-by-24 arithmetic before reversing the complete basename', () => {
  for (const [name, expected] of [
    ['A', 'N'],
    ['M', 'Z'],
    ['N', 'C'],
    ['Z', 'O'],
    ['a', 'n'],
    ['m', 'z'],
    ['n', 'c'],
    ['z', 'o'],
  ] as const) {
    assert.equal(aggregates.originalMobileAggregateBasename(name), expected)
  }
  assert.equal(aggregates.originalMobileAggregateBasename('Arcanum1-024-fixed'), 'qrmvs-420-1zjcnpgN')
  assert.equal(aggregates.originalMobileAggregateBasename('AMNZamnz'), 'ocznOCZN')
  assert.equal(aggregates.originalMobileAggregateBasename('0123456789-_. !'), '! ._-9876543210')
  assert.equal(aggregates.originalMobileAggregateBasename(' '), ' ')
  assert.equal(aggregates.originalMobileAggregateBasename('A'.repeat(255)), 'N'.repeat(255))
})

test('native filename derivation rejects paths, dot entries, controls, non-ASCII and overlong names', () => {
  for (const name of [
    '',
    '.',
    '..',
    'maps/Owned',
    'maps\\Owned',
    'Owned\0map',
    'Owned\nmap',
    'Owned\x1fmap',
    'Owned\x7fmap',
    'Ownéd',
    'Ownedé',
    'A'.repeat(256),
  ]) {
    assert.throws(() => aggregates.originalMobileAggregateBasename(name), name)
  }
  assert.throws(() => aggregates.originalMobileAggregateBasename(42 as unknown as string))
  assert.throws(() => aggregates.originalMobileAggregateBasename(null as unknown as string))
})
