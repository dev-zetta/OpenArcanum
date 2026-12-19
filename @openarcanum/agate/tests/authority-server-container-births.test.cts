// SPDX-License-Identifier: GPL-3.0-or-later
// Real AuthorityServer.loadWorld over copied owned data. This covers actual
// SDK/registry/save/publication integration, not TCP, Pixi pixels or retail AI.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { authorityServerContainerBirthFixture } =
  require('./fixtures/authority-server-container-births.cts') as import('./fixtures/authority-server-container-births.cts').OwnedAuthorityServerContainerBirthFixtures
type Draft = import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {createAuthorityServer, CHECKPOINT_SCHEMA_VERSION} from './server/authority/AuthorityServer';
    export * from './server/authority/OriginalContainerBirthContent';
    export {captureOriginalItemBirthTerrain} from './server/authority/OriginalItemBirthTerrain';
    export * from './shared/entity/NativeContainerProjection';
    export {captureNativeContainerTemplates} from './client/ClientNativeContainers';
    export {readOmittedFutureContainerTerrain} from './server/authority/AuthorityContainerBirths';
    export {effectiveWading} from './shared/entity/EntityTerrain';
    export {default as Location} from './shared/Location';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-live-server-container-births.ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
const checkpoint = (server: any) => {
  const { savedAt: _savedAt, ...saved } = server.createCheckpoint()
  return saved
}
const poolUsed = (server: any): Record<string, number> =>
  Object.fromEntries(
    Object.entries(server.world.entityManager.poolStats()).map(([name, value]: [string, any]) => [name, value.used]),
  )
const samePoolUse = (a: Record<string, number>, b: Record<string, number>) =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].every(key => (a[key] ?? 0) === (b[key] ?? 0))
const containers = (server: any, audience: object) => {
  const snapshot = server.getSnapshot(audience)
  api.readNativeContainerSnapshot(snapshot.nativeContainers)
  return snapshot
}
function publicOnly(snapshot: any): void {
  assert.deepEqual(
    snapshot.nativeContainers.templates.map((row: any) => Object.keys(row.document).sort()),
    [['Base', 'Visual']],
  )
  JSON.stringify(snapshot.nativeContainers, (key, value) => {
    assert.doesNotMatch(
      key,
      /inventory|keyId|notifyNpc|sourceSha256|sourceEntry|sourceRaw|health|SCRIPTS|CONTAINER_INVENTORY/i,
      'public native Container payload contains no private property names',
    )
    return value
  })
}

test('real server loads absent3043 from branded source and actual SDK module publishes only canonical public Container fields', async t => {
  const f = await authorityServerContainerBirthFixture(api, t),
    server = f.create()
  await server.loadWorld()
  assert.ok(server.containerBirths !== null, 'actual server binds the native Container source service')
  const manager = server.world.entityManager,
    prototype = manager.prototypes.get('3043'),
    audience = {},
    before = containers(server, audience),
    registry = manager.entities
  assert.equal(before.version, AUTHORITY_PROTOCOL_VERSION)
  assert.equal(prototype.base.health.points, 117)
  assert.equal(prototype.base.health.adjustment, -8)
  assert.equal(
    server.inventoryRecipePrototypes.installed.includes(3043),
    true,
    'real shared initializer installs the missing source prototype',
  )
  assert.equal(prototype.base.flags.has('Dynamic'), false)
  assert.ok(prototype.item === undefined, 'canonical source Container gains no Item prototype component')
  assert.deepEqual(before.nativeContainers.objects, [])
  assert.equal(before.nativeContainers.templates.length, 1)
  const tx = f.birth(server)
  assert.ok(manager.entities === registry, 'actual engine preparation leaves live registry unchanged')
  assert.deepEqual(containers(server, audience).nativeContainers.objects, [])
  f.publish(server, tx)
  const visible = containers(server, audience),
    entity = manager.entities.get('authority:container:1')
  assert.equal(visible.nativeContainers.objects.length, 1)
  assert.deepEqual(visible.nativeContainers.objects[0].location, f.points[0])
  assert.equal(visible.nativeContainers.objects[0].state, 'visible')
  assert.equal(entity.base.flags.has('Dynamic'), true)
  assert.equal(manager.dynamicEntities.has(entity.id), false)
  assert.ok(
    server.ownership.inventoryOwnerRecord(entity.id).entity === entity,
    'real owner ledger contains exact staged allocation',
  )
  assert.ok(
    server.map.getTile(...f.points[0]).Container[entity.id] === entity,
    'actual source tile registers the born owner',
  )
  assert.equal(server.scripts.engine.host.getObject(entity.id).type, 'Container')
  assert.deepEqual(server.ownership.inventoryOwnerView(entity.id).entries, [])
  publicOnly(visible)
  api.validateNativeContainerTimeline(
    visible.nativeContainers,
    before.nativeContainers,
    visible.scriptEpoch,
    before.scriptEpoch,
    visible.revision,
    before.revision,
  )
  const clientTemplates = await api.captureNativeContainerTemplates(visible.nativeContainers)
  assert.equal(clientTemplates.size, 1)
  assert.equal(clientTemplates.has(visible.nativeContainers.objects[0].templateHash), true)
  assert.equal(
    Object.hasOwn([...clientTemplates.values()][0].document, 'Container'),
    false,
    'actual client template capture grants no gameplay component',
  )
})

test('same-draft private birth and destroyed retained public identities respect each audience history', async t => {
  const f = await authorityServerContainerBirthFixture(api, t),
    server = f.create()
  await server.loadWorld()
  const owner = f.owner,
    earlyObserver = f.observer
  containers(server, owner)
  containers(server, earlyObserver)
  f.publish(server, f.birth(server))
  const ownerVisible = containers(server, owner),
    observerVisible = containers(server, earlyObserver)
  assert.equal(ownerVisible.nativeContainers.objects[0].id, 'authority:container:1')
  assert.equal(observerVisible.nativeContainers.objects[0].id, 'authority:container:1')
  f.publish(
    server,
    f.birth(server, 1, (draft: Draft) => {
      server.ownership.stageOwnerDestruction('authority:container:2', draft)
    }),
  )
  assert.equal(
    containers(server, owner).nativeContainers.objects.some((row: any) => row.id === 'authority:container:2'),
    false,
  )
  const destroy = server.scripts.engine.prepareDraft((draft: Draft) => {
    server.ownership.stageOwnerDestruction('authority:container:1', draft)
  })
  f.publish(server, destroy)
  const ownerAfter = containers(server, owner),
    observerAfter = containers(server, earlyObserver),
    late = containers(server, {})
  assert.deepEqual(
    ownerAfter.nativeContainers.objects.map((row: any) => [row.id, row.state]),
    [['authority:container:1', 'destroyed']],
  )
  assert.deepEqual(observerAfter.nativeContainers.objects, ownerAfter.nativeContainers.objects)
  assert.deepEqual(late.nativeContainers.objects, [])
  assert.deepEqual(ownerAfter.nativeContainers.objects[0].location, ownerVisible.nativeContainers.objects[0].location)
  api.validateNativeContainerTimeline(
    ownerAfter.nativeContainers,
    ownerVisible.nativeContainers,
    ownerAfter.scriptEpoch,
    ownerVisible.scriptEpoch,
    ownerAfter.revision,
    ownerVisible.revision,
  )
  const denied = await f.command(server, 'save', f.observer)
  assert.equal(denied.ok, false)
  assert.equal(denied.code, 'FORBIDDEN')
  publicOnly(ownerAfter)
  publicOnly(late)
})

test('real save/load and same-world prebirth rewind retain identity and exact SDK replay, then fresh restore allocates once', async t => {
  const f = await authorityServerContainerBirthFixture(api, t),
    server = f.create()
  await server.loadWorld()
  assert.equal((await f.command(server, 'save')).ok, true)
  const before = JSON.parse(await fs.readFile(path.join(f.directory, 'save.json'), 'utf8')),
    audience = {}
  assert.equal(before.version, api.CHECKPOINT_SCHEMA_VERSION)
  assert.deepEqual(before.originalContainers.births, [])
  assert.deepEqual(before.ownership.nativeOwners, [])
  f.publish(server, f.birth(server))
  const entity = server.world.entityManager.entities.get('authority:container:1'),
    source = server.containerBirths.sourceMember(entity)
  const visible = containers(server, audience)
  assert.equal((await f.command(server, 'save')).ok, true)
  const saved = JSON.parse(await fs.readFile(path.join(f.directory, 'save.json'), 'utf8')),
    after = checkpoint(server),
    pools = poolUsed(server)
  assert.equal(saved.originalContainers.births.length, 1)
  assert.deepEqual(saved.ownership.nativeOwners, [{ id: entity.id, destroyed: false }])
  server.applyCheckpoint(server.validateCheckpoint(before))
  server.publish()
  const inactive = containers(server, audience)
  assert.ok(server.world.entityManager.entities.get(entity.id) === entity, 'rewind retains exact future allocation')
  assert.equal(server.containerBirths.isActive(entity.id), false)
  assert.deepEqual(entity.container.inventory, [])
  assert.equal(entity.container.inventoryIndex, 0)
  assert.equal(inactive.nativeContainers.objects[0].state, 'inactive')
  assert.throws(() => source.assertCurrent(), /superseded/)
  api.validateNativeContainerTimeline(
    inactive.nativeContainers,
    visible.nativeContainers,
    inactive.scriptEpoch,
    visible.scriptEpoch,
    inactive.revision,
    visible.revision,
  )
  f.publish(server, f.birth(server))
  assert.ok(
    server.world.entityManager.entities.get(entity.id) === entity,
    'matching actual SDK replay reuses exact allocation',
  )
  assert.ok(samePoolUse(poolUsed(server), pools), 'matching replay consumes no additional used pooled objects')
  const { objectReferences: previousReferences, ...previousWorld } = after,
    { objectReferences: replayReferences, ...replayWorld } = checkpoint(server)
  assert.deepEqual(replayWorld, previousWorld)
  const previousReference = previousReferences.rows.find((row: any) => row.originKind === 'container-birth'),
    replayReference = replayReferences.rows.find((row: any) => row.originKind === 'container-birth')
  assert.equal(replayReference.memberKey, previousReference.memberKey)
  assert.equal(
    replayReference.incarnation > previousReference.incarnation,
    true,
    'replayed allocation receives a new reference lifetime',
  )
  assert.notEqual(replayReference.rawObjectId, previousReference.rawObjectId)
  assert.equal(server.liveReferences.isValidHandle(previousReference.handle), false)
  assert.equal((await f.command(server, 'load')).ok, true)
  assert.ok(server.world.entityManager.entities.get(entity.id) === entity, 'ordinary load retains exact allocation')
  const epoch = server.scriptEpoch
  await server.stop()
  const fresh = f.create()
  await fresh.loadWorld()
  fresh.applyCheckpoint(fresh.validateCheckpoint(saved))
  fresh.publish()
  const freshEntity = fresh.world.entityManager.entities.get(entity.id)
  assert.ok(freshEntity !== entity, 'separate fresh world allocates a distinct Container with the saved identity')
  assert.equal(fresh.containerBirths.checkpoint().births.length, 1)
  assert.deepEqual(checkpoint(fresh), after)
  assert.equal(containers(fresh, {}).nativeContainers.objects[0].state, 'visible')
  assert.ok(epoch >= 2, 'same-world restore advanced presentation epoch')
})

test('a final participant fault restores actual server registries, sectors, ownership, scripts and used pools', async t => {
  const f = await authorityServerContainerBirthFixture(api, t),
    server = f.create()
  await server.loadWorld()
  const manager = server.world.entityManager,
    registry = manager.entities,
    owners = server.ownership.owners,
    before = checkpoint(server),
    pools = poolUsed(server)
  const sector = server.map.getSectorFromLocation(new api.Location(f.points[0])),
    sectorEntities = sector.entities,
    tile = server.map.getTile(...f.points[0]),
    tileContainers = tile.Container
  let entity: any, witness: any
  const tx = f.birth(server, 0, (draft: Draft) => {
    entity = server.ownership.inventoryOwnerRecord('authority:container:1', draft).entity
    witness = server.containerBirths.sourceMember(entity)
    draft.enlist({
      apply() {
        throw Error('last real server Container fault')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /last real server Container fault/)
  assert.ok(manager.entities === registry, 'fault restores exact Manager registry')
  assert.ok(server.ownership.owners === owners, 'fault restores exact owner registry')
  assert.ok(sector.entities === sectorEntities, 'fault restores exact sector Map')
  assert.ok(tile.Container === tileContainers, 'fault restores exact tile bucket')
  assert.deepEqual(checkpoint(server), before)
  assert.ok(
    samePoolUse(poolUsed(server), pools),
    'all pooled object used counts restored, including newly cached empty pools',
  )
  assert.equal(server.containerBirths.reviewContainer(entity), false)
  assert.throws(() => witness.assertCurrent(), /witness|superseded|revoked/)
  assert.deepEqual(containers(server, {}).nativeContainers.objects, [])
})

test('actual SDK rejects an unadmitted basic prototype and initialized source drift before publication', async t => {
  const f = await authorityServerContainerBirthFixture(api, t),
    server = f.create()
  await server.loadWorld()
  const before = checkpoint(server),
    pools = poolUsed(server),
    registry = server.world.entityManager.entities
  assert.throws(() => f.birth(server, 2), /prototype|captured|source|closure|Container/)
  assert.deepEqual(checkpoint(server), before)
  assert.ok(samePoolUse(poolUsed(server), pools), 'invalid request restores pooled object use')
  const prototype = server.world.entityManager.prototypes.get('3043'),
    data = prototype.container._originalData,
    keyId = data.keyId
  data.keyId = 91
  assert.throws(() => f.birth(server), /source|closure|identity|prototype|fields/)
  assert.ok(server.world.entityManager.entities === registry, 'source drift cannot install an entity registry')
  data.keyId = keyId
  assert.deepEqual(checkpoint(server), before)
  assert.deepEqual(containers(server, {}).nativeContainers.objects, [])
})

test('changed authored native bytes reject real server startup instead of using a converted prototype fallback', async t => {
  const f = await authorityServerContainerBirthFixture(api, t, {
      mutateSource(files, descriptor) {
        const name = descriptor.prototype.source.path,
          bytes = Buffer.from(files.get(name)!)
        bytes.writeUInt8(bytes.readUInt8(bytes.length - 1) ^ 1, bytes.length - 1)
        files.set(name, bytes)
      },
    }),
    server = f.create()
  await assert.rejects(server.loadWorld(), /changed|hash|source/i)
  assert.ok(server.containerBirths === null, 'unverified source never binds a birth capability')
})

test('private object-terrain checkpoints persist held item and initial door/container Wading without changing source flags or public critter scope', async t => {
  const f = await authorityServerContainerBirthFixture(api, t),
    server = f.create()
  await server.loadWorld()
  const manager = server.world.entityManager,
    entities: any[] = [...manager.entities.values()]
  const held = entities.find(entity => typeof entity.item?.parent === 'string')
  const door = entities.find(entity => entity.base?.type === 'Portal'),
    container = entities.find(entity => entity.base?.type === 'Container')
  assert.ok(held && door && container, 'owned fixture has a real held item, door and initial Container')
  const selected = [held, door, container],
    sourceRows = selected.map(entity => ({
      id: entity.sourcePath,
      flags: [...entity.base.flags],
      sourceFlags: JSON.stringify(entity.base._originalData?.flags),
      prototypeFlags: JSON.stringify([...manager.prototypes.get(String(entity.base.prototype)).base.flags]),
      wading: !api.effectiveWading(entity),
    }))
  for (const [index, entity] of selected.entries()) entity.terrainWading = sourceRows[index]!.wading
  assert.equal((await f.command(server, 'save')).ok, true)
  const saved = JSON.parse(await fs.readFile(path.join(f.directory, 'save.json'), 'utf8'))
  assert.equal(saved.version, api.CHECKPOINT_SCHEMA_VERSION)
  assert.equal(saved.objectTerrain.version, 2)
  for (const row of sourceRows)
    assert.equal(saved.objectTerrain.objects.find((entry: any) => entry.id === row.id)?.wading, row.wading)
  for (const entity of selected) entity.terrainWading = !entity.terrainWading
  assert.equal((await f.command(server, 'load')).ok, true)
  for (const [index, entity] of selected.entries()) {
    const row = sourceRows[index]!
    assert.equal(api.effectiveWading(entity), row.wading)
    assert.equal(JSON.stringify(entity.base._originalData?.flags), row.sourceFlags)
    assert.equal(
      JSON.stringify([...manager.prototypes.get(String(entity.base.prototype)).base.flags]),
      row.prototypeFlags,
    )
    assert.deepEqual([...entity.base.flags], row.flags)
  }
  const published = server.getSnapshot()
  assert.equal(published.critterTerrain.version, 1)
  assert.equal(Object.hasOwn(published, 'objectTerrain'), false)
  for (const row of sourceRows)
    assert.equal(
      published.critterTerrain.objects.some((entry: any) => entry.id === row.id),
      false,
    )
  await server.stop()
  const fresh = f.create()
  await fresh.loadWorld()
  fresh.applyCheckpoint(fresh.validateCheckpoint(saved))
  for (const row of sourceRows) {
    const entity = [...fresh.world.entityManager.entities.values()].find(
      (entry: any) => entry.sourcePath === row.id,
    ) as any
    assert.ok(entity, 'fresh host resolves the actual source allocation')
    assert.equal(api.effectiveWading(entity), row.wading)
    assert.deepEqual([...entity.base.flags], row.flags)
  }
  assert.deepEqual(fresh.createCheckpoint().objectTerrain, saved.objectTerrain)
})

test('born Container terrain survives same/fresh restore, while prebirth rewind authenticates and omits retained future state before exact replay', async t => {
  const f = await authorityServerContainerBirthFixture(api, t),
    server = f.create()
  await server.loadWorld()
  const prebirth = structuredClone(server.createCheckpoint()),
    manager = server.world.entityManager
  f.publish(server, f.birth(server))
  const id = 'authority:container:1',
    entity = manager.entities.get(id),
    flags = [...entity.base.flags],
    prototypeFlags = JSON.stringify([...manager.prototypes.get(String(entity.base.prototype)).base.flags]),
    creationWading = api.effectiveWading(entity)
  entity.terrainWading = !creationWading
  assert.equal((await f.command(server, 'save')).ok, true)
  const saved = JSON.parse(await fs.readFile(path.join(f.directory, 'save.json'), 'utf8'))
  assert.equal(saved.version, api.CHECKPOINT_SCHEMA_VERSION)
  assert.equal(saved.objectTerrain.version, 2)
  assert.equal(saved.objectTerrain.objects.find((row: any) => row.id === id).wading, !creationWading)
  entity.terrainWading = creationWading
  // The real restore applies terrain before the script restore stage. Inject
  // a later fault after that actual stage to prove the world rollback restores
  // the earlier own value before unwinding placement and birth metadata.
  const restore = server.scripts.restore,
    descriptor = Object.getOwnPropertyDescriptor(server.scripts, 'restore'),
    before = checkpoint(server),
    registry = manager.entities
  server.scripts.restore = function (this: any, pending: any) {
    restore.call(this, pending)
    throw Error('late object terrain checkpoint failure')
  }
  try {
    assert.throws(
      () => server.applyCheckpoint(server.validateCheckpoint(saved)),
      (error: any) =>
        error?.code === 'CHECKPOINT_INVALID' && error.cause?.message === 'late object terrain checkpoint failure',
    )
  } finally {
    if (descriptor) Object.defineProperty(server.scripts, 'restore', descriptor)
    else Reflect.deleteProperty(server.scripts, 'restore')
  }
  assert.equal(manager.entities === registry, true)
  assert.equal(manager.entities.get(id) === entity, true)
  assert.equal(api.effectiveWading(entity), creationWading)
  assert.deepEqual(checkpoint(server), before)
  server.applyCheckpoint(server.validateCheckpoint(saved))
  assert.equal(api.effectiveWading(entity), !creationWading)
  assert.equal(JSON.stringify([...manager.prototypes.get(String(entity.base.prototype)).base.flags]), prototypeFlags)
  assert.deepEqual([...entity.base.flags], flags)
  server.applyCheckpoint(server.validateCheckpoint(prebirth))
  server.publish()
  assert.equal(manager.entities.get(id) === entity, true)
  assert.equal(server.containerBirths.isActive(id), false)
  assert.equal(api.effectiveWading(entity), creationWading)
  assert.deepEqual([...entity.base.flags], flags)
  const proof = server.containerBirths.omittedFutureTerrain(),
    future = api.readOmittedFutureContainerTerrain(proof, manager, manager.entities)
  assert.deepEqual(
    future.map((row: any) => [row.id, row.wading]),
    [[id, creationWading]],
  )
  assert.equal(future[0].entity === entity, true)
  assert.equal(Object.isFrozen(future), true)
  assert.throws(
    () => api.readOmittedFutureContainerTerrain({ ...proof }, manager, manager.entities),
    /unreviewed|proof/i,
  )
  assert.equal(
    server.createCheckpoint().objectTerrain.objects.some((row: any) => row.id === id),
    false,
  )
  assert.equal((await f.command(server, 'save')).ok, true)
  const rewound = JSON.parse(await fs.readFile(path.join(f.directory, 'save.json'), 'utf8'))
  assert.deepEqual(rewound.originalContainers.births, [])
  assert.equal(
    rewound.objectTerrain.objects.some((row: any) => row.id === id),
    false,
  )
  const fresh = f.create()
  await fresh.loadWorld()
  assert.equal(fresh.world.entityManager.entities.has(id), false)
  assert.throws(
    () => api.readOmittedFutureContainerTerrain(proof, fresh.world.entityManager, fresh.world.entityManager.entities),
    /unreviewed|proof/i,
  )
  fresh.applyCheckpoint(fresh.validateCheckpoint(rewound))
  assert.equal(fresh.world.entityManager.entities.has(id), false, 'fresh rewind save needs no erased future allocation')
  assert.deepEqual(fresh.createCheckpoint().objectTerrain, rewound.objectTerrain)
  f.publish(server, f.birth(server))
  assert.equal(manager.entities.get(id) === entity, true)
  assert.equal(server.containerBirths.isActive(id), true)
  assert.equal(api.effectiveWading(entity), creationWading)
  assert.throws(
    () => api.readOmittedFutureContainerTerrain(proof, manager, manager.entities),
    /superseded|partition|proof/i,
  )
  await server.stop()
  fresh.applyCheckpoint(fresh.validateCheckpoint(saved))
  const restored = fresh.world.entityManager.entities.get(id)
  assert.equal(restored !== entity, true)
  assert.equal(api.effectiveWading(restored), !creationWading)
  assert.deepEqual([...restored.base.flags], flags)
  assert.deepEqual(fresh.createCheckpoint().objectTerrain, saved.objectTerrain)
  assert.equal(
    fresh.getSnapshot().critterTerrain.objects.some((row: any) => row.id === id),
    false,
  )
})
