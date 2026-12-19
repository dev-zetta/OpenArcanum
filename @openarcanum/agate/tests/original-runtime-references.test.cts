// SPDX-License-Identifier: GPL-3.0-or-later
// Owned binary sources and real AuthorityServer allocations. The runtime
// registry has an explicit source scope and modern seed; no native loader trace
// equivalence or current mutable inventory state is inferred from this fixture.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const native =
  require('../../asset-converter/lib/__tests__/fixtures/original-native-ground-census.cts') as import('../../asset-converter/lib/__tests__/fixtures/original-native-ground-census.cts').OwnedOriginalNativeGroundCensusFixtures
const editor =
  require('../../asset-converter/lib/__tests__/fixtures/original-ground-census.cts') as import('../../asset-converter/lib/__tests__/fixtures/original-ground-census.cts').OwnedOriginalGroundCensusFixtures
const overlay =
  require('./fixtures/original-overlay-ground-sources.cts') as import('./fixtures/original-overlay-ground-sources.cts').OwnedOriginalOverlayGroundSourcesFixtures
const objects =
  require('../../asset-converter/dist/src/maps/OriginalObject.cjs') as typeof import('../../asset-converter/lib/src/maps/OriginalObject.cjs')
const writer =
  require('../../asset-converter/dist/src/maps/OriginalRegionWriter.cjs') as typeof import('../../asset-converter/lib/src/maps/OriginalRegionWriter.cjs')
const { MAP, HELD, OWNER, OFF, OUTSIDE } = native
let api: any
// WeakRef keeps dereferenced allocations alive until the end of a JS job.
// Give each independent world test a real job boundary, rather than retaining
// all temporary worlds through one continuous chain of resolved promises.
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalRuntimeReferences'; export * from './server/authority/OriginalGroundReferences';
    export * from './server/authority/OriginalGroundSources'; export * from './server/authority/OriginalGroundOwnership';
    export {default as Manager} from './shared/entity/Manager'; export {default as Entity} from './shared/entity/Entity'; export {createAuthorityServer, CHECKPOINT_SCHEMA_VERSION} from './server/authority/AuthorityServer';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-runtime-references.ts',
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
type Source = { sourceEntry: string; bytes: Uint8Array }
type Authored = { options: any; output: any; census: any; sources: Source[] }
function authored(version: 1 | 2 | 3, settings: any = {}): Authored {
  if (version === 1) {
    const f = editor.createOriginalGroundCensusFixture()
    return { ...f, sources: [...f.bundle.sectorSources, ...f.bundle.mobileSources, ...f.bundle.prototypeSources] }
  }
  if (version === 2) {
    const f = native.createOriginalNativeGroundCensusFixture(settings)
    return { ...f, sources: [...f.bundle.sectorSources, f.bundle.aggregateSource, ...f.bundle.prototypeSources] }
  }
  return overlay.createOriginalOverlayGroundSourcesFixture(settings)
}
function oid(kind: 'null' | 'blocked' | 'prototype' | 'guid', value?: string | number) {
  const bytes = Buffer.alloc(24)
  bytes.writeInt16LE(kind === 'null' ? 0 : kind === 'blocked' ? -1 : kind === 'prototype' ? 1 : 2)
  if (kind === 'prototype') bytes.writeUInt32LE(value as number, 8)
  if (kind === 'guid') {
    const [a, b, c, d, e] = (value as string).split('-')
    bytes.writeUInt32LE(parseInt(a, 16), 8)
    bytes.writeUInt16LE(parseInt(b, 16), 12)
    bytes.writeUInt16LE(parseInt(c, 16), 14)
    Buffer.from(d + e, 'hex').copy(bytes, 16)
  }
  return objects.decodeOriginalObjectId(bytes)
}
let fixtureOrdinal = 0
async function fixture(version: 1 | 2 | 3 = 2, settings: any = {}, custom?: Authored) {
  const source = custom ?? authored(version, settings),
    files = new Map<string, Buffer>(),
    events = new EventEmitter()
  for (const [name, bytes] of source.output.files) files.set(name, Buffer.from(bytes))
  const put = (name: string, value: unknown) => {
    const bytes = value instanceof Uint8Array ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    files.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const directory = 'OriginalGround/Owned/references',
    sources = source.sources.map((row, index) => ({
      ...put(
        version === 1 && row.sourceEntry.endsWith('.mob')
          ? `${directory}/${row.sourceEntry.split('/').at(-1)}`
          : `${directory}/${index}.bin`,
        row.bytes,
      ),
      sourceEntry: row.sourceEntry,
    }))
  const descriptor = {
    format: 'openarcanum-original-ground-sources',
    version,
    maps: [
      {
        mapId: MAP,
        ...(version === 1 ? { sourceDirectory: directory } : {}),
        census: put(`${MAP}/OriginalGroundCensus.json`, source.census),
        sources,
      },
    ],
  }
  const manager = new api.Manager({
    options: { headless: true },
    events,
    assetLoader: {
      async loadJsonFile(name: string) {
        const bytes = files.get(name)
        return bytes ? JSON.parse(bytes.toString()) : null
      },
    },
  })
  for (const row of source.output.entities.prototypes)
    await manager.loadPrototype(String(row.document.Base.prototype), row.relativePath)
  const map: any = { id: MAP, entityManager: manager, world: { events }, engine: { events } },
    entries: { entity: any; role: 'source' }[] = []
  const prefix = 'reference:' + ++fixtureOrdinal + ':'
  for (const [index, row] of source.output.entities.entities.entries()) {
    const entity = await manager.newEntity(prefix + index, JSON.parse(files.get(row.relativePath)!.toString()))
    entity.sourcePath = row.relativePath
    entity.map = map
    entries.push({ entity, role: 'source' })
  }
  const content = await api.loadOriginalGroundSources(descriptor, {
    world: () => entries,
    region: (id: string) => (id === MAP ? source.census.loadedSectorRegion : null),
    async readBytes(name: string) {
      return files.get(name)
    },
    async readJson(name: string) {
      const bytes = files.get(name)
      return bytes ? JSON.parse(bytes.toString()) : undefined
    },
    async listFiles() {
      return sources.filter(row => row.path.endsWith('.mob')).map(row => row.path)
    },
  })
  const entities = () => entries.map(row => row.entity),
    byGuid = (guid: string) => entries.find(row => row.entity.sourcePath.endsWith('/' + guid + '.json'))!.entity
  return {
    source,
    files,
    put,
    descriptor,
    manager,
    map,
    entries,
    content,
    entities,
    byGuid,
    capture: () => api.captureOriginalGroundReferences(content, manager, entities()),
  }
}

function capture(f: any) {
  const baseline = f.capture()
  return { baseline, runtime: api.captureOriginalRuntimeReferences(f.content, baseline, f.manager, f.entities()) }
}
const rawGuid = (guid: string) => Buffer.from(oid('guid', guid).raw, 'hex')
test('source-scoped runtime registration resolves source-only objects and required prototypes without fabricating ECS allocations', async () => {
  const f = await fixture(),
    { baseline, runtime } = capture(f),
    before = f.manager.entities.size
  assert.equal(runtime.profile, 'scoped-runtime-references-v1')
  assert.equal(runtime.version, 1)
  assert.equal(runtime.summary.initialGeneration, 1)
  assert.equal(runtime.summary.fullNativeBootstrap, false)
  assert.equal(runtime.summary.completePrototypeUniverse, false)
  assert.equal(runtime.summary.activeMobiles, 4)
  assert.equal(runtime.summary.selectedStatics, 3)
  assert.equal(runtime.summary.selectedBindings, 6)
  assert.equal(runtime.summary.sourceOnlyTargets, 1)
  assert.equal(runtime.maps[0].prototypeUniverse, 'source-required-only')
  const sourceOnly = runtime.lookup(MAP, rawGuid(OUTSIDE))
  assert.equal(sourceOnly.target.sourcePath, null)
  assert.equal(sourceOnly.target.selected, false)
  assert.equal(sourceOnly.target.baselineTarget.guid, OUTSIDE)
  assert.equal(sourceOnly.handle.low & 7, 2)
  assert.equal(
    f.entities().some(entity => entity.sourcePath.includes(OUTSIDE)),
    false,
  )
  const prototype = f.content.map(MAP).prototypeRecords[0],
    found = runtime.lookup(MAP, Buffer.from(prototype.serializedId.raw, 'hex'))
  assert.equal(found.target.kind, 'prototype')
  assert.equal(found.target.prototypeId, prototype.prototype)
  assert.equal(found.target.selected, false)
  assert.equal(found.target.baselineTarget, null)
  assert.equal(f.manager.entities.size, before, 'source-only/prototype registrations add no ECS entities')
  assert.equal(
    baseline.scalar(f.byGuid(HELD).sourcePath, 88).rawId.kind,
    'guid',
    'runtime registration preserves immutable source bytes',
  )
  for (const value of [
    runtime,
    runtime.summary,
    runtime.maps,
    runtime.maps[0],
    sourceOnly,
    sourceOnly.handle,
    sourceOnly.target,
    sourceOnly.target.source,
  ])
    assert.equal(Object.isFrozen(value), true)
  runtime.dispose()
  baseline.dispose()
})
test('a forward inventory reference and padded parent ID resolve after all initial source allocations register', async () => {
  const f = await fixture(),
    { baseline, runtime } = capture(f),
    owner = f.byGuid(OWNER),
    held = f.byGuid(HELD)
  const records = f.content.map(MAP).mobileAggregate.objects
  assert.equal(
    records.findIndex((row: any) => row.serializedId.id === OWNER) <
      records.findIndex((row: any) => row.serializedId.id === HELD),
    true,
  )
  const inventory = baseline.array(owner.sourcePath, 60),
    parent = baseline.scalar(held.sourcePath, 88)
  assert.equal(inventory[0].slot, 7)
  assert.equal(runtime.lookup(MAP, Buffer.from(inventory[0].rawId.raw, 'hex')).target.sourcePath, held.sourcePath)
  assert.equal(runtime.lookup(MAP, Buffer.from(parent.rawId.raw, 'hex')).target.sourcePath, owner.sourcePath)
  assert.deepEqual(
    runtime.lookup(MAP, rawGuid(OWNER)).handle,
    runtime.lookup(MAP, Buffer.from(parent.rawId.raw, 'hex')).handle,
  )
  for (const entity of f.entities()) {
    assert.equal(runtime.isBound(entity), true)
    runtime.assertProjected(entity)
  }
  assert.equal(
    api.captureOriginalGroundOwnership(f.content, f.manager, f.entities(), baseline, runtime).reviewedUnlistedItems
      .length,
    0,
  )
  runtime.dispose()
  baseline.dispose()
})
test('cache-only scope rejects implicit positional/direct-handle fallback and foreign map access', async () => {
  const f = await fixture(),
    { baseline, runtime } = capture(f),
    held = runtime.lookup(MAP, rawGuid(HELD))
  const nullId = Buffer.alloc(24),
    blocked = Buffer.alloc(24),
    position = Buffer.alloc(24),
    handle = Buffer.alloc(24)
  blocked.writeInt16LE(-1)
  position.writeInt16LE(3)
  handle.writeInt16LE(-2)
  handle.writeUInt32LE(held.handle.low, 8)
  handle.writeUInt32LE(held.handle.high, 12)
  for (const raw of [nullId, blocked, position, handle, rawGuid('AAAAAAAA-1234-4567-89AB-ABCDEF012345')])
    assert.equal(runtime.lookup(MAP, raw), null)
  assert.throws(() => runtime.lookup('foreign', rawGuid(HELD)), /outside admitted/)
  assert.throws(() => runtime.lookup(MAP, new Proxy(rawGuid(HELD), {})), /nonproxy/)
  assert.throws(() => runtime.lookup(MAP, Buffer.alloc(23)), /24 bytes/)
  runtime.dispose()
  baseline.dispose()
})
test('partial editor scope stays partial and v3 replacement binds only its active source epoch', async () => {
  const partial = await fixture(1),
    first = capture(partial)
  assert.equal(first.runtime.summary.completeMobileUniverse, false)
  assert.equal(first.runtime.lookup(MAP, rawGuid(OUTSIDE)), null)
  first.runtime.dispose()
  first.baseline.dispose()
  const f = await fixture(3, { mode: 'empty', lifecycle: 'replace-off' }),
    { baseline, runtime } = capture(f)
  assert.equal(runtime.summary.retiredSourceAllocations, 1)
  assert.equal(runtime.retiredTargets[0].epoch, 0)
  assert.equal(runtime.retiredTargets[0].active, false)
  const active = runtime.lookup(MAP, rawGuid(OFF))
  assert.equal(active.target.baselineTarget.epoch, 1)
  assert.equal(active.target.baselineTarget.active, true)
  runtime.assertProjected(f.byGuid(OFF))
  runtime.dispose()
  baseline.dispose()
})
test('world brands and deterministic initial identities do not depend on arbitrary ECS runtime IDs', async () => {
  const f = await fixture(),
    other = await fixture(),
    a = capture(f),
    b = capture(other)
  assert.equal(f.byGuid(HELD).id !== other.byGuid(HELD).id, true)
  assert.equal(a.runtime.identity, b.runtime.identity)
  assert.deepEqual(a.runtime.lookup(MAP, rawGuid(HELD)).handle, b.runtime.lookup(MAP, rawGuid(HELD)).handle)
  assert.throws(
    () => api.assertOriginalRuntimeReferences({ ...a.runtime }, f.content, a.baseline, f.manager),
    /unminted/,
  )
  assert.throws(
    () => api.assertOriginalRuntimeReferences(a.runtime, other.content, b.baseline, other.manager),
    /foreign|unminted/,
  )
  assert.throws(
    () => api.captureOriginalGroundOwnership(other.content, other.manager, other.entities(), b.baseline, a.runtime),
    /foreign|unminted/,
  )
  assert.equal(a.runtime.isBound(other.byGuid(HELD)), false)
  a.runtime.dispose()
  b.runtime.dispose()
  a.baseline.dispose()
  b.baseline.dispose()
})
test('source lifetime validity permits current parent/pose changes but rejects released pooled allocations', async () => {
  const f = await fixture(),
    { baseline, runtime } = capture(f),
    held = f.byGuid(HELD),
    owner = f.byGuid(OWNER),
    id = held.id,
    sourcePath = held.sourcePath
  const raw = JSON.parse(f.files.get(sourcePath)!.toString())
  held.item.parent = null
  owner.container.inventory = []
  assert.equal(runtime.isBound(held), true)
  assert.equal(runtime.lookup(MAP, rawGuid(HELD)).target.sourcePath, sourcePath)
  assert.throws(() => runtime.assertProjected(held), /changed|contradicts/)
  f.manager.removeEntity(held)
  assert.equal(runtime.isBound(held), false)
  assert.equal(runtime.lookup(MAP, rawGuid(HELD)), null)
  const replacement = await f.manager.newEntity(id, raw)
  replacement.sourcePath = sourcePath
  replacement.map = f.map
  assert.equal(replacement === held, true)
  assert.equal(runtime.isBound(replacement), false)
  assert.equal(runtime.lookup(MAP, rawGuid(HELD)), null)
  runtime.dispose()
  assert.equal(runtime.isBound(owner), false)
  assert.throws(() => runtime.lookup(MAP, rawGuid(OWNER)), /disposed/)
  baseline.dispose()
})
test('disposing a runtime registry invalidates its inventory reviews while baseline metadata remains separate', async () => {
  const f = await fixture(2, { unlisted: true }),
    { baseline, runtime } = capture(f)
  const ownership = api.captureOriginalGroundOwnership(f.content, f.manager, f.entities(), baseline, runtime),
    review = ownership.reviewedUnlistedItems[0]
  assert.equal(review.review(), true)
  const identity = baseline.identity
  runtime.dispose()
  runtime.dispose()
  assert.equal(review.review(), false)
  assert.equal(baseline.identity, identity)
  assert.equal(baseline.scalar(f.byGuid(HELD).sourcePath, 88).target.sourcePath, f.byGuid(OWNER).sourcePath)
  assert.throws(() => runtime.assertBindings(f.content, f.manager, f.entities()), /disposed/)
  assert.throws(() => runtime.assertProjected(f.byGuid(HELD)), /disposed/)
  assert.throws(() => api.assertOriginalRuntimeReferences(runtime, f.content, baseline, f.manager), /unminted/)
  baseline.dispose()
})
test('AuthorityServer owns initial runtime registrations through checkpoint restore and releases them at stop', async t => {
  const root = path.resolve(__dirname, '../../..'),
    directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-runtime-references-')),
    f = await fixture(3, { mode: 'empty' }),
    servers: any[] = []
  t.after(async () => {
    for (const server of servers) await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  for (const name of ['16086.json', 'Prototypes/Pc/900001.json', 'rules/Progression.json'])
    f.files.set(name, await fs.readFile(path.join(root, 'examples/inventory-workshop/data', name)))
  const equipment = JSON.parse(
    await fs.readFile(path.join(root, 'examples/inventory-workshop/data/rules/Equipment.json'), 'utf8'),
  )
  equipment.items = []
  f.put('rules/Equipment.json', equipment)
  f.put('rules/OriginalGroundSources.json', f.descriptor)
  for (const [name, bytes] of f.files) {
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
  const first = create()
  await first.loadWorld()
  const runtime = Reflect.get(first, 'runtimeReferences'),
    identity = first.contentIdentity
  assert.equal(runtime.profile, 'scoped-runtime-references-v1')
  assert.equal(runtime.summary.activeMobiles, 4)
  const source = [...first.world.entityManager.entities.values()].find((entity: any) =>
    entity.sourcePath.endsWith('/' + HELD + '.json'),
  ) as any
  assert.equal(runtime.isBound(source), true)
  assert.equal(runtime.isBound(first.player), false, 'development actor is not an original-source allocation')
  const saved = first.createCheckpoint()
  assert.equal(saved.version, api.CHECKPOINT_SCHEMA_VERSION)
  assert.equal(Object.hasOwn(saved, 'runtimeReferences'), false)
  first.applyCheckpoint(first.validateCheckpoint(saved))
  assert.equal(runtime.isBound(source), true)
  assert.equal(first.contentIdentity, identity)
  assert.equal(JSON.stringify(first.getSnapshot({})).includes('scoped-runtime-references-v1'), false)
  await first.stop()
  assert.equal(Reflect.get(first, 'runtimeReferences'), null)
  assert.equal(runtime.isBound(source), false)
  assert.throws(() => runtime.lookup(MAP, rawGuid(HELD)), /disposed/)
  const fresh = create()
  await fresh.loadWorld()
  assert.equal(fresh.contentIdentity, identity)
  fresh.applyCheckpoint(fresh.validateCheckpoint(saved))
  assert.equal(Reflect.get(fresh, 'runtimeReferences').identity, runtime.identity)
  await fresh.stop()
})
