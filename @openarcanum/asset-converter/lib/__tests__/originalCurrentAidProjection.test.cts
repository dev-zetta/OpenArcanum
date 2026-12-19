// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored version119 binary records and MES/missing-art fixtures.
// These tests use the actual original-format projection and ART resolvers.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const objects =
  require('@openarcanum/original-formats/maps/OriginalObject') as typeof import('@openarcanum/original-formats/maps/OriginalObject')
const projection = require(
  process.env.ORIGINAL_ENTITY_PROJECTION_TEST_MODULE || '@openarcanum/original-formats/maps/OriginalEntityProjection',
) as typeof import('@openarcanum/original-formats/maps/OriginalEntityProjection')
const { resolveOriginalVisualArt: resolve } =
  require('@openarcanum/original-formats/art/OriginalVisualArt') as typeof import('@openarcanum/original-formats/art/OriginalVisualArt')
type Native = import('@openarcanum/original-formats/maps/OriginalObject').OriginalObjectRecord
type Field = import('@openarcanum/original-formats/maps/OriginalObject').OriginalFieldValue
const GUID = '11111111-2222-4333-8444-555555555555'
function oid(kind: 'prototype' | 'blocked' | 'guid', value: number | string = 0) {
  const bytes = Buffer.alloc(24)
  bytes.writeInt16LE(kind === 'prototype' ? 1 : kind === 'blocked' ? -1 : 2)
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
function record(
  typeId: number,
  prototype: number,
  storage: 'prototype' | 'mobile',
  values: Record<string, Field>,
): Native {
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
  const sourceEntry = `owned/current-aid/${prototype}.${storage === 'prototype' ? 'pro' : 'mob'}`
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
  return objects.parseOriginalObject(objects.encodeOriginalObject(input), { storage, sourceEntry })
}
function options(): import('@openarcanum/original-formats/art/OriginalVisualArt').OriginalVisualArtOptions {
  const mes = new Map<string, Map<number, string>>([
    ['art/wall/structure.mes', new Map([[0, 'Int0 Ext2 tile roof']])],
    [
      'art/wall/wallname.mes',
      new Map([
        [0, 'Int5'],
        [7, 'Ext7'],
      ]),
    ],
    [
      'art/portal/portal.mes',
      new Map([
        [0, 'door.art'],
        [1001, 'window.art'],
      ]),
    ],
    ['art/scenery/scenery.mes', new Map([[0, 'scenery.art']])],
    ['art/container/container.mes', new Map([[0, 'container.art']])],
    ['art/item/item_ground.mes', new Map([[0, 'item.art']])],
    ['art/light/light.mes', new Map([[0, 'light']])],
    ['art/roof/roofname.mes', new Map([[0, 'roof']])],
    ['art/unique_npc/unique_npc.mes', new Map(Array.from({ length: 40 }, (_, i) => [i, `un${i}`]))],
  ])
  const missingArt = Buffer.alloc(332)
  missingArt.writeInt32LE(123)
  return { mes, missingArt, monsterNames: Array.from({ length: 32 }, (_, i) => `sp${i}`) }
}
function current(projected: ReturnType<typeof projection.projectOriginalEntity>): Record<string, unknown> {
  return (projected.document.Visual!.classes as Record<string, Record<string, unknown>>).current!
}
function prototypeProjection(rawId: number, typeId = 15, prototype = 16086) {
  const native = record(typeId, prototype, 'prototype', { CURRENT_AID: rawId | 0 }),
    context = options(),
    resolved = resolve(rawId, context),
    before = JSON.stringify(native)
  const projected = projection.projectOriginalEntity(native, native, {
    mapName: 'OwnedCurrentAid',
    prototype: true,
    resolveArt: raw => resolve(raw, context).visual,
  })
  assert.equal(JSON.stringify(native), before, 'projection does not alter the parsed source record')
  return { native, resolved, projected, visual: current(projected) }
}
function unchangedDynamic(row: ReturnType<typeof prototypeProjection>, rawId: number, expectedType: string) {
  const { rawId: retained, ...selectors } = row.visual
  assert.equal(typeof retained, 'number')
  assert.equal(retained, rawId)
  assert.equal(row.visual.type, expectedType)
  assert.deepEqual(selectors, row.resolved.visual, 'adding raw identity preserves every normalized render selector')
  assert.equal(
    Object.hasOwn(row.resolved.visual, 'rawId'),
    false,
    'the actual dynamic resolver still emits its existing visual vocabulary',
  )
  assert.equal(Object.hasOwn(row.visual, 'resourcePath'), false, 'raw identity does not pin an animation resource path')
  assert.equal(row.visual.animation, row.resolved.visual.animation)
  assert.equal((row.projected.provenance.artFields as Record<string, number>).CURRENT_AID, rawId)
  assert.equal((row.projected.provenance.effectiveFields as Record<string, unknown>).CURRENT_AID, rawId | 0)
}

test('actual Critter resolver retains selected PC16086 CURRENT_AID0x28002000 without changing dynamic paths', () => {
  const rawId = 0x28002000,
    row = prototypeProjection(rawId)
  unchangedDynamic(row, rawId, 'Critter')
  assert.equal(row.resolved.sourceEntry, 'art/critter/hmm/hmmuwxaa.ART')
  assert.equal(row.resolved.resourcePath, 'Critter/Human/Male/Underwear/None/Unarmed/Stand')
  assert.equal(row.visual.animation, 'Stand')
  assert.equal(row.visual.stage, 'South')
})

test('actual UniqueNpc resolver preserves the unsigned current word from a signed native field', () => {
  const rawId = 0xd0302000,
    row = prototypeProjection(rawId, 16, 17190)
  unchangedDynamic(row, rawId, 'UniqueNpc')
  assert.equal(row.native.fields.CURRENT_AID, rawId | 0)
  assert.equal(row.resolved.sourceEntry, 'art/unique_npc/un3/un3xaa.ART')
  assert.equal(row.resolved.resourcePath, 'UniqueNpc/GnomeVillager/None/Unarmed/Stand')
})

test('actual Monster resolver retains current identity independently of normalized animation selectors', () => {
  const rawId = 0xc0002000,
    row = prototypeProjection(rawId, 16, 17191)
  unchangedDynamic(row, rawId, 'Monster')
  assert.equal(row.resolved.sourceEntry, 'art/monster/sp0/sp0uwxaa.ART')
  assert.equal(row.visual.animation, 'Stand')
  assert.equal(row.visual.stage, 'South')
})

test('existing static resolver current raw IDs and full visual descriptors remain unchanged for every supported family', () => {
  for (const rawId of [0x10000000, 0x30000400, 0x40000000, 0x60000000, 0x70000000, 0x90000000, 0xa0000000]) {
    const row = prototypeProjection(rawId, 16, 17192)
    assert.equal(row.resolved.visual.rawId, rawId)
    assert.deepEqual(row.visual, row.resolved.visual, 'the existing static descriptor is preserved')
    assert.equal(typeof row.visual.rawId, 'number')
  }
})

test('CURRENT_AID stays distinct from normal AID and its inherited versus explicit-zero field semantics', () => {
  const normal = 0x28002000,
    currentAid = (normal | (7 << 6)) >>> 0,
    context = options()
  const prototype = record(15, 16086, 'prototype', { CURRENT_AID: currentAid, AID: normal })
  const mobile = record(15, 16086, 'mobile', { LOCATION: { kind: 'int64', low: 4, high: 5 } }),
    calls: number[] = []
  const result = projection.projectOriginalEntity(mobile, prototype, {
    mapName: 'OwnedCurrentAid',
    resolveArt: raw => {
      calls.push(raw)
      return resolve(raw, context).visual
    },
  })
  assert.equal(
    Object.hasOwn(mobile.fields, 'CURRENT_AID'),
    false,
    'absent instance field inherits the actual current word',
  )
  assert.equal(current(result).rawId, currentAid)
  assert.deepEqual(calls, [currentAid])
  assert.equal((result.provenance.artFields as Record<string, number>).CURRENT_AID, currentAid)
  assert.equal((result.provenance.artFields as Record<string, number>).AID, normal)
  assert.equal(
    current(result).animation,
    resolve(currentAid, context).visual.animation,
    'normal AID never supplies the current animation',
  )
  const zero = record(15, 16086, 'mobile', { LOCATION: { kind: 'int64', low: 4, high: 5 }, CURRENT_AID: 0 }),
    zeroCalls: number[] = []
  assert.throws(
    () =>
      projection.projectOriginalEntity(zero, prototype, {
        mapName: 'OwnedCurrentAid',
        resolveArt: raw => {
          zeroCalls.push(raw)
          return resolve(raw, context).visual
        },
      }),
    /Unsupported family 0/,
  )
  assert.deepEqual(zeroCalls, [0], 'explicit zero is resolved as zero and never replaced by inherited/normal AID')
})
