// SPDX-License-Identifier: GPL-3.0-or-later
// Authored SEC/MOB/PRO bytes and real Manager hydration; no retail assets.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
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
      contents: `export * from './server/authority/OriginalGroundSources'; export * from './server/authority/OriginalObjectLightContent';
    export { default as Manager } from './shared/entity/Manager';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-ground-sources.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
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
const sourceFault = /Original ground (sources|census)/
type Options = { renderSelectors?: boolean; outsidePose?: boolean }
async function fixture(options: Options = {}) {
  const authored = createOriginalGroundCensusFixture()
  const settings = { ...authored.options, includeGroundCensus: true }
  if (options.renderSelectors) {
    const resolve = settings.resolveArt
    settings.resolveArt = (...args) => {
      const supplied = resolve(...args)
      // Renderer-chosen selectors are bound to JSON, independently of native
      // CURRENT_AID/OFFSET facts. This grants neither ordering nor ART parity.
      return { ...supplied, visual: { ...supplied.visual, resourcePath: 'Owned/render-choice', rotation: 7, frame: 8 } }
    }
  }
  if (options.outsidePose)
    settings.mobileSources = settings.mobileSources.map(row => {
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
  const output =
    options.renderSelectors || options.outsidePose ? writer.prepareOriginalRegion(settings) : authored.output
  const census: any = structuredClone(output.groundCensus!),
    files = new Map<string, Buffer>()
  for (const [name, bytes] of output.files) files.set(name, Buffer.from(bytes))
  const put = (name: string, value: unknown) => {
    const bytes = value instanceof Uint8Array ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    files.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const sourceDirectory = 'OriginalGround/Owned/mobiles'
  const mobileSources = settings.mobileSources
  const prototypeSources = authored.bundle.prototypeSources
  const sectorSources = authored.bundle.sectorSources
  const sources = [...sectorSources, ...mobileSources, ...prototypeSources].map((row, index) => ({
    ...put(
      row.sourceEntry.endsWith('.mob')
        ? `${sourceDirectory}/${row.sourceEntry.slice(row.sourceEntry.lastIndexOf('/') + 1)}`
        : `OriginalGround/Owned/source/${index}.bin`,
      row.bytes,
    ),
    sourceEntry: row.sourceEntry,
  }))
  const censusRef = put(`${MAP}/OriginalGroundCensus.json`, census)
  const descriptor: any = {
    format: 'openarcanum-original-ground-sources',
    version: 1,
    maps: [{ mapId: MAP, sourceDirectory, census: censusRef, sources }],
  }
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(name: string) {
          const value = files.get(name)
          return value ? JSON.parse(value.toString()) : null
        },
      },
    })
  for (const row of output.entities.prototypes)
    await manager.loadPrototype(String(row.document.Base.prototype), row.relativePath)
  const region: any = structuredClone(census.loadedSectorRegion)
  const map: any = { id: MAP, entityManager: manager, world: { events } },
    world: any[] = [],
    entities = new Map<string, any>()
  for (const [index, row] of output.entities.entities.entries()) {
    const entity = await manager.newEntity(`owned:ground:${index}`, JSON.parse(files.get(row.relativePath)!.toString()))
    entity.sourcePath = row.relativePath
    entity.map = map
    world.push({ entity, role: 'source' })
    entities.set(row.relativePath, entity)
  }
  const discovered = sources.filter(row => row.path.startsWith(sourceDirectory + '/')).map(row => row.path)
  const hooks: { bytes?: (name: string) => void; json?: (name: string) => void } = {}
  const reader = {
    world: () => world,
    region: (id: string) => (id === MAP ? region : null),
    async readBytes(name: string) {
      const value = files.get(name)
      hooks.bytes?.(name)
      return value
    },
    async readJson(name: string) {
      const value = files.get(name)
      const parsed = value ? JSON.parse(value.toString()) : undefined
      hooks.json?.(name)
      return parsed
    },
    async listFiles(directory: string, extension: string) {
      assert.equal(directory, sourceDirectory)
      assert.equal(extension, '.mob')
      return discovered
    },
  }
  const rewriteCensus = (change: (value: any) => void) => {
    const value = JSON.parse(files.get(censusRef.path)!.toString())
    change(value)
    censusRef.sha256 = put(censusRef.path, value).sha256
  }
  return {
    authored,
    output,
    census,
    files,
    put,
    descriptor,
    sources,
    censusRef,
    manager,
    map,
    world,
    entities,
    region,
    discovered,
    hooks,
    reader,
    rewriteCensus,
    load: () => api.loadOriginalGroundSources(descriptor, reader),
  }
}
function pathFor(f: Awaited<ReturnType<typeof fixture>>, guid: string): string {
  const row = f.census.objects.find((value: any) => value.sourceEntry.endsWith(`${guid}.mob`))
  assert.ok(row, 'owned selected source exists')
  return row.relativePath
}

test('absent ground source opt-in reads no unavailable services', async () => {
  assert.equal(await api.loadOriginalGroundSources(null, undefined), null)
  assert.equal(await api.loadOriginalGroundSources(undefined, undefined), null)
})

test('complete authored source intake hydrates real Manager objects and mints source-only proof', async () => {
  const f = await fixture(),
    content = await f.load(),
    proof = content.map(MAP)
  api.assertOriginalGroundSources(content)
  assert.equal(content.maps.length, 1)
  assert.equal(proof.objects.length, 6)
  assert.equal(proof.census.mobiles.length, 4)
  assert.equal(proof.census.prototypes.length, 3)
  assert.equal(proof.census.ordering, 'source-record-census-only')
  assert.equal(
    proof.objects.some((row: any) => row.census.sourceEntry.endsWith(`${OUTSIDE}.mob`)),
    false,
  )
  const held = proof.objects.find((row: any) => row.census.sourceEntry.endsWith(`${HELD}.mob`))
  assert.equal(held.census.nonSpatialInventory, true)
  assert.equal(held.effectiveFields.FLAGS, 0x1000)
  assert.equal(f.entities.get(held.census.relativePath).base.flags.has('Inventory'), true)
  assert.equal(f.entities.get(pathFor(f, OFF)).base.flags.has('Off'), true)
  assert.equal(
    f.world.every(row => f.manager.entities.get(row.entity.id) === row.entity),
    true,
  )
  assert.equal(content.map('Unadmitted travel map'), null)
  assert.equal(Object.hasOwn(content, 'query'), false, 'source intake grants no spatial query')
  assert.equal(Object.isFrozen(proof.objects[0].effectiveFields), true)
  assert.throws(() => api.assertOriginalGroundSources({ ...content }), /uncaptured/)
})

test('controlled prototype and unrelated travel-map objects are excluded from the declared source census', async () => {
  const f = await fixture(),
    original = f.world[0].entity
  const prototypePath = 'Prototypes/Pc/900001.json'
  f.put(
    prototypePath,
    JSON.parse(
      await fs.readFile(path.resolve(__dirname, '../../../examples/inventory-workshop/data', prototypePath), 'utf8'),
    ),
  )
  await f.manager.loadPrototype('900001', prototypePath)
  const controlled = await f.manager.newEntity('0', { Base: { prototype: 900001, location: [130, 258], flags: [] } })
  controlled.sourcePath = '16086.json'
  controlled.map = f.map
  f.world.push({ entity: controlled, role: 'controlled-prototype' })
  const other = await f.manager.newEntity('other-map', { Base: { prototype: 14001, location: [0, 0], flags: [] } })
  other.sourcePath = 'Other/Generic/source.json'
  other.map = { ...f.map, id: 'Other' }
  f.world.push({ entity: other, role: 'source' })
  const content = await f.load()
  assert.equal(content.map(MAP).objects.length, 6)
  assert.equal(content.map('Other'), null)
  assert.equal(f.manager.entities.get(original.id) === original, true)
})

test('independent discovery rejects omitted held, Off and unselected MOB descriptor entries', async () => {
  for (const guid of [HELD, OFF, OUTSIDE]) {
    const f = await fixture()
    f.rewriteCensus(value => {
      value.mobiles = value.mobiles.filter((row: any) => !row.sourceEntry.endsWith(`${guid}.mob`))
      // Keep the forged declaration internally well-formed, so this reaches
      // independent discovery rather than failing an earlier dangling span.
      value.objects = value.objects.filter((row: any) => !row.sourceEntry.endsWith(`${guid}.mob`))
    })
    f.descriptor.maps[0].sources = f.sources.filter(row => !row.sourceEntry.endsWith(`${guid}.mob`))
    await assert.rejects(f.load(), /complete discovered MOB census differs/, guid)
  }
})

test('runtime census rejects omitted held or Off sources, extra declared-map objects and unknown maps', async () => {
  for (const kind of ['held', 'off', 'extra', 'map'] as const) {
    const f = await fixture()
    if (kind === 'held' || kind === 'off') {
      const name = pathFor(f, kind === 'held' ? HELD : OFF),
        at = f.world.findIndex(row => row.entity.sourcePath === name)
      f.world.splice(at, 1)
    } else if (kind === 'extra') {
      const entity = await f.manager.newEntity('extra', { Base: { prototype: 14001, location: [130, 258], flags: [] } })
      entity.sourcePath = `${MAP}/Sector/2/4/Generic/extra.json`
      entity.map = f.map
      f.world.push({ entity, role: 'source' })
    } else f.descriptor.maps[0].mapId = 'Unknown'
    await assert.rejects(f.load(), sourceFault, kind)
  }
})

test('SEC, MOB and PRO supplier byte hashes are checked independently', async () => {
  for (const extension of ['.sec', '.mob', '.pro']) {
    const f = await fixture(),
      source = f.sources.find(row => row.sourceEntry.endsWith(extension))!
    const bytes = Buffer.from(f.files.get(source.path)!)
    bytes[0] ^= 1
    f.files.set(source.path, bytes)
    await assert.rejects(f.load(), /supplier hash differs/, extension)
  }
})

test('census source names, spans and projected document hashes cannot replace byte identities', async () => {
  for (const kind of ['span', 'name', 'document-hash', 'type', 'ordinal'] as const) {
    const f = await fixture()
    f.rewriteCensus(value => {
      if (kind === 'span') value.objects[0].source.offset++
      if (kind === 'name') value.objects[0].sourceEntry = 'Owned/maps/forged.mob'
      if (kind === 'document-hash') value.objects[0].projectedDocumentSha256 = '0'.repeat(64)
      if (kind === 'type') value.objects[0].type = 'Scenery'
      if (kind === 'ordinal') value.objects.find((row: any) => row.storage === 'static').ordinal++
    })
    await assert.rejects(f.load(), sourceFault, kind)
  }
})

test('actual converted JSON suppliers and required prototype ART projections remain source-bound', async () => {
  for (const kind of ['instance', 'prototype', 'json-read'] as const) {
    const f = await fixture()
    if (kind === 'json-read') f.reader.readJson = async () => ({ forged: true })
    else {
      const name = kind === 'instance' ? f.census.objects[0].relativePath : f.output.entities.prototypes[0].relativePath
      const raw = JSON.parse(f.files.get(name)!.toString())
      if (kind === 'instance') raw.Base.flags = ['Off']
      else delete raw.Visual.classes.current.type
      f.put(name, raw)
    }
    await assert.rejects(f.load(), sourceFault, kind)
  }
})

test('initial and late loaded-region changes reject even with unchanged runtime documents', async () => {
  const f = await fixture()
  f.region.width++
  await assert.rejects(f.load(), /geometry differs/)
  const g = await fixture()
  let changed = false
  g.hooks.json = name => {
    if (!changed && name.startsWith('Prototypes/')) {
      changed = true
      g.region.x++
    }
  }
  await assert.rejects(g.load(), /geometry (differs|changed)/)
})

test('map JSON must explicitly opt into the exact declared census supplier', async () => {
  for (const kind of ['missing', 'different', 'absent-map'] as const) {
    const f = await fixture(),
      filename = `${MAP}/Map.json`
    if (kind === 'absent-map') f.files.delete(filename)
    else {
      const raw = JSON.parse(f.files.get(filename)!.toString())
      if (kind === 'missing') delete raw.originalGroundCensus
      else raw.originalGroundCensus = 'Other/OriginalGroundCensus.json'
      f.put(filename, raw)
    }
    await assert.rejects(f.load(), sourceFault, kind)
  }
})

test('hydrated component values, extra components and source-path aliases reject intake', async () => {
  for (const kind of ['flags', 'field', 'component', 'alias'] as const) {
    const f = await fixture(),
      entity = f.entities.get(pathFor(f, HELD))
    if (kind === 'flags') entity.base.flags.add('Off')
    if (kind === 'field') entity.item.worth++
    if (kind === 'component') entity.components.push(entity.components[0])
    if (kind === 'alias') f.world.push({ entity, role: 'source' })
    await assert.rejects(f.load(), sourceFault, kind)
  }
})

test('awaited intake guards exact registry, entity, base, map, identity and role references', async () => {
  for (const kind of [
    'registry',
    'entity',
    'base',
    'component',
    'constructors',
    'prototype',
    'map',
    'id',
    'role',
    'source-path',
    'added',
  ] as const) {
    const f = await fixture()
    let changed = false
    f.hooks.json = () => {
      if (changed) return
      changed = true
      const row = f.world[0],
        entity = row.entity
      if (kind === 'registry') f.manager.entities = new Map(f.manager.entities)
      if (kind === 'entity') {
        const replacement = Object.create(entity)
        row.entity = replacement
        f.manager.entities.set(entity.id, replacement)
      }
      if (kind === 'base') entity.base = Object.create(entity.base)
      if (kind === 'component') entity.container = Object.create(entity.container)
      if (kind === 'constructors') entity.components = [...entity.components]
      if (kind === 'prototype') {
        const id = String(entity.base.prototype),
          original = f.manager.prototypes.get(id)
        f.manager.prototypes.set(id, Object.create(original))
      }
      if (kind === 'map') entity.map = { ...f.map }
      if (kind === 'id') {
        f.manager.entities.delete(entity.id)
        entity.id = 'renamed'
        f.manager.entities.set(entity.id, entity)
      }
      if (kind === 'role') row.role = 'controlled-prototype'
      if (kind === 'source-path') entity.sourcePath = `${MAP}/Sector/2/4/Container/replaced.json`
      if (kind === 'added') f.world.push({ entity, role: 'source' })
    }
    await assert.rejects(f.load(), sourceFault, kind)
  }
})

test('late source field changes are checked again after asynchronous projection reads', async () => {
  const f = await fixture(),
    entity = f.entities.get(pathFor(f, HELD))
  let changed = false
  f.hooks.json = name => {
    if (!changed && name.startsWith('Prototypes/')) {
      changed = true
      entity.item.worth = 99
    }
  }
  await assert.rejects(f.load(), /loaded source object differs|runtime source fields changed/)
})

test('render selectors remain opaque presentation choices while native ordering facts stay exact', async () => {
  const f = await fixture(),
    g = await fixture({ renderSelectors: true }),
    a = await f.load(),
    b = await g.load()
  const native = b.map(MAP).objects.find((row: any) => row.census.type === 'Container')
  assert.equal(native.effectiveFields.CURRENT_AID, 0x70000000)
  assert.equal(native.effectiveFields.OFFSET_X, 0)
  assert.equal(native.effectiveFields.OFFSET_Y, 0)
  assert.equal(native.projectedDocument.Visual.classes.current.rotation, 7)
  assert.equal(native.projectedDocument.Visual.classes.current.frame, 8)
  assert.equal(native.projectedDocument.Visual.classes.current.resourcePath, 'Owned/render-choice')
  assert.equal(a.identity !== b.identity, true, 'actual chosen JSON suppliers affect source content identity')
})

test('unselected original MOB byte changes alter content identity despite identical selected object paths', async () => {
  const f = await fixture(),
    g = await fixture({ outsidePose: true }),
    a = await f.load(),
    b = await g.load()
  assert.deepEqual(
    a.map(MAP).objects.map((row: any) => row.census.relativePath),
    b.map(MAP).objects.map((row: any) => row.census.relativePath),
  )
  assert.equal(a.identity !== b.identity, true, 'complete native MOB input closure participates in identity')
})

test('strict paths and duplicate source mappings reject before reading external suppliers', async () => {
  for (const kind of [
    'absolute',
    'parent',
    'backslash',
    'colon',
    'map-path',
    'duplicate-source',
    'duplicate-map',
    'unused',
  ] as const) {
    const f = await fixture()
    if (kind === 'absolute') f.sources[0].path = '/outside/source'
    if (kind === 'parent') f.sources[0].path = 'rules/../outside'
    if (kind === 'backslash') f.sources[0].sourceEntry = 'Owned\\source'
    if (kind === 'colon') f.descriptor.maps[0].sourceDirectory = 'C:source'
    if (kind === 'map-path') f.descriptor.maps[0].mapId = 'nested/map'
    if (kind === 'duplicate-source') f.sources.push({ ...f.sources[0] })
    if (kind === 'duplicate-map') f.descriptor.maps.push({ ...f.descriptor.maps[0] })
    if (kind === 'unused')
      f.sources.push({ ...f.put('OriginalGround/unused.bin', Buffer.alloc(1)), sourceEntry: 'Owned/unused.pro' })
    let reads = 0
    f.hooks.bytes = () => {
      reads++
    }
    await assert.rejects(f.load(), sourceFault, kind)
    if (kind !== 'unused') assert.equal(reads, 0, kind)
  }
})

test('declaration getters, proxies, sparse and oversized arrays reject without executing caller traps', async () => {
  for (const kind of ['getter', 'proxy', 'sparse', 'maps-bound', 'sources-bound'] as const) {
    const f = await fixture()
    let calls = 0
    if (kind === 'getter')
      Object.defineProperty(f.sources[0], 'sourceEntry', {
        enumerable: true,
        get() {
          calls++
          return 'forged'
        },
      })
    if (kind === 'proxy')
      f.descriptor.maps = new Proxy([], {
        getPrototypeOf() {
          calls++
          throw Error('unreachable proxy trap')
        },
      })
    if (kind === 'sparse') f.descriptor.maps = Array(1)
    if (kind === 'maps-bound') f.descriptor.maps = Array(33)
    if (kind === 'sources-bound') f.descriptor.maps[0].sources = Array(204097)
    await assert.rejects(f.load(), sourceFault, kind)
    assert.equal(calls, 0, kind)
  }
})

test('complete discovery rejects nested, duplicate and out-of-root MOB paths', async () => {
  for (const kind of ['nested', 'duplicate', 'outside'] as const) {
    const f = await fixture()
    if (kind === 'nested') f.discovered[0] = `${f.descriptor.maps[0].sourceDirectory}/nested/file.mob`
    if (kind === 'duplicate') f.discovered.push(f.discovered[0])
    if (kind === 'outside') f.discovered[0] = 'Other/file.mob'
    await assert.rejects(f.load(), /complete MOB discovery|duplicate discovered MOB/, kind)
  }
})

test('late complete MOB discovery changes reject after source projection JSON awaits', async () => {
  for (const kind of ['added-unselected', 'removed', 'renamed'] as const) {
    const f = await fixture()
    let changed = false
    const outside = f.sources.find(row => row.sourceEntry.endsWith(`${OUTSIDE}.mob`))!
    f.hooks.json = name => {
      if (changed || !name.startsWith('Prototypes/')) return
      changed = true
      if (kind === 'added-unselected') {
        // A valid new native GUID stays outside the loaded region. No loaded
        // object changes, so only fresh independent discovery can reveal it.
        const guid = 'ABCDEFAB-1111-4222-8333-444444444444',
          filename = `${f.descriptor.maps[0].sourceDirectory}/${guid}.mob`
        const oid = Buffer.alloc(24)
        oid.writeInt16LE(2)
        oid.writeUInt32LE(0xabcdefab, 8)
        oid.writeUInt16LE(0x1111, 12)
        oid.writeUInt16LE(0x4222, 14)
        Buffer.from('8333444444444444', 'hex').copy(oid, 16)
        const record = objects.parseOriginalObject(f.files.get(outside.path)!, {
          storage: 'mobile',
          sourceEntry: outside.sourceEntry,
        })
        f.files.set(
          filename,
          objects.encodeOriginalObject({ ...record, serializedId: objects.decodeOriginalObjectId(oid) }),
        )
        f.discovered.push(filename)
      } else if (kind === 'removed') f.discovered.splice(f.discovered.indexOf(outside.path), 1)
      else
        f.discovered[f.discovered.indexOf(outside.path)] =
          `${f.descriptor.maps[0].sourceDirectory}/renamed-unselected.mob`
    }
    await assert.rejects(f.load(), /MOB.*(changed|differs)|discovery.*changed|discovered.*(changed|differs)/, kind)
    assert.equal(changed, true, 'membership changes after the initial discovery and source reads')
  }
})

test('source buffer proxies and invalid or missing JSON suppliers cannot enter proof', async () => {
  for (const kind of ['proxy', 'missing', 'json'] as const) {
    const f = await fixture()
    let calls = 0
    if (kind === 'proxy') {
      const original = f.reader.readBytes
      // Async return assimilation reads then before the loader receives the
      // value. Only other observations would indicate a loader boundary leak.
      f.reader.readBytes = async name =>
        name === f.censusRef.path
          ? new Proxy(Buffer.alloc(0), {
              get(_target, key) {
                if (key === 'then') return undefined
                calls++
                throw Error('unreachable buffer trap')
              },
            })
          : original(name)
    }
    if (kind === 'missing') f.files.delete(f.censusRef.path)
    if (kind === 'json') f.censusRef.sha256 = f.put(f.censusRef.path, Buffer.from('{broken')).sha256
    await assert.rejects(f.load(), sourceFault, kind)
    assert.equal(calls, 0, kind)
  }
})

test('converted PRO witnesses retain exact input bytes and loader identities on their genuine source receiver', async () => {
  const f = await fixture(),
    content = await f.load(),
    proof = content.map(MAP),
    ids = [...new Set(proof.objects.map((row: any) => row.prototype.prototype))]
  for (const id of ids) {
    const source = proof.objects.find((row: any) => row.prototype.prototype === id),
      path = `Prototypes/${source.prototype.type}/${id}.json`,
      witness = content.prototypeDocument(MAP, id)
    assert.deepEqual(Object.keys(witness).sort(), ['converted', 'prototypeId', 'sourceDocumentIdentity', 'typeId'])
    assert.deepEqual(witness.converted, { path, sha256: hash(f.files.get(path)!) })
    assert.equal(witness.prototypeId, id)
    assert.equal(witness.typeId, source.prototype.typeId)
    assert.equal(witness.sourceDocumentIdentity, f.manager.sourceDocumentIdentity(f.manager.prototypes.get(String(id))))
    assert.equal(Object.isFrozen(witness) && Object.isFrozen(witness.converted), true)
    assert.equal(content.prototypeDocument(MAP, id) === witness, true, 'shared-PRO actors reuse one compact witness')
  }
  assert.equal(content.prototypeDocument('Other', 14001), null)
  assert.equal(content.prototypeDocument(MAP, 999999), null)
  assert.throws(() => ({ ...content }).prototypeDocument(MAP, 14001), /genuine source receiver/)
  const other = await fixture(),
    foreign = await other.load()
  assert.throws(() => content.prototypeDocument.call(foreign, MAP, 14001), /genuine source receiver/)
})

test('captured ground-source light owners authenticate actual source and canonical PRO loader documents', async () => {
  const f = await fixture(),
    sources = await f.load(),
    content = api.captureOriginalObjectLightContent(sources),
    name = pathFor(f, HELD),
    actor = f.entities.get(name),
    owner = content.owner(name)
  assert.equal(owner.join, 'verified-ground-source')
  assert.deepEqual(owner.converted.prototype, sources.prototypeDocument(MAP, actor.base.prototype).converted)
  api.assertOriginalObjectLightOwnerSource(owner, actor, f.manager)
  assert.throws(
    () => api.assertOriginalObjectLightOwnerSource({ ...owner }, actor, f.manager),
    /genuine converted owner/,
  )
  const before = [actor.base.offset.x, actor.base.offset.y],
    prototype = f.manager.prototypes.get(String(actor.base.prototype)),
    path = `Prototypes/${prototype.base.type}/${actor.base.prototype}.json`,
    changed = JSON.parse(f.files.get(path)!.toString())
  changed.Base.offset = [before[0] + 37, before[1] + 11]
  const alternate = `Prototypes/${prototype.base.type}/${actor.base.prototype}-alternate.json`
  f.put(alternate, changed)
  f.manager.prototypes.delete(String(actor.base.prototype))
  await f.manager.loadPrototype(String(actor.base.prototype), alternate)
  assert.deepEqual([actor.base.offset.x, actor.base.offset.y], before, 'instance-owned source pose stays the same')
  assert.throws(
    () => api.assertOriginalObjectLightOwnerSource(owner, actor, f.manager),
    /owner\/PRO loader source differs/,
  )
  f.manager.prototypes.set(String(actor.base.prototype), prototype)
})

test('exact converted PRO byte and structural identities both participate without replacing native source proof', async () => {
  const f = await fixture(),
    first = await f.load(),
    id = first.map(MAP).objects[0].prototype.prototype,
    witness = first.prototypeDocument(MAP, id),
    path = witness.converted.path,
    original = JSON.parse(f.files.get(path)!.toString())
  f.files.set(path, Buffer.concat([f.files.get(path)!, Buffer.from('\n')]))
  const spaced = await f.load(),
    next = spaced.prototypeDocument(MAP, id)
  assert.equal(next.converted.sha256 === witness.converted.sha256, false)
  assert.equal(next.sourceDocumentIdentity, witness.sourceDocumentIdentity)
  assert.equal(spaced.map(MAP).identity, first.map(MAP).identity, 'raw source/census proof is unchanged')
  assert.equal(spaced.identity === first.identity, false, 'complete Sources identity includes exact converted bytes')
  const source = first.map(MAP).objects.find((row: any) => row.prototype.prototype === id),
    actor = f.entities.get(source.census.relativePath)
  api.assertOriginalObjectLightOwnerSource(
    api.captureOriginalObjectLightContent(spaced).owner(actor.sourcePath),
    actor,
    f.manager,
  )
  original.Base.offset = [121, -49]
  f.put(path, original)
  const altered = await f.load(),
    last = altered.prototypeDocument(MAP, id)
  assert.equal(last.sourceDocumentIdentity === witness.sourceDocumentIdentity, false)
  assert.throws(
    () =>
      api.assertOriginalObjectLightOwnerSource(
        api.captureOriginalObjectLightContent(altered).owner(actor.sourcePath),
        actor,
        f.manager,
      ),
    /owner\/PRO loader source differs/,
  )
})

test('converted PRO witness rejects wrong canonical Base type or prototype before source admission', async () => {
  for (const mode of ['type', 'prototype'] as const) {
    const f = await fixture(),
      actor = f.entities.get(pathFor(f, HELD)),
      path = 'Prototypes/Generic/14001.json',
      document = JSON.parse(f.files.get(path)!.toString())
    assert.equal(actor.base.type, 'Generic')
    assert.equal(actor.base.prototype, 14001)
    if (mode === 'type') document.Base.type = 'Npc'
    else document.Base.prototype = 14002
    f.put(path, document)
    await assert.rejects(f.load(), /converted PRO Base differs from native canonical type\/id/)
    assert.equal(actor.base.type, 'Generic', 'instance-owned correct type cannot authenticate wrong canonical JSON')
    assert.equal(actor.base.prototype, 14001)
  }
})
