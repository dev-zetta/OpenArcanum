// SPDX-License-Identifier: GPL-3.0-or-later
// Actual authority startup over owned complete SEC/MOB/PRO source history.
// The Near case uses the exact Server provider and real Near adapter; this
// fixture has no conversation profile, so it does not claim original AI hookup.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const sourceFixtures =
  require('./fixtures/original-source-history.cts') as import('./fixtures/original-source-history.cts').OwnedOriginalSourceHistoryFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {createAuthorityServer, CHECKPOINT_SCHEMA_VERSION} from './server/authority/AuthorityServer'; export {CHECKPOINT_RULES_VERSION} from './server/authority/ContentIdentity';
    export * from './server/authority/OriginalFollowerWorld';
    export * from './server/authority/OriginalGroundSources';
    export * from './server/authority/OriginalGroundReferences';
    export * from './server/authority/OriginalRuntimeReferences';
    export {default as Manager} from './shared/entity/Manager';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-source-order-server.ts',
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

interface Resources {
  servers: any[] | null
}
function cleanup(directory: string, cell: Resources) {
  return async () => {
    const servers = cell.servers
    cell.servers = null
    try {
      if (servers)
        while (servers.length) {
          const server = servers.pop()
          await server.stop()
        }
    } finally {
      await fs.rm(directory, { recursive: true, force: true })
    }
  }
}
/** Finish and release the temporary source-validation world before a Server
 * loads the same owned bytes. No completed test hook retains that graph. */
async function writeModule(directory: string) {
  const raw = await sourceFixtures.createOriginalSourceHistoryFixture(api, {
    staticFlags: 4,
    staticSceneryFlags: 0x201,
  })
  try {
    const root = path.resolve(__dirname, '../../..')
    for (const name of ['16086.json', 'Prototypes/Pc/900001.json', 'rules/Progression.json']) {
      raw.files.set(name, await fs.readFile(path.join(root, 'examples/inventory-workshop/data', name)))
    }
    // The real component proxy requires the declared component on both the
    // prototype and instance. Near reads explicit ordinary Spell flags.
    for (const name of ['16086.json', 'Prototypes/Pc/900001.json']) {
      const actor = JSON.parse(raw.files.get(name)!.toString())
      actor.Spell = { flags: [] }
      raw.files.set(name, Buffer.from(JSON.stringify(actor)))
    }
    const equipment = JSON.parse(
      await fs.readFile(path.join(root, 'examples/inventory-workshop/data/rules/Equipment.json'), 'utf8'),
    )
    equipment.items = []
    raw.files.set('rules/Equipment.json', Buffer.from(JSON.stringify(equipment)))
    raw.files.set('rules/OriginalGroundSources.json', Buffer.from(JSON.stringify(raw.descriptor)))
    for (const [name, bytes] of raw.files) {
      const filename = path.join(directory, name)
      await fs.mkdir(path.dirname(filename), { recursive: true })
      await fs.writeFile(filename, bytes)
    }
  } finally {
    raw.close()
    raw.files.clear()
  }
}
async function moduleFixture(t: import('node:test').TestContext) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-source-order-server-')),
    resources: Resources = { servers: [] }
  t.after(cleanup(directory, resources))
  await writeModule(directory)
  await new Promise<void>(resolve => setImmediate(resolve))
  return {
    async create() {
      assert.equal(resources.servers?.length, 0, 'a previous Server must stop before its replacement boots')
      const server = api.createAuthorityServer({
        dataPath: directory,
        mapId: sourceFixtures.MAP,
        checkpointPath: path.join(directory, 'save.json'),
      })
      resources.servers!.push(server)
      await server.loadWorld()
      return server
    },
    async stop() {
      const server = resources.servers!.pop()
      if (server) await server.stop()
    },
  }
}
async function fixture(t: import('node:test').TestContext) {
  return (await moduleFixture(t)).create()
}
const pose = (actor: any) => [actor.base.location.x, actor.base.location.y]
const handleKey = (handle: any) => `${handle.low}:${handle.high}`
function member(server: any, actor: any) {
  return server.sourceGroundOrder.membership(server.liveReferences.handleFor(actor))
}
function sourceKeys(server: any, actors: readonly any[]) {
  const rows = server.liveReferences.snapshot().rows
  return actors.map(actor => {
    const handle = server.liveReferences.handleFor(actor)
    return rows.find((row: any) => handleKey(row.handle) === handleKey(handle))!.sourceRowKey
  })
}

test('actual Server adopts source arrays, journals ordinary PC movement and rewinds exact private links with checkpoint42', async t => {
  const server = await fixture(t),
    player = server.player,
    manager = server.world.entityManager,
    references = server.liveReferences,
    ledger = server.sourceGroundOrder,
    source = server.sourceHistory.maps[0]
  assert.equal(ledger !== null && server.spatialJournal !== null, true)
  assert.deepEqual(pose(player), [130, 258])
  const original = ledger.snapshot(),
    handle = references.handleFor(player),
    baselineMember = member(server, player)
  const queries = server.staticReferenceQueries
  assert.equal(queries !== null, true)
  assert.deepEqual(baselineMember, {
    loaded: { mapId: sourceFixtures.MAP, location: [130, 258] },
    find: { mapId: sourceFixtures.MAP, sector: [2, 4] },
  })
  for (const bucket of source.sectors[0].loaded) {
    const actors = server.originalLoadedObjectsAt(sourceFixtures.MAP, bucket.location)
    const expected = bucket.rows.filter(
      (key: string) => !(server.sourceHistory.objects.find((row: any) => row.key === key).baseFlags & 3),
    )
    assert.deepEqual(
      sourceKeys(server, actors).filter((key: string | null) => key !== null),
      expected,
    )
  }
  assert.equal(queries.diagnostics().activeQueries, 0)
  assert.equal(queries.diagnostics().sectorPins, 0)
  assert.equal(queries.diagnostics().queriesCreated, queries.diagnostics().queriesCleaned)
  const saved = server.createCheckpoint()
  assert.equal(saved.version, api.CHECKPOINT_SCHEMA_VERSION)
  assert.equal(saved.rulesVersion, api.CHECKPOINT_RULES_VERSION)
  assert.deepEqual(saved.sourceGroundOrder, original)
  const ack = await server.command(
    { data: { joined: true, role: 'owner' } },
    {
      version: AUTHORITY_PROTOCOL_VERSION,
      id: server.lastCommandId + 1,
      actorId: '0',
      type: 'move',
      target: [129, 258],
    },
  )
  assert.equal(ack.ok, true, JSON.stringify(ack))
  assert.equal(ack.status, 'accepted')
  assert.equal(server.movement !== null, true)
  server.advanceMovement(server.movement.startedAt + 120000, false)
  assert.deepEqual(pose(player), [129, 258])
  assert.equal(server.lastCommand.status, 'completed')
  assert.equal(server.movement === null && server.player === player && manager.entities.get(player.id) === player, true)
  assert.deepEqual(member(server, player), {
    loaded: { mapId: sourceFixtures.MAP, location: [129, 258] },
    find: baselineMember.find,
  })
  assert.equal(
    server.originalLoadedObjectsAt(sourceFixtures.MAP, [130, 258]).some((actor: any) => actor === player),
    false,
  )
  assert.equal(
    server.originalLoadedObjectsAt(sourceFixtures.MAP, [129, 258]).some((actor: any) => actor === player),
    true,
  )
  assert.equal(handleKey(references.handleFor(player)), handleKey(handle))
  assert.equal(server.staticReferenceQueries === queries, true)
  assert.equal(JSON.stringify(ledger.snapshot()) !== JSON.stringify(original), true)

  server.applyCheckpoint(server.validateCheckpoint(saved))
  assert.deepEqual(pose(player), [130, 258])
  assert.deepEqual(ledger.snapshot(), original)
  assert.equal(server.player === player && manager.entities.get(player.id) === player, true)
  assert.deepEqual(member(server, player), baselineMember)
  assert.equal(server.staticReferenceQueries === queries, true)
  assert.equal(queries.diagnostics().activeQueries, 0)
  assert.equal(queries.diagnostics().sectorPins, 0)
  assert.equal(queries.diagnostics().queriesCreated, queries.diagnostics().queriesCleaned)
  const publicFrame = server.getSnapshot({}),
    serialized = JSON.stringify(publicFrame)
  for (const name of ['sourceGroundOrder', 'sourceHistory', 'spatialJournal', 'objectReferences'])
    assert.equal(Object.hasOwn(publicFrame, name), false, name)
  for (const token of ['source-loaded-links-v1', 'sourceRowKey', 'mobileRecords'])
    assert.equal(serialized.includes(token), false, token)
})

test('actual Server acquired loaded provider preserves ordinary source order for the real Near adapter', async t => {
  const server = await fixture(t),
    map = server.map,
    manager = server.world.entityManager,
    scenery = server.originalLoadedObjectsAt(map.id, [131, 258]),
    expected = server.sourceHistory.maps[0].sectors[0].loaded.find(
      (bucket: any) => bucket.location[0] === 131 && bucket.location[1] === 258,
    ).rows
  assert.equal(scenery.length, 3)
  assert.deepEqual(sourceKeys(server, scenery), expected)
  assert.equal(
    scenery.every((actor: any) => actor.base.type === 'Scenery' && manager.entities.get(actor.id) === actor),
    true,
  )
  assert.deepEqual(
    scenery.map((actor: any) => actor.base.offset.x),
    [4, 2, 0],
    'adopted UnderAll order is not reinserted from final Manager order',
  )
  const spawn = server.originalLoadedObjectsAt(map.id, [130, 258])
  assert.equal(
    spawn.some((actor: any) => actor.base.flags.has('Off')),
    false,
    'the native ordinary query filters Off before execution resolution',
  )
  const queries: number[][] = [],
    world = api.createOriginalFollowerWorld(map, {
      canOpen: () => false,
      sourceOffset: (actor: any) => (actor.base.offset ? [actor.base.offset.x, actor.base.offset.y] : null),
      portalPermission() {
        throw Error('owned route reaches no portal')
      },
      loadedObjectsAt(location: readonly [number, number]) {
        queries.push([...location])
        return server.originalLoadedObjectsAt(map.id, location)
      },
    }),
    before = server.sourceGroundOrder.snapshot(),
    result = world.nearProbe(server.player, server.player, [1, 0], [130, 260])
  assert.equal(result.blockerPresent, true)
  assert.equal(result.blockerType, 2)
  assert.equal(
    queries.some(point => point[0] === 130 && point[1] === 260),
    true,
  )
  assert.equal(
    queries.some(point => point[0] === 131 && point[1] === 260),
    true,
  )
  assert.deepEqual(server.sourceGroundOrder.snapshot(), before, 'Near reads the maintained bucket without reinsertion')
  assert.throws(() => server.originalLoadedObjectsAt(map.id, [191, 320]), /complete already-loaded/)
  assert.equal(server.staticReferenceQueries.diagnostics().activeQueries, 0)
  assert.equal(server.staticReferenceQueries.diagnostics().sectorPins, 0)
})

test('actual Server excludes genuine Off and Destroyed source handles before the execution resolver', async t => {
  const server = await fixture(t),
    references = server.liveReferences,
    queries = server.staticReferenceQueries,
    off = [...server.world.entityManager.entities.values()].find(
      (actor: any) => actor !== server.player && actor.base.flags.has('Off'),
    ) as any,
    destroyed = server.originalLoadedObjectsAt(server.map.id, [131, 258])[0],
    resolver = references.resolve,
    offHandle = handleKey(references.handleFor(off)),
    destroyedHandle = handleKey(references.handleFor(destroyed)),
    resolved: string[] = []
  assert.equal(off !== undefined, true)
  assert.equal(destroyed.base.type, 'Scenery')
  // All projected loaded rows have real ECS aliases under this source profile.
  // A controlled resolver failure models unavailable execution for excluded
  // rows without forging a metadata-only loaded source capability.
  destroyed.base.flags.add('Destroyed')
  references.resolve = function (this: any, handle: any) {
    const key = handleKey(handle)
    resolved.push(key)
    if (key === offHandle || key === destroyedHandle) throw Error('excluded source handle reached execution resolution')
    return resolver.call(this, handle)
  }
  try {
    assert.equal(
      server.originalLoadedObjectsAt(server.map.id, pose(off)).some((actor: any) => actor === off),
      false,
    )
    assert.equal(
      server.originalLoadedObjectsAt(server.map.id, pose(destroyed)).some((actor: any) => actor === destroyed),
      false,
    )
    assert.equal(resolved.includes(offHandle) || resolved.includes(destroyedHandle), false)
    assert.equal(queries.diagnostics().activeQueries, 0)
    assert.equal(queries.diagnostics().sectorPins, 0)
    assert.equal(queries.diagnostics().queriesCreated, queries.diagnostics().queriesCleaned)
    assert.equal(
      member(server, off).loaded !== null && member(server, destroyed).loaded !== null,
      true,
      'filtering does not unlink either source row',
    )
  } finally {
    references.resolve = resolver
    destroyed.base.flags.remove('Destroyed')
  }
})

test('actual Server releases an acquired query on active resolution failure and never grants source-only metadata execution', async t => {
  const server = await fixture(t),
    references = server.liveReferences,
    queries = server.staticReferenceQueries,
    actor = server.originalLoadedObjectsAt(server.map.id, [131, 258])[0],
    handle = handleKey(references.handleFor(actor)),
    resolver = references.resolve,
    before = queries.diagnostics()
  references.resolve = function (this: any, value: any) {
    return handleKey(value) === handle ? null : resolver.call(this, value)
  }
  try {
    assert.throws(() => server.originalLoadedObjectsAt(server.map.id, pose(actor)), /no execution allocation/)
    const after = queries.diagnostics()
    assert.equal(after.queriesCreated, before.queriesCreated + 1)
    assert.equal(after.queriesCleaned, before.queriesCleaned + 1)
    assert.equal(after.activeQueries, 0)
    assert.equal(after.sectorPins, 0)
  } finally {
    references.resolve = resolver
  }
  assert.equal(
    server.originalLoadedObjectsAt(server.map.id, pose(actor)).some((row: any) => row === actor),
    true,
  )
  const metadata = references
      .snapshot()
      .rows.find(
        (row: any) =>
          row.memberKey === null &&
          row.sourceRowKey &&
          server.sourceHistory.objects.some((source: any) => source.key === row.sourceRowKey),
      ),
    source = server.sourceHistory.objects.find((row: any) => row.key === metadata?.sourceRowKey)
  assert.equal(metadata !== undefined && source !== undefined, true)
  assert.equal(
    references.resolve(metadata.handle) === null,
    true,
    'the genuine unprojected source row is metadata only',
  )
  const created = queries.diagnostics().queriesCreated
  assert.throws(() => server.originalLoadedObjectsAt(server.map.id, source.location), /complete already-loaded/)
  assert.equal(queries.diagnostics().queriesCreated, created, 'uncovered metadata creates no pretend query')
  assert.equal(queries.diagnostics().activeQueries, 0)
  assert.equal(queries.diagnostics().sectorPins, 0)
})

test('actual Server rejects wrong-map aliases before acquisition and disposes outstanding query lifetimes before references', async t => {
  const server = await fixture(t),
    queries = server.staticReferenceQueries,
    references = server.liveReferences,
    before = queries.diagnostics(),
    map = server.map
  assert.throws(() => server.originalLoadedObjectsAt('wrong-map-alias', [131, 258]), /active canonical map/)
  server.map = { id: map.id }
  try {
    assert.throws(() => server.originalLoadedObjectsAt(map.id, [131, 258]), /active canonical map/)
  } finally {
    server.map = map
  }
  assert.deepEqual(queries.diagnostics(), before)
  const query = queries.queryLocation({ low: 258, high: 131 }, 0x3ffff)
  assert.equal(queries.diagnostics().sectorPins, 1)
  await server.stop()
  assert.equal(server.staticReferenceQueries === null && server.liveReferences === null, true)
  assert.equal(queries.diagnostics().disposed, true)
  assert.equal(queries.diagnostics().sectorPins, 0)
  assert.throws(() => queries.handles(query), /disposed/)
  assert.throws(() => references.snapshot(), /disposed/)
})

test('a fresh Server restores saved loaded and Find order onto its own genuine allocations', async t => {
  const owned = await moduleFixture(t)
  let server = await owned.create()
  const ack = await server.command(
    { data: { joined: true, role: 'owner' } },
    {
      version: AUTHORITY_PROTOCOL_VERSION,
      id: server.lastCommandId + 1,
      actorId: '0',
      type: 'move',
      target: [129, 258],
    },
  )
  assert.equal(ack.ok, true, JSON.stringify(ack))
  assert.equal(ack.status, 'accepted')
  server.advanceMovement(server.movement.startedAt + 120000, false)
  assert.deepEqual(pose(server.player), [129, 258])
  assert.equal(server.lastCommand.status, 'completed')
  const saved = structuredClone(server.createCheckpoint()),
    previousManager = new WeakRef<object>(server.world.entityManager),
    previousLease = server.world.entityManager.captureEntityAllocation(server.player)
  await owned.stop()
  server = null
  assert.equal(previousLease.isCurrent(), false, 'stopped allocation cannot authorize the replacement world')
  await new Promise<void>(resolve => setImmediate(resolve))
  server = await owned.create()
  assert.equal(server.world.entityManager === previousManager.deref(), false)
  assert.deepEqual(pose(server.player), [130, 258], 'the fresh host begins at its independently loaded source spawn')
  const baseline = server.sourceGroundOrder.snapshot(),
    malformed = structuredClone(saved),
    bucket = malformed.sourceGroundOrder.loaded.find((row: any) => row.keys.length > 0)
  assert.equal(bucket !== undefined, true)
  bucket.keys.push(bucket.keys[0])
  assert.throws(
    () => server.validateCheckpoint(malformed),
    (error: any) => error.code === 'CHECKPOINT_INVALID',
  )
  assert.deepEqual(pose(server.player), [130, 258])
  assert.deepEqual(server.sourceGroundOrder.snapshot(), baseline)

  server.applyCheckpoint(server.validateCheckpoint(saved))
  assert.deepEqual(pose(server.player), [129, 258])
  const restored = server.sourceGroundOrder.snapshot(),
    references = server.liveReferences,
    playerHandle = references.handleFor(server.player),
    savedPlayer = saved.objectReferences.rows.find((row: any) => row.type === 'Pc')
  assert.deepEqual(restored.loaded, saved.sourceGroundOrder.loaded)
  assert.deepEqual(restored.find, saved.sourceGroundOrder.find)
  assert.equal(handleKey(playerHandle), handleKey(savedPlayer.handle))
  assert.equal(references.snapshot().namespace, saved.objectReferences.namespace)
  assert.equal(references.resolve(playerHandle)?.entity === server.player, true)
  assert.equal(server.world.entityManager.entities.get(server.player.id) === server.player, true)
  for (const row of saved.objectReferences.rows) {
    const resolved = references.resolve(row.handle)
    if (row.memberKey === null)
      assert.equal(resolved === null, true, 'source-only metadata never gains an execution allocation')
    else
      assert.equal(
        resolved !== null &&
          resolved.entity.manager === server.world.entityManager &&
          server.world.entityManager.entities.get(resolved.entity.id) === resolved.entity,
        true,
        'saved handles bind this fresh Manager only',
      )
  }
  assert.equal(previousLease.isCurrent(), false)
  assert.equal(
    server.originalLoadedObjectsAt(sourceFixtures.MAP, [129, 258]).some((actor: any) => actor === server.player),
    true,
  )
})

test('simulation stops before the script tick when movement catches an actual ScriptEngine undo-barrier fault', async t => {
  const server = await fixture(t),
    engine = server.scripts.engine
  let applied = 0,
    undone = 0,
    movementCalls = 0,
    laterTicks = 0,
    caughtCode: string | undefined
  const transaction = engine.prepareDraft((draft: any) =>
    draft.enlist({
      rollbackBarrier: true,
      apply() {
        applied++
      },
      preflightRollback() {
        throw Error('owned expired spatial destination')
      },
      rollback() {
        undone++
      },
    }),
  )
  const originalTick = server.scripts.tick
  server.scripts.tick = function (this: any, ...args: unknown[]) {
    laterTicks++
    return originalTick.apply(this, args)
  }
  // Model the real movement boundary's catch-and-return policy, while the
  // actual world ScriptEngine owns the failed participant and fatal state.
  server.advanceMovement = () => {
    movementCalls++
    try {
      transaction.commit()
      transaction.rollback()
    } catch (error) {
      caughtCode = (error as { code?: string }).code
    }
    return true
  }
  assert.doesNotThrow(() => server.advanceSimulation(server.scriptTickAt + 1))
  assert.equal(movementCalls, 1)
  assert.equal(applied, 1)
  assert.equal(undone, 0)
  assert.equal(caughtCode, 'ROLLBACK_FAILED')
  assert.equal(engine.failure?.code, 'ROLLBACK_FAILED')
  assert.equal(laterTicks, 0, 'the fatal movement callback cannot enter the subsequent script scheduler')
  assert.equal(server.stopped, true)
  await server.stop()
  assert.equal(
    server.liveReferences === null && server.sourceGroundOrder === null && server.spatialJournal === null,
    true,
  )
  assert.equal(server.world.entityManager.entities.size, 0, 'actual teardown releases the world after the fault')
})
