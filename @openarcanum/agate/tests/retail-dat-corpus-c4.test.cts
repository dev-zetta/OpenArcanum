// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const {
  RetailDatVirtualFs,
  normalizeRetailVirtualPath,
} = require('../../original-formats/dist/maps/RetailDatVirtualFs.cjs')

const root = path.resolve(__dirname, '../../..')
const scratchRoot = path.join(root, 'local-tmp')

test('Offline converter input reader RetailDatVirtualFs resolves loose precedence, enforces path normalization, and bounds LRU cache', async () => {
  assert.equal(normalizeRetailVirtualPath('Maps\\Arcanum1-024-fixed\\map.prp'), 'maps/arcanum1-024-fixed/map.prp')
  assert.throws(() => normalizeRetailVirtualPath('../etc/passwd'))
  assert.throws(() => normalizeRetailVirtualPath('maps/../secret'))

  await fs.mkdir(scratchRoot, { recursive: true })
  const dir = await fs.mkdtemp(path.join(scratchRoot, 'openarcanum-vfs-c4-'))
  try {
    await fs.mkdir(path.join(dir, 'data/rules'), { recursive: true })
    await fs.mkdir(path.join(dir, 'modules/Arcanum/rules'), { recursive: true })
    await fs.writeFile(path.join(dir, 'data/rules/sample.mes'), '{1}{Base}\n')
    await fs.writeFile(path.join(dir, 'modules/Arcanum/rules/sample.mes'), '{1}{ModuleOverride}\n')
    await fs.writeFile(path.join(dir, 'data/rules/only-base.mes'), '{2}{OnlyBase}\n')

    const vfs = await RetailDatVirtualFs.open(dir, { maxCacheBytes: 1024 * 1024 })
    try {
      assert.equal(vfs.entryCount, 2)
      assert.equal(vfs.has('rules/sample.mes'), true)
      assert.equal((await vfs.readText('RULES\\SAMPLE.MES')).trim(), '{1}{ModuleOverride}')
      assert.equal((await vfs.readText('rules/only-base.mes')).trim(), '{2}{OnlyBase}')
      assert.equal(vfs.list('rules/').length, 2)
      assert.ok(vfs.cacheBytes > 0)
    } finally {
      await vfs.close()
    }
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

function buildMinimalDat1(entries: ReadonlyArray<{ readonly name: string; readonly content: string }>): Buffer {
  const payloads: Buffer[] = []
  const offsets: number[] = []
  let dataCursor = 0
  for (const entry of entries) {
    const buf = Buffer.from(entry.content, 'utf8')
    offsets.push(dataCursor)
    payloads.push(buf)
    dataCursor += buf.length
  }
  const dataBlob = Buffer.concat(payloads)

  const dirParts: Buffer[] = []
  let nameTableBytes = 0
  for (let i = 0; i < entries.length; i++) {
    const nameBytes = Buffer.from(`${entries[i]!.name}\0`, 'latin1')
    nameTableBytes += nameBytes.length
    const lenBuf = Buffer.alloc(4)
    lenBuf.writeUInt32LE(nameBytes.length, 0)
    const metaBuf = Buffer.alloc(20)
    metaBuf.writeUInt32LE(0, 0) // serialized pointer placeholder
    metaBuf.writeUInt32LE(1, 4) // flags = 1 (stored uncompressed)
    metaBuf.writeUInt32LE(payloads[i]!.length, 8) // byteLength
    metaBuf.writeUInt32LE(payloads[i]!.length, 12) // packedByteLength
    metaBuf.writeUInt32LE(offsets[i]!, 16) // dataOffset relative to dataBase (0)
    dirParts.push(lenBuf, nameBytes, metaBuf)
  }
  const dirEntriesBuf = Buffer.concat(dirParts)
  const dirBodyLen = 8 + dirEntriesBuf.length
  const trailerLen = 28 // DAT1 trailer: 4-byte extra + 24-byte footer (16-byte GUID ending in 'DAT1' + 4 nameLen + 4 dirOffsetFromEnd)
  const totalArchiveLen = dataBlob.length + dirBodyLen + trailerLen
  const directoryTableOffset = dataBlob.length
  // directoryTableOffset = archiveByteLength - 4 - directoryOffsetFromEnd
  const directoryOffsetFromEnd = totalArchiveLen - 4 - directoryTableOffset
  // dataBase = archiveByteLength - directoryOffsetFromEnd - dirHeader0 = 0 => dirHeader0 = archiveByteLength - directoryOffsetFromEnd
  const dirHeader = Buffer.alloc(8)
  dirHeader.writeUInt32LE(totalArchiveLen - directoryOffsetFromEnd, 0)
  dirHeader.writeUInt32LE(entries.length, 4)

  const trailer = Buffer.alloc(trailerLen)
  // 24-byte tail starts at trailer offset 4; marker at tail+12 (trailer+16) = 0x44415431 ('1TAD' LE)
  trailer.writeUInt32LE(0x44415431, 16)
  trailer.writeUInt32LE(nameTableBytes, 20)
  trailer.writeUInt32LE(directoryOffsetFromEnd, 24)

  return Buffer.concat([dataBlob, dirHeader, dirEntriesBuf, trailer])
}

test('RetailDatVirtualFs discovers UAP archives (arcanum5.dat+, arcanum.patch1+) in numeric order while keeping loose overrides highest', async () => {
  await fs.mkdir(scratchRoot, { recursive: true })
  const dir = await fs.mkdtemp(path.join(scratchRoot, 'openarcanum-vfs-uap-'))
  try {
    await fs.mkdir(path.join(dir, 'modules'), { recursive: true })
    await fs.mkdir(path.join(dir, 'data/rules'), { recursive: true })

    await fs.writeFile(
      path.join(dir, 'arcanum4.dat'),
      buildMinimalDat1([
        { name: 'rules/uap_dat.mes', content: 'from-arcanum4' },
        { name: 'rules/uap_patch.mes', content: 'from-arcanum4' },
        { name: 'rules/loose_wins.mes', content: 'from-arcanum4' },
      ]),
    )
    await fs.writeFile(
      path.join(dir, 'Arcanum5.dat'),
      buildMinimalDat1([
        { name: 'rules/uap_dat.mes', content: 'from-arcanum5' },
        { name: 'rules/only_uap5.mes', content: 'uap5-fix' },
      ]),
    )
    await fs.writeFile(
      path.join(dir, 'arcanum10.dat'),
      buildMinimalDat1([{ name: 'rules/uap_dat.mes', content: 'from-arcanum10' }]),
    )
    await fs.writeFile(
      path.join(dir, 'modules/arcanum.patch0'),
      buildMinimalDat1([{ name: 'rules/uap_patch.mes', content: 'from-patch0' }]),
    )
    await fs.writeFile(
      path.join(dir, 'modules/arcanum.patch1'),
      buildMinimalDat1([{ name: 'rules/uap_patch.mes', content: 'from-patch1' }]),
    )
    await fs.writeFile(
      path.join(dir, 'modules/arcanum.patch2'),
      buildMinimalDat1([
        { name: 'rules/uap_patch.mes', content: 'from-patch2' },
        { name: 'rules/loose_wins.mes', content: 'from-patch2' },
      ]),
    )
    await fs.writeFile(path.join(dir, 'data/rules/loose_wins.mes'), 'from-loose-data')

    const vfs = await RetailDatVirtualFs.open(dir, { maxCacheBytes: 1024 * 1024 })
    try {
      assert.equal(await vfs.readText('rules/only_uap5.mes'), 'uap5-fix')
      // Numeric sort: arcanum10.dat must override Arcanum5.dat (not lex-sort before it)
      assert.equal(await vfs.readText('rules/uap_dat.mes'), 'from-arcanum10')
      // Patch numeric sort: patch2 overrides patch1 which overrides patch0
      assert.equal(await vfs.readText('rules/uap_patch.mes'), 'from-patch2')
      // Loose data/ overrides all DAT archives
      assert.equal(await vfs.readText('rules/loose_wins.mes'), 'from-loose-data')
    } finally {
      await vfs.close()
    }
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})
