const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const { pathToFileURL } = require('node:url') as typeof import('node:url')
const { ownedZip } = require('../smoke/art-test-fixtures.cts') as { ownedZip: import('../smoke/art-test-fixtures.cts').OwnedZip }
let runImport: typeof import('../../scripts/import/import-art.mts').importArt
before(async () => {
  runImport = (await import(pathToFileURL(path.resolve(__dirname, '../../scripts/import/import-art.mts')).href)).importArt
})
function ownedArt(color = 0x00112233) {
  const bytes = Buffer.alloc(132 + 2 * 1024 + 28 + 1)
  bytes.writeUInt32LE(1, 0)
  bytes.writeUInt32LE(8, 4)
  bytes.writeUInt32LE(8, 8)
  bytes.writeUInt32LE(1, 12)
  bytes.writeUInt32LE(1, 20)
  bytes.writeUInt32LE(1, 32)
  bytes.writeUInt32LE(color, 132 + 4)
  bytes.writeUInt32LE(0x00445566, 132 + 1024 + 4)
  const frame = 132 + 2 * 1024
  bytes.writeUInt32LE(1, frame)
  bytes.writeUInt32LE(1, frame + 4)
  bytes.writeUInt32LE(1, frame + 8)
  bytes[frame + 28] = 1
  return bytes
}
async function fixture(t: import('node:test').TestContext) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'arcanum-art-import-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  const file = path.join(directory, 'owned.ART'),
    output = path.join(directory, 'output'),
    bytes = ownedArt()
  await fs.writeFile(file, bytes)
  return { directory, file, output, bytes, resource: 'Scenery/Owned/PaletteProbe' }
}
test('ART import publishes all original sparse palette IDs and a hashed manifest without changing the input', async t => {
  const f = await fixture(t),
    result = await runImport(f)
  assert.equal(result.status, 'created')
  assert.equal(result.output, f.output)
  assert.deepEqual(result.manifest.paletteSlots, [0, 2])
  const meta = JSON.parse(await fs.readFile(path.join(f.output, 'Gfx/2D', f.resource, 'Meta.json'), 'utf8'))
  assert.deepEqual(meta.paletteSlots, [0, 2])
  assert.equal(meta.imageExtension, 'png')
  for (const file of result.manifest.files) {
    const bytes = await fs.readFile(path.join(f.output, file.path))
    assert.equal(bytes.length, file.byteLength)
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'), file.sha256)
  }
  assert.deepEqual(await fs.readFile(f.file), f.bytes)
})
test('identical ART imports are a true no-op, preserving output mtimes', async t => {
  const f = await fixture(t),
    first = await runImport(f),
    manifest = path.join(first.output, 'Import.json')
  const date = new Date('2000-01-01T00:00:00Z')
  await fs.utimes(manifest, date, date)
  const second = await runImport(f)
  assert.equal(second.status, 'unchanged')
  assert.equal(second.contentId, first.contentId)
  assert.equal((await fs.stat(manifest)).mtimeMs, date.getTime())
})
test('opaque ART trailers require opt-in and are separately preserved, hashed and compared', async t => {
  const f = await fixture(t),
    trailer = Buffer.from([0, 255, 17, 0, 23])
  await fs.writeFile(f.file, Buffer.concat([f.bytes, trailer]))
  await assert.rejects(runImport(f), /Unclassified trailing/)
  await assert.rejects(fs.stat(f.output), { code: 'ENOENT' })
  const first = await runImport({ ...f, trailingData: 'preserve' })
  assert.equal(first.manifest.source.trailingData?.policy, 'preserve')
  assert.equal(first.manifest.source.trailingData?.sourceOffset, f.bytes.length)
  assert.equal(first.manifest.source.trailingData?.byteLength, trailer.length)
  const preserved = first.manifest.files.find(file => file.path === 'OriginalTrailer.bin')!
  assert.ok(preserved)
  assert.equal(preserved.sha256, first.manifest.source.trailingData?.sha256)
  assert.deepEqual(await fs.readFile(path.join(f.output, preserved.path)), trailer)
  assert.deepEqual(await fs.readFile(f.file), Buffer.concat([f.bytes, trailer]))
  const again = await runImport({ ...f, trailingData: 'preserve' })
  assert.equal(again.status, 'unchanged')
  assert.equal(again.contentId, first.contentId)
  await fs.writeFile(path.join(f.output, preserved.path), 'modder trailer edit')
  const candidate = await runImport({ ...f, trailingData: 'preserve' })
  assert.equal(candidate.status, 'candidate')
  assert.deepEqual(candidate.comparison?.changed, ['OriginalTrailer.bin'])
  assert.equal(await fs.readFile(path.join(f.output, preserved.path), 'utf8'), 'modder trailer edit')
  trailer[1] = 254
  await fs.writeFile(f.file, Buffer.concat([f.bytes, trailer]))
  const changed = await runImport({ ...f, trailingData: 'preserve' })
  assert.notEqual(changed.contentId, first.contentId)
})
test('preservation policy leaves exact ART import identity unchanged and rejects invalid values', async t => {
  const f = await fixture(t),
    strict = await runImport(f)
  const compatible = await runImport({ ...f, trailingData: 'preserve' })
  assert.equal(compatible.status, 'unchanged')
  assert.equal(compatible.contentId, strict.contentId)
  assert.equal(compatible.manifest.source.trailingData, undefined)
  assert.equal(
    compatible.manifest.files.some(file => file.path === 'OriginalTrailer.bin'),
    false,
  )
  await assert.rejects(runImport({ ...f, trailingData: 'ignore' as never }), /trailing|policy|option/i)
})
test('edited atlases and changed sources produce separate repeatable candidates and comparisons', async t => {
  const f = await fixture(t),
    first = await runImport(f)
  const png = first.manifest.files.find(file => file.path.endsWith('Sprite.png'))!.path
  const edited = Buffer.from('deliberate local edit')
  await fs.writeFile(path.join(f.output, png), edited)
  const candidate = await runImport(f)
  assert.equal(candidate.status, 'candidate')
  assert.notEqual(candidate.output, f.output)
  assert.deepEqual(await fs.readFile(path.join(f.output, png)), edited)
  const comparison = JSON.parse(await fs.readFile(path.join(candidate.output, 'Comparison.json'), 'utf8'))
  assert.deepEqual(comparison.changed, [png])
  const repeat = await runImport(f)
  assert.equal(repeat.status, 'unchanged')
  assert.equal(repeat.output, candidate.output)
  await fs.writeFile(f.file, ownedArt(0x00778899))
  const changed = await runImport(f)
  assert.equal(changed.status, 'candidate')
  assert.notEqual(changed.contentId, first.contentId)
  assert.notEqual(changed.output, candidate.output)
  assert.deepEqual(await fs.readFile(path.join(f.output, png)), edited)
})
test('ART import rejects unsafe paths and source/output aliases without modifying existing data', async t => {
  const f = await fixture(t)
  await assert.rejects(runImport({ ...f, resource: '../escape' }), /path/i)
  await assert.rejects(runImport({ ...f, output: f.file }), /directory/)
  const link = path.join(f.directory, 'linked-output')
  await fs.symlink(f.directory, link, 'dir')
  await assert.rejects(runImport({ ...f, output: link }), /symlink/)
  assert.deepEqual(await fs.readFile(f.file), f.bytes)
  await assert.rejects(fs.stat(f.output), { code: 'ENOENT' })
})
test('comparison does not follow nested output symlinks and preserves the source on re-import', async t => {
  const f = await fixture(t)
  await runImport(f)
  const generated = path.join(f.output, 'Gfx')
  await fs.rm(generated, { recursive: true })
  await fs.symlink(f.directory, generated, 'dir')
  const candidate = await runImport(f)
  assert.equal(candidate.status, 'candidate')
  assert.ok(candidate.comparison!.extra.includes('Gfx'))
  assert.deepEqual(await fs.readFile(f.file), f.bytes)
  assert.equal((await fs.lstat(generated)).isSymbolicLink(), true)
})
test('numeric Critter import resolves original body bits and missing-art context into an editable visual', async t => {
  const f = await fixture(t),
    archive = path.join(f.directory, 'source.zip'),
    missing = Buffer.alloc(44)
  missing.writeUInt32LE(1)
  await fs.writeFile(
    archive,
    ownedZip([
      ['art/missing.dat', missing],
      ['art/critter/efm/efmuwxaa.ART', f.bytes],
    ]),
  )
  const result = await runImport({ archive, artId: 0x2c000000, output: f.output })
  const visual = JSON.parse(await fs.readFile(path.join(result.output, 'Visual.json'), 'utf8'))
  assert.equal(visual.race, 'Elf')
  assert.equal(visual.gender, 'Male')
  assert.equal(visual.artIdentityVersion, 1)
  assert.equal(result.manifest.resourcePath, 'Critter/Elf/Male/Underwear/None/Unarmed/Stand')
  const identity = JSON.parse(await fs.readFile(path.join(result.output, 'ArtIdentity.json'), 'utf8'))
  assert.equal(identity.fields.body, 4)
  assert.equal(identity.normalization.missingArt, 'provided-mask')
  await assert.rejects(runImport({ archive, artId: 0x2c000000, entry: 'wrong.ART', output: f.output }), /conflicts/)
  await assert.rejects(
    runImport({ archive, artId: 0x2c000000, resource: 'Critter/Human', output: f.output }),
    /conflicts/,
  )
})
test('numeric Critter import rejects missing context and unavailable presentation selectors before publication', async t => {
  const f = await fixture(t),
    archive = path.join(f.directory, 'source.zip'),
    missing = Buffer.alloc(44)
  await fs.writeFile(archive, ownedZip([['art/critter/efm/efmuwxaa.ART', f.bytes]]))
  await assert.rejects(runImport({ archive, artId: 0x2c000000, output: f.output }), /missing.dat/)
  await fs.writeFile(
    archive,
    ownedZip([
      ['art/missing.dat', missing],
      ['art/critter/efm/efmuwxaa.ART', f.bytes],
    ]),
  )
  await assert.rejects(runImport({ archive, artId: 0x2c000010, output: f.output }), /not stored/)
  await assert.rejects(runImport({ archive, artId: 0x2c002000, output: f.output }), /not stored/)
  await assert.rejects(fs.stat(f.output), { code: 'ENOENT' })
})

function ownedMonsterNames(): Buffer {
  return Buffer.from(
    Array.from({ length: 32 }, (_, id) => `{${id}}{${id === 2 ? 'OwN2' : `owned${id}`}} // owned species\r\n`).join(''),
  )
}
function ownedMonsterMissing(mask = 0): Buffer {
  const bytes = Buffer.alloc(172)
  bytes.writeUInt32LE(1234)
  bytes.writeUInt32LE(mask, 44 + 2 * 4)
  return bytes
}
test('numeric Monster import uses private same-archive names and masks with case-insensitive source lookup', async t => {
  const f = await fixture(t),
    archive = path.join(f.directory, 'source.zip'),
    names = ownedMonsterNames(),
    missing = ownedMonsterMissing(8)
  const entry = 'Art/Monster/OWN2/own2uwxba.Art'
  const source = ownedZip([
    ['ART/MONSTER/MONSTER.MES', names],
    ['art/missing.dat', missing],
    [entry, f.bytes],
  ])
  await fs.writeFile(archive, source)
  const options = { archive, artId: 0xc1000000, output: f.output },
    result = await runImport(options)
  assert.equal(result.status, 'created')
  assert.equal(result.manifest.resourcePath, 'Monster/Orc/Underwear/None/Default/Stand')
  assert.equal(result.manifest.source.sourceEntry, entry)
  assert.equal(result.manifest.nameTable?.entry, 'ART/MONSTER/MONSTER.MES')
  assert.equal(
    result.manifest.nameTable?.sha256,
    require('node:crypto').createHash('sha256').update(names).digest('hex'),
  )
  const identity = JSON.parse(await fs.readFile(path.join(f.output, 'ArtIdentity.json'), 'utf8'))
  assert.equal(identity.format, 'openarcanum-monster-art-identity')
  assert.equal(identity.fields.species, 2)
  assert.equal(identity.fields.weapon, 0)
  assert.equal(identity.resolvedFields.weapon, 1)
  assert.equal(identity.normalization.missingArt, 'provided-mask')
  assert.equal(identity.missingArt.mask, 8)
  assert.deepEqual(identity.nameTable, result.manifest.nameTable)
  const visualFile = path.join(f.output, 'Visual.json'),
    visual = JSON.parse(await fs.readFile(visualFile, 'utf8'))
  assert.equal(visual.type, 'Monster')
  assert.equal(visual.name, 'Orc')
  assert.equal(visual.weapon, 'Default')
  assert.equal((await runImport(options)).status, 'unchanged')
  visual.name = 'OwnedModdedOrc'
  const edit = JSON.stringify(visual)
  await fs.writeFile(visualFile, edit)
  const candidate = await runImport(options)
  assert.equal(candidate.status, 'candidate')
  assert.deepEqual(candidate.comparison?.changed, ['Visual.json'])
  assert.equal(await fs.readFile(visualFile, 'utf8'), edit)
  assert.deepEqual(await fs.readFile(archive), source)
})
test('numeric Monster import rejects missing, ambiguous or malformed name and mask context before publication', async t => {
  const f = await fixture(t),
    archive = path.join(f.directory, 'source.zip'),
    names = ownedMonsterNames(),
    missing = ownedMonsterMissing()
  const artEntry: [string, Buffer] = ['art/monster/OwN2/OwN2uwxaa.ART', f.bytes]
  const cases: { entries: [string, Buffer][]; error: RegExp }[] = [
    { entries: [['art/missing.dat', missing], artEntry], error: /monster.mes/ },
    {
      entries: [
        ['art/missing.dat', missing],
        ['art/monster/monster.mes', names],
        ['ART/monster/monster.MES', names],
        artEntry,
      ],
      error: /monster.mes/,
    },
    {
      entries: [['art/missing.dat', Buffer.alloc(44)], ['art/monster/monster.mes', names], artEntry],
      error: /missing|mask|prefix/i,
    },
    {
      entries: [['art/missing.dat', missing], ['art/monster/monster.mes', Buffer.from('{0}{owned}')], artEntry],
      error: /32|missing|names|table/i,
    },
    {
      entries: [
        ['art/missing.dat', missing],
        ['art/monster/monster.mes', names],
        artEntry,
        ['ART/MONSTER/OWN2/OWN2UWXAA.art', f.bytes],
      ],
      error: /ambiguous/,
    },
  ]
  for (const example of cases) {
    await fs.writeFile(archive, ownedZip(example.entries))
    await assert.rejects(runImport({ archive, artId: 0xc1000000, output: f.output }), example.error)
    await assert.rejects(fs.stat(f.output), { code: 'ENOENT' })
  }
})
test('numeric Monster import validates selected palette, frame, direction and explicit identity constraints', async t => {
  const f = await fixture(t),
    archive = path.join(f.directory, 'source.zip')
  await fs.writeFile(
    archive,
    ownedZip([
      ['art/missing.dat', ownedMonsterMissing()],
      ['art/monster/monster.mes', ownedMonsterNames()],
      ['art/monster/OwN2/OwN2uwxaa.ART', f.bytes],
    ]),
  )
  for (const artId of [0xc1000010, 0xc1004000, 0xc1002000]) {
    await assert.rejects(runImport({ archive, artId, output: f.output }), /palette, frame or direction/)
    await assert.rejects(fs.stat(f.output), { code: 'ENOENT' })
  }
  await assert.rejects(runImport({ archive, artId: 0xc1000000, output: f.output, entry: 'other.ART' }), /conflicts/)
  await assert.rejects(
    runImport({ archive, artId: 0xc1000000, output: f.output, resource: 'Monster/Other' }),
    /conflicts/,
  )
  for (const artId of [-1, 2 ** 32, 1.5, NaN])
    await assert.rejects(runImport({ archive, artId, output: f.output }), /unsigned 32-bit/)
  await assert.rejects(runImport({ archive, artId: 0xd0000000, output: f.output }), /Unsupported numeric ART family/)
})
test('numeric Monster imports retain opaque trailers with explicit preservation and source-table provenance affects identity', async t => {
  const f = await fixture(t),
    archive = path.join(f.directory, 'source.zip'),
    trailer = Buffer.from([255, 0, 12])
  const write = (names: Buffer) =>
    fs.writeFile(
      archive,
      ownedZip([
        ['art/missing.dat', ownedMonsterMissing()],
        ['art/monster/monster.mes', names],
        ['art/monster/OwN2/OwN2uwxaa.ART', Buffer.concat([f.bytes, trailer])],
      ]),
    )
  await write(ownedMonsterNames())
  const options = { archive, artId: 0xc1000000, output: f.output }
  await assert.rejects(runImport(options), /Unclassified trailing/)
  const first = await runImport({ ...options, trailingData: 'preserve' })
  assert.deepEqual(await fs.readFile(path.join(f.output, 'OriginalTrailer.bin')), trailer)
  await write(Buffer.concat([ownedMonsterNames(), Buffer.from('// owned provenance change\n')]))
  const changed = await runImport({ ...options, trailingData: 'preserve' })
  assert.equal(changed.status, 'candidate')
  assert.notEqual(changed.contentId, first.contentId)
  assert.equal(changed.manifest.source.sha256, first.manifest.source.sha256)
  assert.notEqual(changed.manifest.nameTable?.sha256, first.manifest.nameTable?.sha256)
})

test('explicit missing-palette fallback preserves the requested numeric identity and publishes only stored sheets', async t => {
  const f = await fixture(t),
    archive = path.join(f.directory, 'source.zip')
  await fs.writeFile(
    archive,
    ownedZip([
      ['art/missing.dat', ownedMonsterMissing()],
      ['art/monster/monster.mes', ownedMonsterNames()],
      ['art/monster/OwN2/OwN2uwxaa.ART', f.bytes],
    ]),
  )
  const options = { archive, artId: 0xc1000010, output: f.output }
  await assert.rejects(runImport(options), /palette, frame or direction/)
  const imported = await runImport({ ...options, missingPalette: 'fallback-zero' })
  assert.deepEqual(imported.manifest.paletteSlots, [0, 2])
  assert.equal(imported.manifest.paletteFallback, 'zero')
  const projection = { requested: 1, stored: 0, policy: 'slot-zero' }
  assert.deepEqual(imported.manifest.presentation?.palette, projection)
  const visual = JSON.parse(await fs.readFile(path.join(f.output, 'Visual.json'), 'utf8'))
  const identity = JSON.parse(await fs.readFile(path.join(f.output, 'ArtIdentity.json'), 'utf8'))
  assert.equal(visual.variant, 1)
  assert.equal(identity.fields.palette, 1)
  assert.deepEqual(identity.presentation.palette, projection)
  assert.deepEqual(
    imported.manifest.files.filter(file => file.path.endsWith('Sprite.png')).map(file => file.path),
    [
      'Gfx/2D/Monster/Orc/Underwear/None/Unarmed/Stand/0/North/Sprite.png',
      'Gfx/2D/Monster/Orc/Underwear/None/Unarmed/Stand/2/North/Sprite.png',
    ],
  )
  assert.equal((await runImport({ ...options, missingPalette: 'fallback-zero' })).status, 'unchanged')
  const present = await runImport({
    ...options,
    artId: 0xc1000020,
    output: f.output + '-present',
    missingPalette: 'fallback-zero',
  })
  assert.equal(present.manifest.presentation, undefined, 'A physically present requested slot is never replaced')
})
test('palette fallback is explicit, participates in artifact identity and rejects missing slot zero', async t => {
  const f = await fixture(t),
    strict = await runImport(f)
  const flagged = await runImport({ ...f, missingPalette: 'fallback-zero' })
  assert.equal(flagged.status, 'candidate')
  assert.notEqual(flagged.contentId, strict.contentId)
  assert.equal(flagged.manifest.paletteFallback, 'zero')
  assert.equal(strict.manifest.paletteFallback, undefined)
  assert.deepEqual(
    flagged.manifest.files.filter(file => file.path.endsWith('Sprite.png')),
    strict.manifest.files.filter(file => file.path.endsWith('Sprite.png')),
  )
  await assert.rejects(runImport({ ...f, missingPalette: 'first-stored' as never }), /policy|option/i)
  const noZero = Buffer.from(f.bytes)
  noZero.writeUInt32LE(0, 12)
  noZero.writeUInt32LE(1, 16)
  await fs.writeFile(f.file, noZero)
  await assert.rejects(runImport({ ...f, missingPalette: 'fallback-zero', output: f.output + '-nozero' }), /slot 0/)
  await assert.rejects(fs.stat(f.output + '-nozero'), { code: 'ENOENT' })
})
