// SPDX-License-Identifier: GPL-3.0-or-later
// Owned raw SEC records over the existing independently authored mobile bytes.
// This reusable fixture registers no tests and never executes a game process.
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
const overlay =
  require('./original-overlay-ground-sources.cts') as import('./original-overlay-ground-sources.cts').OwnedOriginalOverlayGroundSourcesFixtures
interface Settings {
  readonly realGameMap?: boolean
  readonly version?: 2 | 3
  readonly overlayMode?: 'changed' | 'empty' | 'absent'
  readonly offSpellFlags?: number
  readonly lifecycle?: 'keep' | 'delete-off' | 'replace-off' | 'append'
  readonly sectors?: 1 | 2
  /** Owned encoded SEC population for complete multi-chunk image regressions. */
  readonly staticCount?: number
  readonly staticFlags?: number
  readonly staticSceneryFlags?: number
  readonly prototypeSpellFlags?: number
  readonly staticSpellFlags?: number
  readonly ownReference?: import('@openarcanum/original-formats/maps/OriginalObject').OriginalObjectId
  readonly firstStaticId?: import('@openarcanum/original-formats/maps/OriginalObject').OriginalObjectId
  readonly wrongSectorLocation?: boolean
}
const hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex')
function oid(tag: number, payload = 0) {
  const bytes = Buffer.alloc(24, 0x51)
  bytes.writeInt16LE(tag)
  bytes.writeUInt32LE(payload, 8)
  return objects.decodeOriginalObjectId(bytes)
}
function scenery(
  storage: 'prototype' | 'static',
  fields: Record<string, unknown>,
  serializedId = oid(storage === 'prototype' ? 1 : 0, 4000),
) {
  const schema = objects.ORIGINAL_OBJECT_SCHEMAS[3]!,
    values: Record<string, unknown> = {}
  if (storage === 'prototype')
    for (const section of schema.sections)
      for (const field of section.fields) values[field.name] = field.storage === 'i' ? 0 : null
  Object.assign(values, fields)
  const sections = schema.sections.map(section => {
    const mask = Array(Math.ceil(section.fields.length / 32)).fill(0)
    section.fields.forEach((field, bit) => {
      if (Object.hasOwn(values, field.name)) mask[bit >>> 5] = (mask[bit >>> 5] | (1 << (bit & 31))) >>> 0
    })
    return { name: section.name, mask, source: { offset: 0, length: 0 } }
  })
  return objects.encodeOriginalObject({
    format: 'openarcanum-original-object',
    version: 119,
    storage,
    sourceEntry: 'Owned/proto/history-scenery.pro',
    sourceSha256: '',
    source: { offset: 0, length: 0 },
    prototype: 4000,
    type: 'Scenery',
    typeId: 3,
    prototypeId: oid(storage === 'prototype' ? -1 : 1, 4000),
    serializedId,
    fieldCount: storage === 'prototype' ? null : Object.keys(values).length,
    sections,
    fields: values as any,
    fieldSpans: {},
  })
}
let serial = 0
async function createOriginalSourceHistoryFixture(api: any, settings: Settings = {}) {
  const authored = native.createOriginalNativeGroundCensusFixture({ regionHeight: settings.sectors ?? 1 }),
    proSource = {
      sourceEntry: 'Owned/proto/history-scenery.pro',
      bytes: scenery('prototype', {
        CURRENT_AID: 0x20000000,
        AID: 0x20000000,
        SCENERY_FLAGS: 1,
        SPELL_FLAGS: settings.prototypeSpellFlags ?? 0,
      }),
    }
  const prototype = objects.parseOriginalPrototype(proSource.bytes, proSource.sourceEntry),
    prototypes = new Map(authored.options.prototypes)
  prototypes.set(4000, prototype)
  const sectorSources = authored.options.sectorSources.map((source, sectorIndex) => {
    const parsed = sectors.parseOriginalSector(source.bytes, source.sourceEntry),
      x = parsed.sector.x * 64 + 2,
      y = parsed.sector.y * 64 + 3
    const staticCount = settings.staticCount ?? 3
    if (!Number.isSafeInteger(staticCount) || staticCount < 1 || staticCount > 192)
      throw Error('owned SEC static count must be 1..192')
    const records = Array.from({ length: staticCount }, (_, ordinal) =>
      scenery(
        'static',
        {
          LOCATION: { kind: 'int64', low: x + (settings.wrongSectorLocation && sectorIndex === 0 ? 64 : 0), high: y },
          FLAGS: settings.staticFlags ?? 0,
          OFFSET_X: ordinal * 2,
          OFFSET_Y: 0,
          ...(settings.staticSceneryFlags === undefined ? {} : { SCENERY_FLAGS: settings.staticSceneryFlags }),
          ...(settings.staticSpellFlags === undefined ? {} : { SPELL_FLAGS: settings.staticSpellFlags }),
          ...(settings.ownReference ? { SCENERY_WHOS_IN_ME: settings.ownReference } : {}),
        },
        ordinal === 0 && settings.firstStaticId ? settings.firstStaticId : oid(0),
      ),
    )
    const count = Buffer.alloc(4)
    count.writeUInt32LE(records.length)
    return {
      sourceEntry: source.sourceEntry,
      bytes: Buffer.concat([Buffer.from(source.bytes).subarray(0, parsed.spans.objects!.offset), ...records, count]),
    }
  })
  const version = settings.version ?? 2,
    overlayOptions =
      version === 3
        ? overlay.createOriginalOverlayGroundSourcesFixture({
            mode: settings.overlayMode ?? 'empty',
            lifecycle: settings.lifecycle ?? 'keep',
            offSpellFlags: settings.offSpellFlags,
          }).options
        : null
  const baseOptions = overlayOptions ?? authored.options
  const overrides = {
    propertiesSource: authored.options.propertiesSource,
    loadedSectorRegion: authored.options.loadedSectorRegion,
    prototypes,
    sectorSources,
    resolveArt: (raw: number) =>
      raw === 0x20000000
        ? {
            sourceEntry: 'art/owned/history-scenery.ART',
            resourcePath: 'Original/owned/history-scenery',
            visual: {
              type: 'Scenery',
              artIdentityVersion: 1,
              resourcePath: 'Original/owned/history-scenery',
              rawId: raw,
              stage: 'North',
              frame: 0,
            },
            provenance: { owned: true },
          }
        : authored.options.resolveArt(raw),
  }
  const options = { ...baseOptions, ...overrides }
  const output = overlayOptions
      ? writer.prepareOriginalNativeOverlayRegion({ ...overlayOptions, ...overrides })
      : writer.prepareOriginalNativeAggregateRegion({ ...authored.options, ...overrides }),
    census = output.groundCensus!,
    required = new Set(census.prototypes.map(row => row.sourceEntry))
  const stages: { sourceEntry: string; bytes: Uint8Array }[] = []
  if (version === 3)
    for (const key of ['mobileDifferences', 'mobileDeletions', 'dynamicMobiles'] as const) {
      const source = Reflect.get(baseOptions, key) as { sourceEntry: string; bytes: Uint8Array } | null
      if (source) stages.push(source)
    }
  const sourceFiles = [
    ...sectorSources,
    authored.bundle.aggregateSource,
    ...stages,
    ...authored.bundle.prototypeSources,
    proSource,
  ].filter(row => !/\.pro$/i.test(row.sourceEntry) || required.has(row.sourceEntry))
  const files = new Map<string, Buffer>([...output.files].map(([name, value]) => [name, Buffer.from(value)]))
  const put = (name: string, value: unknown) => {
    const bytes = value instanceof Uint8Array ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    files.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const refs = sourceFiles.map((row, index) => ({
    ...put(`OriginalGround/Owned/history/${index}.bin`, row.bytes),
    sourceEntry: row.sourceEntry,
  }))
  const descriptor = {
    format: 'openarcanum-original-ground-sources',
    version,
    maps: [{ mapId: native.MAP, census: put(`${native.MAP}/OriginalGroundCensus.json`, census), sources: refs }],
  }
  const events = settings.realGameMap ? new api.GameEventEmitter() : new EventEmitter(),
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
    gameWorld = settings.realGameMap ? new api.GameWorld(gameEngine, { id: 'owned-source-ground-world' }) : null,
    manager = gameWorld ? gameWorld.entityManager : new api.Manager(gameEngine)
  for (const row of output.entities.prototypes)
    await manager.loadPrototype(String(row.document.Base.prototype), row.relativePath)
  const map: any = gameWorld
      ? new api.GameMap(gameWorld, native.MAP)
      : { id: native.MAP, entityManager: manager, world: { events }, engine: { events } },
    maps = gameWorld ? gameWorld.maps : new Map([[map.id, map]]),
    entries: { entity: any; role: 'source' }[] = []
  if (gameWorld) maps.set(map.id, map)
  const prefix = 'history:' + ++serial + ':'
  for (const [index, row] of output.entities.entities.entries()) {
    const entity = await manager.newEntity(prefix + index, JSON.parse(files.get(row.relativePath)!.toString()))
    entity.sourcePath = row.relativePath
    entity.map = map
    entries.push({ entity, role: 'source' })
  }
  const sources = await api.loadOriginalGroundSources(descriptor, {
    world: () => entries,
    region: (id: string) => (id === native.MAP ? census.loadedSectorRegion : null),
    async readBytes(name: string) {
      return files.get(name)
    },
    async readJson(name: string) {
      const bytes = files.get(name)
      return bytes ? JSON.parse(bytes.toString()) : undefined
    },
  })
  const entities = entries.map(row => row.entity),
    baseline = api.captureOriginalGroundReferences(sources, manager, entities),
    initial = api.captureOriginalRuntimeReferences(sources, baseline, manager, entities),
    initialRows = api.captureOriginalRuntimeInitialRows(initial)
  return {
    manager,
    map,
    maps,
    entries,
    entities,
    sources,
    content: sources,
    baseline,
    initial,
    initialRows,
    files,
    descriptor,
    census,
    output,
    options,
    sourceFiles,
    sectorSources,
    close() {
      initial.dispose()
      baseline.dispose()
      for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
      if (gameWorld) {
        events.removeAllListeners()
        events._queue = {}
        gameWorld.maps.clear()
      }
    },
  }
}
export interface OwnedOriginalSourceHistoryFixtures {
  createOriginalSourceHistoryFixture: typeof createOriginalSourceHistoryFixture
  encodeSourceHistoryScenery: typeof scenery
  MAP: typeof native.MAP
}
module.exports = { createOriginalSourceHistoryFixture, encodeSourceHistoryScenery: scenery, MAP: native.MAP }
