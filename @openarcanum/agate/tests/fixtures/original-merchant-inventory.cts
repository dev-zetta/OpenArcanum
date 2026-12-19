// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored native records/artwork; no retail source payloads.
import type { OriginalGeneratorsContent } from '../../dist-types/server/authority/OriginalGenerators'
import type { OriginalSocialWorldEntry } from '../../dist-types/server/dialogue/OriginalSocialCatalog'
import type { AuthorityEntity } from '../../dist-types/server/authority/AuthorityTypes'
import type { OriginalMerchantInventoryContent } from '../../dist-types/server/authority/OriginalMerchantInventoryContent'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const formats = require('@openarcanum/original-formats') as typeof import('@openarcanum/original-formats')
const { originalGeneratorFixture, native, oid, sparse, ids } =
  require('./original-generators.cts') as import('./original-generators.cts').OwnedOriginalGeneratorsFixtures
const { artwork } = require('./original-startup.cts') as import('./original-startup.cts').OwnedOriginalStartupFixtures
interface Ref {
  path: string
  sha256: string
}
interface Reader {
  world: OriginalSocialWorldEntry[]
  entities: Map<string, AuthorityEntity>
  generator: OriginalGeneratorsContent
  inventorySources: ReadonlyMap<string, number>
  readBytes(path: string): Promise<Uint8Array | undefined>
  readJson(path: string): Promise<unknown>
}
interface MerchantInventoryFixtureApi {
  loadOriginalMerchantInventory(value: unknown, reader: Reader): Promise<OriginalMerchantInventoryContent | null>
  loadOriginalGenerators(value: unknown, reader: unknown): Promise<OriginalGeneratorsContent>
  loadOriginalInventorySources(value: unknown, reader: unknown): Promise<ReadonlyMap<string, number>>
}
const hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex')
const identity = (number: number) => `A0000000-0000-4000-8000-${String(number).padStart(12, '0')}`
async function originalMerchantInventoryFixture(
  api: MerchantInventoryFixtureApi,
  options: { runtimeInventoryProfile?: boolean } = {},
) {
  const f = originalGeneratorFixture(api, options),
    files: Map<string, Buffer> = f.files,
    mapId = 'Owned',
    entities = f.reader.entities as Map<string, AuthorityEntity>
  const stockId = `Owned/Sector/0/0/Container/${ids[9]}.json`,
    sourceNpcId: string = f.descriptor.seed.sourceId
  const put = (name: string, value: unknown): Ref => {
    const b = Buffer.isBuffer(value) ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    files.set(name, b)
    return { path: name, sha256: hash(b) }
  }
  const resolveVisuals = new Map<number, Record<string, unknown>>(),
    visual = f.descriptor.visualSources
  const inventoryArt = visual.arts.find((row: any) => row.rawId === 0x60001000)
  inventoryArt.file = put(
    inventoryArt.file.path,
    artwork(
      Array.from({ length: 8 }, () => ({ width: 49, height: 33 })),
      { rotations: 8, palettes: [0, 1, 2] },
    ),
  )
  const container = put('source/container.mes', Buffer.from('{0}{owned-chest.ART}'))
  const artOptions = {
    mes: new Map([
      ['art/item/item_ground.mes', new Map([[0, 'owned-ground.ART']])],
      ['art/item/item_inven.mes', new Map([[0, 'owned-inventory.ART']])],
      ['art/container/container.mes', new Map([[0, 'owned-chest.ART']])],
    ]),
  }
  const arts = visual.arts.filter((row: any) => row.rawId >>> 28 === 6).map((row: any) => structuredClone(row))
  const chest = artwork(
    Array.from({ length: 8 }, () => ({ width: 35, height: 48 })),
    { rotations: 8, palettes: [0] },
  )
  arts.push({ rawId: 0x70000000, sourceEntry: 'art/container/owned-chest.ART', file: put('art/chest.ART', chest) })
  for (const row of arts) {
    const resolved = formats.resolveOriginalVisualArt(row.rawId, artOptions),
      parsed = formats.parseArt(files.get(row.file.path)!, row.sourceEntry)
    resolveVisuals.set(
      row.rawId,
      formats.applyOriginalVisualArtPresentation(resolved, {
        sourceFlags: parsed.header.flags,
        storedRotations: parsed.storedRotations,
        framesPerRotation: parsed.header.framesPerRotation,
        paletteSlots: parsed.palettes.map(row => row.slot),
        sourceSha256: parsed.sha256,
      }).visual,
    )
  }
  const resolveArt = (id: number) => resolveVisuals.get(id >>> 0)!
  const prototypes: any[] = f.descriptor.prototypes.filter((row: any) => row.prototypeId !== 17139),
    records = new Map<number, any>()
  for (const row of prototypes) records.set(row.prototypeId, JSON.parse(files.get(row.facts.path)!.toString()))
  const extra = [
    [9076, 'Gold'],
    [10080, 'Food'],
    [15158, 'Generic'],
    [14099, 'Written'],
  ] as const
  let stockPrototype: any
  for (const [id, type] of [...extra, [3045, 'Container']] as readonly (readonly [number, string])[]) {
    const p = native(type, id, `owned/${id}.pro`, 'prototype', {
      CURRENT_AID: type === 'Container' ? 0x70000000 : 0x60000000,
      ITEM_INV_AID: 0x60001000,
      ITEM_WEIGHT: 5,
      ITEM_MAGIC_WEIGHT_ADJ: options.runtimeInventoryProfile ? 0 : -1,
      ITEM_WORTH: 37,
      ITEM_MAGIC_TECH_COMPLEXITY: options.runtimeInventoryProfile && type === 'Gold' ? 0 : -40,
      ITEM_FLAGS: 0x180,
      ITEM_DISCIPLINE: options.runtimeInventoryProfile && type === 'Gold' ? 0 : 7,
      ITEM_SPELL_MANA_STORE: options.runtimeInventoryProfile && type === 'Gold' ? 0 : 13,
      WRITTEN_TEXT_START_LINE: 123,
      WRITTEN_TEXT_END_LINE: 127,
      CONTAINER_INVENTORY_SOURCE: 5,
    })
    const raw = formats.projectOriginalEntity(p.record, p.record, {
      mapName: mapId,
      prototype: true,
      resolveArt,
    }).document
    const declaration = {
      prototypeId: id,
      source: put(`source/${id}.pro`, p.bytes),
      facts: put(`facts/${id}.json`, p.record),
      runtime: put(`Prototypes/${type}/${id}.json`, raw),
    }
    records.set(id, p.record)
    if (type !== 'Container') prototypes.push(declaration)
    else stockPrototype = declaration
  }
  const map = { id: mapId, entityManager: { entities } }
  const install = (sourceId: string, raw: Record<string, any>) => {
    const entity: any = {
      id: sourceId,
      sourcePath: sourceId,
      map,
      components: Object.keys(raw).map(componentName => ({ componentName })),
    }
    for (const [name, value] of Object.entries(structuredClone(raw)))
      entity[name[0]!.toLowerCase() + name.slice(1)] = value
    entities.set(sourceId, entity)
    return entity
  }
  for (const entity of entities.values()) Reflect.set(entity, 'map', map)
  const stockItems: any[] = [],
    raws: Record<string, any>[] = [],
    mobiles: any[] = []
  for (let slot = 0; slot < 28; slot++) {
    const type = slot === 0 ? 'Gold' : slot === 26 ? 'Generic' : slot === 27 ? 'Written' : 'Food',
      prototypeId = type === 'Gold' ? 9076 : type === 'Generic' ? 15158 : type === 'Written' ? 14099 : 10080
    const id = identity(slot + 1),
      sourceId = `Owned/Sector/0/0/${type}/${id}.json`,
      source = native(
        type,
        prototypeId,
        `owned/${id}.mob`,
        'mobile',
        {
          LOCATION: { kind: 'int64', low: 12, high: 10 },
          FLAGS: 0x1434,
          ITEM_PARENT: oid(2, ids[9]),
          ITEM_INV_LOCATION: options.runtimeInventoryProfile
            ? Math.floor(slot / 5) * 20 + (slot % 5) * 2
            : slot
              ? slot + 1
              : 0,
          ...(type === 'Gold' ? { GOLD_QUANTITY: 1143, ITEM_FLAGS: 0, ITEM_WEIGHT: 1 } : {}),
        },
        id,
      )
    const p = records.get(prototypeId),
      effectiveFields = formats.resolveOriginalEntityFields(source.record, p),
      raw = formats.projectOriginalEntity(source.record, p, { mapName: mapId, resolveArt }).document
    raw.Item!.parent = stockId
    const facts = {
      format: 'openarcanum-original-merchant-item-facts',
      version: 1,
      sourcePath: sourceId,
      type,
      prototypeId,
      mobile: source.record,
      prototype: p,
      effectiveFields,
    }
    stockItems.push({
      sourceId,
      source: put(`source/${id}.mob`, source.bytes),
      facts: put(`facts/${id}.json`, facts),
      runtime: put(sourceId, raw),
    })
    install(sourceId, raw)
    f.reader.world.push({ sourcePath: sourceId, mapId, type, prototype: prototypeId, role: 'source' })
    raws.push(raw)
    mobiles.push(source.record)
  }
  const stockSource = native(
    'Container',
    3045,
    'owned/stock.mob',
    'mobile',
    {
      LOCATION: { kind: 'int64', low: 12, high: 10 },
      CONTAINER_FLAGS: 1,
      CONTAINER_LOCK_DIFFICULTY: 40,
      CONTAINER_INVENTORY_NUM: 28,
      CONTAINER_INVENTORY_LIST_IDX: sparse(
        24,
        stockItems.map((row, slot) => ({ slot, bytes: formats.encodeOriginalObjectId(oid(2, identity(slot + 1))) })),
      ),
    },
    ids[9],
  )
  const stockProto = records.get(3045),
    stockRaw = formats.projectOriginalEntity(stockSource.record, stockProto, { mapName: mapId, resolveArt }).document
  stockRaw.Container!.inventory = stockItems.map((row, slot) => ({ id: row.sourceId, slot }))
  const stockFacts = {
    format: 'openarcanum-original-inventory-source-facts',
    version: 1,
    sourcePath: stockId,
    type: 'Container',
    prototypeId: 3045,
    mobile: stockSource.record,
    prototype: stockProto,
    effectiveFields: formats.resolveOriginalEntityFields(stockSource.record, stockProto),
  }
  const stock = {
    sourceId: stockId,
    source: put('source/stock.mob', stockSource.bytes),
    facts: put('facts/stock.json', stockFacts),
    runtime: put(stockId, stockRaw),
    mapId,
    inventorySource: 5,
    prototype: stockPrototype,
  }
  const stockWorld = f.reader.world.find((row: any) => row.sourcePath === stockId)
  stockWorld.prototype = 3045
  install(stockId, stockRaw)
  const inventoryDocument = {
    format: 'openarcanum-original-inventory-sources',
    version: 1,
    sourceProfile: 'archive-editor-mob-v1',
    owners: [stock],
  }
  const descriptor: any = {
    format: 'openarcanum-original-merchant-inventory',
    version: 1,
    profile: 'source-gaylin-merchant-inventory-v1',
    sourceProfile: 'archive-editor-mob-v1',
    mapId,
    sourceNpcId,
    stockId,
    generators: put('rules/OriginalGenerators.json', f.descriptor),
    inventorySources: put('rules/OriginalInventorySources.json', inventoryDocument),
    stockItems,
    prototypes,
    visualSources: { itemGround: visual.itemGround, itemInventory: visual.itemInventory, container, arts },
  }
  const generator = await api.loadOriginalGenerators(f.descriptor, f.reader),
    inventorySources = await api.loadOriginalInventorySources(inventoryDocument, f.reader)
  const reader: Reader = { ...f.reader, generator, inventorySources }
  const rewrite = (ref: Ref, change: (v: any) => void) => {
    const value = JSON.parse(files.get(ref.path)!.toString('utf8'))
    change(value)
    ref.sha256 = put(ref.path, value).sha256
  }
  return {
    files,
    descriptor,
    reader,
    raw: raws,
    mobiles,
    stock,
    inventoryDocument,
    generatorDocument: f.descriptor,
    rewrite,
    load: async () => {
      const value = await api.loadOriginalMerchantInventory(descriptor, reader)
      assert.ok(value)
      return value
    },
  }
}

module.exports = { originalMerchantInventoryFixture }
export type OwnedOriginalMerchantInventoryFixtures = {
  originalMerchantInventoryFixture: typeof originalMerchantInventoryFixture
}
