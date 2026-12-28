const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const projection = require(
  process.env.ORIGINAL_ENTITY_PROJECTION_TEST_MODULE || '../../dist/src/maps/OriginalEntityProjection.cjs',
) as typeof import('../src/maps/OriginalEntityProjection.cjs')
const objects = require(
  process.env.ORIGINAL_OBJECT_TEST_MODULE || '../../dist/src/maps/OriginalObject.cjs',
) as typeof import('../src/maps/OriginalObject.cjs')
import type {
  OriginalObjectRecord,
  OriginalFieldValue,
  OriginalObjectId,
  OriginalSparseArray,
} from '../src/maps/OriginalObject.cjs'

const OWNER = '11111111-2222-4333-8444-555555555555',
  ITEM = '66666666-7777-4888-8999-AAAAAAAAAAAA'
function id(kind: 'prototype' | 'blocked' | 'null' | 'guid', value?: number | string): OriginalObjectId {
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
function sparse(size: number, entries: { slot: number; value: string | OriginalObjectId }[]): OriginalSparseArray {
  const mask: number[] = []
  for (const row of entries) {
    while (mask.length <= row.slot >>> 5) mask.push(0)
    mask[row.slot >>> 5] = (mask[row.slot >>> 5] | (1 << (row.slot & 31))) >>> 0
  }
  return {
    kind: 'sparse-array',
    elementSize: size,
    serializedBitsetId: 7,
    mask,
    entries: entries.map(row => ({
      ...row,
      bytes: typeof row.value === 'string' ? row.value : objects.encodeOriginalObjectId(row.value).toString('hex'),
    })),
  }
}
function record(
  typeId: number,
  prototype: number,
  storage: 'prototype' | 'mobile' | 'static',
  fields: Record<string, OriginalFieldValue>,
  guid = OWNER,
): { record: OriginalObjectRecord; bytes: Buffer; sourceEntry: string } {
  const schema = objects.ORIGINAL_OBJECT_SCHEMAS[typeId],
    allFields: Record<string, OriginalFieldValue> = {}
  if (storage === 'prototype')
    for (const section of schema.sections)
      for (const field of section.fields) allFields[field.name] = field.storage === 'i' ? 0 : null
  Object.assign(allFields, fields)
  const sections = schema.sections.map(section => {
    const mask = Array.from({ length: Math.ceil(section.fields.length / 32) }, () => 0)
    section.fields.forEach((field, bit) => {
      if (Object.hasOwn(allFields, field.name)) mask[bit >>> 5] = (mask[bit >>> 5] | (1 << (bit & 31))) >>> 0
    })
    return { name: section.name, mask, source: { offset: 0, length: 0 } }
  })
  const sourceEntry =
    storage === 'prototype' ? `owned/${prototype}.pro` : `owned/${guid}.${storage === 'static' ? 'sec-record' : 'mob'}`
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
    fieldCount: storage === 'prototype' ? null : Object.keys(allFields).length,
    sections,
    fields: allFields,
    fieldSpans: {},
  }
  const bytes = objects.encodeOriginalObject(raw)
  return { record: objects.parseOriginalObject(bytes, { storage, sourceEntry }), bytes, sourceEntry }
}
const art = (rawId: number) => ({
  type: 'Scenery',
  artIdentityVersion: 1,
  resourcePath: `Original/owned/${rawId}`,
  stage: 'North',
  frame: 0,
})
const location = (x: number, y: number) => ({ kind: 'int64' as const, low: y, high: x })
function fixture(itemLocation: OriginalFieldValue = location(129, 193)) {
  const npcPrototype = record(16, 17001, 'prototype', { CURRENT_AID: 0x20000000, LOCATION: null }),
    armorPrototype = record(7, 8001, 'prototype', { CURRENT_AID: 0x60000000, LOCATION: null })
  const owner = record(16, 17001, 'mobile', {
    LOCATION: location(128, 192),
    FLAGS: 0,
    CRITTER_INVENTORY_NUM: 1,
    CRITTER_INVENTORY_LIST_IDX: sparse(24, [{ slot: 7, value: id('guid', ITEM) }]),
  })
  const item = record(
    7,
    8001,
    'mobile',
    { LOCATION: itemLocation, FLAGS: 0x1000, ITEM_PARENT: id('guid', OWNER), ITEM_INV_LOCATION: 1006 },
    ITEM,
  )
  return {
    npcPrototype,
    armorPrototype,
    owner,
    item,
    prototypes: new Map([
      [17001, npcPrototype.record],
      [8001, armorPrototype.record],
    ]),
    sources: [owner, item].map(row => ({ sourceEntry: row.sourceEntry, bytes: row.bytes })),
  }
}
test('projection resolves own zero/null/empty overrides without mutating original prototypes or guessing art', () => {
  const prototype = record(16, 17001, 'prototype', {
    CURRENT_AID: 0x20000000,
    FLAGS: 2,
    NAME: 123,
    NPC_STANDPOINT_DAY: location(5, 8),
    CRITTER_STAT_BASE_IDX: sparse(4, [{ slot: 0, value: '09000000' }]),
  })
  const mobile = record(16, 17001, 'mobile', {
    LOCATION: location(128, 192),
    FLAGS: 0,
    NAME: 0,
    NPC_STANDPOINT_DAY: null,
    CRITTER_STAT_BASE_IDX: sparse(4, []),
  })
  const before = JSON.stringify(prototype.record),
    calls: number[] = []
  const result = projection.projectOriginalEntity(mobile.record, prototype.record, {
    mapName: 'Owned source',
    resolveArt: raw => {
      calls.push(raw)
      return art(raw)
    },
  })
  assert.deepEqual(result.document.Base.location, [128, 192])
  assert.equal(result.document.Base.nameIndex, 0)
  assert.deepEqual(result.document.Base.flags, [])
  assert.deepEqual(result.document.Npc.standpointDay, [0, 0])
  assert.equal((result.document.Critter.stats as Record<string, unknown>).strength, 0)
  assert.deepEqual(calls, [0x20000000])
  assert.equal(JSON.stringify(prototype.record), before)
  assert.equal((result.provenance.effectiveFields as Record<string, unknown>).NPC_STANDPOINT_DAY, null)
  assert.throws(
    () =>
      projection.projectOriginalEntity(mobile.record, record(16, 17002, 'prototype', {}).record, {
        mapName: 'Owned',
        resolveArt: art,
      }),
    /identity mismatch/,
  )
})
test('flag projection preserves signed high bits and rejects unmodeled set bits', () => {
  assert.deepEqual(projection.projectOriginalFlags('FLAGS', 0x1434), [
    'Flat',
    'SeeThrough',
    'ShootThrough',
    'NoBlock',
    'Inventory',
  ])
  assert.deepEqual(projection.projectOriginalFlags('CRITTER_FLAGS', -0x80000000), ['FatigueLimiting'])
  assert.deepEqual(projection.projectOriginalFlags('SPELL_FLAGS', -0x80000000), ['HardenedHands'])
  assert.deepEqual(projection.projectOriginalFlags('SCENERY_FLAGS', 0x201), ['NoAutoAnimate', 'UnderAll'])
  assert.throws(() => projection.projectOriginalFlags('FLAGS', -0x80000000), /unknown set flag bits/)
})
test('null static identities derive from map, original sector and full ordinal with exact axis conversion', () => {
  const prototype = record(3, 4001, 'prototype', { CURRENT_AID: 0x10000000 }),
    object = record(3, 4001, 'static', { LOCATION: location(255, 130) })
  const context = { sector: { x: 3, y: 2 }, ordinal: 83 },
    options = { mapName: 'Original map', resolveArt: art, staticContext: context }
  const result = projection.projectOriginalEntity(object.record, prototype.record, options)
  assert.deepEqual(result.document.Base.location, [191, 194])
  assert.match(result.id, /^static-[0-9a-f]{64}$/)
  assert.equal(
    result.id,
    projection.originalEntityId(structuredClone(object.record), 'Original map', structuredClone(context)),
  )
  assert.notEqual(result.id, projection.originalEntityId(object.record, 'Original map', { ...context, ordinal: 85 }))
  assert.notEqual(result.id, projection.originalEntityId(object.record, 'Other map', context))
  assert.equal(result.relativePath, `Original map/Sector/2/3/Scenery/${result.id}.json`)
})
test('complete census precedes regional selection and retains every parse failure', () => {
  const f = fixture(),
    sources = [
      ...f.sources,
      { sourceEntry: 'owned/unloaded.mob', bytes: Buffer.from('invalid') },
      { sourceEntry: 'owned/also-unloaded.mob', bytes: Buffer.alloc(0) },
    ]
  const census = projection.parseOriginalMobileCensus(
    sources,
    sources.map(row => row.sourceEntry),
  )
  assert.equal(census.report.inputCount, 4)
  assert.equal(census.report.parsedCount, 2)
  assert.equal(census.report.failures.length, 2)
  assert.equal(census.report.complete, false)
  assert.throws(
    () =>
      projection.planOriginalEntityRegion({
        mapName: 'Owned',
        loadedSectorRegion: { x: 2, y: 3, width: 1, height: 1 },
        census,
        prototypes: f.prototypes,
      }),
    /incomplete mobile census/,
  )
  assert.equal(projection.parseOriginalMobileCensus(f.sources, ['missing.mob']).report.complete, false)
})
test('prepared editor census preserves the existing regional files, bindings and nonspatial closure', () => {
  for (const itemLocation of [location(129, 193), location(192, 193)]) {
    const f = fixture(itemLocation),
      options = {
        mapName: 'Owned',
        loadedSectorRegion: { x: 2, y: 3, width: 1, height: 1 },
        prototypes: f.prototypes,
        resolveArt: art,
        includeNonSpatialInventory: true,
      }
    const expected = projection.prepareOriginalEntityRegion({
      ...options,
      mobileSources: f.sources,
      expectedMobileEntries: f.sources.map(row => row.sourceEntry),
    })
    const actual = projection.prepareOriginalEntityRegionFromCensus({
      ...options,
      census: projection.parseOriginalMobileCensus(
        f.sources,
        f.sources.map(row => row.sourceEntry),
      ),
    })
    assert.deepEqual(actual.files, expected.files)
    assert.deepEqual(actual.report, expected.report)
    assert.deepEqual(actual.bindings, expected.bindings)
    assert.deepEqual(actual.nonSpatialEntities, expected.nonSpatialEntities)
    assert.deepEqual(
      actual.prototypes.map(row => row.relativePath),
      expected.prototypes.map(row => row.relativePath),
    )
    const incomplete = projection.parseOriginalMobileCensus(f.sources, ['missing.mob'])
    assert.throws(
      () => projection.prepareOriginalEntityRegionFromCensus({ ...options, census: incomplete }),
      /incomplete mobile census/,
    )
  }
})
test('native aggregate census retains actual stream records, ordinals and subspans without fake MOB inputs', () => {
  const f = fixture(location(192, 193)),
    header = Buffer.from('00112233445566778899aabbccddeeff', 'hex')
  // ITEM sorts after OWNER: reverse that order to expose accidental GUID sorting
  // or per-record reconstruction before the shared projection is reached.
  const bytes = Buffer.concat([header, f.item.bytes, f.owner.bytes]),
    sourceEntry = 'Owned/maps/native-stream'
  const { aggregate, census } = projection.parseOriginalAggregateMobileCensus({ sourceEntry, bytes })
  assert.equal(census.records === aggregate.objects, true)
  assert.equal(census.records[0] === aggregate.objects[0], true)
  assert.deepEqual(census.report, { inputCount: 1, parsedCount: 2, complete: true, failures: [] })
  assert.deepEqual(
    aggregate.objects.map(row => [
      row.serializedId.kind === 'guid' ? row.serializedId.id : null,
      row.ordinal,
      row.sourceEntry,
      row.source.offset,
      row.source.length,
    ]),
    [
      [ITEM, 0, sourceEntry, 16, f.item.bytes.length],
      [OWNER, 1, sourceEntry, 16 + f.item.bytes.length, f.owner.bytes.length],
    ],
  )
  assert.equal(aggregate.header.bytes, header.toString('hex'))
  assert.equal(aggregate.source.length, bytes.length)
  assert.deepEqual(
    aggregate.objects.map(row => row.sourceSha256),
    [f.item.record.sourceSha256, f.owner.record.sourceSha256],
  )
  const result = projection.prepareOriginalEntityRegionFromCensus({
    mapName: 'Owned',
    loadedSectorRegion: { x: 2, y: 3, width: 1, height: 1 },
    census,
    prototypes: f.prototypes,
    resolveArt: art,
    includeNonSpatialInventory: true,
  })
  const owner = result.entities.find(row => row.id === OWNER)!,
    item = result.entities.find(row => row.id === ITEM)!
  assert.equal(item.relativePath, `Owned/Sector/3/3/Armor/${ITEM}.json`)
  assert.equal(item.document.Item.parent, owner.relativePath)
  assert.deepEqual(owner.document.Critter.inventory, [{ id: item.relativePath, slot: 7 }])
  assert.deepEqual(result.nonSpatialEntities, [item.relativePath])
  const retained = JSON.stringify(aggregate)
  bytes.fill(0)
  assert.equal(JSON.stringify(aggregate), retained)
  assert.equal(Object.isFrozen(census.report), true)
  assert.equal(Object.isFrozen(aggregate.objects[0].fields), true)
})
test('native aggregate census rejects malformed tails and non-data sources before executing accessors', () => {
  const f = fixture(),
    sourceEntry = 'Owned/maps/native-stream',
    bytes = Buffer.concat([Buffer.alloc(16), f.owner.bytes, f.item.bytes])
  assert.throws(
    () => projection.parseOriginalAggregateMobileCensus({ sourceEntry, bytes: bytes.subarray(0, bytes.length - 1) }),
    /Original object|mobile aggregate/,
  )
  assert.throws(
    () =>
      projection.parseOriginalAggregateMobileCensus({ sourceEntry, bytes: Buffer.concat([bytes, Buffer.from([0])]) }),
    /Original object|mobile aggregate/,
  )
  let accesses = 0
  const accessor = Object.defineProperty({ bytes }, 'sourceEntry', {
    get() {
      accesses++
      return sourceEntry
    },
  })
  assert.throws(
    () =>
      projection.parseOriginalAggregateMobileCensus(
        accessor as unknown as Parameters<typeof projection.parseOriginalAggregateMobileCensus>[0],
      ),
    /plain sourceEntry\/bytes/,
  )
  const proxy = new Proxy(
    { sourceEntry, bytes },
    {
      get() {
        accesses++
        throw new Error('proxy getter executed')
      },
    },
  )
  assert.throws(() => projection.parseOriginalAggregateMobileCensus(proxy), /plain sourceEntry\/bytes/)
  assert.equal(accesses, 0)
})
test('native matching-type inheritance preserves the editor result and exact zero/null/empty overrides', () => {
  const f = fixture(),
    prototype = record(7, 8001, 'prototype', {
      ...f.armorPrototype.record.fields,
      ITEM_WORTH: 91,
      ITEM_PARENT: id('guid', OWNER),
      ITEM_PAD_IAS_1: sparse(4, [{ slot: 3, value: '07000000' }]),
    })
  const mobile = record(
    7,
    8001,
    'mobile',
    { ...f.item.record.fields, ITEM_WORTH: 0, ITEM_PARENT: null, ITEM_PAD_IAS_1: sparse(4, []) },
    ITEM,
  )
  const before = JSON.stringify(prototype.record),
    fields = projection.resolveOriginalNativeEntityFields(mobile.record, prototype.record)
  assert.equal(projection.areOriginalNativePrototypeTypesCompatible(7, 7), true)
  assert.deepEqual(fields, projection.resolveOriginalEntityFields(mobile.record, prototype.record))
  assert.equal(fields.ITEM_WORTH, 0)
  assert.equal(fields.ITEM_PARENT, null)
  assert.deepEqual(fields.ITEM_PAD_IAS_1, sparse(4, []))
  assert.equal(JSON.stringify(prototype.record), before)
})
test('native Food inherits Generic physical slots under Food names and keeps pointer values detached', () => {
  // Primary 00408A20/0040CB40 performs a requested-field slot lookup without
  // prototype type validation. 0040A400 gives these two tails [i,i,i,a4,a8].
  const prototype = record(14, 15095, 'prototype', {
    CURRENT_AID: 0x60000000,
    LOCATION: null,
    GENERIC_FLAGS: 1,
    GENERIC_USAGE_BONUS: 71,
    GENERIC_USAGE_COUNT_REMAINING: 72,
    GENERIC_PAD_IAS_1: sparse(4, [{ slot: 3, value: '2a000000' }]),
    GENERIC_PAD_I64AS_1: sparse(8, [{ slot: 2, value: '0100000002000000' }]),
  })
  const mobile = record(9, 15095, 'mobile', { LOCATION: location(128, 192), FOOD_PAD_I_1: 0 }),
    before = JSON.stringify(prototype.record)
  const fields = projection.resolveOriginalNativeEntityFields(mobile.record, prototype.record)
  assert.equal(projection.areOriginalNativePrototypeTypesCompatible(9, 14), true)
  assert.equal(projection.areOriginalNativePrototypeTypesCompatible(14, 9), true)
  assert.equal(fields.FOOD_FLAGS, 1)
  assert.equal(fields.FOOD_PAD_I_1, 0)
  assert.equal(fields.FOOD_PAD_I_2, 72)
  assert.deepEqual(fields.FOOD_PAD_IAS_1, prototype.record.fields.GENERIC_PAD_IAS_1)
  assert.deepEqual(fields.FOOD_PAD_I64AS_1, prototype.record.fields.GENERIC_PAD_I64AS_1)
  assert.equal(fields.FOOD_PAD_IAS_1 === prototype.record.fields.GENERIC_PAD_IAS_1, false)
  assert.equal(
    Object.keys(fields).some(name => name.startsWith('GENERIC_')),
    false,
  )
  const empty = record(9, 15095, 'mobile', {
    ...mobile.record.fields,
    FOOD_PAD_IAS_1: null,
    FOOD_PAD_I64AS_1: sparse(8, []),
  })
  const overridden = projection.resolveOriginalNativeEntityFields(empty.record, prototype.record)
  assert.equal(overridden.FOOD_PAD_IAS_1, null)
  assert.deepEqual(overridden.FOOD_PAD_I64AS_1, sparse(8, []))
  assert.equal(prototype.record.type, 'Generic')
  assert.equal(mobile.record.type, 'Food')
  assert.equal(mobile.record.prototype, 15095)
  assert.equal(JSON.stringify(prototype.record), before)
})
test('native inheritance rejects short or pointer-incompatible layouts and mismatched source identities', () => {
  assert.equal(projection.areOriginalNativePrototypeTypesCompatible(9, 7), false)
  // Gold and KeyRing have the same number of slots, but Gold quantity is i32
  // where KeyRing has an array pointer. Equal counts alone are unsafe.
  assert.equal(projection.areOriginalNativePrototypeTypesCompatible(8, 12), false)
  assert.equal(projection.areOriginalNativePrototypeTypesCompatible(1, 4), false)
  for (const value of [-1, 18, 0.5, NaN])
    assert.equal(projection.areOriginalNativePrototypeTypesCompatible(value, 14), false)
  const food = record(9, 15095, 'mobile', { LOCATION: location(128, 192) })
  const armor = record(7, 15095, 'prototype', { CURRENT_AID: 0x60000000 })
  assert.throws(
    () => projection.resolveOriginalNativeEntityFields(food.record, armor.record),
    /incompatible native.*storage layout/,
  )
  const gold = record(8, 15095, 'mobile', { LOCATION: location(128, 192) }),
    ring = record(12, 15095, 'prototype', { CURRENT_AID: 0x60000000 })
  assert.throws(
    () => projection.resolveOriginalNativeEntityFields(gold.record, ring.record),
    /incompatible native.*storage layout/,
  )
  const other = record(14, 15096, 'prototype', { CURRENT_AID: 0x60000000 })
  assert.throws(
    () => projection.resolveOriginalNativeEntityFields(food.record, other.record),
    /native instance\/prototype identity mismatch/,
  )
  const valid = record(14, 15095, 'prototype', { CURRENT_AID: 0x60000000 })
  assert.throws(
    () =>
      projection.resolveOriginalNativeEntityFields(food.record, {
        ...valid.record,
        serializedId: id('prototype', 15096),
      }),
    /native instance\/prototype identity mismatch/,
  )
  assert.throws(
    () =>
      projection.resolveOriginalNativeEntityFields(
        { ...food.record, prototypeId: id('prototype', 15096) },
        valid.record,
      ),
    /native instance\/prototype identity mismatch/,
  )
})
test('only an explicit native candidate census enables cross-type projection and preserves the real prototype', () => {
  const prototype = record(14, 15095, 'prototype', {
    CURRENT_AID: 0x60000000,
    GENERIC_FLAGS: 0,
    GENERIC_USAGE_BONUS: 71,
  })
  const food = record(9, 15095, 'mobile', { LOCATION: location(128, 192), FLAGS: 0 })
  const options = {
    mapName: 'Owned',
    loadedSectorRegion: { x: 2, y: 3, width: 1, height: 1 },
    prototypes: new Map([[15095, prototype.record]]),
    resolveArt: art,
  }
  assert.throws(
    () => projection.projectOriginalEntity(food.record, prototype.record, options),
    /instance\/prototype identity mismatch/,
  )
  assert.throws(
    () => projection.prepareOriginalEntityRegion({ ...options, mobileSources: [food] }),
    /instance\/prototype identity mismatch/,
  )
  const { aggregate, census } = projection.parseOriginalAggregateMobileCensus({
    sourceEntry: 'Owned/maps/native-stream',
    bytes: Buffer.concat([Buffer.alloc(16), food.bytes]),
  })
  const result = projection.prepareOriginalEntityRegionFromCensus({ ...options, census }),
    entity = result.entities[0]
  assert.equal(entity.document.Base.type, 'Food')
  assert.equal(entity.document.Base.prototype, 15095)
  assert.equal(entity.relativePath, `Owned/Sector/2/3/Food/${OWNER}.json`)
  assert.deepEqual(entity.document.Food.flags, [])
  assert.equal(Object.hasOwn(entity.document, 'Generic'), false)
  assert.equal(result.prototypes[0].relativePath, 'Prototypes/Generic/15095.json')
  assert.equal(result.prototypes[0].document.Base.type, 'Generic')
  assert.equal(result.prototypes[0].document.Generic.usageBonus, 71)
  assert.deepEqual(
    result.files,
    projection.prepareOriginalEntityRegionFromCensus({
      ...options,
      census: projection.originalAggregateMobileCensus(aggregate),
    }).files,
  )
  // Source-profile text or copying a tagged DTO cannot select the native policy.
  assert.throws(
    () => projection.prepareOriginalEntityRegionFromCensus({ ...options, census: { ...census } }),
    /instance\/prototype identity mismatch/,
  )
  const editor = projection.parseOriginalMobileCensus([food])
  assert.throws(
    () => projection.planOriginalEntityRegion({ ...options, census: editor }),
    /instance\/prototype identity mismatch/,
  )
})
test('regional output preserves canonical reciprocal ownership, sparse slot and worn location, scripts and prototypes', () => {
  const f = fixture(),
    script = Buffer.alloc(12)
  script.writeUInt32LE(0x80000001)
  script.set([1, 2, 3, 4], 4)
  script.writeInt32LE(23, 8)
  f.owner = record(16, 17001, 'mobile', {
    ...f.owner.record.fields,
    SCRIPTS_IDX: sparse(12, [{ slot: 9, value: script.toString('hex') }]),
  })
  const sources = [f.item, f.owner].map(row => ({ sourceEntry: row.sourceEntry, bytes: row.bytes })),
    options = {
      mapName: 'Owned',
      loadedSectorRegion: { x: 2, y: 3, width: 1, height: 1 },
      mobileSources: sources,
      expectedMobileEntries: sources.map(row => row.sourceEntry),
      prototypes: f.prototypes,
      resolveArt: art,
    }
  const result = projection.prepareOriginalEntityRegion(options),
    owner = result.entities.find(row => row.id === OWNER)!,
    item = result.entities.find(row => row.id === ITEM)!
  assert.deepEqual(owner.document.Critter.inventory, [{ id: item.relativePath, slot: 7 }])
  assert.equal(item.document.Item.parent, owner.relativePath)
  assert.equal(item.document.Item.invLocation, 1006)
  assert.deepEqual(item.document.Base.location, [129, 193])
  assert.deepEqual(result.bindings.objects[owner.relativePath]['9'], {
    scriptId: 'arcanum:23',
    flags: 0x80000001,
    counters: [1, 2, 3, 4],
  })
  assert.deepEqual(
    result.prototypes.map(row => row.relativePath),
    ['Prototypes/Armor/8001.json', 'Prototypes/Npc/17001.json'],
  )
  assert.deepEqual(
    result.files,
    projection.prepareOriginalEntityRegion({ ...options, mobileSources: [...sources].reverse() }).files,
  )
})
test('selected inventory outside geometry or without a location fails with an explicit closure report', () => {
  for (const value of [location(192, 193), null]) {
    const f = fixture(value),
      census = projection.parseOriginalMobileCensus(f.sources)
    assert.throws(
      () =>
        projection.planOriginalEntityRegion({
          mapName: 'Owned',
          loadedSectorRegion: { x: 2, y: 3, width: 1, height: 1 },
          census,
          prototypes: f.prototypes,
        }),
      error => {
        assert.ok(error instanceof projection.OriginalEntityProjectionError)
        assert.match(error.message, /unsupported geometry\/loading/)
        assert.equal((error.report as { blockers: { id: string }[] }).blockers[0].id, ITEM)
        return true
      },
    )
  }
})
test('missing and nonreciprocal inventory members cannot produce partial regional files', () => {
  const f = fixture(),
    options = {
      mapName: 'Owned',
      loadedSectorRegion: { x: 2, y: 3, width: 1, height: 1 },
      prototypes: f.prototypes,
      resolveArt: art,
    }
  assert.throws(
    () => projection.prepareOriginalEntityRegion({ ...options, mobileSources: [f.sources[0]] }),
    /missing\/non-item inventory member/,
  )
  const badItem = record(7, 8001, 'mobile', { ...f.item.record.fields, FLAGS: 0 }, ITEM)
  assert.throws(
    () => projection.prepareOriginalEntityRegion({ ...options, mobileSources: [f.sources[0], badItem] }),
    /nonreciprocal item ownership/,
  )
})
test('unrelated ownership anomalies remain in the full audit without silently dropping a selected object', () => {
  const f = fixture(),
    outside = record(
      7,
      8001,
      'mobile',
      { LOCATION: location(300, 300), FLAGS: 0x1000, ITEM_PARENT: null },
      'BBBBBBBB-CCCC-4DDD-8EEE-FFFFFFFFFFFF',
    )
  const census = projection.parseOriginalMobileCensus([...f.sources, outside]),
    plan = projection.planOriginalEntityRegion({
      mapName: 'Owned',
      loadedSectorRegion: { x: 2, y: 3, width: 1, height: 1 },
      census,
      prototypes: f.prototypes,
    })
  assert.equal(plan.mobiles.length, 3)
  assert.equal(plan.selected.length, 2)
  assert.deepEqual(plan.report.ownershipIssues, [
    { id: 'BBBBBBBB-CCCC-4DDD-8EEE-FFFFFFFFFFFF', error: 'missing item parent' },
  ])
  assert.deepEqual(plan.report.selectedOwnershipIssues, [])
})
test('source Food, Scroll and KeyRing types remain exact and key ring sparse integer slots survive', () => {
  for (const [typeId, flagsField] of [
    [9, 'FOOD_FLAGS'],
    [10, 'SCROLL_FLAGS'],
    [12, 'KEY_RING_FLAGS'],
  ] as const) {
    const fields: Record<string, OriginalFieldValue> = { CURRENT_AID: 0x60000000, [flagsField]: 1 }
    if (typeId === 12)
      fields.KEY_RING_LIST_IDX = sparse(4, [
        { slot: 3, value: '2a000000' },
        { slot: 32, value: 'f9ffffff' },
      ])
    const prototype = record(typeId, 9001 + typeId, 'prototype', fields),
      mobile = record(typeId, 9001 + typeId, 'mobile', { LOCATION: location(128, 192) })
    const result = projection.projectOriginalEntity(mobile.record, prototype.record, {
      mapName: 'Owned',
      resolveArt: art,
    })
    assert.equal(result.document.Base.type, ['Food', 'Scroll', 'KeyRing'][[9, 10, 12].indexOf(typeId)])
    if (typeId === 12) {
      assert.deepEqual(result.document.KeyRing.flags, ['PrimaryRing'])
      assert.deepEqual(result.document.KeyRing.keys, [
        { slot: 3, keyId: 42 },
        { slot: 32, keyId: -7 },
      ])
    }
  }
})
test('projection refuses to compact source waypoint slots into a different runtime route', () => {
  const prototype = record(16, 17001, 'prototype', { CURRENT_AID: 0x20000000 }),
    mobile = record(16, 17001, 'mobile', {
      LOCATION: location(128, 192),
      NPC_WAYPOINTS_IDX: sparse(8, [{ slot: 3, value: 'c000000080000000' }]),
    })
  assert.throws(
    () => projection.projectOriginalEntity(mobile.record, prototype.record, { mapName: 'Owned', resolveArt: art }),
    /cannot represent sparse source slots/,
  )
})
test('explicit inventory-only output preserves outside stored coordinates and original path after reciprocal closure', () => {
  const f = fixture(location(192, 193)),
    options = {
      mapName: 'Owned',
      loadedSectorRegion: { x: 2, y: 3, width: 1, height: 1 },
      mobileSources: f.sources,
      prototypes: f.prototypes,
      resolveArt: art,
    }
  assert.throws(() => projection.prepareOriginalEntityRegion(options), /unsupported geometry\/loading/)
  const result = projection.prepareOriginalEntityRegion({ ...options, includeNonSpatialInventory: true }),
    item = result.entities.find(row => row.id === ITEM)!,
    owner = result.entities.find(row => row.id === OWNER)!
  assert.equal(item.relativePath, `Owned/Sector/3/3/Armor/${ITEM}.json`)
  assert.deepEqual(item.document.Base.location, [192, 193])
  assert.deepEqual(result.nonSpatialEntities, [item.relativePath])
  assert.deepEqual(owner.document.Critter.inventory, [{ id: item.relativePath, slot: 7 }])
  assert.equal(item.document.Item.parent, owner.relativePath)
  assert.deepEqual(item.provenance.nonSpatialInventory, {
    ownerPath: owner.relativePath,
    preservesStoredLocation: true,
  })
  assert.deepEqual(result.report.blockers, [])
})
test('inventory-only opt-in rejects missing locations, outside owners and nonreciprocal children', () => {
  const options = {
    mapName: 'Owned',
    loadedSectorRegion: { x: 2, y: 3, width: 1, height: 1 },
    resolveArt: art,
    includeNonSpatialInventory: true,
  }
  const missing = fixture(null)
  assert.throws(
    () =>
      projection.prepareOriginalEntityRegion({
        ...options,
        mobileSources: missing.sources,
        prototypes: missing.prototypes,
      }),
    /unsupported geometry\/loading/,
  )
  const outsideOwner = fixture(),
    owner = record(16, 17001, 'mobile', { ...outsideOwner.owner.record.fields, LOCATION: location(192, 192) })
  assert.throws(
    () =>
      projection.prepareOriginalEntityRegion({
        ...options,
        mobileSources: [owner, outsideOwner.item],
        prototypes: outsideOwner.prototypes,
      }),
    /unsupported geometry\/loading/,
  )
  const bad = fixture(location(192, 193)),
    item = record(7, 8001, 'mobile', { ...bad.item.record.fields, FLAGS: 0 }, ITEM)
  assert.throws(
    () =>
      projection.prepareOriginalEntityRegion({
        ...options,
        mobileSources: [bad.owner, item],
        prototypes: bad.prototypes,
      }),
    /nonreciprocal item ownership/,
  )
})

function goldFixture(type: 15 | 16 = 16, itemLocation: OriginalFieldValue = location(129, 193)) {
  const ownerPrototype = record(type, type === 15 ? 16001 : 17001, 'prototype', { CURRENT_AID: 0x20000000 }),
    goldPrototype = record(8, 9076, 'prototype', { CURRENT_AID: 0x60000000, GOLD_QUANTITY: 1 })
  const owner = record(type, ownerPrototype.record.prototype, 'mobile', {
    LOCATION: location(128, 192),
    FLAGS: 0,
    CRITTER_INVENTORY_NUM: 1,
    CRITTER_INVENTORY_LIST_IDX: sparse(24, [{ slot: 0, value: id('guid', ITEM) }]),
    CRITTER_GOLD: id('guid', ITEM),
  })
  const gold = record(
    8,
    9076,
    'mobile',
    { LOCATION: itemLocation, FLAGS: 0x1000, ITEM_PARENT: id('guid', OWNER), ITEM_INV_LOCATION: 17, GOLD_QUANTITY: 23 },
    ITEM,
  )
  const prototypes = new Map([
    [ownerPrototype.record.prototype, ownerPrototype.record],
    [9076, goldPrototype.record],
  ])
  return { ownerPrototype, goldPrototype, owner, gold, prototypes }
}
function prepareGold(
  f: ReturnType<typeof goldFixture>,
  sources = [f.owner, f.gold],
  extra: { includeNonSpatialInventory?: boolean } = {},
) {
  return projection.prepareOriginalEntityRegion({
    mapName: 'Owned',
    loadedSectorRegion: { x: 2, y: 3, width: 1, height: 1 },
    mobileSources: sources.map(row => ({ sourceEntry: row.sourceEntry, bytes: row.bytes })),
    prototypes: f.prototypes,
    resolveArt: art,
    ...extra,
  })
}
test('PC and NPC cached Gold resolves the exact retained source path with reciprocal inventory', () => {
  for (const type of [15, 16] as const) {
    const f = goldFixture(type),
      before = JSON.stringify(f.ownerPrototype.record),
      result = prepareGold(f)
    const owner = result.entities.find(row => row.id === OWNER)!,
      gold = result.entities.find(row => row.id === ITEM)!
    assert.equal(owner.document.Critter.goldId, gold.relativePath)
    assert.equal(gold.document.Item.parent, owner.relativePath)
    assert.equal(gold.document.Gold.quantity, 23)
    assert.deepEqual(owner.document.Critter.inventory, [{ id: gold.relativePath, slot: 0 }])
    assert.equal(JSON.stringify(f.ownerPrototype.record), before)
    assert.deepEqual(result.files, prepareGold(f, [f.gold, f.owner]).files)
  }
})
test('Gold cache selection is independent of inventory order and never sums multiple held piles', () => {
  const f = goldFixture(),
    SECOND = 'BBBBBBBB-CCCC-4DDD-8EEE-FFFFFFFFFFFF'
  const second = record(8, 9076, 'mobile', { ...f.gold.record.fields, GOLD_QUANTITY: 91 }, SECOND)
  f.owner = record(16, 17001, 'mobile', {
    ...f.owner.record.fields,
    CRITTER_INVENTORY_NUM: 2,
    CRITTER_INVENTORY_LIST_IDX: sparse(24, [
      { slot: 0, value: id('guid', SECOND) },
      { slot: 1, value: id('guid', ITEM) },
    ]),
  })
  const result = prepareGold(f, [f.owner, second, f.gold]),
    owner = result.entities.find(row => row.id === OWNER)!
  const selected = result.entities.find(row => row.id === ITEM)!,
    other = result.entities.find(row => row.id === SECOND)!
  assert.equal(owner.document.Critter.goldId, selected.relativePath)
  assert.deepEqual(owner.document.Critter.inventory, [
    { id: other.relativePath, slot: 0 },
    { id: selected.relativePath, slot: 1 },
  ])
  assert.equal(selected.document.Gold.quantity, 23)
  assert.equal(other.document.Gold.quantity, 91)
})
test('explicit pointer-null or ObjectID-null Gold cache stays null despite a held Gold item', () => {
  for (const empty of [null, id('null')]) {
    const f = goldFixture()
    f.owner = record(16, 17001, 'mobile', { ...f.owner.record.fields, CRITTER_GOLD: empty })
    const result = prepareGold(f),
      owner = result.entities.find(row => row.id === OWNER)!
    assert.strictEqual(owner.document.Critter.goldId, null)
    assert.equal((owner.document.Critter.inventory as unknown[]).length, 1)
  }
})
test('own null overrides an inherited Gold cache while an omitted mobile field inherits its exact reference', () => {
  const f = goldFixture()
  f.ownerPrototype = record(16, 17001, 'prototype', { CURRENT_AID: 0x20000000, CRITTER_GOLD: id('guid', ITEM) })
  f.prototypes.set(17001, f.ownerPrototype.record)
  const { CRITTER_GOLD: _cached, ...fields } = f.owner.record.fields
  f.owner = record(16, 17001, 'mobile', fields)
  let result = prepareGold(f),
    owner = result.entities.find(row => row.id === OWNER)!
  assert.equal(owner.document.Critter.goldId, result.entities.find(row => row.id === ITEM)!.relativePath)
  f.owner = record(16, 17001, 'mobile', { ...fields, CRITTER_GOLD: null })
  result = prepareGold(f)
  owner = result.entities.find(row => row.id === OWNER)!
  assert.strictEqual(owner.document.Critter.goldId, null)
})
test('standalone projection retains unresolved cache provenance and distinguishes absent from explicit null', () => {
  const f = goldFixture()
  const direct = projection.projectOriginalEntity(f.owner.record, f.ownerPrototype.record, {
    mapName: 'Owned',
    resolveArt: art,
  })
  assert.equal(Object.hasOwn(direct.document.Critter, 'goldId'), false)
  assert.deepEqual((direct.provenance.effectiveFields as Record<string, unknown>).CRITTER_GOLD, id('guid', ITEM))
  const { CRITTER_GOLD: _prototypeCache, ...prototypeFields } = f.ownerPrototype.record.fields
  const { CRITTER_GOLD: _mobileCache, ...mobileFields } = f.owner.record.fields
  const absent = projection.projectOriginalEntity(
    { ...f.owner.record, fields: mobileFields },
    { ...f.ownerPrototype.record, fields: prototypeFields },
    { mapName: 'Owned', resolveArt: art },
  )
  assert.equal(Object.hasOwn(absent.document.Critter, 'goldId'), false)
  const empty = projection.projectOriginalEntity(
    { ...f.owner.record, fields: { ...mobileFields, CRITTER_GOLD: null } },
    f.ownerPrototype.record,
    { mapName: 'Owned', resolveArt: art },
  )
  assert.strictEqual(empty.document.Critter.goldId, null)
})
test('cached Gold preserves its stored nonspatial inventory path instead of borrowing owner coordinates', () => {
  const f = goldFixture(16, location(192, 193)),
    result = prepareGold(f, [f.owner, f.gold], { includeNonSpatialInventory: true })
  const owner = result.entities.find(row => row.id === OWNER)!,
    gold = result.entities.find(row => row.id === ITEM)!
  assert.equal(owner.document.Critter.goldId, `Owned/Sector/3/3/Gold/${ITEM}.json`)
  assert.deepEqual(gold.document.Base.location, [192, 193])
  assert.deepEqual(result.nonSpatialEntities, [gold.relativePath])
})
test('selected caches reject unresolved, non-Gold, destroyed and unsupported identities without repairing them', () => {
  const missing = goldFixture()
  missing.owner = record(16, 17001, 'mobile', {
    ...missing.owner.record.fields,
    CRITTER_GOLD: id('guid', 'BBBBBBBB-CCCC-4DDD-8EEE-FFFFFFFFFFFF'),
  })
  assert.throws(() => prepareGold(missing), /missing\/non-Gold CRITTER_GOLD cache/)
  const nonGold = fixture(),
    owner = record(16, 17001, 'mobile', { ...nonGold.owner.record.fields, CRITTER_GOLD: id('guid', ITEM) })
  assert.throws(
    () =>
      projection.prepareOriginalEntityRegion({
        mapName: 'Owned',
        loadedSectorRegion: { x: 2, y: 3, width: 1, height: 1 },
        mobileSources: [owner, nonGold.item],
        prototypes: nonGold.prototypes,
        resolveArt: art,
      }),
    /missing\/non-Gold CRITTER_GOLD cache/,
  )
  const destroyed = goldFixture()
  destroyed.gold = record(8, 9076, 'mobile', { ...destroyed.gold.record.fields, FLAGS: 0x1001 }, ITEM)
  assert.throws(() => prepareGold(destroyed), /destroyed CRITTER_GOLD cache/)
  for (const value of [id('prototype', 9076), id('blocked')]) {
    const invalid = goldFixture()
    invalid.owner = record(16, 17001, 'mobile', { ...invalid.owner.record.fields, CRITTER_GOLD: value })
    assert.throws(() => prepareGold(invalid), /invalid CRITTER_GOLD cache identity/)
  }
})
test("a critter cannot cache another owner's reciprocal Gold even when all objects are loaded", () => {
  const f = goldFixture(),
    OTHER = 'BBBBBBBB-CCCC-4DDD-8EEE-FFFFFFFFFFFF'
  f.owner = record(16, 17001, 'mobile', {
    ...f.owner.record.fields,
    CRITTER_INVENTORY_NUM: 0,
    CRITTER_INVENTORY_LIST_IDX: null,
  })
  f.gold = record(8, 9076, 'mobile', { ...f.gold.record.fields, ITEM_PARENT: id('guid', OTHER) }, ITEM)
  const other = record(
    16,
    17001,
    'mobile',
    {
      LOCATION: location(130, 193),
      FLAGS: 0,
      CRITTER_INVENTORY_NUM: 1,
      CRITTER_INVENTORY_LIST_IDX: sparse(24, [{ slot: 0, value: id('guid', ITEM) }]),
    },
    OTHER,
  )
  assert.throws(() => prepareGold(f, [f.owner, other, f.gold]), /nonreciprocal CRITTER_GOLD cache/)
})

const RETAINED = [
  ['CRITTER_ARROWS', 'Critter', 'arrowsId'],
  ['CRITTER_BULLETS', 'Critter', 'bulletsId'],
  ['CRITTER_POWER_CELLS', 'Critter', 'powerCellsId'],
  ['CRITTER_FUEL', 'Critter', 'fuelId'],
  ['NPC_SUBSTITUTE_INVENTORY', 'Npc', 'substituteInventoryId'],
] as const
const STOCK = 'BBBBBBBB-CCCC-4DDD-8EEE-FFFFFFFFFFFF',
  COPY = 'CCCCCCCC-DDDD-4EEE-8FFF-111111111111',
  COPIED_AMMO = 'DDDDDDDD-EEEE-4FFF-8111-222222222222'
function referenceFixture(type: 15 | 16 = 16) {
  const ownerPrototype = record(type, type === 15 ? 16001 : 17001, 'prototype', { CURRENT_AID: 0x20000000 }),
    ammoPrototype = record(6, 7058, 'prototype', { CURRENT_AID: 0x60000001 }),
    stockPrototype = record(2, 3045, 'prototype', { CURRENT_AID: 0x70000000 })
  const fields: Record<string, OriginalFieldValue> = {
    LOCATION: location(128, 192),
    FLAGS: 0,
    CRITTER_INVENTORY_NUM: 0,
    CRITTER_INVENTORY_LIST_IDX: null,
  }
  for (const [field] of RETAINED)
    if (type === 16 || field !== 'NPC_SUBSTITUTE_INVENTORY')
      fields[field] = id('guid', field === 'NPC_SUBSTITUTE_INVENTORY' ? STOCK : ITEM)
  const owner = record(type, ownerPrototype.record.prototype, 'mobile', fields)
  const ammo = record(
    6,
    7058,
    'mobile',
    { LOCATION: location(129, 193), FLAGS: 0, ITEM_PARENT: null, AMMO_QUANTITY: 20 },
    ITEM,
  )
  const stock = record(
    2,
    3045,
    'mobile',
    {
      LOCATION: location(130, 193),
      FLAGS: 0,
      CONTAINER_INVENTORY_NUM: 0,
      CONTAINER_INVENTORY_LIST_IDX: null,
      CONTAINER_INVENTORY_SOURCE: 5,
    },
    STOCK,
  )
  return {
    ownerPrototype,
    ammoPrototype,
    stockPrototype,
    owner,
    ammo,
    stock,
    prototypes: new Map([
      [ownerPrototype.record.prototype, ownerPrototype.record],
      [7058, ammoPrototype.record],
      [3045, stockPrototype.record],
    ]),
  }
}
function prepareReferences(
  f: ReturnType<typeof referenceFixture>,
  rows = [f.owner, f.ammo, f.stock],
  extra: {
    includeNonSpatialInventory?: boolean
    loadedSectorRegion?: { x: number; y: number; width: number; height: number }
  } = {},
) {
  return projection.prepareOriginalEntityRegion({
    mapName: 'Owned',
    loadedSectorRegion: { x: 2, y: 3, width: 1, height: 1 },
    mobileSources: rows.map(row => ({ sourceEntry: row.sourceEntry, bytes: row.bytes })),
    prototypes: f.prototypes,
    resolveArt: art,
    ...extra,
  })
}
test('PC/NPC Ammo caches and NPC substitute stock resolve literal source identities without scanning ownership', () => {
  for (const type of [15, 16] as const) {
    const f = referenceFixture(type),
      before = JSON.stringify([...f.prototypes]),
      result = prepareReferences(f)
    const owner = result.entities.find(row => row.id === OWNER)!,
      ammo = result.entities.find(row => row.id === ITEM)!,
      stock = result.entities.find(row => row.id === STOCK)!
    for (const [field, component, property] of RETAINED)
      if (type === 16 || field !== 'NPC_SUBSTITUTE_INVENTORY') {
        assert.equal(
          owner.document[component][property],
          field === 'NPC_SUBSTITUTE_INVENTORY' ? stock.relativePath : ammo.relativePath,
        )
      }
    assert.deepEqual(owner.document.Critter.inventory, [])
    assert.equal(ammo.document.Item.parent, null)
    assert.equal(stock.document.Container.inventorySource, 5)
    assert.equal(JSON.stringify([...f.prototypes]), before)
    assert.deepEqual(result.files, prepareReferences(f, [f.stock, f.ammo, f.owner]).files)
  }
})
test('all retained handle aliases preserve absent, pointer-null and ObjectID-null states in standalone projection', () => {
  const f = referenceFixture()
  for (const [field, component, property] of RETAINED) {
    const mobileFields = { ...f.owner.record.fields },
      prototypeFields = { ...f.ownerPrototype.record.fields }
    delete mobileFields[field]
    delete prototypeFields[field]
    const absent = projection.projectOriginalEntity(
      { ...f.owner.record, fields: mobileFields },
      { ...f.ownerPrototype.record, fields: prototypeFields },
      { mapName: 'Owned', resolveArt: art },
    )
    assert.equal(Object.hasOwn(absent.document[component], property), false, field)
    for (const empty of [null, id('null')]) {
      const result = projection.projectOriginalEntity(
        { ...f.owner.record, fields: { ...mobileFields, [field]: empty } },
        f.ownerPrototype.record,
        { mapName: 'Owned', resolveArt: art },
      )
      assert.equal(result.document[component][property], null, field)
    }
    const unresolved = projection.projectOriginalEntity(f.owner.record, f.ownerPrototype.record, {
      mapName: 'Owned',
      resolveArt: art,
    })
    assert.equal(Object.hasOwn(unresolved.document[component], property), false, field)
    assert.deepEqual(
      (unresolved.provenance.effectiveFields as Record<string, unknown>)[field],
      f.owner.record.fields[field],
    )
  }
})
test('retained handle aliases inherit exact prototype references and own nulls override without repairing caches', () => {
  for (const [field, component, property] of RETAINED) {
    const f = referenceFixture(),
      target = field === 'NPC_SUBSTITUTE_INVENTORY' ? STOCK : ITEM
    f.ownerPrototype = record(16, 17001, 'prototype', { CURRENT_AID: 0x20000000, [field]: id('guid', target) })
    f.prototypes.set(17001, f.ownerPrototype.record)
    const fields = { ...f.owner.record.fields }
    delete fields[field]
    f.owner = record(16, 17001, 'mobile', fields)
    let result = prepareReferences(f),
      owner = result.entities.find(row => row.id === OWNER)!
    assert.equal(
      owner.document[component][property],
      result.entities.find(row => row.id === target)!.relativePath,
      field,
    )
    f.owner = record(16, 17001, 'mobile', { ...fields, [field]: null })
    result = prepareReferences(f)
    owner = result.entities.find(row => row.id === OWNER)!
    assert.equal(owner.document[component][property], null, field)
  }
})
test('a generated NPC cache can retain seed-owned Ammo while its copied inventory contains a different child', () => {
  const f = referenceFixture()
  f.owner = record(16, 17001, 'mobile', {
    ...f.owner.record.fields,
    CRITTER_INVENTORY_NUM: 1,
    CRITTER_INVENTORY_LIST_IDX: sparse(24, [{ slot: 0, value: id('guid', ITEM) }]),
  })
  f.ammo = record(6, 7058, 'mobile', { ...f.ammo.record.fields, FLAGS: 0x1000, ITEM_PARENT: id('guid', OWNER) }, ITEM)
  const copied = record(
    16,
    17001,
    'mobile',
    {
      LOCATION: location(131, 193),
      FLAGS: 0,
      CRITTER_ARROWS: id('guid', ITEM),
      CRITTER_INVENTORY_NUM: 1,
      CRITTER_INVENTORY_LIST_IDX: sparse(24, [{ slot: 0, value: id('guid', COPIED_AMMO) }]),
    },
    COPY,
  )
  const child = record(6, 7058, 'mobile', { ...f.ammo.record.fields, ITEM_PARENT: id('guid', COPY) }, COPIED_AMMO)
  const result = prepareReferences(f, [copied, f.owner, child, f.ammo, f.stock]),
    generated = result.entities.find(row => row.id === COPY)!
  const seedAmmo = result.entities.find(row => row.id === ITEM)!,
    copiedAmmo = result.entities.find(row => row.id === COPIED_AMMO)!
  assert.equal(generated.document.Critter.arrowsId, seedAmmo.relativePath)
  assert.deepEqual(generated.document.Critter.inventory, [{ id: copiedAmmo.relativePath, slot: 0 }])
  assert.notEqual(generated.document.Critter.arrowsId, copiedAmmo.relativePath)
  assert.equal(seedAmmo.document.Item.parent, result.entities.find(row => row.id === OWNER)!.relativePath)
})
test('reference closure retains exact outside stock/Ammo coordinates and requires their loaded geometry', () => {
  const f = referenceFixture()
  f.stock = record(2, 3045, 'mobile', { ...f.stock.record.fields, LOCATION: location(192, 193) }, STOCK)
  assert.throws(
    () => prepareReferences(f, undefined, { includeNonSpatialInventory: true }),
    /unsupported geometry\/loading/,
  )
  const result = prepareReferences(f, undefined, { loadedSectorRegion: { x: 2, y: 3, width: 2, height: 1 } }),
    owner = result.entities.find(row => row.id === OWNER)!
  assert.equal(owner.document.Npc.substituteInventoryId, `Owned/Sector/3/3/Container/${STOCK}.json`)
  assert.deepEqual(result.entities.find(row => row.id === STOCK)!.document.Base.location, [192, 193])
  f.ammo = record(6, 7058, 'mobile', { ...f.ammo.record.fields, LOCATION: location(192, 193) }, ITEM)
  assert.throws(
    () => prepareReferences(f, undefined, { includeNonSpatialInventory: true }),
    /unsupported geometry\/loading/,
  )
})
test('retained references reject missing/wrong-type targets and unsupported ObjectIDs without substituting live objects', () => {
  for (const [field] of RETAINED) {
    const missing = referenceFixture()
    missing.owner = record(16, 17001, 'mobile', { ...missing.owner.record.fields, [field]: id('guid', COPY) })
    assert.throws(() => prepareReferences(missing), new RegExp(`missing/non-.* ${field} reference`))
    const wrong = referenceFixture()
    wrong.owner = record(16, 17001, 'mobile', {
      ...wrong.owner.record.fields,
      [field]: id('guid', field === 'NPC_SUBSTITUTE_INVENTORY' ? ITEM : STOCK),
    })
    assert.throws(() => prepareReferences(wrong), new RegExp(`missing/non-.* ${field} reference`))
    for (const invalid of [id('prototype', 7058), id('blocked')]) {
      const f = referenceFixture()
      f.owner = record(16, 17001, 'mobile', { ...f.owner.record.fields, [field]: invalid })
      assert.throws(() => prepareReferences(f), new RegExp(`invalid ${field} reference identity`))
    }
  }
})

test('explicit unlisted source inventory preserves the object and raw parent/flags without adding an owner list entry', () => {
  const f = fixture(),
    owner = record(16, 17001, 'mobile', {
      ...f.owner.record.fields,
      CRITTER_INVENTORY_NUM: 0,
      CRITTER_INVENTORY_LIST_IDX: sparse(24, []),
    })
  const options = {
    mapName: 'Owned orphan',
    loadedSectorRegion: { x: 2, y: 3, width: 1, height: 1 },
    mobileSources: [owner, f.item],
    prototypes: f.prototypes,
    resolveArt: art,
  }
  assert.throws(() => projection.prepareOriginalEntityRegion(options), /nonreciprocal/)
  const declared = { itemId: ITEM, ownerId: OWNER, sourceSha256: f.item.record.sourceSha256 }
  const result = projection.prepareOriginalEntityRegion({ ...options, reviewedUnlistedItems: [declared] })
  const item = result.entities.find(row => row.id === ITEM)!,
    holder = result.entities.find(row => row.id === OWNER)!
  assert.equal(result.entities.length, 2)
  assert.deepEqual(holder.document.Critter.inventory, [])
  assert.equal(item.document.Item.parent, holder.relativePath)
  assert.equal(item.document.Item.invLocation, 1006)
  assert.deepEqual(item.document.Base.location, [129, 193])
  assert.deepEqual(item.document.Base.flags, ['Inventory'])
  assert.deepEqual(item.provenance.unlistedInventory, {
    ownerPath: holder.relativePath,
    sourceSha256: declared.sourceSha256,
    preservesStoredState: true,
  })
  assert.deepEqual((result.report as any).reviewedUnlistedItems, [declared])
})
test('unlisted declarations reject changed bytes, wrong parent, listed items, missing source and duplicate declarations', () => {
  const f = fixture(),
    owner = record(16, 17001, 'mobile', {
      ...f.owner.record.fields,
      CRITTER_INVENTORY_NUM: 0,
      CRITTER_INVENTORY_LIST_IDX: sparse(24, []),
    })
  const decl = { itemId: ITEM, ownerId: OWNER, sourceSha256: f.item.record.sourceSha256 },
    options = {
      mapName: 'Owned orphan',
      loadedSectorRegion: { x: 2, y: 3, width: 1, height: 1 },
      mobileSources: [owner, f.item],
      prototypes: f.prototypes,
      resolveArt: art,
    }
  for (const declarations of [
    [{ ...decl, sourceSha256: 'f'.repeat(64) }],
    [{ ...decl, ownerId: ITEM }],
    [{ ...decl, itemId: 'absent' }],
    [decl, decl],
  ]) {
    assert.throws(
      () => projection.prepareOriginalEntityRegion({ ...options, reviewedUnlistedItems: declarations }),
      /unlisted inventory/,
    )
  }
  assert.throws(
    () =>
      projection.prepareOriginalEntityRegion({
        ...options,
        mobileSources: [f.owner, f.item],
        reviewedUnlistedItems: [decl],
      }),
    /source mismatch/,
  )
  const changed = record(7, 8001, 'mobile', { ...f.item.record.fields, FLAGS: 0 }, ITEM)
  assert.throws(
    () =>
      projection.prepareOriginalEntityRegion({
        ...options,
        mobileSources: [owner, changed],
        reviewedUnlistedItems: [{ ...decl, sourceSha256: changed.record.sourceSha256 }],
      }),
    /source mismatch/,
  )
})
test('reviewing one orphan does not bless a second unreviewed orphan or mutate source facts during artwork callbacks', () => {
  const f = fixture(),
    owner = record(16, 17001, 'mobile', {
      ...f.owner.record.fields,
      CRITTER_INVENTORY_NUM: 0,
      CRITTER_INVENTORY_LIST_IDX: sparse(24, []),
    })
  const declared = { itemId: ITEM, ownerId: OWNER, sourceSha256: f.item.record.sourceSha256 },
    other = record(7, 8001, 'mobile', { ...f.item.record.fields }, 'BBBBBBBB-CCCC-4DDD-8EEE-FFFFFFFFFFFF')
  const options = {
    mapName: 'Owned orphan',
    loadedSectorRegion: { x: 2, y: 3, width: 1, height: 1 },
    mobileSources: [owner, f.item],
    prototypes: f.prototypes,
    resolveArt: art,
    reviewedUnlistedItems: [declared],
  }
  assert.throws(
    () => projection.prepareOriginalEntityRegion({ ...options, mobileSources: [...options.mobileSources, other] }),
    /nonreciprocal/,
  )
  const before = JSON.stringify([owner.record, f.item.record]),
    sourceHash = declared.sourceSha256
  const result = projection.prepareOriginalEntityRegion({
    ...options,
    resolveArt: raw => {
      declared.sourceSha256 = 'e'.repeat(64)
      return art(raw)
    },
  })
  assert.equal(
    (result.entities.find(row => row.id === ITEM)!.provenance.unlistedInventory as any).sourceSha256,
    sourceHash,
  )
  assert.equal(JSON.stringify([owner.record, f.item.record]), before)
})

function projectileReferenceFixture() {
  const projectilePrototype = record(4, 5048, 'prototype', { CURRENT_AID: 0x40000000, PROJECTILE_PARENT_WEAPON: null }),
    weaponPrototype = record(5, 6117, 'prototype', { CURRENT_AID: 0x60000001, ITEM_PARENT: null }),
    projectile = record(4, 5048, 'mobile', {
      LOCATION: location(128, 192),
      FLAGS: 0,
      PROJECTILE_PARENT_WEAPON: id('guid', ITEM),
    }),
    weapon = record(5, 6117, 'mobile', { LOCATION: location(129, 193), FLAGS: 0, ITEM_PARENT: null }, ITEM),
    prototypes = new Map([
      [5048, projectilePrototype.record],
      [6117, weaponPrototype.record],
    ])
  return { projectilePrototype, weaponPrototype, projectile, weapon, prototypes }
}
function prepareProjectileReferences(
  f: ReturnType<typeof projectileReferenceFixture>,
  rows = [f.projectile, f.weapon],
) {
  return projection.prepareOriginalEntityRegion({
    mapName: 'Owned projectile',
    loadedSectorRegion: { x: 2, y: 3, width: 1, height: 1 },
    mobileSources: rows.map(row => ({ sourceEntry: row.sourceEntry, bytes: row.bytes })),
    prototypes: f.prototypes,
    resolveArt: art,
  })
}
test('projectile parent-weapon projection retains native null and inherited or unresolved GUID states without item ownership', () => {
  const f = projectileReferenceFixture(),
    before = JSON.stringify([f.projectilePrototype.record, f.projectile.record])
  const own = projection.projectOriginalEntity(f.projectile.record, f.projectilePrototype.record, {
    mapName: 'Owned projectile',
    resolveArt: art,
  })
  assert.equal(Object.hasOwn(own.document.Projectile, 'parentWeaponId'), false)
  assert.deepEqual(
    (own.provenance.effectiveFields as Record<string, unknown>).PROJECTILE_PARENT_WEAPON,
    id('guid', ITEM),
  )
  assert.equal(Object.hasOwn(own.document, 'Item'), false)
  const fields = { ...f.projectile.record.fields }
  delete fields.PROJECTILE_PARENT_WEAPON
  const inherited = projection.projectOriginalEntity({ ...f.projectile.record, fields }, f.projectilePrototype.record, {
    mapName: 'Owned projectile',
    resolveArt: art,
  })
  assert.equal(inherited.document.Projectile.parentWeaponId, null)
  for (const value of [null, id('null')]) {
    const result = projection.projectOriginalEntity(
      { ...f.projectile.record, fields: { ...fields, PROJECTILE_PARENT_WEAPON: value } },
      f.projectilePrototype.record,
      { mapName: 'Owned projectile', resolveArt: art },
    )
    assert.equal(Object.hasOwn(result.document.Projectile, 'parentWeaponId'), true)
    assert.equal(result.document.Projectile.parentWeaponId, null)
    assert.deepEqual((result.provenance.effectiveFields as Record<string, unknown>).PROJECTILE_PARENT_WEAPON, value)
  }
  const absentPrototype = { ...f.projectilePrototype.record, fields: { ...f.projectilePrototype.record.fields } }
  delete absentPrototype.fields.PROJECTILE_PARENT_WEAPON
  const absent = projection.projectOriginalEntity({ ...f.projectile.record, fields }, absentPrototype, {
    mapName: 'Owned projectile',
    resolveArt: art,
  })
  assert.equal(Object.hasOwn(absent.document.Projectile, 'parentWeaponId'), false)
  assert.equal(JSON.stringify([f.projectilePrototype.record, f.projectile.record]), before)
})
test('complete projectile census resolves the exact parent weapon reference independently of inventory reciprocity', () => {
  const f = projectileReferenceFixture(),
    before = JSON.stringify([...f.prototypes]),
    result = prepareProjectileReferences(f),
    projectile = result.entities.find(row => row.id === OWNER)!,
    weapon = result.entities.find(row => row.id === ITEM)!
  assert.equal(projectile.document.Projectile.parentWeaponId, weapon.relativePath)
  assert.equal(Object.hasOwn(projectile.document, 'Item'), false)
  assert.equal(weapon.document.Item.parent, null)
  assert.equal(JSON.stringify([...f.prototypes]), before)
  assert.deepEqual(result.files, prepareProjectileReferences(f, [f.weapon, f.projectile]).files)
})
test('projectile references retain non-weapon parents but refuse missing identities and unloaded reference geometry', () => {
  const f = projectileReferenceFixture()
  assert.throws(() => prepareProjectileReferences(f, [f.projectile]), /missing PROJECTILE_PARENT_WEAPON/)
  const other = record(3, 4001, 'prototype', { CURRENT_AID: 0x40000000 })
  f.prototypes.set(4001, other.record)
  const scenery = record(3, 4001, 'mobile', { LOCATION: location(129, 193), FLAGS: 0 }, ITEM)
  const nonWeapon = prepareProjectileReferences(f, [f.projectile, scenery]),
    projectile = nonWeapon.entities.find(row => row.id === OWNER)!,
    parent = nonWeapon.entities.find(row => row.id === ITEM)!
  assert.equal(projectile.document.Projectile.parentWeaponId, parent.relativePath)
  assert.equal(parent.document.Base.type, 'Scenery')
  assert.equal(Object.hasOwn(projectile.document, 'Item'), false)
  const outside = record(5, 6117, 'mobile', { LOCATION: location(192, 193), FLAGS: 0, ITEM_PARENT: null }, ITEM)
  assert.throws(
    () => prepareProjectileReferences(f, [f.projectile, outside]),
    /unloaded stored geometry|unloaded sector|inventory closure/,
  )
})
test('retail5048 projectile projects its explicit null parent weapon from the actual386-byte PRO', {
  skip: process.env.OPENARCANUM_TEST_RETAIL_PROJECTILE_SOURCE !== '1',
}, () => {
  const fs = require('node:fs') as typeof import('node:fs'),
    path = require('node:path') as typeof import('node:path'),
    { createHash } = require('node:crypto') as typeof import('node:crypto'),
    filename = path.resolve(
      __dirname,
      '../../../../local-data/reference/oracle/game/data/proto/005048 - Projectile.pro',
    )
  assert.equal(fs.statSync(filename).size, 386)
  const bytes = fs.readFileSync(filename)
  assert.equal(
    createHash('sha256').update(bytes).digest('hex'),
    '6bf0a03e9939040ef9a1168bc5a65abf53e7c4ebc22ce29b41fb49b333a4274b',
  )
  const native = objects.parseOriginalObject(bytes, {
      storage: 'prototype',
      sourceEntry: 'proto/005048 - Projectile.pro',
    }),
    result = projection.projectOriginalEntity(native, native, {
      mapName: 'Retail projectile',
      prototype: true,
      resolveArt: art,
    })
  assert.equal(native.version, 119)
  assert.equal(native.typeId, 4)
  assert.equal(native.prototype, 5048)
  assert.equal(native.fields.PROJECTILE_PARENT_WEAPON, null)
  assert.equal(native.fieldSpans.PROJECTILE_PARENT_WEAPON!.presence, 0)
  assert.equal(result.document.Projectile.parentWeaponId, null)
  assert.equal(Object.hasOwn(result.document, 'Item'), false)
  assert.equal((result.provenance.effectiveFields as Record<string, unknown>).PROJECTILE_PARENT_WEAPON, null)
  assert.deepEqual(objects.encodeOriginalObject(native), bytes)
})
test('GENERIC_FLAGS 0x20 (ShowHitPoints), weapon/critter/npc/item/visual fields and native cross-type projection', () => {
  assert.deepEqual(projection.projectOriginalFlags('GENERIC_FLAGS', 0x21), ['UsesTorchShieldLocation', 'ShowHitPoints'])
  const genericProto = record(14, 15086, 'prototype', {
    CURRENT_AID: 0x60000001,
    GENERIC_FLAGS: 0x20,
    ITEM_INV_AID: 0x60081080,
    ITEM_USE_AID_FRAGMENT: 0x60082080,
    ITEM_SPELL_1: 150,
    ITEM_SPELL_2: 10000,
    LIGHT_FLAGS: 0x12,
    LIGHT_AID: 0x50000001,
    LIGHT_COLOR: 0xffffff,
    AID: 0x60000002,
    DESTROYED_AID: 0x60000003,
    SHADOW: -1,
  })
  const projectedGeneric = projection.projectOriginalEntity(genericProto.record, genericProto.record, {
    mapName: 'Owned',
    prototype: true,
    resolveArt: art,
  })
  assert.deepEqual(projectedGeneric.document.Generic.flags, ['ShowHitPoints'])
  assert.equal(projectedGeneric.document.Item.invAid, 0x60081080)
  assert.equal(projectedGeneric.document.Item.useAidFragment, 0x60082080)
  assert.deepEqual(projectedGeneric.document.Item.spells, [150, 10000, 0, 0, 0])
  assert.deepEqual(projectedGeneric.document.Visual.light, { flags: 0x12, aid: 0x50000001, color: 0xffffff })
  assert.deepEqual(projectedGeneric.document.Visual.artIds, {
    normal: 0x60000002,
    destroyed: 0x60000003,
    shadow: 0xffffffff,
  })

  const weaponProto = record(5, 6049, 'prototype', {
    CURRENT_AID: 0x60000010,
    WEAPON_PAPER_DOLL_AID: 0x60082080,
    WEAPON_MISSILE_AID: 0x50000002,
    WEAPON_VISUAL_EFFECT_AID: 0x50000003,
    WEAPON_DAMAGE_LOWER_IDX: sparse(4, [{ slot: 0, value: '02000000' }]),
    WEAPON_DAMAGE_UPPER_IDX: sparse(4, [{ slot: 0, value: '08000000' }, { slot: 4, value: '04000000' }]),
    WEAPON_MAGIC_DAMAGE_ADJ_IDX: sparse(4, [{ slot: 0, value: '03000000' }]),
  })
  const projectedWeapon = projection.projectOriginalEntity(weaponProto.record, weaponProto.record, {
    mapName: 'Owned',
    prototype: true,
    resolveArt: art,
  })
  assert.deepEqual(projectedWeapon.document.Weapon.damageLower, [2, 0, 0, 0, 0])
  assert.deepEqual(projectedWeapon.document.Weapon.damageUpper, [8, 0, 0, 0, 4])
  assert.deepEqual(projectedWeapon.document.Weapon.magicDamageAdjustment, [3, 0, 0, 0, 0])
  assert.equal(projectedWeapon.document.Weapon.paperDollAid, 0x60082080)
  assert.equal(projectedWeapon.document.Weapon.missileAid, 0x50000002)
  assert.equal(projectedWeapon.document.Weapon.visualEffectAid, 0x50000003)

  const npcProto = record(16, 27332, 'prototype', {
    CURRENT_AID: 0x20000001,
    CRITTER_BASIC_SKILL_IDX: sparse(4, [{ slot: 2, value: '0c000000' }]),
    CRITTER_TECH_SKILL_IDX: sparse(4, [{ slot: 1, value: '04000000' }]),
    CRITTER_SPELL_TECH_IDX: sparse(4, [{ slot: 0, value: '02000000' }]),
    CRITTER_EFFECTS_IDX: sparse(4, [{ slot: 0, value: '40000000' }]),
    CRITTER_EFFECT_CAUSE_IDX: sparse(4, [{ slot: 0, value: '01000000' }]),
    NPC_DAMAGE_IDX: sparse(4, [{ slot: 0, value: '05000000' }, { slot: 5, value: '0a000000' }]),
  })
  const projectedNpc = projection.projectOriginalEntity(npcProto.record, npcProto.record, {
    mapName: 'Owned',
    prototype: true,
    resolveArt: art,
  })
  assert.equal((projectedNpc.document.Critter.basicSkills as number[])[2], 12)
  assert.equal((projectedNpc.document.Critter.techSkills as number[])[1], 4)
  assert.equal((projectedNpc.document.Critter.spellTech as number[])[0], 2)
  assert.deepEqual(projectedNpc.document.Critter.effects, [{ slot: 0, effectId: 64 }])
  assert.deepEqual(projectedNpc.document.Critter.effectCauses, [{ slot: 0, causeId: 1 }])
  assert.deepEqual(projectedNpc.document.Npc.damage, [5, 0, 0, 0, 0, 10, 0, 0, 0, 0])

  const plainGenericProto = record(14, 15095, 'prototype', { CURRENT_AID: 0x60000001, GENERIC_FLAGS: 0 })
  const foodOverGeneric = record(9, 15095, 'mobile', { LOCATION: location(10, 20), FLAGS: 0 }, ITEM)
  const projectedFood = projection.projectOriginalNativeEntity(foodOverGeneric.record, plainGenericProto.record, {
    mapName: 'Owned',
    resolveArt: art,
  })
  assert.equal(projectedFood.document.Base.type, 'Food')
  assert.equal(projectedFood.document.Base.prototype, 15095)
})
