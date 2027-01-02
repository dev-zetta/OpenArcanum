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
const { ownedSelectedIconArt } =
  require('../../@openarcanum/agate/tests/fixtures/original-selected-icons.cts') as import('../../@openarcanum/agate/tests/fixtures/original-selected-icons.cts').OriginalSelectedIconFixtures
let api: typeof import('../../scripts/import/import-selected-icons.mts')
before(async () => {
  api = await import(pathToFileURL(path.resolve(__dirname, '../../scripts/import/import-selected-icons.mts')).href)
})
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
async function fixture(t: import('node:test').TestContext) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'owned-selected-icons-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  const names = path.join(directory, 'interface.mes'),
    artRoot = path.join(directory, 'art-interface'),
    output = path.join(directory, 'output')
  await fs.mkdir(artRoot)
  await fs.writeFile(names, '{436}{OwnedDoor.ART}// explicit source name\n{437}{Nested\\OwnedScenery.ART}\n')
  const raw = ownedSelectedIconArt()
  await fs.writeFile(path.join(artRoot, 'owneddoor.art'), raw)
  await fs.mkdir(path.join(artRoot, 'nEsTeD'))
  await fs.writeFile(path.join(artRoot, 'nEsTeD', 'ownedscenery.art'), raw)
  return { directory, raw, options: { names, artRoot, output, indexes: [436, 437] } }
}
test('whole explicit names and case-insensitive loose ART produce source-preserved real palette0 frame0 atlas', async t => {
  const f = await fixture(t),
    result = await api.importSelectedIcons(f.options)
  assert.equal(result.status, 'created')
  assert.deepEqual(result.indexes, [436, 437])
  const document = JSON.parse(await fs.readFile(path.join(result.output, 'rules/OriginalSelectedIcons.json'), 'utf8'))
  assert.equal(document.names.sha256, sha(await fs.readFile(f.options.names)))
  assert.equal(document.icons[0].source.sourceEntry, 'art/interface/OwnedDoor.ART')
  assert.equal(document.icons[1].source.sourceEntry, 'art/interface/Nested/OwnedScenery.ART')
  for (const row of document.icons) {
    assert.equal(sha(await fs.readFile(path.join(result.output, row.source.path))), sha(f.raw))
    const built = buildArtAtlases(f.raw, row.source.sourceEntry, `SelectedIcons/${row.index}`),
      sheet = built.sheets.find(part => part.paletteSlot === 0 && part.direction === 'North')!
    assert.equal(row.image.sha256, sha(sheet.png))
    assert.equal(sha(await fs.readFile(path.join(result.output, row.image.path))), sha(sheet.png))
    assert.deepEqual(row.frame, { x: 0, y: 4, width: 2, height: 1 })
  }
  const receipt = JSON.parse(await fs.readFile(path.join(result.output, 'SelectedIconsImport.json'), 'utf8'))
  assert.equal(receipt.identity, result.identity)
  assert.equal(receipt.inputs.length, 3)
  assert.equal(receipt.derivations.length, 2)
  assert.deepEqual(receipt.derivations[0].selected, { palette: 0, rotation: 0, frame: 0 })
})
test('repeat publication is a timestamp-preserving no-op and local image edits are never overwritten', async t => {
  const f = await fixture(t),
    first = await api.importSelectedIcons(f.options)
  const filename = path.join(first.output, 'Gfx/2D/SelectedIcons/436/Sprite.png'),
    date = new Date('2001-01-01T00:00:00Z')
  await fs.utimes(filename, date, date)
  assert.equal((await api.importSelectedIcons(f.options)).status, 'unchanged')
  assert.equal((await fs.stat(filename)).mtimeMs, date.getTime())
  await fs.writeFile(filename, 'preserved local image edit')
  const next = await api.importSelectedIcons(f.options)
  assert.equal(next.status, 'candidate')
  assert.equal(next.output !== first.output, true)
  assert.equal(await fs.readFile(filename, 'utf8'), 'preserved local image edit')
  assert.equal((await api.importSelectedIcons(f.options)).output, next.output)
})
test('missing, case-ambiguous and symlink ART suppliers reject before output', async t => {
  for (const kind of ['missing', 'ambiguous', 'symlink'] as const) {
    const f = await fixture(t),
      filename = path.join(f.options.artRoot, 'owneddoor.art')
    if (kind === 'missing') await fs.unlink(filename)
    if (kind === 'ambiguous') await fs.writeFile(path.join(f.options.artRoot, 'OwnedDoor.ART'), f.raw)
    if (kind === 'symlink') {
      await fs.unlink(filename)
      await fs.symlink(path.join(f.options.artRoot, 'nEsTeD/ownedscenery.art'), filename)
    }
    await assert.rejects(api.importSelectedIcons(f.options), /missing|ambiguous|regular contained/)
    await assert.rejects(fs.stat(f.options.output), { code: 'ENOENT' })
  }
})
test('names require exact present rows and safe relative ART namespace with no PNG fallback', async t => {
  for (const name of ['../outside.ART', '/absolute.ART', 'fallback.png', 'Owned Door.ART']) {
    const f = await fixture(t)
    await fs.writeFile(f.options.names, `{436}{${name}}`)
    await assert.rejects(api.importSelectedIcons({ ...f.options, indexes: [436] }), /unsafe interface/)
    await assert.rejects(fs.stat(f.options.output), { code: 'ENOENT' })
  }
  const f = await fixture(t)
  await fs.writeFile(f.options.names, '{437}{Nested\\OwnedScenery.ART}')
  await assert.rejects(api.importSelectedIcons(f.options), /missing exact interface MES row 436/)
})
test('raw ART palette0, binary bounds and complete decode are mandatory before publication', async t => {
  for (const kind of ['palette', 'truncated', 'oversized'] as const) {
    const f = await fixture(t),
      filename = path.join(f.options.artRoot, 'owneddoor.art'),
      raw = Buffer.from(f.raw)
    if (kind === 'palette') {
      raw.writeUInt32LE(0, 12)
      raw.writeUInt32LE(1, 16)
      await fs.writeFile(filename, raw)
    }
    if (kind === 'truncated') await fs.writeFile(filename, raw.subarray(0, 132))
    if (kind === 'oversized') {
      const handle = await fs.open(filename, 'r+')
      try {
        await handle.truncate(64 * 1024 * 1024 + 1)
      } finally {
        await handle.close()
      }
    }
    await assert.rejects(api.importSelectedIcons({ ...f.options, indexes: [436] }), /palette0|ART|regular bounded/)
    await assert.rejects(fs.stat(f.options.output), { code: 'ENOENT' })
  }
})
test('all caller choices and dense numeric indexes are captured before asynchronous work', async t => {
  const f = await fixture(t),
    originalOutput = f.options.output,
    pending = api.importSelectedIcons(f.options)
  f.options.names = path.join(f.directory, 'missing')
  f.options.artRoot = path.join(f.directory, 'other-root')
  f.options.output = path.join(f.directory, 'redirected')
  f.options.indexes.fill(435)
  const result = await pending
  assert.equal(result.output, originalOutput)
  assert.deepEqual(result.indexes, [436, 437])
  await assert.rejects(fs.stat(f.options.output), { code: 'ENOENT' })
})
test('duplicate, unsupported and accessor indexes cannot invoke loose lookup or publish', async t => {
  const f = await fixture(t)
  await assert.rejects(api.importSelectedIcons({ ...f.options, indexes: [436, 436] }), /duplicate/)
  await assert.rejects(api.importSelectedIcons({ ...f.options, indexes: [432] }), /unsupported/)
  let reads = 0
  const indexes = [436]
  Object.defineProperty(indexes, '0', {
    get() {
      reads++
      throw Error('observed')
    },
  })
  await assert.rejects(api.importSelectedIcons({ ...f.options, indexes }), /unsupported/)
  assert.equal(reads, 0)
  await assert.rejects(fs.stat(f.options.output), { code: 'ENOENT' })
})
