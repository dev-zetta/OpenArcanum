// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored bytes only. Import publication does not start a world.
const { test, before } = require('node:test') as typeof import('node:test')
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { pathToFileURL } = require('node:url') as typeof import('node:url')
const { native } =
  require('../../@openarcanum/agate/tests/fixtures/original-generators.cts') as import('../../@openarcanum/agate/tests/fixtures/original-generators.cts').OwnedOriginalGeneratorsFixtures
let runImport: typeof import('../../scripts/import/import-object-lights.mts').importObjectLights
before(async () => {
  runImport = (await import(pathToFileURL(path.resolve(__dirname, '../../scripts/import/import-object-lights.mts')).href))
    .importObjectLights
})
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
function ownedArt() {
  const bytes = Buffer.alloc(132 + 1024 + 28 + 2)
  bytes.writeUInt32LE(1)
  bytes.writeInt32LE(8, 4)
  bytes.writeUInt32LE(8, 8)
  bytes.writeUInt32LE(1, 12)
  bytes.writeInt32LE(1, 32)
  bytes.writeUInt32LE(0x00112233, 136)
  const at = 132 + 1024
  bytes.writeUInt32LE(2, at)
  bytes.writeUInt32LE(1, at + 4)
  bytes.writeUInt32LE(2, at + 8)
  bytes.writeInt32LE(3, at + 12)
  bytes.writeInt32LE(4, at + 16)
  bytes.writeInt32LE(-5, at + 20)
  bytes.writeInt32LE(6, at + 24)
  bytes[bytes.length - 2] = 1
  return bytes
}
async function fixture(t: import('node:test').TestContext, withArt = false) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'owned-object-light-import-')),
    data = path.join(directory, 'inputs'),
    output = path.join(directory, 'output')
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  await fs.mkdir(data)
  const files = new Map<string, Buffer>()
  const put = (name: string, input: unknown) => {
    const bytes = input instanceof Uint8Array ? Buffer.from(input) : Buffer.from(JSON.stringify(input))
    files.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const pro = native('Generic', 15095, 'proto/015095 - Owned.pro', 'prototype', {
    LIGHT_AID: withArt ? 0x90000000 | 0 : -1,
    LIGHT_FLAGS: 0,
    LIGHT_COLOR: 0xffffff,
    OVERLAY_LIGHT_AID: null,
    OVERLAY_LIGHT_FLAGS: null,
    OVERLAY_LIGHT_COLOR: null,
  })
  const converted = put('Prototypes/Generic/15095.json', { Base: { type: 'Generic', prototype: 15095 } })
  const manifest: any = {
    format: 'openarcanum-original-object-lights-inputs',
    version: 1,
    profile: 'native-object-light-fields-v1',
    prototypes: [{ source: { ...put('source/owned.pro', pro.bytes), sourceEntry: pro.record.sourceEntry }, converted }],
    sectors: [],
    owners: [
      {
        mapId: 'Owned',
        sourcePath: 'Templates/owned.json',
        kind: 'template',
        source: { kind: 'prototype', prototypeId: 15095 },
        converted,
      },
    ],
    art: null,
  }
  if (withArt)
    manifest.art = {
      lightNames: {
        ...put('source/light.mes', Buffer.from('{0}{owned-mask}\r\n')),
        sourceEntry: 'art/light/light.mes',
      },
      records: [
        {
          source: { ...put('source/owned.art', ownedArt()), sourceEntry: 'art/light/owned-mask.art' },
          resourcePath: 'Original/light/owned-mask',
        },
      ],
    }
  const filename = path.join(directory, 'manifest.json')
  async function write() {
    for (const [name, bytes] of files) {
      await fs.mkdir(path.dirname(path.join(data, name)), { recursive: true })
      await fs.writeFile(path.join(data, name), bytes)
    }
    await fs.writeFile(filename, JSON.stringify(manifest))
  }
  await write()
  return { directory, data, output, manifest: filename, document: manifest, files, put, write, pro }
}
test('object light import preserves whole suppliers and emits an independently admitted catalog', async t => {
  const f = await fixture(t),
    options = { manifest: f.manifest, data: f.data, output: f.output },
    pending = runImport(options)
  options.manifest = path.join(f.directory, 'unreachable.json')
  options.data = path.join(f.directory, 'unreachable')
  options.output = path.join(f.directory, 'redirected')
  const result = await pending
  assert.equal(result.status, 'created')
  assert.equal(result.summary.templates, 1)
  assert.equal(result.output, f.output)
  await assert.rejects(fs.stat(options.output), { code: 'ENOENT' })
  const descriptor = JSON.parse(await fs.readFile(path.join(result.output, 'rules/OriginalObjectLights.json'), 'utf8'))
  assert.equal(descriptor.format, 'openarcanum-original-object-lights')
  assert.equal(descriptor.profile, 'native-object-light-fields-v1')
  assert.deepEqual(await fs.readFile(path.join(result.output, 'source/owned.pro')), f.pro.bytes)
  const report = JSON.parse(await fs.readFile(path.join(result.output, 'ObjectLightsImport.json'), 'utf8'))
  assert.equal(report.contentIdentity, result.identity)
  for (const row of report.files) assert.equal(hash(await fs.readFile(path.join(result.output, row.path))), row.sha256)
})
test('source Light ART is converted deterministically and all frame resources are pinned', async t => {
  const f = await fixture(t, true),
    result = await runImport(f)
  const descriptor = JSON.parse(await fs.readFile(path.join(result.output, 'rules/OriginalObjectLights.json'), 'utf8')),
    art = descriptor.art.records[0]
  assert.equal(art.resourcePath, 'Original/light/owned-mask')
  assert.equal(art.stages.length, 1)
  assert.equal(hash(await fs.readFile(path.join(result.output, art.source.path))), art.source.sha256)
  assert.equal(hash(await fs.readFile(path.join(result.output, art.meta.path))), art.meta.sha256)
  assert.equal(hash(await fs.readFile(path.join(result.output, art.stages[0].stage.path))), art.stages[0].stage.sha256)
  assert.equal(
    hash(await fs.readFile(path.join(result.output, art.stages[0].texture.path))),
    art.stages[0].texture.sha256,
  )
  const stage = JSON.parse(await fs.readFile(path.join(result.output, art.stages[0].stage.path), 'utf8'))
  assert.deepEqual(
    Object.values(stage.frames).map((row: any) => row.delta),
    [{ x: -5, y: 6 }],
  )
})
test('literal AID0 retains its Tile MES, colored source palette and pinned atlas independently from Light ART', async t => {
  const f = await fixture(t, true),
    raw = ownedArt()
  raw.writeUInt32LE(0x005588cc, 136)
  f.document.art.literalZero = {
    tileNames: {
      ...f.put('source/tilename.mes', Buffer.from('{0}{drt/n 0}\r\n{300}{own 3}\r\n')),
      sourceEntry: 'art/tile/tilename.mes',
    },
    source: { ...f.put('source/zero.art', raw), sourceEntry: 'Arcanum/art/tile/ownbse0a.art' },
    resourcePath: 'Original/tile/ownbse0a',
  }
  await f.write()
  const result = await runImport(f)
  const descriptor = JSON.parse(await fs.readFile(path.join(result.output, 'rules/OriginalObjectLights.json'), 'utf8')),
    zero = descriptor.art.literalZero,
    meta = JSON.parse(await fs.readFile(path.join(result.output, zero.meta.path), 'utf8'))
  assert.equal(zero.resourcePath, 'Original/tile/ownbse0a')
  assert.equal(zero.source.sourceEntry, 'Arcanum/art/tile/ownbse0a.art')
  assert.deepEqual(await fs.readFile(path.join(result.output, zero.source.path)), raw)
  assert.equal(meta.frameRate, 8)
  assert.equal(meta.frameCount, 1)
  assert.equal(zero.stages.length, 1)
  for (const ref of [zero.tileNames, zero.source, zero.meta, zero.stages[0].stage, zero.stages[0].texture]) {
    assert.equal(hash(await fs.readFile(path.join(result.output, ref.path))), ref.sha256)
  }
  assert.equal(descriptor.art.records[0].resourcePath, 'Original/light/owned-mask')
  assert.equal((await runImport(f)).status, 'unchanged')
})
test('literal zero Tile source must be selected by its independent group300 MES before publication', async t => {
  const f = await fixture(t, true)
  f.document.art.literalZero = {
    tileNames: {
      ...f.put('source/tilename.mes', Buffer.from('{0}{drt/n 0}\r\n{300}{other 3}\r\n')),
      sourceEntry: 'art/tile/tilename.mes',
    },
    source: { ...f.put('source/zero.art', ownedArt()), sourceEntry: 'art/tile/ownbse0a.art' },
    resourcePath: 'Original/tile/ownbse0a',
  }
  await f.write()
  await assert.rejects(runImport(f), /literal zero Tile source differs/)
  await assert.rejects(fs.stat(f.output), { code: 'ENOENT' })
})
test('identical import is a true no-op and edited output produces a separate preserved candidate', async t => {
  const f = await fixture(t),
    first = await runImport(f),
    reportPath = path.join(first.output, 'ObjectLightsImport.json'),
    stamp = new Date('2001-01-01T00:00:00Z')
  await fs.utimes(reportPath, stamp, stamp)
  const again = await runImport(f)
  assert.equal(again.status, 'unchanged')
  assert.equal((await fs.stat(reportPath)).mtimeMs, stamp.getTime())
  const edited = path.join(first.output, 'source/owned.pro')
  await fs.writeFile(edited, 'owned edit')
  const candidate = await runImport(f)
  assert.equal(candidate.status, 'candidate')
  assert.notEqual(candidate.output, first.output)
  assert.equal(await fs.readFile(edited, 'utf8'), 'owned edit')
  assert.deepEqual(candidate.comparison!.changed, ['source/owned.pro'])
  const repeated = await runImport(f)
  assert.equal(repeated.status, 'unchanged')
  assert.equal(repeated.output, candidate.output)
})
test('changed raw input rejects before publication without rewriting the source', async t => {
  const f = await fixture(t),
    source = path.join(f.data, 'source/owned.pro'),
    bytes = Buffer.from(f.pro.bytes)
  bytes[0] ^= 1
  await fs.writeFile(source, bytes)
  await assert.rejects(runImport(f), /source hash differs/)
  assert.deepEqual(await fs.readFile(source), bytes)
  await assert.rejects(fs.stat(f.output), { code: 'ENOENT' })
})
test('unsafe paths and symlink escapes cannot substitute a supplier or output', async t => {
  const f = await fixture(t),
    source = path.join(f.data, 'source/owned.pro'),
    outside = path.join(f.directory, 'outside.pro')
  await fs.rename(source, outside)
  await fs.symlink(outside, source)
  await assert.rejects(runImport(f), /escapes source directory/)
  await fs.unlink(source)
  await fs.rename(outside, source)
  f.document.prototypes[0].source.path = '../outside.pro'
  await f.write()
  await assert.rejects(runImport(f), /invalid source reference/)
  const reserved = await fixture(t)
  reserved.document.prototypes[0].converted = reserved.put('Comparison.json', {
    Base: { type: 'Generic', prototype: 15095 },
  })
  await reserved.write()
  await assert.rejects(runImport(reserved), /reserved output path/)
})
test('wrong Light MES source association rejects even when ART and atlas generation are valid', async t => {
  const f = await fixture(t, true)
  f.document.art.records[0].source.sourceEntry = 'art/light/not-the-mask.art'
  await f.write()
  await assert.rejects(runImport(f), /not named by source MES/)
  await assert.rejects(fs.stat(f.output), { code: 'ENOENT' })
})
module.exports = {}
