// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const { pathToFileURL } = require('node:url') as typeof import('node:url')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { ownedZip } = require('../smoke/art-test-fixtures.cts') as { ownedZip: import('../smoke/art-test-fixtures.cts').OwnedZip }
let runImport: typeof import('../../scripts/import/import-position-terrain.mts').importPositionTerrain
before(async () => {
  runImport = (await import(pathToFileURL(path.resolve(__dirname, '../../scripts/import/import-position-terrain.mts')).href))
    .importPositionTerrain
})
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
async function fixture(t: import('node:test').TestContext) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'owned-position-terrain-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  const archive = path.join(directory, 'owned.zip'),
    output = path.join(directory, 'output')
  const sector = Buffer.alloc(4 + 16384 + 12)
  for (let i = 0; i < 4096; i++) sector.writeUInt32LE(0x180, 4 + i * 4)
  sector.writeUInt32LE(0x00400180, 4 + 459 * 4)
  sector.writeUInt32LE(1, 4 + 16384)
  sector.writeUInt32LE(0xaa0000, 8 + 16384)
  const entries: [string, Buffer][] = [
    ['Arcanum/maps/Owned water/134217731.sec', sector],
    ['Arcanum/art/tile/tilename.mes', Buffer.from('{0}{dry 0}\n{1}{wet/s 0}\n')],
  ]
  const write = () => fs.writeFile(archive, ownedZip(entries))
  await write()
  return { directory, archive, output, maps: ['Owned water'], sector, entries, write }
}
test('terrain import retains complete original sectors and hashed names without modifying the archive', async t => {
  const f = await fixture(t),
    before = hash(await fs.readFile(f.archive)),
    result = await runImport(f)
  assert.equal(result.status, 'created')
  assert.equal(result.sectors, 1)
  assert.equal(result.wetTiles, 1)
  const descriptor = JSON.parse(await fs.readFile(path.join(f.output, 'rules/OriginalPositionTerrain.json'), 'utf8'))
  assert.equal(descriptor.version, 1)
  assert.equal(descriptor.profile, 'original-sec-tile-metadata-v1')
  assert.equal(descriptor.sectors[0].mapId, 'Owned water')
  for (const ref of [descriptor.sectors[0].sector, descriptor.sectors[0].tileNames]) {
    const bytes = await fs.readFile(path.join(f.output, ref.path))
    assert.equal(hash(bytes), ref.sha256)
  }
  assert.equal(hash(await fs.readFile(f.archive)), before)
})
test('identical imports are a no-op and edited terrain bytes produce a separate candidate', async t => {
  const f = await fixture(t),
    first = await runImport(f),
    filename = path.join(f.output, 'OriginalPositionTerrain/0.sec')
  const date = new Date('2000-01-01T00:00:00Z')
  await fs.utimes(filename, date, date)
  const again = await runImport(f)
  assert.equal(again.status, 'unchanged')
  assert.equal(again.contentId, first.contentId)
  assert.equal((await fs.stat(filename)).mtimeMs, date.getTime())
  await fs.writeFile(filename, 'owned modder edit')
  const candidate = await runImport(f)
  assert.equal(candidate.status, 'candidate')
  assert.notEqual(candidate.output, f.output)
  assert.equal(await fs.readFile(filename, 'utf8'), 'owned modder edit')
  assert.deepEqual(candidate.comparison?.changed, ['OriginalPositionTerrain/0.sec'])
})
test('missing tables, ambiguous sectors, unknown selectors and unsafe map names reject before publication', async t => {
  for (const kind of ['table', 'duplicate', 'metadata', 'map'] as const) {
    const f = await fixture(t)
    if (kind === 'table') f.entries.pop()
    if (kind === 'duplicate') f.entries.push(['Other/maps/Owned water/134217731.sec', f.sector])
    if (kind === 'metadata') f.sector.writeUInt32LE(0x00800180, 4)
    await f.write()
    await assert.rejects(
      runImport({ ...f, ...(kind === 'map' ? { maps: ['../Owned water'] } : {}) }),
      /tile\/tilename|Ambiguous terrain sector|Unresolved terrain|unique map names/,
    )
    await assert.rejects(fs.stat(f.output), { code: 'ENOENT' })
  }
})
