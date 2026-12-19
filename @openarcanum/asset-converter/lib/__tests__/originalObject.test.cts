const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const objects = require('../../dist/src/maps/OriginalObject.cjs') as typeof import('../src/maps/OriginalObject.cjs')
const sectors = require('../../dist/src/maps/OriginalSector.cjs') as typeof import('../src/maps/OriginalSector.cjs')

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
function prototypeId(id: number) {
  return oid(1, word(id))
}
function guid() {
  return oid(2, Buffer.from('123456789abcdef01234567890abcdef', 'hex'))
}
function array(size: number, slots: number[], data: Buffer[], words = Math.ceil(((slots.at(-1) ?? -1) + 1) / 32)) {
  const mask = Buffer.alloc(words * 4)
  for (const slot of slots)
    mask.writeUInt32LE((mask.readUInt32LE((slot >>> 5) * 4) | (1 << (slot & 31))) >>> 0, (slot >>> 5) * 4)
  return Buffer.concat([Buffer.from([1]), word(size), word(slots.length), word(0xfedcba98), ...data, word(words), mask])
}
/** Owned bytes constructed in wire order, independently of the encoder. */
function record(typeId: number, storage: 'mobile' | 'prototype' | 'static', overrides: Record<string, Buffer> = {}) {
  const schema = objects.ORIGINAL_OBJECT_SCHEMAS[typeId]!,
    prototype = storage === 'prototype'
  const masks: Buffer[] = [],
    payloads: Buffer[] = []
  for (const section of schema.sections) {
    const mask = Buffer.alloc(Math.ceil(section.fields.length / 32) * 4)
    section.fields.forEach((field, bit) => {
      if (prototype || Object.hasOwn(overrides, field.name)) {
        // PRO masks are opaque and do not filter its full field stream.
        if (!prototype)
          mask.writeUInt32LE((mask.readUInt32LE((bit >>> 5) * 4) | (1 << (bit & 31))) >>> 0, (bit >>> 5) * 4)
        payloads.push(overrides[field.name] ?? (field.storage === 'i' ? word(field.id * 13) : Buffer.from([0])))
      }
    })
    if (prototype) mask.fill(0x9d)
    masks.push(mask)
  }
  const header = Buffer.concat([
    word(119),
    prototype ? oid(-1) : prototypeId(17256),
    prototype ? prototypeId(17256) : storage === 'static' ? oid(0) : guid(),
    word(typeId),
  ])
  const count = Buffer.alloc(2)
  count.writeUInt16LE(Object.keys(overrides).length)
  return Buffer.concat([header, ...(prototype ? [] : [count]), ...masks, ...payloads])
}
function npc(storage: 'mobile' | 'prototype' | 'static' = 'mobile') {
  return record(16, storage, {
    CURRENT_AID: word(0x2b100800),
    LOCATION: int64(90239, 84191),
    OFFSET_X: word(-17),
    FLAGS: word(0),
    SCRIPTS_IDX: array(
      12,
      [0, 31, 35],
      [
        Buffer.concat([word(0), word(0), word(0)]),
        Buffer.concat([word(0xffffffff), word(0x12345678), word(2102)]),
        Buffer.concat([word(8), word(7), word(1644)]),
      ],
      4,
    ),
    CRITTER_INVENTORY_LIST_IDX: array(
      24,
      [31, 32, 63],
      [guid(), oid(0), oid(3, Buffer.concat([word(17), word(29), word(-4), word(-1)]))],
    ),
    CRITTER_PAD_IAS_1: array(4, [], [], 3),
    NPC_LEADER: Buffer.concat([Buffer.from([1]), oid(0)]),
    NPC_FLAGS: word(0),
    NPC_WAIT: word(2),
  })
}
test('all 18 original types read full PRO values independently of masks and sparse MOB overrides', () => {
  assert.equal(objects.ORIGINAL_OBJECT_SCHEMAS.length, 18)
  for (let typeId = 0; typeId < 18; typeId++) {
    for (const storage of ['prototype', 'mobile', 'static'] as const) {
      const bytes = record(typeId, storage, { FLAGS: word(0), LOCATION: int64(19, 37) })
      const parsed = objects.parseOriginalObject(bytes, { storage, sourceEntry: `owned/type-${typeId}` })
      assert.equal(parsed.typeId, typeId)
      assert.equal(parsed.fields.FLAGS, 0)
      assert.deepEqual(parsed.fields.LOCATION, { kind: 'int64', low: 19, high: 37 })
      assert.equal(parsed.fieldCount, storage === 'prototype' ? null : 2)
      assert.equal(
        Object.keys(parsed.fields).length,
        storage === 'prototype'
          ? objects.ORIGINAL_OBJECT_SCHEMAS[typeId]!.sections.reduce(
              (count, section) => count + section.fields.length,
              0,
            )
          : 2,
      )
      assert.deepEqual(objects.encodeOriginalObject(parsed), bytes)
    }
  }
  const trap = objects.ORIGINAL_OBJECT_SCHEMAS[17]!
  assert.deepEqual(
    trap.sections[1]!.fields.map(field => [field.name, field.storage]),
    [
      ['TRAP_FLAGS', 'i'],
      ['TRAP_DIFFICULTY', 'i'],
      ['TRAP_PAD_I_2', 'i'],
      ['TRAP_PAD_IAS_1', 'a4'],
      ['TRAP_PAD_I64AS_1', 'a8'],
    ],
  )
})
test('object fields distinguish inherited, present zero, null marker, null ObjectID and empty sparse arrays', () => {
  const bytes = npc(),
    parsed = objects.parseOriginalMobile(bytes, 'owned/npc.mob')
  assert.equal(Object.hasOwn(parsed.fields, 'NPC_REACTION_BASE'), false)
  assert.equal(parsed.fields.NPC_FLAGS, 0)
  assert.equal((parsed.fields.NPC_LEADER as import('../src/maps/OriginalObject.cjs').OriginalObjectId).kind, 'null')
  assert.equal(parsed.fieldSpans.NPC_LEADER!.presence, 1)
  const empty = parsed.fields.CRITTER_PAD_IAS_1 as import('../src/maps/OriginalObject.cjs').OriginalSparseArray
  assert.equal(empty.kind, 'sparse-array')
  assert.deepEqual(empty.entries, [])
  assert.deepEqual(empty.mask, [0, 0, 0])
  assert.equal(empty.serializedBitsetId, 0xfedcba98)
  const absentPointer = objects.parseOriginalMobile(record(16, 'mobile', { NPC_LEADER: Buffer.from([0]) }))
  assert.equal(absentPointer.fields.NPC_LEADER, null)
  assert.equal(absentPointer.fieldSpans.NPC_LEADER!.presence, 0)
  assert.deepEqual(objects.encodeOriginalObject(parsed), bytes)
  assert.equal(Object.isFrozen(parsed.fields), true)
  assert.equal(Object.isFrozen(empty.entries), true)
})
test('ObjectIDs preserve padding and union bytes while exposing normalized GUIDs, position IDs and handle words', () => {
  const inputs = [
    oid(-2, Buffer.concat([word(0xabcdef12), word(0x12345678)])),
    oid(-1),
    oid(0),
    prototypeId(26027),
    guid(),
    oid(3, Buffer.concat([word(17), word(29), word(-4), word(-1)])),
  ]
  for (const bytes of inputs)
    assert.deepEqual(objects.encodeOriginalObjectId(objects.decodeOriginalObjectId(bytes)), bytes)
  const id = objects.decodeOriginalObjectId(guid())
  assert.equal(id.kind, 'guid')
  assert.equal((id as { id: string }).id, '78563412-BC9A-F0DE-1234-567890ABCDEF')
  const changed = objects.encodeOriginalObjectId({
    ...objects.decodeOriginalObjectId(prototypeId(42)),
    kind: 'prototype',
    id: 43,
  })
  assert.equal(changed.readUInt32LE(8), 43)
  assert.deepEqual(changed.subarray(2, 8), Buffer.alloc(6, 0x53))
  assert.deepEqual(changed.subarray(12), Buffer.alloc(12, 0x53))
  assert.throws(() => objects.decodeOriginalObjectId(oid(4)), /Unsupported/)
  const zeroGuid = Buffer.alloc(24)
  zeroGuid.writeInt16LE(2)
  assert.throws(() => objects.decodeOriginalObjectId(zeroGuid), /zero GUID/)
})
test('sparse payload slots cross word boundaries and retain script bytes, high bits and trailing empty mask words', () => {
  const parsed = objects.parseOriginalMobile(npc()),
    scripts = parsed.fields.SCRIPTS_IDX as import('../src/maps/OriginalObject.cjs').OriginalSparseArray
  assert.deepEqual(
    scripts.entries.map(entry => entry.slot),
    [0, 31, 35],
  )
  assert.deepEqual(scripts.mask, [0x80000001, 8, 0, 0])
  assert.equal(Buffer.from(scripts.entries[1]!.bytes, 'hex').readUInt32LE(), 0xffffffff)
  const inventory = parsed.fields
    .CRITTER_INVENTORY_LIST_IDX as import('../src/maps/OriginalObject.cjs').OriginalSparseArray
  assert.deepEqual(
    inventory.entries.map(entry => entry.slot),
    [31, 32, 63],
  )
  assert.equal((inventory.entries[2]!.value as { kind: string }).kind, 'position')
  assert.deepEqual(objects.encodeOriginalObject(parsed), npc())
  assert.throws(
    () =>
      objects.encodeOriginalObject({
        ...parsed,
        fields: { ...parsed.fields, SCRIPTS_IDX: { ...scripts, mask: [0, 8] } },
      }),
    /slots differ/,
  )
})
test('PC strings and 16-byte quest records preserve original bytes and noncontiguous indices', () => {
  const text = Buffer.from('Z\xe9tta', 'latin1'),
    string = Buffer.concat([Buffer.from([1]), word(text.length), text, Buffer.from([0])])
  const quests = array(16, [7, 35], [Buffer.alloc(16, 0x11), Buffer.alloc(16, 0x22)], 3)
  const bytes = record(15, 'mobile', { PC_PLAYER_NAME: string, PC_QUEST_IDX: quests }),
    parsed = objects.parseOriginalMobile(bytes)
  assert.equal((parsed.fields.PC_PLAYER_NAME as import('../src/maps/OriginalObject.cjs').OriginalString).text, 'Zétta')
  assert.equal(
    (parsed.fields.PC_QUEST_IDX as import('../src/maps/OriginalObject.cjs').OriginalSparseArray).elementSize,
    16,
  )
  assert.deepEqual(objects.encodeOriginalObject(parsed), bytes)
  assert.throws(
    () =>
      objects.parseOriginalMobile(
        record(15, 'mobile', { PC_PLAYER_NAME: Buffer.concat([Buffer.from([1]), word(1), Buffer.from('ab')]) }),
      ),
    /terminator/,
  )
})
test('object encoder rebuilds changed primitive values and verifies view-relative spans/hash without aliasing input', () => {
  const bytes = npc(),
    view = Buffer.concat([Buffer.alloc(9), bytes, Buffer.alloc(3)]).subarray(9, 9 + bytes.length)
  const parsed = objects.parseOriginalMobile(view)
  assert.equal(parsed.source.offset, 0)
  assert.equal(parsed.source.length, bytes.length)
  const change = objects.encodeOriginalObject({ ...parsed, fields: { ...parsed.fields, OFFSET_X: -123 } })
  assert.equal(objects.parseOriginalMobile(change).fields.OFFSET_X, -123)
  assert.notDeepEqual(change, bytes)
  view.fill(0)
  assert.deepEqual(objects.encodeOriginalObject(parsed), bytes)
  for (const [name, range] of Object.entries(parsed.fieldSpans)) assert.ok(range.offset >= 58 && range.length > 0, name)
})
test('malformed object headers, presence, count, sparse payloads, masks, tails and truncations fail strictly', () => {
  const bytes = npc()
  const wrongVersion = Buffer.from(bytes)
  wrongVersion.writeUInt32LE(118)
  const wrongType = Buffer.from(bytes)
  wrongType.writeUInt32LE(18, 52)
  const wrongCount = Buffer.from(bytes)
  wrongCount.writeUInt16LE(1, 56)
  const unknownMask = Buffer.from(bytes)
  unknownMask.writeUInt32LE(0x80000000, 62)
  const badPresence = record(16, 'mobile', { LOCATION: Buffer.from([2]) })
  const badArray = record(16, 'mobile', { SCRIPTS_IDX: array(4, [0], [word(1)]) })
  const countMismatch = record(16, 'mobile', { SCRIPTS_IDX: array(12, [0], [Buffer.alloc(12)], 1) })
  countMismatch[countMismatch.length - 4] = 0
  for (const candidate of [
    wrongVersion,
    wrongType,
    wrongCount,
    unknownMask,
    badPresence,
    badArray,
    countMismatch,
    bytes.subarray(0, bytes.length - 1),
    Buffer.concat([bytes, Buffer.from([1])]),
  ])
    assert.throws(() => objects.parseOriginalMobile(candidate), /Original object/)
})

function sector(marker = 0xaa0004, withObjects = true) {
  const light = Buffer.alloc(48, 0x6b)
  light.writeUInt32LE(17, 8)
  light.writeUInt32LE(29, 12)
  light.writeInt32LE(-3, 16)
  light.writeInt32LE(7, 20)
  const ground = Buffer.alloc(4096 * 4)
  for (let index = 0; index < 4096; index++) ground.writeUInt32LE(((index * 17) | 0x80000000) >>> 0, index * 4)
  const roof = Buffer.alloc(1024, 0xff)
  roof.writeUInt32LE(0xa0010001, 4 * (3 * 16 + 7))
  const parts = [word(1), light, ground, word(0), roof, word(marker)]
  if (marker >= 0xaa0001)
    parts.push(
      word(1),
      word(0xaabbccdd),
      word(63 * 64 + 1),
      word(0x80000000),
      word(0x12345678),
      word(0),
      word(0x1234abcd),
    )
  if (marker >= 0xaa0002) parts.push(word(0xffffffff), word(0x01020304), word(-1))
  if (marker >= 0xaa0003) parts.push(...[13, -9, -1, 0x80000000, -2, 19].map(word))
  if (marker >= 0xaa0004) {
    const blocking = Buffer.alloc(512)
    blocking.writeUInt32LE(0x80000001)
    blocking.writeUInt32LE(0x80000000, 127 * 4)
    parts.push(blocking)
  }
  if (withObjects)
    parts.push(
      record(17, 'static', { TRAP_FLAGS: word(3), TRAP_DIFFICULTY: word(17), LOCATION: int64(23, 41) }),
      record(0, 'static', { LOCATION: int64(3, 7) }),
      record(17, 'static', { TRAP_FLAGS: word(0) }),
    )
  parts.push(word(withObjects ? 3 : 0))
  return Buffer.concat(parts)
}
test('SEC retains every ground/roof/light/metadata/script/block byte and full static order including Trap17', () => {
  const bytes = sector(),
    parsed = sectors.parseOriginalSector(bytes, 'owned/67108869.sec')
  assert.deepEqual(parsed.sector, { x: 5, y: 1 })
  assert.equal(parsed.groundAids.length, 4096)
  assert.equal(parsed.groundAids[63 * 64 + 1], (((63 * 64 + 1) * 17) | 0x80000000) >>> 0)
  assert.equal(parsed.roof.aids![3 * 16 + 7], 0xa0010001)
  assert.equal(parsed.roof.aids![7 * 16 + 3], 0xffffffff)
  assert.deepEqual(parsed.lights[0]!.location, { x: 17, y: 29 })
  assert.deepEqual(parsed.lights[0]!.offset, { x: -3, y: 7 })
  assert.deepEqual(parsed.lights[0]!.color, { red: 0x6b, blue: 0x6b, green: 0x6b, padding: 0x6b })
  assert.equal(parsed.lights[0]!.padding44, 0x6b6b6b6b)
  assert.equal(parsed.tileScripts[0]!.x, 1)
  assert.equal(parsed.tileScripts[0]!.y, 63)
  assert.equal(parsed.tileScripts[0]!.next, 0x1234abcd)
  assert.deepEqual(parsed.metadata, {
    townmapInfo: 13,
    aptitudeAdjustment: -9,
    lightScheme: -1,
    sounds: { flags: 0x80000000, musicScheme: -2, ambientScheme: 19 },
  })
  assert.equal(parsed.blockMask![0], 0x80000001)
  assert.equal(parsed.blockMask![127], 0x80000000)
  assert.deepEqual(
    parsed.objects.map(object => [object.ordinal, object.typeOrdinal, object.type]),
    [
      [0, 0, 'Trap'],
      [1, 0, 'Wall'],
      [2, 1, 'Trap'],
    ],
  )
  assert.equal(parsed.objects[0]!.serializedId.kind, 'null')
  assert.equal(parsed.objects[0]!.fields.TRAP_DIFFICULTY, 17)
  assert.deepEqual(sectors.encodeOriginalSector(parsed), bytes)
  let end = parsed.spans.objects!.offset
  for (const object of parsed.objects) {
    assert.equal(object.source.offset, end)
    end += object.source.length
  }
  assert.equal(end, parsed.spans.footer!.offset)
  assert.equal(Object.isFrozen(parsed.groundAids), true)
})
test('all five SEC section versions and absent roof tables roundtrip without synthesized sections', () => {
  for (let marker = 0xaa0000; marker <= 0xaa0004; marker++) {
    const bytes = sector(marker, false),
      parsed = sectors.parseOriginalSector(bytes, 'owned/0.sec')
    assert.equal(parsed.tileScripts.length, marker >= 0xaa0001 ? 1 : 0)
    assert.equal(parsed.sectorScript === null, marker < 0xaa0002)
    assert.equal(parsed.metadata === null, marker < 0xaa0003)
    assert.equal(parsed.blockMask === null, marker < 0xaa0004)
    assert.deepEqual(sectors.encodeOriginalSector(parsed), bytes)
    const roofOffset = parsed.spans.roof!.offset
    const withoutRoof = Buffer.concat([bytes.subarray(0, roofOffset), word(1), bytes.subarray(roofOffset + 1028)])
    const noRoof = sectors.parseOriginalSector(withoutRoof, 'owned/0.sec')
    assert.equal(noRoof.roof.aids, null)
    assert.deepEqual(sectors.encodeOriginalSector(noRoof), withoutRoof)
  }
})
test('SEC parser rejects invalid counts, versions, tile locations, exact footer boundaries and truncations', () => {
  const bytes = sector(),
    parsed = sectors.parseOriginalSector(bytes, 'owned/0.sec')
  const lightCount = Buffer.from(bytes)
  lightCount.writeUInt32LE(65537)
  const marker = Buffer.from(bytes)
  marker.writeUInt32LE(0xaa0005, parsed.spans.sectionMarker!.offset)
  const roof = Buffer.from(bytes)
  roof.writeUInt32LE(2, parsed.spans.roof!.offset)
  const location = Buffer.from(bytes)
  location.writeUInt32LE(4096, parsed.spans.tileScripts!.offset + 8)
  const footer = Buffer.from(bytes)
  footer.writeUInt32LE(2, footer.length - 4)
  for (const candidate of [
    lightCount,
    marker,
    roof,
    location,
    footer,
    bytes.subarray(0, bytes.length - 1),
    Buffer.concat([bytes, Buffer.alloc(1)]),
    Buffer.alloc(20),
  ])
    assert.throws(() => sectors.parseOriginalSector(candidate, 'owned/0.sec'))
  assert.throws(() => sectors.parseOriginalSector(bytes, 'owned/not-a-sector.sec'))
  assert.throws(() => sectors.encodeOriginalSector({ ...parsed, footerCount: 4 }), /footer/)
  const changedGround = [...parsed.groundAids]
  changedGround[17] = 0xdeadbeef
  const rebuilt = sectors.encodeOriginalSector({ ...parsed, groundAids: changedGround })
  assert.equal(sectors.parseOriginalSector(rebuilt, 'owned/0.sec').groundAids[17], 0xdeadbeef)
})
