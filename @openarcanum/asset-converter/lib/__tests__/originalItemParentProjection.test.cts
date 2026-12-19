// SPDX-License-Identifier: GPL-3.0-or-later
// Actual version119 encode/parse records distinguish native pointer NULL,
// ObjectID NULL, inherited fields and unresolved nonnull ownership identities.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const objects =
  require('@openarcanum/original-formats/maps/OriginalObject') as typeof import('@openarcanum/original-formats/maps/OriginalObject')
const projection = require(
  process.env.ORIGINAL_ENTITY_PROJECTION_TEST_MODULE || '@openarcanum/original-formats/maps/OriginalEntityProjection',
) as typeof import('@openarcanum/original-formats/maps/OriginalEntityProjection')
type Native = import('@openarcanum/original-formats/maps/OriginalObject').OriginalObjectRecord
type Field = import('@openarcanum/original-formats/maps/OriginalObject').OriginalFieldValue
const ITEM_TYPES = [
  'Weapon',
  'Ammo',
  'Armor',
  'Gold',
  'Food',
  'Scroll',
  'Key',
  'KeyRing',
  'Written',
  'Generic',
] as const
const GUID = '11111111-2222-4333-8444-555555555555'
const OWNER_GUID = '66666666-7777-4888-8999-AAAAAAAAAAAA'
function oid(kind: 'prototype' | 'blocked' | 'null' | 'guid', value: number | string = 0) {
  const bytes = Buffer.alloc(24)
  bytes.writeInt16LE(kind === 'prototype' ? 1 : kind === 'blocked' ? -1 : kind === 'guid' ? 2 : 0)
  if (kind === 'prototype') bytes.writeUInt32LE(value as number, 8)
  if (kind === 'guid') {
    const [a, b, c, d, e] = (value as string).split('-')
    bytes.writeUInt32LE(parseInt(a!, 16), 8)
    bytes.writeUInt16LE(parseInt(b!, 16), 12)
    bytes.writeUInt16LE(parseInt(c!, 16), 14)
    Buffer.from(d! + e!, 'hex').copy(bytes, 16)
  }
  return objects.decodeOriginalObjectId(bytes)
}
function record(typeId: number, prototype: number, storage: 'prototype' | 'mobile', values: Record<string, Field>) {
  const schema = objects.ORIGINAL_OBJECT_SCHEMAS[typeId]!,
    fields: Record<string, Field> = {}
  if (storage === 'prototype')
    for (const section of schema.sections)
      for (const field of section.fields) fields[field.name] = field.storage === 'i' ? 0 : null
  Object.assign(fields, values)
  const sections = schema.sections.map(section => {
    const mask: number[] = Array(Math.ceil(section.fields.length / 32)).fill(0)
    section.fields.forEach((field, bit) => {
      if (Object.hasOwn(fields, field.name)) mask[bit >>> 5] = (mask[bit >>> 5]! | (2 ** (bit & 31))) >>> 0
    })
    return { name: section.name, mask, source: { offset: 0, length: 0 } }
  })
  const sourceEntry = `owned/item-parent/${prototype}.${storage === 'prototype' ? 'pro' : 'mob'}`
  const input: Native = {
    format: 'openarcanum-original-object',
    storage,
    version: 119,
    sourceEntry,
    sourceSha256: '',
    source: { offset: 0, length: 0 },
    prototype,
    type: schema.name,
    typeId,
    prototypeId: storage === 'prototype' ? oid('blocked') : oid('prototype', prototype),
    serializedId: storage === 'prototype' ? oid('prototype', prototype) : oid('guid', GUID),
    fieldCount: storage === 'prototype' ? null : Object.keys(fields).length,
    sections,
    fields,
    fieldSpans: {},
  }
  const bytes = objects.encodeOriginalObject(input),
    parsed = objects.parseOriginalObject(bytes, { storage, sourceEntry })
  assert.deepEqual(objects.encodeOriginalObject(parsed), bytes, 'native field presence and ObjectID bytes round-trip')
  return parsed
}
function project(record: Native, prototype: Native = record) {
  const before = JSON.stringify([record, prototype])
  const result = projection.projectOriginalEntity(record, prototype, {
    mapName: 'OwnedItemParent',
    prototype: record.storage === 'prototype',
    resolveArt: rawId => ({
      type: 'Item',
      rawId,
      artIdentityVersion: 1,
      resourcePath: 'Original/owned/coins',
      stage: 'North',
      frame: 0,
    }),
  })
  assert.equal(JSON.stringify([record, prototype]), before, 'projection leaves the parsed source records unchanged')
  return result
}
function item(result: ReturnType<typeof project>) {
  return result.document.Item!
}
function effective(result: ReturnType<typeof project>) {
  return result.provenance.effectiveFields as Record<string, unknown>
}

test('every canonical item family preserves an explicit native NULL parent pointer as runtime null', () => {
  for (let typeId = 5; typeId <= 14; typeId++) {
    const native = record(typeId, 9000 + typeId, 'prototype', { ITEM_PARENT: null }),
      result = project(native)
    assert.equal(native.type, ITEM_TYPES[typeId - 5])
    assert.equal(native.fields.ITEM_PARENT, null)
    assert.equal(native.fieldSpans.ITEM_PARENT!.presence, 0)
    assert.equal(native.fieldSpans.ITEM_PARENT!.length, 1)
    assert.equal(Object.hasOwn(item(result), 'parent'), true)
    assert.equal(item(result).parent, null)
    assert.equal(effective(result).ITEM_PARENT, null)
  }
})

test('an encoded ObjectID kind null stays distinct in provenance while projecting the same explicit null parent', () => {
  const nullId = oid('null'),
    native = record(8, 9076, 'prototype', { ITEM_PARENT: nullId }),
    result = project(native)
  assert.equal((native.fields.ITEM_PARENT as typeof nullId).kind, 'null')
  assert.equal(native.fieldSpans.ITEM_PARENT!.presence, 1)
  assert.equal(native.fieldSpans.ITEM_PARENT!.length, 25)
  assert.deepEqual(effective(result).ITEM_PARENT, nullId)
  assert.equal(Object.hasOwn(item(result), 'parent'), true)
  assert.equal(item(result).parent, null)
})

test('a sparse instance with no ITEM_PARENT override inherits the actual prototype null', () => {
  const prototype = record(8, 9076, 'prototype', { ITEM_PARENT: null, CURRENT_AID: 0x60000003 })
  const native = record(8, 9076, 'mobile', { LOCATION: { kind: 'int64', low: 193, high: 129 } }),
    result = project(native, prototype)
  assert.equal(Object.hasOwn(native.fields, 'ITEM_PARENT'), false)
  assert.equal(Object.hasOwn(native.fieldSpans, 'ITEM_PARENT'), false)
  assert.equal(effective(result).ITEM_PARENT, null)
  assert.equal(item(result).parent, null)
  assert.equal(Object.hasOwn(item(result), 'parent'), true)
  assert.equal((result.document.Visual!.classes as Record<string, Record<string, unknown>>).current!.rawId, 0x60000003)
})

test('nonnull native GUID parents remain unresolved until the region ownership join', () => {
  const parent = oid('guid', OWNER_GUID),
    prototype = record(8, 9076, 'prototype', { ITEM_PARENT: null, CURRENT_AID: 0x60000003 })
  for (const native of [
    record(8, 9076, 'prototype', { ITEM_PARENT: parent }),
    record(8, 9076, 'mobile', { LOCATION: { kind: 'int64', low: 193, high: 129 }, ITEM_PARENT: parent }),
  ]) {
    const result = project(native, native.storage === 'prototype' ? native : prototype)
    assert.equal((native.fields.ITEM_PARENT as typeof parent).kind, 'guid')
    assert.deepEqual(effective(result).ITEM_PARENT, parent)
    assert.equal(
      Object.hasOwn(item(result), 'parent'),
      false,
      'a GUID alone never grants a runtime owner path or null fallback',
    )
  }
})
