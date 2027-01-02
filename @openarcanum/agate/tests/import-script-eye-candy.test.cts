// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const { pathToFileURL } = require('node:url') as typeof import('node:url')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { createScriptEyeCandyFixture } =
  require('./fixtures/original-script-eye-candy.cts') as import('./fixtures/original-script-eye-candy.cts').ScriptEyeCandyFixtures
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
let importer: any
before(async () => {
  importer = await import(pathToFileURL(path.resolve(__dirname, '../../../scripts/import/import-script-eye-candy.mts')).href)
})
async function fixture(t: import('node:test').TestContext, options: { palette1?: boolean } = {}) {
  const base = await fs.mkdtemp(path.join(process.env.TMPDIR!, 'script-eye-candy-import-')),
    data = path.join(base, 'data'),
    output = path.join(base, 'output'),
    manifest = path.join(base, 'input.json')
  t.after(async () => {
    await fs.rm(base, { recursive: true, force: true })
  })
  const source = createScriptEyeCandyFixture(options)
  for (const [name, bytes] of source.files) {
    const file = path.join(data, name)
    await fs.mkdir(path.dirname(file), { recursive: true })
    await fs.writeFile(file, bytes)
  }
  const write = () => fs.writeFile(manifest, JSON.stringify(source.input))
  await write()
  return { base, data, output, manifest, source, write, options: { manifest, data, output } }
}
test('bounded source importer publishes nine verified effects and no-op rerun preserves every output', async t => {
  const f = await fixture(t),
    one = await importer.importScriptEyeCandy(f.options)
  assert.equal(one.status, 'created')
  assert.equal(one.definitions, 9)
  const file = path.join(one.output, 'rules/OriginalScriptEyeCandy.json'),
    before = await fs.readFile(file),
    stat = await fs.stat(file)
  const two = await importer.importScriptEyeCandy(f.options)
  assert.equal(two.status, 'unchanged')
  assert.equal(two.contentId, one.contentId)
  assert.equal((await fs.readFile(file)).equals(before), true)
  assert.equal((await fs.stat(file)).mtimeMs, stat.mtimeMs)
  const report = JSON.parse(await fs.readFile(path.join(one.output, 'ScriptEyeCandyImport.json'), 'utf8'))
  assert.equal(report.definitions.length, 9)
  assert.equal(report.definitions[2].layers.join(','), 'fore,back')
})
test('changed source palette creates a candidate and preserves the previously accepted output', async t => {
  const f = await fixture(t),
    one = await importer.importScriptEyeCandy(f.options),
    file = path.join(one.output, 'rules/OriginalScriptEyeCandy.json'),
    before = await fs.readFile(file)
  const source = f.source.input.art[0]!.source,
    raw = Buffer.from(await fs.readFile(path.join(f.data, source.path)))
  raw.writeUInt32LE(0x00abcdef, 132 + 4)
  source.sha256 = sha(raw)
  await fs.writeFile(path.join(f.data, source.path), raw)
  await f.write()
  const two = await importer.importScriptEyeCandy(f.options)
  assert.equal(two.status, 'candidate')
  assert.notEqual(two.output, one.output)
  assert.notEqual(two.contentId, one.contentId)
  assert.equal((await fs.readFile(file)).equals(before), true)
  assert.equal(
    JSON.parse(await fs.readFile(path.join(two.output, 'Comparison.json'), 'utf8')).changed.includes(
      'rules/OriginalScriptEyeCandy.json',
    ),
    true,
  )
})
test('edited converted output is preserved and yields a fresh complete review candidate', async t => {
  const f = await fixture(t),
    one = await importer.importScriptEyeCandy(f.options),
    file = path.join(one.output, 'Gfx/2D/Original/eye_candy/Owned_F/0/North/Sprite.png')
  const edit = Buffer.from('local edited PNG')
  await fs.writeFile(file, edit)
  const two = await importer.importScriptEyeCandy(f.options)
  assert.equal(two.status, 'candidate')
  assert.equal((await fs.readFile(file)).equals(edit), true)
  assert.notEqual(
    (await fs.readFile(path.join(two.output, 'Gfx/2D/Original/eye_candy/Owned_F/0/North/Sprite.png'))).length,
    edit.length,
  )
})
test('source hash mismatch fails before any final output publication', async t => {
  const f = await fixture(t)
  f.source.input.art[0]!.source.sha256 = '0'.repeat(64)
  await f.write()
  await assert.rejects(importer.importScriptEyeCandy(f.options), /manifest hash differs/)
  await assert.rejects(fs.lstat(f.output), { code: 'ENOENT' })
})
test('the real selected empty sound requirement is validated before publishing', async t => {
  const f = await fixture(t),
    source = f.source.input.sound,
    bytes = Buffer.from('{24070}{fake.wav}')
  source.sha256 = sha(bytes)
  await fs.writeFile(path.join(f.data, source.path), bytes)
  await f.write()
  await assert.rejects(importer.importScriptEyeCandy(f.options), /explicitly empty/)
  await assert.rejects(fs.lstat(f.output), { code: 'ENOENT' })
})
test('the importer uses the same bounded standalone name-section grammar as runtime admission', async t => {
  const f = await fixture(t),
    source = f.source.input.names,
    raw = Buffer.from('-----NEC-EVIL-conjure palette 1\r\n{500}{Owned}\r\nConveyance\r\n')
  source.sha256 = sha(raw)
  await fs.writeFile(path.join(f.data, source.path), raw)
  await f.write()
  const result = await importer.importScriptEyeCandy(f.options)
  assert.equal(result.status, 'created')
  assert.equal(result.definitions, 9)
  const descriptor = JSON.parse(
    await fs.readFile(path.join(result.output, 'rules/OriginalScriptEyeCandy.json'), 'utf8'),
  )
  assert.equal(descriptor.names.sha256, sha(raw))
  assert.equal((await fs.readFile(path.join(result.output, source.path))).equals(raw), true)
})
test('unsafe source traversal and symbolic links cannot become supplier identities', async t => {
  const traversal = await fixture(t)
  traversal.source.input.art[0]!.source.path = '../escape.art'
  await traversal.write()
  await assert.rejects(importer.importScriptEyeCandy(traversal.options), /invalid source/)
  const symlink = await fixture(t),
    source = symlink.source.input.art[0]!.source,
    filename = path.join(symlink.data, source.path),
    target = filename + '.real'
  await fs.rename(filename, target)
  await fs.symlink(target, filename)
  await assert.rejects(importer.importScriptEyeCandy(symlink.options), /ELOOP|non-symlink/)
  await assert.rejects(fs.lstat(symlink.output), { code: 'ENOENT' })
})
test('all physical palettes are exported and effective source palette1 remains explicit', async t => {
  const f = await fixture(t, { palette1: true }),
    result = await importer.importScriptEyeCandy(f.options)
  const descriptor = JSON.parse(
    await fs.readFile(path.join(result.output, 'rules/OriginalScriptEyeCandy.json'), 'utf8'),
  )
  assert.deepEqual(
    descriptor.art[0].stages.map((row: any) => row.palette),
    [0, 1],
  )
  assert.equal(
    (await fs.stat(path.join(result.output, 'Gfx/2D/Original/eye_candy/Owned_F/1/North/Sprite.png'))).isFile(),
    true,
  )
})
