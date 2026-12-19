// SPDX-License-Identifier: GPL-3.0-or-later
// Owned header + complete original-ground-census MOB bytes. The aggregate has
// one real source identity; per-record editor filenames never enter native APIs.
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const writer = require(
  process.env.ORIGINAL_REGION_WRITER_TEST_MODULE || '../../../dist/src/maps/OriginalRegionWriter.cjs',
) as typeof import('../../src/maps/OriginalRegionWriter.cjs')
const objects = require(
  process.env.ORIGINAL_OBJECT_TEST_MODULE || '../../../dist/src/maps/OriginalObject.cjs',
) as typeof import('../../src/maps/OriginalObject.cjs')
const aggregate = require(
  process.env.ORIGINAL_MOBILE_AGGREGATE_TEST_MODULE || '../../../dist/src/maps/OriginalMobileAggregate.cjs',
) as typeof import('../../src/maps/OriginalMobileAggregate.cjs')
const owned =
  require('./original-ground-census.cts') as import('./original-ground-census.cts').OwnedOriginalGroundCensusFixtures
import type { OriginalFieldValue, OriginalObjectId, OriginalSparseArray } from '../../src/maps/OriginalObject.cjs'

const { MAP, PREFIX, OWNER, HELD, OFF, OUTSIDE } = owned
const NATIVE_ORDER = [OUTSIDE, OFF, OWNER, HELD] as const
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
interface FixtureOptions {
  readonly order?: readonly string[]
  readonly headerByte?: number
  readonly outsidePose?: boolean
  /** A reviewed item absent from the owner's list, kept at a loaded location. */
  readonly unlisted?: boolean
  /** Original serialized Food instances may share a Generic prototype. */
  readonly foodFromGeneric?: boolean
  readonly ownerInventorySource?: number
  /** Owned SEC copies extend beyond the initial eager loading neighborhood. */
  readonly regionHeight?: number
}
function paddedId(value: OriginalObjectId, marker: number): OriginalObjectId {
  const bytes = Buffer.from(value.raw, 'hex')
  bytes.fill(marker, 2, 8)
  return objects.decodeOriginalObjectId(bytes)
}
function createOriginalNativeGroundCensusFixture(settings: FixtureOptions = {}) {
  const editor = owned.createOriginalGroundCensusFixture()
  const byGuid = new Map(
    editor.bundle.mobileSources.map(row => {
      const record = objects.parseOriginalObject(row.bytes, { storage: 'mobile', sourceEntry: row.sourceEntry })
      if (record.serializedId.kind !== 'guid') throw Error('owned fixture must contain GUID MOBs')
      const fields: Record<string, OriginalFieldValue> = { ...record.fields }
      if (record.serializedId.id === OUTSIDE && settings.outsidePose)
        fields.LOCATION = { kind: 'int64', high: 72, low: 270 }
      if (record.serializedId.id === HELD) {
        fields.ITEM_PARENT = paddedId(fields.ITEM_PARENT as OriginalObjectId, 0x63)
        if (settings.unlisted) fields.LOCATION = { kind: 'int64', high: 130, low: 260 }
      }
      if (record.serializedId.id === OWNER) {
        if (settings.ownerInventorySource !== undefined)
          fields.CONTAINER_INVENTORY_SOURCE = settings.ownerInventorySource
        if (settings.unlisted) {
          fields.CONTAINER_INVENTORY_NUM = 0
          fields.CONTAINER_INVENTORY_LIST_IDX = null
        } else {
          const inventory = fields.CONTAINER_INVENTORY_LIST_IDX as OriginalSparseArray
          const entries = inventory.entries.map(entry => {
            const value = paddedId(entry.value as OriginalObjectId, 0x74)
            return { ...entry, value, bytes: value.raw }
          })
          fields.CONTAINER_INVENTORY_LIST_IDX = { ...inventory, entries }
        }
      }
      // Distinct nonzero reserved bytes would be lost by normalized ID rebuilding.
      const crossType = settings.foodFromGeneric && record.serializedId.id === HELD
      if (crossType) fields.FOOD_PAD_I_1 = 0
      const schema = objects.ORIGINAL_OBJECT_SCHEMAS[crossType ? 9 : record.typeId]
      const sections = schema.sections.map(section => {
        const mask = Array.from({ length: Math.ceil(section.fields.length / 32) }, () => 0)
        section.fields.forEach((field, bit) => {
          if (Object.hasOwn(fields, field.name)) mask[bit >>> 5] = (mask[bit >>> 5] | (1 << (bit & 31))) >>> 0
        })
        return { name: section.name, mask, source: { offset: 0, length: 0 } }
      })
      const bytes = objects.encodeOriginalObject({
        ...record,
        type: schema.name,
        typeId: schema.typeId,
        sections,
        fieldCount: Object.keys(fields).length,
        prototypeId: paddedId(record.prototypeId, 0x41),
        serializedId: paddedId(record.serializedId, 0x52),
        fields,
      })
      return [record.serializedId.id, { bytes, editorSourceEntry: row.sourceEntry }] as const
    }),
  )
  const header = Buffer.from('102132435465768798a9bacbdcedfe0f', 'hex')
  if (settings.headerByte !== undefined) header[0] = settings.headerByte
  const order = settings.order ?? NATIVE_ORDER
  const aggregateSource = {
    sourceEntry: `Owned/maps/${aggregate.originalMobileAggregateBasename(MAP)}`,
    bytes: Buffer.concat([
      header,
      ...order.map(guid => {
        const value = byGuid.get(guid)
        if (!value) throw Error(`unknown owned GUID ${guid}`)
        return value.bytes
      }),
    ]),
  }
  const parsedAggregate = aggregate.parseOriginalMobileAggregate(aggregateSource.bytes, aggregateSource.sourceEntry)
  const { mobileSources: _mobileSources, expectedMobileEntries: _expectedMobileEntries, ...common } = editor.options
  const reviewedUnlistedItems = settings.unlisted
    ? [{ itemId: HELD, ownerId: OWNER, sourceSha256: hash(byGuid.get(HELD)!.bytes) }]
    : []
  const prototypeSources = editor.bundle.prototypeSources.map(row => {
    if (!settings.foodFromGeneric) return row
    const prototype = objects.parseOriginalPrototype(row.bytes, row.sourceEntry)
    if (prototype.prototype !== 14001) return row
    return {
      ...row,
      bytes: objects.encodeOriginalObject({
        ...prototype,
        fields: { ...prototype.fields, GENERIC_USAGE_BONUS: 17, GENERIC_USAGE_COUNT_REMAINING: 18 },
      }),
    }
  })
  const prototypes = new Map(
    prototypeSources.map(row => {
      const record = objects.parseOriginalPrototype(row.bytes, row.sourceEntry)
      return [record.prototype, record] as const
    }),
  )
  const regionHeight = settings.regionHeight ?? 1
  if (!Number.isSafeInteger(regionHeight) || regionHeight < 1 || regionHeight > 4)
    throw Error('owned region height must be 1..4')
  const sectorSources = Array.from({ length: regionHeight }, (_, row) => ({
    sourceEntry: `${PREFIX}${(BigInt(4 + row) + (2n << 26n)).toString()}.sec`,
    bytes: Buffer.from(editor.bundle.sectorSources[0].bytes),
  }))
  const propertiesBytes = Buffer.from(common.propertiesSource.bytes)
  // Original x/y are transposed into runtime map coordinates: runtime height
  // comes from the original width at byte 8.
  if (regionHeight > 1) propertiesBytes.writeBigInt64LE(BigInt((4 + regionHeight) * 64), 8)
  const options = {
    ...common,
    prototypes,
    aggregateSource,
    reviewedUnlistedItems,
    sectorSources,
    propertiesSource: { ...common.propertiesSource, bytes: propertiesBytes },
    loadedSectorRegion: { ...common.loadedSectorRegion, height: regionHeight },
  }
  const output = writer.prepareOriginalNativeAggregateRegion(options),
    census = output.groundCensus!
  const projectedDocuments = new Map(
    output.entities.entities.map(row => [row.relativePath, JSON.parse(output.files.get(row.relativePath)!.toString())]),
  )
  const bundle = {
    sectorSources,
    aggregateSource,
    prototypeSources,
    resolveArt: editor.bundle.resolveArt,
    projectedDocuments,
  }
  return { editor, options, output, census, bundle, byGuid, parsedAggregate, header }
}
export interface OwnedOriginalNativeGroundCensusFixtures {
  createOriginalNativeGroundCensusFixture: typeof createOriginalNativeGroundCensusFixture
  MAP: typeof MAP
  PREFIX: typeof PREFIX
  OWNER: typeof OWNER
  HELD: typeof HELD
  OFF: typeof OFF
  OUTSIDE: typeof OUTSIDE
  NATIVE_ORDER: typeof NATIVE_ORDER
}
module.exports = { createOriginalNativeGroundCensusFixture, MAP, PREFIX, OWNER, HELD, OFF, OUTSIDE, NATIVE_ORDER }
