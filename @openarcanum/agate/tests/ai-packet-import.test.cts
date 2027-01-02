// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
let importer: typeof import('../../../scripts/import/import-ai-packets.mts')
before(async () => {
  importer = await import('../../../scripts/import/import-ai-packets.mts')
})
const row = (id: number, permission: number) =>
  `{${id}}{10 20 3 20 6 -1000 2001 1000 2 0 -1000 2001 100 50 20 1 ${permission}}`

/** A tiny independently readable stored ZIP contains owned test text only. */
function archive(text: string) {
  const bytes = Buffer.from(text),
    name = Buffer.from('rules/ai_params.mes')
  let crc = 0xffffffff
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  crc = (crc ^ 0xffffffff) >>> 0
  const header = Buffer.alloc(30),
    central = Buffer.alloc(46),
    end = Buffer.alloc(22)
  header.writeUInt32LE(0x04034b50)
  header.writeUInt16LE(20, 4)
  header.writeUInt32LE(crc, 14)
  header.writeUInt32LE(bytes.length, 18)
  header.writeUInt32LE(bytes.length, 22)
  header.writeUInt16LE(name.length, 26)
  central.writeUInt32LE(0x02014b50)
  central.writeUInt16LE(20, 4)
  central.writeUInt16LE(20, 6)
  central.writeUInt32LE(crc, 16)
  central.writeUInt32LE(bytes.length, 20)
  central.writeUInt32LE(bytes.length, 24)
  central.writeUInt16LE(name.length, 28)
  end.writeUInt32LE(0x06054b50)
  end.writeUInt16LE(1, 8)
  end.writeUInt16LE(1, 10)
  end.writeUInt32LE(central.length + name.length, 12)
  end.writeUInt32LE(header.length + name.length + bytes.length, 16)
  return Buffer.concat([header, name, bytes, central, name, end])
}

test('AI import preserves original sparse IDs and signed validation while emitting only reviewed door capability', () => {
  const result = importer.convertAiPackets(
    Buffer.from(`// Owned fixture\n${row(701, 0)} // hidden description\n${row(7, 1)}\n`),
  )
  assert.deepEqual(result, {
    format: 'openarcanum-ai-packets',
    version: 1,
    packets: [
      { id: 7, canOpenDoors: true },
      { id: 701, canOpenDoors: false },
    ],
  })
  assert.equal(JSON.stringify(result).includes('description'), false)
  assert.equal(JSON.stringify(result).includes('flee'), false)
})

test('AI import uses the existing strict converter before publishing any malformed or duplicate packet', () => {
  assert.throws(() => importer.convertAiPackets(Buffer.from(`${row(7, 1)}\n${row(7, 0)}`)), /Duplicate AI packet/)
  assert.throws(() => importer.convertAiPackets(Buffer.from(row(7, 2))), /door permission/)
  assert.throws(
    () => importer.convertAiPackets(Buffer.from(row(7, 1).replace('-1000', '-2147483649'))),
    /signed 32-bit/,
  )
  assert.throws(() => importer.convertAiPackets(Buffer.from('{7}{1 2 3}')), /17 signed/)
  assert.throws(() => importer.convertAiPackets(Buffer.from('// no records')), /empty/)
})

test('AI import is idempotent, records private source hashes and preserves edited output through a separate candidate', async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'openarcanum-ai-import-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  const options = {
    archive: path.join(directory, 'owned.zip'),
    output: path.join(directory, 'rules/AiPackets.json'),
    report: path.join(directory, 'research/report.json'),
  }
  const source = `${row(7, 1)}\n${row(701, 0)}\n`,
    zip = archive(source)
  await fs.writeFile(options.archive, zip)
  const created = await importer.importAiPackets(options),
    bytes = await fs.readFile(options.output)
  assert.equal(created.output.disposition, 'created')
  assert.equal(created.output.filename, options.output)
  assert.equal(created.packets, 2)
  assert.equal(created.canOpenDoors, 1)
  assert.equal(created.source.entrySha256, createHash('sha256').update(source).digest('hex'))
  assert.equal(created.source.archiveSha256, createHash('sha256').update(zip).digest('hex'))
  assert.equal(created.output.sha256, createHash('sha256').update(bytes).digest('hex'))
  const before = await fs.stat(options.output, { bigint: true }),
    unchanged = await importer.importAiPackets(options)
  assert.equal(unchanged.output.disposition, 'unchanged')
  assert.equal((await fs.stat(options.output, { bigint: true })).mtimeNs, before.mtimeNs)
  const edited = Buffer.from('{"authored":"keep this edited catalog"}\n')
  await fs.writeFile(options.output, edited)
  const candidate = await importer.importAiPackets(options)
  assert.equal(candidate.output.disposition, 'candidate')
  assert.notEqual(candidate.output.filename, options.output)
  assert.deepEqual(await fs.readFile(options.output), edited)
  assert.deepEqual(await fs.readFile(candidate.output.filename), bytes)
  const candidateTime = (await fs.stat(candidate.output.filename, { bigint: true })).mtimeNs
  assert.equal((await importer.importAiPackets(options)).output.filename, candidate.output.filename)
  assert.equal((await fs.stat(candidate.output.filename, { bigint: true })).mtimeNs, candidateTime)
  const report = JSON.parse(await fs.readFile(options.report, 'utf8'))
  assert.equal(report.output.disposition, 'candidate')
  assert.equal(report.preservedOutputSha256, createHash('sha256').update(edited).digest('hex'))
  assert.equal(JSON.stringify(report).includes('hidden description'), false)
  assert.equal(
    (await fs.readdir(path.dirname(options.output))).some(name => name.endsWith('.tmp')),
    false,
  )
})

test('invalid imported packets leave existing edited catalogs and reports untouched', async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'openarcanum-ai-import-reject-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  const options = {
    archive: path.join(directory, 'owned.zip'),
    output: path.join(directory, 'AiPackets.json'),
    report: path.join(directory, 'report.json'),
  }
  await fs.writeFile(options.archive, archive(row(7, 2)))
  await fs.writeFile(options.output, 'preserved catalog')
  await fs.writeFile(options.report, 'preserved report')
  await assert.rejects(() => importer.importAiPackets(options), /door permission/)
  assert.equal(await fs.readFile(options.output, 'utf8'), 'preserved catalog')
  assert.equal(await fs.readFile(options.report, 'utf8'), 'preserved report')
  await assert.rejects(() => importer.importAiPackets({ ...options, output: options.archive }), /distinct/)
})
