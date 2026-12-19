// SPDX-License-Identifier: GPL-3.0-or-later
// Independent PRO/SCR/MES/ART authoring. No retail bytes are redistributed.
import type {
  OriginalPotionContent,
  OriginalPotionReader,
} from '../../dist-types/server/authority/OriginalPotionContent'
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const formats = require('@openarcanum/original-formats') as typeof import('@openarcanum/original-formats')
const { native, sparse } =
  require('./original-generators.cts') as import('./original-generators.cts').OwnedOriginalGeneratorsFixtures
const { artwork } = require('./original-startup.cts') as import('./original-startup.cts').OwnedOriginalStartupFixtures
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const ids = [10094, 10154, 10155, 10156],
  counters = [
    [20, 35, 0, 50],
    [80, 37, 0, 80],
    [30, 39, 1, 50],
    [70, 41, 1, 80],
  ]
interface Api {
  loadOriginalPotionContent(value: unknown, reader: OriginalPotionReader): Promise<OriginalPotionContent | null>
  [key: string]: any
}
function originalPotionsFixture(api: Api, options: { held?: boolean } = {}) {
  const files = new Map<string, Buffer>(),
    records = new Map<number, any>(),
    reads: string[] = [],
    mapId = 'Owned',
    actorId = '16086.json'
  const put = (path: string, value: unknown, sourceEntry?: string): any => {
    const bytes = Buffer.isBuffer(value) ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    files.set(path, bytes)
    return { path, sha256: hash(bytes), ...(sourceEntry ? { sourceEntry } : {}) }
  }
  const artTables = new Map([
      ['art/item/item_ground.mes', new Map([[0, 'owned-potion-ground.ART']])],
      ['art/item/item_inven.mes', new Map([[0, 'owned-potion-inventory.ART']])],
    ]),
    visuals = new Map<number, any>(),
    arts: any[] = []
  for (const [rawId, width, height] of [
    [0x60000000, 7, 9],
    [0x60001000, 49, 33],
  ]) {
    const resolved = formats.resolveOriginalVisualArt(rawId!, { mes: artTables }),
      source = put(`source/${rawId}.ART`, artwork([{ width: width!, height: height! }]), resolved.sourceEntry)
    const art = formats.parseArt(files.get(source.path)!, resolved.sourceEntry),
      presented = formats.applyOriginalVisualArtPresentation(resolved, {
        sourceFlags: art.header.flags,
        storedRotations: art.storedRotations,
        framesPerRotation: art.header.framesPerRotation,
        paletteSlots: art.palettes.map(p => p.slot),
        sourceSha256: art.sha256,
      })
    visuals.set(rawId!, presented.visual)
    arts.push({ rawId, source })
  }
  // A small independently authored script with this source identity. Source
  // joins are tested here; executing the retail potion program is a separate
  // actual-supplier Server witness owned by the integration tests.
  const script = Buffer.alloc(64 + 132)
  script.writeInt32LE(1, 52)
  script.writeInt32LE(1, 56)
  script.writeInt32LE(1, 108)
  const prototypes: any[] = [],
    items: any[] = [],
    documents = new Map<number, any>()
  for (const [index, prototypeId] of ids.entries()) {
    const attachment = Buffer.alloc(12)
    attachment.set(counters[index]!, 4)
    attachment.writeInt32LE(30282, 8)
    const raw = native(
      'Food',
      prototypeId,
      `proto/${String(prototypeId).padStart(6, '0')} - Owned Food.pro`,
      'prototype',
      {
        CURRENT_AID: 0x60000000,
        AID: 0x60000000,
        ITEM_INV_AID: 0x60001000,
        SHADOW: -1,
        LIGHT_AID: -1,
        DESTROYED_AID: -1,
        FLAGS: 0x434,
        LOCATION: null,
        OFFSET_X: 0,
        OFFSET_Y: 0,
        ITEM_PARENT: null,
        ITEM_FLAGS: 3146113,
        FOOD_FLAGS: 0,
        ITEM_WEIGHT: 10,
        ITEM_MAGIC_WEIGHT_ADJ: 0,
        ITEM_MAGIC_TECH_COMPLEXITY: counters[index]![3],
        ITEM_INV_LOCATION: 0,
        ITEM_SPELL_MANA_STORE: 0,
        ITEM_SPELL_1: 10000,
        ITEM_SPELL_2: 10000,
        ITEM_SPELL_3: 10000,
        ITEM_SPELL_4: 10000,
        ITEM_SPELL_5: 10000,
        SCRIPTS_IDX: sparse(12, [{ slot: 1, bytes: attachment }]),
        DESCRIPTION: prototypeId - 20,
        HP_PTS: 100,
        HP_ADJ: 0,
        HP_DAMAGE: 0,
        BLIT_ALPHA: 255,
        BLIT_SCALE: 100,
        BLIT_COLOR: 0xffffff,
      },
    )
    records.set(prototypeId, raw.record)
    prototypes.push({ prototypeId, source: put(`source/${prototypeId}.pro`, raw.bytes, raw.record.sourceEntry) })
    const document = formats.projectOriginalEntity(raw.record, raw.record, {
      mapName: mapId,
      prototype: true,
      resolveArt: id => visuals.get(id >>> 0),
    }).document
    document.Base!.location = [0, 0]
    document.Item!.parent = null
    documents.set(prototypeId, structuredClone(document))
    const instance = structuredClone(document)
    instance.Base!.location = [12 + index * 2, 10]
    instance.Base!.offset = [7 - index, -3]
    instance.Item!.invLocation = index * 2
    if (options.held) {
      instance.Item!.parent = actorId
      ;(instance.Base!.flags as string[]).push('Inventory')
    }
    const id = `${mapId}/Sector/0/0/Food/potion-${prototypeId}.json`
    items.push({ id, mapId, prototypeId, document: put(`placements/${prototypeId}.json`, instance) })
  }
  const descriptor: any = {
    format: 'openarcanum-original-potions',
    version: 1,
    profile: 'original-scripted-potions-v1',
    script: { id: 'owned:30282', source: put('source/30282.scr', script, 'scr/30282OwnedPotion.scr') },
    description: put(
      'source/description.mes',
      Buffer.from(ids.map(id => `{${id - 20}}{Owned potion ${id}}`).join('\n')),
      'mes/description.mes',
    ),
    prototypes,
    visualSources: {
      itemGround: put(
        'source/item_ground.mes',
        Buffer.from('{0}{owned-potion-ground.ART}'),
        'art/item/item_ground.mes',
      ),
      itemInventory: put(
        'source/item_inven.mes',
        Buffer.from('{0}{owned-potion-inventory.ART}'),
        'art/item/item_inven.mes',
      ),
      arts,
    },
    items,
  }
  const reader: OriginalPotionReader = {
    async readBytes(name) {
      reads.push(name)
      const bytes = files.get(name)
      return bytes && Buffer.from(bytes)
    },
    async readJson(name) {
      return JSON.parse(files.get(name)!.toString('utf8'))
    },
  }
  const replacePrototype = (id: number, change: (record: any) => void) => {
    const value = structuredClone(records.get(id))
    change(value)
    const bytes = formats.encodeOriginalObject(value),
      row = prototypes.find(row => row.prototypeId === id)
    files.set(row.source.path, bytes)
    row.source.sha256 = hash(bytes)
    records.set(id, formats.parseOriginalPrototype(bytes, row.source.sourceEntry))
  }
  const rewrite = (ref: any, change: (value: any) => void) => {
    const value = JSON.parse(files.get(ref.path)!.toString())
    change(value)
    const next = put(ref.path, value)
    ref.sha256 = next.sha256
  }
  const load = async () => {
    const content = await api.loadOriginalPotionContent(descriptor, reader)
    if (!content) throw Error('Expected owned potion content')
    return content
  }
  const instantiate = async (content: OriginalPotionContent) => {
    const events = new EventEmitter(),
      prototypeDocuments = new Map<string, any>([
        [
          '16086',
          {
            Base: { type: 'Pc', prototype: 16086, location: [10, 10], offset: [0, 0], flags: [] },
            Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] },
            Pc: { flags: [] },
          },
        ],
        [
          '3000',
          {
            Base: { type: 'Container', prototype: 3000, location: [10, 11], offset: [0, 0], flags: [] },
            Container: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] },
          },
        ],
      ])
    for (const template of content.templates)
      prototypeDocuments.set(String(template.prototypeId), structuredClone(template.sourceRaw))
    const manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(prototypeDocuments.get(id))
        },
      },
    })
    for (const id of prototypeDocuments.keys()) await manager.loadPrototype(id, id)
    const tiles = new Map<string, any>(),
      sectors = new Map<string, any>(),
      entities = new Map<string, any>()
    const map: any = {
      id: mapId,
      width: 4,
      height: 4,
      entityManager: manager,
      world: { events },
      engine: { events },
      getTile(x: number, y: number) {
        if (x < 0 || y < 0 || x >= 256 || y >= 256) return undefined
        const key = `${x},${y}`
        if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
        return tiles.get(key)
      },
      getSectorFromLocation(location: any) {
        const key = `${location.x >> 6},${location.y >> 6}`
        if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
        return sectors.get(key)
      },
      isTileBlocked() {
        return false
      },
    }
    const register = (entity: any, id: string) => {
      entity.sourcePath = id
      entity.map = map
      entities.set(id, entity)
      const tile = map.getTile(entity.base.location.x, entity.base.location.y)
      ;(tile[entity.base.type] ??= {})[entity.id] = entity
      map.getSectorFromLocation(entity.base.location).entities.set(entity.id, entity)
      return entity
    }
    const playerRaw: any = {
      Base: { prototype: 16086 },
      Critter: {
        inventory: options.held ? content.items.map((row, slot) => ({ id: row.id, slot })) : [],
        inventoryIndex: options.held ? content.items.length : 0,
        inventorySource: 0,
      },
    }
    const player = register(await manager.newEntity('0', playerRaw), actorId),
      container = register(
        await manager.newEntity('container', {
          Base: { prototype: 3000 },
          Container: { inventory: [], inventoryIndex: 0, inventorySource: 0 },
        }),
        'Owned/container.json',
      )
    for (const [index, source] of content.items.entries())
      register(await manager.newEntity(`potion:${index}`, structuredClone(source.document)), source.id)
    const ownership = new api.InventoryOwnership(map, player, {
        getCarryCapacity: () => 1000,
        canTakeFrom: () => true,
      }),
      transactions = new api.AuthorityItemTransactions(ownership, manager)
    const profile = new api.OriginalPotionInventoryProfile(content, {
      manager,
      entities,
      ownership,
      actorId,
      transactions,
      carryCapacity: () => 1000,
      backgroundId: () => 0,
    })
    const enroll = () => {
      // Ground Food enters the fixed universe before complete grid validation;
      // no initially-held or synthetic birth shortcut is used.
      ownership.bindNativeItemProfile(
        (entity: any) => profile.reviewNativeItem(entity),
        (entity: any) => profile.weight(entity),
      )
      ownership.bindIdentificationProfile((entity: any) => profile.source(entity)?.sourceFlags ?? null)
      ownership.bindOriginalItemGrid(
        (entity: any) => profile.inventoryLocation(entity),
        (snapshot: any, records: any, owners: any) => profile.validateOwnership(snapshot, records, owners),
      )
    }
    const close = () => {
      profile.dispose()
      ownership.clear()
      for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
      for (const entity of [...manager.prototypes.values()]) manager.removeAllComponentsFromEntity(entity)
      manager.prototypes.clear()
      files.clear()
      entities.clear()
      tiles.clear()
      sectors.clear()
      prototypeDocuments.clear()
    }
    return {
      manager,
      map,
      entities,
      player,
      container,
      ownership,
      transactions,
      profile,
      enroll,
      prototypeDocuments,
      close,
    }
  }
  return {
    files,
    records,
    reads,
    descriptor,
    reader,
    documents,
    items,
    counters,
    ids,
    actorId,
    mapId,
    put,
    load,
    rewrite,
    replacePrototype,
    instantiate,
  }
}
module.exports = { originalPotionsFixture }
export type OwnedOriginalPotionsFixtures = { originalPotionsFixture: typeof originalPotionsFixture }
