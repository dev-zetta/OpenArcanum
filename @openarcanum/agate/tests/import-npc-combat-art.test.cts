// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const { pathToFileURL } = require('node:url') as typeof import('node:url')
const { crc32 } = require('node:zlib') as typeof import('node:zlib')
const objects =
  require('../../original-formats/dist/maps/OriginalObject.cjs') as typeof import('../../original-formats/src/maps/OriginalObject.cjs')
let importer: typeof import('../../../scripts/import/import-npc-combat-art.mts')
before(async () => {
  importer = await import(pathToFileURL(path.resolve(__dirname, '../../../scripts/import/import-npc-combat-art.mts')).href)
})
function id(kind: 'prototype' | 'blocked' | 'guid', number = 17190) {
  const b = Buffer.alloc(24)
  b.writeInt16LE(kind === 'prototype' ? 1 : kind === 'blocked' ? -1 : 2)
  if (kind === 'prototype') b.writeUInt32LE(number, 8)
  if (kind === 'guid') {
    b.writeUInt32LE(0x12345678, 8)
    b[23] = 1
  }
  return objects.decodeOriginalObjectId(b)
}
function object(storage: 'prototype' | 'mobile', aid: number, prototype = 17190, typeId = 16) {
  const schema = objects.ORIGINAL_OBJECT_SCHEMAS[typeId]!,
    fields: any = {}
  if (storage === 'prototype')
    for (const section of schema.sections)
      for (const field of section.fields) fields[field.name] = field.storage === 'i' ? 0 : null
  fields.CURRENT_AID = aid | 0
  const sections = schema.sections.map(section => {
    const mask = Array(Math.ceil(section.fields.length / 32)).fill(0)
    section.fields.forEach((f, i) => {
      if (Object.hasOwn(fields, f.name)) mask[i >>> 5] = (mask[i >>> 5] | (2 ** (i & 31))) >>> 0
    })
    return { name: section.name, mask, source: { offset: 0, length: 0 } }
  })
  return objects.encodeOriginalObject({
    format: 'openarcanum-original-object',
    storage,
    version: 119,
    sourceEntry: 'owned',
    sourceSha256: '',
    source: { offset: 0, length: 0 },
    prototype,
    type: schema.name,
    typeId,
    prototypeId: storage === 'prototype' ? id('blocked') : id('prototype', prototype),
    serializedId: storage === 'prototype' ? id('prototype', prototype) : id('guid'),
    fieldCount: storage === 'prototype' ? null : 1,
    sections,
    fields,
    fieldSpans: {},
  })
}
function art() {
  const header = Buffer.alloc(132)
  header.writeUInt32LE(8, 4)
  header.writeUInt32LE(8, 8)
  header.writeUInt32LE(1, 12)
  header.writeUInt32LE(1, 32)
  const palette = Buffer.alloc(1024)
  palette.writeUInt32LE(0x112233, 4)
  const frames = Array.from({ length: 8 }, () => {
    const b = Buffer.alloc(28)
    b.writeUInt32LE(1, 0)
    b.writeUInt32LE(1, 4)
    b.writeUInt32LE(1, 8)
    return b
  })
  return Buffer.concat([header, palette, ...frames, Buffer.alloc(8, 1)])
}
function zip(files: Map<string, Buffer>) {
  const local: Buffer[] = [],
    central: Buffer[] = []
  let offset = 0
  for (const [name, data] of files) {
    const n = Buffer.from(name),
      l = Buffer.alloc(30),
      c = Buffer.alloc(46),
      crc = crc32(data)
    l.writeUInt32LE(0x04034b50)
    l.writeUInt16LE(20, 4)
    l.writeUInt32LE(crc, 14)
    l.writeUInt32LE(data.length, 18)
    l.writeUInt32LE(data.length, 22)
    l.writeUInt16LE(n.length, 26)
    c.writeUInt32LE(0x02014b50)
    c.writeUInt16LE(20, 4)
    c.writeUInt16LE(20, 6)
    c.writeUInt32LE(crc, 16)
    c.writeUInt32LE(data.length, 20)
    c.writeUInt32LE(data.length, 24)
    c.writeUInt16LE(n.length, 28)
    c.writeUInt32LE(offset, 42)
    local.push(l, n, data)
    central.push(c, n)
    offset += l.length + n.length + data.length
  }
  const directory = Buffer.concat(central),
    end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50)
  end.writeUInt16LE(files.size, 8)
  end.writeUInt16LE(files.size, 10)
  end.writeUInt32LE(directory.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...local, directory, end])
}
async function fixture(t: import('node:test').TestContext) {
  const root = await fs.mkdtemp(path.join(process.env.TMPDIR!, 'npc-art-import-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  const missing = Buffer.alloc(332)
  missing.writeUInt32LE(123)
  const files = new Map<string, Buffer>([
    ['art/missing.dat', missing],
    [
      'art/unique_npc/unique_npc.mes',
      Buffer.from(Array.from({ length: 40 }, (_, i) => `{${i}}{owned${i}}`).join('\n')),
    ],
  ])
  for (const code of ['aa', 'ba', 'ao', 'bu', 'ah', 'ai', 'ax', 'bx', 'ar', 'as', 'at'])
    files.set('art/unique_npc/owned3/owned3x' + code + '.ART', art())
  const options = {
    archive: path.join(root, 'source.zip'),
    mobile: path.join(root, 'actor.mob'),
    prototype: path.join(root, 'actor.pro'),
    actorId: 'owned/Npc/actor.json',
    output: path.join(root, 'output'),
  }
  const writeArchive = () => fs.writeFile(options.archive, zip(files))
  await Promise.all([
    writeArchive(),
    fs.writeFile(options.mobile, object('mobile', 0xd0300000)),
    fs.writeFile(options.prototype, object('prototype', 0xd0000000)),
  ])
  return { root, files, options, writeArchive }
}
test('native MOB body overrides PRO, and FallDown/GetUp import retains original eight-direction source data', async t => {
  const f = await fixture(t),
    r = await importer.importNpcCombatArt(f.options)
  assert.equal(r.status, 'created')
  assert.equal(r.clips, 13)
  assert.equal(r.manifest.initialAid, 0xd0300000)
  const rule = JSON.parse(await fs.readFile(path.join(r.output, 'rules/OriginalNpcCombatArt.json'), 'utf8')),
    getUp = rule.actors[0].clips.find((c: any) => c.animation === 8)
  assert.equal(getUp.weapon, 0)
  assert.equal(getUp.source.sourceEntry, 'art/unique_npc/owned3/owned3xai.ART')
  assert.deepEqual(
    getUp.stages.map((s: any) => s.rotation),
    [0, 1, 2, 3, 4, 5, 6, 7],
  )
  assert.match(getUp.meta.path, /UniqueNpc\/GnomeVillager\/None\/Unarmed\/GetUp\/Meta.json$/)
  const stun = rule.actors[0].clips.find((c: any) => c.animation === 23 && c.weapon === 1)
  assert.equal(stun.source.sourceEntry, 'art/unique_npc/owned3/owned3xbx.ART')
  assert.match(stun.meta.path, /Default\/Stunned\/Meta.json$/)
  assert.equal(rule.actors[0].sourceSha256, r.manifest.mobile.sha256)
  assert.equal(rule.actors[0].prototypeSha256, r.manifest.prototype.sha256)
  const next = await importer.importNpcCombatArt(f.options)
  assert.equal(next.status, 'unchanged')
  assert.equal(next.contentId, r.contentId)
})
test('reimport preserves edited NPC declarations and repeated candidates are a no-op', async t => {
  const f = await fixture(t),
    a = await importer.importNpcCombatArt(f.options),
    p = path.join(a.output, 'rules/OriginalNpcCombatArt.json'),
    original = await fs.readFile(p),
    edited = Buffer.concat([original, Buffer.from('\n')])
  await fs.writeFile(p, edited)
  const b = await importer.importNpcCombatArt(f.options)
  assert.equal(b.status, 'candidate')
  assert.notEqual(b.output, a.output)
  assert.deepEqual(b.comparison!.changed, ['rules/OriginalNpcCombatArt.json'])
  assert.equal((await fs.readFile(p)).equals(edited), true)
  assert.equal((await fs.readFile(path.join(b.output, 'rules/OriginalNpcCombatArt.json'))).equals(original), true)
  const c = await importer.importNpcCombatArt(f.options)
  assert.equal(c.status, 'unchanged')
  assert.equal(c.output, b.output)
})
test('missing GetUp and ambiguous source filenames fail before publication', async t => {
  const f = await fixture(t)
  f.files.delete('art/unique_npc/owned3/owned3xai.ART')
  await f.writeArchive()
  await assert.rejects(importer.importNpcCombatArt(f.options), /Missing or ambiguous.*owned3xai/)
  await assert.rejects(fs.stat(f.options.output), { code: 'ENOENT' })
  f.files.set('art/unique_npc/owned3/owned3xai.ART', art())
  f.files.set('ART/UNIQUE_NPC/OWNED3/OWNED3XAI.art', art())
  await f.writeArchive()
  await assert.rejects(importer.importNpcCombatArt(f.options), /Missing or ambiguous.*owned3xai/)
  await assert.rejects(fs.stat(f.options.output), { code: 'ENOENT' })
})
test('source tuple, unsupported body and unsafe actor identity cannot publish an NPC catalog', async t => {
  const f = await fixture(t)
  await fs.writeFile(f.options.prototype, object('prototype', 0xd0300000, 17191))
  await assert.rejects(importer.importNpcCombatArt(f.options), /matching native prototype/)
  await fs.writeFile(f.options.prototype, object('prototype', 0xd0300000))
  await fs.writeFile(f.options.mobile, object('mobile', 0xc0000000))
  await assert.rejects(importer.importNpcCombatArt(f.options), /Critter\/UniqueNpc/)
  await assert.rejects(importer.importNpcCombatArt({ ...f.options, actorId: '../actor.json' }), /Relative Source/)
  await assert.rejects(fs.stat(f.options.output), { code: 'ENOENT' })
})
test('standing-only import admits all eight directions without attack or recovery assets', async t => {
  const f = await fixture(t)
  for (const name of f.files.keys()) if (name.endsWith('.ART') && !name.endsWith('xaa.ART')) f.files.delete(name)
  await f.writeArchive()
  const r = await importer.importNpcRotationArt(f.options)
  assert.equal(r.status, 'created')
  assert.equal(r.clips, 1)
  assert.equal(r.manifest.format, 'openarcanum-original-npc-rotation-art-import')
  assert.equal(r.manifest.resolutions.length, 1)
  assert.equal(
    r.manifest.files.some(row => row.path === 'rules/OriginalNpcCombatArt.json'),
    false,
  )
  const declaration = JSON.parse(await fs.readFile(path.join(r.output, 'rules/OriginalNpcRotation.json'), 'utf8'))
  assert.equal(declaration.actors[0].actorId, f.options.actorId)
  assert.equal(declaration.actors[0].standing.source.sourceEntry, 'art/unique_npc/owned3/owned3xaa.ART')
  assert.deepEqual(
    declaration.actors[0].standing.stages.map((row: any) => row.rotation),
    [0, 1, 2, 3, 4, 5, 6, 7],
  )
  assert.equal(declaration.actors[0].sourceSha256, r.manifest.mobile.sha256)
  assert.equal(declaration.actors[0].prototypeSha256, r.manifest.prototype.sha256)
  assert.equal(r.manifest.mobile.path, 'source/OriginalNpcRotationArt/actor.mob')
  assert.equal((await importer.importNpcRotationArt(f.options)).status, 'unchanged')
})
test('standing-only reimport preserves edits and keeps its identity separate from combat content', async t => {
  const f = await fixture(t),
    full = await importer.importNpcCombatArt(f.options)
  const a = await importer.importNpcRotationArt({ ...f.options, output: path.join(f.root, 'rotation') })
  assert.notEqual(a.contentId, full.contentId)
  const filename = path.join(a.output, 'rules/OriginalNpcRotation.json'),
    original = await fs.readFile(filename),
    edited = Buffer.concat([original, Buffer.from('\n')])
  await fs.writeFile(filename, edited)
  const candidate = await importer.importNpcRotationArt({ ...f.options, output: a.output })
  assert.equal(candidate.status, 'candidate')
  assert.deepEqual(candidate.comparison!.changed, ['rules/OriginalNpcRotation.json'])
  assert.equal((await fs.readFile(filename)).equals(edited), true)
  assert.equal(
    (await fs.readFile(path.join(candidate.output, 'rules/OriginalNpcRotation.json'))).equals(original),
    true,
  )
  assert.equal((await importer.importNpcRotationArt({ ...f.options, output: a.output })).status, 'unchanged')
})
test('standing-only import refuses missing or ambiguous Standing before publishing', async t => {
  const f = await fixture(t),
    name = 'art/unique_npc/owned3/owned3xaa.ART'
  f.files.delete(name)
  await f.writeArchive()
  await assert.rejects(importer.importNpcRotationArt(f.options), /Missing or ambiguous.*owned3xaa/)
  await assert.rejects(fs.stat(f.options.output), { code: 'ENOENT' })
  f.files.set(name, art())
  f.files.set(name.toUpperCase(), art())
  await f.writeArchive()
  await assert.rejects(importer.importNpcRotationArt(f.options), /Missing or ambiguous.*owned3xaa/)
  await assert.rejects(fs.stat(f.options.output), { code: 'ENOENT' })
})
module.exports = {}
