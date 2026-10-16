// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored native records/artwork; no retail source payloads.
import type { OriginalGeneratorsContent } from '../dist-types/server/authority/OriginalGenerators'
import type { OriginalSocialWorldEntry } from '../dist-types/server/dialogue/OriginalSocialCatalog'
import type { AuthorityEntity } from '../dist-types/server/authority/AuthorityTypes'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'), Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const formats = require('@openarcanum/original-formats') as typeof import('@openarcanum/original-formats')
const { originalGeneratorFixture, native, oid, sparse, ids } = require('./fixtures/original-generators.cts') as import('./fixtures/original-generators.cts').OwnedOriginalGeneratorsFixtures
const { artwork } = require('./fixtures/original-startup.cts') as import('./fixtures/original-startup.cts').OwnedOriginalStartupFixtures
interface Ref { path: string; sha256: string }
interface Item { sourceId: string; listSlot: number; ownerId: string; sourceFlags: readonly string[]; fields: Readonly<Record<string, unknown>>;
  raw: Record<string, any>; footprint: { columns: number; rows: number }; weight: { base: number; magicAdjustment: number };
  barter: { type: number; worth: number; itemFlags: number; inventoryLocation: number }; slots: Record<string, unknown> }
interface Content { identity: string; stockId: string; stockRecipe: number; generatorIdentity: string; fixedItems: readonly Item[]; copiedItems: readonly Item[];
  initialStockGold: { sourceId: string; quantity: number }; stockRaw: Record<string, any>; sourceHashes: Readonly<Record<string, string>> }
interface Reader { world: OriginalSocialWorldEntry[]; entities: Map<string, AuthorityEntity>; generator: OriginalGeneratorsContent; inventorySources: ReadonlyMap<string, number>;
  readBytes(path: string): Promise<Uint8Array | undefined>; readJson(path: string): Promise<unknown> }
let api: { loadOriginalMerchantInventory(value: unknown, reader: Reader): Promise<Content | null>; assertOriginalMerchantInventoryContent(value: unknown): void;
  loadOriginalGenerators(value: unknown, reader: unknown): Promise<OriginalGeneratorsContent>; loadOriginalInventorySources(value: unknown, reader: unknown): Promise<ReadonlyMap<string, number>> }
before(async () => {
  const root = path.resolve(__dirname, '../../..'), { build } = await import('esbuild')
  const result = await build({ stdin: { contents: "export * from './server/authority/OriginalMerchantInventoryContent'; export * from './server/authority/OriginalGenerators'; export * from './server/authority/OriginalInventorySources';",
    resolveDir: path.join(root, '@openarcanum/agate/src'), sourcefile: 'owned-merchant-content.ts' }, bundle: true, platform: 'node', format: 'cjs', target: 'node24', write: false, external: ['electron', 'workerpool'] })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & { _compile(source: string, filename: string): void }; compiled.filename = __filename + '.bundle.cjs'; compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename); api = compiled.exports
})
const hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex')
const identity = (number: number) => `A0000000-0000-4000-8000-${String(number).padStart(12, '0')}`
async function fixture() {
  const f = originalGeneratorFixture(api), files: Map<string, Buffer> = f.files, mapId = 'Owned', entities = f.reader.entities as Map<string, AuthorityEntity>
  const stockId = `Owned/Sector/0/0/Container/${ids[9]}.json`, sourceNpcId: string = f.descriptor.seed.sourceId
  const put = (name: string, value: unknown): Ref => { const b = Buffer.isBuffer(value) ? Buffer.from(value) : Buffer.from(JSON.stringify(value)); files.set(name, b); return { path: name, sha256: hash(b) } }
  const resolveVisuals = new Map<number, Record<string, unknown>>(), visual = f.descriptor.visualSources
  const inventoryArt = visual.arts.find((row: any) => row.rawId === 0x60001000)
  inventoryArt.file = put(inventoryArt.file.path, artwork(Array.from({ length: 8 }, () => ({ width: 49, height: 33 })), { rotations: 8, palettes: [0, 1, 2] }))
  const container = put('source/container.mes', Buffer.from('{0}{owned-chest.ART}'))
  const options = { mes: new Map([['art/item/item_ground.mes', new Map([[0, 'owned-ground.ART']])], ['art/item/item_inven.mes', new Map([[0, 'owned-inventory.ART']])], ['art/container/container.mes', new Map([[0, 'owned-chest.ART']])]]) }
  const arts = visual.arts.filter((row: any) => row.rawId >>> 28 === 6).map((row: any) => structuredClone(row))
  const chest = artwork(Array.from({ length: 8 }, () => ({ width: 35, height: 48 })), { rotations: 8, palettes: [0] })
  arts.push({ rawId: 0x70000000, sourceEntry: 'art/container/owned-chest.ART', file: put('art/chest.ART', chest) })
  for (const row of arts) {
    const resolved = formats.resolveOriginalVisualArt(row.rawId, options), parsed = formats.parseArt(files.get(row.file.path)!, row.sourceEntry)
    resolveVisuals.set(row.rawId, formats.applyOriginalVisualArtPresentation(resolved, { sourceFlags: parsed.header.flags, storedRotations: parsed.storedRotations,
      framesPerRotation: parsed.header.framesPerRotation, paletteSlots: parsed.palettes.map(row => row.slot), sourceSha256: parsed.sha256 }).visual)
  }
  const resolveArt = (id: number) => resolveVisuals.get(id >>> 0)!
  const prototypes: any[] = f.descriptor.prototypes.filter((row: any) => row.prototypeId !== 17139), records = new Map<number, any>()
  for (const row of prototypes) records.set(row.prototypeId, JSON.parse(files.get(row.facts.path)!.toString()))
  const extra = [[9076, 'Gold'], [10080, 'Food'], [15158, 'Generic'], [14099, 'Written']] as const
  let stockPrototype: any
  for (const [id, type] of [...extra, [3045, 'Container']] as readonly (readonly [number, string])[]) {
    const p = native(type, id, `owned/${id}.pro`, 'prototype', { CURRENT_AID: type === 'Container' ? 0x70000000 : 0x60000000, ITEM_INV_AID: 0x60001000,
      ITEM_WEIGHT: 5, ITEM_MAGIC_WEIGHT_ADJ: -1, ITEM_WORTH: 37, ITEM_MAGIC_TECH_COMPLEXITY: -40, ITEM_FLAGS: 0x180,
      ITEM_DISCIPLINE: 7, ITEM_SPELL_MANA_STORE: 13, WRITTEN_TEXT_START_LINE: 123, WRITTEN_TEXT_END_LINE: 127, CONTAINER_INVENTORY_SOURCE: 5 })
    const raw = formats.projectOriginalEntity(p.record, p.record, { mapName: mapId, prototype: true, resolveArt }).document
    const declaration = { prototypeId: id, source: put(`source/${id}.pro`, p.bytes), facts: put(`facts/${id}.json`, p.record), runtime: put(`Prototypes/${type}/${id}.json`, raw) }
    records.set(id, p.record); if (type !== 'Container') prototypes.push(declaration); else stockPrototype = declaration
  }
  const map = { id: mapId, entityManager: { entities } }
  const install = (sourceId: string, raw: Record<string, any>) => {
    const entity: any = { id: sourceId, sourcePath: sourceId, map, components: Object.keys(raw).map(componentName => ({ componentName })) }
    for (const [name, value] of Object.entries(structuredClone(raw))) entity[name[0]!.toLowerCase() + name.slice(1)] = value
    entities.set(sourceId, entity); return entity
  }
  for (const entity of entities.values()) Reflect.set(entity, 'map', map)
  const stockItems: any[] = [], raws: Record<string, any>[] = [], mobiles: any[] = []
  for (let slot = 0; slot < 28; slot++) {
    const type = slot === 0 ? 'Gold' : slot === 26 ? 'Generic' : slot === 27 ? 'Written' : 'Food', prototypeId = type === 'Gold' ? 9076 : type === 'Generic' ? 15158 : type === 'Written' ? 14099 : 10080
    const id = identity(slot + 1), sourceId = `Owned/Sector/0/0/${type}/${id}.json`, source = native(type, prototypeId, `owned/${id}.mob`, 'mobile', {
      LOCATION: { kind: 'int64', low: 12, high: 10 }, FLAGS: 0x1434, ITEM_PARENT: oid(2, ids[9]), ITEM_INV_LOCATION: slot ? slot + 1 : 0,
      ...(type === 'Gold' ? { GOLD_QUANTITY: 1143, ITEM_FLAGS: 0, ITEM_WEIGHT: 1 } : {}) }, id)
    const p = records.get(prototypeId), effectiveFields = formats.resolveOriginalEntityFields(source.record, p), raw = formats.projectOriginalEntity(source.record, p, { mapName: mapId, resolveArt }).document
    raw.Item!.parent = stockId
    const facts = { format: 'openarcanum-original-merchant-item-facts', version: 1, sourcePath: sourceId, type, prototypeId, mobile: source.record, prototype: p, effectiveFields }
    stockItems.push({ sourceId, source: put(`source/${id}.mob`, source.bytes), facts: put(`facts/${id}.json`, facts), runtime: put(sourceId, raw) })
    install(sourceId, raw); f.reader.world.push({ sourcePath: sourceId, mapId, type, prototype: prototypeId, role: 'source' }); raws.push(raw); mobiles.push(source.record)
  }
  const stockSource = native('Container', 3045, 'owned/stock.mob', 'mobile', { LOCATION: { kind: 'int64', low: 12, high: 10 }, CONTAINER_FLAGS: 1, CONTAINER_LOCK_DIFFICULTY: 40,
    CONTAINER_INVENTORY_NUM: 28, CONTAINER_INVENTORY_LIST_IDX: sparse(24, stockItems.map((row, slot) => ({ slot, bytes: formats.encodeOriginalObjectId(oid(2, identity(slot + 1))) }))) }, ids[9])
  const stockProto = records.get(3045), stockRaw = formats.projectOriginalEntity(stockSource.record, stockProto, { mapName: mapId, resolveArt }).document
  stockRaw.Container!.inventory = stockItems.map((row, slot) => ({ id: row.sourceId, slot }))
  const stockFacts = { format: 'openarcanum-original-inventory-source-facts', version: 1, sourcePath: stockId, type: 'Container', prototypeId: 3045,
    mobile: stockSource.record, prototype: stockProto, effectiveFields: formats.resolveOriginalEntityFields(stockSource.record, stockProto) }
  const stock = { sourceId: stockId, source: put('source/stock.mob', stockSource.bytes), facts: put('facts/stock.json', stockFacts), runtime: put(stockId, stockRaw), mapId, inventorySource: 5, prototype: stockPrototype }
  const stockWorld = f.reader.world.find((row: any) => row.sourcePath === stockId); stockWorld.prototype = 3045; install(stockId, stockRaw)
  const inventoryDocument = { format: 'openarcanum-original-inventory-sources', version: 1, sourceProfile: 'archive-editor-mob-v1', owners: [stock] }
  const descriptor: any = { format: 'openarcanum-original-merchant-inventory', version: 1, profile: 'source-gaylin-merchant-inventory-v1', sourceProfile: 'archive-editor-mob-v1',
    mapId, sourceNpcId, stockId, generators: put('rules/OriginalGenerators.json', f.descriptor), inventorySources: put('rules/OriginalInventorySources.json', inventoryDocument), stockItems, prototypes,
    visualSources: { itemGround: visual.itemGround, itemInventory: visual.itemInventory, container, arts } }
  const generator = await api.loadOriginalGenerators(f.descriptor, f.reader), inventorySources = await api.loadOriginalInventorySources(inventoryDocument, f.reader)
  const reader: Reader = { ...f.reader, generator, inventorySources }
  const rewrite = (ref: Ref, change: (v: any) => void) => { const value = JSON.parse(files.get(ref.path)!.toString('utf8')); change(value); ref.sha256 = put(ref.path, value).sha256 }
  return { files, descriptor, reader, raw: raws, mobiles, stock, inventoryDocument, generatorDocument: f.descriptor, rewrite,
    load: async () => { const value = await api.loadOriginalMerchantInventory(descriptor, reader); assert.ok(value); return value } }
}
test('absent declaration does not access source services', async () => {
  assert.equal(await api.loadOriginalMerchantInventory(null, undefined as unknown as Reader), null)
  assert.equal(await api.loadOriginalMerchantInventory(undefined, undefined as unknown as Reader), null)
})
test('complete binary merchant intake preserves all28 stock and7 copied child fields, original Gold and locked stock without granting capabilities', async () => {
  const f = await fixture(), baseline = structuredClone(f.descriptor), result = await f.load()
  assert.equal(result.fixedItems.length, 28); assert.equal(result.copiedItems.length, 7); assert.equal(result.stockRecipe, 5)
  assert.equal(result.initialStockGold.quantity, 1143); assert.equal(result.initialStockGold.sourceId, f.descriptor.stockItems[0].sourceId)
  assert.equal(result.fixedItems[1]!.raw.Item.discipline, 7); assert.equal(result.fixedItems[1]!.raw.Item.spellManaStore, 13)
  assert.equal(result.fixedItems[27]!.raw.Written.textStartLine, 123); assert.equal(result.fixedItems[27]!.raw.Written.textEndLine, 127)
  assert.deepEqual(result.fixedItems[1]!.sourceFlags, ['CanUseBox', 'NeedsTarget']); assert.deepEqual(result.fixedItems[1]!.weight, { base: 5, magicAdjustment: -1 })
  assert.equal(result.fixedItems[1]!.barter.worth, 37); assert.equal(result.fixedItems[1]!.barter.itemFlags, 0x180)
  assert.deepEqual(result.fixedItems[1]!.footprint, { columns: 2, rows: 2 }, 'inventory49×33 rounds up, independently of3×4 ground frame')
  assert.deepEqual(result.stockRaw.Container.flags, ['Locked']); assert.equal(result.stockRaw.Container.lockDifficulty, 40)
  assert.equal(result.stockRaw.Container.inventorySource, 5); assert.equal(result.fixedItems[0]!.listSlot, 0); assert.equal(result.fixedItems[1]!.barter.inventoryLocation, 2)
  assert.equal(result.copiedItems[0]!.barter.inventoryLocation, 1006); assert.equal(result.copiedItems[1]!.barter.inventoryLocation, 1004)
  for (const row of [...result.fixedItems, ...result.copiedItems]) {
    assert.equal(Object.isFrozen(row.raw.Item), true); assert.equal(Object.isFrozen(row.fields), true); assert.equal(Object.isFrozen(row.sourceFlags), true)
    assert.equal(row.raw.Item.groundTransferSupported, undefined); assert.equal(row.raw.Item.canTake, undefined); assert.equal(row.raw.Item.weightProfile, undefined)
  }
  assert.deepEqual(f.descriptor, baseline); api.assertOriginalMerchantInventoryContent(result)
  assert.throws(() => api.assertOriginalMerchantInventoryContent(structuredClone(result)), /uncaptured/)
})
test('identity is stable across world, prototype, artwork and recipe iteration order without changing native list order', async () => {
  const f = await fixture(), first = await f.load()
  f.reader.world.reverse(); f.descriptor.prototypes.reverse(); f.descriptor.visualSources.arts.reverse()
  f.reader.inventorySources = new Map([...f.reader.inventorySources].reverse())
  const second = await f.load(); assert.equal(second.identity, first.identity); assert.deepEqual(second.fixedItems.map(row => row.sourceId), first.fixedItems.map(row => row.sourceId))
})
test('strict descriptors reject missing, duplicate, unsafe, unknown and wrong service bindings', async () => {
  for (const kind of ['missing', 'duplicate', 'order', 'unknown', 'path', 'seed', 'stock', 'generator', 'recipe'] as const) {
    const f = await fixture(), d = f.descriptor
    if (kind === 'missing') d.stockItems.pop()
    if (kind === 'duplicate') d.stockItems[27] = d.stockItems[26]
    if (kind === 'order') [d.stockItems[1], d.stockItems[2]] = [d.stockItems[2], d.stockItems[1]]
    if (kind === 'unknown') d.callerReviewed = true
    if (kind === 'path') d.stockItems[0].source.path = '../source.mob'
    if (kind === 'seed') d.sourceNpcId = d.stockId
    if (kind === 'stock') d.stockId = d.sourceNpcId
    if (kind === 'generator') f.reader.generator = { ...f.reader.generator, identity: '0'.repeat(64) }
    if (kind === 'recipe') f.reader.inventorySources = new Map([[d.stockId, 6]])
    await assert.rejects(f.load(), /Original merchant inventory/, kind)
  }
})
test('all native source fields and spans are verified even after forged complete facts are rehashed', async () => {
  for (const kind of ['mana', 'discipline', 'worth', 'span', 'inheritance', 'sourcehash', 'prototype'] as const) {
    const f = await fixture(), item = f.descriptor.stockItems[1]
    f.rewrite(item.facts, v => {
      if (kind === 'mana') v.effectiveFields.ITEM_SPELL_MANA_STORE++
      if (kind === 'discipline') v.effectiveFields.ITEM_DISCIPLINE++
      if (kind === 'worth') v.mobile.fields.ITEM_WORTH = 99
      if (kind === 'span') v.mobile.fieldSpans.ITEM_PARENT.offset++
      if (kind === 'inheritance') v.prototype.fields.ITEM_WEIGHT++
      if (kind === 'sourcehash') v.mobile.sourceSha256 = '0'.repeat(64)
      if (kind === 'prototype') v.prototypeId++
    })
    await assert.rejects(f.load(), /native|inheritance/, kind)
  }
})
test('full runtime components, flags and forward/private owner relationships cannot be narrowed or reapproved', async () => {
  for (const kind of ['mana', 'written', 'flags', 'capability', 'parent', 'component', 'role', 'map'] as const) {
    const f = await fixture(), item = f.descriptor.stockItems[kind === 'written' ? 27 : 1]
    if (kind === 'role') Reflect.set(f.reader.world.find(row => row.sourcePath === item.sourceId)!, 'role', 'controlled-prototype')
    else if (kind === 'map') Reflect.set(f.reader.world.find(row => row.sourcePath === item.sourceId)!, 'mapId', 'Other')
    else f.rewrite(item.runtime, raw => {
      if (kind === 'mana') delete raw.Item.spellManaStore
      if (kind === 'written') raw.Written.textStartLine++
      if (kind === 'flags') raw.Item.flags.push('Identified')
      if (kind === 'capability') raw.Item.groundTransferSupported = true
      if (kind === 'parent') raw.Item.parent = null
      if (kind === 'component') raw.Authority = {}
    })
    await assert.rejects(f.load(), /source|ECS|loaded|projection/, kind)
  }
})
test('footprints require the actual inventory ART selector, original MES filename, source frame and hashed complete pixels', async () => {
  for (const kind of ['mes', 'filename', 'pixels', 'hash', 'unused', 'prototype-missing'] as const) {
    const f = await fixture(), d = f.descriptor, art = d.visualSources.arts.find((row: any) => row.rawId === 0x60001000)
    if (kind === 'mes') { f.files.set(d.visualSources.itemInventory.path, Buffer.from('{0}{wrong.ART}')); d.visualSources.itemInventory.sha256 = hash(f.files.get(d.visualSources.itemInventory.path)!) }
    if (kind === 'filename') art.sourceEntry = 'art/item/wrong.ART'
    if (kind === 'pixels') { const b = f.files.get(art.file.path)!; f.files.set(art.file.path, b.subarray(0, b.length - 1)); art.file.sha256 = hash(f.files.get(art.file.path)!) }
    if (kind === 'hash') art.file.sha256 = '0'.repeat(64)
    if (kind === 'unused') d.visualSources.arts.push({ ...art, rawId: 0x60001010 })
    if (kind === 'prototype-missing') d.prototypes.pop()
    await assert.rejects(f.load(), /ART|changed|prototype|native|pixels|truncated|conflicting/i, kind)
  }
})
test('copied child and complete inventory-source catalogue are revalidated instead of trusting caller service metadata', async () => {
  for (const kind of ['copy-flags', 'copy-fields', 'recipe-omitted', 'source-bytes', 'stock-unlock'] as const) {
    const f = await fixture()
    if (kind === 'copy-flags' || kind === 'copy-fields') f.reader.generator = { ...f.reader.generator, copySource: { ...f.reader.generator.copySource,
      children: f.reader.generator.copySource.children.map((row, index) => index ? row : { ...row, raw: { ...row.raw, Item: { ...(row.raw.Item as object), flags: ['Identified'] } } }) } }
    if (kind === 'recipe-omitted') f.rewrite(f.descriptor.inventorySources, v => { v.owners = [] })
    if (kind === 'source-bytes') f.files.get(f.descriptor.stockItems[0].source.path)![0] ^= 1
    if (kind === 'stock-unlock') {
      f.rewrite(f.stock.runtime, v => { v.Container.flags = [] })
      f.rewrite(f.descriptor.inventorySources, v => { v.owners[0].runtime = f.stock.runtime })
    }
    await assert.rejects(f.load(), /differs|changed|descriptor|aliases/, kind)
  }
})
test('late asynchronous reads reject registry/component/prototype/source-world supersession and mismatched JSON captures', async () => {
  for (const kind of ['registry', 'component', 'prototype', 'world', 'json'] as const) {
    const f = await fixture(), first = f.descriptor.stockItems[0], last = f.descriptor.stockItems[27], read = f.reader.readJson
    f.reader.readJson = async name => {
      const value = await read(name)
      if (name === last.runtime.path) {
        const entity = f.reader.entities.get(first.sourceId)!
        if (kind === 'registry') f.reader.entities.set(first.sourceId, { ...entity } as AuthorityEntity)
        if (kind === 'component') entity.item = { ...entity.item } as AuthorityEntity['item']
        if (kind === 'prototype') Reflect.set(entity, 'prototype', {})
        if (kind === 'world') f.reader.world[0] = { ...f.reader.world[0]!, prototype: 1 }
        if (kind === 'json') return { ...(value as object), Extra: {} }
      }
      return value
    }
    await assert.rejects(f.load(), /changed during capture|JSON|registry|aliases/, kind)
  }
})
test('rehashing a coherent different Gold amount cannot replace the reviewed original1143 stock profile', async () => {
  const f = await fixture(), row = f.descriptor.stockItems[0], source = f.mobiles[0]
  const encoded = formats.encodeOriginalObject({ ...source, fields: { ...source.fields, GOLD_QUANTITY: 1142 } })
  const mobile = formats.parseOriginalMobile(encoded, source.sourceEntry)
  f.files.set(row.source.path, encoded); row.source.sha256 = hash(encoded)
  f.rewrite(row.facts, facts => { facts.mobile = mobile; facts.effectiveFields = formats.resolveOriginalEntityFields(mobile, facts.prototype) })
  f.rewrite(row.runtime, raw => { raw.Gold.quantity = 1142 })
  f.reader.entities.get(row.sourceId)!.gold!.quantity = 1142
  await assert.rejects(f.load(), /original retained1143|original retained 1143/)
})
test('an explicit native null item-PRO parent alias is accepted without normalizing any other field', async () => {
  const f = await fixture(), prototype = f.descriptor.prototypes.find((row: any) => row.prototypeId === 9076)
  f.rewrite(prototype.runtime, raw => { raw.Item.parent = null })
  const result = await f.load(); assert.equal(result.initialStockGold.quantity, 1143)
  assert.equal(result.fixedItems[0]!.raw.Item.parent, f.descriptor.stockId, 'instance parent still resolves to real source stock')
  for (const kind of ['nonnull-runtime', 'other-null-field', 'nonnull-native'] as const) {
    const g = await fixture(), p = g.descriptor.prototypes.find((row: any) => row.prototypeId === 9076)
    g.rewrite(p.runtime, raw => { raw.Item.parent = kind === 'nonnull-runtime' ? 'private-owner' : null; if (kind === 'other-null-field') raw.Item.extraAlias = null })
    if (kind === 'nonnull-native') {
      const source = JSON.parse(g.files.get(p.facts.path)!.toString()), encoded = formats.encodeOriginalObject({ ...source, fields: { ...source.fields, ITEM_PARENT: oid(2, ids[9]) } })
      g.files.set(p.source.path, encoded); p.source.sha256 = hash(encoded)
      const parsed = formats.parseOriginalPrototype(encoded, source.sourceEntry)
      g.rewrite(p.facts, value => { for (const key of Object.keys(value)) delete value[key]; Object.assign(value, parsed) })
    }
    await assert.rejects(g.load(), /complete prototype projection differs/, kind)
  }
})
test('canonical source IDs and runtime basename IDs are pinned separately through exact Manager registrations', async () => {
  const split = (f: Awaited<ReturnType<typeof fixture>>) => {
    const registry = new Map<string, AuthorityEntity>()
    for (const [sourceId, entity] of f.reader.entities) { entity.id = path.basename(sourceId, '.json'); registry.set(entity.id, entity) }
    for (const entity of f.reader.entities.values()) entity.map.entityManager.entities = registry
    return registry
  }
  const f = await fixture(), registry = split(f), first = f.descriptor.stockItems[0], entity = f.reader.entities.get(first.sourceId)!
  assert.notEqual(entity.id, first.sourceId); assert.equal(registry.get(entity.id), entity)
  const result = await f.load(); assert.equal(result.fixedItems[0]!.sourceId, first.sourceId); assert.equal(result.initialStockGold.quantity, 1143)
  const wrong = await fixture(), wrongRegistry = split(wrong), wrongSourceId = wrong.descriptor.stockItems[0].sourceId, target = wrong.reader.entities.get(wrongSourceId)!
  wrongRegistry.set(target.id, { ...target } as AuthorityEntity)
  await assert.rejects(wrong.load(), error => error instanceof Error && error.message.includes(wrongSourceId) && /exact runtime registration/.test(error.message))
  const stale = await fixture(); split(stale)
  const originalRead = stale.reader.readJson, last = stale.descriptor.stockItems[27], old = stale.reader.entities.get(stale.descriptor.stockItems[0].sourceId)!
  stale.reader.readJson = async filename => { const value = await originalRead(filename); if (filename === last.runtime.path) old.id = 'replaced-runtime-id'; return value }
  await assert.rejects(stale.load(), /registry or aliases changed during capture/)
  for (const id of ['', 'x'.repeat(1025), ' leading-space', 'control\nid', 42]) {
    const invalid = await fixture(), invalidSourceId = invalid.descriptor.stockItems[0].sourceId, target = invalid.reader.entities.get(invalidSourceId)!
    Reflect.set(target, 'id', id)
    await assert.rejects(invalid.load(), error => error instanceof Error && error.message.includes(invalidSourceId) && /loaded source object/.test(error.message))
  }
})
