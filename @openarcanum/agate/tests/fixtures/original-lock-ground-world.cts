// SPDX-License-Identifier: GPL-3.0-or-later
// Authored native PRO/SEC/MOB bytes, converted and admitted through real
// Source readers. No runtime field relabeling or retail payload is used.
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const native =
  require('../../../asset-converter/lib/__tests__/fixtures/original-native-ground-census.cts') as import('../../../asset-converter/lib/__tests__/fixtures/original-native-ground-census.cts').OwnedOriginalNativeGroundCensusFixtures
const objects =
  require('@openarcanum/original-formats/maps/OriginalObject') as typeof import('@openarcanum/original-formats/maps/OriginalObject')
const sectors =
  require('@openarcanum/original-formats/maps/OriginalSector') as typeof import('@openarcanum/original-formats/maps/OriginalSector')
const writer =
  require('../../../asset-converter/dist/src/maps/OriginalRegionWriter.cjs') as typeof import('../../../asset-converter/lib/src/maps/OriginalRegionWriter.cjs')
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
function oid(tag: number, value = 0) {
  const bytes = Buffer.alloc(24)
  bytes.writeInt16LE(tag)
  bytes.writeUInt32LE(value, 8)
  if (tag === 2) {
    bytes.writeUInt32LE(0x11223344, 12)
    bytes.writeUInt32LE(0x55667788, 16)
  }
  return objects.decodeOriginalObjectId(bytes)
}
function encode(
  typeId: 1 | 2,
  prototype: number,
  storage: 'prototype' | 'static' | 'mobile',
  fields: Record<string, unknown>,
  objectId = oid(storage === 'prototype' ? 1 : 0, prototype),
) {
  const schema = objects.ORIGINAL_OBJECT_SCHEMAS[typeId],
    all: Record<string, unknown> = {}
  if (storage === 'prototype')
    for (const section of schema.sections)
      for (const field of section.fields) all[field.name] = field.storage === 'i' ? 0 : null
  Object.assign(all, fields)
  const sections = schema.sections.map(section => {
    const mask = Array(Math.ceil(section.fields.length / 32)).fill(0)
    section.fields.forEach((field, bit) => {
      if (Object.hasOwn(all, field.name)) mask[bit >>> 5] = (mask[bit >>> 5] | (1 << (bit & 31))) >>> 0
    })
    return { name: section.name, mask, source: { offset: 0, length: 0 } }
  })
  return objects.encodeOriginalObject({
    format: 'openarcanum-original-object',
    version: 119,
    storage,
    sourceEntry: `Owned/locks/${prototype}.${storage === 'prototype' ? 'pro' : 'mob'}`,
    sourceSha256: '',
    source: { offset: 0, length: 0 },
    prototype,
    type: schema.name,
    typeId,
    prototypeId: oid(storage === 'prototype' ? -1 : 1, prototype),
    serializedId: objectId,
    fieldCount: storage === 'prototype' ? null : Object.keys(all).length,
    sections,
    fields: all as any,
    fieldSpans: {},
  })
}
let serial = 0
async function createOriginalLockGroundWorld(api: any) {
  const base = native.createOriginalNativeGroundCensusFixture(),
    portalAid = 0x30000400,
    chestAid = 0x20000000
  const prototypeSources = [
    {
      sourceEntry: 'Owned/locks/2000.pro',
      bytes: encode(1, 2000, 'prototype', {
        CURRENT_AID: portalAid,
        AID: portalAid,
        PORTAL_FLAGS: 0x21,
        PORTAL_LOCK_DIFFICULTY: -12,
        PORTAL_KEY_ID: 7,
        PORTAL_NOTIFY_NPC: -9,
      }),
    },
    {
      sourceEntry: 'Owned/locks/3001.pro',
      bytes: encode(2, 3001, 'prototype', {
        CURRENT_AID: chestAid,
        AID: chestAid,
        CONTAINER_FLAGS: 0x401,
        CONTAINER_LOCK_DIFFICULTY: 10,
        CONTAINER_KEY_ID: -1,
        CONTAINER_NOTIFY_NPC: 42,
      }),
    },
    {
      sourceEntry: 'Owned/locks/3043.pro',
      bytes: encode(2, 3043, 'prototype', { CURRENT_AID: chestAid, AID: chestAid, CONTAINER_FLAGS: 1 }),
    },
  ]
  const prototypes = new Map(base.options.prototypes)
  for (const row of prototypeSources) {
    const pro = objects.parseOriginalPrototype(row.bytes, row.sourceEntry)
    prototypes.set(pro.prototype, pro)
  }
  const location = { kind: 'int64', low: 260, high: 130 }
  const sectorSources = base.options.sectorSources.map(source => {
    const sector = sectors.parseOriginalSector(source.bytes, source.sourceEntry)
    const records = [
      encode(1, 2000, 'static', { LOCATION: location, PORTAL_LOCK_DIFFICULTY: 17 }),
      encode(1, 2000, 'static', {
        LOCATION: location,
        PORTAL_FLAGS: 0,
        PORTAL_KEY_ID: 0,
        CURRENT_AID: portalAid | (2 << 14),
      }),
      encode(2, 3001, 'static', { LOCATION: location }),
    ]
    const count = Buffer.alloc(4)
    count.writeUInt32LE(records.length)
    return {
      sourceEntry: source.sourceEntry,
      bytes: Buffer.concat([Buffer.from(source.bytes).subarray(0, sector.spans.objects!.offset), ...records, count]),
    }
  })
  const aggregateSource = {
    ...base.options.aggregateSource,
    bytes: Buffer.concat([
      Buffer.from(base.options.aggregateSource.bytes),
      encode(2, 3043, 'mobile', { LOCATION: location }, oid(2, 0x1234)),
      encode(
        2,
        3001,
        'mobile',
        { LOCATION: location, CONTAINER_FLAGS: 2, CONTAINER_LOCK_DIFFICULTY: -33, CONTAINER_NOTIFY_NPC: 0 },
        oid(2, 0x5678),
      ),
    ]),
  }
  const output = writer.prepareOriginalNativeAggregateRegion({
      ...base.options,
      prototypes,
      sectorSources,
      aggregateSource,
    }),
    census = output.groundCensus!
  const required = new Set(census.prototypes.map(row => row.sourceEntry)),
    files = new Map<string, Buffer>([...output.files].map(([name, value]) => [name, Buffer.from(value)]))
  const put = (name: string, value: unknown) => {
    const bytes = value instanceof Uint8Array ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    files.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const sourceFiles = [...sectorSources, aggregateSource, ...base.bundle.prototypeSources, ...prototypeSources].filter(
    row => !/\.pro$/i.test(row.sourceEntry) || required.has(row.sourceEntry),
  )
  const descriptor = {
    format: 'openarcanum-original-ground-sources',
    version: 2,
    maps: [
      {
        mapId: native.MAP,
        census: put(`${native.MAP}/OriginalGroundCensus.json`, census),
        sources: sourceFiles.map((row, i) => ({
          ...put(`OriginalGround/Owned/locks/${i}.bin`, row.bytes),
          sourceEntry: row.sourceEntry,
        })),
      },
    ],
  }
  const events = new EventEmitter(),
    gameEngine = {
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(name: string) {
          const bytes = files.get(name)
          return bytes ? JSON.parse(bytes.toString()) : null
        },
      },
    },
    manager = new api.Manager(gameEngine)
  for (const row of output.entities.prototypes)
    await manager.loadPrototype(String(row.document.Base.prototype), row.relativePath)
  const map: any = { id: native.MAP, entityManager: manager, world: { events }, engine: { events } },
    entries: any[] = []
  for (const [i, row] of output.entities.entities.entries()) {
    const entity = await manager.newEntity(
      `owned-lock-${serial}-${i}`,
      JSON.parse(files.get(row.relativePath)!.toString()),
    )
    entity.sourcePath = row.relativePath
    entity.map = map
    entries.push({ entity, role: 'source' })
  }
  serial++
  const sources = await api.loadOriginalGroundSources(descriptor, {
    world: () => entries,
    region: (id: string) => (id === map.id ? census.loadedSectorRegion : null),
    async readBytes(name: string) {
      return files.get(name)
    },
    async readJson(name: string) {
      const b = files.get(name)
      return b ? JSON.parse(b.toString()) : undefined
    },
  })
  return {
    manager,
    map,
    sources,
    entities: entries.map(row => row.entity),
    files,
    output,
    close() {
      for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
    },
  }
}
export interface OriginalLockGroundWorldFixtures {
  createOriginalLockGroundWorld: typeof createOriginalLockGroundWorld
}
module.exports = { createOriginalLockGroundWorld }
