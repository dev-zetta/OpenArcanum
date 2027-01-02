// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const { pathToFileURL } = require('node:url') as typeof import('node:url')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
let api: typeof import('../../scripts/import/import-object-descriptions.mts')
before(async () => {
  api = await import(pathToFileURL(path.resolve(__dirname, '../../scripts/import/import-object-descriptions.mts')).href)
})
const sha = (raw: Uint8Array) => createHash('sha256').update(raw).digest('hex')
async function fixture(t: import('node:test').TestContext) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'owned-object-descriptions-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  const description = path.join(directory, 'description.mes'),
    gamedesc = path.join(directory, 'gamedesc.mes'),
    gamekey = path.join(directory, 'gamekey.mes'),
    output = path.join(directory, 'output')
  await fs.writeFile(description, '{2}{Unknown item}Unbraced human annotation\n{1}{Owned box}\n')
  await fs.writeFile(gamedesc, '{30001}{Owned module name}\n')
  await fs.writeFile(gamekey, '{12}{Owned key}\n')
  return { directory, options: { description, gamedesc, gamekey, output } }
}
test('whole explicit MES suppliers retain exact bytes and source pins without publishing hidden defaults', async t => {
  const f = await fixture(t),
    result = await api.importObjectDescriptions(f.options)
  assert.equal(result.status, 'created')
  assert.equal(result.maximumDescriptionId, 30001)
  const descriptor = JSON.parse(
    await fs.readFile(path.join(f.options.output, 'rules/OriginalObjectDescriptions.json'), 'utf8'),
  )
  assert.equal(descriptor.profile, 'native-object-examine-v1')
  for (const name of ['description', 'gamedesc', 'gamekey'] as const) {
    const raw = await fs.readFile(f.options[name]),
      copy = await fs.readFile(path.join(f.options.output, descriptor[name].path))
    assert.equal(sha(copy), sha(raw))
    assert.equal(descriptor[name].sha256, sha(raw))
    assert.equal(descriptor[name].sourceEntry, `mes/${name}.mes`)
  }
})
test('optional absent module and key sources are explicitly null', async t => {
  const f = await fixture(t)
  await api.importObjectDescriptions({ description: f.options.description, output: f.options.output })
  const descriptor = JSON.parse(
    await fs.readFile(path.join(f.options.output, 'rules/OriginalObjectDescriptions.json'), 'utf8'),
  )
  assert.equal(descriptor.gamedesc, null)
  assert.equal(descriptor.gamekey, null)
})
test('repeat import preserves installed bytes and timestamps while edits get a separate candidate', async t => {
  const f = await fixture(t)
  await api.importObjectDescriptions(f.options)
  const filename = path.join(f.options.output, 'rules/OriginalObjectDescriptions.json'),
    date = new Date('2001-01-01T00:00:00Z')
  await fs.utimes(filename, date, date)
  assert.equal((await api.importObjectDescriptions(f.options)).status, 'unchanged')
  assert.equal((await fs.stat(filename)).mtimeMs, date.getTime())
  await fs.writeFile(filename, 'owned edit')
  const next = await api.importObjectDescriptions(f.options)
  assert.equal(next.status, 'candidate')
  assert.equal(next.output !== f.options.output, true)
  assert.equal(await fs.readFile(filename, 'utf8'), 'owned edit')
})
test('malformed, duplicate and symlink suppliers reject before publication', async t => {
  for (const kind of ['syntax', 'duplicate', 'symlink'] as const) {
    const f = await fixture(t)
    if (kind === 'syntax') await fs.writeFile(f.options.description, '{1}{unterminated')
    if (kind === 'duplicate') await fs.writeFile(f.options.description, '{1}{first}{1}{second}')
    if (kind === 'symlink') {
      await fs.unlink(f.options.description)
      await fs.symlink(f.options.gamedesc, f.options.description)
    }
    await assert.rejects(api.importObjectDescriptions(f.options), /description|regular bounded/)
    await assert.rejects(fs.stat(f.options.output), { code: 'ENOENT' })
  }
})
