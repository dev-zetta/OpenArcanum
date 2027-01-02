// SPDX-License-Identifier: GPL-3.0-or-later
// Host-file admission only. A real Source-world Load separately qualifies the seed.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path'),
  os = require('node:os') as typeof import('node:os'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const { prepareSchematicSmokeFixture, prepareSoggSmokeFixture, allowSchematicSmokeMediaRequest } =
  require('../../dist-electron/smoke/source-schematics-options.cjs') as typeof import('../smoke/source-schematics-options.cjs')
test('only the armed display-capture media request is allowed; camera microphone and other permissions stay denied', () => {
  assert.equal(allowSchematicSmokeMediaRequest('media', [], true), true)
  for (const [permission, types, armed] of [
    ['media', [], false],
    ['media', ['video'], true],
    ['media', ['audio'], true],
    ['media', ['audio', 'video'], true],
    ['media', undefined, true],
    ['media', {}, true],
    ['geolocation', [], true],
    ['notifications', [], true],
  ] as const)
    assert.equal(allowSchematicSmokeMediaRequest(permission, types, armed), false)
})
function fixture(t: import('node:test').TestContext) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'schematic-smoke-host-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const source = path.join(root, 'seed.json'),
    file = path.join(root, 'packet.json'),
    bytes = Buffer.from(
      JSON.stringify({
        format: 'openarcanum-local-checkpoint',
        version: 89,
        rulesVersion: 'current-fixture-rules',
        contentIdentity: 'a'.repeat(64),
        mapId: 'Arcanum1-024-fixed',
        savedAt: '2026-11-15T00:00:00.000Z',
        newCurrentSection: { retained: true },
      }) + '\n',
    ),
    options = {
      dataPath: path.join(root, 'data'),
      scriptManifestPath: path.join(root, 'scripts/manifest.json'),
      mapId: 'Arcanum1-024-fixed',
      checkpointPath: path.join(root, 'private.json'),
    }
  fs.writeFileSync(source, bytes)
  const packet = {
    format: 'openarcanum-schematic-smoke',
    version: 1,
    dataPath: options.dataPath,
    scriptManifestPath: options.scriptManifestPath,
    mapId: options.mapId,
    checkpoint: { path: source, bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex') },
    items: [14073, 14073, 10061, 10062].map((id, i) => ({
      id: 'authority:item:owned-' + i,
      basicPrototypeId: id,
      prototypeId: id + 20,
    })),
  }
  const write = () => fs.writeFileSync(file, JSON.stringify(packet))
  write()
  return { root, source, file, bytes, options, packet, write }
}
test('schematic smoke copies its pinned seed to a fresh private file and returns detached item identities', t => {
  const f = fixture(t),
    result = prepareSchematicSmokeFixture(f.file, f.options)
  assert.deepEqual(fs.readFileSync(f.options.checkpointPath), f.bytes)
  assert.equal(fs.statSync(f.options.checkpointPath).mode & 0o777, 0o600)
  assert.notEqual(fs.statSync(f.source).ino, fs.statSync(f.options.checkpointPath).ino)
  f.packet.items[0]!.id = 'changed'
  assert.equal(result.items[0]!.id, 'authority:item:owned-0')
  assert.equal(Object.isFrozen(result.items[0]), true)
  assert.equal(Object.isFrozen(result.items), true)
  assert.equal(result.checkpoint.version, 89)
  assert.equal(result.checkpoint.rulesVersion, 'current-fixture-rules')
  assert.equal(result.checkpoint.contentIdentity, 'a'.repeat(64))
  assert.deepEqual(result.checkpoint.sections, [
    'contentIdentity',
    'format',
    'mapId',
    'newCurrentSection',
    'rulesVersion',
    'version',
  ])
  assert.equal(Object.isFrozen(result.checkpoint.sections), true)
})
test('invalid seed identity metadata is refused even when its file hash matches', t => {
  const f = fixture(t),
    seed = JSON.parse(f.bytes.toString())
  for (const change of [
    (v: any) => (v.version = 0),
    (v: any) => (v.rulesVersion = ''),
    (v: any) => (v.contentIdentity = 'not-a-hash'),
    (v: any) => (v.mapId = 'wrong-map'),
  ]) {
    const next = structuredClone(seed)
    change(next)
    const raw = Buffer.from(JSON.stringify(next))
    fs.writeFileSync(f.source, raw)
    f.packet.checkpoint.bytes = raw.length
    f.packet.checkpoint.sha256 = crypto.createHash('sha256').update(raw).digest('hex')
    f.write()
    assert.throws(() => prepareSchematicSmokeFixture(f.file, f.options), /identity metadata/)
    assert.equal(fs.existsSync(f.options.checkpointPath), false)
  }
})
test('wrong world paths hashes item manifests and versions never create a private checkpoint', t => {
  const f = fixture(t),
    original = structuredClone(f.packet)
  const changes: Array<(p: any) => void> = [
    p => (p.version = 2),
    p => (p.dataPath += 'other'),
    p => (p.scriptManifestPath += 'other'),
    p => (p.mapId = 'other'),
    p => (p.extra = true),
    p => (p.checkpoint.sha256 = '0'.repeat(64)),
    p => p.checkpoint.bytes++,
    p => (p.checkpoint.bytes = 64 * 1024 * 1024 + 1),
    p => p.items.pop(),
    p => (p.items[1].id = p.items[0].id),
    p => p.items[0].prototypeId++,
    p => (p.items[0].basicPrototypeId = 10061),
  ]
  for (const change of changes) {
    Object.assign(f.packet, structuredClone(original))
    change(f.packet)
    f.write()
    assert.throws(() => prepareSchematicSmokeFixture(f.file, f.options))
    assert.equal(fs.existsSync(f.options.checkpointPath), false)
  }
})
test('a seed or packet symlink is refused before creating the private checkpoint', t => {
  const f = fixture(t),
    seedLink = path.join(f.root, 'seed-link.json'),
    packetLink = path.join(f.root, 'packet-link.json')
  fs.symlinkSync(f.source, seedLink)
  fs.symlinkSync(f.file, packetLink)
  assert.throws(() => prepareSchematicSmokeFixture(packetLink, f.options))
  f.packet.checkpoint.path = seedLink
  f.write()
  assert.throws(() => prepareSchematicSmokeFixture(f.file, f.options))
  assert.equal(fs.existsSync(f.options.checkpointPath), false)
})
test('a smoke seed cannot overwrite an existing private file or alter its original source', t => {
  const f = fixture(t)
  fs.writeFileSync(f.options.checkpointPath, 'existing save')
  assert.throws(() => prepareSchematicSmokeFixture(f.file, f.options))
  assert.equal(fs.readFileSync(f.options.checkpointPath, 'utf8'), 'existing save')
  assert.deepEqual(fs.readFileSync(f.source), f.bytes)
})
test('current Sogg preparation copies only its pinned genuine checkpoint into a fresh isolated slot', t => {
  const f = fixture(t),
    document = { ...JSON.parse(f.bytes.toString()), actor: { id: '0', location: [84190, 90238] } }
  const raw = Buffer.from(JSON.stringify(document))
  fs.writeFileSync(f.source, raw)
  f.packet.format = 'openarcanum-sogg-smoke'
  delete (f.packet as any).items
  f.packet.checkpoint.bytes = raw.length
  f.packet.checkpoint.sha256 = crypto.createHash('sha256').update(raw).digest('hex')
  f.write()
  const admitted = prepareSoggSmokeFixture(f.file, f.options)
  assert.deepEqual(admitted.playerLocation, [84190, 90238])
  assert.equal(admitted.checkpoint.version, 89)
  assert.deepEqual(fs.readFileSync(f.options.checkpointPath), raw)
  assert.equal(Object.isFrozen(admitted.playerLocation), true)
  assert.throws(() => prepareSoggSmokeFixture(f.file, f.options))
  assert.deepEqual(fs.readFileSync(f.source), raw)
})
test('Sogg packet cannot alter content/profile paths or admit a changed checkpoint', t => {
  const f = fixture(t),
    document = { ...JSON.parse(f.bytes.toString()), actor: { id: '0', location: [84190, 90238] } },
    raw = Buffer.from(JSON.stringify(document))
  fs.writeFileSync(f.source, raw)
  f.packet.format = 'openarcanum-sogg-smoke'
  delete (f.packet as any).items
  f.packet.checkpoint.bytes = raw.length
  f.packet.checkpoint.sha256 = crypto.createHash('sha256').update(raw).digest('hex')
  const original = structuredClone(f.packet)
  for (const change of [
    (p: any) => (p.dataPath += 'other'),
    (p: any) => (p.scriptManifestPath += 'other'),
    (p: any) => (p.checkpoint.sha256 = '0'.repeat(64)),
    (p: any) => (p.extra = true),
  ]) {
    Object.assign(f.packet, structuredClone(original))
    delete (f.packet as any).extra
    change(f.packet)
    f.write()
    assert.throws(() => prepareSoggSmokeFixture(f.file, f.options))
    assert.equal(fs.existsSync(f.options.checkpointPath), false)
  }
})
