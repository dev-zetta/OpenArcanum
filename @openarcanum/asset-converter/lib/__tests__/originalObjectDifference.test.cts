// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const differences =
  require('../../dist/src/maps/OriginalObjectDifference.cjs') as typeof import('../src/maps/OriginalObjectDifference.cjs')
const objects = require('../../dist/src/maps/OriginalObject.cjs') as typeof import('../src/maps/OriginalObject.cjs')
const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
function word(value: number) {
  const bytes = Buffer.alloc(4)
  bytes.writeUInt32LE(value >>> 0)
  return bytes
}
function oid(kind: number, value = 1) {
  const bytes = Buffer.alloc(24, 0x63)
  bytes.writeInt16LE(kind)
  bytes.writeUInt32LE(value, 8)
  return bytes
}
function frame(id: Buffer, masks: number[], payloads: Buffer[] = []) {
  return Buffer.concat([word(119), word(0x12344321), id, ...masks.map(word), ...payloads, word(0x23455432)])
}
// Independently authored field positions from Obj.h. No production encoder or
// parser schema builds these fixtures: Base has two mask DWORDs; subgroups one.
function generic(id = oid(2), fields: Buffer[] = [], masks = [0, 0, 0, 0]) {
  return frame(id, masks, fields)
}
function scenery(id = oid(2), fields: Buffer[] = [], masks = [0, 0, 0]) {
  return frame(id, masks, fields)
}
function frozen(value: unknown) {
  if (value === null || typeof value !== 'object') return
  assert.equal(Object.isFrozen(value), true)
  Object.values(value).forEach(frozen)
}

test('difference frame has no prototype, TYPE or field count and preserves explicit null versus absent', () => {
  const id = oid(2, 17)
  // Base OFFSET_X=bit2, FLAGS=bit18; Item ITEM_PARENT=bit1; Generic usage count=bit2.
  const bytes = generic(id, [word(-19), word(0x800002), Buffer.from([0]), word(7)], [0x40004, 0, 2, 4])
  const result = differences.parseOriginalObjectDifference(bytes, 14, 'owned/mobile.md')
  assert.equal(result.format, 'openarcanum-original-object-difference')
  assert.equal(result.version, 119)
  assert.equal(result.typeId, 14)
  assert.equal(result.sourceEntry, 'owned/mobile.md')
  assert.equal(result.sourceSha256, sha256(bytes))
  assert.deepEqual(result.source, { offset: 0, length: bytes.length })
  assert.deepEqual(
    result.sections.map(row => [row.name, row.mask, row.source]),
    [
      ['base', [0x40004, 0], { offset: 32, length: 8 }],
      ['item', [2], { offset: 40, length: 4 }],
      ['generic', [4], { offset: 44, length: 4 }],
    ],
  )
  assert.deepEqual(result.fields, {
    OFFSET_X: -19,
    FLAGS: 0x800002,
    ITEM_PARENT: null,
    GENERIC_USAGE_COUNT_REMAINING: 7,
  })
  assert.equal(Object.hasOwn(result.fields, 'NAME'), false)
  assert.deepEqual(result.fieldSpans, {
    OFFSET_X: { offset: 48, length: 4 },
    FLAGS: { offset: 52, length: 4 },
    ITEM_PARENT: { offset: 56, length: 1, presence: 0 },
    GENERIC_USAGE_COUNT_REMAINING: { offset: 57, length: 4 },
  })
  assert.equal(result.serializedId.raw, id.toString('hex'))
  frozen(result)
})

test('pointer fields use the shared wire codec and sparse entries are deeply immutable', () => {
  const id = oid(2, 39),
    parent = oid(2, 81)
  // Base LOCATION=bit1, SCRIPTS_IDX=bit31; Item parent=bit1.
  const scripts = Buffer.concat([
    Buffer.from([1]),
    word(12),
    word(1),
    word(0xabcdefff),
    word(2894),
    word(3),
    word(5),
    word(1),
    word(1 << 7),
  ])
  const bytes = generic(
    id,
    [Buffer.from([1]), word(11), word(29), scripts, Buffer.from([1]), parent],
    [0x80000002, 0, 2, 0],
  )
  const result = differences.parseOriginalObjectDifference(bytes, 14)
  assert.deepEqual(result.fields.LOCATION, { kind: 'int64', low: 11, high: 29 })
  const sparse = result.fields.SCRIPTS_IDX as import('../src/maps/OriginalObject.cjs').OriginalSparseArray
  assert.equal(sparse.elementSize, 12)
  assert.equal(sparse.serializedBitsetId, 0xabcdefff)
  assert.deepEqual(
    sparse.entries.map(row => [row.slot, row.bytes]),
    [[7, '4e0b00000300000005000000']],
  )
  assert.equal((result.fields.ITEM_PARENT as { raw: string }).raw, parent.toString('hex'))
  frozen(result)
  assert.equal(Reflect.set(sparse.entries[0]!, 'slot', 11), false)
})

test('all eighteen native target TYPEs consume their own exact mask widths', () => {
  // Last-field change-word indices from Obj.h and 0040C030/0040A400:
  // Base2, ordinary subtype1, Item1, Critter2, Pc/Npc1.
  const words = [3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 5, 5, 3]
  for (const [typeId, count] of words.entries()) {
    const bytes = frame(oid(2), Array(count).fill(0))
    const parsed = differences.parseOriginalObjectDifference(bytes, typeId)
    assert.equal(parsed.typeId, typeId)
    assert.deepEqual(parsed.fields, {})
    assert.equal(
      parsed.sections.reduce((sum, row) => sum + row.mask.length, 0),
      count,
    )
    assert.equal(parsed.source.length, 36 + 4 * count)
    assert.throws(
      () => differences.parseOriginalObjectDifference(Buffer.concat([bytes, word(0)]), typeId),
      /Trailing bytes/,
    )
  }
})

test('critter second mask word precedes Pc/Npc fields rather than shifting their payloads', () => {
  const id = oid(2, 12)
  // Critter FATIGUE_PTS=bit6; PAD_I64AS_1=bit32; Npc LEADER=bit1.
  const npc = differences.parseOriginalObjectDifference(
    frame(id, [0, 0, 1 << 6, 1, 2], [word(-4), Buffer.from([0]), Buffer.from([1]), oid(2, 91)]),
    16,
  )
  assert.deepEqual(
    npc.sections.map(row => [row.name, row.mask]),
    [
      ['base', [0, 0]],
      ['critter', [1 << 6, 1]],
      ['npc', [2]],
    ],
  )
  assert.equal(npc.fields.CRITTER_FATIGUE_PTS, -4)
  assert.equal(npc.fields.CRITTER_PAD_I64AS_1, null)
  assert.equal((npc.fields.NPC_LEADER as { raw: string }).raw, oid(2, 91).toString('hex'))
  // Pc PLAYER_NAME=bit17: Windows-1252 bytes and NUL, not a raw JS string.
  const name = Buffer.concat([Buffer.from([1]), word(3), Buffer.from([0x4c, 0xe9, 0x61, 0])])
  const pc = differences.parseOriginalObjectDifference(frame(id, [0, 0, 0, 0, 1 << 17], [name]), 15)
  assert.deepEqual(pc.fields.PC_PLAYER_NAME, { kind: 'string', text: 'Léa', bytes: '4ce961' })
})

test('mobile.md separates outer lookup IDs from inner IDs and asks for each target TYPE in stream order', () => {
  const a = oid(2, 1),
    b = oid(2, 2),
    inner = oid(2, 19)
  const aFrame = generic(a, [word(3)], [4, 0, 0, 0]),
    bFrame = scenery(inner, [word(74)], [1 << 22, 0, 0])
  const bytes = Buffer.concat([a, aFrame, b, bFrame, a, generic(a)])
  const calls: string[] = []
  const result = differences.parseOriginalMobileDifferences(
    bytes,
    target => {
      assert.equal(Object.isFrozen(target), true)
      calls.push(target.raw)
      return target.raw === a.toString('hex') ? 14 : 3
    },
    'owned/mobile.md',
  )
  assert.deepEqual(
    calls,
    [a, b, a].map(row => row.toString('hex')),
  )
  assert.deepEqual(
    result.records.map(row => [row.ordinal, row.difference.typeId, row.difference.fields]),
    [
      [0, 14, { OFFSET_X: 3 }],
      [1, 3, { DESCRIPTION: 74 }],
      [2, 14, {}],
    ],
  )
  assert.equal(result.records[1]!.targetId.raw, b.toString('hex'))
  assert.equal(result.records[1]!.difference.serializedId.raw, inner.toString('hex'))
  let offset = 0
  for (const [index, size] of [24 + aFrame.length, 24 + bFrame.length, 24 + generic(a).length].entries()) {
    const row = result.records[index]!
    assert.deepEqual(row.source, { offset, length: size })
    assert.equal(row.sourceSha256, sha256(bytes.subarray(offset, offset + size)))
    assert.equal(row.difference.source.offset, offset + 24)
    offset += size
  }
  assert.equal(offset, bytes.length)
  assert.equal(result.sourceSha256, sha256(bytes))
  frozen(result)
})

test('supplied views and resolver side effects cannot rewrite detached parser input', () => {
  const id = oid(2, 5),
    bytes = Buffer.concat([id, generic(id, [word(40)], [4, 0, 0, 0])])
  const parent = Buffer.concat([Buffer.alloc(9, 0x71), bytes, Buffer.alloc(11, 0x72)])
  const view = new Uint8Array(parent.buffer, parent.byteOffset + 9, bytes.length)
  const result = differences.parseOriginalMobileDifferences(
    view,
    () => {
      view.fill(0)
      return 14
    },
    'owned/view',
  )
  assert.equal(result.sourceSha256, sha256(bytes))
  assert.equal(result.records[0]!.difference.fields.OFFSET_X, 40)
  assert.deepEqual(result.records[0]!.source, { offset: 0, length: bytes.length })
  assert.equal(parent[8], 0x71)
  assert.equal(parent[9 + bytes.length], 0x72)
})

test('shared reader supports arbitrary nonzero offsets without consuming subsequent frames', () => {
  const a = generic(),
    b = scenery(),
    bytes = Buffer.concat([Buffer.alloc(9, 0x51), a, b])
  const reader = new objects.OriginalObjectReader(bytes, 'owned/prefix', 9)
  const first = differences.readOriginalObjectDifference(reader, 14)
  assert.deepEqual(first.source, { offset: 9, length: a.length })
  assert.equal(first.sourceSha256, sha256(a))
  assert.equal(reader.offset, 9 + a.length)
  const second = differences.readOriginalObjectDifference(reader, 3)
  assert.deepEqual(second.source, { offset: 9 + a.length, length: b.length })
  assert.equal(reader.offset, bytes.length)
})

test('empty mobile differences are valid but unknown or invalid target TYPE cannot be skipped', () => {
  const empty = differences.parseOriginalMobileDifferences(Buffer.alloc(0), () => {
    throw new Error('must not resolve')
  })
  assert.deepEqual(empty.records, [])
  assert.equal(empty.sourceSha256, sha256(Buffer.alloc(0)))
  const bytes = Buffer.concat([oid(2), generic()])
  assert.throws(() => differences.parseOriginalMobileDifferences(bytes, () => undefined), /target is absent/)
  for (const type of [-1, 18, 0xffffffff, 1.5, NaN, null, false, '14']) {
    assert.throws(
      () => differences.parseOriginalMobileDifferences(bytes, () => type as number),
      /supported target TYPE/,
    )
  }
  assert.throws(
    () =>
      differences.parseOriginalMobileDifferences(bytes, () => {
        throw new Error('lookup failed')
      }),
    /lookup failed/,
  )
})

test('all truncated frames, invalid markers and unknown bits reject without accepted partial rows', () => {
  const id = oid(2),
    record = generic(id, [word(19)], [4, 0, 0, 0]),
    bytes = Buffer.concat([id, record])
  for (let length = 0; length < record.length; length++)
    assert.throws(
      () => differences.parseOriginalObjectDifference(record.subarray(0, length), 14),
      `frame prefix ${length}`,
    )
  for (let length = 1; length < bytes.length; length++)
    assert.throws(
      () => differences.parseOriginalMobileDifferences(bytes.subarray(0, length), () => 14),
      `mobile prefix ${length}`,
    )
  const mutate = (offset: number, value: number) => {
    const candidate = Buffer.from(record)
    candidate.writeUInt32LE(value >>> 0, offset)
    return candidate
  }
  for (const candidate of [
    mutate(0, 118),
    mutate(4, 0),
    mutate(record.length - 4, 0),
    mutate(36, 1 << 4),
    mutate(44, 1 << 5),
    Buffer.concat([record, Buffer.from([0])]),
  ]) {
    assert.throws(() => differences.parseOriginalObjectDifference(candidate, 14))
  }
  assert.throws(
    () => differences.parseOriginalObjectDifference(generic(id, [Buffer.from([2])], [0, 0, 2, 0]), 14),
    /presence marker/,
  )
})

test('source labels, byte admission and proxy rejection do not run input getters', () => {
  for (const label of ['', 'x'.repeat(1025), 'owned\0difference', 4, null, false]) {
    assert.throws(() => differences.parseOriginalObjectDifference(generic(), 14, label as string))
  }
  let traps = 0
  const proxy = new Proxy(generic(), {
    get() {
      traps++
      throw new Error('no proxy reads')
    },
    getPrototypeOf() {
      traps++
      throw new Error('no prototype reads')
    },
  })
  assert.throws(() => differences.parseOriginalObjectDifference(proxy, 14))
  assert.equal(traps, 0)
  const revoked = Proxy.revocable(generic(), {})
  revoked.revoke()
  assert.throws(() => differences.parseOriginalObjectDifference(revoked.proxy, 14))
  let getters = 0
  const bytes = generic()
  for (const key of ['buffer', 'byteOffset', 'byteLength', 'length'])
    Object.defineProperty(bytes, key, {
      get() {
        getters++
        throw new Error('intrinsic slots required')
      },
    })
  assert.deepEqual(differences.parseOriginalObjectDifference(bytes, 14).fields, {})
  assert.equal(getters, 0)
  assert.throws(
    () =>
      differences.parseOriginalObjectDifference(Buffer.alloc(objects.ORIGINAL_OBJECT_LIMITS.maxRecordBytes + 1), 14),
    /byte limit/,
  )
  assert.throws(
    () =>
      differences.parseOriginalMobileDifferences(
        Buffer.alloc(differences.ORIGINAL_OBJECT_DIFFERENCE_LIMITS.maxBytes + 1),
        () => 14,
      ),
    /byte limit/,
  )
})

test('invalid outer and inner IDs report the exact source and ObjectID offset', () => {
  const invalid = oid(19),
    record = generic(invalid),
    source = 'owned/invalid-mobile.md'
  assert.throws(
    () => differences.parseOriginalObjectDifference(record, 14, source),
    error => error instanceof objects.OriginalObjectError && error.sourceEntry === source && error.offset === 8,
  )
  assert.throws(
    () => differences.parseOriginalMobileDifferences(Buffer.concat([invalid, generic()]), () => 14, source),
    error => error instanceof objects.OriginalObjectError && error.sourceEntry === source && error.offset === 0,
  )
  assert.throws(
    () => differences.parseOriginalMobileDifferences(Buffer.concat([oid(2), record]), () => 14, source),
    error => error instanceof objects.OriginalObjectError && error.sourceEntry === source && error.offset === 32,
  )
})
