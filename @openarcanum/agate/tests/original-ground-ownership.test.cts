// SPDX-License-Identifier: GPL-3.0-or-later
// Baseline ownership profiles use real Manager allocations and minted source bytes.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalNativeGroundCensusFixture, MAP, HELD, OWNER } =
  require('../../asset-converter/lib/__tests__/fixtures/original-native-ground-census.cts') as import('../../asset-converter/lib/__tests__/fixtures/original-native-ground-census.cts').OwnedOriginalNativeGroundCensusFixtures
let api: any
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalGroundOwnership';
    export * from './server/authority/OriginalGroundSources';
    export { default as Manager } from './shared/entity/Manager';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-ground-ownership.ts',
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
type Settings = Parameters<typeof createOriginalNativeGroundCensusFixture>[0]
async function fixture(settings: Settings = { unlisted: true }) {
  const authored = createOriginalNativeGroundCensusFixture(settings),
    files = new Map<string, Buffer>(),
    events = new EventEmitter()
  for (const [name, bytes] of authored.output.files) files.set(name, Buffer.from(bytes))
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
    ...put(`source/owned-native/${index}.bin`, row.bytes),
    sourceEntry: row.sourceEntry,
  }))
  const descriptor = {
    format: 'openarcanum-original-ground-sources',
    version: 2,
    maps: [{ mapId: MAP, census: put(`${MAP}/OriginalGroundCensus.json`, authored.census), sources }],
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
  for (const row of authored.output.entities.prototypes)
    await manager.loadPrototype(String(row.document.Base.prototype), row.relativePath)
  const map: any = { id: MAP, entityManager: manager, world: { events } },
    entries: { entity: any; role: 'source' }[] = []
  for (const [index, row] of authored.output.entities.entities.entries()) {
    const entity = await manager.newEntity(`owned:${index}`, JSON.parse(files.get(row.relativePath)!.toString()))
    entity.sourcePath = row.relativePath
    entity.map = map
    entries.push({ entity, role: 'source' })
  }
  const content = await api.loadOriginalGroundSources(descriptor, {
    world: () => entries,
    region: (id: string) => (id === MAP ? authored.census.loadedSectorRegion : null),
    async readBytes(name: string) {
      return files.get(name)
    },
    async readJson(name: string) {
      const bytes = files.get(name)
      return bytes ? JSON.parse(bytes.toString()) : undefined
    },
  })
  const byGuid = (guid: string) => entries.find(row => row.entity.sourcePath.endsWith(`/${guid}.json`))!.entity
  const entities = () => entries.map(row => row.entity)
  const capture = () => api.captureOriginalGroundOwnership(content, manager, entities())
  return {
    authored,
    files,
    manager,
    map,
    entries,
    content,
    entities,
    capture,
    item: byGuid(HELD),
    owner: byGuid(OWNER),
  }
}

test('minted native review retains the unlisted item without changing its parent, flags or owner list', async () => {
  const f = await fixture(),
    before = JSON.stringify(f.owner.container.inventory),
    profile = f.capture(),
    row = profile.reviewedUnlistedItems[0]
  assert.equal(profile.reviewedUnlistedItems.length, 1)
  assert.equal(row.entity === f.item, true)
  assert.equal(row.owner === f.owner, true)
  assert.equal(row.review(), true)
  assert.equal(f.item.item.parent, f.owner.sourcePath)
  assert.equal(f.item.base.flags.has('Inventory'), true)
  assert.equal(f.item.item.groundTransferSupported, undefined)
  assert.equal(JSON.stringify(f.owner.container.inventory), before)
  assert.equal(f.owner.container.inventory.length, 0)
  assert.equal(profile.inventorySources.size, 0)
  assert.equal(Object.isFrozen(profile), true)
  assert.equal(Object.isFrozen(profile.reviewedUnlistedItems), true)
  assert.equal(Object.isFrozen(row), true)
  const absent = api.captureOriginalGroundOwnership(null, f.manager, f.entities())
  assert.equal(absent.reviewedUnlistedItems.length, 0)
  assert.equal(absent.inventorySources.size, 0)
})

test('a reviewed unlisted item or owner cannot inherit a released allocation proof', async () => {
  for (const role of ['item', 'owner'] as const) {
    const f = await fixture(),
      review = f.capture().reviewedUnlistedItems[0],
      original = f[role],
      id = original.id,
      sourcePath = original.sourcePath
    const raw = JSON.parse(f.files.get(sourcePath)!.toString())
    f.manager.removeEntity(original)
    assert.equal(review.review(), false)
    const replacement = await f.manager.newEntity(id, raw)
    replacement.sourcePath = sourcePath
    replacement.map = f.map
    assert.equal(replacement === original, true, 'the entity object is reused')
    assert.equal(review.review(), false, `a reused ${role} cannot revive its old review`)
  }
})

test('positive native inventory-source IDs admit only the original owner baseline and reject unsupported signed IDs', async () => {
  const f = await fixture({ unlisted: true, ownerInventorySource: 37 }),
    profile = f.capture()
  assert.deepEqual([...profile.inventorySources], [[f.owner.sourcePath, 37]])
  assert.equal(f.owner.container.inventorySource, 37)
  assert.equal(f.owner.container.inventory.length, 0)
  assert.equal(profile.reviewedUnlistedItems[0].review(), true)
  for (const source of [-1, -0x80000000]) {
    const invalid = await fixture({ unlisted: true, ownerInventorySource: source })
    assert.throws(invalid.capture, /unsupported native inventory source ID/)
  }
})

test('inventory-source maps expose copied read-only iteration without a mutable Map receiver', async () => {
  const f = await fixture({ unlisted: true, ownerInventorySource: 37 }),
    profile = f.capture(),
    view = profile.inventorySources
  assert.equal(Object.isFrozen(view), true)
  assert.equal(typeof view.set, 'undefined')
  assert.equal(typeof view.clear, 'undefined')
  assert.throws(() => Map.prototype.set.call(view, f.owner.sourcePath, 99), /incompatible|Map/i)
  const pair = view.entries().next().value
  pair[1] = 99
  assert.equal(view.get(f.owner.sourcePath), 37)
  assert.equal(view.has(f.owner.sourcePath), true)
  view.forEach((value: number, key: string, receiver: unknown) => {
    assert.equal(value, 37)
    assert.equal(key, f.owner.sourcePath)
    assert.equal(receiver === view, true)
  })
})

test('copied proofs, identical clone worlds and mixed Manager universes cannot mint ownership baselines', async () => {
  const first = await fixture(),
    other = await fixture()
  assert.throws(
    () => api.captureOriginalGroundOwnership({ ...first.content }, first.manager, first.entities()),
    /uncaptured/,
  )
  assert.throws(
    () => api.captureOriginalGroundOwnership(first.content, other.manager, other.entities()),
    /source world allocations changed/,
  )
  assert.throws(
    () => api.captureOriginalGroundOwnership(first.content, first.manager, other.entities()),
    /source world allocations changed|invalid.*identity/,
  )
  assert.throws(
    () => api.captureOriginalGroundOwnership(first.content, { ...first.manager }, first.entities()),
    /authoritative Manager/,
  )
  assert.throws(
    () => api.captureOriginalGroundOwnership(first.content, first.manager, first.entities().slice(1)),
    /source world allocations changed/,
  )
})

test('initial baseline capture rejects replaced registries, maps, components and canonical prototype allocations', async () => {
  for (const kind of ['registry', 'map', 'item-component', 'constructors', 'prototype', 'duplicate'] as const) {
    const f = await fixture()
    if (kind === 'registry') f.manager.entities = new Map(f.manager.entities)
    if (kind === 'map') f.item.map = { ...f.map }
    if (kind === 'item-component') f.item.item = { ...f.item.item }
    if (kind === 'constructors') f.item.components = [...f.item.components]
    if (kind === 'prototype')
      f.manager.prototypes.set(String(f.item.base.prototype), {
        ...f.manager.prototypes.get(String(f.item.base.prototype)),
      })
    if (kind === 'duplicate') f.entries.push({ entity: f.item, role: 'source' })
    assert.throws(f.capture, /source world allocations changed|invalid or incomplete world registry/)
  }
})

test('quarantine reviews retain exact item state and reject changed IDs, parents, fields and allocation identities', async () => {
  for (const kind of [
    'id',
    'source-path',
    'item-map',
    'owner-map',
    'base',
    'item-component',
    'item-weight',
    'item-location',
    'item-flags',
    'parent',
    'prototype',
  ] as const) {
    const f = await fixture(),
      profile = f.capture(),
      row = profile.reviewedUnlistedItems[0]
    if (kind === 'id') f.item.id = 'changed'
    if (kind === 'source-path') f.item.sourcePath += '.changed'
    if (kind === 'item-map') f.item.map = { ...f.map }
    if (kind === 'owner-map') f.owner.map = { ...f.map }
    if (kind === 'base') f.item.base = { ...f.item.base }
    if (kind === 'item-component') f.item.item = { ...f.item.item }
    if (kind === 'item-weight') f.item.item.weight++
    if (kind === 'item-location') f.item.base.location.x++
    if (kind === 'item-flags') f.item.base.flags.remove('Inventory')
    if (kind === 'parent') f.item.item.parent = null
    if (kind === 'prototype') f.manager.prototypes.delete(String(f.item.base.prototype))
    assert.equal(row.review(), false, kind)
  }
})

test('later registry replacement and owner inventory changes preserve the exact quarantined item review', async () => {
  const f = await fixture(),
    profile = f.capture(),
    row = profile.reviewedUnlistedItems[0]
  f.manager.entities = new Map(f.manager.entities)
  f.manager.prototypes = new Map(f.manager.prototypes)
  assert.equal(row.review(), true, 'transactions may replace registry maps while preserving allocations')
  f.owner.container.inventory = [{ id: 'owned:later-item', slot: 0 }]
  f.owner.container.inventoryIndex = 1
  f.owner.base.location.x++
  assert.equal(row.review(), true, 'the ownership service validates evolving owner lists separately')
  assert.throws(
    f.capture,
    /source world allocations changed/,
    'initial proof cannot be recaptured after the admitted registry changed',
  )
})

test('source-ID merge accepts matching declarations, rejects conflicts and does not mutate either input', async () => {
  const f = await fixture({ unlisted: true, ownerInventorySource: 37 }),
    profile = f.capture(),
    existing = new Map([[f.owner.sourcePath, 37]])
  const merged = api.mergeOriginalGroundInventorySources(existing, profile)
  assert.deepEqual([...merged], [[f.owner.sourcePath, 37]])
  assert.equal(typeof merged.set, 'undefined')
  existing.set(f.owner.sourcePath, 99)
  assert.equal(merged.get(f.owner.sourcePath), 37)
  assert.equal(profile.inventorySources.get(f.owner.sourcePath), 37)
  assert.throws(() => api.mergeOriginalGroundInventorySources(existing, profile), /conflicting inventory source/)
  assert.throws(() => api.mergeOriginalGroundInventorySources(new Map(), { ...profile }), /uncaptured baseline/)
})

test('duplicate unlisted profiles require the same live item and owner and retain both reviews', async () => {
  const f = await fixture(),
    profile = f.capture()
  let calls = 0,
    allowed = true
  const existing = [
    {
      entity: f.item,
      owner: f.owner,
      review() {
        calls++
        return allowed
      },
    },
  ]
  const merged = api.mergeOriginalGroundUnlistedInventory(existing, profile)
  assert.equal(merged.length, 1)
  assert.equal(merged[0].entity === f.item, true)
  assert.equal(merged[0].owner === f.owner, true)
  assert.equal(merged[0].review(), true)
  assert.equal(calls, 1)
  allowed = false
  assert.equal(merged[0].review(), false)
  allowed = true
  f.item.item.weight++
  assert.equal(merged[0].review(), false, 'the byte-backed review still participates')
  assert.throws(
    () => api.mergeOriginalGroundUnlistedInventory([{ ...existing[0], owner: f.item }], profile),
    /conflicting unlisted source/,
  )
  const other = await fixture()
  assert.throws(
    () =>
      api.mergeOriginalGroundUnlistedInventory(
        [{ entity: other.item, owner: other.owner, review: () => true }],
        profile,
      ),
    /conflicting unlisted source/,
  )
  const rejected = api.mergeOriginalGroundUnlistedInventory(
    [
      {
        entity: f.item,
        owner: f.owner,
        review() {
          throw Error('rejected')
        },
      },
    ],
    profile,
  )
  assert.equal(rejected[0].review(), false)
  assert.throws(() => api.mergeOriginalGroundUnlistedInventory([], { ...profile }), /uncaptured baseline/)
})

test('separate admitted worlds retain independent quarantined state and baseline profiles', async () => {
  const first = await fixture(),
    second = await fixture(),
    a = first.capture(),
    b = second.capture()
  assert.equal(a.reviewedUnlistedItems[0].entity === b.reviewedUnlistedItems[0].entity, false)
  first.item.item.weight++
  assert.equal(a.reviewedUnlistedItems[0].review(), false)
  assert.equal(b.reviewedUnlistedItems[0].review(), true)
  assert.equal(second.owner.container.inventory.length, 0)
})
