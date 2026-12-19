// SPDX-License-Identifier: GPL-3.0-or-later
// Shared independently authored source-byte fixture; no retail objects or art.
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const formats = require('@openarcanum/original-formats') as typeof import('@openarcanum/original-formats')
const { artwork } = require('./original-startup.cts') as import('./original-startup.cts').OwnedOriginalStartupFixtures
const hash = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex')
const ids = [
  'E15F5BEB-54BF-4531-82DA-84DA2BC623FC',
  '8FE23E52-A582-4716-9C6D-434145336DF5',
  '682E3D0E-6735-4928-B74C-BAF3C745961C',
  '41637B00-C67E-4907-A0BD-FDF498C931CA',
  '66884969-57A0-4896-B591-DD6C406999D7',
  '9B562A7C-D649-40A1-AD9D-AD410989EF66',
  '46EB886B-4FF6-4881-AEC8-4D0D63536D68',
  'EA7A7968-B92E-4485-B437-8CFA854AB735',
  '4F2B970C-22D7-40A8-B803-339469D4B8B6',
  'E31012F0-6F82-11D4-8F1D-00A0CC6511C6',
]
function oid(type: number, value: number | string = 0): import('@openarcanum/original-formats').OriginalObjectId {
  const b = Buffer.alloc(24)
  b.writeInt16LE(type)
  if (typeof value === 'number') b.writeUInt32LE(value, 8)
  else {
    const [a, c, d, e, f] = value.split('-')
    b.writeUInt32LE(parseInt(a!, 16), 8)
    b.writeUInt16LE(parseInt(c!, 16), 12)
    b.writeUInt16LE(parseInt(d!, 16), 14)
    Buffer.from(e! + f!, 'hex').copy(b, 16)
  }
  return formats.decodeOriginalObjectId(b)
}
function sparse(size: number, values: readonly { slot: number; bytes: Buffer }[]): any {
  const mask: number[] = [0, 0],
    entries = values.map(row => {
      mask[row.slot >>> 5] = (mask[row.slot >>> 5]! | (1 << (row.slot & 31))) >>> 0
      return {
        slot: row.slot,
        bytes: row.bytes.toString('hex'),
        value: size === 24 ? formats.decodeOriginalObjectId(row.bytes) : row.bytes.toString('hex'),
      }
    })
  return { kind: 'sparse-array', elementSize: size, serializedBitsetId: 17, mask, entries }
}
function native(
  type: string,
  id: number,
  sourceEntry: string,
  storage: 'prototype' | 'mobile',
  fields: Record<string, any>,
  guid = ids[0]!,
): { record: any; bytes: Buffer } {
  const schema = formats.ORIGINAL_OBJECT_SCHEMAS.find(row => row.name === type)!,
    full: Record<string, any> = {},
    sections: any[] = []
  for (const section of schema.sections) {
    const mask = Array(Math.ceil(section.fields.length / 32)).fill(0)
    for (const [bit, field] of section.fields.entries())
      if (storage === 'prototype' || Object.hasOwn(fields, field.name)) {
        full[field.name] =
          fields[field.name] ?? (Object.hasOwn(fields, field.name) ? null : field.storage === 'i' ? 0 : null)
        mask[bit >>> 5] = (mask[bit >>> 5]! | (1 << (bit & 31))) >>> 0
      }
    sections.push({ name: section.name, mask, source: { offset: 0, length: 0 } })
  }
  const input: any = {
    format: 'openarcanum-original-object',
    storage,
    version: 119,
    sourceEntry,
    sourceSha256: '',
    source: { offset: 0, length: 0 },
    prototype: id,
    type,
    typeId: schema.typeId,
    prototypeId: storage === 'prototype' ? oid(-1) : oid(1, id),
    serializedId: storage === 'prototype' ? oid(1, id) : oid(2, guid),
    fieldCount: storage === 'prototype' ? null : Object.keys(full).length,
    sections,
    fields: full,
    fieldSpans: {},
  }
  const bytes = formats.encodeOriginalObject(input),
    record = formats.parseOriginalObject(bytes, { storage, sourceEntry })
  return { bytes, record }
}
function originalGeneratorFixture(api: any, options: { runtimeInventoryProfile?: boolean } = {}) {
  const files = new Map<string, Buffer>(),
    entities = new Map<string, any>(),
    world: any[] = [],
    jsonReads: string[] = [],
    byteReads: string[] = []
  const put = (path: string, input: unknown): any => {
    const bytes = Buffer.isBuffer(input) ? Buffer.from(input) : Buffer.from(JSON.stringify(input))
    files.set(path, bytes)
    return { path, sha256: hash(bytes) }
  }
  const prototypeIds = [17139, 8159, 6117, 10079, 11079, 11106, 7058],
    types = ['Npc', 'Armor', 'Weapon', 'Food', 'Scroll', 'Scroll', 'Ammo'],
    childProtos = [8159, 6117, 10079, 10079, 11079, 11106, 7058]
  const mapId = 'Owned',
    sourcePath = (id: string, type: string) => `${mapId}/Sector/0/0/${type}/${id}.json`,
    seedId = sourcePath(ids[0]!, 'Npc'),
    stockId = sourcePath(ids[9]!, 'Container')
  const visualSources: any = {
    missingArt: put('source/missing.dat', Buffer.alloc(44)),
    itemGround: put('source/item_ground.mes', Buffer.from('{0}{owned-ground.ART}')),
    itemInventory: put('source/item_inven.mes', Buffer.from('{0}{owned-inventory.ART}')),
    arts: [],
  }
  const artOptions = {
    missingArt: files.get(visualSources.missingArt.path)!,
    mes: new Map([
      ['art/item/item_ground.mes', new Map([[0, 'owned-ground.ART']])],
      ['art/item/item_inven.mes', new Map([[0, 'owned-inventory.ART']])],
    ]),
  }
  const visuals = new Map<number, any>()
  for (const rawId of [612376608, 603987968, 0x60000000, 0x60001000]) {
    const resolved = formats.resolveOriginalVisualArt(rawId, artOptions),
      bytes = artwork(
        Array.from({ length: 8 }, () => ({ width: 3, height: 4 })),
        { rotations: 8, palettes: [0, 1, 2] },
      )
    const table = 132 + 3 * 1024
    for (let index = 0; index < 8; index++) {
      bytes.writeInt32LE(1, table + index * 28 + 12)
      bytes.writeInt32LE(3, table + index * 28 + 16)
    }
    const parsed = formats.parseArt(bytes, resolved.sourceEntry),
      presented = formats.applyOriginalVisualArtPresentation(resolved, {
        sourceFlags: parsed.header.flags,
        storedRotations: parsed.storedRotations,
        framesPerRotation: parsed.header.framesPerRotation,
        paletteSlots: parsed.palettes.map(p => p.slot),
      })
    visuals.set(rawId, presented.visual)
    visualSources.arts.push({ rawId, sourceEntry: resolved.sourceEntry, file: put(`art/${rawId}.ART`, bytes) })
  }
  const resolveArt = (id: number) => visuals.get(id >>> 0),
    proto = new Map<number, any>(),
    prototypes: any[] = []
  const makePrototype = (id: number, type: string) => {
    const source = native(type, id, `owned/${id}.pro`, 'prototype', {
      CURRENT_AID: type === 'Npc' ? 603987968 : 0x60000000,
      ITEM_INV_AID: 0x60001000,
      ...(options.runtimeInventoryProfile && type === 'Ammo' ? { ITEM_WEIGHT: 4 } : {}),
    })
    const projected = formats.projectOriginalEntity(source.record, source.record, {
      mapName: mapId,
      prototype: true,
      resolveArt,
    })
    proto.set(id, source.record)
    const descriptor = {
      prototypeId: id,
      source: put(`source/${id}.pro`, source.bytes),
      facts: put(`facts/${id}.json`, source.record),
      runtime: put(`Prototypes/${type}/${id}.json`, projected.document),
    }
    return descriptor
  }
  for (const [index, id] of prototypeIds.entries()) prototypes.push(makePrototype(id, types[index]!))
  const descriptors: any[] = [],
    records: any[] = [],
    raws: any[] = [],
    effective: any[] = []
  const script = Buffer.alloc(12)
  script.writeUInt32LE(7)
  script.set([1, 2, 3, 4], 4)
  script.writeInt32LE(2816, 8)
  const removed = Buffer.alloc(12)
  removed.writeUInt32LE(3)
  removed.set([4, 3, 2, 1], 4)
  const makeMember = (index: number, id: number, type: string, fields: Record<string, any>) => {
    const guid = ids[index]!,
      source = native(type, id, `owned/${guid}.mob`, 'mobile', fields, guid),
      p = proto.get(id),
      f = formats.resolveOriginalEntityFields(source.record, p)
    const projected = formats.projectOriginalEntity(source.record, p, { mapName: mapId, resolveArt }),
      raw = projected.document,
      sourceId = sourcePath(guid, type)
    if (type === 'Npc') {
      raw.Critter!.inventory = childProtos.map((_, slot) => ({
        id: sourcePath(ids[slot + 1]!, types[prototypeIds.indexOf(childProtos[slot]!)]!),
        slot,
      }))
      raw.Critter!.arrowsId = sourcePath(ids[7]!, 'Ammo')
      raw.Npc!.substituteInventoryId = stockId
    } else raw.Item!.parent = seedId
    const facts = {
      format: 'openarcanum-original-generator-object-facts',
      version: 1,
      sourcePath: sourceId,
      type,
      prototypeId: id,
      mobile: source.record,
      prototype: p,
      effectiveFields: f,
    }
    const descriptor = {
      sourceId,
      source: put(`source/${guid}.mob`, source.bytes),
      facts: put(`facts/${guid}.json`, facts),
      runtime: put(`runtime/${guid}.json`, raw),
    }
    const entity: any = {
      id: sourceId,
      sourcePath: sourceId,
      components: Object.keys(raw).map(name => ({ componentName: name })),
      map: {},
    }
    for (const [name, component] of Object.entries(structuredClone(raw))) {
      const value: any = component
      if (Array.isArray(value.flags)) value.flags = { _set: new Set(value.flags) }
      if (name === 'Base') {
        value.location = { x: value.location[0], y: value.location[1] }
        value.offset = { x: value.offset[0], y: value.offset[1] }
      }
      if (name === 'Visual') value.render.flags = { _set: new Set(value.render.flags) }
      entity[name[0]!.toLowerCase() + name.slice(1)] = value
    }
    entities.set(sourceId, entity)
    world.push({ sourcePath: sourceId, mapId, type, prototype: id, role: 'source' })
    records.push(source.record)
    effective.push(f)
    raws.push(raw)
    descriptors.push(descriptor)
    return descriptor
  }
  const location = { kind: 'int64', low: 12, high: 10 }
  makeMember(0, 17139, 'Npc', {
    CURRENT_AID: 612376608,
    LOCATION: location,
    FLAGS: 0x404032,
    NPC_FLAGS: 6815810,
    NPC_GENERATOR_DATA: -1200603008,
    CRITTER_AUTO_LEVEL_SCHEME: 92,
    CRITTER_INVENTORY_NUM: 7,
    CRITTER_INVENTORY_SOURCE: 0,
    CRITTER_INVENTORY_LIST_IDX: sparse(
      24,
      childProtos.map((_, slot) => ({ slot, bytes: formats.encodeOriginalObjectId(oid(2, ids[slot + 1]!)) })),
    ),
    CRITTER_ARROWS: oid(2, ids[7]!),
    NPC_SUBSTITUTE_INVENTORY: oid(2, ids[9]!),
    SCRIPTS_IDX: sparse(12, [
      { slot: 9, bytes: script },
      { slot: 35, bytes: removed },
    ]),
  })
  for (const [slot, id] of childProtos.entries())
    makeMember(slot + 1, id, types[prototypeIds.indexOf(id)]!, {
      LOCATION: location,
      FLAGS: 0x1434,
      ITEM_PARENT: oid(2, ids[0]!),
      ITEM_INV_LOCATION: slot === 0 ? 1006 : slot === 1 ? 1004 : (slot - 2) * (options.runtimeInventoryProfile ? 2 : 1),
      ...(options.runtimeInventoryProfile && slot === 6 ? { AMMO_QUANTITY: 20 } : {}),
    })
  const quarantinePrototype = makePrototype(6049, 'Weapon'),
    quarantine = makeMember(8, 6049, 'Weapon', {
      LOCATION: location,
      FLAGS: 0x1434,
      ITEM_PARENT: oid(2, ids[0]!),
      ITEM_INV_LOCATION: 1004,
    })
  world.push({ sourcePath: stockId, mapId, type: 'Container', prototype: 1000, role: 'source' })
  const sector = Buffer.concat([
    Buffer.alloc(4),
    Buffer.alloc(4096 * 4),
    Buffer.from([1, 0, 0, 0]),
    Buffer.from([4, 0, 0xaa, 0]),
    Buffer.alloc(4 + 12 + 24 + 512 + 4),
  ])
  // No lights/roof/tile scripts; empty sector script and metadata, block mask/footer.
  const tileIndex = 10 * 64 + 12,
    rawTile = 0x00000080
  sector.writeUInt32LE(rawTile, 4 + tileIndex * 4)
  const birthTile = {
    sector: put('source/0.sec', sector),
    sourceEntry: 'owned/0.sec',
    tileNames: put('source/tilename.mes', Buffer.from('{0}{own 5}\n{200}{own 5}')),
    location: [10, 12],
    rawId: rawTile,
    metadata: 0,
    wading: false,
    tileScript: null,
  }
  const descriptor: any = {
    format: 'openarcanum-original-generators',
    version: 1,
    profile: 'source-gaylin-generator-copy-v1',
    sourceProfile: 'archive-editor-mob-v1',
    mapId,
    seed: descriptors[0],
    children: descriptors.slice(1, 8),
    prototypes,
    visualSources,
    birthTile,
    reviewedUnlistedItems: [{ ...quarantine, ownerId: seedId, prototype: quarantinePrototype }],
  }
  const reader = {
    world,
    entities,
    async readBytes(p: string) {
      byteReads.push(p)
      return files.get(p)
    },
    async readJson(p: string) {
      jsonReads.push(p)
      return JSON.parse(files.get(p)!.toString('utf8'))
    },
  }
  const rewrite = (ref: any, change: (value: any) => void) => {
    const value = JSON.parse(files.get(ref.path)!.toString('utf8'))
    change(value)
    ref.sha256 = put(ref.path, value).sha256
  }
  return {
    files,
    descriptor,
    reader,
    records,
    raws,
    effective,
    jsonReads,
    byteReads,
    rewrite,
    load: () => api.loadOriginalGenerators(descriptor, reader),
  }
}

module.exports = { originalGeneratorFixture, native, oid, sparse, ids }
export type OwnedOriginalGeneratorsFixtures = {
  originalGeneratorFixture: typeof originalGeneratorFixture
  native: typeof native
  oid: typeof oid
  sparse: typeof sparse
  ids: typeof ids
}
