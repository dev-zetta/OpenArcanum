const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const { pathToFileURL } = require('node:url') as typeof import('node:url')
let runImport: typeof import('../scripts/import-art.mts').importArt
before(async () => { runImport = (await import(pathToFileURL(path.resolve(__dirname, '../scripts/import-art.mts')).href)).importArt })
function ownedArt(color = 0x00112233) {
  const bytes = Buffer.alloc(132 + 2 * 1024 + 28 + 1)
  bytes.writeUInt32LE(1, 0); bytes.writeUInt32LE(8, 4); bytes.writeUInt32LE(8, 8)
  bytes.writeUInt32LE(1, 12); bytes.writeUInt32LE(1, 20); bytes.writeUInt32LE(1, 32)
  bytes.writeUInt32LE(color, 132 + 4); bytes.writeUInt32LE(0x00445566, 132 + 1024 + 4)
  const frame = 132 + 2 * 1024
  bytes.writeUInt32LE(1, frame); bytes.writeUInt32LE(1, frame + 4); bytes.writeUInt32LE(1, frame + 8)
  bytes[frame + 28] = 1
  return bytes
}
async function fixture(t: import('node:test').TestContext) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'arcanum-art-import-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  const file = path.join(directory, 'owned.ART'), output = path.join(directory, 'output'), bytes = ownedArt()
  await fs.writeFile(file, bytes)
  return { directory, file, output, bytes, resource: 'Scenery/Owned/PaletteProbe' }
}
test('ART import publishes all original sparse palette IDs and a hashed manifest without changing the input', async t => {
  const f = await fixture(t), result = await runImport(f)
  assert.equal(result.status, 'created'); assert.equal(result.output, f.output)
  assert.deepEqual(result.manifest.paletteSlots, [0, 2])
  const meta = JSON.parse(await fs.readFile(path.join(f.output, 'Gfx/2D', f.resource, 'Meta.json'), 'utf8'))
  assert.deepEqual(meta.paletteSlots, [0, 2]); assert.equal(meta.imageExtension, 'png')
  for (const file of result.manifest.files) {
    const bytes = await fs.readFile(path.join(f.output, file.path))
    assert.equal(bytes.length, file.byteLength)
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'), file.sha256)
  }
  assert.deepEqual(await fs.readFile(f.file), f.bytes)
})
test('identical ART imports are a true no-op, preserving output mtimes', async t => {
  const f = await fixture(t), first = await runImport(f), manifest = path.join(first.output, 'Import.json')
  const date = new Date('2000-01-01T00:00:00Z'); await fs.utimes(manifest, date, date)
  const second = await runImport(f)
  assert.equal(second.status, 'unchanged'); assert.equal(second.contentId, first.contentId)
  assert.equal((await fs.stat(manifest)).mtimeMs, date.getTime())
})
test('edited atlases and changed sources produce separate repeatable candidates and comparisons', async t => {
  const f = await fixture(t), first = await runImport(f)
  const png = first.manifest.files.find(file => file.path.endsWith('Sprite.png'))!.path
  const edited = Buffer.from('deliberate local edit'); await fs.writeFile(path.join(f.output, png), edited)
  const candidate = await runImport(f)
  assert.equal(candidate.status, 'candidate'); assert.notEqual(candidate.output, f.output)
  assert.deepEqual(await fs.readFile(path.join(f.output, png)), edited)
  const comparison = JSON.parse(await fs.readFile(path.join(candidate.output, 'Comparison.json'), 'utf8'))
  assert.deepEqual(comparison.changed, [png])
  const repeat = await runImport(f)
  assert.equal(repeat.status, 'unchanged'); assert.equal(repeat.output, candidate.output)
  await fs.writeFile(f.file, ownedArt(0x00778899))
  const changed = await runImport(f)
  assert.equal(changed.status, 'candidate'); assert.notEqual(changed.contentId, first.contentId)
  assert.notEqual(changed.output, candidate.output)
  assert.deepEqual(await fs.readFile(path.join(f.output, png)), edited)
})
test('ART import rejects unsafe paths and source/output aliases without modifying existing data', async t => {
  const f = await fixture(t)
  await assert.rejects(runImport({ ...f, resource: '../escape' }), /path/i)
  await assert.rejects(runImport({ ...f, output: f.file }), /directory/)
  const link = path.join(f.directory, 'linked-output'); await fs.symlink(f.directory, link, 'dir')
  await assert.rejects(runImport({ ...f, output: link }), /symlink/)
  assert.deepEqual(await fs.readFile(f.file), f.bytes)
  await assert.rejects(fs.stat(f.output), { code: 'ENOENT' })
})
test('comparison does not follow nested output symlinks and preserves the source on re-import', async t => {
  const f = await fixture(t); await runImport(f)
  const generated = path.join(f.output, 'Gfx'); await fs.rm(generated, { recursive: true })
  await fs.symlink(f.directory, generated, 'dir')
  const candidate = await runImport(f)
  assert.equal(candidate.status, 'candidate')
  assert.ok(candidate.comparison!.extra.includes('Gfx'))
  assert.deepEqual(await fs.readFile(f.file), f.bytes)
  assert.equal((await fs.lstat(generated)).isSymbolicLink(), true)
})
