// SPDX-License-Identifier: GPL-3.0-or-later
// Independent owned MES/JMP/ZIP bytes; no retail payloads or gameplay mocks.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const { pathToFileURL } = require('node:url') as typeof import('node:url')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { ownedZip } = require('../smoke/art-test-fixtures.cts') as { ownedZip: import('../smoke/art-test-fixtures.cts').OwnedZip }
let runImport: typeof import('../../scripts/import/import-jump-points.mts').importJumpPoints
before(async () => {
  runImport = (await import(pathToFileURL(path.resolve(__dirname, '../../scripts/import/import-jump-points.mts')).href))
    .importJumpPoints
})
const hash = (raw: Uint8Array) => createHash('sha256').update(raw).digest('hex')
function jumps() {
  const raw = Buffer.alloc(4 + 3 * 32)
  raw.writeInt32LE(3)
  // Two equal source LOCATIONs retain their original order and all opaque words.
  const rows = [
    [0x80000001, 0xdeadbeef, 8, 5, 3, 0xabcdef12, 30, 40],
    [7, 0x12345678, 8, 5, 2, 0x76543210, 12, 13],
    [9, 0xfedcba98, 10, 11, -1, 0x90807060, 14, 15],
  ]
  rows.forEach((row, index) =>
    row.forEach((word, column) =>
      column === 4
        ? raw.writeInt32LE(word!, 4 + index * 32 + column * 4)
        : raw.writeUInt32LE(word! >>> 0, 4 + index * 32 + column * 4),
    ),
  )
  return raw
}
async function fixture(t: import('node:test').TestContext) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'owned-jump-points-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  const archive = path.join(directory, 'owned.zip'),
    mapList = path.join(directory, 'MapList.mes'),
    mapListReceipt = path.join(directory, 'source-entries.json'),
    output = path.join(directory, 'output')
  const mapListBytes = Buffer.from(
    '{5000}{Owned camp,5,3}\r\n{5001}{Owned expedition,5,2}\r\n{5002}{Outside subset,10,20}\r\n',
  )
  await fs.writeFile(mapList, mapListBytes)
  const receipt = [
    {
      archive: 'owned/modules/Arcanum.dat',
      sourceEntry: 'rules/MapList.mes',
      rawSha256: hash(mapListBytes),
      byteLength: mapListBytes.length,
      extracted: mapList,
    },
  ]
  await fs.writeFile(mapListReceipt, JSON.stringify(receipt))
  const camp = jumps(),
    empty = Buffer.alloc(4),
    entries: [string, Buffer][] = [
      ['Arcanum/maps/Owned camp/map.jmp', camp],
      ['Arcanum/maps/Owned expedition/map.jmp', empty],
      ['Arcanum/maps/Outside subset/map.jmp', Buffer.alloc(4)],
    ]
  const write = () => fs.writeFile(archive, ownedZip(entries))
  await write()
  const options = {
    archive,
    mapList,
    mapListSourceEntry: 'rules/MapList.mes',
    mapListReceipt,
    output,
    maps: [
      { mapId: 'Camp alias', mapListKey: 5000 },
      { mapId: 'Expedition alias', mapListKey: 5001 },
    ],
  }
  return {
    directory,
    archive,
    mapList,
    mapListReceipt,
    output,
    mapListBytes,
    receipt,
    camp,
    empty,
    entries,
    write,
    options,
  }
}
test('jump importer preserves complete MapList and JMP bytes, duplicate order and uncovered raw destinations', async t => {
  const f = await fixture(t),
    archiveBefore = hash(await fs.readFile(f.archive)),
    result = await runImport(f.options)
  assert.equal(result.status, 'created')
  assert.deepEqual([result.maps, result.records], [2, 3])
  const document = JSON.parse(await fs.readFile(path.join(f.output, 'rules/OriginalJumpPoints.json'), 'utf8'))
  assert.equal(document.profile, 'native-map-jmp-v1')
  assert.deepEqual(
    document.maps.map((row: any) => [row.mapId, row.mapListKey]),
    [
      ['Camp alias', 5000],
      ['Expedition alias', 5001],
    ],
  )
  assert.equal(document.maps[0].jumps.sourceEntry, 'Arcanum/maps/Owned camp/map.jmp')
  for (const ref of [document.mapList, ...document.maps.map((row: any) => row.jumps)])
    assert.equal(hash(await fs.readFile(path.join(f.output, ref.path))), ref.sha256)
  const retained = await fs.readFile(path.join(f.output, document.maps[0].jumps.path))
  assert.equal(hash(retained), hash(f.camp))
  assert.equal(retained.readUInt32LE(8), 0xdeadbeef)
  assert.deepEqual([retained.readInt32LE(20), retained.readInt32LE(52), retained.readInt32LE(84)], [3, 2, -1])
  assert.equal((await fs.readFile(path.join(f.output, document.maps[1].jumps.path))).length, 4)
  assert.equal(hash(await fs.readFile(path.join(f.output, document.mapList.path))), hash(f.mapListBytes))
  const report = JSON.parse(await fs.readFile(path.join(f.output, 'JumpPointImport.json'), 'utf8'))
  assert.deepEqual([report.summary.mapListEntries, report.summary.maps, report.summary.records], [3, 2, 3])
  assert.equal(report.moduleMapListSupplier.sha256, hash(f.mapListBytes))
  assert.match(report.scope, /no native VFS, destination geometry or gameplay/)
  assert.equal(hash(await fs.readFile(f.archive)), archiveBefore)
  assert.equal(hash(await fs.readFile(f.mapList)), hash(f.mapListBytes))
})
test('identical jump imports are no-ops and edited outputs produce separate candidates', async t => {
  const f = await fixture(t),
    first = await runImport(f.options),
    filename = path.join(f.output, 'source/jumps/1/map.jmp'),
    date = new Date('2000-01-01T00:00:00Z')
  await fs.utimes(filename, date, date)
  const again = await runImport(f.options)
  assert.equal(again.status, 'unchanged')
  assert.equal(again.contentId, first.contentId)
  assert.equal((await fs.stat(filename)).mtimeMs, date.getTime())
  await fs.writeFile(filename, 'owned edit')
  const changed = await runImport(f.options)
  assert.equal(changed.status, 'candidate')
  assert.equal(changed.output !== f.output, true)
  assert.equal(await fs.readFile(filename, 'utf8'), 'owned edit')
  assert.deepEqual(changed.comparison?.changed, ['source/jumps/1/map.jmp'])
  const repeat = await runImport(f.options)
  assert.equal(repeat.status, 'unchanged')
  assert.equal(repeat.output, changed.output)
})
test('zero-count JMP suppliers are valid while missing, truncated and trailing suppliers reject before publication', async t => {
  for (const kind of ['missing', 'truncated', 'trailing'] as const) {
    const f = await fixture(t)
    if (kind === 'missing') f.entries.splice(1, 1)
    if (kind === 'truncated') f.entries[1]![1] = Buffer.from([1, 0, 0, 0])
    if (kind === 'trailing') f.entries[1]![1] = Buffer.alloc(5)
    await f.write()
    await assert.rejects(runImport(f.options), /missing declared map.jmp|jump-point|jump point|JMP|length|size/i)
    await assert.rejects(fs.stat(f.output), { code: 'ENOENT' })
  }
})
test('case-insensitive suppliers are unique and template namespaces cannot supply or shadow a map', async t => {
  const f = await fixture(t)
  f.entries.push(['Module template/maps/Owned camp/map.jmp', Buffer.alloc(4)])
  await f.write()
  assert.equal((await runImport(f.options)).status, 'created')
  f.entries.push(['maps/OWNED CAMP/MAP.JMP', f.camp])
  await f.write()
  await assert.rejects(
    runImport({ ...f.options, output: path.join(f.directory, 'ambiguous') }),
    /ambiguous case-insensitive ZIP source/,
  )
  f.entries.splice(0, 1)
  f.entries.pop()
  await f.write()
  await assert.rejects(
    runImport({ ...f.options, output: path.join(f.directory, 'template-only') }),
    /missing declared map.jmp/,
  )
})
test('declared aliases and keys are bounded, snapshotted, unique and must exist in the complete MapList', async t => {
  const f = await fixture(t)
  const pending = runImport(f.options)
  f.options.maps[0]!.mapId = 'changed after call'
  assert.equal((await pending).status, 'created')
  const document = JSON.parse(await fs.readFile(path.join(f.output, 'rules/OriginalJumpPoints.json'), 'utf8'))
  assert.equal(document.maps[0].mapId, 'Camp alias')
  for (const maps of [
    [],
    [{ mapId: 'x', mapListKey: 5003 }],
    [{ mapId: '../x', mapListKey: 5000 }],
    [
      { mapId: 'x', mapListKey: 5000 },
      { mapId: 'x', mapListKey: 5001 },
    ],
    [
      { mapId: 'x', mapListKey: 5000 },
      { mapId: 'y', mapListKey: 5000 },
    ],
  ]) {
    await assert.rejects(
      runImport({ ...f.options, maps, output: path.join(f.directory, 'rejected') }),
      /declared maps|absent from complete MapList|invalid map alias|duplicate/,
    )
  }
  let reads = 0
  const accessor = {
    get mapId() {
      reads++
      return 'x'
    },
    mapListKey: 5000,
  }
  await assert.rejects(runImport({ ...f.options, maps: [accessor] }), /plain data declaration/)
  assert.equal(reads, 0)
})
test('MapList supplier receipts reject tampering or template modules and source symlinks are not followed', async t => {
  for (const kind of ['hash', 'template', 'symlink'] as const) {
    const f = await fixture(t)
    if (kind === 'hash') f.receipt[0]!.rawSha256 = '0'.repeat(64)
    if (kind === 'template') f.receipt[0]!.archive = 'owned/modules/Module template.dat'
    if (kind !== 'symlink') await fs.writeFile(f.mapListReceipt, JSON.stringify(f.receipt))
    if (kind === 'symlink') {
      const outside = path.join(f.directory, 'outside.mes')
      await fs.writeFile(outside, f.mapListBytes)
      await fs.unlink(f.mapList)
      await fs.symlink(outside, f.mapList)
    }
    await assert.rejects(runImport(f.options), /receipt bytes or module supplier differ|symlink/)
    await assert.rejects(fs.stat(f.output), { code: 'ENOENT' })
  }
})
test('a supplied archive prefix is retained for MapList provenance without widening template admission', async t => {
  const f = await fixture(t)
  const result = await runImport({
    ...f.options,
    mapListSourceEntry: 'Arcanum/rules/MAPLIST.MES',
    mapListReceipt: undefined,
  })
  assert.equal(result.status, 'created')
  const document = JSON.parse(await fs.readFile(path.join(f.output, 'rules/OriginalJumpPoints.json'), 'utf8'))
  assert.equal(document.mapList.sourceEntry, 'Arcanum/rules/MAPLIST.MES')
  await assert.rejects(
    runImport({ ...f.options, mapListSourceEntry: 'Module template/rules/MapList.mes' }),
    /module rules\/MapList.mes/,
  )
})
