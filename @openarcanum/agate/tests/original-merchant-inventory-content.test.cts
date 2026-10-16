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
const { oid, ids } = require('./fixtures/original-generators.cts') as import('./fixtures/original-generators.cts').OwnedOriginalGeneratorsFixtures
const fields = (value: unknown) => value as Record<string, any>
interface Ref { path: string; sha256: string }
type Content = import('../dist-types/server/authority/OriginalMerchantInventoryContent').OriginalMerchantInventoryContent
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
const { originalMerchantInventoryFixture } = require('./fixtures/original-merchant-inventory.cts') as import('./fixtures/original-merchant-inventory.cts').OwnedOriginalMerchantInventoryFixtures
const fixture = () => originalMerchantInventoryFixture(api)
test('absent declaration does not access source services', async () => {
  assert.equal(await api.loadOriginalMerchantInventory(null, undefined as unknown as Reader), null)
  assert.equal(await api.loadOriginalMerchantInventory(undefined, undefined as unknown as Reader), null)
})
test('complete binary merchant intake preserves all28 stock and7 copied child fields, original Gold and locked stock without granting capabilities', async () => {
  const f = await fixture(), baseline = structuredClone(f.descriptor), result = await f.load()
  assert.equal(result.fixedItems.length, 28); assert.equal(result.copiedItems.length, 7); assert.equal(result.stockRecipe, 5)
  assert.equal(result.initialStockGold.quantity, 1143); assert.equal(result.initialStockGold.sourceId, f.descriptor.stockItems[0].sourceId)
  assert.equal(fields(result.fixedItems[1]!.raw.Item).discipline, 7); assert.equal(fields(result.fixedItems[1]!.raw.Item).spellManaStore, 13)
  assert.equal(fields(result.fixedItems[27]!.raw.Written).textStartLine, 123); assert.equal(fields(result.fixedItems[27]!.raw.Written).textEndLine, 127)
  assert.deepEqual(result.fixedItems[1]!.sourceFlags, ['CanUseBox', 'NeedsTarget']); assert.deepEqual(result.fixedItems[1]!.weight, { base: 5, magicAdjustment: -1 })
  assert.equal(result.fixedItems[1]!.barter.worth, 37); assert.equal(result.fixedItems[1]!.barter.itemFlags, 0x180)
  assert.deepEqual(result.fixedItems[1]!.footprint, { columns: 2, rows: 2 }, 'inventory49×33 rounds up, independently of3×4 ground frame')
  assert.deepEqual(fields(result.stockRaw.Container).flags, ['Locked']); assert.equal(fields(result.stockRaw.Container).lockDifficulty, 40)
  assert.equal(fields(result.stockRaw.Container).inventorySource, 5); assert.equal(result.fixedItems[0]!.listSlot, 0); assert.equal(result.fixedItems[1]!.barter.inventoryLocation, 2)
  assert.equal(result.copiedItems[0]!.barter.inventoryLocation, 1006); assert.equal(result.copiedItems[1]!.barter.inventoryLocation, 1004)
  for (const row of [...result.fixedItems, ...result.copiedItems]) {
    assert.equal(Object.isFrozen(row.raw.Item), true); assert.equal(Object.isFrozen(row.fields), true); assert.equal(Object.isFrozen(row.sourceFlags), true)
    assert.equal(fields(row.raw.Item).groundTransferSupported, undefined); assert.equal(fields(row.raw.Item).canTake, undefined); assert.equal(fields(row.raw.Item).weightProfile, undefined)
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
  assert.equal(fields(result.fixedItems[0]!.raw.Item).parent, f.descriptor.stockId, 'instance parent still resolves to real source stock')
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
