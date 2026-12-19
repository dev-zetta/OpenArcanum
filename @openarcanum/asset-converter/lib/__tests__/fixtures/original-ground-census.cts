// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored byte sources; importing this file registers no tests.
const writer = require(
  process.env.ORIGINAL_REGION_WRITER_TEST_MODULE || '../../../dist/src/maps/OriginalRegionWriter.cjs',
) as typeof import('../../src/maps/OriginalRegionWriter.cjs')
const objects = require(
  process.env.ORIGINAL_OBJECT_TEST_MODULE || '../../../dist/src/maps/OriginalObject.cjs',
) as typeof import('../../src/maps/OriginalObject.cjs')
const maps = require(
  process.env.ORIGINAL_MAP_TEST_MODULE || '../../../dist/src/maps/OriginalMap.cjs',
) as typeof import('../../src/maps/OriginalMap.cjs')
const ground = require(
  process.env.ORIGINAL_GROUND_ART_TEST_MODULE || '../../../dist/src/maps/OriginalGroundArt.cjs',
) as typeof import('../../src/maps/OriginalGroundArt.cjs')
import type {
  OriginalObjectRecord,
  OriginalFieldValue,
  OriginalObjectId,
  OriginalSparseArray,
} from '../../src/maps/OriginalObject.cjs'
import type { OriginalRegionOptions } from '../../src/maps/OriginalRegionWriter.cjs'

const MAP = 'Owned complete census',
  PREFIX = `Owned/maps/${MAP}/`
const OWNER = '11111111-2222-4333-8444-555555555555',
  HELD = '66666666-7777-4888-8999-AAAAAAAAAAAA'
const OFF = 'BBBBBBBB-CCCC-4DDD-8EEE-FFFFFFFFFFFF',
  OUTSIDE = '12345678-1234-4567-89AB-123456789ABC'
function id(kind: 'prototype' | 'blocked' | 'null' | 'guid', value?: string | number): OriginalObjectId {
  const bytes = Buffer.alloc(24)
  bytes.writeInt16LE(kind === 'prototype' ? 1 : kind === 'blocked' ? -1 : kind === 'guid' ? 2 : 0)
  if (kind === 'prototype') bytes.writeUInt32LE(value as number, 8)
  if (kind === 'guid') {
    const parts = (value as string).split('-')
    bytes.writeUInt32LE(parseInt(parts[0], 16), 8)
    bytes.writeUInt16LE(parseInt(parts[1], 16), 12)
    bytes.writeUInt16LE(parseInt(parts[2], 16), 14)
    Buffer.from(parts[3] + parts[4], 'hex').copy(bytes, 16)
  }
  return objects.decodeOriginalObjectId(bytes)
}
function record(
  typeId: number,
  prototype: number,
  storage: 'prototype' | 'mobile' | 'static',
  fields: Record<string, OriginalFieldValue>,
  guid = OWNER,
) {
  const schema = objects.ORIGINAL_OBJECT_SCHEMAS[typeId],
    all: Record<string, OriginalFieldValue> = {}
  if (storage === 'prototype')
    for (const section of schema.sections)
      for (const field of section.fields) all[field.name] = field.storage === 'i' ? 0 : null
  Object.assign(all, fields)
  const sections = schema.sections.map(section => {
    const mask = Array.from({ length: Math.ceil(section.fields.length / 32) }, () => 0)
    section.fields.forEach((field, bit) => {
      if (Object.hasOwn(all, field.name)) mask[bit >>> 5] = (mask[bit >>> 5] | (1 << (bit & 31))) >>> 0
    })
    return { name: section.name, mask, source: { offset: 0, length: 0 } }
  })
  const sourceEntry = storage === 'prototype' ? `Owned/proto/${prototype}.pro` : `${PREFIX}${guid}.mob`
  const raw: OriginalObjectRecord = {
    format: 'openarcanum-original-object',
    storage,
    version: 119,
    sourceEntry,
    sourceSha256: '',
    source: { offset: 0, length: 0 },
    prototype,
    type: schema.name,
    typeId,
    prototypeId: storage === 'prototype' ? id('blocked') : id('prototype', prototype),
    serializedId:
      storage === 'prototype' ? id('prototype', prototype) : storage === 'static' ? id('null') : id('guid', guid),
    fieldCount: storage === 'prototype' ? null : Object.keys(all).length,
    sections,
    fields: all,
    fieldSpans: {},
  }
  const bytes = objects.encodeOriginalObject(raw)
  return { sourceEntry, bytes, record: objects.parseOriginalObject(bytes, { storage, sourceEntry }) }
}
const location = (x: number, y: number) => ({ kind: 'int64' as const, low: y, high: x })
function words(values: readonly number[]): Buffer {
  const b = Buffer.alloc(values.length * 4)
  values.forEach((n, i) => b.writeUInt32LE(n, i * 4))
  return b
}
const art = (rawId: number) => ({
  type: rawId >>> 28 === 7 ? 'Container' : 'Item',
  artIdentityVersion: 1,
  resourcePath: rawId >>> 28 === 7 ? 'Original/container/owned' : 'Original/item/owned',
  rawId,
  stage: 'North',
  frame: 0,
})
function createOriginalGroundCensusFixture(withUnlisted = false) {
  const prototypes = [
    record(2, 3043, 'prototype', { CURRENT_AID: 0x70000000 }),
    record(14, 14001, 'prototype', { CURRENT_AID: 0x60000000 }),
    record(9, 9001, 'prototype', { CURRENT_AID: 0x60000000 }),
  ]
  // Interleaved types, identical Container prototype/location and excluded
  // flags make a type-directory or visibility-filtered census observably wrong.
  const statics = [
    record(2, 3043, 'static', { LOCATION: location(1, 1) }),
    record(14, 14001, 'static', { LOCATION: location(2, 1), FLAGS: 1 }),
    record(2, 3043, 'static', { LOCATION: location(1, 1), FLAGS: 2 }),
  ]
  const tileAid = ground.encodeOriginalGroundArtId({
    type: 0,
    base: 0,
    transition: 0,
    points: 15,
    random: 0,
    outdoor: 1,
    flippableBase: 1,
    flippableTransition: 1,
    palette: 0,
    opaque: 0,
    flip: 0,
  })
  const sectorSources = [
    {
      sourceEntry: `${PREFIX}${(4n + (2n << 26n)).toString()}.sec`,
      bytes: Buffer.concat([
        words([0]),
        words(Array.from({ length: 4096 }, () => tileAid)),
        words([1, 0xaa0000]),
        ...statics.map(row => row.bytes),
        words([statics.length]),
      ]),
    },
  ]
  const heldId = id('guid', HELD),
    inventory: OriginalSparseArray = {
      kind: 'sparse-array',
      elementSize: 24,
      serializedBitsetId: 0,
      mask: [128],
      entries: [{ slot: 7, bytes: objects.encodeOriginalObjectId(heldId).toString('hex'), value: heldId }],
    }
  const mobiles = [
    record(2, 3043, 'mobile', {
      LOCATION: location(131, 260),
      CONTAINER_INVENTORY_NUM: 1,
      CONTAINER_INVENTORY_LIST_IDX: inventory,
    }),
    record(
      14,
      14001,
      'mobile',
      { LOCATION: location(70, 271), FLAGS: 0x1000, ITEM_PARENT: id('guid', OWNER), ITEM_INV_LOCATION: 5 },
      HELD,
    ),
    record(9, 9001, 'mobile', { LOCATION: location(130, 258), FLAGS: 2 }, OFF),
    record(14, 14001, 'mobile', { LOCATION: location(71, 270) }, OUTSIDE),
  ]
  let reviewedUnlistedItems: readonly { itemId: string; ownerId: string; sourceSha256: string }[] | undefined
  if (withUnlisted) {
    const insideId = '11111111-0000-4000-8000-000000000001',
      outsideOwnerId = '11111111-0000-4000-8000-000000000002',
      outsideItemId = '11111111-0000-4000-8000-000000000003'
    const inside = record(
      14,
      14001,
      'mobile',
      { LOCATION: location(132, 261), FLAGS: 0x1000, ITEM_PARENT: id('guid', OWNER), ITEM_INV_LOCATION: 6 },
      insideId,
    )
    const outsideOwner = record(
      2,
      3043,
      'mobile',
      { LOCATION: location(71, 272), CONTAINER_INVENTORY_NUM: 0, CONTAINER_INVENTORY_LIST_IDX: null },
      outsideOwnerId,
    )
    const outsideItem = record(
      14,
      14001,
      'mobile',
      { LOCATION: location(72, 272), FLAGS: 0x1000, ITEM_PARENT: id('guid', outsideOwnerId), ITEM_INV_LOCATION: 1 },
      outsideItemId,
    )
    mobiles.push(inside, outsideOwner, outsideItem)
    reviewedUnlistedItems = [
      { itemId: insideId, ownerId: OWNER, sourceSha256: inside.record.sourceSha256 },
      { itemId: outsideItemId, ownerId: outsideOwnerId, sourceSha256: outsideItem.record.sourceSha256 },
    ]
  }
  const mobileSources = mobiles.map(({ sourceEntry, bytes }) => ({ sourceEntry, bytes })),
    expectedMobileEntries = mobileSources.map(row => row.sourceEntry)
  const properties = Buffer.alloc(24)
  properties.writeBigInt64LE(384n, 8)
  properties.writeBigInt64LE(384n, 16)
  const options: OriginalRegionOptions = {
    sourceProfile: 'owned-ground-census',
    mapName: MAP,
    registry: maps.parseOriginalMapList(`{5000}{${MAP},2,1,Type:START_MAP}`, 'Owned/Rules/MapList.mes'),
    propertiesSource: { sourceEntry: `${PREFIX}map.prp`, bytes: properties },
    sectorSources,
    mobileSources,
    expectedMobileEntries,
    prototypes: new Map(prototypes.map(row => [row.record.prototype, row.record])),
    loadedSectorRegion: { x: 2, y: 4, width: 1, height: 1 },
    startLocation: [130, 258],
    tileNames: ground.parseOriginalTileNames('{0}{aaa/n 0}'),
    facadeNames: ground.parseOriginalFacadeNames('{0}{OwnedFacade}'),
    resolveArt: rawId => ({
      sourceEntry: `art/owned/${rawId}.ART`,
      resourcePath: `Original/owned/${rawId}`,
      visual: art(rawId),
      provenance: { owned: true },
    }),
    ...(reviewedUnlistedItems ? { reviewedUnlistedItems } : {}),
  }
  const output = writer.prepareOriginalRegion({ ...options, includeGroundCensus: true }),
    census = output.groundCensus!
  const projectedDocuments = new Map(
    output.entities.entities.map(row => [row.relativePath, JSON.parse(output.files.get(row.relativePath)!.toString())]),
  )
  const bundle = {
    sectorSources,
    mobileSources,
    expectedMobileEntries,
    prototypeSources: prototypes.map(({ sourceEntry, bytes }) => ({ sourceEntry, bytes })),
    resolveArt: art,
    projectedDocuments,
  }
  return { options, output, census, bundle }
}
export interface OwnedOriginalGroundCensusFixtures {
  createOriginalGroundCensusFixture: typeof createOriginalGroundCensusFixture
  MAP: typeof MAP
  PREFIX: typeof PREFIX
  OWNER: typeof OWNER
  HELD: typeof HELD
  OFF: typeof OFF
  OUTSIDE: typeof OUTSIDE
}
module.exports = { createOriginalGroundCensusFixture, MAP, PREFIX, OWNER, HELD, OFF, OUTSIDE }
