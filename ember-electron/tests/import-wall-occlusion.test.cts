// SPDX-License-Identifier: GPL-3.0-or-later
// Independent PE headers and table layout; no original executable/table bytes.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const { pathToFileURL } = require('node:url') as typeof import('node:url')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
let api: typeof import('../../scripts/import/import-wall-occlusion.mts')
before(async () => {
  api = await import(pathToFileURL(path.resolve(__dirname, '../../scripts/import/import-wall-occlusion.mts')).href)
})
const sha = (raw: Uint8Array) => createHash('sha256').update(raw).digest('hex')
function profile(): Buffer {
  const raw = Buffer.alloc(5328)
  raw.write('owned profile', 0, 'ascii')
  raw.writeUInt32LE(1, 16)
  raw.set([1, 2, 4, 8], 36)
  for (let row = 0; row < 34; row++) {
    const at = 0x170 + 144 * row
    for (let column = 0; column < 10; column++) raw.writeInt32LE(-1, at + 24 + column * 4)
    for (let column = 0; column < 20; column++) raw.writeInt32LE(-1, at + 64 + column * 4)
  }
  return raw
}
function pe(tables = profile()): Buffer {
  const raw = Buffer.alloc(0x4000),
    pe = 0x80,
    optional = pe + 24,
    section = optional + 0xe0
  raw.write('MZ')
  raw.writeUInt32LE(pe, 0x3c)
  raw.writeUInt32LE(0x4550, pe)
  raw.writeUInt16LE(0x14c, pe + 4)
  raw.writeUInt16LE(1, pe + 6)
  raw.writeUInt16LE(0xe0, pe + 20)
  raw.writeUInt16LE(0x10b, optional)
  raw.writeUInt32LE(0x400000, optional + 28)
  raw.writeUInt32LE(0x3000, section + 8)
  raw.writeUInt32LE(0x1a3000, section + 12)
  raw.writeUInt32LE(0x3000, section + 16)
  raw.writeUInt32LE(0x200, section + 20)
  tables.copy(raw, 0x1080)
  return raw
}
async function fixture(t: import('node:test').TestContext) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'owned-wall-occlusion-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  const input = path.join(directory, 'owned.bin'),
    output = path.join(directory, 'output'),
    raw = profile()
  await fs.writeFile(input, raw)
  return { directory, input, output, raw }
}
test('PE table extraction selects the complete file-backed source window including its opaque prefix', () => {
  const tables = profile(),
    raw = pe(tables),
    before = sha(raw),
    result = api.extractWallOcclusionPeWindow(raw)
  assert.deepEqual(
    { fileOffset: result.fileOffset, imageBase: result.imageBase, bytes: result.bytes.length },
    { fileOffset: 0x1080, imageBase: 0x400000, bytes: 5328 },
  )
  assert.equal(sha(result.bytes), sha(tables))
  assert.equal(result.bytes.toString('ascii', 0, 13), 'owned profile')
  result.bytes.fill(0)
  assert.equal(sha(raw), before, 'extracted data is detached from input')
})
test('PE extraction rejects malformed headers, uncovered data and overlapping section suppliers', () => {
  const section = 0x178
  for (const kind of ['signature', 'machine', 'magic', 'headers', 'uncovered', 'truncated', 'overlap'] as const) {
    const raw = pe()
    if (kind === 'signature') raw.write('NO')
    if (kind === 'machine') raw.writeUInt16LE(0x8664, 0x84)
    if (kind === 'magic') raw.writeUInt16LE(0x20b, 0x98)
    if (kind === 'headers') raw.writeUInt32LE(raw.length - 8, 0x3c)
    if (kind === 'uncovered') raw.writeUInt32LE(0x100, section + 16)
    if (kind === 'truncated') raw.writeUInt32LE(raw.length, section + 20)
    if (kind === 'overlap') {
      raw.writeUInt16LE(2, 0x86)
      raw.copy(raw, section + 40, section, section + 40)
    }
    assert.throws(() => api.extractWallOcclusionPeWindow(raw), /Wall occlusion import:/, kind)
  }
  assert.throws(() => api.extractWallOcclusionPeWindow(Buffer.alloc(12)), /bounded PE/)
})
test('owned profile import retains exact bytes and declares a separately identified constant-alpha visual mode', async t => {
  const f = await fixture(t),
    result = await api.importWallOcclusion({ profile: f.input, output: f.output })
  assert.deepEqual([result.status, result.enabled, result.cells, result.patterns], ['created', true, 27, 34])
  const descriptor = JSON.parse(await fs.readFile(path.join(f.output, 'rules/OriginalWallOcclusion.json'), 'utf8'))
  assert.deepEqual(descriptor, {
    format: 'openarcanum-original-wall-occlusion',
    version: 1,
    profile: 'native-wall-occlusion-v1',
    mode: 'constant-alpha',
    tables: { path: 'source/WallOcclusion/tables.bin', sha256: sha(f.raw) },
  })
  assert.equal(sha(await fs.readFile(path.join(f.output, descriptor.tables.path))), sha(f.raw))
  const receipt = JSON.parse(await fs.readFile(path.join(f.output, 'WallOcclusionImport.json'), 'utf8'))
  assert.equal(receipt.source.kind, 'authored-profile')
  assert.equal(receipt.source.sha256, sha(f.raw))
  assert.equal(receipt.tables.bytes, 5328)
  assert.match(receipt.scope, /Transient visual profile only/)
  assert.equal(sha(await fs.readFile(f.input)), sha(f.raw))
})
test('identical profile imports preserve timestamps and edited output is retained beside a separate candidate', async t => {
  const f = await fixture(t),
    first = await api.importWallOcclusion({ profile: f.input, output: f.output })
  const filename = path.join(f.output, 'rules/OriginalWallOcclusion.json'),
    date = new Date('2000-01-01T00:00:00Z')
  await fs.utimes(filename, date, date)
  const repeat = await api.importWallOcclusion({ profile: f.input, output: f.output })
  assert.equal(repeat.status, 'unchanged')
  assert.equal(repeat.contentId, first.contentId)
  assert.equal((await fs.stat(filename)).mtimeMs, date.getTime())
  await fs.writeFile(filename, 'owned edited descriptor')
  const candidate = await api.importWallOcclusion({ profile: f.input, output: f.output })
  assert.equal(candidate.status, 'candidate')
  assert.equal(candidate.output !== f.output, true)
  assert.equal(await fs.readFile(filename, 'utf8'), 'owned edited descriptor')
  assert.deepEqual(candidate.comparison?.changed, ['rules/OriginalWallOcclusion.json'])
  const again = await api.importWallOcclusion({ profile: f.input, output: f.output })
  assert.equal(again.status, 'unchanged')
  assert.equal(again.output, candidate.output)
})
test('invalid profiles, symlinks and unknown executable builds reject before publication', async t => {
  for (const kind of ['length', 'index', 'symlink', 'unknown-exe'] as const) {
    const f = await fixture(t)
    if (kind === 'length') await fs.writeFile(f.input, Buffer.alloc(5327))
    if (kind === 'index') {
      f.raw.writeInt32LE(27, 0x174)
      await fs.writeFile(f.input, f.raw)
    }
    if (kind === 'symlink') {
      const target = path.join(f.directory, 'target.bin')
      await fs.writeFile(target, f.raw)
      await fs.unlink(f.input)
      await fs.symlink(target, f.input)
    }
    if (kind === 'unknown-exe') await fs.writeFile(f.input, pe())
    const options =
      kind === 'unknown-exe' ? { executable: f.input, output: f.output } : { profile: f.input, output: f.output }
    await assert.rejects(
      api.importWallOcclusion(options),
      /Wall profile|wall profile|regular bounded|unsupported original executable/,
    )
    await assert.rejects(fs.stat(f.output), { code: 'ENOENT' })
  }
})
test('input and publication destinations are captured before asynchronous profile reads', async t => {
  const f = await fixture(t),
    options = { profile: f.input, output: f.output }
  const pending = api.importWallOcclusion(options)
  options.profile = 'replaced after call'
  options.output = path.join(f.directory, 'other')
  assert.equal((await pending).status, 'created')
  assert.equal((await fs.stat(f.output)).isDirectory(), true)
  await assert.rejects(
    api.importWallOcclusion({ profile: f.input, executable: f.input, output: f.output } as never),
    /choose exactly one/,
  )
})
