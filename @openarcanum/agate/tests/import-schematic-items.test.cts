// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored native PRO/MES/ART inputs; no retail bytes.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises'),
  path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto'),
  { crc32 } = require('node:zlib') as typeof import('node:zlib'),
  { pathToFileURL } = require('node:url') as typeof import('node:url')
const { originalInventoryRecipesFixture } =
  require('./fixtures/original-inventory-recipes.cts') as import('./fixtures/original-inventory-recipes.cts').OwnedOriginalInventoryRecipesFixtures
const { native } =
  require('./fixtures/original-generators.cts') as import('./fixtures/original-generators.cts').OwnedOriginalGeneratorsFixtures
const { artwork } =
  require('./fixtures/original-startup.cts') as import('./fixtures/original-startup.cts').OwnedOriginalStartupFixtures
let importer: typeof import('../../../scripts/import/import-schematic-items.mts')
before(async () => {
  importer = await import(pathToFileURL(path.resolve(__dirname, '../../../scripts/import/import-schematic-items.mts')).href)
})
const hash = (v: Uint8Array) => createHash('sha256').update(v).digest('hex')
/** A store-only ZIP fixture, independent of the production reader. */
function storedZip(files: Map<string, Buffer>): Buffer {
  const local: Buffer[] = [],
    central: Buffer[] = []
  let offset = 0
  for (const [entry, bytes] of files) {
    const name = Buffer.from(entry),
      crc = crc32(bytes),
      header = Buffer.alloc(30),
      directory = Buffer.alloc(46)
    header.writeUInt32LE(0x04034b50)
    header.writeUInt16LE(20, 4)
    header.writeUInt32LE(crc, 14)
    header.writeUInt32LE(bytes.length, 18)
    header.writeUInt32LE(bytes.length, 22)
    header.writeUInt16LE(name.length, 26)
    directory.writeUInt32LE(0x02014b50)
    directory.writeUInt16LE(20, 4)
    directory.writeUInt16LE(20, 6)
    directory.writeUInt32LE(crc, 16)
    directory.writeUInt32LE(bytes.length, 20)
    directory.writeUInt32LE(bytes.length, 24)
    directory.writeUInt16LE(name.length, 28)
    directory.writeUInt32LE(offset, 42)
    local.push(header, name, bytes)
    central.push(directory, name)
    offset += header.length + name.length + bytes.length
  }
  const end = Buffer.alloc(22),
    directory = Buffer.concat(central)
  end.writeUInt32LE(0x06054b50)
  end.writeUInt16LE(files.size, 8)
  end.writeUInt16LE(files.size, 10)
  end.writeUInt32LE(directory.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...local, directory, end])
}
async function fixture(t: import('node:test').TestContext) {
  const temporary = await fs.mkdtemp(path.join(process.env.TMPDIR!, 'schematic-item-import-'))
  t.after(() => fs.rm(temporary, { recursive: true, force: true }))
  // This fixture's .load convenience is not used; the importer always bundles
  // and runs the actual server catalog loader itself.
  const source = originalInventoryRecipesFixture({
    loadOriginalInventoryRecipes: async () => {
      throw Error('fixture convenience loader must remain unused')
    },
  })
  source.addNewspaper()
  for (const [ref, name] of [
    [source.descriptor.visualSources.itemGround, 'owned-extra-ground.ART'],
    [source.descriptor.visualSources.itemInventory, 'owned-extra-inventory.ART'],
  ] as const)
    source.rewriteBytes(ref, old => Buffer.concat([old, Buffer.from('\n{1}{' + name + '}')]))
  const data = path.join(temporary, 'data'),
    prototypes = path.join(temporary, 'proto'),
    archive = path.join(temporary, 'assets.zip'),
    output = path.join(temporary, 'overlay')
  const proName = '010134 - Owned extra.pro',
    make = (worth = 47) =>
      native('Food', 10134, 'proto/' + proName, 'prototype', {
        CURRENT_AID: 0x60020000,
        AID: 0x60020000,
        ITEM_INV_AID: 0x60021000,
        DESTROYED_AID: -1,
        SHADOW: -1,
        LIGHT_AID: -1,
        FLAGS: 0x434,
        LOCATION: null,
        ITEM_PARENT: null,
        SCRIPTS_IDX: null,
        ITEM_FLAGS: 0x80,
        ITEM_WEIGHT: 1,
        ITEM_MAGIC_WEIGHT_ADJ: 0,
        ITEM_WORTH: worth,
        ITEM_MAGIC_TECH_COMPLEXITY: -5,
        ITEM_DISCIPLINE: 0,
        ITEM_SPELL_MANA_STORE: 0,
      })
  const prototypeBytes = new Map<string, Buffer>([[proName, make().bytes]])
  for (const basic of [10061, 10062]) {
    const record = source.records.get(basic)!,
      row = source.descriptor.prototypes.find((r: any) => r.basicPrototypeId === basic)
    prototypeBytes.set(path.basename(record.sourceEntry), source.files.get(row.source.path)!)
  }
  for (const [name, bytes] of source.files) {
    const p = path.join(data, name)
    await fs.mkdir(path.dirname(p), { recursive: true })
    await fs.writeFile(p, bytes)
  }
  const rules = Buffer.from('{4000}{1}\n{4001}{2}\n{4002}{3}\n{4003}{10061}\n{4004}{10062}\n{4005}{10114}\n{4006}{3}\n')
  await fs.mkdir(path.join(data, 'rules'), { recursive: true })
  await fs.writeFile(path.join(data, 'rules/OriginalInventoryRecipes.json'), JSON.stringify(source.descriptor))
  await fs.writeFile(path.join(data, 'source/schematic.mes'), rules)
  await fs.writeFile(
    path.join(data, 'rules/OriginalSchematics.json'),
    JSON.stringify({
      format: 'openarcanum-original-schematics',
      sources: { rules: { path: 'source/schematic.mes', sourceEntry: 'rules/schematic.mes', sha256: hash(rules) } },
    }),
  )
  await fs.mkdir(prototypes)
  for (const [name, bytes] of prototypeBytes) await fs.writeFile(path.join(prototypes, name), bytes)
  const arts = new Map<string, Buffer>([
    ['art/item/owned-extra-ground.ART', artwork([{ width: 16, height: 17 }], { rotations: 1, palettes: [0] })],
    ['art/item/owned-extra-inventory.ART', artwork([{ width: 16, height: 17 }], { rotations: 1, palettes: [0] })],
  ])
  await fs.writeFile(archive, storedZip(arts))
  return {
    source,
    data,
    prototypes,
    archive,
    output,
    proName,
    make,
    arts,
    options: { baseData: data, prototypes, archive, output, schematics: [4000] },
  }
}
test('schematic importer preserves the existing closure, adds native items and atlases, and reimport is a no-op', async t => {
  const f = await fixture(t),
    original = await fs.readFile(path.join(f.data, 'rules/OriginalInventoryRecipes.json')),
    first = await importer.importSchematicItems(f.options)
  assert.equal(first.status, 'created')
  assert.equal(first.templates, 41)
  assert.deepEqual(first.addedBasicPrototypes, [10114])
  const file = path.join(first.output, 'rules/OriginalInventoryRecipes.json'),
    bytes = await fs.readFile(file),
    stamp = (await fs.stat(file)).mtimeMs,
    d = JSON.parse(bytes.toString())
  assert.equal(d.version, 3)
  assert.deepEqual(
    d.birthOnlyPrototypes,
    [14064, 10114].sort((a, b) => a - b),
  )
  assert.equal(d.prototypes.length, 41)
  assert.equal(
    (await fs.readFile(path.join(first.output, 'rules/inventory-recipes-runtime/source/proto/' + f.proName))).equals(
      f.make().bytes,
    ),
    true,
  )
  const meta = JSON.parse(
    await fs.readFile(path.join(first.output, 'Gfx/2D/Original/item/owned-extra-ground/Meta.json'), 'utf8'),
  )
  assert.deepEqual(meta.paletteSlots, [0])
  assert.equal(meta.frameCount, 1)
  const next = await importer.importSchematicItems(f.options)
  assert.equal(next.status, 'unchanged')
  assert.equal(next.contentId, first.contentId)
  assert.equal((await fs.stat(file)).mtimeMs, stamp)
  assert.equal((await fs.readFile(path.join(f.data, 'rules/OriginalInventoryRecipes.json'))).equals(original), true)
})
test('changed native input publishes a candidate and preserves the accepted catalog', async t => {
  const f = await fixture(t),
    first = await importer.importSchematicItems(f.options),
    file = path.join(first.output, 'rules/OriginalInventoryRecipes.json'),
    before = await fs.readFile(file)
  await fs.writeFile(path.join(f.prototypes, f.proName), f.make(99).bytes)
  const next = await importer.importSchematicItems(f.options)
  assert.equal(next.status, 'candidate')
  assert.notEqual(next.contentId, first.contentId)
  assert.equal((await fs.readFile(file)).equals(before), true)
  const comparison = JSON.parse(await fs.readFile(path.join(next.output, 'Comparison.json'), 'utf8'))
  assert.ok(comparison.changed.includes('rules/OriginalInventoryRecipes.json'))
})
test('merchant buy sources are validated before rebinding to the extended item catalog', async t => {
  const f = await fixture(t),
    initial = await importer.importSchematicItems(f.options)
  const report = JSON.parse(await fs.readFile(path.join(initial.output, 'SchematicItemsImport.json'), 'utf8'))
  const descriptor = {
    format: 'openarcanum-original-merchant-buy-content',
    version: 1,
    profile: 'source-gaylin-merchant-buy-v1',
    sourceProfile: 'installed-inventory-ascii-v1',
    recipeContentIdentity: report.previousIdentity,
    inventorySource: 5,
    buySource: f.source.descriptor.recipes.buySource,
    prototypes: [10057, 14062].map(basic =>
      f.source.descriptor.prototypes.find((r: any) => r.basicPrototypeId === basic),
    ),
  }
  const file = path.join(f.data, 'rules/OriginalMerchantBuy.json')
  await fs.writeFile(file, JSON.stringify(descriptor))
  const result = await importer.importSchematicItems({ ...f.options, output: f.output + '-merchant' })
  const bound = JSON.parse(await fs.readFile(path.join(result.output, 'rules/OriginalMerchantBuy.json'), 'utf8'))
  assert.notEqual(result.identity, report.previousIdentity)
  assert.deepEqual(bound, { ...descriptor, recipeContentIdentity: result.identity })
  assert.deepEqual(JSON.parse(await fs.readFile(file, 'utf8')), descriptor)
  await fs.writeFile(file, JSON.stringify({ ...descriptor, recipeContentIdentity: '0'.repeat(64) }))
  await assert.rejects(
    importer.importSchematicItems({ ...f.options, output: f.output + '-invalid' }),
    /recipe source binding/,
  )
  await fs.writeFile(file, JSON.stringify(descriptor))
  await fs.unlink(path.join(f.data, descriptor.prototypes[0].source.path))
  await assert.rejects(importer.importSchematicItems({ ...f.options, output: f.output + '-missing' }))
  await assert.rejects(fs.stat(f.output + '-invalid'), { code: 'ENOENT' })
  await assert.rejects(fs.stat(f.output + '-missing'), { code: 'ENOENT' })
})
test('edited output remains intact and an identical import creates a separate review candidate', async t => {
  const f = await fixture(t),
    first = await importer.importSchematicItems(f.options),
    file = path.join(first.output, 'rules/OriginalInventoryRecipes.json')
  const edited = Buffer.concat([await fs.readFile(file), Buffer.from('\n')])
  await fs.writeFile(file, edited)
  const next = await importer.importSchematicItems(f.options)
  assert.equal(next.status, 'candidate')
  assert.equal(next.contentId, first.contentId)
  assert.notEqual(next.output, first.output)
  assert.equal((await fs.readFile(file)).equals(edited), true)
})
test('object lighting retains raw owners and adds exact light templates for recipe births', async t => {
  const f = await fixture(t),
    p = f.source.descriptor.prototypes.find((r: any) => r.basicPrototypeId === 10057),
    raw = f.source.records.get(10057)!,
    bytes = Buffer.from(JSON.stringify({ Base: { type: 'Food', prototype: 10077 } })),
    converted = { path: 'source/owned-light.json', sha256: hash(bytes) }
  await fs.writeFile(path.join(f.data, converted.path), bytes)
  const descriptor = {
    format: 'openarcanum-original-object-lights',
    version: 1,
    profile: 'native-object-light-fields-v1',
    prototypes: [{ source: { ...p.source, sourceEntry: raw.sourceEntry }, converted }],
    sectors: [],
    owners: [
      {
        mapId: 'Owned light world',
        sourcePath: 'owned/light/10077.json',
        kind: 'template',
        source: { kind: 'prototype', prototypeId: 10077 },
        converted,
      },
    ],
    art: null,
  }
  const file = path.join(f.data, 'rules/OriginalObjectLights.json')
  await fs.writeFile(file, JSON.stringify(descriptor))
  const result = await importer.importSchematicItems(f.options),
    bound = JSON.parse(await fs.readFile(path.join(result.output, 'rules/OriginalObjectLights.json'), 'utf8')),
    report = JSON.parse(await fs.readFile(path.join(result.output, 'SchematicItemsImport.json'), 'utf8'))
  assert.deepEqual(bound.owners[0], descriptor.owners[0])
  assert.deepEqual(bound.prototypes[0], descriptor.prototypes[0])
  assert.equal(bound.owners.length, 4)
  assert.ok(bound.owners.every((row: any) => row.mapId === 'Owned light world'))
  assert.deepEqual(report.lightBinding.addedTemplatePrototypes, [10081, 10082, 10134])
  assert.notEqual(report.lightBinding.identity, report.lightBinding.previousIdentity)
  assert.equal((await importer.importSchematicItems(f.options)).status, 'unchanged')
  assert.deepEqual(JSON.parse(await fs.readFile(file, 'utf8')), descriptor)
  await fs.writeFile(path.join(f.data, converted.path), Buffer.from('{}'))
  await assert.rejects(
    importer.importSchematicItems({ ...f.options, output: f.output + '-invalid' }),
    /source hash differs/,
  )
  await assert.rejects(fs.stat(f.output + '-invalid'), { code: 'ENOENT' })
})
test('missing, ambiguous and mismatched native suppliers fail before publication', async t => {
  for (const mode of ['missing', 'ambiguous', 'existing-mismatch'] as const) {
    const f = await fixture(t)
    if (mode === 'missing') await fs.unlink(path.join(f.prototypes, f.proName))
    else if (mode === 'ambiguous')
      await fs.copyFile(path.join(f.prototypes, f.proName), path.join(f.prototypes, '010134 - Duplicate.pro'))
    else {
      const name = (await fs.readdir(f.prototypes)).find(n => n.startsWith('010081'))!
      await fs.writeFile(path.join(f.prototypes, name), f.make().bytes)
    }
    await assert.rejects(importer.importSchematicItems(f.options), /missing or ambiguous|prototype|catalog/)
    await assert.rejects(fs.stat(f.output), { code: 'ENOENT' })
  }
})
test('unavailable artwork and symlink prototype suppliers fail without an overlay', async t => {
  const missing = await fixture(t)
  await fs.writeFile(missing.archive, storedZip(new Map()))
  await assert.rejects(importer.importSchematicItems(missing.options), /missing or ambiguous/)
  await assert.rejects(fs.stat(missing.output), { code: 'ENOENT' })
  const link = await fixture(t),
    file = path.join(link.prototypes, link.proName),
    target = path.join(path.dirname(link.prototypes), 'external.pro')
  await fs.rename(file, target)
  await fs.symlink(target, file)
  await assert.rejects(importer.importSchematicItems(link.options))
  await assert.rejects(fs.stat(link.output), { code: 'ENOENT' })
})
