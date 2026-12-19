// SPDX-License-Identifier: GPL-3.0-or-later
// Owned original bytes + real Manager/AuthorityServer allocations. These tests
// establish baseline source bindings, not native pool slots or cache timing.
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
      contents: `export * from './server/authority/OriginalGroundReferences';
    export * from './server/authority/OriginalGroundSources'; export * from './server/authority/OriginalGroundOwnership';
    export {default as Manager} from './shared/entity/Manager'; export {default as Entity} from './shared/entity/Entity'; export {createAuthorityServer, CHECKPOINT_SCHEMA_VERSION} from './server/authority/AuthorityServer';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-ground-references.ts',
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
// An unprojected native h70 edge lets the test distinguish the complete source
// universe from the intentionally smaller hydrated ECS selection.
function scenery(version: 1 | 2, reference: any, inherit = false): Authored {
  const f = authored(version),
    schema = objects.ORIGINAL_OBJECT_SCHEMAS[3],
    prototype = 4001
  const encode = (storage: 'prototype' | 'static', fields: Record<string, any>) => {
    const all: Record<string, any> = {}
    if (storage === 'prototype')
      for (const section of schema.sections)
        for (const field of section.fields) all[field.name] = field.storage === 'i' ? 0 : null
    Object.assign(all, fields)
    const sections = schema.sections.map(section => {
      const mask = Array.from({ length: Math.ceil(section.fields.length / 32) }, () => 0)
      section.fields.forEach((field, bit) => {
        if (Object.hasOwn(all, field.name)) mask[bit >>> 5] = (mask[bit >>> 5] | (1 << (bit & 31))) >>> 0
      })
      return { name: section.name, mask, source: { offset: 0, length: 0 } }
    })
    return objects.encodeOriginalObject({
      format: 'openarcanum-original-object',
      storage,
      version: 119,
      sourceEntry: 'Owned/proto/scenery.pro',
      sourceSha256: '',
      source: { offset: 0, length: 0 },
      prototype,
      type: schema.name,
      typeId: 3,
      prototypeId: oid(storage === 'prototype' ? 'blocked' : 'prototype', prototype),
      serializedId: oid(storage === 'prototype' ? 'prototype' : 'null', prototype),
      fieldCount: storage === 'prototype' ? null : Object.keys(all).length,
      sections,
      fields: all,
      fieldSpans: {},
    })
  }
  const pro: Source = {
    sourceEntry: 'Owned/proto/scenery.pro',
    bytes: encode('prototype', { CURRENT_AID: 0x20000000, ...(inherit ? { SCENERY_WHOS_IN_ME: reference } : {}) }),
  }
  const source = f.options.sectorSources[0],
    old = Buffer.from(source.bytes),
    record = encode('static', {
      LOCATION: { kind: 'int64', high: 1, low: 2 },
      ...(!inherit && reference !== undefined ? { SCENERY_WHOS_IN_ME: reference } : {}),
    })
  const footer = Buffer.alloc(4)
  footer.writeUInt32LE(old.readUInt32LE(old.length - 4) + 1)
  const sector = { ...source, bytes: Buffer.concat([old.subarray(0, -4), record, footer]) }
  const prototypes = new Map(f.options.prototypes)
  prototypes.set(prototype, objects.parseOriginalPrototype(pro.bytes, pro.sourceEntry))
  const options = {
    ...f.options,
    prototypes,
    sectorSources: [sector],
    resolveArt: (rawId: number) =>
      rawId === 0x20000000
        ? {
            sourceEntry: 'art/owned/scenery.ART',
            resourcePath: 'Original/owned/scenery',
            visual: {
              type: 'Scenery',
              artIdentityVersion: 1,
              resourcePath: 'Original/owned/scenery',
              rawId,
              stage: 'North',
              frame: 0,
            },
            provenance: { owned: true },
          }
        : f.options.resolveArt(rawId),
  }
  const output =
    version === 1
      ? writer.prepareOriginalRegion({ ...options, includeGroundCensus: true })
      : writer.prepareOriginalNativeAggregateRegion(options)
  return {
    options,
    output,
    census: output.groundCensus!,
    sources: f.sources.map(row => (row.sourceEntry === source.sourceEntry ? sector : row)).concat(pro),
  }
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

test('v2 binds all source mobiles while selected ECS omits a real source-only target', async () => {
  const f = await fixture(),
    cap = f.capture()
  assert.deepEqual(cap.summary, {
    maps: 1,
    sourceAllocations: 4,
    activeAllocations: 4,
    retiredAllocations: 0,
    selectedBindings: 6,
    staticTargets: 3,
    sourceOnlyTargets: 1,
    referenceEdges: 2,
    outsideAdmittedScope: 0,
    unresolved: 0,
    unsupported: 0,
  })
  assert.equal(cap.maps[0].sourceVersion, 2)
  assert.equal(cap.maps[0].completeMobileUniverse, true)
  const target = cap.targets.find((row: any) => row.guid === OUTSIDE)
  assert.equal(target.active, true)
  assert.equal(target.sourcePath, null)
  assert.equal(
    f.entities().some(entity => entity.sourcePath.includes(OUTSIDE)),
    false,
  )
  for (const entity of f.entities()) cap.assertProjected(entity)
  assert.equal(
    api.captureOriginalGroundOwnership(f.content, f.manager, f.entities(), cap).reviewedUnlistedItems.length,
    0,
  )
})
test('original padded ObjectIDs and sparse slot7 bind reciprocal parent and inventory without byte rewriting', async () => {
  const f = await fixture(),
    cap = f.capture(),
    held = f.byGuid(HELD),
    owner = f.byGuid(OWNER),
    proof = f.content.map(MAP)
  const before = proof.mobileAggregate.sourceSha256,
    parent = cap.scalar(held.sourcePath, 88),
    inventory = cap.array(owner.sourcePath, 60)
  assert.equal(parent.target.sourcePath, owner.sourcePath)
  assert.equal(inventory[0].target.sourcePath, held.sourcePath)
  assert.equal(inventory[0].slot, 7)
  assert.equal(parent.rawId.raw.slice(4, 16), '63'.repeat(6))
  assert.equal(inventory[0].rawId.raw.slice(4, 16), '74'.repeat(6))
  assert.equal(parent.rawId.kind, 'guid')
  assert.equal(inventory[0].rawId.kind, 'guid')
  assert.equal(proof.mobileAggregate.sourceSha256, before)
  assert.equal(Object.isFrozen(cap), true)
  assert.equal(Object.isFrozen(cap.summary), true)
  assert.equal(Object.isFrozen(parent.rawId), true)
  assert.equal(Object.isFrozen(inventory[0]), true)
})
test('static null pointers keep inventory omitted and preserve the canonical null item parent through binding', async () => {
  const f = await fixture(),
    proof = f.content.map(MAP)
  const ownerSource = proof.objects.find(
      (row: any) => row.record.storage === 'static' && row.census.type === 'Container',
    ),
    itemSource = proof.objects.find((row: any) => row.record.storage === 'static' && row.census.type === 'Generic')
  const owner = f.entities().find(entity => entity.sourcePath === ownerSource.census.relativePath),
    item = f.entities().find(entity => entity.sourcePath === itemSource.census.relativePath)
  assert.equal(Object.hasOwn(ownerSource.projectedDocument.Container, 'inventory'), false)
  assert.equal(owner.container.inventory, undefined)
  assert.equal(itemSource.effectiveFields.ITEM_PARENT, null)
  assert.equal(Object.hasOwn(itemSource.projectedDocument.Item, 'parent'), true)
  assert.equal(itemSource.projectedDocument.Item.parent, null)
  assert.equal(item.item.parent, null, 'the canonical parent is already null before reference binding')
  const cap = f.capture()
  assert.equal(cap.array(owner.sourcePath, 60), null)
  assert.equal(cap.scalar(item.sourcePath, 88), null)
  cap.assertProjected(owner)
  cap.assertProjected(item)
  assert.equal(owner.container.inventory, undefined)
  assert.equal(item.item.parent, null, 'binding preserves the authored null instead of materializing a reference')
})
test('v3 preserves retired allocation epochs and binds only the active replacement', async () => {
  const f = await fixture(3, { mode: 'empty', lifecycle: 'replace-off' }),
    cap = f.capture(),
    rows = cap.targets.filter((row: any) => row.guid === OFF)
  assert.deepEqual(
    rows.map((row: any) => [row.epoch, row.active, row.sourcePath !== null]),
    [
      [0, false, false],
      [1, true, true],
    ],
  )
  assert.equal(cap.summary.sourceAllocations, 5)
  assert.equal(cap.summary.activeAllocations, 4)
  assert.equal(cap.summary.retiredAllocations, 1)
  assert.equal(cap.maps[0].sourceVersion, 3)
  cap.assertProjected(f.byGuid(OFF))
  assert.throws(() => cap.fields(rows[0].key), /unknown active/)
})
test('v1 declares its selected baseline scope and never claims a complete mobile universe', async () => {
  const f = await fixture(1),
    cap = f.capture()
  assert.equal(cap.maps[0].completeMobileUniverse, false)
  assert.equal(cap.summary.sourceAllocations, 3)
  assert.equal(cap.summary.sourceOnlyTargets, 0)
  assert.equal(
    cap.targets.some((row: any) => row.guid === OUTSIDE),
    false,
  )
  assert.equal(cap.scalar(f.byGuid(HELD).sourcePath, 88).target.sourcePath, f.byGuid(OWNER).sourcePath)
})
test('unprojected own h70 can resolve a complete source-only target without hydrating it', async () => {
  const f = await fixture(2, {}, scenery(2, oid('guid', OUTSIDE))),
    cap = f.capture(),
    object = f.entities().find(entity => entity.base.type === 'Scenery')
  const edge = cap.scalar(object.sourcePath, 70)
  assert.equal(edge.target.guid, OUTSIDE)
  assert.equal(edge.target.sourcePath, null)
  assert.equal(edge.target.active, true)
  assert.equal(cap.summary.referenceEdges, 3)
  assert.equal(
    f.entities().some(entity => entity.sourcePath.includes(OUTSIDE)),
    false,
  )
  cap.assertProjected(object)
})
test('full mobile profiles reject an unknown target while v1 explicitly marks outside-admitted scope', async () => {
  const guid = 'AAAAAAAA-1234-4567-89AB-ABCDEF012345',
    full = await fixture(2, {}, scenery(2, oid('guid', guid)))
  assert.throws(full.capture, /outside the supplied active source scope/)
  const partial = await fixture(1, {}, scenery(1, oid('guid', guid))),
    cap = partial.capture(),
    object = partial.entities().find(entity => entity.base.type === 'Scenery')
  assert.deepEqual(cap.scalar(object.sourcePath, 70).target, { outsideAdmittedScope: true, guid })
  assert.equal(cap.summary.outsideAdmittedScope, 1)
  assert.equal(cap.summary.unresolved, 0)
})
test('inherited nonnull reference defaults fail closed instead of becoming own source references', async () => {
  const f = await fixture(2, {}, scenery(2, oid('guid', OUTSIDE), true))
  assert.throws(f.capture, /nonnull inherited reference default/)
})
test('reference view distinguishes inherited null pointer, own null pointer and own null ObjectID', async () => {
  for (const [value, own, state, inherit] of [
    [undefined, false, 'null-pointer', false],
    [null, true, 'null-pointer', false],
    [oid('null'), true, 'scalar', false],
    [oid('null'), false, 'scalar', true],
  ] as const) {
    const f = await fixture(2, {}, scenery(2, value, inherit)),
      cap = f.capture(),
      object = f.entities().find(entity => entity.base.type === 'Scenery'),
      field = cap.fields(object.sourcePath).find((row: any) => row.id === 70)
    assert.equal(field.own, own)
    assert.equal(field.state, state)
    if (state === 'scalar') {
      assert.equal(field.entries[0].rawId.kind, 'null')
      assert.equal(field.entries[0].target, null)
      assert.equal(Object.isFrozen(field.entries[0].rawId), true)
    } else assert.equal(cap.scalar(object.sourcePath, 70), null)
  }
})
test('ownership consumes branded exact-world reference bindings and rejects clones and foreign worlds', async () => {
  const first = await fixture(),
    second = await fixture(),
    cap = first.capture()
  assert.throws(
    () => api.captureOriginalGroundOwnership(first.content, first.manager, first.entities(), { ...cap }),
    /unminted/,
  )
  assert.throws(
    () => api.captureOriginalGroundOwnership(second.content, second.manager, second.entities(), cap),
    /foreign|unminted/,
  )
  assert.throws(
    () => cap.assertBindings(first.content, first.manager, first.entities().slice(1)),
    /world allocations|universe changed/,
  )
  assert.throws(
    () => api.captureOriginalGroundReferences(first.content, second.manager, second.entities()),
    /world allocations/,
  )
  assert.equal(first.byGuid(HELD).id !== second.byGuid(HELD).id, true, 'the two real worlds use different runtime IDs')
  assert.equal(first.capture().identity, cap.identity)
  assert.equal(second.capture().identity, cap.identity, 'source identity excludes arbitrary ECS runtime IDs')
})
test('initial selected guards reject field, allocation, inherited component and canonical prototype drift', async () => {
  for (const kind of [
    'parent',
    'inventory',
    'component',
    'component-prototype',
    'map-id',
    'prototype-id',
    'prototype',
    'registry-allocation',
  ] as const) {
    const f = await fixture(),
      cap = f.capture(),
      held = f.byGuid(HELD),
      owner = f.byGuid(OWNER)
    if (kind === 'parent') held.item.parent = null
    if (kind === 'inventory') owner.container.inventory = []
    if (kind === 'component') held.item = { ...held.item }
    if (kind === 'component-prototype') held.item._prototype = { ...held.item._prototype }
    if (kind === 'map-id') f.map.id = 'foreign-map'
    if (kind === 'prototype-id') held.base.prototype = 99999
    if (kind === 'prototype')
      f.manager.prototypes.set(String(held.base.prototype), {
        ...f.manager.prototypes.get(String(held.base.prototype)),
      })
    if (kind === 'registry-allocation') f.manager.entities.set(held.id, { ...held })
    assert.throws(() => cap.assertProjected(kind === 'inventory' ? owner : held), /changed|contradicts/, kind)
  }
})
test('reusing the same entity and restoring prior component aliases cannot revive a source binding', async () => {
  const f = await fixture(),
    cap = f.capture(),
    original = f.byGuid(HELD),
    id = original.id,
    sourcePath = original.sourcePath
  const aliases = original.components.map((token: any) => {
    const name = api.Entity.componentToName(token)
    return { name, value: Reflect.get(original, name) }
  })
  const lease = f.manager.captureEntityAllocation(original),
    raw = JSON.parse(f.files.get(sourcePath)!.toString())
  f.manager.removeEntity(original)
  assert.equal(lease.isCurrent(), false)
  const replacement = await f.manager.newEntity(id, raw)
  replacement.sourcePath = sourcePath
  replacement.map = f.map
  // The Entity is really reused. Component targets are recycled behind fresh
  // proxies; deliberately restore the prior aliases to test lifetime checking
  // independently of the existing component-reference guards.
  assert.equal(replacement === original, true, 'entity object is reused')
  for (const { name, value } of aliases) Reflect.set(replacement, name, value)
  assert.equal(
    aliases.every((row: any) => Reflect.get(replacement, row.name) === row.value),
    true,
  )
  assert.equal(lease.isCurrent(), false, 'released lease cannot revive')
  assert.equal(f.manager.captureEntityAllocation(replacement).isCurrent(), true)
  assert.throws(() => cap.assertProjected(replacement), /allocation or original fields changed/)
  assert.throws(() => cap.assertBindings(f.content, f.manager, f.entities()), /source allocation changed/)
  cap.dispose()
})
test('registered allocation leases survive map moves but reject foreign and unregistered entities', async () => {
  const f = await fixture(),
    other = await fixture(),
    entity = f.byGuid(HELD),
    lease = f.manager.captureEntityAllocation(entity),
    map = entity.map
  assert.equal(Object.isFrozen(lease), true)
  assert.deepEqual(Object.keys(lease), ['isCurrent'])
  entity.map = { ...map, id: 'another-modern-map' }
  assert.equal(lease.isCurrent(), true)
  entity.map = map
  assert.throws(() => other.manager.captureEntityAllocation(entity), /not registered/)
  const unregistered = f.manager.entityPool.aquire({})
  assert.throws(() => f.manager.captureEntityAllocation(unregistered), /not registered/)
  f.manager.entityPool.release(unregistered)
  const id = entity.id
  entity.id = 'different-id'
  assert.equal(lease.isCurrent(), false)
  entity.id = id
  assert.equal(lease.isCurrent(), true, 'ID restoration without release retains the same allocation')
  assert.throws(() => f.manager.removeEntity({ id }), /superseded entity allocation/)
  assert.equal(lease.isCurrent(), true)
})
test('staged rollback, disposal and publication respect allocation lease lifetimes', async () => {
  const f = await fixture(),
    raw = JSON.parse(f.files.get(f.byGuid(HELD).sourcePath)!.toString())
  const first = f.manager.stageEntity('lease-staged', raw)
  assert.throws(() => f.manager.captureEntityAllocation(first.entity), /not registered/)
  const registration = f.manager.prepareStagedEntities([first])
  registration.apply()
  const stale = f.manager.captureEntityAllocation(first.entity)
  assert.equal(stale.isCurrent(), true)
  registration.rollback()
  assert.equal(stale.isCurrent(), false)
  first.dispose()
  const next = f.manager.stageEntity('lease-staged', raw)
  assert.equal(next.entity === first.entity, true, 'staged allocation reuses the pooled entity')
  const committed = f.manager.prepareStagedEntities([next])
  committed.apply()
  const current = f.manager.captureEntityAllocation(next.entity)
  assert.equal(stale.isCurrent(), false)
  assert.equal(current.isCurrent(), true)
  committed.publish()
  assert.equal(current.isCurrent(), true, 'publication preserves the allocation')
  f.manager.removeEntity(next.entity)
  assert.equal(current.isCurrent(), false)
})
test('allocation leases revoke before removal callbacks and failed creation cleanup', async () => {
  const f = await fixture(),
    entity = f.byGuid(HELD),
    lease = f.manager.captureEntityAllocation(entity)
  let removed: boolean | undefined, failed: any
  f.manager.messenger.listenTo(api.Manager.COMPONENT_REMOVE, () => {
    removed = lease.isCurrent()
  })
  f.manager.removeEntity(entity)
  assert.equal(removed, false)
  f.manager.messenger.listenTo(api.Manager.ENTITY_CREATED, (created: any) => {
    failed = f.manager.captureEntityAllocation(created)
    throw new Error('owned creation observer failure')
  })
  const raw = JSON.parse(f.files.get(entity.sourcePath)!.toString())
  await assert.rejects(f.manager.newEntity('failed-lease', raw), /owned creation observer failure/)
  assert.equal(failed.isCurrent(), false)
  assert.equal(f.manager.entities.has('failed-lease'), false)
})
test('baseline edges stay original after live ownership changes and never adopt mutable current parent or list', async () => {
  const f = await fixture(),
    cap = f.capture(),
    held = f.byGuid(HELD),
    owner = f.byGuid(OWNER),
    raw = cap.scalar(held.sourcePath, 88).rawId.raw
  held.item.parent = null
  owner.container.inventory = []
  assert.equal(cap.scalar(held.sourcePath, 88).target.sourcePath, owner.sourcePath)
  assert.equal(cap.scalar(held.sourcePath, 88).rawId.raw, raw)
  assert.equal(cap.array(owner.sourcePath, 60)[0].target.sourcePath, held.sourcePath)
  assert.throws(() => cap.assertProjected(held), /changed|contradicts/)
  cap.dispose()
  cap.dispose()
  assert.throws(() => cap.fields(held.sourcePath), /disposed/)
  assert.throws(() => cap.assertProjected(held), /disposed/)
  assert.throws(() => cap.scalar(held.sourcePath, 88), /disposed/)
  assert.throws(() => cap.array(owner.sourcePath, 60), /disposed/)
  assert.throws(() => cap.assertBindings(f.content, f.manager, f.entities()), /disposed/)
  assert.throws(() => api.assertOriginalGroundReferences(cap, f.content, f.manager), /unminted/)
  assert.throws(() => api.captureOriginalGroundOwnership(f.content, f.manager, f.entities(), cap), /unminted/)
  assert.equal(cap.profile, 'source-reference-bindings-v1')
  assert.equal(cap.summary.selectedBindings, 6, 'retained cap exposes only inert metadata')
})
test('real AuthorityServer owns the v3 reference binding across checkpoint restore and releases it on stop', async t => {
  const root = path.resolve(__dirname, '../../..'),
    directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-source-references-')),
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
  const cap = Reflect.get(first, 'groundReferences')
  assert.equal(cap.profile, 'source-reference-bindings-v1')
  assert.equal(cap.version, 1)
  assert.equal(cap.summary.sourceAllocations, 4)
  assert.equal(cap.summary.selectedBindings, 6)
  for (const entity of first.world.entityManager.entities.values())
    if (entity.sourcePath !== first.player.sourcePath) cap.assertProjected(entity)
  assert.equal(first.ownership.invalidBaseline, false)
  assert.equal(first.groundOrder, null)
  const saved = first.createCheckpoint()
  assert.equal(saved.version, api.CHECKPOINT_SCHEMA_VERSION)
  assert.equal(Object.hasOwn(saved, 'groundReferences'), false)
  const identity = first.contentIdentity
  first.applyCheckpoint(first.validateCheckpoint(saved))
  assert.equal(first.contentIdentity, identity)
  assert.equal(JSON.stringify(first.getSnapshot({})).includes('source-reference-bindings-v1'), false)
  const sourcePath = f.byGuid(HELD).sourcePath
  await first.stop()
  assert.equal(Reflect.get(first, 'groundReferences'), null)
  assert.throws(() => cap.fields(sourcePath), /disposed/)
  const fresh = create()
  await fresh.loadWorld()
  assert.equal(fresh.contentIdentity, identity)
  fresh.applyCheckpoint(fresh.validateCheckpoint(saved))
  assert.equal(fresh.ownership.invalidBaseline, false)
  assert.equal(Reflect.get(fresh, 'groundReferences').identity, cap.identity)
  await fresh.stop()
})
