const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const { pathToFileURL } = require('node:url') as typeof import('node:url')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { ownedZip } = require('../smoke/art-test-fixtures.cts') as { ownedZip: import('../smoke/art-test-fixtures.cts').OwnedZip }
let recover: typeof import('../../scripts/import/recover-monster-artwork.mts').recoverMonsterArtwork
before(async () => {
  recover = (await import(pathToFileURL(path.resolve(__dirname, '../../scripts/import/recover-monster-artwork.mts')).href))
    .recoverMonsterArtwork
})
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const encoded = (value: unknown) => Buffer.from(JSON.stringify(value))
const sourceNames = () => Buffer.from(Array.from({ length: 32 }, (_, id) => `{${id}}{Owned${id}}`).join('\n'))
function missingTable() {
  const bytes = Buffer.alloc(172)
  bytes.writeUInt32LE(8, 44 + 28 * 4)
  return bytes
}
/** Owned empty NPC field payloads in the documented BASE(36), CRITTER(33),
 * NPC(25) order. i is INT32; p is an absent optional field's presence byte.
 * No source-file bytes, parser schemas or private descriptor tables are read. */
function originalNpc(id = 28330, palette = 0): Buffer {
  const header = Buffer.alloc(76)
  header.writeUInt32LE(119)
  header.writeInt16LE(-1, 4)
  header.writeInt16LE(1, 28)
  header.writeUInt32LE(id, 36)
  header.writeUInt32LE(16, 52)
  const layouts = [
    'i p i i i p p p i i i i i i i i p p p i i i i i i i i i i i i p p i p p',
    'i i p p p p i i i i p p p i p p p p p i p i i p p i i i i i i p p',
    'i p i p p i i p i p p i i i p i i p p p i i i p p',
  ]
  const fields = layouts.flatMap(layout => layout.split(' ').map(type => Buffer.alloc(type === 'i' ? 4 : 1)))
  fields[0].writeUInt32LE((0xce002000 | (palette << 4)) >>> 0)
  return Buffer.concat([header, ...fields])
}
function prototypeObject(id = 28330, palette = 0) {
  return {
    Base: { type: 'Npc', prototype: id, custom: { enabled: true } },
    Critter: { stats: { race: 'Other' }, custom: 42 },
    Npc: { customAI: ['keep', 7] },
    Visual: {
      classes: {
        current: {
          type: 'Monster',
          name: 'AirElemental',
          armor: 'Underwear',
          shield: 'None',
          weapon: 'Unarmed',
          animation: 'Stand',
          stage: 'South',
          variant: palette,
          resource: 'OWNED28Owned28uwxaa.Art',
          custom: { tintName: 'owned' },
        },
        idle: { name: 'keep' },
      },
    },
  }
}
async function fixture(t: import('node:test').TestContext) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'arcanum-monster-recovery-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  const original = path.join(directory, 'original.zip'),
    converted = path.join(directory, 'converted.zip'),
    art = path.join(directory, 'art.zip'),
    output = path.join(directory, 'output')
  const source = originalNpc(),
    object = prototypeObject(),
    entry = 'Prototypes/Npc/28330.json',
    sourceEntry = '#UNPACKED/proto/028330 - NPC.pro'
  await fs.writeFile(original, ownedZip([[sourceEntry, source]]))
  await fs.writeFile(converted, ownedZip([[entry, encoded(object)]]))
  await fs.writeFile(
    art,
    ownedZip([
      ['art/monster/monster.mes', sourceNames()],
      ['art/missing.dat', missingTable()],
    ]),
  )
  return { directory, original, converted, art, output, source, object, entry, sourceEntry }
}
async function noOutput(output: string) {
  await assert.rejects(fs.stat(output), { code: 'ENOENT' })
}

test('Monster recovery verifies the complete signed-ID NPC and publishes only the guarded weapon correction', async t => {
  const f = await fixture(t),
    archives = await Promise.all([f.original, f.converted, f.art].map(file => fs.readFile(file))),
    result = await recover(f)
  assert.equal(result.status, 'created')
  assert.equal(result.report.stats.corrected, 1)
  assert.equal(result.report.stats.fullNpcRecordsVerified, 1)
  assert.equal(result.report.stats.pcArtPrefixesVerified, 0)
  assert.equal(result.report.records[0].sourceValidation, 'full-record-exact-eof')
  assert.equal(result.report.records[0].rawArtId, 0xce002000)
  assert.equal(result.report.records[0].resolvedSourceEntry, 'art/monster/Owned28/Owned28uwxba.ART')
  assert.equal(result.report.records[0].missingArtMask, 8)
  const corrected = JSON.parse(await fs.readFile(path.join(result.output, f.entry), 'utf8'))
  const expected = structuredClone(f.object)
  expected.Visual.classes.current.weapon = 'Default'
  assert.deepEqual(corrected, expected)
  assert.equal(result.report.source.originalSha256, hash(archives[0]))
  assert.equal(result.report.source.convertedSha256, hash(archives[1]))
  assert.equal(result.report.source.artSha256, hash(archives[2]))
  assert.equal(result.report.context.nameTable.sha256, hash(sourceNames()))
  assert.equal(result.report.context.missingArt.sha256, hash(missingTable()))
  assert.deepEqual(
    result.report.files.map(file => file.path),
    [f.entry],
  )
  assert.deepEqual((await fs.readdir(result.output)).sort(), ['Prototypes', 'Recovery.json'])
  for (let index = 0; index < archives.length; index++)
    assert.deepEqual(await fs.readFile([f.original, f.converted, f.art][index]), archives[index])
})
test('identical Monster recovery is a true no-op preserving artifact mtimes', async t => {
  const f = await fixture(t),
    first = await recover(f),
    manifest = path.join(first.output, 'Recovery.json'),
    date = new Date('2000-01-01T00:00:00Z')
  await fs.utimes(manifest, date, date)
  const next = await recover(f)
  assert.equal(next.status, 'unchanged')
  assert.equal(next.contentId, first.contentId)
  assert.equal(next.output, first.output)
  assert.equal((await fs.stat(manifest)).mtimeMs, date.getTime())
})
test('PC artwork prefixes are counted explicitly without a complete PC parse or an NPC repair claim', async t => {
  const f = await fixture(t),
    source = Buffer.from(f.source.subarray(0, 80)),
    object = structuredClone(f.object),
    entry = 'Prototypes/Pc/28330.json'
  source.writeUInt32LE(15, 52)
  object.Base.type = 'Pc'
  await fs.writeFile(f.original, ownedZip([['#UNPACKED/proto/028330 - PC.pro', source]]))
  await fs.writeFile(f.converted, ownedZip([[entry, encoded(object)]]))
  const result = await recover(f)
  assert.equal(result.report.stats.examined, 1)
  assert.equal(result.report.stats.pcArtPrefixesVerified, 1)
  assert.equal(result.report.stats.fullNpcRecordsVerified, 0)
  assert.equal(result.report.stats.corrected, 0)
  assert.equal(result.report.stats.notApplicable, 1)
  assert.equal(result.report.records[0].sourceValidation, 'current-art-prefix-only')
  assert.equal(result.report.records[0].consumedBytes, 80)
  assert.deepEqual(result.report.files, [])
  await noOutput(path.join(result.output, entry))
})
test('loose Monster armor edits remain preserved review conflicts', async t => {
  const f = await fixture(t),
    data = path.join(f.directory, 'data'),
    edited = structuredClone(f.object)
  edited.Visual.classes.current.armor = 'Leather'
  await fs.mkdir(path.dirname(path.join(data, f.entry)), { recursive: true })
  await fs.writeFile(path.join(data, f.entry), encoded(edited))
  const result = await recover({ ...f, data })
  assert.equal(result.report.stats.corrected, 0)
  assert.equal(result.report.stats.conflict, 1)
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(data, f.entry), 'utf8')), edited)
  await noOutput(path.join(result.output, f.entry))
})
test('changing a loose Monster type remains visible as a review conflict from its archived baseline', async t => {
  const f = await fixture(t),
    data = path.join(f.directory, 'data'),
    edited = structuredClone(f.object)
  edited.Visual.classes.current.type = 'Scenery'
  await fs.mkdir(path.dirname(path.join(data, f.entry)), { recursive: true })
  await fs.writeFile(path.join(data, f.entry), encoded(edited))
  const result = await recover({ ...f, data })
  assert.equal(result.report.stats.examined, 1)
  assert.equal(result.report.stats.conflict, 1)
  assert.equal(result.report.stats.corrected, 0)
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(data, f.entry), 'utf8')), edited)
  await noOutput(path.join(result.output, f.entry))
})
test('edited Monster recovery artifacts are preserved and compared in repeatable candidates', async t => {
  const f = await fixture(t),
    first = await recover(f),
    file = path.join(first.output, f.entry)
  await fs.writeFile(file, 'owned local edits')
  const next = await recover(f)
  assert.equal(next.status, 'candidate')
  assert.notEqual(next.output, first.output)
  assert.equal(await fs.readFile(file, 'utf8'), 'owned local edits')
  assert.deepEqual(next.comparison!.changed, [f.entry])
  const repeated = await recover(f)
  assert.equal(repeated.status, 'unchanged')
  assert.equal(repeated.output, next.output)
})
test('all four original palette selectors survive recovery without invented palette state', async t => {
  const f = await fixture(t)
  const originals: [string, Buffer][] = [],
    converted: [string, Buffer][] = []
  for (let palette = 0; palette < 4; palette++) {
    const id = 29000 + palette
    originals.push([`#UNPACKED/proto/${id} - NPC.pro`, originalNpc(id, palette)])
    converted.push([`Prototypes/Npc/${id}.json`, encoded(prototypeObject(id, palette))])
  }
  await fs.writeFile(f.original, ownedZip(originals))
  await fs.writeFile(f.converted, ownedZip(converted))
  const result = await recover(f)
  assert.equal(result.report.stats.corrected, 4)
  assert.equal(result.report.stats.fullNpcRecordsVerified, 4)
  for (let palette = 0; palette < 4; palette++) {
    const object = JSON.parse(
      await fs.readFile(path.join(result.output, `Prototypes/Npc/${29000 + palette}.json`), 'utf8'),
    )
    const expected = prototypeObject(29000 + palette, palette)
    expected.Visual.classes.current.weapon = 'Default'
    assert.deepEqual(object, expected)
  }
})
test('original, converted and filename identities must agree before publication', async t => {
  const f = await fixture(t),
    badSource = Buffer.from(f.source)
  badSource.writeUInt32LE(28331, 36)
  await fs.writeFile(f.original, ownedZip([[f.sourceEntry, badSource]]))
  await assert.rejects(recover(f), /identity/i)
  await noOutput(f.output)
  await fs.writeFile(f.original, ownedZip([[f.sourceEntry, f.source]]))
  const badObject = structuredClone(f.object)
  badObject.Base.prototype = 28331
  await fs.writeFile(f.converted, ownedZip([[f.entry, encoded(badObject)]]))
  await assert.rejects(recover(f), /identity/i)
  await noOutput(f.output)
})
test('incomplete or trailing NPC payloads abort instead of claiming a complete original record', async t => {
  const f = await fixture(t)
  for (const bytes of [
    f.source.subarray(0, 80),
    f.source.subarray(0, -1),
    Buffer.concat([f.source, Buffer.from([0])]),
  ]) {
    await fs.writeFile(f.original, ownedZip([[f.sourceEntry, bytes]]))
    await assert.rejects(recover(f), /Truncated|Trailing/)
    await noOutput(f.output)
  }
})
test('Monster recovery context must be unique, bounded and from the selected ART archive', async t => {
  const f = await fixture(t),
    names = sourceNames(),
    missing = missingTable()
  const cases: [string, Buffer][][] = [
    [['art/missing.dat', missing]],
    [['art/monster/monster.mes', names]],
    [
      ['art/monster/monster.mes', names],
      ['ART/MONSTER/MONSTER.MES', names],
      ['art/missing.dat', missing],
    ],
    [
      ['art/monster/monster.mes', names],
      ['art/missing.dat', missing],
      ['ART/MISSING.DAT', missing],
    ],
    [
      ['art/monster/monster.mes', Buffer.alloc(64 * 1024 + 1)],
      ['art/missing.dat', missing],
    ],
    [
      ['art/monster/monster.mes', names],
      ['art/missing.dat', Buffer.alloc(1024 * 1024 + 4)],
    ],
  ]
  for (const entries of cases) {
    await fs.writeFile(f.art, ownedZip(entries))
    await assert.rejects(recover(f), /one bounded/)
    await noOutput(f.output)
  }
  // Context in another input cannot satisfy the selected ART archive.
  await fs.writeFile(
    f.original,
    ownedZip([
      [f.sourceEntry, f.source],
      ['art/monster/monster.mes', names],
      ['art/missing.dat', missing],
    ]),
  )
  await fs.writeFile(f.art, ownedZip([['unrelated.txt', Buffer.from('owned')]]))
  await assert.rejects(recover(f), /same ART archive/)
  await noOutput(f.output)
})
test('invalid context tables abort and valid changed context changes artifact content identity', async t => {
  const f = await fixture(t),
    first = await recover(f),
    missing = missingTable()
  missing.writeUInt32LE(0x80000, 4)
  await fs.writeFile(
    f.art,
    ownedZip([
      ['art/monster/monster.mes', sourceNames()],
      ['art/missing.dat', missing],
    ]),
  )
  await assert.rejects(recover(f), /mask/i)
  const changedNames = Buffer.from(sourceNames().toString().replace('Owned0', 'OtherOwned0'))
  await fs.writeFile(
    f.art,
    ownedZip([
      ['art/monster/monster.mes', changedNames],
      ['art/missing.dat', missingTable()],
    ]),
  )
  const next = await recover(f)
  assert.equal(next.status, 'candidate')
  assert.notEqual(next.contentId, first.contentId)
  assert.notEqual(next.report.source.artSha256, first.report.source.artSha256)
  assert.equal(next.report.stats.corrected, 1)
})
