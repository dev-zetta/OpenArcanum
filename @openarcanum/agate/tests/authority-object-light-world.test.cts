// SPDX-License-Identifier: GPL-3.0-or-later
// Actual AuthorityServer/Manager, owned raw suppliers, script transactions and
// checkpoints. No network, GPU, native-pointer or Wine acceptance claim.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const owned =
  require('./fixtures/original-object-light-module.cts') as import('./fixtures/original-object-light-module.cts').OwnedOriginalObjectLightModuleFixtures
const root = path.resolve(__dirname, '../../..')
let api: any
before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {createAuthorityServer} from './server/authority/AuthorityServer'; export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-light-authority.ts',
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
const position = (actor: any) => [actor.base.location.x, actor.base.location.y]
const lights = (s: any) => s.objectLights.snapshot()
const owner = (s: any, sourcePath: string) => lights(s).owners.find((row: any) => row.sourcePath === sourcePath)
const nodes = (row: any) => row.state.nodes.filter((value: unknown) => value !== null)
function lightPose(row: any) {
  return { mapId: row.mapId, locations: nodes(row).map((node: any) => node.location) }
}
async function fixture(t: import('node:test').TestContext) {
  const scratch = path.join(root, 'local-tmp/tests')
  await fs.mkdir(scratch, { recursive: true })
  const directory = await fs.mkdtemp(path.join(scratch, 'authority-object-lights-'))
  const metadata = await owned.writeOriginalObjectLightModule(directory)
  const resources: { server: any; directory: string | null } = { server: null, directory }
  const stop = async () => {
    const server = resources.server
    resources.server = null
    if (server) {
      server.io = undefined
      await server.stop()
    }
  }
  t.after(async () => {
    await stop()
    const current = resources.directory
    resources.directory = null
    if (current) await fs.rm(current, { recursive: true, force: true })
  })
  const sourcePins = new Map<string, string>()
  const visit = async (current: string) => {
    for (const entry of await fs.readdir(current, { withFileTypes: true })) {
      const filename = path.join(current, entry.name)
      if (entry.isDirectory()) await visit(filename)
      else
        sourcePins.set(
          path.relative(directory, filename),
          createHash('sha256')
            .update(await fs.readFile(filename))
            .digest('hex'),
        )
    }
  }
  await visit(path.join(directory, 'source'))
  const start = async () => {
    if (resources.server) throw Error('Stop the previous owned authority first')
    const server = api.createAuthorityServer({
      dataPath: directory,
      mapId: metadata.mapIds[0],
      tickMs: 1000,
      checkpointPath: path.join(directory, 'saves/light-state.json'),
    })
    resources.server = server
    await server.loadWorld()
    server.io = {
      sockets: { sockets: new Map() },
      to() {
        return { emit() {} }
      },
    }
    return server
  }
  const command = (type: string, fields: object = {}) => {
    const server = resources.server
    return server.command(
      { data: { joined: true, role: 'owner' } },
      {
        version: api.AUTHORITY_PROTOCOL_VERSION,
        id: server.lastCommandId + 1,
        actorId: '0',
        mapEpoch: server.mapEpoch,
        type,
        ...fields,
      },
    )
  }
  const prepare = (entryLine = 0, lateFault = false) =>
    resources.server.scripts.engine.prepareDraft((draft: any) => {
      draft.invoke({
        scriptId: metadata.scriptId,
        attachmentId: metadata.doorId + '#1',
        entryLine,
        playerId: '0',
        triggererId: '0',
        attacheeId: metadata.doorId,
      })
      if (lateFault)
        draft.enlist({
          apply() {
            throw Error('Owned late light transaction failure')
          },
          rollback() {},
        })
    })
  const assertSources = async () => {
    for (const [name, expected] of sourcePins)
      assert.equal(
        createHash('sha256')
          .update(await fs.readFile(path.join(directory, name)))
          .digest('hex'),
        expected,
        name,
      )
  }
  return {
    ...metadata,
    directory,
    start,
    stop,
    command,
    prepare,
    assertSources,
    get server() {
      return resources.server
    },
  }
}
const scalar = (s: any) => ({
  mapId: s.mapId,
  point: position(s.player),
  epochs: [s.mapEpoch, s.scriptEpoch],
  lights: lights(s),
  ai: s.createCheckpoint().ai,
  scripts: s.scripts.snapshot(),
})

test('actual authority admits the complete raw owner/SEC catalog and publishes only pinned resources and opaque light IDs', async t => {
  const f = await fixture(t),
    s = await f.start(),
    snapshot = s.getSnapshot(),
    state = lights(s)
  assert.equal(state.owners.length, 4)
  assert.equal(state.statics.length, 2)
  assert.equal(nodes(owner(s, f.controlledSourcePath)).length, 5)
  assert.equal(nodes(owner(s, f.npcId)).length, 1)
  assert.equal(
    state.lists.reduce((sum: number, row: any) => sum + row.nodes.length, 0),
    8,
  )
  assert.equal(snapshot.version, api.AUTHORITY_PROTOCOL_VERSION)
  assert.equal(snapshot.objectLights.emitters.length, 7)
  const resourceKeys = new Set(snapshot.objectLights.resources.map((row: any) => row.key))
  for (const resource of snapshot.objectLights.resources) {
    for (const key of ['sourceHash', 'metaHash', 'stageHash', 'atlasHash'])
      assert.match(resource[key], /^[a-f0-9]{64}$/)
  }
  for (const emitter of snapshot.objectLights.emitters) {
    assert.match(emitter.id, /^light-/)
    assert.equal(resourceKeys.has(emitter.resource), true)
    assert.equal(Object.hasOwn(emitter, 'sourcePath'), false)
    assert.equal(Object.hasOwn(emitter, 'ownerId'), false)
  }
  assert.equal(
    snapshot.objectLights.emitters.some((row: any) => !row.enabled),
    true,
  )
  assert.equal(
    snapshot.objectLights.emitters.some((row: any) => row.dark),
    true,
  )
  assert.equal(JSON.stringify(snapshot.objectLights).includes(f.npcId), false)
  await f.assertSources()
  const service = s.objectLights
  await f.stop()
  assert.equal(s.objectLights, null)
  assert.throws(() => service.snapshot(), /disposed/)
})

test('idle authority ticks animate owned owner and SEC nodes while pause rebases without catch-up', async t => {
  let now = 10000
  t.mock.method(performance, 'now', () => now)
  const f = await fixture(t),
    s = await f.start()
  s.advanceSimulation(now)
  const initial = lights(s),
    initialAid = owner(s, f.controlledSourcePath).state.nodes[0].aid
  const revision = s.revision,
    mutationRevision = s.mutationRevision
  now += 20
  s.advanceSimulation(now)
  assert.equal(lights(s).clockMs, initial.clockMs + 160)
  assert.notEqual(owner(s, f.controlledSourcePath).state.nodes[0].aid, initialAid)
  assert.notEqual(lights(s).statics[0].aid, initial.statics[0].aid)
  assert.ok(s.revision > revision)
  assert.equal(s.mutationRevision, mutationRevision, 'Light animation must not expire unrelated private command views')
  assert.equal((await f.command('pause')).ok, true)
  const frozen = lights(s)
  now += 100000
  s.advanceSimulation(now)
  assert.deepEqual(lights(s), frozen)
  assert.equal((await f.command('resume')).ok, true)
  now += 20
  s.advanceSimulation(now)
  assert.equal(lights(s).clockMs, frozen.clockMs + 160)
  assert.equal(s.stopped, false)
  await f.assertSources()
})

test('ordinary PC and real AI NPC arrivals update logical node positions before publication', async t => {
  const f = await fixture(t),
    s = await f.start(),
    pc = s.player
  const ack = await f.command('move', { target: [4, 5] })
  assert.equal(ack.ok, true)
  assert.ok(s.movement)
  s.advanceMovement(s.movement.startedAt + 120000, false)
  assert.deepEqual(position(pc), [4, 5])
  assert.deepEqual(lightPose(owner(s, f.controlledSourcePath)), {
    mapId: f.mapIds[0],
    locations: Array.from({ length: 5 }, () => [4, 5]),
  })
  const npc = [...s.world.entityManager.entities.values()].find((row: any) => row.sourcePath === f.npcId) as any
  const initial = position(npc)
  let now = s.scriptTickAt
  for (let count = 0; count < 40 && position(npc).every((value, index) => value === initial[index]); count++) {
    now += 250
    s.advanceSimulation(now)
  }
  assert.equal(s.stopped, false)
  assert.notDeepEqual(position(npc), initial)
  assert.deepEqual(lightPose(owner(s, f.npcId)), { mapId: f.mapIds[0], locations: [position(npc)] })
  const published = s.getSnapshot().objectLights
  assert.equal(
    published.emitters.some(
      (row: any) => row.location[0] === npc.base.location.x && row.location[1] === npc.base.location.y,
    ),
    true,
  )
  await f.assertSources()
})

test('one script commit combines Off changes with cross-map teleport and rolls the complete light batch back on later failure', async t => {
  const f = await fixture(t),
    s = await f.start(),
    pc = s.player,
    manager = s.world.entityManager
  const preparePopulation = s.objectLights.preparePopulation,
    batches: { flags: number; moves: number }[] = []
  t.mock.method(s.objectLights, 'preparePopulation', function (this: any, changes: any) {
    batches.push({
      flags: changes.operations.filter((row: any) => row.kind === 'flags').length,
      moves: changes.operations.filter((row: any) => row.kind === 'move').length,
    })
    return preparePopulation.call(this, changes)
  })
  const before = scalar(s),
    transaction = f.prepare(0, true)
  assert.throws(() => transaction.commit(), /Owned late light transaction failure/)
  assert.deepEqual(scalar(s), before)
  assert.deepEqual(batches, [{ flags: 1, moves: 1 }])
  batches.length = 0
  const success = f.prepare()
  success.commit()
  success.flushEffects()
  assert.deepEqual(batches, [{ flags: 1, moves: 1 }])
  assert.equal(s.player === pc && s.world.entityManager === manager, true)
  assert.equal(s.mapId, f.mapIds[1])
  assert.deepEqual(position(pc), [4, 5])
  assert.deepEqual(lightPose(owner(s, f.controlledSourcePath)), {
    mapId: f.mapIds[1],
    locations: Array.from({ length: 5 }, () => [4, 5]),
  })
  assert.equal(owner(s, f.npcId).state.nodes[0].flags & 1, 1)
  assert.equal(
    s.getSnapshot().objectLights.emitters.length,
    6,
    'only destination static and the five travelling PC nodes publish',
  )
  assert.equal(
    lights(s)
      .lists.filter((row: any) => row.mapId === f.mapIds[0])
      .reduce((sum: number, row: any) => sum + row.nodes.length, 0),
    2,
  )
  await f.assertSources()
})

test('advertised travel moves the same PC allocation and all five lights between map sector lists', async t => {
  const f = await fixture(t),
    s = await f.start(),
    pc = s.player
  const ack = await f.command('travel', { targetId: f.outboundId, expectedRevision: s.revision })
  assert.equal(ack.ok, true)
  assert.ok(s.movement)
  s.advanceMovement(s.movement.startedAt + 120000, false)
  assert.equal(s.lastCommand.status, 'completed')
  assert.equal(s.player === pc, true)
  assert.equal(s.mapId, f.mapIds[1])
  assert.deepEqual(position(pc), [2, 5])
  assert.deepEqual(lightPose(owner(s, f.controlledSourcePath)), {
    mapId: f.mapIds[1],
    locations: Array.from({ length: 5 }, () => [2, 5]),
  })
  assert.equal(s.getSnapshot().objectLights.emitters.length, 6)
  await f.assertSources()
})

test('schema91 save/load restores animated lights, aliases, timers and exact poses in the same and a fresh authority', async t => {
  let now = 10000
  t.mock.method(performance, 'now', () => now)
  const f = await fixture(t),
    s = await f.start()
  s.advanceSimulation(now)
  now += 20
  s.advanceSimulation(now)
  const moved = f.prepare()
  moved.commit()
  moved.flushEffects()
  const saved = structuredClone(s.createCheckpoint())
  assert.equal(saved.version, 91)
  assert.equal(saved.objectLights.identity, lights(s).identity)
  assert.equal((await f.command('save')).ok, true)
  const reset = f.prepare(2)
  reset.commit()
  reset.flushEffects()
  now += 20
  s.advanceSimulation(now)
  assert.notDeepEqual(lights(s), saved.objectLights)
  assert.equal((await f.command('load')).ok, true)
  assert.equal(s.mapId, saved.mapId)
  assert.deepEqual(position(s.player), saved.actor.location)
  assert.deepEqual(lights(s), saved.objectLights)
  await f.stop()
  const fresh = await f.start()
  assert.equal((await f.command('load')).ok, true)
  assert.equal(fresh.mapId, saved.mapId)
  assert.deepEqual(position(fresh.player), saved.actor.location)
  assert.deepEqual(lights(fresh), saved.objectLights)
  await f.assertSources()
})

test('invalid light checkpoint and stale prepared restore reject before any live physical or logical changes', async t => {
  const f = await fixture(t),
    s = await f.start(),
    before = scalar(s),
    saved = structuredClone(s.createCheckpoint())
  const malformed = structuredClone(saved),
    controlled = malformed.objectLights.owners.find((row: any) => row.sourcePath === f.controlledSourcePath)
  assert.ok(controlled?.state.nodes[0])
  controlled.state.nodes[0].generation = 0
  assert.throws(
    () => s.validateCheckpoint(malformed),
    (error: any) => error?.code === 'CHECKPOINT_INVALID',
  )
  assert.deepEqual(scalar(s), before)
  const candidate = s.validateCheckpoint(saved),
    move = f.prepare(1)
  move.commit()
  move.flushEffects()
  const moved = scalar(s)
  assert.throws(
    () => s.applyCheckpoint(candidate),
    (error: any) => error?.code === 'CHECKPOINT_INVALID',
  )
  assert.deepEqual(scalar(s), moved)
  await f.assertSources()
})
module.exports = {}
