const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const { pathToFileURL } = require('node:url') as typeof import('node:url')
const { ownedZip } = require('../smoke/art-test-fixtures.cts') as { ownedZip: import('../smoke/art-test-fixtures.cts').OwnedZip }
let recover: typeof import('../../scripts/import/recover-critter-artwork.mts').recoverCritterArtwork
before(async () => {
  recover = (await import(pathToFileURL(path.resolve(__dirname, '../../scripts/import/recover-critter-artwork.mts')).href))
    .recoverCritterArtwork
})
async function fixture(t: import('node:test').TestContext) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'arcanum-critter-recovery-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  const original = path.join(directory, 'original.zip'),
    converted = path.join(directory, 'converted.zip'),
    output = path.join(directory, 'output')
  const source = Buffer.alloc(80)
  source.writeUInt32LE(119)
  source.writeInt16LE(-1, 4)
  source.writeInt16LE(1, 28)
  source.writeUInt32LE(16091, 36)
  source.writeUInt32LE(15, 52)
  source.writeUInt32LE(0x2c002000, 76)
  const object = {
    Base: { type: 'Pc', prototype: 16091 },
    Critter: { stats: { race: 'Elf' }, custom: 42 },
    Visual: {
      classes: {
        current: {
          type: 'Critter',
          race: 'Human',
          gender: 'Male',
          armor: 'Underwear',
          shield: 'None',
          weapon: 'Unarmed',
          animation: 'Stand',
          stage: 'South',
          u1: true,
          resource: 'critterefmefmuwxaa.Art',
        },
      },
    },
  }
  const entry = 'Prototypes/Pc/16091.json'
  await fs.writeFile(original, ownedZip([['#UNPACKED/proto/016091 - PC.pro', source]]))
  await fs.writeFile(converted, ownedZip([[entry, Buffer.from(JSON.stringify(object))]]))
  return { directory, original, converted, output, source, object, entry }
}
test('original-correlated artwork recovery publishes only the known race correction with explicit PC prefix scope', async t => {
  const f = await fixture(t),
    original = await fs.readFile(f.original),
    result = await recover(f)
  assert.equal(result.status, 'created')
  assert.equal(result.report.stats.corrected, 1)
  assert.equal(result.report.stats.pcArtPrefixesVerified, 1)
  assert.equal(result.report.stats.fullNpcRecordsVerified, 0)
  assert.equal(result.report.records[0].sourceValidation, 'current-art-prefix-only')
  const corrected = JSON.parse(await fs.readFile(path.join(result.output, f.entry), 'utf8'))
  const expected = structuredClone(f.object)
  expected.Visual.classes.current.race = 'Elf'
  assert.deepEqual(corrected, expected)
  assert.deepEqual(await fs.readFile(f.original), original)
  const repeated = await recover(f)
  assert.equal(repeated.status, 'unchanged')
  assert.equal(repeated.output, result.output)
})
test('artwork recovery honors loose modder edits and reports conflicts without writing a correction', async t => {
  const f = await fixture(t),
    data = path.join(f.directory, 'data'),
    edited = structuredClone(f.object)
  edited.Visual.classes.current.armor = 'Leather'
  await fs.mkdir(path.dirname(path.join(data, f.entry)), { recursive: true })
  await fs.writeFile(path.join(data, f.entry), JSON.stringify(edited))
  const result = await recover({ ...f, data })
  assert.equal(result.report.stats.corrected, 0)
  assert.equal(result.report.stats.conflict, 1)
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(data, f.entry), 'utf8')), edited)
  await assert.rejects(fs.stat(path.join(result.output, f.entry)), { code: 'ENOENT' })
})
test('edited recovery artifacts remain intact and re-import produces a comparison candidate', async t => {
  const f = await fixture(t),
    first = await recover(f),
    file = path.join(first.output, f.entry)
  await fs.writeFile(file, 'local edits')
  const next = await recover(f)
  assert.equal(next.status, 'candidate')
  assert.notEqual(next.output, first.output)
  assert.equal(await fs.readFile(file, 'utf8'), 'local edits')
  assert.ok(next.comparison!.changed.includes(f.entry))
})
test('changing a loose Critter descriptor type remains visible as a preserved review conflict', async t => {
  const f = await fixture(t),
    data = path.join(f.directory, 'data'),
    edited = structuredClone(f.object)
  edited.Visual.classes.current.type = 'Scenery'
  await fs.mkdir(path.dirname(path.join(data, f.entry)), { recursive: true })
  await fs.writeFile(path.join(data, f.entry), JSON.stringify(edited))
  const result = await recover({ ...f, data })
  assert.equal(result.report.stats.examined, 1)
  assert.equal(result.report.stats.conflict, 1)
  assert.equal(result.report.stats.corrected, 0)
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(data, f.entry), 'utf8')), edited)
})
test('raw identity mismatches and incomplete NPC records abort before publication', async t => {
  const f = await fixture(t),
    source = Buffer.from(f.source)
  source.writeUInt32LE(16092, 36)
  await fs.writeFile(f.original, ownedZip([['#UNPACKED/proto/016091 - PC.pro', source]]))
  await assert.rejects(recover(f), /identity/i)
  await assert.rejects(fs.stat(f.output), { code: 'ENOENT' })
  source.writeUInt32LE(17132, 36)
  source.writeUInt32LE(16, 52)
  const object = structuredClone(f.object)
  object.Base.type = 'Npc'
  object.Base.prototype = 17132
  await fs.writeFile(f.original, ownedZip([['#UNPACKED/proto/017132 - NPC.pro', source]]))
  await fs.writeFile(f.converted, ownedZip([['Prototypes/Npc/17132.json', Buffer.from(JSON.stringify(object))]]))
  await assert.rejects(recover(f), /Truncated/)
  await assert.rejects(fs.stat(f.output), { code: 'ENOENT' })
})
