// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const writer = require(
  process.env.ORIGINAL_REGION_WRITER_TEST_MODULE || '../../dist/src/maps/OriginalRegionWriter.cjs',
) as typeof import('../src/maps/OriginalRegionWriter.cjs')
const objects = require(
  process.env.ORIGINAL_OBJECT_TEST_MODULE || '../../dist/src/maps/OriginalObject.cjs',
) as typeof import('../src/maps/OriginalObject.cjs')
const maps = require(
  process.env.ORIGINAL_MAP_TEST_MODULE || '../../dist/src/maps/OriginalMap.cjs',
) as typeof import('../src/maps/OriginalMap.cjs')
const ground = require(
  process.env.ORIGINAL_GROUND_ART_TEST_MODULE || '../../dist/src/maps/OriginalGroundArt.cjs',
) as typeof import('../src/maps/OriginalGroundArt.cjs')
import type {
  OriginalObjectRecord,
  OriginalFieldValue,
  OriginalObjectId,
  OriginalSparseArray,
} from '../src/maps/OriginalObject.cjs'
import type { OriginalRegionOptions, OriginalNativeAggregateRegionOptions } from '../src/maps/OriginalRegionWriter.cjs'

const MAP = 'Owned rectangular map',
  PREFIX = `Owned/maps/${MAP}/`,
  OWNER = '11111111-2222-4333-8444-555555555555',
  ITEM = '66666666-7777-4888-8999-AAAAAAAAAAAA'
function objectId(kind: 'prototype' | 'blocked' | 'null' | 'guid', value?: string | number): OriginalObjectId {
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
function object(
  typeId: number,
  prototype: number,
  storage: 'prototype' | 'mobile' | 'static',
  fields: Record<string, OriginalFieldValue>,
  guid = OWNER,
): { record: OriginalObjectRecord; bytes: Buffer; sourceEntry: string } {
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
    prototypeId: storage === 'prototype' ? objectId('blocked') : objectId('prototype', prototype),
    serializedId:
      storage === 'prototype'
        ? objectId('prototype', prototype)
        : storage === 'static'
          ? objectId('null')
          : objectId('guid', guid),
    fieldCount: storage === 'prototype' ? null : Object.keys(all).length,
    sections,
    fields: all,
    fieldSpans: {},
  }
  const bytes = objects.encodeOriginalObject(raw)
  return { record: objects.parseOriginalObject(bytes, { storage, sourceEntry }), bytes, sourceEntry }
}
const location = (runtimeX: number, runtimeY: number) => ({ kind: 'int64' as const, low: runtimeY, high: runtimeX })
function tile(changes: Partial<import('../src/maps/OriginalGroundArt.cjs').OriginalTileArtFields> = {}): number {
  return ground.encodeOriginalGroundArtId({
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
    ...changes,
  })
}
function facade(walkable: number): number {
  return ground.encodeOriginalGroundArtId({
    type: 11,
    number: 0,
    outdoor: 1,
    flippable: 1,
    tile: 0,
    frame: 3,
    walkable,
  })
}
function u32(values: readonly number[], signed = false): Buffer {
  const bytes = Buffer.alloc(values.length * 4)
  values.forEach((value, index) =>
    signed ? bytes.writeInt32LE(value, index * 4) : bytes.writeUInt32LE(value, index * 4),
  )
  return bytes
}
function sector(runtimeX = 2, runtimeY = 4): { sourceEntry: string; bytes: Buffer } {
  const light = Buffer.alloc(48)
  light.writeUInt32LE(0x1234)
  light.writeUInt32LE(2, 4)
  light.writeUInt32LE(runtimeY * 64 + 9, 8)
  light.writeUInt32LE(runtimeX * 64 + 7, 12)
  light.writeInt32LE(-3, 16)
  light.writeInt32LE(4, 20)
  light.writeUInt32LE(0x1020304, 24)
  light.writeUInt32LE(0x80000000, 28)
  light.set([11, 22, 33, 44], 32)
  light.writeUInt32LE(0x334455, 36)
  light.writeInt32LE(2, 40)
  light.writeUInt32LE(0xaabbccdd, 44)
  const cells = Array.from({ length: 4096 }, () => tile())
  cells[1 * 64 + 2] = tile({ palette: 2, opaque: 3 })
  cells[2 * 64 + 1] = tile({ base: 1, transition: 1 })
  cells[5 * 64 + 6] = facade(0)
  cells[6 * 64 + 5] = facade(1)
  const roofs = Array.from({ length: 256 }, () => 0xffffffff)
  roofs[2 * 16 + 1] = (0xa0000000 | (3 << 14) | 0x2000) >>> 0
  const blocks = Array.from({ length: 128 }, () => 0)
  blocks[2] = 4 // original local y=1,x=2, ordinal66.
  const scenery = object(3, 4001, 'static', {
    LOCATION: location(11, 12),
    CURRENT_AID: 0x40000000,
    FLAGS: 0x400,
    OFFSET_X: 4,
    OFFSET_Y: -5,
  })
  return {
    sourceEntry: `${PREFIX}${(BigInt(runtimeY) + (BigInt(runtimeX) << 26n)).toString()}.sec`,
    bytes: Buffer.concat([
      u32([1]),
      light,
      u32(cells),
      u32([0]),
      u32(roofs),
      u32([0xaa0004]),
      u32([1, 1, 4 * 64 + 3, 2, 0x04030201, 42, 0]),
      u32([9, 5, 7]),
      u32([1, -2, 3], true),
      u32([4]),
      u32([5, 6], true),
      u32(blocks),
      scenery.bytes,
      u32([1]),
    ]),
  }
}
function fixture(): OriginalRegionOptions {
  const properties = Buffer.alloc(24)
  properties.writeInt32LE(2)
  properties.writeUInt32LE(0xaabbccdd, 4)
  properties.writeBigInt64LE(320n, 8)
  properties.writeBigInt64LE(192n, 16)
  return {
    sourceProfile: 'owned-writer-test',
    mapName: MAP,
    registry: maps.parseOriginalMapList(`{5000}{${MAP},2,1,Type:START_MAP}`, 'Owned/Rules/MapList.mes'),
    propertiesSource: { sourceEntry: `${PREFIX}map.prp`, bytes: properties },
    sectorSources: [sector()],
    mobileSources: [],
    expectedMobileEntries: [],
    prototypes: new Map([
      [4001, object(3, 4001, 'prototype', { CURRENT_AID: 0x40000000, SCENERY_RESPAWN_DELAY: 7 }).record],
    ]),
    loadedSectorRegion: { x: 2, y: 4, width: 1, height: 1 },
    startLocation: [138, 266],
    tileNames: ground.parseOriginalTileNames('{0}{aaa/n 0}{1}{blk/b 0}'),
    facadeNames: ground.parseOriginalFacadeNames('{0}{OwnedFacade}'),
    resolveArt: rawId => {
      const type = rawId >>> 28 === 10 ? 'Roof' : rawId >>> 28 === 8 ? 'Light' : 'Scenery',
        name = type.toLowerCase()
      return {
        sourceEntry: `art/${name}/owned-${name}.art`,
        resourcePath: `Original/${name}/owned-${name}`,
        visual: {
          type,
          artIdentityVersion: 1,
          resourcePath: `Original/${name}/owned-${name}`,
          stage: 'North',
          frame: rawId >>> 28 === 10 ? (rawId >>> 14) & 31 : 0,
        },
        provenance: { ownedFixture: true, rawId },
      }
    },
  }
}
function document(output: ReturnType<typeof writer.prepareOriginalRegion>, name: string): Record<string, any> {
  return JSON.parse(output.files.get(name)!.toString())
}

test('writer preserves rectangular PRP dimensions, original tile rows, source block causes and source spans', () => {
  const options = fixture(),
    before = options.sectorSources[0].bytes.slice(),
    output = writer.prepareOriginalRegion(options),
    map = document(output, `${MAP}/Map.json`),
    data = document(output, `${MAP}/Sector/2/4/Sector.json`)
  assert.deepEqual(map, {
    width: 5,
    height: 3,
    startLocation: [138, 266],
    loadedSectorRegion: { x: 2, y: 4, width: 1, height: 1 },
    nonSpatialEntities: [],
  })
  assert.equal(data.tiles[1][2].originalArtId, tile({ palette: 2, opaque: 3 }))
  assert.equal(data.tiles[1][2].palette, 2)
  assert.equal(data.tiles[1][2].blocked, true)
  assert.equal(data.tiles[1][2].originalBlocking.sectorMask, true)
  assert.equal(data.tiles[1][2].originalBlocking.artBlocked, false)
  assert.equal(data.tiles[2][1].originalBlocking.sectorMask, false)
  assert.equal(data.tiles[2][1].originalBlocking.artCause, 'tile-name-block')
  assert.equal(data.tiles[5][6].type, 'Facade')
  assert.equal(data.tiles[5][6].blocked, true)
  assert.equal(data.tiles[6][5].blocked, false)
  const sourceGround = (
    output.report.ground as { cells: { provenance: { source: { offset: number; ordinal: number } } }[] }[]
  )[0].cells[66].provenance.source
  assert.deepEqual(sourceGround, { entry: options.sectorSources[0].sourceEntry, offset: 52 + 66 * 4, ordinal: 66 })
  assert.equal(output.sectors[0].spans.ground.offset, 52)
  assert.equal(output.sectors[0].spans.ground.length, 4096 * 4)
  assert.deepEqual(options.sectorSources[0].bytes, before)
  assert.deepEqual((output.report.originalMap as { originalStart: number[] }).originalStart, [2, 1])
  assert.equal(output.report.startValidation, 'ground-only; host validates occupancy')
})
test('writer preserves static location/offset/prototype, roof orientation, lights and event evidence', () => {
  const output = writer.prepareOriginalRegion(fixture()),
    data = document(output, `${MAP}/Sector/2/4/Sector.json`),
    entity = output.entities.entities[0]
  assert.equal(entity.document.Base.type, 'Scenery')
  assert.equal(entity.document.Base.prototype, 4001)
  assert.deepEqual(entity.document.Base.location, [139, 268])
  assert.deepEqual(entity.document.Base.offset, [4, -5])
  assert.match(entity.id, /^static-[0-9a-f]{64}$/)
  assert.ok(output.files.has('Prototypes/Scenery/4001.json'))
  assert.equal(entity.document.Scenery.respawnDelay, 7)
  assert.equal(data.roofs[2][1].piece, 3)
  assert.equal(data.roofs[2][1].fill, true)
  assert.equal(data.roofs[1][2], null)
  assert.deepEqual(data.lights[0].location, [135, 265])
  assert.deepEqual(data.lights[0].offset, [-3, 4])
  assert.deepEqual(data.lights[0].rgb, [11, 33, 22])
  assert.equal(data.lights[0].palette, 2)
  const events = (
    output.report.sectorEvents as {
      tileScripts: { x: number; y: number; scriptId: number }[]
      metadata: { aptitudeAdjustment: number }
    }[]
  )[0]
  assert.equal(events.tileScripts[0].x, 3)
  assert.equal(events.tileScripts[0].y, 4)
  assert.equal(events.tileScripts[0].scriptId, 42)
  assert.equal(events.metadata.aptitudeAdjustment, -2)
  assert.ok(output.artRequests.some(row => row.visual.type === 'Facade'))
  assert.ok(output.artRequests.some(row => row.visual.type === 'Roof'))
  assert.ok(output.artRequests.some(row => row.visual.type === 'Light'))
})
test('writer requires exact complete unique source sectors and the original map registry/path', () => {
  const options = fixture(),
    two = { ...options, loadedSectorRegion: { x: 1, y: 4, width: 2, height: 1 }, startLocation: [74, 266] as const }
  assert.throws(
    () => writer.prepareOriginalRegion({ ...options, sectorSources: [] }),
    /requires every exact source sector/,
  )
  assert.throws(
    () => writer.prepareOriginalRegion({ ...two, sectorSources: [sector(1, 4), sector(1, 4)] }),
    /duplicate SEC source/,
  )
  const source = sector(1, 4),
    alias = { ...source, sourceEntry: source.sourceEntry.replace(/(\d+)\.sec$/, '0$1.sec') }
  assert.throws(
    () => writer.prepareOriginalRegion({ ...two, sectorSources: [source, alias] }),
    /identity is outside the declared region or duplicated/,
  )
  assert.throws(
    () =>
      writer.prepareOriginalRegion({
        ...options,
        sectorSources: [{ ...sector(), sourceEntry: sector().sourceEntry.replace(MAP, 'Other map') }],
      }),
    /outside the declared original map/,
  )
  assert.throws(
    () => writer.prepareOriginalRegion({ ...options, sectorSources: [sector(1, 4)] }),
    /outside the declared region/,
  )
  assert.throws(
    () => writer.prepareOriginalRegion({ ...options, registry: maps.parseOriginalMapList('{5000}{Other map,2,1}') }),
    /absent or ambiguous/,
  )
  assert.throws(
    () =>
      writer.prepareOriginalRegion({
        ...options,
        propertiesSource: { ...options.propertiesSource, sourceEntry: 'Owned/maps/Alias/map.prp' },
      }),
    /PRP path does not match/,
  )
  assert.throws(
    () => writer.prepareOriginalRegion({ ...options, loadedSectorRegion: { x: 3, y: 4, width: 1, height: 1 } }),
    /invalid loaded sector rectangle/,
  )
})
test('writer rejects starts outside geometry and each real ground blocking cause after axis conversion', () => {
  const options = fixture()
  for (const startLocation of [
    [127, 266],
    [138, 320],
    [128.5, 266],
  ])
    assert.throws(
      () => writer.prepareOriginalRegion({ ...options, startLocation: startLocation as [number, number] }),
      /start is outside/,
    )
  for (const startLocation of [
    [129, 258],
    [130, 257],
    [133, 262],
  ])
    assert.throws(
      () => writer.prepareOriginalRegion({ ...options, startLocation: startLocation as [number, number] }),
      /lacks clear original ground/,
    )
  assert.doesNotThrow(
    () => writer.prepareOriginalRegion({ ...options, startLocation: [134, 261] }),
    'source walkable Facade remains a clear tile',
  )
})
test('writer emits explicit held inventory outside geometry at its original source path and stored coordinates', () => {
  const options = fixture(),
    itemId = objectId('guid', ITEM),
    inventory: OriginalSparseArray = {
      kind: 'sparse-array',
      elementSize: 24,
      serializedBitsetId: 0,
      mask: [8],
      entries: [{ slot: 3, bytes: objects.encodeOriginalObjectId(itemId).toString('hex'), value: itemId }],
    }
  const owner = object(16, 17001, 'mobile', {
    LOCATION: location(140, 268),
    CURRENT_AID: 0x20000000,
    CRITTER_INVENTORY_NUM: 1,
    CRITTER_INVENTORY_LIST_IDX: inventory,
  })
  const item = object(
    7,
    8001,
    'mobile',
    {
      LOCATION: location(70, 270),
      CURRENT_AID: 0x60000000,
      FLAGS: 0x1000,
      ITEM_PARENT: objectId('guid', OWNER),
      ITEM_INV_LOCATION: 1006,
    },
    ITEM,
  )
  const prototypes = new Map(options.prototypes)
  prototypes.set(17001, object(16, 17001, 'prototype', { CURRENT_AID: 0x20000000 }).record)
  prototypes.set(8001, object(7, 8001, 'prototype', { CURRENT_AID: 0x60000000 }).record)
  const output = writer.prepareOriginalRegion({
      ...options,
      prototypes,
      mobileSources: [item, owner],
      expectedMobileEntries: [owner.sourceEntry, item.sourceEntry],
    }),
    map = document(output, `${MAP}/Map.json`)
  const itemPath = `${MAP}/Sector/1/4/Armor/${ITEM}.json`,
    ownerPath = `${MAP}/Sector/2/4/Npc/${OWNER}.json`
  assert.deepEqual(map.nonSpatialEntities, [itemPath])
  assert.deepEqual(output.entities.nonSpatialEntities, [itemPath])
  assert.equal(output.files.has(`${MAP}/Sector/1/4/Sector.json`), false)
  assert.deepEqual(document(output, itemPath).Base.location, [70, 270])
  assert.equal(document(output, itemPath).Item.parent, ownerPath)
  assert.equal(document(output, itemPath).Item.invLocation, 1006)
  assert.deepEqual(document(output, ownerPath).Critter.inventory, [{ id: itemPath, slot: 3 }])
})
test('writer forwards exact reviewed unlisted item evidence without repairing source inventory or stored fields', () => {
  const options = fixture()
  const owner = object(16, 17001, 'mobile', {
    LOCATION: location(140, 268),
    CURRENT_AID: 0x20000000,
    CRITTER_INVENTORY_NUM: 0,
    CRITTER_INVENTORY_LIST_IDX: null,
  })
  const item = object(
    7,
    8001,
    'mobile',
    {
      LOCATION: location(141, 269),
      CURRENT_AID: 0x60000000,
      FLAGS: 0x1434,
      OFFSET_X: -2,
      OFFSET_Y: -3,
      ITEM_PARENT: objectId('guid', OWNER),
      ITEM_INV_LOCATION: 1006,
    },
    ITEM,
  )
  const prototypes = new Map(options.prototypes)
  prototypes.set(17001, object(16, 17001, 'prototype', { CURRENT_AID: 0x20000000 }).record)
  prototypes.set(8001, object(7, 8001, 'prototype', { CURRENT_AID: 0x60000000 }).record)
  const source = {
    ...options,
    prototypes,
    mobileSources: [item, owner],
    expectedMobileEntries: [owner.sourceEntry, item.sourceEntry],
  }
  const before = source.mobileSources.map(row => Buffer.from(row.bytes))
  assert.throws(() => writer.prepareOriginalRegion(source), /nonreciprocal item ownership/)
  const declaration = { itemId: ITEM, ownerId: OWNER, sourceSha256: item.record.sourceSha256 }
  const output = writer.prepareOriginalRegion({ ...source, reviewedUnlistedItems: [declaration] })
  const itemPath = `${MAP}/Sector/2/4/Armor/${ITEM}.json`,
    ownerPath = `${MAP}/Sector/2/4/Npc/${OWNER}.json`
  assert.deepEqual(document(output, ownerPath).Critter.inventory, [])
  assert.equal(document(output, ownerPath).Critter.inventoryIndex, 0)
  assert.deepEqual(document(output, itemPath).Base.location, [141, 269])
  assert.deepEqual(document(output, itemPath).Base.offset, [-2, -3])
  assert.ok(document(output, itemPath).Base.flags.includes('Inventory'))
  assert.equal(document(output, itemPath).Item.parent, ownerPath)
  assert.equal(document(output, itemPath).Item.invLocation, 1006)
  assert.deepEqual(output.entities.report.reviewedUnlistedItems, [declaration])
  assert.deepEqual(
    source.mobileSources.map(row => row.bytes),
    before,
  )
  assert.throws(
    () =>
      writer.prepareOriginalRegion({
        ...source,
        reviewedUnlistedItems: [{ ...declaration, sourceSha256: '0'.repeat(64) }],
      }),
    /reviewed unlisted inventory source mismatch/,
  )
})
test('writer output is deterministic across source enumeration and fails incomplete mobile census', () => {
  const options = fixture(),
    two = {
      ...options,
      loadedSectorRegion: { x: 1, y: 4, width: 2, height: 1 },
      startLocation: [74, 266] as const,
      sectorSources: [sector(2, 4), sector(1, 4)],
    }
  const first = writer.prepareOriginalRegion(two),
    second = writer.prepareOriginalRegion({ ...two, sectorSources: [...two.sectorSources].reverse() })
  assert.deepEqual([...first.files], [...second.files])
  assert.deepEqual(first.report, second.report)
  assert.deepEqual(first.artRequests, second.artRequests)
  assert.throws(
    () => writer.prepareOriginalRegion({ ...options, expectedMobileEntries: [`${PREFIX}missing.mob`] }),
    /incomplete mobile census/,
  )
  assert.throws(
    () =>
      writer.prepareOriginalRegion({
        ...options,
        mobileSources: [{ sourceEntry: 'Owned/maps/Other map/bad.mob', bytes: Buffer.alloc(0) }],
      }),
    /MOB source is outside/,
  )
})
test('editor and native writer entry points reject mixed supplier profiles without changing the editor default', () => {
  const options = fixture(),
    aggregateSource = { sourceEntry: 'Owned/maps/native-stream', bytes: Buffer.alloc(16) }
  assert.throws(
    () => writer.prepareOriginalRegion({ ...options, aggregateSource } as OriginalRegionOptions),
    /cannot be mixed/,
  )
  const { mobileSources: _mobiles, expectedMobileEntries: _expected, includeGroundCensus: _census, ...common } = options
  const native: OriginalNativeAggregateRegionOptions = { ...common, aggregateSource }
  for (const forbidden of [{ mobileSources: [] }, { expectedMobileEntries: undefined }, { includeGroundCensus: false }])
    assert.throws(() => writer.prepareOriginalNativeAggregateRegion({ ...native, ...forbidden }), /cannot be mixed/)
  const before = writer.prepareOriginalRegion(options),
    explicit = writer.prepareOriginalRegion({ ...options, includeGroundCensus: false })
  assert.deepEqual([...before.files], [...explicit.files])
  assert.deepEqual(before.report, explicit.report)
  assert.equal(before.groundCensus === undefined, true)
  assert.equal(before.files.has(`${MAP}/OriginalGroundCensus.json`), false)
})
