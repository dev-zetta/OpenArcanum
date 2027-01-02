// SPDX-License-Identifier: GPL-3.0-or-later
// Independent owned SEC/TMI/BMP/MES/ZIP bytes, with no retail payloads.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const { pathToFileURL } = require('node:url') as typeof import('node:url')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { ownedZip } = require('../smoke/art-test-fixtures.cts') as { ownedZip: import('../smoke/art-test-fixtures.cts').OwnedZip }
let runImport: typeof import('../../scripts/import/import-townmaps.mts').importTownmaps
before(async () => {
  runImport = (await import(pathToFileURL(path.resolve(__dirname, '../../scripts/import/import-townmaps.mts')).href))
    .importTownmaps
})
const hash = (raw: Uint8Array) => createHash('sha256').update(raw).digest('hex')
function tmi(id = 0) {
  const raw = Buffer.alloc(48)
  ;[2, 0x1020304, id, 256, 128, 2, 2, 0xaabbccdd, 30, 20, 0x3e800000, 0x87654321].forEach((word, index) =>
    raw.writeUInt32LE(word >>> 0, index * 4),
  )
  return raw
}
function sector(id = 38) {
  const raw = Buffer.alloc(4 + 4096 * 4 + 4 + 4 + 4 + 12 + 24 + 4)
  let offset = 4 + 4096 * 4
  raw.writeUInt32LE(1, offset)
  offset += 4
  raw.writeUInt32LE(0xaa0003, offset)
  offset += 8 + 12
  raw.writeInt32LE(id, offset)
  return raw
}
function bitmap(width = 32, height = 16) {
  const stride = Math.ceil((width * 24) / 32) * 4,
    raw = Buffer.alloc(54 + stride * height)
  raw.write('BM')
  raw.writeUInt32LE(raw.length, 2)
  raw.writeUInt32LE(54, 10)
  raw.writeUInt32LE(40, 14)
  raw.writeInt32LE(width, 18)
  raw.writeInt32LE(height, 22)
  raw.writeUInt16LE(1, 26)
  raw.writeUInt16LE(24, 28)
  return raw
}
async function fixture(t: import('node:test').TestContext) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'owned-townmaps-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  const data = path.join(directory, 'data')
  await fs.mkdir(path.join(data, 'OriginalPositionTerrain'), { recursive: true })
  await fs.mkdir(path.join(data, 'rules'))
  const archive = path.join(directory, 'owned.zip'),
    output = path.join(directory, 'output'),
    terrainRules = path.join(data, 'rules', 'OriginalPositionTerrain.json'),
    mes = path.join(directory, 'townmap.mes'),
    mesReceipt = path.join(directory, 'source-entries.json')
  const sectorBytes = sector(),
    mesBytes = Buffer.from('{0}{<none>}\r\n{38}{Owned Observatory \t[w: 1]}\r\n{39}{Unused [W:0]}\r\n', 'latin1')
  const ref = {
    path: 'OriginalPositionTerrain/0.sec',
    sourceEntry: 'Arcanum/maps/Owned Town/0.sec',
    sha256: hash(sectorBytes),
  }
  const coverage = {
    format: 'openarcanum-original-position-terrain',
    version: 1,
    profile: 'original-sec-tile-metadata-v1',
    sectors: [
      {
        mapId: 'Owned Town',
        sector: ref,
        tileNames: { path: 'unused', sourceEntry: 'unused', sha256: '0'.repeat(64) },
      },
    ],
  }
  await fs.writeFile(path.join(data, ref.path), sectorBytes)
  await fs.writeFile(terrainRules, JSON.stringify(coverage))
  await fs.writeFile(mes, mesBytes)
  const receipt = [
    {
      archive: 'owned/modules/Arcanum.dat',
      sourceEntry: 'rules/townmap.mes',
      rawSha256: hash(mesBytes),
      byteLength: mesBytes.length,
      extracted: mes,
    },
  ]
  await fs.writeFile(mesReceipt, JSON.stringify(receipt))
  const entries: [string, Buffer][] = [
    ['Arcanum/townmap/Owned Observatory/Owned Observatory.tmi', tmi()],
    ['Arcanum/townmap/Owned Observatory/Owned Observatory000000.bmp', bitmap()],
    ['Arcanum/townmap/Owned Observatory/Owned Observatory000003.bmp', bitmap()],
    ['townmap/Unused/Unused.tmi', tmi(39)],
  ]
  const write = () => fs.writeFile(archive, ownedZip(entries))
  await write()
  const options = { archive, output, data, terrainRules, mes, mesSourceEntry: 'rules/townmap.mes', mesReceipt }
  return {
    directory,
    data,
    archive,
    output,
    terrainRules,
    mes,
    mesReceipt,
    entries,
    write,
    options,
    coverage,
    ref,
    sectorBytes,
    mesBytes,
    receipt,
  }
}
test('townmap importer selects only covered SEC IDs and retains source bytes, raw BMPs and sparse absence scope', async t => {
  const f = await fixture(t),
    before = hash(await fs.readFile(f.archive)),
    result = await runImport(f.options)
  assert.equal(result.status, 'created')
  assert.deepEqual([result.sectors, result.townmaps, result.bitmaps, result.absentBitmaps], [1, 1, 2, 2])
  const descriptor = JSON.parse(await fs.readFile(path.join(f.output, 'rules/OriginalTownmaps.json'), 'utf8'))
  assert.equal(descriptor.profile, 'native-isometric-townmap-v1')
  assert.deepEqual(
    descriptor.townmaps.map((row: any) => row.townmapId),
    [38],
  )
  assert.deepEqual(
    descriptor.townmaps[0].tiles.map((row: any) => row.index),
    [0, 3],
  )
  assert.equal(descriptor.townmaps[0].tmi.sourceEntry, 'Arcanum/townmap/Owned Observatory/Owned Observatory.tmi')
  assert.equal(descriptor.sectors[0].sector.sourceEntry, f.ref.sourceEntry)
  for (const ref of [
    descriptor.townmapMes,
    descriptor.sectors[0].sector,
    descriptor.townmaps[0].tmi,
    ...descriptor.townmaps[0].tiles.map((row: any) => row.bitmap),
  ]) {
    assert.equal(hash(await fs.readFile(path.join(f.output, ref.path))), ref.sha256)
  }
  assert.equal((await fs.readFile(path.join(f.output, descriptor.townmaps[0].tmi.path))).readInt32LE(8), 0)
  const report = JSON.parse(await fs.readFile(path.join(f.output, 'TownmapImport.json'), 'utf8'))
  assert.deepEqual(
    report.absentBitmaps.map((row: any) => row.index),
    [1, 2],
  )
  assert.match(report.absentBitmapScope, /inspected ZIP; no native VFS/)
  assert.equal(report.moduleMesSupplier.sha256, hash(f.mesBytes))
  assert.equal(report.moduleMesSupplier.archive, 'owned/modules/Arcanum.dat')
  assert.equal(hash(await fs.readFile(f.archive)), before)
  assert.equal(hash(await fs.readFile(path.join(f.data, f.ref.path))), f.ref.sha256)
})
test('identical townmap imports preserve timestamps and edited outputs produce separate reviewable candidates', async t => {
  const f = await fixture(t),
    first = await runImport(f.options),
    filename = path.join(f.output, 'OriginalTownmaps/maps/38/000000.bmp'),
    date = new Date('2000-01-01T00:00:00Z')
  await fs.utimes(filename, date, date)
  const again = await runImport(f.options)
  assert.equal(again.status, 'unchanged')
  assert.equal(again.contentId, first.contentId)
  assert.equal((await fs.stat(filename)).mtimeMs, date.getTime())
  await fs.writeFile(filename, 'owned modder edit')
  const changed = await runImport(f.options)
  assert.equal(changed.status, 'candidate')
  assert.equal(changed.output !== f.output, true)
  assert.equal(await fs.readFile(filename, 'utf8'), 'owned modder edit')
  assert.deepEqual(changed.comparison?.changed, ['OriginalTownmaps/maps/38/000000.bmp'])
  const repeat = await runImport(f.options)
  assert.equal(repeat.output, changed.output)
  assert.equal(repeat.status, 'unchanged')
})
test('missing sparse images are allowed while missing TMI, ambiguous suppliers and wrong pixel dimensions reject', async t => {
  for (const kind of ['missing-tmi', 'ambiguous', 'dimensions'] as const) {
    const f = await fixture(t)
    if (kind === 'missing-tmi') f.entries.shift()
    if (kind === 'ambiguous') f.entries.push(['townmap/owned observatory/owned observatory.TMI', tmi()])
    if (kind === 'dimensions') f.entries[1]![1] = bitmap(16, 16)
    await f.write()
    await assert.rejects(
      runImport(f.options),
      /missing covered townmap TMI|ambiguous case-insensitive ZIP source|BMP dimensions differ/,
    )
    await assert.rejects(fs.stat(f.output), { code: 'ENOENT' })
  }
})
test('tampered SECs and MES receipts, moduletemplate suppliers and unreferenced catalogs cannot authorize import', async t => {
  for (const kind of [
    'sector',
    'receipt',
    'template',
    'spaced-template-directory',
    'spaced-template-dat',
    'unknown-id',
  ] as const) {
    const f = await fixture(t)
    if (kind === 'sector') await fs.writeFile(path.join(f.data, f.ref.path), sector(39))
    if (kind === 'receipt') {
      f.receipt[0]!.rawSha256 = '0'.repeat(64)
      await fs.writeFile(f.mesReceipt, JSON.stringify(f.receipt))
    }
    if (kind === 'template') {
      f.receipt[0]!.archive = 'owned/modules/moduletemplate.dat'
      await fs.writeFile(f.mesReceipt, JSON.stringify(f.receipt))
    }
    if (kind === 'spaced-template-directory') {
      f.receipt[0]!.archive = 'owned/mOdUlE TeMpLaTe/Arcanum.dat'
      await fs.writeFile(f.mesReceipt, JSON.stringify(f.receipt))
    }
    if (kind === 'spaced-template-dat') {
      f.receipt[0]!.archive = 'owned/modules/Module template.dat'
      await fs.writeFile(f.mesReceipt, JSON.stringify(f.receipt))
    }
    if (kind === 'unknown-id') {
      const raw = sector(999)
      await fs.writeFile(path.join(f.data, f.ref.path), raw)
      f.coverage.sectors[0]!.sector.sha256 = hash(raw)
      await fs.writeFile(f.terrainRules, JSON.stringify(f.coverage))
    }
    await assert.rejects(
      runImport(f.options),
      /SEC hash differs|receipt bytes or module supplier differ|absent from module MES/,
    )
    await assert.rejects(fs.stat(f.output), { code: 'ENOENT' })
  }
})
test('spaced template ZIP namespaces neither supply nor shadow native townmap members', async t => {
  const f = await fixture(t),
    template = 'Module template/townmap/Owned Observatory/Owned Observatory.tmi'
  f.entries.push([template, tmi(999)])
  await f.write()
  const result = await runImport(f.options)
  assert.equal(result.status, 'created')
  const document = JSON.parse(await fs.readFile(path.join(f.output, 'rules/OriginalTownmaps.json'), 'utf8'))
  assert.equal(document.townmaps[0].tmi.sourceEntry, 'Arcanum/townmap/Owned Observatory/Owned Observatory.tmi')
  f.entries.shift()
  await f.write()
  await assert.rejects(
    runImport({ ...f.options, output: path.join(f.directory, 'template-only-output') }),
    /missing covered townmap TMI/,
  )
  await assert.rejects(fs.stat(path.join(f.directory, 'template-only-output')), { code: 'ENOENT' })
})
test('coverage identity is explicit and source symlinks cannot escape the selected data root', async t => {
  const f = await fixture(t)
  await assert.rejects(runImport({ ...f.options, groundRules: f.terrainRules }), /exactly one coverage declaration/)
  await assert.rejects(
    runImport({ ...f.options, mesSourceEntry: 'moduletemplate/rules/townmap.mes' }),
    /module rules\/townmap.mes/,
  )
  const outside = path.join(f.directory, 'outside.sec')
  await fs.writeFile(outside, f.sectorBytes)
  await fs.unlink(path.join(f.data, f.ref.path))
  await fs.symlink(outside, path.join(f.data, f.ref.path))
  await assert.rejects(runImport(f.options), /escapes or follows a symlink/)
  await assert.rejects(fs.stat(f.output), { code: 'ENOENT' })
})
