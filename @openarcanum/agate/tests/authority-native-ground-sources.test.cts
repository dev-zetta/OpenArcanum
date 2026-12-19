// SPDX-License-Identifier: GPL-3.0-or-later
// Real authority startup over an owned native aggregate and SEC/PRO suppliers.
// These checks grant no native ground-membership or insertion-order parity.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalNativeGroundCensusFixture, MAP, HELD, OFF, OUTSIDE, OWNER } =
  require('../../asset-converter/lib/__tests__/fixtures/original-native-ground-census.cts') as import('../../asset-converter/lib/__tests__/fixtures/original-native-ground-census.cts').OwnedOriginalNativeGroundCensusFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {createAuthorityServer} from './server/authority/AuthorityServer';
    export {assertOriginalGroundSources} from './server/authority/OriginalGroundSources';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-server-native-ground-sources.ts',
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
const hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex')
const sourceFault = /Original (native ground census|ground sources|ground census)/i
type AuthoredFixture = ReturnType<typeof createOriginalNativeGroundCensusFixture>
type NativeSettings = Parameters<typeof createOriginalNativeGroundCensusFixture>[0]
type FixtureOptions = {
  absent?: boolean
  native?: NativeSettings
  mutate?: (files: Map<string, Buffer>, descriptor: any, authored: AuthoredFixture) => void
}
async function fixture(t: import('node:test').TestContext, options: FixtureOptions = {}) {
  const root = path.resolve(__dirname, '../../..'),
    directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-native-ground-sources-')),
    servers: any[] = []
  t.after(async () => {
    for (const server of [...servers].reverse()) await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  const authored = createOriginalNativeGroundCensusFixture(options.native),
    census = authored.census,
    files = new Map<string, Buffer>()
  for (const [name, bytes] of authored.output.files) files.set(name, Buffer.from(bytes))
  const put = (name: string, value: Uint8Array | object) => {
    const bytes = value instanceof Uint8Array ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    files.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const sources = [
    ...authored.bundle.sectorSources,
    authored.bundle.aggregateSource,
    ...authored.bundle.prototypeSources,
  ].map((row, index) => ({
    ...put(`OriginalGround/Owned/native/${index}.bin`, row.bytes),
    sourceEntry: row.sourceEntry,
  }))
  const descriptor = {
    format: 'openarcanum-original-ground-sources',
    version: 2,
    maps: [{ mapId: MAP, census: put(`${MAP}/OriginalGroundCensus.json`, census), sources }],
  }
  // Keep the actual controlled actor's progression and equipment admission
  // gates. This independent source module owns no equipment definitions.
  for (const name of ['16086.json', 'Prototypes/Pc/900001.json', 'rules/Progression.json'])
    files.set(name, await fs.readFile(path.join(root, 'examples/inventory-workshop/data', name)))
  const equipment = JSON.parse(
    await fs.readFile(path.join(root, 'examples/inventory-workshop/data/rules/Equipment.json'), 'utf8'),
  )
  equipment.items = []
  put('rules/Equipment.json', equipment)
  options.mutate?.(files, descriptor, authored)
  if (!options.absent) put('rules/OriginalGroundSources.json', descriptor)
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
  return { directory, files, descriptor, census, authored, create }
}
function nativeObject(census: any, guid: string) {
  const ordinal = census.mobileRecords.find((row: any) => row.guid === guid)!.ordinal
  return census.objects.find((row: any) => row.storage === 'mobile' && row.ordinal === ordinal)
}

test('real authority startup admits native v2 sources before ownership and keeps the proof private', async t => {
  const f = await fixture(t),
    server = f.create()
  await server.loadWorld()
  api.assertOriginalGroundSources(server.groundSources)
  const proof = server.groundSources.map(MAP),
    manager = server.world.entityManager
  assert.equal(proof.census.version, 2)
  assert.equal(proof.census.sourceProfile, 'native-mobile-aggregate-v1')
  assert.equal(proof.objects.length, 6)
  assert.equal(proof.mobileAggregate.objects.length, 4)
  assert.equal(manager.entities.size, 7, 'six source instances and the unchanged controlled actor')
  assert.equal(server.player.id, '0')
  assert.equal(server.player.sourcePath, '16086.json')
  assert.equal(server.player.base.prototype, 900001)
  assert.deepEqual([server.player.base.location.x, server.player.base.location.y], [130, 258])
  const held = nativeObject(proof.census, HELD),
    off = nativeObject(proof.census, OFF)
  const heldEntity = [...manager.entities.values()].find(
    (entity: any) => entity.sourcePath === held.relativePath,
  ) as any
  const offEntity = [...manager.entities.values()].find((entity: any) => entity.sourcePath === off.relativePath) as any
  assert.equal(held.nonSpatialInventory, true)
  assert.equal(heldEntity.base.flags.has('Inventory'), true)
  assert.equal(offEntity.base.flags.has('Off'), true)
  assert.equal(
    [...manager.entities.values()].some((entity: any) => entity.sourcePath.includes(OUTSIDE)),
    false,
  )
  assert.equal(server.ownership.items.get(held.relativePath)?.entity === heldEntity, true)
  const snapshot = server.getSnapshot({}),
    serialized = JSON.stringify(snapshot)
  assert.equal(Object.hasOwn(snapshot, 'groundSources'), false)
  assert.equal(Object.hasOwn(snapshot, 'originalGroundSources'), false)
  for (const token of ['projectedDocumentSha256', 'source-record-census-only', 'mobileRecords'])
    assert.equal(serialized.includes(token), false, token)
  assert.equal(Object.hasOwn(server.groundSources, 'query'), false)
  await server.stop()
  assert.equal(server.groundSources === null, true, 'teardown disposes private source admission')
})

test('real native startup remains optional without granting source proof', async t => {
  const f = await fixture(t, { absent: true }),
    server = f.create()
  await server.loadWorld()
  assert.equal(server.groundSources === null, true)
  assert.equal(server.player.base.prototype, 900001)
  assert.equal(/^[a-f0-9]{64}$/.test(server.contentIdentity), true)
})

test('native source startup loads the complete declared region beyond the eager neighborhood without Travel rules', async t => {
  const f = await fixture(t, { native: { regionHeight: 4 } }),
    server = f.create()
  await server.loadWorld()
  const proof = server.groundSources.map(MAP),
    manager = server.world.entityManager
  assert.equal(server.travelRules === null, true)
  assert.equal(proof.census.sectors.length, 4)
  assert.equal(proof.objects.length, 15)
  assert.equal(manager.entities.size, 16)
  assert.equal(proof.objects.filter((row: any) => row.census.relativePath.includes('/Sector/2/7/')).length, 3)
  for (const row of proof.objects)
    assert.equal(
      [...manager.entities.values()].some((entity: any) => entity.sourcePath === row.census.relativePath),
      true,
    )
  await server.stop()
  assert.equal(server.groundSources === null, true)
})

test('native source ownership retains verified source indices and quarantines unlisted items without generator grants', async t => {
  const f = await fixture(t, { native: { unlisted: true, ownerInventorySource: 64 } }),
    server = f.create()
  await server.loadWorld()
  const proof = server.groundSources.map(MAP),
    held = nativeObject(proof.census, HELD),
    owner = nativeObject(proof.census, OWNER)
  const ownerRecord = server.ownership.owners.get(owner.relativePath),
    manager = server.world.entityManager
  const heldEntity = [...manager.entities.values()].find(
    (entity: any) => entity.sourcePath === held.relativePath,
  ) as any
  assert.equal(server.ownership.invalidBaseline, false)
  assert.equal(ownerRecord.inventorySource, 64)
  assert.equal(ownerRecord.component.inventorySource, 64)
  assert.deepEqual(ownerRecord.component.inventory, [])
  assert.equal(ownerRecord.component.inventoryIndex, 0)
  assert.equal(server.ownership.items.has(held.relativePath), false)
  assert.equal(server.ownership.quarantinedItems.length, 1)
  assert.equal(server.ownership.quarantinedItems[0].entity === heldEntity, true)
  assert.equal(heldEntity.item.parent, owner.relativePath)
  assert.equal(heldEntity.base.flags.has('Inventory'), true)
  assert.equal(heldEntity.item.groundTransferSupported === undefined, true)
  assert.equal(server.inventoryRecipeContent === null, true)
  assert.equal(server.merchantInventoryContent === null, true)
  assert.equal(server.originalCampaign === null, true)
  await server.stop()
  assert.equal(server.groundSources === null, true)
})

test('real native startup keeps Food instance identity and ownership with its original Generic prototype', async t => {
  const f = await fixture(t, { native: { foodFromGeneric: true } }),
    server = f.create()
  await server.loadWorld()
  const proof = server.groundSources.map(MAP),
    held = nativeObject(proof.census, HELD),
    manager = server.world.entityManager
  const entity = [...manager.entities.values()].find((row: any) => row.sourcePath === held.relativePath) as any
  assert.equal(entity.base.type, 'Food')
  assert.equal(entity.base.prototype, 14001)
  assert.equal(!!entity.food, true)
  assert.equal(entity.generic === undefined, true)
  assert.equal(manager.prototypes.get('14001').base.type, 'Generic')
  assert.equal(server.ownership.items.get(held.relativePath)?.entity === entity, true)
  const source = proof.objects.find((row: any) => row.census.relativePath === held.relativePath)
  assert.equal(source.record.typeId, 9)
  assert.equal(source.prototype.typeId, 14)
  assert.equal(source.effectiveFields.FOOD_PAD_I_2, 18)
  await server.stop()
  assert.equal(server.groundSources === null, true)
})

test('real authority content identity binds native header, complete order and unselected bytes', async t => {
  const f = await fixture(t),
    first = f.create()
  await first.loadWorld()
  const identity = first.contentIdentity,
    proofIdentity = first.groundSources.identity
  const selected = first.groundSources
    .map(MAP)
    .objects.map((row: any) => row.census.relativePath)
    .sort()
  await first.stop()
  for (const native of [{ headerByte: 0x99 }, { order: [HELD, OFF, OUTSIDE, OWNER] }, { outsidePose: true }]) {
    const other = await fixture(t, { native }),
      server = other.create()
    await server.loadWorld()
    assert.deepEqual(
      server.groundSources
        .map(MAP)
        .objects.map((row: any) => row.census.relativePath)
        .sort(),
      selected,
    )
    assert.equal(server.groundSources.identity !== proofIdentity, true)
    assert.equal(
      server.contentIdentity !== identity,
      true,
      'real startup identity includes the complete native supplier',
    )
    await server.stop()
  }
})

test('real native startup rejects wrong map opt-in, mixed profiles and forged dormant record metadata', async t => {
  for (const kind of ['opt-in', 'profile', 'metadata'] as const) {
    const f = await fixture(t, {
        mutate(files, descriptor) {
          if (kind === 'opt-in') {
            const name = `${MAP}/Map.json`,
              raw = JSON.parse(files.get(name)!.toString())
            raw.originalGroundCensus = 'Other/OriginalGroundCensus.json'
            files.set(name, Buffer.from(JSON.stringify(raw)))
          } else {
            const ref = descriptor.maps[0].census,
              raw = JSON.parse(files.get(ref.path)!.toString())
            if (kind === 'profile') raw.sourceProfile = 'archive-editor-mob-v1'
            else raw.mobileRecords[0].sourceSha256 = '0'.repeat(64)
            const bytes = Buffer.from(JSON.stringify(raw))
            files.set(ref.path, bytes)
            ref.sha256 = hash(bytes)
          }
        },
      }),
      server = f.create()
    await assert.rejects(server.loadWorld(), sourceFault, kind)
    assert.equal(server.groundSources === null, true, 'failed startup cannot install a partial native source proof')
    await server.stop()
  }
})

test('real native startup rejects missing and changed raw suppliers without retaining partial proof', async t => {
  for (const kind of ['missing-aggregate', 'changed-aggregate', 'missing-prototype', 'changed-sector'] as const) {
    const f = await fixture(t, {
        mutate(files, descriptor, authored) {
          const source = descriptor.maps[0].sources.find((row: any) =>
            kind.includes('aggregate')
              ? row.sourceEntry === authored.census.mobileAggregate.sourceEntry
              : row.sourceEntry.endsWith(kind.includes('prototype') ? '.pro' : '.sec'),
          )!
          if (kind.startsWith('missing')) files.delete(source.path)
          else {
            const bytes = Buffer.from(files.get(source.path)!)
            bytes[0] ^= 1
            files.set(source.path, bytes)
          }
        },
      }),
      server = f.create()
    await assert.rejects(server.loadWorld(), sourceFault, kind)
    assert.equal(server.groundSources === null, true)
    await server.stop()
  }
})
