// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored binary fixtures; no retail objects or artwork.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const formats = require('@openarcanum/original-formats') as typeof import('@openarcanum/original-formats')
const { artwork } = require('./fixtures/original-startup.cts') as import('./fixtures/original-startup.cts').OwnedOriginalStartupFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'), { build } = await import('esbuild')
  const result = await build({ stdin: { contents: "export * from './@openarcanum/agate/src/server/authority/OriginalGenerators.ts'", resolveDir: root, sourcefile: 'owned-generator-content.ts' }, bundle: true, platform: 'node', format: 'cjs', target: 'node24', write: false, external: ['electron', 'workerpool'] })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & { _compile(source: string, filename: string): void }
  compiled.filename = __filename + '.bundle.cjs'; compiled.paths = Module._nodeModulePaths(root); compiled._compile(result.outputFiles[0].text, compiled.filename); api = compiled.exports
})
const hash = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex')
const ids = ['E15F5BEB-54BF-4531-82DA-84DA2BC623FC', '8FE23E52-A582-4716-9C6D-434145336DF5', '682E3D0E-6735-4928-B74C-BAF3C745961C', '41637B00-C67E-4907-A0BD-FDF498C931CA', '66884969-57A0-4896-B591-DD6C406999D7', '9B562A7C-D649-40A1-AD9D-AD410989EF66', '46EB886B-4FF6-4881-AEC8-4D0D63536D68', 'EA7A7968-B92E-4485-B437-8CFA854AB735', '4F2B970C-22D7-40A8-B803-339469D4B8B6', 'E31012F0-6F82-11D4-8F1D-00A0CC6511C6']
function oid(type: number, value: number | string = 0): import('@openarcanum/original-formats').OriginalObjectId {
  const b = Buffer.alloc(24); b.writeInt16LE(type)
  if (typeof value === 'number') b.writeUInt32LE(value, 8)
  else { const [a, c, d, e, f] = value.split('-'); b.writeUInt32LE(parseInt(a!, 16), 8); b.writeUInt16LE(parseInt(c!, 16), 12); b.writeUInt16LE(parseInt(d!, 16), 14); Buffer.from(e! + f!, 'hex').copy(b, 16) }
  return formats.decodeOriginalObjectId(b)
}
function sparse(size: number, values: readonly { slot: number; bytes: Buffer }[]): any {
  const mask: number[] = [0, 0], entries = values.map(row => { mask[row.slot >>> 5] = (mask[row.slot >>> 5]! | 1 << (row.slot & 31)) >>> 0
    return { slot: row.slot, bytes: row.bytes.toString('hex'), value: size === 24 ? formats.decodeOriginalObjectId(row.bytes) : row.bytes.toString('hex') } })
  return { kind: 'sparse-array', elementSize: size, serializedBitsetId: 17, mask, entries }
}
function native(type: string, id: number, sourceEntry: string, storage: 'prototype' | 'mobile', fields: Record<string, any>, guid = ids[0]!): { record: any; bytes: Buffer } {
  const schema = formats.ORIGINAL_OBJECT_SCHEMAS.find(row => row.name === type)!, full: Record<string, any> = {}, sections: any[] = []
  for (const section of schema.sections) {
    const mask = Array(Math.ceil(section.fields.length / 32)).fill(0)
    for (const [bit, field] of section.fields.entries()) if (storage === 'prototype' || Object.hasOwn(fields, field.name)) { full[field.name] = fields[field.name] ?? (Object.hasOwn(fields, field.name) ? null : field.storage === 'i' ? 0 : null); mask[bit >>> 5] = (mask[bit >>> 5]! | 1 << (bit & 31)) >>> 0 }
    sections.push({ name: section.name, mask, source: { offset: 0, length: 0 } })
  }
  const input: any = { format: 'openarcanum-original-object', storage, version: 119, sourceEntry, sourceSha256: '', source: { offset: 0, length: 0 }, prototype: id,
    type, typeId: schema.typeId, prototypeId: storage === 'prototype' ? oid(-1) : oid(1, id), serializedId: storage === 'prototype' ? oid(1, id) : oid(2, guid), fieldCount: storage === 'prototype' ? null : Object.keys(full).length, sections, fields: full, fieldSpans: {} }
  const bytes = formats.encodeOriginalObject(input), record = formats.parseOriginalObject(bytes, { storage, sourceEntry }); return { bytes, record }
}
function fixture() {
  const files = new Map<string, Buffer>(), entities = new Map<string, any>(), world: any[] = [], jsonReads: string[] = [], byteReads: string[] = []
  const put = (path: string, input: unknown): any => { const bytes = Buffer.isBuffer(input) ? Buffer.from(input) : Buffer.from(JSON.stringify(input)); files.set(path, bytes); return { path, sha256: hash(bytes) } }
  const prototypeIds = [17139, 8159, 6117, 10079, 11079, 11106, 7058], types = ['Npc', 'Armor', 'Weapon', 'Food', 'Scroll', 'Scroll', 'Ammo'], childProtos = [8159, 6117, 10079, 10079, 11079, 11106, 7058]
  const mapId = 'Owned', sourcePath = (id: string, type: string) => `${mapId}/Sector/0/0/${type}/${id}.json`, seedId = sourcePath(ids[0]!, 'Npc'), stockId = sourcePath(ids[9]!, 'Container')
  const visualSources: any = { missingArt: put('source/missing.dat', Buffer.alloc(44)), itemGround: put('source/item_ground.mes', Buffer.from('{0}{owned-ground.ART}')), itemInventory: put('source/item_inven.mes', Buffer.from('{0}{owned-inventory.ART}')), arts: [] }
  const artOptions = { missingArt: files.get(visualSources.missingArt.path)!, mes: new Map([['art/item/item_ground.mes', new Map([[0, 'owned-ground.ART']])], ['art/item/item_inven.mes', new Map([[0, 'owned-inventory.ART']])]]) }
  const visuals = new Map<number, any>()
  for (const rawId of [612376608, 603987968, 0x60000000, 0x60001000]) {
    const resolved = formats.resolveOriginalVisualArt(rawId, artOptions), bytes = artwork(Array.from({ length: 8 }, () => ({ width: 3, height: 4 })), { rotations: 8, palettes: [0, 1, 2] })
    const table = 132 + 3 * 1024; for (let index = 0; index < 8; index++) { bytes.writeInt32LE(1, table + index * 28 + 12); bytes.writeInt32LE(3, table + index * 28 + 16) }
    const parsed = formats.parseArt(bytes, resolved.sourceEntry), presented = formats.applyOriginalVisualArtPresentation(resolved, { sourceFlags: parsed.header.flags, storedRotations: parsed.storedRotations, framesPerRotation: parsed.header.framesPerRotation, paletteSlots: parsed.palettes.map(p => p.slot) })
    visuals.set(rawId, presented.visual); visualSources.arts.push({ rawId, sourceEntry: resolved.sourceEntry, file: put(`art/${rawId}.ART`, bytes) })
  }
  const resolveArt = (id: number) => visuals.get(id >>> 0), proto = new Map<number, any>(), prototypes: any[] = []
  const makePrototype = (id: number, type: string) => {
    const source = native(type, id, `owned/${id}.pro`, 'prototype', { CURRENT_AID: type === 'Npc' ? 603987968 : 0x60000000, ITEM_INV_AID: 0x60001000 })
    const projected = formats.projectOriginalEntity(source.record, source.record, { mapName: mapId, prototype: true, resolveArt }); proto.set(id, source.record)
    const descriptor = { prototypeId: id, source: put(`source/${id}.pro`, source.bytes), facts: put(`facts/${id}.json`, source.record), runtime: put(`Prototypes/${type}/${id}.json`, projected.document) }; return descriptor
  }
  for (const [index, id] of prototypeIds.entries()) prototypes.push(makePrototype(id, types[index]!))
  const descriptors: any[] = [], records: any[] = [], raws: any[] = [], effective: any[] = []
  const script = Buffer.alloc(12); script.writeUInt32LE(7); script.set([1, 2, 3, 4], 4); script.writeInt32LE(2816, 8)
  const removed = Buffer.alloc(12); removed.writeUInt32LE(3); removed.set([4, 3, 2, 1], 4)
  const makeMember = (index: number, id: number, type: string, fields: Record<string, any>) => {
    const guid = ids[index]!, source = native(type, id, `owned/${guid}.mob`, 'mobile', fields, guid), p = proto.get(id), f = formats.resolveOriginalEntityFields(source.record, p)
    const projected = formats.projectOriginalEntity(source.record, p, { mapName: mapId, resolveArt }), raw = projected.document, sourceId = sourcePath(guid, type)
    if (type === 'Npc') { raw.Critter!.inventory = childProtos.map((_, slot) => ({ id: sourcePath(ids[slot + 1]!, types[prototypeIds.indexOf(childProtos[slot]!)]!), slot })); raw.Critter!.arrowsId = sourcePath(ids[7]!, 'Ammo'); raw.Npc!.substituteInventoryId = stockId }
    else raw.Item!.parent = seedId
    const facts = { format: 'openarcanum-original-generator-object-facts', version: 1, sourcePath: sourceId, type, prototypeId: id, mobile: source.record, prototype: p, effectiveFields: f }
    const descriptor = { sourceId, source: put(`source/${guid}.mob`, source.bytes), facts: put(`facts/${guid}.json`, facts), runtime: put(`runtime/${guid}.json`, raw) }
    const entity: any = { id: sourceId, sourcePath: sourceId, components: Object.keys(raw).map(name => ({ componentName: name })), map: {} }
    for (const [name, component] of Object.entries(structuredClone(raw))) {
      const value: any = component; if (Array.isArray(value.flags)) value.flags = { _set: new Set(value.flags) }
      if (name === 'Base') { value.location = { x: value.location[0], y: value.location[1] }; value.offset = { x: value.offset[0], y: value.offset[1] } }
      if (name === 'Visual') value.render.flags = { _set: new Set(value.render.flags) }
      entity[name[0]!.toLowerCase() + name.slice(1)] = value
    }
    entities.set(sourceId, entity); world.push({ sourcePath: sourceId, mapId, type, prototype: id, role: 'source' }); records.push(source.record); effective.push(f); raws.push(raw); descriptors.push(descriptor); return descriptor
  }
  const location = { kind: 'int64', low: 12, high: 10 }
  makeMember(0, 17139, 'Npc', { CURRENT_AID: 612376608, LOCATION: location, FLAGS: 0x404032, NPC_FLAGS: 6815810, NPC_GENERATOR_DATA: -1200603008, CRITTER_AUTO_LEVEL_SCHEME: 92, CRITTER_INVENTORY_NUM: 7, CRITTER_INVENTORY_SOURCE: 0,
    CRITTER_INVENTORY_LIST_IDX: sparse(24, childProtos.map((_, slot) => ({ slot, bytes: formats.encodeOriginalObjectId(oid(2, ids[slot + 1]!)) }))), CRITTER_ARROWS: oid(2, ids[7]!), NPC_SUBSTITUTE_INVENTORY: oid(2, ids[9]!), SCRIPTS_IDX: sparse(12, [{ slot: 9, bytes: script }, { slot: 35, bytes: removed }]) })
  for (const [slot, id] of childProtos.entries()) makeMember(slot + 1, id, types[prototypeIds.indexOf(id)]!, { LOCATION: location, FLAGS: 0x1434, ITEM_PARENT: oid(2, ids[0]!), ITEM_INV_LOCATION: slot === 0 ? 1006 : slot === 1 ? 1004 : slot - 2 })
  const quarantinePrototype = makePrototype(6049, 'Weapon'), quarantine = makeMember(8, 6049, 'Weapon', { LOCATION: location, FLAGS: 0x1434, ITEM_PARENT: oid(2, ids[0]!), ITEM_INV_LOCATION: 1004 })
  world.push({ sourcePath: stockId, mapId, type: 'Container', prototype: 1000, role: 'source' })
  const sector = Buffer.concat([Buffer.alloc(4), Buffer.alloc(4096 * 4), Buffer.from([1, 0, 0, 0]), Buffer.from([4, 0, 0xaa, 0]), Buffer.alloc(4 + 12 + 24 + 512 + 4)])
  // No lights/roof/tile scripts; empty sector script and metadata, block mask/footer.
  const tileIndex = 10 * 64 + 12, rawTile = 0x00000080; sector.writeUInt32LE(rawTile, 4 + tileIndex * 4)
  const birthTile = { sector: put('source/0.sec', sector), sourceEntry: 'owned/0.sec', tileNames: put('source/tilename.mes', Buffer.from('{0}{own 5}\n{200}{own 5}')), location: [10, 12], rawId: rawTile, metadata: 0, wading: false, tileScript: null }
  const descriptor: any = { format: 'openarcanum-original-generators', version: 1, profile: 'source-gaylin-generator-copy-v1', sourceProfile: 'archive-editor-mob-v1', mapId,
    seed: descriptors[0], children: descriptors.slice(1, 8), prototypes, visualSources, birthTile, reviewedUnlistedItems: [{ ...quarantine, ownerId: seedId, prototype: quarantinePrototype }] }
  const reader = { world, entities, async readBytes(p: string) { byteReads.push(p); return files.get(p) }, async readJson(p: string) { jsonReads.push(p); return JSON.parse(files.get(p)!.toString('utf8')) } }
  const rewrite = (ref: any, change: (value: any) => void) => { const value = JSON.parse(files.get(ref.path)!.toString('utf8')); change(value); ref.sha256 = put(ref.path, value).sha256 }
  return { files, descriptor, reader, records, raws, effective, jsonReads, byteReads, rewrite, load: () => api.loadOriginalGenerators(descriptor, reader) }
}

test('absent source generator declaration does not access source data', async () => {
  const reader = { async readBytes() { throw new Error('unexpected') }, async readJson() { throw new Error('unexpected') } }
  assert.equal(await api.loadOriginalGenerators(undefined, reader), null); assert.equal(await api.loadOriginalGenerators(null, reader), null)
})
test('shared readers keep thin converter exports and all original native type layouts', () => {
  const fs = require('node:fs') as typeof import('node:fs')
  for (const name of ['OriginalObject', 'OriginalEntityProjection']) assert.ok(fs.readFileSync(path.resolve(__dirname, `../../asset-converter/lib/src/maps/${name}.cts`), 'utf8').includes(`export * from '@openarcanum/original-formats/maps/${name}'`))
  for (const schema of formats.ORIGINAL_OBJECT_SCHEMAS) { const p = native(schema.name, 123, 'owned/full.pro', 'prototype', {}); assert.deepEqual(formats.encodeOriginalObject(p.record), p.bytes) }
})
test('complete source admission reparses bytes, preserves null slots/caches/quarantine, and hashes actual sanitized presentation', async () => {
  const f = fixture(), before = JSON.stringify(f.descriptor), result = await f.load()
  assert.equal(result.copySource.children.length, 7); assert.equal(result.copySource.npc.slots[9].scriptId, 'arcanum:2816')
  assert.deepEqual(result.copySource.npc.slots[35], { scriptId: null, flags: 3, counters: [4, 3, 2, 1] })
  assert.equal(result.copySource.npc.raw.Critter.goldId, null); assert.equal(result.copySource.npc.raw.Critter.arrowsId, f.descriptor.children[6].sourceId)
  assert.equal(result.copySource.npc.raw.Visual.classes.current.race, 'Human'); assert.equal(result.copySource.npc.raw.Critter.stats.race, 'Human')
  assert.equal(result.reviewedUnlistedItems.length, 1); assert.equal(result.reviewedUnlistedItems[0].raw.Item.invLocation, 1004)
  assert.ok(!result.sourceIds.includes(result.reviewedUnlistedItems[0].sourceId)); assert.equal(result.definition.packedData, -1200603008); assert.equal(result.definition.npcFlags, 6815810)
  assert.deepEqual(result.artFrame, { rotation: 4, frame: 0, width: 3, height: 4, hotspot: [1, 3] }); assert.equal(result.birthTileWading, false)
  assert.match(result.templateHash, /^[0-9a-f]{64}$/); assert.equal(Object.isFrozen(result.copySource.npc.raw), true); assert.equal(Object.isFrozen(result.effectiveFields), true)
  assert.equal(JSON.stringify(f.descriptor), before); assert.ok(f.jsonReads.includes(f.descriptor.seed.runtime.path)); assert.equal((await f.load()).identity, result.identity)
  f.reader.entities.get(f.descriptor.seed.sourceId).base.nameIndex = 99; assert.equal(result.copySource.npc.raw.Base.nameIndex, 0)
})
test('strict declaration rejects unknown fields, unsafe paths, duplicate members and unsupported profile before admission', async () => {
  for (const kind of ['unknown', 'version', 'profile', 'path', 'extra-child', 'duplicate-child', 'duplicate-art', 'prototype', 'unknown-art-family']) {
    const f = fixture(), d = f.descriptor
    if (kind === 'unknown') d.callerReviewed = true
    if (kind === 'version') d.version = 2
    if (kind === 'profile') d.sourceProfile = 'packed-native-parity'
    if (kind === 'path') d.seed.source.path = '../source.mob'
    if (kind === 'extra-child') d.children.push(d.children[0])
    if (kind === 'duplicate-child') d.children[1] = d.children[0]
    if (kind === 'duplicate-art') d.visualSources.arts.push(d.visualSources.arts[0])
    if (kind === 'prototype') d.prototypes[0].prototypeId = 17140
    if (kind === 'unknown-art-family') d.visualSources.arts[0].rawId = 0x40000000
    await assert.rejects(f.load(), /Original generators|Original NPC copy/, kind)
  }
})
test('rehashing forged complete facts cannot bypass native source/spans/inheritance validation', async () => {
  for (const kind of ['field', 'span', 'presence', 'source-hash', 'prototype', 'effective-null', 'extra-field']) {
    const f = fixture(); f.rewrite(f.descriptor.seed.facts, value => {
      if (kind === 'field') value.mobile.fields.NPC_WAIT = 9
      if (kind === 'span') value.mobile.fieldSpans.NPC_FLAGS.offset++
      if (kind === 'presence') value.mobile.fieldSpans.LOCATION.presence = 0
      if (kind === 'source-hash') value.mobile.sourceSha256 = '0'.repeat(64)
      if (kind === 'prototype') value.prototype.fields.NAME = 99
      if (kind === 'effective-null') value.effectiveFields.CRITTER_GOLD = { kind: 'null', raw: '0'.repeat(48) }
      if (kind === 'extra-field') value.effectiveFields.UNREVIEWED_FIELD = 0
    }); await assert.rejects(f.load(), /native source|native inheritance/, kind)
  }
})
test('rehashing runtime aliases or adding capability cannot replace original initialization semantics', async () => {
  for (const kind of ['inventory-source', 'child-order', 'cache', 'parent', 'art-fallback', 'capability', 'extra-component', 'prototype-alias']) {
    const f = fixture(), ref = kind === 'parent' ? f.descriptor.children[0].runtime : kind === 'prototype-alias' ? f.descriptor.prototypes[0].runtime : f.descriptor.seed.runtime
    f.rewrite(ref, value => {
      if (kind === 'inventory-source') value.Critter.inventorySource = 5
      if (kind === 'child-order') value.Critter.inventory.reverse()
      if (kind === 'cache') value.Critter.goldId = f.descriptor.children[0].sourceId
      if (kind === 'parent') value.Item.parent = null
      if (kind === 'art-fallback') value.Visual.classes.current.race = 'Elf'
      if (kind === 'capability') value.Critter.equipmentSupported = true
      if (kind === 'extra-component') value.Authority = {}
      if (kind === 'prototype-alias') value.Npc.generatorData = -1
    }); await assert.rejects(f.load(), /projection differs/, kind)
  }
})
test('source admission rejects wrong loaded identity, metadata or aliases even when JSON is valid', async () => {
  for (const kind of ['missing', 'duplicate-world', 'role', 'map', 'component', 'capability', 'pose', 'parent']) {
    const f = fixture(), id = f.descriptor.seed.sourceId, entity = f.reader.entities.get(id)
    if (kind === 'missing') f.reader.entities.delete(id)
    if (kind === 'duplicate-world') f.reader.world.push(f.reader.world[0])
    if (kind === 'role') f.reader.world[0].role = 'controlled-prototype'
    if (kind === 'map') f.reader.world[0].mapId = 'Elsewhere'
    if (kind === 'component') entity.components.pop()
    if (kind === 'capability') entity.critter.equipmentSupported = true
    if (kind === 'pose') entity.base.location.x++
    if (kind === 'parent') f.reader.entities.get(f.descriptor.children[0].sourceId).item.parent = null
    await assert.rejects(f.load(), /loaded|ECS|duplicate/, kind)
  }
})
test('birth metadata and ART bounds are computed from source bytes, not caller booleans', async () => {
  for (const kind of ['wading', 'metadata', 'raw-tile', 'location', 'sector', 'art-filename', 'art-pixels', 'missing-mask', 'unused-art']) {
    const f = fixture(), d = f.descriptor
    if (kind === 'wading') d.birthTile.wading = true
    if (kind === 'metadata') d.birthTile.metadata = 2
    if (kind === 'raw-tile') d.birthTile.rawId++
    if (kind === 'location') d.birthTile.location[0]++
    if (kind === 'sector') d.birthTile.sourceEntry = 'owned/1.sec'
    if (kind === 'art-filename') d.visualSources.arts[0].sourceEntry = 'art/critter/wrong.ART'
    if (kind === 'art-pixels') { const ref = d.visualSources.arts[0].file, b = Buffer.from(f.files.get(ref.path)!); b[b.length - 1] = 18; f.files.set(ref.path, b) }
    if (kind === 'missing-mask') { const ref = d.visualSources.missingArt, b = Buffer.from(f.files.get(ref.path)!); b.writeUInt32LE(0xffffffff, 4); f.files.set(ref.path, b); ref.sha256 = hash(b) }
    if (kind === 'unused-art') d.visualSources.arts.push({ ...d.visualSources.arts[1], rawId: 603987969 })
    await assert.rejects(f.load(), /birth|ART|art|input|mask|Original/, kind)
  }
})
test('captured JSON must equal owned hashed bytes and retained result does not alias reader buffers', async () => {
  const f = fixture(), old = f.reader.readJson
  f.reader.readJson = async p => { const value = await old(p); if (p === f.descriptor.seed.facts.path) value.mobile.fields.NAME = 999; return value }
  await assert.rejects(f.load(), /JSON changed during capture/)
  const g = fixture(), result = await g.load(); for (const b of g.files.values()) b.fill(0)
  assert.equal(result.copySource.npc.raw.Base.type, 'Npc'); assert.deepEqual(result.artFrame.hotspot, [1, 3])
})
test('actual native unsupported script/initializer changes still reject after source/facts/runtime are consistently re-imported', async () => {
  for (const kind of ['auto-level', 'attachment', 'inventory-source']) {
    const f = fixture(), d = f.descriptor.seed, old = f.records[0], fields = structuredClone(old.fields)
    if (kind === 'auto-level') fields.CRITTER_AUTO_LEVEL_SCHEME = 93
    if (kind === 'inventory-source') fields.CRITTER_INVENTORY_SOURCE = 5
    if (kind === 'attachment') { const state = Buffer.alloc(12); state.writeInt32LE(99, 8); fields.SCRIPTS_IDX = sparse(12, [{ slot: 0, bytes: state }]) }
    const b = formats.encodeOriginalObject({ ...old, fields }), parsed = formats.parseOriginalMobile(b, old.sourceEntry)
    f.files.set(d.source.path, b); d.source.sha256 = hash(b)
    f.rewrite(d.facts, value => { value.mobile = parsed; value.effectiveFields = formats.resolveOriginalEntityFields(parsed, value.prototype) })
    if (kind === 'auto-level' || kind === 'inventory-source') {
      const property = kind === 'auto-level' ? 'levelScheme' : 'inventorySource', value = kind === 'auto-level' ? 93 : 5
      f.rewrite(d.runtime, raw => { raw.Critter[property] = value }); f.reader.entities.get(d.sourceId).critter[property] = value
    }
    await assert.rejects(f.load(), /initialization branch|script attachment|inventory\/cache identity/, kind)
  }
})
test('source terrain wading is derived positively and any same-tile native callback rejects bounded initialization', async () => {
  const f = fixture(), ref = f.descriptor.birthTile.tileNames, bytes = Buffer.from('{0}{own 5}\n{200}{own/s 5}')
  f.files.set(ref.path, bytes); ref.sha256 = hash(bytes); f.descriptor.birthTile.metadata = 2; f.descriptor.birthTile.wading = true
  assert.equal((await f.load()).birthTileWading, true)
  const g = fixture(), tile = g.descriptor.birthTile, sector = formats.parseOriginalSector(g.files.get(tile.sector.path)!, tile.sourceEntry), location = 10 * 64 + 12
  const withHook = formats.encodeOriginalSector({ ...sector, tileScripts: [{ ordinal: 0, nodeFlags: 0, location, x: 12, y: 10, flags: 0, counters: 0, scriptId: 44, next: 0, source: { offset: 0, length: 24 } }] })
  g.files.set(tile.sector.path, withHook); tile.sector.sha256 = hash(withHook)
  await assert.rejects(g.load(), /absence of callback differs/)
})
test('final admission rechecks earlier source ECS and world metadata after asynchronous content reads', async () => {
  for (const kind of ['alias', 'registry', 'world']) {
    const f = fixture(), read = f.reader.readBytes, id = f.descriptor.seed.sourceId
    f.reader.readBytes = async p => { const value = await read(p); if (p === f.descriptor.birthTile.tileNames.path) {
      if (kind === 'alias') f.reader.entities.get(id).critter.inventorySource = 5
      if (kind === 'registry') f.reader.entities.delete(id)
      if (kind === 'world') f.reader.world[0].prototype = 17140
    }; return value }
    await assert.rejects(f.load(), /changed during capture/, kind)
  }
})

test('source-facing list/flag/location adapters preserve native alias comparison', async () => {
  const f = fixture(), entity = f.reader.entities.get(f.descriptor.seed.sourceId)
  entity.npc.waypoints = { toPlainObject() { return [] } }
  assert.equal((await f.load()).sourceIds.length, 8)
  entity.npc.waypoints = { toPlainObject() { return [[1, 2]] } }
  await assert.rejects(f.load(), /loaded ECS/)
})

test('converter compatibility wrappers resolve the same compiled shared function instances', async () => {
  const root = path.resolve(__dirname, '../../..'), { build } = await import('esbuild')
  const out = await build({ stdin: { contents: "export * from './@openarcanum/asset-converter/lib/src/maps/OriginalObject.cts';export * as projection from './@openarcanum/asset-converter/lib/src/maps/OriginalEntityProjection.cts'", resolveDir: root }, bundle: true, platform: 'node', format: 'cjs', write: false, external: ['@openarcanum/original-formats/*'] })
  const compiled = new Module(__filename + '.shared.cjs', module) as InstanceType<typeof Module> & { _compile(source: string, filename: string): void }
  compiled.filename = __filename + '.shared.cjs'; compiled.paths = Module._nodeModulePaths(root); compiled._compile(out.outputFiles[0].text, compiled.filename)
  const exported = compiled.exports as typeof formats & { projection: typeof formats }
  assert.equal(exported.parseOriginalMobile, formats.parseOriginalMobile); assert.equal(exported.projection.prepareOriginalEntityRegion, formats.prepareOriginalEntityRegion)
})
