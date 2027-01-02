const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const { pathToFileURL } = require('node:url') as typeof import('node:url')
let inspect: typeof import('../../scripts/import/inspect-art.mts').inspectArt
before(async () => {
  inspect = (await import(pathToFileURL(path.resolve(__dirname, '../../scripts/import/inspect-art.mts')).href)).inspectArt
})
function ownedArt() {
  const bytes = Buffer.alloc(132 + 1024 + 28 + 1)
  bytes.writeUInt32LE(1, 0)
  bytes.writeUInt32LE(8, 4)
  bytes.writeUInt32LE(8, 8)
  bytes.writeUInt32LE(1, 12)
  bytes.writeUInt32LE(1, 32)
  bytes.writeUInt32LE(0x00112233, 132 + 4)
  const frame = 132 + 1024
  bytes.writeUInt32LE(1, frame)
  bytes.writeUInt32LE(1, frame + 4)
  bytes.writeUInt32LE(1, frame + 8)
  bytes[frame + 28] = 1
  return bytes
}
async function fixture(t: import('node:test').TestContext) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'arcanum-art-inspect-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  const file = path.join(directory, 'owned.ART'),
    bytes = ownedArt()
  await fs.writeFile(file, bytes)
  return { directory, file, bytes }
}
test('ART inspection retains identities and palette slots without exporting decoded retail payloads or changing input', async t => {
  const f = await fixture(t),
    output = path.join(f.directory, 'nested', 'inspection.json')
  const report = await inspect({ file: f.file, json: output })
  assert.equal(report.source.byteLength, f.bytes.length)
  assert.deepEqual(
    report.palettes.map(palette => palette.slot),
    [0],
  )
  assert.equal(report.frames[0].encoding, 'raw')
  assert.equal(report.frames[0].width, 1)
  assert.equal(report.frames[0].indicesSha256.length, 64)
  assert.equal(JSON.stringify(report).includes('encodedPixels'), false)
  assert.equal(JSON.stringify(report).includes('rawPalette'), false)
  assert.deepEqual(await fs.readFile(f.file), f.bytes)
  assert.deepEqual(JSON.parse(await fs.readFile(output, 'utf8')), report)
})
test('ART inspection opt-in reports opaque trailer identity without exporting its bytes', async t => {
  const f = await fixture(t),
    trailer = Buffer.from([0, 255, 2, 3, 4]),
    output = path.join(f.directory, 'report.json')
  const bytes = Buffer.concat([f.bytes, trailer])
  await fs.writeFile(f.file, bytes)
  await assert.rejects(inspect({ file: f.file, json: output }), /Unclassified trailing/)
  await assert.rejects(fs.stat(output), { code: 'ENOENT' })
  const report = await inspect({ file: f.file, json: output, trailingData: 'preserve' })
  assert.deepEqual(report.source.trailingData, {
    policy: 'preserve',
    sourceOffset: f.bytes.length,
    byteLength: trailer.length,
    sha256: require('node:crypto').createHash('sha256').update(trailer).digest('hex'),
  })
  assert.equal(JSON.stringify(report).includes('"bytes"'), false)
  assert.deepEqual(await fs.readFile(f.file), bytes)
  assert.deepEqual(JSON.parse(await fs.readFile(output, 'utf8')), report)
  await assert.rejects(inspect({ file: f.file, trailingData: 'ignore' as never }), /trailing|policy|option/i)
})
test('ART inspection rejects ambiguous sources and direct source replacement before writing', async t => {
  const f = await fixture(t)
  await assert.rejects(inspect({ file: f.file, archive: f.file, entry: 'bad' }), /Choose exactly/)
  await assert.rejects(inspect({ archive: f.file }), /Choose exactly/)
  await assert.rejects(inspect({ file: f.file, json: f.file }), /must not replace/)
  assert.deepEqual(await fs.readFile(f.file), f.bytes)
})
test('ART report publication replaces an output symlink without following it into the original', async t => {
  const f = await fixture(t),
    output = path.join(f.directory, 'report.json')
  await fs.symlink(f.file, output)
  const report = await inspect({ file: f.file, json: output })
  assert.equal((await fs.lstat(output)).isSymbolicLink(), false)
  assert.deepEqual(JSON.parse(await fs.readFile(output, 'utf8')), report)
  assert.deepEqual(await fs.readFile(f.file), f.bytes)
})
test('ART report publication rejects source replacement through directory aliases in either source or report path', async t => {
  const f = await fixture(t),
    alias = path.join(f.directory, 'alias')
  await fs.symlink(f.directory, alias, 'dir')
  const aliasedFile = path.join(alias, path.basename(f.file))
  await assert.rejects(inspect({ file: f.file, json: aliasedFile }), /must not replace/)
  await assert.rejects(inspect({ file: aliasedFile, json: f.file }), /must not replace/)
  assert.deepEqual(await fs.readFile(f.file), f.bytes)
})
