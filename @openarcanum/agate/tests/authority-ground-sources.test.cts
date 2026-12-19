// SPDX-License-Identifier: GPL-3.0-or-later
// Actual headless startup over privately materialized authored SEC/MOB/PRO
// suppliers. No TCP, renderer, retail asset or native insertion-order claim.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalGroundCensusFixture, MAP, HELD, OFF, OUTSIDE } =
  require('../../asset-converter/lib/__tests__/fixtures/original-ground-census.cts') as import('../../asset-converter/lib/__tests__/fixtures/original-ground-census.cts').OwnedOriginalGroundCensusFixtures
const writer =
  require('../../asset-converter/dist/src/maps/OriginalRegionWriter.cjs') as typeof import('../../asset-converter/lib/src/maps/OriginalRegionWriter.cjs')
const objects =
  require('@openarcanum/original-formats/maps/OriginalObject') as typeof import('@openarcanum/original-formats/maps/OriginalObject')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {createAuthorityServer} from './server/authority/AuthorityServer';
    export {assertOriginalGroundSources} from './server/authority/OriginalGroundSources';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-server-ground-sources.ts',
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
type FixtureOptions = {
  absent?: boolean
  outsidePose?: boolean
  mutate?: (files: Map<string, Buffer>, descriptor: any) => void
}
async function fixture(t: import('node:test').TestContext, options: FixtureOptions = {}) {
  const root = path.resolve(__dirname, '../../..'),
    directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-ground-sources-')),
    servers: any[] = []
  t.after(async () => {
    for (const server of [...servers].reverse()) await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  const authored = createOriginalGroundCensusFixture()
  const mobileSources = options.outsidePose
    ? authored.options.mobileSources.map(row => {
        if (!row.sourceEntry.endsWith(`${OUTSIDE}.mob`)) return row
        const record = objects.parseOriginalObject(row.bytes, { storage: 'mobile', sourceEntry: row.sourceEntry })
        return {
          sourceEntry: row.sourceEntry,
          bytes: objects.encodeOriginalObject({
            ...record,
            fields: { ...record.fields, LOCATION: { kind: 'int64', high: 72, low: 270 } },
          }),
        }
      })
    : authored.options.mobileSources
  const output = options.outsidePose
    ? writer.prepareOriginalRegion({ ...authored.options, mobileSources, includeGroundCensus: true })
    : authored.output
  const census = output.groundCensus!,
    files = new Map<string, Buffer>()
  for (const [name, bytes] of output.files) files.set(name, Buffer.from(bytes))
  const put = (name: string, value: Uint8Array | object) => {
    const bytes = value instanceof Uint8Array ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    files.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const sourceDirectory = 'OriginalGround/Owned/mobiles'
  const sources = [...authored.bundle.sectorSources, ...mobileSources, ...authored.bundle.prototypeSources].map(
    (row, index) => ({
      ...put(
        row.sourceEntry.endsWith('.mob')
          ? `${sourceDirectory}/${row.sourceEntry.slice(row.sourceEntry.lastIndexOf('/') + 1)}`
          : `OriginalGround/Owned/source/${index}.bin`,
        row.bytes,
      ),
      sourceEntry: row.sourceEntry,
    }),
  )
  const descriptor = {
    format: 'openarcanum-original-ground-sources',
    version: 1,
    maps: [{ mapId: MAP, sourceDirectory, census: put(`${MAP}/OriginalGroundCensus.json`, census), sources }],
  }
  if (!options.absent) put('rules/OriginalGroundSources.json', descriptor)
  // Use the actual authored controlled-PC template and its actual referenced
  // prototype, rather than pretending16086 is a native source prototype.
  for (const name of ['16086.json', 'Prototypes/Pc/900001.json', 'rules/Progression.json'])
    files.set(name, await fs.readFile(path.join(root, 'examples/inventory-workshop/data', name)))
  // The copied actor also explicitly opts into equipment. This independent
  // source map owns no equipment objects, so give it a valid empty catalog;
  // preserve the actual Workshop actor, progression baseline and rule header.
  const equipment = JSON.parse(
    await fs.readFile(path.join(root, 'examples/inventory-workshop/data/rules/Equipment.json'), 'utf8'),
  )
  equipment.items = []
  put('rules/Equipment.json', equipment)
  options.mutate?.(files, descriptor)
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
  return { directory, files, descriptor, census, create }
}

test('real authority startup keeps absent source opt-in optional with no census grant', async t => {
  const f = await fixture(t, { absent: true }),
    server = f.create()
  await server.loadWorld()
  assert.equal(server.groundSources === null, true)
  assert.equal(server.player.id, '0')
  assert.equal(server.player.sourcePath, '16086.json')
  assert.equal(server.player.base.prototype, 900001)
  assert.deepEqual([server.player.base.location.x, server.player.base.location.y], [130, 258])
  assert.equal(/^[a-f0-9]{64}$/.test(server.contentIdentity), true)
})

test('real authority startup binds complete original source proof before ownership and exposes no private census', async t => {
  const f = await fixture(t),
    server = f.create()
  await server.loadWorld()
  api.assertOriginalGroundSources(server.groundSources)
  const proof = server.groundSources.map(MAP),
    manager = server.world.entityManager
  assert.equal(proof.objects.length, 6)
  assert.equal(proof.census.mobiles.length, 4)
  assert.equal(manager.entities.size, 7, 'six real source instances plus the controlled prototype')
  const held = proof.objects.find((row: any) => row.census.sourceEntry.endsWith(`${HELD}.mob`))
  const off = proof.objects.find((row: any) => row.census.sourceEntry.endsWith(`${OFF}.mob`))
  const heldEntity = [...manager.entities.values()].find(
    (entity: any) => entity.sourcePath === held.census.relativePath,
  ) as any
  const offEntity = [...manager.entities.values()].find(
    (entity: any) => entity.sourcePath === off.census.relativePath,
  ) as any
  assert.equal(held.census.nonSpatialInventory, true)
  assert.equal(heldEntity.base.flags.has('Inventory'), true)
  assert.equal(offEntity.base.flags.has('Off'), true)
  assert.equal(
    [...manager.entities.values()].some((entity: any) => entity.sourcePath.includes(OUTSIDE)),
    false,
  )
  assert.equal(server.ownership.items.get(held.census.relativePath)?.entity === heldEntity, true)
  const snapshot = server.getSnapshot({})
  assert.equal(Object.hasOwn(snapshot, 'groundSources'), false)
  assert.equal(Object.hasOwn(snapshot, 'originalGroundSources'), false)
  assert.equal(JSON.stringify(snapshot).includes('projectedDocumentSha256'), false)
  assert.equal(JSON.stringify(snapshot).includes('source-record-census-only'), false)
  assert.equal(Object.hasOwn(server.groundSources, 'query'), false)
})

test('real authority startup independently discovers omitted unselected original MOB suppliers', async t => {
  const f = await fixture(t, {
      mutate(files, descriptor) {
        const map = descriptor.maps[0],
          census = JSON.parse(files.get(map.census.path)!.toString())
        // Delete only the declaration entry, retaining the independently listed
        // raw source. This unselected MOB has no runtime entity to reveal omission.
        census.mobiles = census.mobiles.filter((row: any) => !row.sourceEntry.endsWith(`${OUTSIDE}.mob`))
        const bytes = Buffer.from(JSON.stringify(census))
        files.set(map.census.path, bytes)
        map.census.sha256 = hash(bytes)
        map.sources = map.sources.filter((row: any) => !row.sourceEntry.endsWith(`${OUTSIDE}.mob`))
      },
    }),
    server = f.create()
  await assert.rejects(server.loadWorld(), /complete discovered MOB census differs/)
  assert.equal(server.groundSources === null, true, 'failed admission never installs partial source content')
})

test('real authority startup rejects changed converted source fields and wrong map opt-in', async t => {
  for (const kind of ['field', 'opt-in'] as const) {
    const f = await fixture(t, {
        mutate(files) {
          if (kind === 'field') {
            const authored = createOriginalGroundCensusFixture(),
              source = authored.census.objects.find(row => row.sourceEntry.endsWith(`${HELD}.mob`))!
            const raw = JSON.parse(files.get(source.relativePath)!.toString())
            raw.Item.worth = 99
            files.set(source.relativePath, Buffer.from(JSON.stringify(raw)))
          } else {
            const name = `${MAP}/Map.json`,
              raw = JSON.parse(files.get(name)!.toString())
            raw.originalGroundCensus = 'Other/OriginalGroundCensus.json'
            files.set(name, Buffer.from(JSON.stringify(raw)))
          }
        },
      }),
      server = f.create()
    await assert.rejects(server.loadWorld(), /Original ground (sources|census)/, kind)
    assert.equal(server.groundSources === null, true, kind)
    await server.stop()
  }
})

test('real authority content identity includes unselected native sources with identical loaded object census', async t => {
  const f = await fixture(t),
    first = f.create()
  await first.loadWorld()
  const identity = first.contentIdentity,
    proofIdentity = first.groundSources.identity
  const selected = first.groundSources.map(MAP).objects.map((row: any) => row.census.relativePath)
  await first.stop()
  const g = await fixture(t, { outsidePose: true }),
    second = g.create()
  await second.loadWorld()
  assert.deepEqual(
    second.groundSources.map(MAP).objects.map((row: any) => row.census.relativePath),
    selected,
  )
  assert.equal(second.groundSources.identity !== proofIdentity, true)
  assert.equal(second.contentIdentity !== identity, true, 'real startup identity includes complete source suppliers')
})
