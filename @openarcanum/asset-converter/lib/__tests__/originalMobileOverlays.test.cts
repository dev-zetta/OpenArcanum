// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const overlays = require(
  process.env.ORIGINAL_MOBILE_OVERLAYS_TEST_MODULE || '../../dist/src/maps/OriginalMobileOverlays.cjs',
) as typeof import('../src/maps/OriginalMobileOverlays.cjs')

const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
function word(value: number) {
  const bytes = Buffer.alloc(4)
  bytes.writeUInt32LE(value >>> 0)
  return bytes
}
function oid(kind: number, payload = Buffer.alloc(16), padding = 0x53) {
  const bytes = Buffer.alloc(24, padding)
  bytes.writeInt16LE(kind)
  payload.copy(bytes, 8)
  return bytes
}
const guid = () => oid(2, Buffer.from('123456789abcdef01234567890abcdef', 'hex'))
const int64 = (low: number, high: number) => Buffer.concat([Buffer.from([1]), word(low), word(high)])

/**
 * Independently authored Obj.h wire bytes: version, two IDs, type, field count,
 * two base-mask DWORDs and one Container-mask DWORD, then selected payloads.
 * Neither production object encoder nor parser schema generates this fixture.
 */
function mobile(options: { name?: number; x?: number; location?: readonly [number, number]; inventory?: Buffer } = {}) {
  let baseMask = 0,
    containerMask = 0,
    count = 0
  const payloads: Buffer[] = []
  if (options.location) {
    baseMask |= 1 << 1
    count++
    payloads.push(int64(...options.location))
  }
  if (options.x !== undefined) {
    baseMask |= 1 << 2
    count++
    payloads.push(word(options.x))
  }
  if (options.name !== undefined) {
    baseMask |= 1 << 21
    count++
    payloads.push(word(options.name))
  }
  if (options.inventory) {
    containerMask |= 1 << 4
    count++
    payloads.push(options.inventory)
  }
  const fieldCount = Buffer.alloc(2)
  fieldCount.writeUInt16LE(count)
  return Buffer.concat([
    word(119),
    oid(1, word(14001)),
    guid(),
    word(2),
    fieldCount,
    word(baseMask),
    word(0),
    word(containerMask),
    ...payloads,
  ])
}
function sparseIds(slot: number, id: Buffer) {
  return Buffer.concat([Buffer.from([1]), word(24), word(1), word(0x12345678), id, word(1), word(1 << slot)])
}
function deeplyFrozen(value: unknown): void {
  if (value === null || typeof value !== 'object') return
  assert.equal(Object.isFrozen(value), true)
  for (const child of Object.values(value)) deeplyFrozen(child)
}

test('mobile.mdy begins with a full record at byte zero and preserves order, duplicate GUIDs and exact provenance', () => {
  const records = [mobile({ name: 77, x: -13, location: [5, 9] }), mobile({ name: 77, x: 31 })]
  const bytes = Buffer.concat(records),
    sourceEntry = 'owned/Save/Current/maps/Owned/mobile.mdy'
  const parsed = overlays.parseOriginalDynamicMobiles(bytes, sourceEntry)
  assert.equal(parsed.format, 'openarcanum-original-dynamic-mobiles')
  assert.equal(parsed.version, 1)
  assert.equal(parsed.sourceEntry, sourceEntry)
  assert.equal(parsed.sourceSha256, sha256(bytes))
  assert.deepEqual(parsed.source, { offset: 0, length: bytes.length })
  assert.equal(Object.hasOwn(parsed, 'header'), false)
  assert.deepEqual(
    parsed.objects.map(row => [
      row.ordinal,
      row.storage,
      row.type,
      row.prototype,
      row.fields.NAME,
      row.fields.OFFSET_X,
    ]),
    [
      [0, 'mobile', 'Container', 14001, 77, -13],
      [1, 'mobile', 'Container', 14001, 77, 31],
    ],
  )
  let offset = 0
  for (const [index, row] of parsed.objects.entries()) {
    const record = records[index]!
    assert.equal(row.sourceEntry, sourceEntry)
    assert.equal(row.sourceSha256, sha256(record))
    assert.deepEqual(row.source, { offset, length: record.length })
    assert.equal(row.serializedId.raw, guid().toString('hex'))
    assert.equal(row.prototypeId.raw, oid(1, word(14001)).toString('hex'))
    for (const section of row.sections)
      assert.ok(
        section.source.offset >= offset + 58 && section.source.offset + section.source.length <= offset + record.length,
      )
    for (const field of Object.values(row.fieldSpans))
      assert.ok(field.offset >= offset + 70 && field.offset + field.length <= offset + record.length)
    offset += record.length
  }
  assert.equal(offset, bytes.length)
  deeplyFrozen(parsed)
})

test('empty dynamic and deletion streams are valid without invented headers or counts', () => {
  const bytes = Buffer.alloc(0),
    dynamic = overlays.parseOriginalDynamicMobiles(bytes),
    deletions = overlays.parseOriginalMobileDeletions(bytes)
  assert.equal(dynamic.sourceEntry, '<memory>')
  assert.equal(deletions.sourceEntry, '<memory>')
  assert.deepEqual(dynamic.objects, [])
  assert.deepEqual(deletions.records, [])
  assert.deepEqual(dynamic.source, { offset: 0, length: 0 })
  assert.deepEqual(deletions.source, { offset: 0, length: 0 })
  assert.equal(dynamic.sourceSha256, sha256(bytes))
  assert.equal(deletions.sourceSha256, sha256(bytes))
  deeplyFrozen(dynamic)
  deeplyFrozen(deletions)
})

test('dynamic record nested sparse slots and ObjectIDs are immutable and retain all padding bytes', () => {
  const id = oid(-2, Buffer.concat([word(0xaabbccdd), word(0x80000000)]), 0xab)
  const parsed = overlays.parseOriginalDynamicMobiles(mobile({ inventory: sparseIds(7, id) }))
  const sparse = parsed.objects[0]!.fields
    .CONTAINER_INVENTORY_LIST_IDX as import('../src/maps/OriginalObject.cjs').OriginalSparseArray
  const entry = sparse.entries[0]!
  assert.equal(entry.slot, 7)
  assert.equal(entry.bytes, id.toString('hex'))
  assert.equal(typeof entry.value === 'object' && entry.value.kind, 'handle')
  assert.equal(typeof entry.value === 'object' && entry.value.raw, id.toString('hex'))
  deeplyFrozen(parsed)
  assert.equal(Reflect.set(entry, 'slot', 8), false)
  assert.equal(Reflect.set(entry.value as object, 'raw', '00'.repeat(24)), false)
  assert.equal(entry.slot, 7)
  assert.equal(entry.bytes, id.toString('hex'))
})

test('dynamic and deletion provenance is view-relative and independent from later caller mutations', () => {
  for (const kind of ['dynamic', 'deletions'] as const) {
    const bytes = kind === 'dynamic' ? mobile({ name: 19, location: [3, 7] }) : guid()
    const parent = Buffer.concat([Buffer.alloc(11, 0x73), bytes, Buffer.alloc(13, 0x74)])
    const view = new Uint8Array(parent.buffer, parent.byteOffset + 11, bytes.length)
    const parsed =
      kind === 'dynamic' ? overlays.parseOriginalDynamicMobiles(view) : overlays.parseOriginalMobileDeletions(view)
    assert.deepEqual(parsed.source, { offset: 0, length: bytes.length })
    assert.equal(parsed.sourceSha256, sha256(bytes))
    const row = 'objects' in parsed ? parsed.objects[0]! : parsed.records[0]!
    assert.deepEqual(row.source, { offset: 0, length: bytes.length })
    assert.equal(row.sourceSha256, sha256(bytes))
    const retained = JSON.stringify(parsed)
    view.fill(0)
    assert.equal(JSON.stringify(parsed), retained)
    assert.equal(parent[10], 0x73)
    assert.equal(parent[11 + bytes.length], 0x74)
  }
})

test('dynamic parsing rejects each nonempty incomplete record and any malformed trailing record', () => {
  const record = mobile({ name: 99, x: -71, location: [11, 13] })
  for (let length = 1; length < record.length; length++) {
    assert.throws(
      () => overlays.parseOriginalDynamicMobiles(record.subarray(0, length)),
      `first record prefix ${length}`,
    )
    assert.throws(
      () => overlays.parseOriginalDynamicMobiles(Buffer.concat([record, record.subarray(0, length)])),
      `second record prefix ${length}`,
    )
  }
  const wrongVersion = Buffer.from(record)
  wrongVersion.writeUInt32LE(118)
  const wrongType = Buffer.from(record)
  wrongType.writeUInt32LE(18, 52)
  const staticId = Buffer.from(record)
  staticId.writeInt16LE(0, 28)
  for (const invalid of [Buffer.alloc(16), wrongVersion, wrongType, staticId]) {
    assert.throws(() => overlays.parseOriginalDynamicMobiles(invalid))
    assert.throws(() => overlays.parseOriginalDynamicMobiles(Buffer.concat([record, invalid])))
  }
})

test('dynamic parse diagnostics retain the failing second record source and absolute cursor', () => {
  const record = mobile(),
    source = 'owned/mobile.mdy'
  assert.throws(
    () => overlays.parseOriginalDynamicMobiles(Buffer.concat([record, word(118)]), source),
    (error: unknown) => {
      assert.ok(error instanceof Error)
      assert.equal(Reflect.get(error, 'sourceEntry'), source)
      assert.equal(Reflect.get(error, 'offset'), record.length + 4)
      assert.match(error.message, /Unsupported object version/)
      return true
    },
  )
})

test('mobile.des retains every supported ObjectID kind, signed fields, duplicates and exact union bytes in wire order', () => {
  const ids = [
    oid(0),
    oid(-1),
    oid(-2, Buffer.concat([word(0xffffffff), word(0x80000000)])),
    oid(1, word(0)),
    guid(),
    oid(3, Buffer.concat([word(0xffffffff), word(7), word(-3), word(-1)])),
    guid(),
  ]
  const bytes = Buffer.concat(ids),
    sourceEntry = 'owned/Save/Current/maps/Owned/mobile.des'
  const parsed = overlays.parseOriginalMobileDeletions(bytes, sourceEntry)
  assert.equal(parsed.format, 'openarcanum-original-mobile-deletions')
  assert.equal(parsed.version, 1)
  assert.equal(parsed.sourceEntry, sourceEntry)
  assert.equal(parsed.sourceSha256, sha256(bytes))
  assert.deepEqual(parsed.source, { offset: 0, length: bytes.length })
  assert.deepEqual(
    parsed.records.map(row => row.id.kind),
    ['null', 'blocked', 'handle', 'prototype', 'guid', 'position', 'guid'],
  )
  parsed.records.forEach((row, index) => {
    assert.equal(row.ordinal, index)
    assert.equal(row.sourceSha256, sha256(ids[index]!))
    assert.deepEqual(row.source, { offset: index * 24, length: 24 })
    assert.equal(row.id.raw, ids[index]!.toString('hex'))
  })
  const position = parsed.records[5]!.id
  assert.equal(position.kind, 'position')
  if (position.kind !== 'position') throw new Error('Expected owned position ObjectID')
  assert.deepEqual([position.x, position.y, position.temporaryId, position.map], [0xffffffff, 7, -3, -1])
  const prototype = parsed.records[3]!.id
  assert.equal(prototype.kind === 'prototype' && prototype.id, 0)
  assert.equal(parsed.records[4]!.id.raw, parsed.records[6]!.id.raw)
  deeplyFrozen(parsed)
  assert.equal(Reflect.set(parsed.records[0]!, 'ordinal', 20), false)
  assert.equal(Reflect.set(position, 'temporaryId', 8), false)
})

test('deletion wire parsing does not normalize padding or collapse distinct raw IDs with the same semantic identity', () => {
  const first = oid(1, word(17), 0x19),
    second = oid(1, word(17), 0x91)
  const parsed = overlays.parseOriginalMobileDeletions(Buffer.concat([first, second, first]))
  assert.equal(parsed.records.length, 3)
  assert.deepEqual(
    parsed.records.map(row => row.id.kind === 'prototype' && row.id.id),
    [17, 17, 17],
  )
  assert.notEqual(parsed.records[0]!.id.raw, parsed.records[1]!.id.raw)
  assert.notEqual(parsed.records[0]!.sourceSha256, parsed.records[1]!.sourceSha256)
  assert.equal(parsed.records[0]!.id.raw, parsed.records[2]!.id.raw)
})

test('deletion parser deliberately rejects partial final IDs more strictly than the native short-read loop', () => {
  const id = guid()
  for (let length = 1; length < 24; length++) {
    assert.throws(
      () => overlays.parseOriginalMobileDeletions(id.subarray(0, length)),
      /Truncated 24-byte deletion ObjectID/,
    )
    assert.throws(
      () => overlays.parseOriginalMobileDeletions(Buffer.concat([id, id.subarray(0, length)])),
      (error: unknown) => {
        assert.ok(error instanceof overlays.OriginalMobileOverlayError)
        assert.equal(error.offset, 24)
        assert.equal(error.sourceEntry, '<memory>')
        return true
      },
    )
  }
})

test('unsupported deletion representations and zero GUIDs fail with exact record diagnostics', () => {
  for (const invalid of [oid(-3), oid(4), oid(2)]) {
    assert.throws(
      () => overlays.parseOriginalMobileDeletions(Buffer.concat([guid(), invalid]), 'owned/mobile.des'),
      (error: unknown) => {
        assert.ok(error instanceof overlays.OriginalMobileOverlayError)
        assert.equal(error.sourceEntry, 'owned/mobile.des')
        assert.equal(error.offset, 24)
        assert.match(error.message, /Unsupported original ObjectID type|zero GUID/)
        return true
      },
    )
  }
})

test('both readers reject invalid source labels without coercion or proxy byte traps', () => {
  for (const parse of [overlays.parseOriginalDynamicMobiles, overlays.parseOriginalMobileDeletions]) {
    const bytes = Buffer.alloc(0)
    assert.equal(parse(bytes, 'x'.repeat(1024)).sourceEntry.length, 1024)
    for (const label of ['', 'x'.repeat(1025), 'owned\0overlay', 17, null, false])
      assert.throws(() => parse(bytes, label as string))
    let reads = 0
    const label = Object.create(null)
    Object.defineProperty(label, Symbol.toPrimitive, {
      get() {
        reads++
        throw new Error('Must not coerce label')
      },
    })
    Object.defineProperty(label, 'toString', {
      get() {
        reads++
        throw new Error('Must not coerce label')
      },
    })
    assert.throws(() => parse(bytes, label as string))
    assert.equal(reads, 0)
    const proxy = new Proxy(bytes, {
      get() {
        reads++
        throw new Error('Must not read proxy')
      },
      getPrototypeOf() {
        reads++
        throw new Error('Must not read proxy prototype')
      },
    })
    assert.throws(() => parse(proxy))
    assert.equal(reads, 0)
    const revoked = Proxy.revocable(bytes, {})
    revoked.revoke()
    assert.throws(() => parse(revoked.proxy))
    for (const invalid of ['bytes', null, {}, new DataView(new ArrayBuffer(24))])
      assert.throws(() => parse(invalid as Uint8Array))
  }
})

test('intrinsic byte view bounds and copying cannot be overridden by owned Uint8Array properties', () => {
  for (const kind of ['dynamic', 'deletions'] as const) {
    const bytes = kind === 'dynamic' ? mobile() : guid()
    const input = Uint8Array.from(bytes)
    let reads = 0
    for (const name of ['buffer', 'byteOffset', 'byteLength', 'length'])
      Object.defineProperty(input, name, {
        get() {
          reads++
          throw new Error('Must read intrinsic typed-array slots')
        },
      })
    const parsed =
      kind === 'dynamic' ? overlays.parseOriginalDynamicMobiles(input) : overlays.parseOriginalMobileDeletions(input)
    assert.equal(parsed.source.length, bytes.length)
    assert.equal(parsed.sourceSha256, sha256(bytes))
    assert.equal(reads, 0)
  }
})

test('common overlay admission caps reject oversized buffers and excessive deletion records', () => {
  assert.deepEqual(overlays.ORIGINAL_MOBILE_OVERLAY_LIMITS, {
    maxBytes: 64 * 1024 * 1024,
    maxRecords: 100000,
    maxSourceEntryLength: 1024,
  })
  assert.equal(Object.isFrozen(overlays.ORIGINAL_MOBILE_OVERLAY_LIMITS), true)
  const oversized = Buffer.alloc(overlays.ORIGINAL_MOBILE_OVERLAY_LIMITS.maxBytes + 1)
  for (const parse of [overlays.parseOriginalDynamicMobiles, overlays.parseOriginalMobileDeletions])
    assert.throws(() => parse(oversized), /byte limit/)
  const count = overlays.ORIGINAL_MOBILE_OVERLAY_LIMITS.maxRecords + 1
  const ids = Buffer.alloc(count * 24)
  ids.fill(guid())
  assert.throws(() => overlays.parseOriginalMobileDeletions(ids), /record limit/)
})

test('dynamic record count cap rejects the whole stream rather than returning the accepted prefix', () => {
  // Minimal independently authored records keep the serialized fixture <7 MiB.
  const record = mobile(),
    count = overlays.ORIGINAL_MOBILE_OVERLAY_LIMITS.maxRecords + 1
  const bytes = Buffer.alloc(record.length * count)
  bytes.fill(record)
  assert.ok(bytes.length < 7 * 1024 * 1024)
  assert.throws(
    () => overlays.parseOriginalDynamicMobiles(bytes, 'owned/too-many.mdy'),
    (error: unknown) => {
      assert.ok(error instanceof overlays.OriginalMobileOverlayError)
      assert.equal(error.sourceEntry, 'owned/too-many.mdy')
      assert.equal(error.offset, record.length * overlays.ORIGINAL_MOBILE_OVERLAY_LIMITS.maxRecords)
      assert.match(error.message, /record limit/)
      return true
    },
  )
})
