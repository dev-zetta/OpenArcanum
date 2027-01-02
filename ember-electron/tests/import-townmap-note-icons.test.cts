// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const { pathToFileURL } = require('node:url') as typeof import('node:url')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { buildArtAtlases } =
  require('../../@openarcanum/asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../@openarcanum/asset-converter/lib/src/art/ArtAtlas.cjs')
const { createTownmapNoteIconFixture } =
  require('../../@openarcanum/agate/tests/fixtures/original-townmap-note-icons.cts') as import('../../@openarcanum/agate/tests/fixtures/original-townmap-note-icons.cts').OriginalTownmapNoteIconFixtures
let api: typeof import('../../scripts/import/import-townmap-note-icons.mts')
before(async () => {
  api = await import(pathToFileURL(path.resolve(__dirname, '../../scripts/import/import-townmap-note-icons.mts')).href)
})
const indexes = [142, 144, 141, 143, 204, 205, 206, 814]
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
async function fixture(t: import('node:test').TestContext) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'owned-townmap-note-icons-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  const names = path.join(directory, 'interface.mes'),
    artRoot = path.join(directory, 'art-interface'),
    output = path.join(directory, 'output')
  await fs.mkdir(artRoot)
  const source = createTownmapNoteIconFixture()
  const namesBytes = Buffer.concat([source.namesBytes, Buffer.from('{1000}{unselected.ART}\n')])
  await fs.writeFile(names, namesBytes)
  for (const row of source.document.icons)
    await fs.writeFile(path.join(artRoot, `ownednote${row.index}.art`), source.rawArts.get(row.index)!)
  return { directory, source, namesBytes, options: { names, artRoot, output } }
}
test('fixed complete eight-type import preserves whole suppliers and actual atlas crops with source frame maxima', async t => {
  const f = await fixture(t),
    result = await api.importTownmapNoteIcons(f.options)
  assert.equal(result.status, 'created')
  assert.deepEqual(result.indexes, indexes)
  assert.deepEqual(result.maximumFrameDimensions, { width: 7, height: 5 })
  const document = JSON.parse(
    await fs.readFile(path.join(result.output, 'rules/OriginalTownmapNoteIcons.json'), 'utf8'),
  )
  assert.equal(document.format, 'openarcanum-original-townmap-note-icons')
  assert.equal(document.profile, 'native-townmap-note-icons-v1')
  assert.equal(
    sha(await fs.readFile(path.join(result.output, document.names.path))),
    sha(f.namesBytes),
    'unselected names remain byte exact',
  )
  assert.deepEqual(
    document.icons.map((row: { index: number }) => row.index),
    indexes,
  )
  for (const row of document.icons) {
    const raw = f.source.rawArts.get(row.index)!,
      built = buildArtAtlases(raw, row.source.sourceEntry, `TownmapNoteIcons/${row.index}`)
    const sheet = built.sheets.find(part => part.paletteSlot === 0 && part.direction === 'North')!
    const first = sheet.stage.frames[`TownmapNoteIcons/${row.index}/0/North/0`]!
    assert.equal(row.source.sourceEntry, `art/interface/OwnedNote${row.index}.ART`)
    assert.equal(sha(await fs.readFile(path.join(result.output, row.source.path))), sha(raw))
    assert.equal(row.image.path, `Gfx/2D/TownmapNoteIcons/${row.index}/Sprite.png`)
    assert.equal(sha(await fs.readFile(path.join(result.output, row.image.path))), sha(sheet.png))
    assert.deepEqual(row.frame, { x: first.frame.x, y: first.frame.y, width: first.frame.w, height: first.frame.h })
  }
  const receipt = JSON.parse(await fs.readFile(path.join(result.output, 'TownmapNoteIconsImport.json'), 'utf8'))
  assert.equal(receipt.format, 'openarcanum-townmap-note-icons-import')
  assert.equal(receipt.identity, result.identity)
  assert.equal(receipt.inputs.length, 9)
  assert.equal(receipt.derivations.length, 8)
  assert.deepEqual(receipt.maximumFrameDimensions, { width: 7, height: 5 })
  assert.deepEqual(
    receipt.types,
    indexes.map((index, type) => ({ type, index, enabled: true })),
  )
})
test('note publication is a timestamp-preserving no-op and edited output produces a separate reusable candidate', async t => {
  const f = await fixture(t),
    first = await api.importTownmapNoteIcons(f.options)
  const filename = path.join(first.output, 'Gfx/2D/TownmapNoteIcons/142/Sprite.png'),
    date = new Date('2001-01-01T00:00:00Z')
  await fs.utimes(filename, date, date)
  assert.equal((await api.importTownmapNoteIcons(f.options)).status, 'unchanged')
  assert.equal((await fs.stat(filename)).mtimeMs, date.getTime())
  await fs.writeFile(filename, 'preserved edit')
  const candidate = await api.importTownmapNoteIcons(f.options)
  assert.equal(candidate.status, 'candidate')
  assert.equal(candidate.output !== first.output, true)
  assert.equal(await fs.readFile(filename, 'utf8'), 'preserved edit')
  assert.equal((await api.importTownmapNoteIcons(f.options)).output, candidate.output)
})
test('every required name and ART is mandatory even when seven other types are present', async t => {
  for (const kind of ['name', 'art'] as const) {
    const f = await fixture(t)
    if (kind === 'name')
      await fs.writeFile(
        f.options.names,
        f.source.namesBytes.toString().replace('{814}{OwnedNote814.ART}// authored note icon\n', ''),
      )
    else await fs.unlink(path.join(f.options.artRoot, 'ownednote814.art'))
    await assert.rejects(
      api.importTownmapNoteIcons(f.options),
      /missing exact interface MES row 814|missing or case-ambiguous/,
    )
    await assert.rejects(fs.stat(f.options.output), { code: 'ENOENT' })
  }
})
test('case-ambiguous and symlink note ART suppliers reject before output', async t => {
  for (const kind of ['ambiguous', 'symlink'] as const) {
    const f = await fixture(t),
      filename = path.join(f.options.artRoot, 'ownednote142.art')
    if (kind === 'ambiguous')
      await fs.writeFile(path.join(f.options.artRoot, 'OwnedNote142.ART'), f.source.rawArts.get(142)!)
    else {
      await fs.unlink(filename)
      await fs.symlink(path.join(f.options.artRoot, 'ownednote144.art'), filename)
    }
    await assert.rejects(api.importTownmapNoteIcons(f.options), /ambiguous|regular contained/)
    await assert.rejects(fs.stat(f.options.output), { code: 'ENOENT' })
  }
})
test('note callers cannot request a subset or invoke accessor-based source choices', async t => {
  const f = await fixture(t),
    subset = { ...f.options, indexes: [142] }
  await assert.rejects(api.importTownmapNoteIcons(subset), /fixed by the required profile/)
  let reads = 0
  const accessor = { ...f.options }
  Object.defineProperty(accessor, 'artRoot', {
    get() {
      reads++
      throw Error('observed')
    },
  })
  await assert.rejects(api.importTownmapNoteIcons(accessor), /explicit artRoot/)
  assert.equal(reads, 0)
  await assert.rejects(fs.stat(f.options.output), { code: 'ENOENT' })
})
test('all note input paths are captured before asynchronous work', async t => {
  const f = await fixture(t),
    output = f.options.output,
    pending = api.importTownmapNoteIcons(f.options)
  f.options.names = path.join(f.directory, 'missing')
  f.options.artRoot = path.join(f.directory, 'missing-root')
  f.options.output = path.join(f.directory, 'redirected')
  const result = await pending
  assert.equal(result.output, output)
  assert.deepEqual(result.indexes, indexes)
  await assert.rejects(fs.stat(f.options.output), { code: 'ENOENT' })
})
test('unsafe names missing source palette0 and truncated ART never publish note content', async t => {
  for (const kind of ['name', 'palette', 'truncated'] as const) {
    const f = await fixture(t),
      filename = path.join(f.options.artRoot, 'ownednote142.art'),
      raw = Buffer.from(f.source.rawArts.get(142)!)
    if (kind === 'name')
      await fs.writeFile(f.options.names, f.namesBytes.toString().replace('OwnedNote142.ART', '../outside.ART'))
    if (kind === 'palette') {
      raw.writeUInt32LE(0, 12)
      raw.writeUInt32LE(1, 16)
      await fs.writeFile(filename, raw)
    }
    if (kind === 'truncated') await fs.writeFile(filename, raw.subarray(0, 132))
    await assert.rejects(api.importTownmapNoteIcons(f.options), /unsafe interface|palette0|ART/)
    await assert.rejects(fs.stat(f.options.output), { code: 'ENOENT' })
  }
})
