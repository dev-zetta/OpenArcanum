// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const { pathToFileURL } = require('node:url') as typeof import('node:url')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { createSpellEyeCandyFixture } =
  require('./fixtures/original-spell-eye-candy.cts') as import('./fixtures/original-spell-eye-candy.cts').SpellEyeCandyFixtures
let importer: typeof import('../../../scripts/import/import-spell-eye-candy.mts')
before(async () => {
  importer = await import(pathToFileURL(path.resolve(__dirname, '../../../scripts/import/import-spell-eye-candy.mts')).href)
})
async function fixture(t: import('node:test').TestContext, timed = false) {
  const base = await fs.mkdtemp(path.join(process.env.TMPDIR!, 'spell-eye-candy-import-'))
  t.after(() => fs.rm(base, { recursive: true, force: true }))
  const data = path.join(base, 'data'),
    output = path.join(base, 'output'),
    manifest = path.join(base, 'inputs.json'),
    source = createSpellEyeCandyFixture({ timed })
  for (const [name, bytes] of source.files) {
    const file = path.join(data, name)
    await fs.mkdir(path.dirname(file), { recursive: true })
    await fs.writeFile(file, bytes)
  }
  const write = () => fs.writeFile(manifest, JSON.stringify(source.input))
  await write()
  return { data, output, manifest, source, write, options: { data, output, manifest } }
}
test('spell importer publishes its separate descriptor with runtime902 and identical import is a no-op', async t => {
  const f = await fixture(t),
    first = await importer.importSpellEyeCandy(f.options)
  assert.equal(first.status, 'created')
  assert.equal(first.definitions, 1)
  const file = path.join(first.output, 'rules/OriginalSpellEyeCandy.json'),
    before = await fs.readFile(file),
    stat = await fs.stat(file)
  const descriptor = JSON.parse(before.toString()),
    report = JSON.parse(await fs.readFile(path.join(first.output, 'SpellEyeCandyImport.json'), 'utf8'))
  assert.equal(descriptor.rules.sourceEntry, 'rules/SpellEyeCandy.mes')
  assert.equal(report.definitions[0].id, 902)
  assert.deepEqual(report.definitions[0].layers, ['fore', 'back'])
  await assert.rejects(fs.lstat(path.join(first.output, 'rules/OriginalScriptEyeCandy.json')), { code: 'ENOENT' })
  const next = await importer.importSpellEyeCandy(f.options)
  assert.equal(next.status, 'unchanged')
  assert.equal(next.contentId, first.contentId)
  assert.equal((await fs.readFile(file)).equals(before), true)
  assert.equal((await fs.stat(file)).mtimeMs, stat.mtimeMs)
})
test('explicit timed spell import preserves both identities and never overwrites edited output', async t => {
  const f = await fixture(t, true),
    first = await importer.importSpellEyeCandy(f.options)
  assert.equal(first.definitions, 2)
  const file = path.join(first.output, 'rules/OriginalSpellEyeCandy.json'),
    descriptor = JSON.parse(await fs.readFile(file, 'utf8')),
    report = JSON.parse(await fs.readFile(path.join(first.output, 'SpellEyeCandyImport.json'), 'utf8'))
  assert.equal(descriptor.version, 2)
  assert.equal(descriptor.profile, 'native-item-spell-eye-candy-150-189-v2')
  assert.deepEqual(
    report.definitions.map((r: any) => r.id),
    [902, 1136],
  )
  assert.equal((await importer.importSpellEyeCandy(f.options)).status, 'unchanged')
  const edited = Buffer.from(JSON.stringify({ ...descriptor, modderNote: 'owned edit' }))
  await fs.writeFile(file, edited)
  const candidate = await importer.importSpellEyeCandy(f.options)
  assert.equal(candidate.status, 'candidate')
  assert.notEqual(candidate.output, first.output)
  assert.equal((await fs.readFile(file)).equals(edited), true)
})
test('a changed whole rules supplier produces a candidate and preserves accepted spell output', async t => {
  const f = await fixture(t),
    first = await importer.importSpellEyeCandy(f.options),
    file = path.join(first.output, 'rules/OriginalSpellEyeCandy.json'),
    before = await fs.readFile(file)
  const ref = f.source.input.rules,
    bytes = Buffer.concat([f.source.files.get(ref.path)!, Buffer.from('\n// owned source annotation\n')])
  ref.sha256 = createHash('sha256').update(bytes).digest('hex')
  await fs.writeFile(path.join(f.data, ref.path), bytes)
  await f.write()
  const next = await importer.importSpellEyeCandy(f.options)
  assert.equal(next.status, 'candidate')
  assert.notEqual(next.contentId, first.contentId)
  assert.notEqual(next.output, first.output)
  assert.equal((await fs.readFile(file)).equals(before), true)
  const comparison = JSON.parse(await fs.readFile(path.join(next.output, 'Comparison.json'), 'utf8'))
  assert.equal(comparison.changed.includes('rules/OriginalSpellEyeCandy.json'), true)
})
test('source tampering and supplier namespace substitution fail before publication', async t => {
  const wrongHash = await fixture(t)
  wrongHash.source.input.art[0]!.source.sha256 = '0'.repeat(64)
  await wrongHash.write()
  await assert.rejects(importer.importSpellEyeCandy(wrongHash.options), /manifest hash differs/)
  await assert.rejects(fs.lstat(wrongHash.output), { code: 'ENOENT' })
  const wrongSupplier = await fixture(t)
  wrongSupplier.source.input.rules.sourceEntry = 'rules/ScriptEyeCandy.mes'
  await wrongSupplier.write()
  await assert.rejects(importer.importSpellEyeCandy(wrongSupplier.options), /wrong original rules supplier/)
  await assert.rejects(fs.lstat(wrongSupplier.output), { code: 'ENOENT' })
})

module.exports = {}
