// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored PE/MES/SEC bytes. No original coverage or asset bytes.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const { pathToFileURL } = require('node:url') as typeof import('node:url')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
let api: typeof import('../../scripts/import/import-roof-occlusion.mts')
before(async () => {
  api = await import(pathToFileURL(path.resolve(__dirname, '../../scripts/import/import-roof-occlusion.mts')).href)
})
const sha = (raw: Uint8Array): string => createHash('sha256').update(raw).digest('hex')
const json = (value: unknown): Buffer => Buffer.from(JSON.stringify(value, null, 2) + '\n')
const MAP = 'Owned roofs'
function coverage(): Buffer {
  const bytes = Buffer.alloc(208)
  // A deliberately sparse, independent13*4*4 coverage profile.
  bytes[9] = 1
  bytes[4 * 16 + 2] = 1
  bytes[12 * 16 + 15] = 1
  return bytes
}
function pe(table = coverage()): Buffer {
  const raw = Buffer.alloc(0x1400),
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
  raw.writeUInt32LE(0x1000, section + 8)
  raw.writeUInt32LE(0x1a5000, section + 12)
  raw.writeUInt32LE(0x1000, section + 16)
  raw.writeUInt32LE(0x200, section + 20)
  table.copy(raw, 0x5a4)
  return raw
}
function sector(emptyMarker: 0 | 1, words?: readonly number[]): Buffer {
  const roof = emptyMarker === 1 ? Buffer.alloc(4) : Buffer.alloc(1028)
  roof.writeUInt32LE(emptyMarker)
  if (emptyMarker === 0)
    for (let index = 0; index < 256; index++) roof.writeUInt32LE(words?.[index] ?? 0xffffffff, 4 + index * 4)
  const head = Buffer.alloc(4 + 4096 * 4)
  for (let index = 0; index < 4096; index++) head.writeUInt32LE(0x40000000, 4 + index * 4)
  const tail = Buffer.alloc(8)
  tail.writeUInt32LE(0xaa0000)
  return Buffer.concat([head, roof, tail])
}
function roofDocument(words: readonly number[] | null): Buffer {
  return json({
    tiles: [],
    roofs: Array.from({ length: 16 }, (_, y) =>
      Array.from({ length: 16 }, (_, x) => {
        const rawId = words?.[y * 16 + x] ?? 0xffffffff
        return rawId === 0xffffffff
          ? null
          : {
              rawId,
              piece: ((rawId >>> 14) & 31) + (rawId & 1 ? 9 : 0),
              fill: !!(rawId & 0x2000),
              fade: !!(rawId & 0x1000),
              resource: { type: 'Roof', rawId, flipped: !!(rawId & 1) },
            }
      }),
    ),
  })
}
async function fixture(t: import('node:test').TestContext) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'owned-roof-import-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  const profile = path.join(directory, 'coverage.bin'),
    shadeMes = path.join(directory, 'roofshade.mes'),
    output = path.join(directory, 'output'),
    data = path.join(directory, 'converted'),
    sectorManifest = path.join(directory, 'sectors.json')
  await fs.mkdir(data)
  await fs.writeFile(profile, coverage())
  await fs.writeFile(shadeMes, '// owned alpha source\n{0}{239}\n{1}{143}\n{2}{19}\n')
  const maps: {
    mapId: string
    sectors: {
      path: string
      sourceEntry: string
      sha256: string
      runtimeSector: readonly [number, number]
      convertedRoofPath: string
      convertedRoofSha256: string
    }[]
  }[] = [{ mapId: MAP, sectors: [] }]
  const add = async (x: number, y: number, raw: Buffer, converted: Buffer) => {
    const sourceEntry = `maps/owned/${((BigInt(y) << 26n) | BigInt(x)).toString()}.sec`,
      sourceFile = path.join(directory, `${x}-${y}.sec`),
      convertedRoofPath = `${MAP}/Sector/${y}/${x}/Sector.json`,
      destination = path.join(data, convertedRoofPath)
    await fs.writeFile(sourceFile, raw)
    await fs.mkdir(path.dirname(destination), { recursive: true })
    await fs.writeFile(destination, converted)
    const row = {
      path: sourceFile,
      sourceEntry,
      sha256: sha(raw),
      runtimeSector: [y, x] as const,
      convertedRoofPath,
      convertedRoofSha256: sha(converted),
    }
    maps[0]!.sectors.push(row)
    return { row, sourceFile, destination, raw, converted }
  }
  const manifest = async () =>
    fs.writeFile(sectorManifest, json({ format: 'openarcanum-roof-occlusion-sector-inputs', version: 1, maps }))
  const options = () => ({ profile, shadeMes, shadeSourceEntry: 'art/roof/roofshade.mes' as const, output })
  const sourceOptions = () => ({ ...options(), data, sectorManifest })
  return { directory, profile, shadeMes, output, data, sectorManifest, maps, add, manifest, options, sourceOptions }
}

test('roof coverage PE extraction retains exactly208 detached bytes at the source VA', () => {
  const raw = pe(),
    before = sha(raw),
    result = api.extractRoofOcclusionPeWindow(raw)
  assert.deepEqual(
    { bytes: result.bytes.length, fileOffset: result.fileOffset, imageBase: result.imageBase },
    { bytes: 208, fileOffset: 0x5a4, imageBase: 0x400000 },
  )
  assert.equal(sha(result.bytes), sha(coverage()))
  result.bytes.fill(0)
  assert.equal(sha(raw), before)
})

test('roof coverage PE extraction rejects malformed or ambiguous suppliers', () => {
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
    assert.throws(() => api.extractRoofOcclusionPeWindow(raw), /Roof occlusion import:/, kind)
  }
})

test('coverage and whole MES import declare no admitted maps without explicit source SECs', async t => {
  const f = await fixture(t),
    result = await api.importRoofOcclusion(f.options())
  assert.deepEqual([result.status, result.maps, result.sectors, result.coverageBytes], ['created', 0, 0, 208])
  const descriptor = JSON.parse(await fs.readFile(path.join(f.output, 'rules/OriginalRoofOcclusion.json'), 'utf8'))
  assert.deepEqual(descriptor, {
    format: 'openarcanum-original-roof-occlusion',
    version: 1,
    profile: 'native-roof-occlusion-v1',
    mode: 'constant-alpha',
    coverage: { path: 'source/RoofOcclusion/coverage.bin', sha256: sha(coverage()) },
    shade: {
      path: 'source/RoofOcclusion/roofshade.mes',
      sourceEntry: 'art/roof/roofshade.mes',
      sha256: sha(await fs.readFile(f.shadeMes)),
    },
    sectors: {
      path: 'source/RoofOcclusion/sectors.json',
      sha256: sha(await fs.readFile(path.join(f.output, 'source/RoofOcclusion/sectors.json'))),
    },
  })
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(f.output, descriptor.sectors.path), 'utf8')).maps, [])
  assert.equal(sha(await fs.readFile(path.join(f.output, descriptor.shade.path))), sha(await fs.readFile(f.shadeMes)))
})

test('full source SEC suppliers preserve original axes, opaque roof words and exact converted joins', async t => {
  const f = await fixture(t),
    words = Array<number>(256).fill(0xffffffff)
  words[19] = 0xa0102000
  words[53] = 0xa0009001
  const row = await f.add(4, 2, sector(0, words), roofDocument(words))
  await f.manifest()
  const result = await api.importRoofOcclusion(f.sourceOptions())
  assert.deepEqual([result.status, result.maps, result.sectors], ['created', 1, 1])
  const sidecar = JSON.parse(await fs.readFile(path.join(f.output, 'source/RoofOcclusion/sectors.json'), 'utf8')),
    saved = sidecar.maps[0].sectors[0]
  assert.deepEqual(saved.runtimeSector, [2, 4])
  assert.equal(saved.sourceEntry, row.row.sourceEntry)
  assert.equal(saved.convertedRoofPath, `${MAP}/Sector/2/4/Sector.json`)
  assert.equal(sha(await fs.readFile(path.join(f.output, saved.path))), sha(row.raw))
  assert.equal(sha(await fs.readFile(path.join(f.output, saved.convertedRoofPath))), sha(row.converted))
  const receipt = JSON.parse(await fs.readFile(path.join(f.output, 'RoofOcclusionImport.json'), 'utf8'))
  assert.deepEqual(
    {
      marker: receipt.sectors[0].emptyMarker,
      words: receipt.sectors[0].rawWords,
      cells: receipt.sectors[0].roofCells,
      source: receipt.sectors[0].roofSource,
    },
    { marker: 0, words: 256, cells: 2, source: { offset: 16388, length: 1028 } },
  )
  assert.match(receipt.scope, /never used to invent lost source words/)
})

test('absent roof table remains distinct from present all-FFFFFFFF source', async t => {
  const f = await fixture(t),
    absent = await f.add(4, 2, sector(1), roofDocument(null)),
    words = Array<number>(256).fill(0xffffffff),
    present = await f.add(5, 2, sector(0, words), roofDocument(words))
  await f.manifest()
  await api.importRoofOcclusion(f.sourceOptions())
  const receipt = JSON.parse(await fs.readFile(path.join(f.output, 'RoofOcclusionImport.json'), 'utf8'))
  assert.deepEqual(
    receipt.sectors.map((row: any) => [row.emptyMarker, row.rawWords, row.roofSource.length]),
    [
      [1, 0, 4],
      [0, 256, 1028],
    ],
  )
  const rows = JSON.parse(await fs.readFile(path.join(f.output, 'source/RoofOcclusion/sectors.json'), 'utf8')).maps[0]
    .sectors
  assert.equal(sha(await fs.readFile(path.join(f.output, rows[0].path))), sha(absent.raw))
  assert.equal(sha(await fs.readFile(path.join(f.output, rows[1].path))), sha(present.raw))
})

test('raw hash, sector axes, converted hash and converted roof membership mismatches reject before publication', async t => {
  for (const kind of ['raw-hash', 'axes', 'converted-hash', 'membership', 'duplicate', 'path'] as const) {
    const f = await fixture(t),
      words = Array<number>(256).fill(0xffffffff)
    words[19] = 0xa0000000
    const r = await f.add(4, 2, sector(0, words), roofDocument(words))
    if (kind === 'raw-hash') r.row.sha256 = '0'.repeat(64)
    if (kind === 'axes') r.row.runtimeSector = [4, 2]
    if (kind === 'converted-hash') r.row.convertedRoofSha256 = '0'.repeat(64)
    if (kind === 'membership') {
      const changed = roofDocument(Array<number>(256).fill(0xffffffff))
      await fs.writeFile(r.destination, changed)
      r.row.convertedRoofSha256 = sha(changed)
    }
    if (kind === 'duplicate') f.maps[0]!.sectors.push({ ...r.row })
    if (kind === 'path') r.row.convertedRoofPath = '../escape.json'
    await f.manifest()
    await assert.rejects(api.importRoofOcclusion(f.sourceOptions()), /Roof|roof|SEC|sector/)
    await assert.rejects(fs.stat(f.output), { code: 'ENOENT' })
  }
})

test('invalid coverage, malformed shade source and unreviewed executables reject without output', async t => {
  for (const kind of [
    'coverage-length',
    'shade-missing',
    'shade-range',
    'wrong-shade-path',
    'unknown-exe',
    'symlink',
  ] as const) {
    const f = await fixture(t),
      options: any = f.options()
    if (kind === 'coverage-length') await fs.writeFile(f.profile, Buffer.alloc(207))
    if (kind === 'shade-missing') await fs.writeFile(f.shadeMes, '{0}{239}{1}{143}')
    if (kind === 'shade-range') await fs.writeFile(f.shadeMes, '{0}{239}{1}{256}{2}{19}')
    if (kind === 'wrong-shade-path') options.shadeSourceEntry = 'other/roofshade.mes'
    if (kind === 'unknown-exe') {
      await fs.writeFile(f.profile, pe())
      options.executable = options.profile
      delete options.profile
    }
    if (kind === 'symlink') {
      const target = path.join(f.directory, 'target.bin')
      await fs.rename(f.profile, target)
      await fs.symlink(target, f.profile)
    }
    await assert.rejects(
      api.importRoofOcclusion(options),
      /Roof|roof|coverage|shade|regular bounded|unsupported original executable/,
    )
    await assert.rejects(fs.stat(f.output), { code: 'ENOENT' })
  }
})

test('identical roof imports are no-ops and edited output remains beside an immutable candidate', async t => {
  const f = await fixture(t),
    first = await api.importRoofOcclusion(f.options()),
    filename = path.join(f.output, 'rules/OriginalRoofOcclusion.json'),
    date = new Date('2001-01-01T00:00:00Z')
  await fs.utimes(filename, date, date)
  const repeat = await api.importRoofOcclusion(f.options())
  assert.equal(repeat.status, 'unchanged')
  assert.equal(repeat.contentId, first.contentId)
  assert.equal((await fs.stat(filename)).mtimeMs, date.getTime())
  await fs.writeFile(filename, 'owned edited rule')
  const candidate = await api.importRoofOcclusion(f.options())
  assert.equal(candidate.status, 'candidate')
  assert.equal(candidate.output !== f.output, true)
  assert.equal(await fs.readFile(filename, 'utf8'), 'owned edited rule')
  assert.deepEqual(candidate.comparison?.changed, ['rules/OriginalRoofOcclusion.json'])
  const again = await api.importRoofOcclusion(f.options())
  assert.equal(again.status, 'unchanged')
  assert.equal(again.output, candidate.output)
})

test('path options are captured before asynchronous reads and partial source declarations reject', async t => {
  const f = await fixture(t),
    options = f.options(),
    pending = api.importRoofOcclusion(options)
  options.output = path.join(f.directory, 'redirected')
  options.profile = 'changed after call'
  options.shadeMes = 'changed after call'
  assert.equal((await pending).status, 'created')
  assert.equal((await fs.stat(f.output)).isDirectory(), true)
  await assert.rejects(api.importRoofOcclusion({ ...f.options(), data: f.data }), /supplied together/)
  await assert.rejects(
    api.importRoofOcclusion({ ...f.options(), executable: f.profile } as never),
    /choose exactly one/,
  )
})

test('an optional MES receipt binds exact source bytes and is itself rechecked', async t => {
  const f = await fixture(t),
    receipt = path.join(f.directory, 'extraction.json'),
    shade = await fs.readFile(f.shadeMes)
  await fs.writeFile(
    receipt,
    json([
      {
        archive: 'owned-source.zip',
        sourceEntry: 'art/roof/roofshade.mes',
        extracted: f.shadeMes,
        byteLength: shade.length,
        rawSha256: sha(shade),
      },
    ]),
  )
  await api.importRoofOcclusion({ ...f.options(), shadeReceipt: receipt })
  const imported = JSON.parse(await fs.readFile(path.join(f.output, 'RoofOcclusionImport.json'), 'utf8'))
  assert.equal(imported.shadeSource.supplier.receiptSha256, sha(await fs.readFile(receipt)))
  await fs.writeFile(
    receipt,
    json([
      {
        archive: 'owned-source.zip',
        sourceEntry: 'art/roof/roofshade.mes',
        extracted: f.shadeMes,
        byteLength: shade.length,
        rawSha256: '0'.repeat(64),
      },
    ]),
  )
  await assert.rejects(
    api.importRoofOcclusion({ ...f.options(), shadeReceipt: receipt, output: path.join(f.directory, 'reject') }),
    /receipt source bytes differ/,
  )
})
