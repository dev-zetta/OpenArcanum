// SPDX-License-Identifier: GPL-3.0-or-later
// Native aggregate admission through real Manager hydration and owned bytes.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalNativeGroundCensusFixture, MAP, OWNER, HELD, OFF, OUTSIDE } =
  require('../../asset-converter/lib/__tests__/fixtures/original-native-ground-census.cts') as import('../../asset-converter/lib/__tests__/fixtures/original-native-ground-census.cts').OwnedOriginalNativeGroundCensusFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalGroundSources'; export * from './server/authority/OriginalObjectLightContent';
    export { default as Manager } from './shared/entity/Manager';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-native-ground-sources.ts',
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
const sourceFault = /Original (native ground census|ground sources|ground census)/i
type Settings = Parameters<typeof createOriginalNativeGroundCensusFixture>[0]
async function fixture(settings: Settings = {}) {
  const authored = createOriginalNativeGroundCensusFixture(settings),
    output = authored.output
  const census: any = structuredClone(authored.census),
    files = new Map<string, Buffer>()
  for (const [name, bytes] of output.files) files.set(name, Buffer.from(bytes))
  const put = (name: string, value: unknown) => {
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
  const censusRef = put(`${MAP}/OriginalGroundCensus.json`, census)
  const descriptor: any = {
    format: 'openarcanum-original-ground-sources',
    version: 2,
    maps: [{ mapId: MAP, census: censusRef, sources }],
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
    const entity = await manager.newEntity(`owned:native:${index}`, JSON.parse(files.get(row.relativePath)!.toString()))
    entity.sourcePath = row.relativePath
    entity.map = map
    world.push({ entity, role: 'source' })
    entities.set(row.relativePath, entity)
  }
  let discoveryCalls = 0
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
    async listFiles(_directory: string, _extension: string) {
      discoveryCalls++
      throw Error('native aggregate admission must not enumerate editor MOB files')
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
    hooks,
    reader,
    rewriteCensus,
    discoveryCalls: () => discoveryCalls,
    load: () => api.loadOriginalGroundSources(descriptor, reader),
  }
}
function pathFor(f: Awaited<ReturnType<typeof fixture>>, guid: string): string {
  const ordinal = f.census.mobileRecords.find((row: any) => row.guid === guid)?.ordinal
  const row = f.census.objects.find((value: any) => value.storage === 'mobile' && value.ordinal === ordinal)
  assert.ok(row, 'owned selected native source exists')
  return row.relativePath
}

test('native source intake hydrates exact Manager state without invoking editor MOB discovery', async () => {
  const f = await fixture(),
    content = await f.load(),
    proof = content.map(MAP)
  api.assertOriginalGroundSources(content)
  assert.equal(f.discoveryCalls(), 0)
  assert.equal(proof.census.version, 2)
  for (const object of proof.objects) {
    const witness = content.prototypeDocument(MAP, object.prototype.prototype),
      path = `Prototypes/${object.prototype.type}/${object.prototype.prototype}.json`
    assert.equal(witness.typeId, object.prototype.typeId)
    assert.deepEqual(witness.converted, { path, sha256: hash(f.files.get(path)!) })
    assert.equal(
      witness.sourceDocumentIdentity,
      f.manager.sourceDocumentIdentity(f.manager.prototypes.get(String(object.prototype.prototype))),
    )
  }
  assert.equal(proof.census.sourceProfile, 'native-mobile-aggregate-v1')
  assert.equal(proof.objects.length, 6)
  assert.equal(proof.census.mobileRecords.length, 4)
  assert.equal(Object.hasOwn(proof.census, 'mobiles'), false)
  const held = proof.objects.find((row: any) => row.census.relativePath === pathFor(f, HELD))
  assert.equal(held.census.nonSpatialInventory, true)
  assert.equal(f.entities.get(pathFor(f, HELD)).base.flags.has('Inventory'), true)
  assert.equal(f.entities.get(pathFor(f, OFF)).base.flags.has('Off'), true)
  assert.equal(proof.census.mobileRecords[0].guid, OUTSIDE)
  assert.equal(
    proof.objects.some((row: any) => row.census.storage === 'mobile' && row.census.ordinal === 0),
    false,
  )
  assert.equal(
    f.world.every(row => f.manager.entities.get(row.entity.id) === row.entity),
    true,
  )
  assert.equal(content.map('Unadmitted travel map'), null)
  assert.equal(Object.hasOwn(content, 'query'), false)
  assert.throws(() => api.assertOriginalGroundSources({ ...content }), /uncaptured/)
})

test('native Food from Generic prototype admits exact hydrated instance families and original numeric identity', async () => {
  const f = await fixture({ foodFromGeneric: true }),
    content = await f.load(),
    name = pathFor(f, HELD)
  const object = content.map(MAP).objects.find((row: any) => row.census.relativePath === name),
    entity = f.entities.get(name)
  assert.equal(object.record.type, 'Food')
  assert.equal(object.prototype.type, 'Generic')
  assert.equal(entity.base.type, 'Food')
  assert.equal(entity.base.prototype, 14001)
  const witness = content.prototypeDocument(MAP, object.prototype.prototype)
  assert.equal(witness.typeId, object.prototype.typeId)
  assert.equal(witness.typeId === object.record.typeId, false)
  assert.equal(witness.converted.path, 'Prototypes/Generic/14001.json')
  const lights = api.captureOriginalObjectLightContent(content),
    owner = lights.owner(name)
  api.assertOriginalObjectLightOwnerSource(owner, entity, f.manager)
  assert.deepEqual(owner.converted.prototype, witness.converted)
  assert.equal(!!entity.food, true)
  assert.equal(!!entity.generic, false)
  assert.equal(entity.base.flags.has('Inventory'), true)
  assert.equal(f.manager.prototypes.get('14001').base.type, 'Generic')
  assert.equal(f.manager.entities.get(entity.id) === entity, true)
  assert.equal(object.effectiveFields.FOOD_PAD_I_2, 18)
  assert.equal(Object.hasOwn(object.effectiveFields, 'GENERIC_USAGE_COUNT_REMAINING'), false)
  assert.equal(f.discoveryCalls(), 0)
})

test('native SEC, aggregate and PRO suppliers are independently hashed before source admission', async () => {
  for (const kind of ['sector', 'aggregate', 'prototype'] as const) {
    const f = await fixture()
    const source = f.sources.find(row =>
      kind === 'aggregate'
        ? row.sourceEntry === f.census.mobileAggregate.sourceEntry
        : row.sourceEntry.endsWith(kind === 'sector' ? '.sec' : '.pro'),
    )!
    const bytes = Buffer.from(f.files.get(source.path)!)
    bytes[0] ^= 1
    f.files.set(source.path, bytes)
    await assert.rejects(f.load(), /supplier hash differs/, kind)
    assert.equal(f.discoveryCalls(), 0)
  }
})

test('native source mapping cannot omit the aggregate or add editor MOB inputs', async () => {
  for (const kind of ['missing-aggregate', 'extra-mob', 'duplicate-aggregate', 'missing-prototype'] as const) {
    const f = await fixture(),
      aggregate = f.sources.find(row => row.sourceEntry === f.census.mobileAggregate.sourceEntry)!
    if (kind === 'missing-aggregate') f.descriptor.maps[0].sources = f.sources.filter(row => row !== aggregate)
    if (kind === 'extra-mob')
      f.sources.push({
        ...f.put('OriginalGround/Owned/unrelated.mob', Buffer.alloc(1)),
        sourceEntry: 'Owned/maps/unrelated.mob',
      })
    if (kind === 'duplicate-aggregate') f.sources.push({ ...aggregate })
    if (kind === 'missing-prototype')
      f.descriptor.maps[0].sources = f.sources.filter(row => !row.sourceEntry.endsWith('/9001.pro'))
    await assert.rejects(f.load(), sourceFault, kind)
    assert.equal(f.discoveryCalls(), 0)
  }
})

test('record metadata cannot omit outside records or substitute aggregate spans, order, type and prototype', async () => {
  for (const kind of ['outside', 'span', 'order', 'type', 'prototype', 'aggregate-header', 'object-ordinal'] as const) {
    const f = await fixture()
    f.rewriteCensus(value => {
      if (kind === 'outside') {
        value.mobileRecords.shift()
        value.mobileAggregate.recordCount--
      }
      if (kind === 'span') value.mobileRecords[0].source.length--
      if (kind === 'order') value.mobileRecords.reverse()
      if (kind === 'type') value.mobileRecords[0].typeId = 9
      if (kind === 'prototype') value.mobileRecords[0].prototypeId = 9001
      if (kind === 'aggregate-header') value.mobileAggregate.header.bytes = '0'.repeat(32)
      if (kind === 'object-ordinal') value.objects.find((row: any) => row.storage === 'mobile').ordinal = 0
    })
    await assert.rejects(f.load(), sourceFault, kind)
    assert.equal(f.discoveryCalls(), 0)
  }
})

test('header, complete stream order and unselected bytes participate in authority content identity', async () => {
  const f = await fixture(),
    baseline = await f.load()
  for (const settings of [{ headerByte: 0x99 }, { order: [HELD, OFF, OUTSIDE, OWNER] }, { outsidePose: true }]) {
    const other = await fixture(settings),
      content = await other.load()
    assert.deepEqual(
      content
        .map(MAP)
        .objects.map((row: any) => row.census.relativePath)
        .sort(),
      baseline
        .map(MAP)
        .objects.map((row: any) => row.census.relativePath)
        .sort(),
    )
    assert.equal(content.identity !== baseline.identity, true)
    assert.equal(other.discoveryCalls(), 0)
  }
})

test('native loaded census rejects omitted held and Off entities and undeclared extra objects', async () => {
  for (const kind of ['held', 'off', 'extra', 'map'] as const) {
    const f = await fixture()
    if (kind === 'held' || kind === 'off') {
      const name = pathFor(f, kind === 'held' ? HELD : OFF),
        at = f.world.findIndex(row => row.entity.sourcePath === name)
      f.world.splice(at, 1)
    } else if (kind === 'extra') {
      const entity = await f.manager.newEntity('extra-native', {
        Base: { prototype: 14001, location: [130, 258], flags: [] },
      })
      entity.sourcePath = `${MAP}/Sector/2/4/Generic/extra.json`
      entity.map = f.map
      f.world.push({ entity, role: 'source' })
    } else f.descriptor.maps[0].mapId = 'Unknown'
    await assert.rejects(f.load(), sourceFault, kind)
  }
})

test('native admission requires exact actual map opt-in and rejects editor-only descriptor fields', async () => {
  for (const kind of ['missing-map', 'missing-optin', 'different-optin', 'sourceDirectory', 'version-one'] as const) {
    const f = await fixture(),
      filename = `${MAP}/Map.json`
    if (kind === 'missing-map') f.files.delete(filename)
    else if (kind === 'sourceDirectory') f.descriptor.maps[0].sourceDirectory = 'OriginalGround/Owned/mobiles'
    else if (kind === 'version-one') f.descriptor.version = 1
    else {
      const raw = JSON.parse(f.files.get(filename)!.toString())
      if (kind === 'missing-optin') delete raw.originalGroundCensus
      else raw.originalGroundCensus = 'Other/OriginalGroundCensus.json'
      f.put(filename, raw)
    }
    await assert.rejects(f.load(), sourceFault, kind)
    assert.equal(f.discoveryCalls(), 0)
  }
})

test('native admission compares hydrated fields and exact source object identities after asynchronous reads', async () => {
  for (const kind of [
    'field',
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
    f.hooks.json = name => {
      if (changed || !name.startsWith('Prototypes/')) return
      changed = true
      const row = f.world[0],
        entity = row.entity
      if (kind === 'field') f.entities.get(pathFor(f, HELD)).item.worth++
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
    assert.equal(changed, true, kind)
  }
})

test('native loaded geometry is checked before and after awaited JSON source resolution', async () => {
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

test('native JSON instance and prototype suppliers remain source-bound', async () => {
  for (const kind of ['instance', 'prototype', 'json-reader'] as const) {
    const f = await fixture()
    if (kind === 'json-reader') f.reader.readJson = async () => ({ forged: true })
    else {
      const name = kind === 'instance' ? pathFor(f, HELD) : f.output.entities.prototypes[0].relativePath
      const raw = JSON.parse(f.files.get(name)!.toString())
      if (kind === 'instance') raw.Item.worth = 99
      else delete raw.Visual.classes.current.type
      f.put(name, raw)
    }
    await assert.rejects(f.load(), sourceFault, kind)
  }
})

test('native reviewed unlisted item state is byte-verified and exactly hydrated', async () => {
  const f = await fixture({ unlisted: true }),
    content = await f.load(),
    proof = content.map(MAP)
  const row = proof.objects.find((value: any) => value.census.relativePath === pathFor(f, HELD))
  assert.equal(row.census.nonSpatialInventory, false)
  assert.equal(row.record.sourceSha256, proof.census.reviewedUnlistedItems[0].sourceSha256)
  assert.deepEqual(row.projectedDocument.Base.location, [130, 260])
  assert.equal(f.entities.get(row.census.relativePath).base.flags.has('Inventory'), true)
  assert.equal(f.discoveryCalls(), 0)
})

test('native descriptor getters and source buffer proxies reject without executing caller traps', async () => {
  for (const kind of ['getter', 'proxy-descriptor', 'proxy-buffer', 'sparse'] as const) {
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
    if (kind === 'proxy-descriptor')
      f.descriptor.maps = new Proxy([], {
        getPrototypeOf() {
          calls++
          throw Error('unreachable proxy trap')
        },
      })
    if (kind === 'sparse') f.descriptor.maps = Array(1)
    if (kind === 'proxy-buffer') {
      const original = f.reader.readBytes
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
    await assert.rejects(f.load(), sourceFault, kind)
    assert.equal(calls, 0, kind)
  }
})
