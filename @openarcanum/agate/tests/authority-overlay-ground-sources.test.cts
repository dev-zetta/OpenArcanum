// SPDX-License-Identifier: GPL-3.0-or-later
// Real authority admission over explicit owned MD/DES/MDY byte suppliers.
// Source-backed state does not grant native loaded/Find sequence or gameplay.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalOverlayGroundSourcesFixture, MAP, HELD, OFF, OWNER, OUTSIDE, ADDED } =
  require('./fixtures/original-overlay-ground-sources.cts') as import('./fixtures/original-overlay-ground-sources.cts').OwnedOriginalOverlayGroundSourcesFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {createAuthorityServer} from './server/authority/AuthorityServer';
    export {assertOriginalGroundSources} from './server/authority/OriginalGroundSources';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-server-overlay-ground-sources.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const sourceFault =
  /Original (overlay ground census|ground sources|mobile state|entity projection|native ground census)/i
type Authored = ReturnType<typeof createOriginalOverlayGroundSourcesFixture>
type Settings = Parameters<typeof createOriginalOverlayGroundSourcesFixture>[0]
type Options = {
  settings?: Settings
  mutate?: (files: Map<string, Buffer>, descriptor: any, authored: Authored) => void
}
async function fixture(t: import('node:test').TestContext, options: Options = {}) {
  const root = path.resolve(__dirname, '../../..'),
    directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-overlay-ground-sources-')),
    servers: any[] = []
  t.after(async () => {
    for (const server of [...servers].reverse()) await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  const authored = createOriginalOverlayGroundSourcesFixture(options.settings),
    files = new Map<string, Buffer>()
  for (const [name, bytes] of authored.output.files) files.set(name, Buffer.from(bytes))
  const put = (name: string, value: Uint8Array | object) => {
    const bytes = value instanceof Uint8Array ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    files.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const sources = authored.sources.map((source, index) => ({
    ...put(`OriginalGround/Owned/overlay/${index}.bin`, source.bytes),
    sourceEntry: source.sourceEntry,
  }))
  const descriptor = {
    format: 'openarcanum-original-ground-sources',
    version: 3,
    maps: [{ mapId: MAP, census: put(`${MAP}/OriginalGroundCensus.json`, authored.census), sources }],
  }
  for (const name of ['16086.json', 'Prototypes/Pc/900001.json', 'rules/Progression.json'])
    files.set(name, await fs.readFile(path.join(root, 'examples/inventory-workshop/data', name)))
  const equipment = JSON.parse(
    await fs.readFile(path.join(root, 'examples/inventory-workshop/data/rules/Equipment.json'), 'utf8'),
  )
  equipment.items = []
  put('rules/Equipment.json', equipment)
  options.mutate?.(files, descriptor, authored)
  put('rules/OriginalGroundSources.json', descriptor)
  for (const [name, bytes] of files) {
    const filename = path.join(directory, name)
    await fs.mkdir(path.dirname(filename), { recursive: true })
    await fs.writeFile(filename, bytes)
  }
  const create = () => {
    const server = api.createAuthorityServer({
      dataPath: directory,
      mapId: MAP,
      checkpointPath: path.join(directory, 'save.json'),
    })
    servers.push(server)
    return server
  }
  return { directory, authored, files, descriptor, create }
}
function sourceObject(proof: any, guid: string) {
  const row = proof.objects.find(
    (object: any) => object.record.serializedId.kind === 'guid' && object.record.serializedId.id === guid,
  )
  assert.equal(!!row, true, 'source object exists')
  return row
}
function entity(server: any, row: any) {
  const result = [...server.world.entityManager.entities.values()].find(
    (value: any) => value.sourcePath === row.census.relativePath,
  ) as any
  assert.equal(!!result, true, 'hydrated source allocation exists')
  return result
}

test('real v3 startup hydrates overlay pose and flags and admits the changed reciprocal ownership baseline', async t => {
  const f = await fixture(t),
    server = f.create()
  await server.loadWorld()
  api.assertOriginalGroundSources(server.groundSources)
  const proof = server.groundSources.map(MAP),
    held = sourceObject(proof, HELD),
    off = sourceObject(proof, OFF),
    owner = sourceObject(proof, OWNER)
  assert.equal(proof.census.version, 3)
  assert.equal(proof.census.sourceProfile, 'native-mobile-overlays-v1')
  for (const object of proof.objects) {
    const witness = server.groundSources.prototypeDocument(MAP, object.prototype.prototype),
      path = `Prototypes/${object.prototype.type}/${object.prototype.prototype}.json`
    assert.equal(witness.typeId, object.prototype.typeId)
    assert.deepEqual(witness.converted, { path, sha256: hash(f.files.get(path)!) })
    assert.equal(
      witness.sourceDocumentIdentity,
      server.world.entityManager.sourceDocumentIdentity(
        server.world.entityManager.prototypes.get(String(object.prototype.prototype)),
      ),
    )
  }
  assert.equal(
    server.groundSources.prototypeDocument(MAP, 900001),
    null,
    'controlled PRO is outside source census proof',
  )
  assert.equal(proof.census.ordering, 'source-overlay-state-only')
  assert.equal(proof.mobileState.aggregate.objects.length, 4)
  assert.equal(proof.mobileState.stages.mobileDifferences.records.length, 3)
  assert.equal(proof.objects.length, 6)
  const heldEntity = entity(server, held),
    offEntity = entity(server, off),
    ownerEntity = entity(server, owner)
  assert.deepEqual([heldEntity.base.location.x, heldEntity.base.location.y], [130, 259])
  assert.equal(heldEntity.base.flags.has('Inventory'), false)
  assert.equal(heldEntity.item.parent, null)
  assert.deepEqual(ownerEntity.container.inventory, [])
  assert.equal(ownerEntity.container.inventoryIndex, 0)
  assert.equal(offEntity.base.flags.has('Off'), false)
  assert.deepEqual([offEntity.base.offset.x, offEntity.base.offset.y], [21, -9])
  assert.equal(off.record.fields.FLAGS, 2, 'original full creation record retains its original bytes')
  assert.equal(off.record.sourceSha256, hash(f.authored.base.byGuid.get(OFF)!.bytes))
  assert.equal(off.effectiveFields.FLAGS, 0)
  assert.equal(off.effectiveFields.OFFSET_X, 21)
  assert.equal(held.record.fields.FLAGS, 0x1000)
  assert.equal(held.effectiveFields.ITEM_PARENT, null)
  assert.equal(server.ownership.invalidBaseline, false)
  assert.equal(
    server.ownership.items.has(held.census.relativePath),
    false,
    'source-backed floor state grants no ground transfer capability',
  )
  assert.deepEqual(server.ownership.owners.get(owner.census.relativePath).entries, [])
  assert.equal(server.ownership.quarantinedItems.length, 0)
  assert.equal(heldEntity.item.groundTransferSupported === undefined, true)
  assert.equal(server.groundOrder === null, true, 'source proof supplies no owned/native ground-order grant')
  assert.equal(
    [...server.world.entityManager.entities.values()].some((value: any) => value.sourcePath.includes(OUTSIDE)),
    false,
  )
  const snapshot = JSON.stringify(server.getSnapshot({}))
  for (const marker of ['source-overlay-state-only', 'fieldOriginsSha256', 'OriginalGround/Owned/overlay'])
    assert.equal(snapshot.includes(marker), false, marker)
  await server.stop()
  assert.equal(server.groundSources === null, true, 'teardown releases the source proof')
})

test('real v3 startup preserves delete and reallocation epochs with the MDY creation record as authority', async t => {
  const f = await fixture(t, { settings: { lifecycle: 'replace-off' } }),
    server = f.create()
  await server.loadWorld()
  const proof = server.groundSources.map(MAP),
    off = sourceObject(proof, OFF),
    offEntity = entity(server, off)
  const history = proof.mobileState.allocations.filter((row: any) => row.guid === OFF)
  assert.deepEqual(
    history.map((row: any) => [row.epoch, row.origin.stage, row.terminal?.operation ?? null]),
    [
      [0, 'aggregate', 'delete'],
      [1, 'dynamic', null],
    ],
  )
  assert.equal(off.allocation.epoch, 1)
  assert.equal(off.record.sourceEntry.endsWith('/mobile.mdy'), true)
  assert.equal(off.record.source.offset, 0)
  assert.equal(off.census.epoch, 1)
  assert.equal(offEntity.base.flags.has('Off'), true, 'fresh MDY allocation has its own original flags')
  assert.deepEqual(
    [offEntity.base.offset.x, offEntity.base.offset.y],
    [0, 0],
    'prior allocation MD offsets do not leak',
  )
  assert.equal(server.ownership.invalidBaseline, false)
  await server.stop()
  assert.equal(server.groundSources === null, true)
})

test('real v3 startup applies deletion and appends a distinct dynamic GUID without loading dormant records', async t => {
  const deleted = await fixture(t, { settings: { lifecycle: 'delete-off' } }),
    first = deleted.create()
  await first.loadWorld()
  const proof = first.groundSources.map(MAP)
  assert.equal(
    proof.objects.some((row: any) => row.record.serializedId.kind === 'guid' && row.record.serializedId.id === OFF),
    false,
  )
  assert.equal(first.world.entityManager.entities.size, 6)
  assert.equal(first.ownership.invalidBaseline, false)
  await first.stop()
  const appended = await fixture(t, { settings: { lifecycle: 'append' } }),
    second = appended.create()
  await second.loadWorld()
  const appendedProof = second.groundSources.map(MAP),
    added = sourceObject(appendedProof, ADDED)
  assert.equal(appendedProof.objects.length, 7)
  assert.equal(second.world.entityManager.entities.size, 8)
  assert.equal(added.allocation.origin.stage, 'dynamic')
  assert.equal(added.allocation.epoch, 0)
  assert.equal(entity(second, added).base.flags.has('Off'), true)
  assert.equal(second.ownership.invalidBaseline, false)
  await second.stop()
  assert.equal(second.groundSources === null, true)
})

test('authority identity binds changed MD values and explicit empty versus absent stages', async t => {
  const identities: string[] = [],
    sourceIdentities: string[] = []
  for (const settings of [
    { offOffset: 21 },
    { offOffset: 22 },
    { mode: 'empty' as const },
    { mode: 'absent' as const },
  ]) {
    const f = await fixture(t, { settings }),
      server = f.create()
    await server.loadWorld()
    identities.push(server.contentIdentity)
    sourceIdentities.push(server.groundSources.identity)
    const proof = server.groundSources.map(MAP)
    if (settings.mode === 'empty') assert.equal(proof.mobileState.stages.mobileDifferences.source.length, 0)
    if (settings.mode === 'absent') assert.equal(proof.mobileState.stages.mobileDifferences, null)
    await server.stop()
  }
  assert.equal(new Set(identities).size, 4)
  assert.equal(new Set(sourceIdentities).size, 4)
})

test('real v3 startup rejects missing and changed overlay suppliers with no partial source proof', async t => {
  for (const [stage, mutation] of [
    ['mobile.md', 'missing'],
    ['mobile.md', 'tampered'],
    ['mobile.des', 'missing'],
    ['mobile.mdy', 'tampered'],
  ] as const) {
    const f = await fixture(t, {
        settings: { lifecycle: 'replace-off' },
        mutate(files, descriptor) {
          const source = descriptor.maps[0].sources.find((row: any) => row.sourceEntry.endsWith('/' + stage))!
          if (mutation === 'missing') files.delete(source.path)
          else {
            const bytes = Buffer.from(files.get(source.path)!)
            bytes[0] ^= 1
            files.set(source.path, bytes)
          }
        },
      }),
      server = f.create()
    await assert.rejects(server.loadWorld(), sourceFault, `${stage} ${mutation}`)
    assert.equal(server.groundSources === null, true, 'failed startup must not retain admission')
    await server.stop()
    assert.equal(server.groundSources === null, true)
  }
})

test('v3 byte reproof rejects changed MD even when the outer source hashes are updated', async t => {
  const f = await fixture(t, {
      mutate(files, descriptor) {
        const source = descriptor.maps[0].sources.find((row: any) => row.sourceEntry.endsWith('/mobile.md'))!,
          bytes = Buffer.from(files.get(source.path)!)
        // First independently-authored MD frame payload starts at outer24+frame48.
        bytes.writeInt32LE(22, 72)
        files.set(source.path, bytes)
        source.sha256 = hash(bytes)
        const censusRef = descriptor.maps[0].census,
          census = JSON.parse(files.get(censusRef.path)!.toString())
        census.mobileState.mobileDifferences.sha256 = hash(bytes)
        const updated = Buffer.from(JSON.stringify(census))
        files.set(censusRef.path, updated)
        censusRef.sha256 = hash(updated)
      },
    }),
    server = f.create()
  await assert.rejects(server.loadWorld(), sourceFault)
  assert.equal(server.groundSources === null, true)
  await server.stop()
})

test('real source admission rejects v2/v3 cross-profile descriptors and incomplete overlay mapping', async t => {
  for (const kind of ['v2-declaration', 'v2-census', 'missing-mapping'] as const) {
    const f = await fixture(t, {
        mutate(files, descriptor, authored) {
          if (kind === 'v2-declaration') descriptor.version = 2
          else if (kind === 'v2-census') {
            const ref = descriptor.maps[0].census,
              bytes = Buffer.from(JSON.stringify(authored.base.census))
            files.set(ref.path, bytes)
            ref.sha256 = hash(bytes)
          } else
            descriptor.maps[0].sources = descriptor.maps[0].sources.filter(
              (row: any) => !row.sourceEntry.endsWith('/mobile.md'),
            )
        },
      }),
      server = f.create()
    await assert.rejects(server.loadWorld(), sourceFault, kind)
    assert.equal(server.groundSources === null, true)
    await server.stop()
  }
})

test('real v3 source admission rejects a changed projected overlay baseline and releases proof on failure', async t => {
  const f = await fixture(t, {
      mutate(files, _descriptor, authored) {
        const off = authored.output.entities.entities.find(row => row.id === OFF)!,
          document = JSON.parse(files.get(off.relativePath)!.toString())
        document.Base.offset = [99, -9]
        files.set(off.relativePath, Buffer.from(JSON.stringify(document)))
      },
    }),
    server = f.create()
  await assert.rejects(server.loadWorld(), sourceFault)
  assert.equal(server.groundSources === null, true)
  await server.stop()
})
