// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const { pathToFileURL } = require('node:url') as typeof import('node:url')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
let api: typeof import('../../scripts/import/import-selected-details.mts')
before(async () => {
  api = await import(pathToFileURL(path.resolve(__dirname, '../../scripts/import/import-selected-details.mts')).href)
})
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const statuses = '{27}{Owned magical}\n{10}{Owned unlocked}\n{9}{Owned locked}\n{26}{Owned jammed}\n'
async function fixture(t: import('node:test').TestContext) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'owned-selected-details-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  const intgame = path.join(directory, 'explicit-supplier.bin'),
    output = path.join(directory, 'output')
  const raw = Buffer.concat([
    Buffer.from(statuses + '{99}{Owned '),
    Buffer.from([0xe9]),
    Buffer.from('} human annotation\r\n'),
  ])
  await fs.writeFile(intgame, raw)
  return { directory, raw, options: { intgame, output, sourceEntry: 'owned-archive/MES/INTGAME.MES' } }
}
test('explicit supplier retains whole bytes and provenance with required status coverage', async t => {
  const f = await fixture(t),
    result = await api.importSelectedDetails(f.options)
  assert.equal(result.status, 'created')
  const descriptor = JSON.parse(
    await fs.readFile(path.join(result.output, 'rules/OriginalSelectedDetails.json'), 'utf8'),
  )
  assert.equal(descriptor.profile, 'native-selected-detail-text-v1')
  assert.equal(descriptor.intgame.sourceEntry, f.options.sourceEntry)
  assert.equal(descriptor.intgame.sha256, sha(f.raw))
  assert.equal(sha(await fs.readFile(path.join(result.output, descriptor.intgame.path))), sha(f.raw))
  const receipt = JSON.parse(await fs.readFile(path.join(result.output, 'SelectedDetailsImport.json'), 'utf8'))
  assert.equal(receipt.identity, result.identity)
  assert.deepEqual(receipt.requiredStatusIds, [9, 10, 26, 27])
  assert.equal(receipt.inputs[0].bytes, f.raw.length)
  assert.equal(receipt.inputs[0].sha256, sha(f.raw))
})
test('identical import is a timestamp-preserving no-op and edited output gets a candidate', async t => {
  const f = await fixture(t)
  await api.importSelectedDetails(f.options)
  const filename = path.join(f.options.output, 'rules/OriginalSelectedDetails.json'),
    date = new Date('2001-01-01T00:00:00Z')
  await fs.utimes(filename, date, date)
  assert.equal((await api.importSelectedDetails(f.options)).status, 'unchanged')
  assert.equal((await fs.stat(filename)).mtimeMs, date.getTime())
  await fs.writeFile(filename, 'preserved local edit')
  const next = await api.importSelectedDetails(f.options)
  assert.equal(next.status, 'candidate')
  assert.equal(next.output !== f.options.output, true)
  assert.equal(await fs.readFile(filename, 'utf8'), 'preserved local edit')
  const comparison = JSON.parse(await fs.readFile(path.join(next.output, 'Comparison.json'), 'utf8'))
  assert.deepEqual(comparison.changed, ['rules/OriginalSelectedDetails.json'])
  assert.equal((await api.importSelectedDetails(f.options)).output, next.output)
})
test('caller option mutation after entry cannot redirect the source, provenance or destination', async t => {
  const f = await fixture(t),
    originalOutput = f.options.output,
    pending = api.importSelectedDetails(f.options)
  f.options.intgame = path.join(f.directory, 'missing.mes')
  f.options.output = path.join(f.directory, 'redirected')
  f.options.sourceEntry = 'unreviewed/mes/intgame.mes'
  const result = await pending
  assert.equal(result.output, originalOutput)
  const descriptor = JSON.parse(
    await fs.readFile(path.join(result.output, 'rules/OriginalSelectedDetails.json'), 'utf8'),
  )
  assert.equal(descriptor.intgame.sourceEntry, 'owned-archive/MES/INTGAME.MES')
  await assert.rejects(fs.stat(f.options.output), { code: 'ENOENT' })
})
test('syntax, duplicate IDs, missing status coverage and oversized text reject without output', async t => {
  for (const raw of [
    '{9}{unterminated',
    statuses + '{9}{duplicate}',
    statuses.replace('{26}{Owned jammed}\n', ''),
    statuses + '{99}{' + 'x'.repeat(2000) + '}',
  ]) {
    const f = await fixture(t)
    await fs.writeFile(f.options.intgame, raw)
    await assert.rejects(api.importSelectedDetails(f.options), /description|selected details/)
    await assert.rejects(fs.stat(f.options.output), { code: 'ENOENT' })
  }
})
test('source must be a regular bounded file and cannot be a symlink', async t => {
  const oversized = await fixture(t),
    handle = await fs.open(oversized.options.intgame, 'r+')
  try {
    await handle.truncate(4 * 1024 * 1024 + 1)
  } finally {
    await handle.close()
  }
  await assert.rejects(api.importSelectedDetails(oversized.options), /regular bounded/)
  await assert.rejects(fs.stat(oversized.options.output), { code: 'ENOENT' })
  const linked = await fixture(t),
    target = path.join(linked.directory, 'actual-source.mes')
  await fs.rename(linked.options.intgame, target)
  await fs.symlink(target, linked.options.intgame)
  await assert.rejects(api.importSelectedDetails(linked.options), /ELOOP|regular bounded/)
  await assert.rejects(fs.stat(linked.options.output), { code: 'ENOENT' })
})
test('explicit source-entry association and own scalar options are mandatory', async t => {
  const f = await fixture(t)
  await assert.rejects(
    api.importSelectedDetails({ ...f.options, sourceEntry: 'mes/description.mes' }),
    /source identity/,
  )
  let reads = 0
  const options = { ...f.options }
  Object.defineProperty(options, 'intgame', {
    get() {
      reads++
      throw Error('getter observed')
    },
  })
  await assert.rejects(api.importSelectedDetails(options), /explicit intgame/)
  assert.equal(reads, 0)
  await assert.rejects(fs.stat(f.options.output), { code: 'ENOENT' })
})
test('changed valid source publishes a separate candidate while original source copy stays intact', async t => {
  const f = await fixture(t),
    original = await api.importSelectedDetails(f.options)
  await fs.writeFile(f.options.intgame, statuses + '{88}{Owned new message}\n')
  const changed = await api.importSelectedDetails(f.options)
  assert.equal(changed.status, 'candidate')
  assert.notEqual(changed.identity, original.identity)
  assert.equal(sha(await fs.readFile(path.join(original.output, 'source/SelectedDetails/intgame.mes'))), sha(f.raw))
  assert.equal(
    sha(await fs.readFile(path.join(changed.output, 'source/SelectedDetails/intgame.mes'))),
    sha(await fs.readFile(f.options.intgame)),
  )
})
