// SPDX-License-Identifier: GPL-3.0-or-later
// Actual headless authority, Manager allocations, party/AI, raw source services,
// script transactions and checkpoints. The opt-in alpha replay uses local imports.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { tmpdir } = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { relocationSources } =
  require('./fixtures/relocation-state-world.cts') as import('./fixtures/relocation-state-world.cts').RelocationSourcesFixtures
const owned = require('../../../examples/travel-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..')
let api: any
before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {createAuthorityServer} from './server/authority/AuthorityServer';
    export {default as AuthorityClient} from './client/network/AuthorityClient';
    export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol';
    export {preparePartyPlacement} from './server/authority/AuthorityPartyPlacement';
    export {readAuthorityOriginalSourcePcPlanningOwners} from './server/authority/AuthorityOriginalSpellWorld';
    export {readAuthorityOriginalCurrentAid} from './server/authority/AuthorityOriginalCurrentAid';
    export {readAuthorityOriginalPcMotionInputs} from './server/authority/AuthorityOriginalPcMotionInputs';
    export {effectiveWading} from './shared/entity/EntityTerrain';
    export {default as Membership} from './server/authority/PartyMembership';
    export {default as Ai} from './server/authority/AuthorityAi';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-relocation-integration.ts',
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
  server: any
  directory: string | null
}
async function dispose(resources: Resources) {
  const server = resources.server,
    directory = resources.directory
  resources.server = null
  resources.directory = null
  if (server) {
    server.io = undefined
    await server.stop()
  }
  if (directory) await fs.rm(directory, { recursive: true, force: true })
}
function registerCleanup(t: import('node:test').TestContext, resources: Resources) {
  t.after(() => dispose(resources))
}
async function fixture(t: import('node:test').TestContext, missing: 'terrain' | 'townmap' | null = null) {
  const scratch = path.join(root, 'local-tmp/tests')
  await fs.mkdir(scratch, { recursive: true })
  const resources: Resources = {
    server: null,
    directory: await fs.mkdtemp(path.join(scratch, 'authority-relocation-')),
  }
  registerCleanup(t, resources)
  const directory = resources.directory!
  await fs.cp(path.join(root, 'examples/travel-workshop/data'), directory, { recursive: true })
  const source = relocationSources([owned.CAMP_MAP, owned.EXPEDITION_MAP])
  if (missing === 'terrain') source.terrain.sectors.splice(1, 1)
  if (missing === 'townmap') source.townmaps.sectors.splice(1, 1)
  for (const [name, bytes] of source.files) {
    const filename = path.join(directory, name)
    await fs.mkdir(path.dirname(filename), { recursive: true })
    await fs.writeFile(filename, bytes)
  }
  source.files.clear()
  await fs.writeFile(path.join(directory, 'rules/OriginalPositionTerrain.json'), JSON.stringify(source.terrain))
  await fs.writeFile(path.join(directory, 'rules/OriginalTownmaps.json'), JSON.stringify(source.townmaps))
  const sourceText = `module.exports={id:'travel:door',name:'Owned relocation state',realm:'server',entryPoints:{
    0(ctx){ctx.shared.variable(0).value++;ctx.ui.message('Arrival completed');ctx.game.actions.teleport(ctx.playerObject,5001,10,12);return {kind:'skip-default'};},
    1(ctx){ctx.game.teleport(ctx.playerObject,'Travel camp',[12,10]);return {kind:'skip-default'};},
    2(ctx){ctx.game.teleport(ctx.playerObject,'Travel camp',[3,5]);return {kind:'skip-default'};},
    3(ctx){ctx.game.teleport(ctx.playerObject,'Travel expedition',[3,5]);return {kind:'skip-default'};},
    4(ctx){ctx.game.teleport(ctx.playerObject,'Travel camp',[3,5]);return {kind:'skip-default'};}
  }};`
  const manifestPath = path.join(directory, 'scripts/manifest.json'),
    manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'))
  const entry = manifest.scripts.find((row: any) => row.id === 'travel:door')
  await fs.writeFile(path.join(directory, 'scripts', entry.compiled), sourceText)
  entry.sha256 = crypto.createHash('sha256').update(sourceText).digest('hex')
  await fs.writeFile(manifestPath, JSON.stringify(manifest))
  resources.server = api.createAuthorityServer({
    dataPath: directory,
    mapId: owned.CAMP_MAP,
    checkpointPath: path.join(directory, 'saved.json'),
  })
  await resources.server.loadWorld()
  const emitted: { room: string; event: string; data: any }[] = []
  resources.server.io = {
    sockets: { sockets: new Map() },
    to(room: string) {
      return {
        emit(event: string, data: unknown) {
          emitted.push({ room, event, data })
        },
      }
    },
  }
  const owner = { data: { joined: true, role: 'owner' } }
  const invoke = (entryLine: number) => ({
    scriptId: 'travel:door',
    attachmentId: `${owned.SCRIPTED_DOOR_ID}#1`,
    entryLine,
    playerId: '0',
    triggererId: '0',
    attacheeId: owned.SCRIPTED_DOOR_ID,
  })
  return {
    get server() {
      return resources.server
    },
    emitted,
    owner,
    prepare(entryLine = 0, fault = false) {
      return resources.server.scripts.engine.prepareDraft((draft: any) => {
        draft.invoke(invoke(entryLine))
        if (fault)
          draft.enlist({
            apply() {
              throw Error('Owned late relocation failure')
            },
            rollback() {},
          })
      })
    },
    async command(type: string, fields: object = {}) {
      const server = resources.server
      return server.command(owner, {
        version: api.AUTHORITY_PROTOCOL_VERSION,
        id: server.lastCommandId + 1,
        actorId: '0',
        mapEpoch: server.mapEpoch,
        type,
        ...fields,
      })
    },
    dispose: () => dispose(resources),
  }
}
const position = (entity: any) => [entity.base.location.x, entity.base.location.y]
const known = (server: any) => server.townmaps.snapshot().players[0].maps
const scalar = (server: any) => ({
  mapId: server.mapId,
  point: position(server.player),
  epochs: [server.mapEpoch, server.scriptEpoch],
  wet: api.effectiveWading(server.player),
  ownWading: Object.getOwnPropertyDescriptor(server.player, 'terrainWading'),
  known: known(server),
  scripts: server.scripts.snapshot(),
  ai: api.Ai.snapshotWorld(server.ais),
})

const nativeAlphaWorld = process.env.OPENARCANUM_ALPHA_NATIVE_WORLD
test('native alpha script relocation synchronizes centered motion, rolls back and resumes walking', {
  skip: !nativeAlphaWorld,
  timeout: 180_000,
}, async t => {
  const dataPath = path.resolve(nativeAlphaWorld!),
    town = 'Arcanum1-024-fixed',
    temple = 'Shrouded Hills-Panarii Temple Lev 1'
  const manifest = JSON.parse(await fs.readFile(path.join(dataPath, 'alpha-world-manifest.json'), 'utf8')) as {
    melee?: { dagger?: string }
  }
  const dagger = manifest.melee?.dagger
  const directory = await fs.mkdtemp(path.join(tmpdir(), 'alpha-native-relocation-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  const server = api.createAuthorityServer({
    dataPath,
    mapId: town,
    port: 0,
    checkpointPath: path.join(directory, 'saved.json'),
    scriptManifestPath: path.join(dataPath, 'scripts/alpha/manifest.json'),
    pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
  })
  let client: any, failure: unknown
  try {
    const session = await server.start()
    clearInterval(server.timer)
    server.timer = null
    const errors: string[] = []
    let observedMapEpoch = 0
    client = new api.AuthorityClient(
      { url: session.url, token: session.ownerToken, protocolVersion: api.AUTHORITY_PROTOCOL_VERSION },
      {
        onSnapshot(snapshot: { mapEpoch?: number }) {
          observedMapEpoch = snapshot.mapEpoch ?? 0
        },
        onError(error: unknown) {
          errors.push(String(error))
        },
      },
    )
    await client.start()
    const equipped = () =>
      server.equipment.checkpointState()?.slots.find((row: { slot: string }) => row.slot === 'weapon')?.itemId
    if (dagger) {
      assert.equal((await client.pickup('0', dagger, server.revision)).ok, true)
      assert.equal((await client.equip('0', dagger, 'weapon', server.revision)).ok, true)
      assert.equal(equipped(), dagger)
    }
    const actor = server.player,
      motion = server.pcMotionOwner,
      references = server.liveReferences
    let handle = references.handleFor(actor)
    const origin = position(actor),
      destination = [origin[0] - 1, origin[1]]
    const target = 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
    const engine = server.scripts.engine,
      resolver = engine.resolver,
      scriptId = 'owned:alpha-relocation-test'
    const definition = {
      id: scriptId,
      name: 'Owned relocation test',
      realm: 'server',
      entryPoints: {
        0(ctx: any) {
          ctx.game.teleport(ctx.playerObject, town, destination)
          return { kind: 'skip-default' }
        },
        1(ctx: any) {
          ctx.game.teleport(ctx.playerObject, temple, [83, 98])
          return { kind: 'skip-default' }
        },
        2(ctx: any) {
          ctx.game.teleport(ctx.playerObject, town, origin)
          return { kind: 'skip-default' }
        },
      },
    }
    engine.resolver = {
      ...resolver,
      resolve(id: string, realm: string) {
        return id === scriptId && realm === 'server' ? definition : resolver.resolve(id, realm)
      },
    }
    const read = () => ({
      physical: position(actor),
      motion: motion.snapshot(),
      word: motion.sourceCurrentAid(actor),
      ground: server.sourceGroundOrder.read(handle).pose.location,
      map: server.mapId,
      epochs: [server.mapEpoch, server.scriptEpoch],
    })
    const prepare = (entryLine = 0, fault = false) =>
      engine.prepareDraft((draft: any) => {
        draft.invoke({ scriptId, entryLine, playerId: '0', triggererId: '0', attacheeId: null, extraId: null })
        if (fault)
          draft.enlist({
            apply() {
              throw Error('Owned failure after native placement')
            },
            rollback() {},
          })
      })
    try {
      const before = read()
      assert.deepEqual(read(), before)
      // Exercise the real physical and native pose owners at the map boundary.
      // The route resumes after undo, since activation still has other owners.
      const templeMap = server.maps.get(temple),
        townMap = server.map,
        landing = [83, 98]
      const { currentAid, pcInputs } = api.readAuthorityOriginalSourcePcPlanningOwners(server.sourceSpellWorld, actor)
      const npc = [...server.world.entityManager.entities.values()].find(
        row => (row as { sourcePath: string }).sourcePath === target,
      )
      assert.ok(npc)
      const npcWord = api.readAuthorityOriginalCurrentAid(currentAid, npc)
      const inputs = api.readAuthorityOriginalPcMotionInputs(pcInputs)
      const descriptor = Object.getOwnPropertyDescriptor(actor, 'map')!
      const prepareMapPose = (map = templeMap, point = landing) =>
        motion.prepareCenteredPlacement(
          api.preparePartyPlacement([{ entity: actor, destination: map, position: point }]),
        )
      const mapPose = prepareMapPose(),
        superseded = prepareMapPose()
      Object.defineProperty(actor, 'map', { ...descriptor, value: templeMap })
      try {
        assert.throws(() => mapPose.apply(), /controlled allocation\/map registry changed/)
      } finally {
        Object.defineProperty(actor, 'map', descriptor)
      }
      mapPose.preflightApply()
      mapPose.apply()
      try {
        assert.equal(actor.map, templeMap)
        assert.deepEqual(position(actor), landing)
        assert.deepEqual(motion.snapshot().location, landing)
        assert.equal(motion.snapshot().revision, before.motion.revision + 1)
        assert.equal(motion.idleCheckpointSnapshot().mapId, temple)
        assert.equal(motion.sourceCurrentAid(actor), before.word)
        assert.deepEqual(api.readAuthorityOriginalPcMotionInputs(pcInputs), inputs)
        assert.equal(npc.map, townMap)
        assert.equal(api.readAuthorityOriginalCurrentAid(currentAid, npc), npcWord)
        assert.throws(() => superseded.apply(), /motion prefix was superseded/)
        const back = prepareMapPose(townMap, origin)
        back.apply()
        try {
          assert.equal(actor.map, townMap)
          assert.deepEqual(motion.snapshot().location, origin)
          assert.equal(motion.snapshot().revision, before.motion.revision + 2)
          assert.equal(motion.sourceCurrentAid(actor), before.word)
        } finally {
          back.rollback()
        }
        assert.equal(actor.map, templeMap)
        mapPose.preflightRollback()
      } finally {
        mapPose.rollback()
      }
      assert.deepEqual(Object.getOwnPropertyDescriptor(actor, 'map'), descriptor)
      assert.deepEqual(read(), before)
      await new Promise<void>(resolve => setImmediate(resolve))
      assert.throws(() => prepare(1, true).commit(), /Owned failure after native placement/)
      assert.deepEqual(read(), before)
      await new Promise<void>(resolve => setImmediate(resolve))
      const across = prepare(1)
      across.commit()
      try {
        const current = read()
        assert.equal(current.map, temple)
        assert.deepEqual(current.ground, landing)
        assert.deepEqual(
          current.epochs,
          before.epochs.map(epoch => epoch + 1),
        )
        assert.equal(
          server.eyeCandyPool.currentWordPresentation({
            epoch: server.scriptEpoch,
            mapId: temple,
            revision: server.revision,
          }).mapId,
          temple,
        )
        assert.deepEqual(
          server.eyeCandyPool.state('spell', temple).actors.map((row: { id: string }) => row.id),
          ['0'],
        )
      } finally {
        across.rollback()
      }
      assert.deepEqual(read(), before)
      await new Promise<void>(resolve => setImmediate(resolve))
      assert.throws(() => prepare(0, true).commit(), /Owned failure after native placement/)
      assert.deepEqual(read(), before)
      await new Promise<void>(resolve => setImmediate(resolve))
      const reversible = prepare()
      reversible.commit()
      assert.deepEqual(read().ground, destination)
      assert.deepEqual(read().motion.location, destination)
      reversible.rollback()
      assert.deepEqual(read(), before)
      await new Promise<void>(resolve => setImmediate(resolve))

      const commit = prepare()
      commit.commit()
      commit.flushEffects()
      assert.deepEqual(commit.publicationErrors, [])
      const after = read()
      assert.deepEqual(after.physical, destination)
      assert.deepEqual(after.motion.location, destination)
      assert.deepEqual(after.ground, destination)
      assert.deepEqual(after.motion.locomotion.screenOffset, [0, 0])
      assert.equal(after.motion.revision, before.motion.revision + 1)
      assert.equal(after.word, before.word)
      assert.deepEqual(after.epochs, before.epochs)
      assert.equal(references.resolve(handle).entity === actor, true)
      server.publish()
      const moved = await client.move('0', origin, false)
      assert.equal(moved.ok, true)
      assert.throws(() => prepare(), /idle motion owner/)
      for (let frame = 0; server.movement && frame < 30; frame++) {
        await server.advanceSimulationAsync(server.scriptTickAt + 250)
        await new Promise<void>(resolve => setImmediate(resolve))
        server.assertHealthyWorld()
      }
      assert.equal(server.movement, null)
      assert.deepEqual(read().physical, origin)
      assert.deepEqual(read().motion.location, origin)
      assert.deepEqual(read().ground, origin)

      const commitTrip = (entryLine: number) => {
        const trip = prepare(entryLine)
        trip.commit()
        trip.flushEffects()
        assert.deepEqual(trip.publicationErrors, [])
        server.publish()
      }
      commitTrip(1)
      await server.advanceSimulationAsync(server.scriptTickAt + 50)
      server.assertHealthyWorld()
      server.paused = true
      try {
        await server.checkpointStore.write(server.createCheckpoint())
      } finally {
        server.paused = false
      }
      commitTrip(2)
      server.paused = true
      try {
        server.applyCheckpoint(server.validateCheckpoint(await server.checkpointStore.read()))
      } finally {
        server.paused = false
      }
      handle = references.handleFor(actor)
      assert.equal(server.mapId, temple)
      assert.deepEqual(position(actor), landing)
      if (dagger) assert.equal(equipped(), dagger)
      assert.equal(server.eyeCandyPool.state('spell', temple).actors.length, 1)
      await server.advanceSimulationAsync(server.scriptTickAt + 50)
      server.assertHealthyWorld()
      commitTrip(2)
      assert.equal(server.mapId, town)
      assert.deepEqual(position(actor), origin)
      server.publish()
      for (let attempt = 0; observedMapEpoch !== server.mapEpoch && attempt < 100; attempt++)
        await new Promise<void>(resolve => setTimeout(resolve, 20))
      assert.equal(observedMapEpoch, server.mapEpoch)
      const stance = await client.combatMode('0', true, server.revision)
      assert.equal(stance.ok, true, JSON.stringify(stance))
      const strike = await client.attack('0', target, server.revision)
      assert.equal(strike.ok, true, JSON.stringify(strike))
      const queued = read()
      assert.throws(() => prepare(), /finish the active Source PC action/i)
      assert.deepEqual(read(), queued)
      assert.deepEqual(errors, [])
    } finally {
      engine.resolver = resolver
    }
  } catch (error) {
    failure = error
    if (error instanceof Error && error.cause) console.error(require('node:util').inspect(error.cause, { depth: 8 }))
    throw error
  } finally {
    client?.close()
    try {
      await server.stop()
    } catch (cleanup) {
      if (failure)
        throw new AggregateError([failure, cleanup], 'Native relocation and cleanup failed', { cause: failure })
      throw cleanup
    }
  }
})

test('actual script teleport samples destination Wading and discovers its map in the same commit', async t => {
  const f = await fixture(t),
    s = f.server,
    actor = s.player,
    manager = s.world.entityManager
  const before = scalar(s),
    transaction = f.prepare()
  assert.deepEqual(scalar(s), before)
  transaction.commit()
  assert.equal(s.player === actor, true)
  assert.equal(s.world.entityManager === manager, true)
  assert.equal(s.mapId, owned.EXPEDITION_MAP)
  assert.deepEqual(position(actor), [12, 10])
  assert.equal(api.effectiveWading(actor), true)
  assert.deepEqual([...actor.base.flags].includes('Wading'), false)
  assert.deepEqual(known(s), [
    { id: 1, cells: [36] },
    { id: 2, cells: [44] },
  ])
  assert.equal(s.map.getTile(12, 10).Pc['0'] === actor, true)
  const ack = await f.command('townmap')
  assert.equal(ack.ok, true, JSON.stringify(ack))
  assert.equal(ack.result.selected.id, 2)
  assert.deepEqual(
    ack.result.selected.cells.map((row: any) => row.index),
    [44],
  )
  assert.equal(ack.result.selected.currentCell, 44)
  assert.deepEqual(f.emitted, [], 'no private notification or presentation is emitted inside commit')
  transaction.flushEffects()
  assert.equal(s.scriptEffects.length, 1)
})
test('same-map relocation refreshes changed coordinates, and a same-coordinate map change still refreshes', async t => {
  const f = await fixture(t),
    s = f.server
  const same = f.prepare(1)
  same.commit()
  same.flushEffects()
  assert.equal(s.mapId, owned.CAMP_MAP)
  assert.deepEqual(position(s.player), [12, 10])
  assert.equal(api.effectiveWading(s.player), true)
  assert.deepEqual(known(s), [{ id: 1, cells: [36, 44] }])
  const dry = f.prepare(4)
  dry.commit()
  dry.flushEffects()
  assert.equal(api.effectiveWading(s.player), false)
  const away = f.prepare(3)
  away.commit()
  away.flushEffects()
  assert.deepEqual(position(s.player), [3, 5])
  assert.equal(s.mapId, owned.EXPEDITION_MAP)
  assert.equal(api.effectiveWading(s.player), true)
  assert.deepEqual(known(s), [
    { id: 1, cells: [36, 44] },
    { id: 2, cells: [36] },
  ])
})
test('unchanged same-map teleport preserves checkpoint bits and does not rediscover or resample', async t => {
  const f = await fixture(t),
    s = f.server,
    checkpoint = structuredClone(s.createCheckpoint())
  checkpoint.townmaps.players[0].maps = []
  checkpoint.objectTerrain.objects.find((row: any) => row.id === '0').wading = true
  s.applyCheckpoint(s.validateCheckpoint(checkpoint))
  assert.deepEqual(known(s), [])
  assert.equal(api.effectiveWading(s.player), true)
  const transaction = f.prepare(2)
  transaction.commit()
  transaction.flushEffects()
  assert.deepEqual(position(s.player), [3, 5])
  assert.deepEqual(known(s), [])
  assert.equal(api.effectiveWading(s.player), true)
})
test('a later script participant failure restores discovery, exact Wading override absence, pose and world services', async t => {
  const f = await fixture(t),
    s = f.server,
    before = scalar(s),
    camp = s.map
  assert.throws(() => f.prepare(0, true).commit(), /Owned late relocation failure/)
  assert.deepEqual(scalar(s), before)
  assert.equal(s.map === camp, true)
  assert.equal(s.map.getTile(3, 5).Pc['0'] === s.player, true)
  assert.equal(s.maps.get(owned.EXPEDITION_MAP).getTile(12, 10).Pc?.['0'] === undefined, true)
  assert.deepEqual(f.emitted, [])
  assert.deepEqual(s.scriptEffects, [])
})
test('actual travel wrapper preserves sticky cleanup faults after apply throws and refuses later physical rollback', async t => {
  const f = await fixture(t),
    s = f.server,
    actor = s.player,
    destination = s.maps.get(owned.EXPEDITION_MAP)
  const terrain = s.positionTerrain,
    townmaps = s.townmaps,
    beforeKnown = structuredClone(known(s))
  const terrainDescriptor = Object.getOwnPropertyDescriptor(terrain, 'prepareRefresh')
  const townmapDescriptor = Object.getOwnPropertyDescriptor(townmaps, 'prepareRefresh')
  const prepareTerrain = terrain.prepareRefresh
  const original = Error('Owned destination townmap preparation failure'),
    cleanup = Error('Owned terrain cleanup failure')
  let undoCalls = 0,
    townmapCalls = 0
  try {
    // Keep the real source/allocation-checked terrain participant. Only its
    // cleanup is replaced, so a real destination Wading value remains applied.
    terrain.prepareRefresh = function (this: any, entity: any, captured: readonly [number, number]) {
      const pending = prepareTerrain.call(this, entity, captured)
      return {
        ...pending,
        rollback() {
          undoCalls++
          throw cleanup
        },
      }
    }
    townmaps.prepareRefresh = function () {
      townmapCalls++
      throw original
    }
    const travel = s.preparePartyTravel(destination, [12, 10], {})
    let failure: unknown
    assert.throws(
      () => travel.apply(),
      error => {
        failure = error
        return error instanceof AggregateError && error.cause === original && error.errors.includes(cleanup)
      },
    )
    assert.equal(actor.map === destination && s.map === destination, true, 'physical destination remains installed')
    assert.deepEqual(position(actor), [12, 10])
    assert.equal(api.effectiveWading(actor), true)
    assert.equal(destination.getTile(12, 10).Pc['0'] === actor, true, 'destination occupancy remains installed')
    assert.equal(
      s.maps.get(owned.CAMP_MAP).getTile(3, 5).Pc?.['0'] === undefined,
      true,
      'source occupancy stays removed',
    )
    assert.deepEqual(known(s), beforeKnown)
    assert.deepEqual(f.emitted, [])
    // The outer script coordinator calls rollback after a participant's apply
    // throws. Both that path and a later explicit preflight must retain the
    // exact failure, rather than treating the wrapper's applied=false as clean.
    assert.throws(
      () => travel.preflightRollback?.(),
      error => error === failure,
    )
    assert.throws(
      () => travel.rollback(),
      error => error === failure,
    )
    assert.throws(
      () => travel.preflightRollback?.(),
      error => error === failure,
    )
    assert.throws(
      () => travel.rollback(),
      error => error === failure,
    )
    assert.equal(undoCalls, 1)
    assert.equal(townmapCalls, 1)
    assert.equal(actor.map === destination && s.map === destination, true, 'repeated cleanup cannot rewind placement')
    assert.deepEqual(position(actor), [12, 10])
    assert.equal(api.effectiveWading(actor), true)
  } finally {
    if (terrainDescriptor) Object.defineProperty(terrain, 'prepareRefresh', terrainDescriptor)
    else Reflect.deleteProperty(terrain, 'prepareRefresh')
    if (townmapDescriptor) Object.defineProperty(townmaps, 'prepareRefresh', townmapDescriptor)
    else Reflect.deleteProperty(townmaps, 'prepareRefresh')
  }
})
for (const missing of ['terrain', 'townmap'] as const)
  test(`uncovered destination ${missing} rejects the entire relocation after placement without leaking state`, async t => {
    const f = await fixture(t, missing),
      s = f.server,
      before = scalar(s)
    assert.throws(() => f.prepare().commit(), /captured terrain sector|captured source sector/)
    assert.deepEqual(scalar(s), before)
    assert.deepEqual(f.emitted, [])
    assert.deepEqual(s.scriptEffects, [])
  })
test('DisallowWading retains the original flag policy while townmap discovery still applies', async t => {
  const f = await fixture(t),
    s = f.server
  s.player.base.flags.set([...s.player.base.flags, 'DisallowWading'])
  const flags = [...s.player.base.flags],
    transaction = f.prepare()
  transaction.commit()
  transaction.flushEffects()
  assert.equal(api.effectiveWading(s.player), false)
  assert.deepEqual([...s.player.base.flags], flags)
  assert.deepEqual(
    known(s).map((row: any) => row.id),
    [1, 2],
  )
})
test('real travelling NPCs receive destination terrain with the PC and roll back with later failures', async t => {
  const f = await fixture(t),
    s = f.server
  const npc = [...s.world.entityManager.entities.values()].find(
    (entity: any) => entity.sourcePath === owned.GUIDE_ID,
  ) as any
  const definitions = [
    {
      objectId: owned.GUIDE_ID,
      policy: 'engine-hybrid-follow-v1',
      home: position(npc),
      label: 'Owned travelling guide',
      followDistance: 1,
      commandRange: 32,
      stepGameMs: 80,
      thinkGameMs: 80,
      switchMargin: 0.1,
      minCommitGameMs: 80,
    },
  ]
  const rules = JSON.parse(await fs.readFile(path.join(s.options.dataPath, 'rules/AiProfiles.json'), 'utf8'))
  // The workshop patroller has an authored companion policy, which deliberately
  // cannot migrate. Admit this separate real NPC through the dynamic-follower
  // constructor used by travelling party members; keep the other world rules.
  for (const [id, old] of s.ais as Map<string, any>) {
    const replacement = new api.Ai(
      s.maps.get(id),
      rules,
      new Map([['0', s.player]]),
      Reflect.get(old, 'isOpaque'),
      Reflect.get(old, 'navigation'),
      Reflect.get(old, 'reviewedBindings'),
      Reflect.get(old, 'combat'),
      definitions,
      undefined,
      Reflect.get(old, 'onTileArrival'),
    )
    old.dispose()
    s.ais.set(id, replacement)
  }
  s.ai = s.ais.get(s.mapId)
  const party = new api.Membership([
    { id: '0', type: 'Pc' },
    { id: owned.GUIDE_ID, type: 'Npc' },
  ])
  const membership = party.prepareBatch([{ kind: 'join', npcId: owned.GUIDE_ID, leaderId: '0', mode: 'force' }])
  const ai = api.Ai.prepareWorldFollowers(s.ais, membership.candidate, s.scripts.clockMs)
  membership.apply()
  ai.apply()
  s.originalSocial = { party, finalizeDraft() {} }
  const origin = position(npc),
    originMap = npc.map,
    before = scalar(s)
  assert.equal(api.effectiveWading(npc), false)
  assert.throws(() => f.prepare(0, true).commit(), /Owned late relocation failure/)
  assert.equal(npc.map === originMap, true)
  assert.deepEqual(position(npc), origin)
  assert.equal(api.effectiveWading(npc), false)
  assert.equal(Object.hasOwn(npc, 'terrainWading'), false)
  assert.deepEqual(scalar(s), before)
  const lateAi = f.prepare(),
    destinationAi = s.ais.get(owned.EXPEDITION_MAP)
  const agents = Object.getOwnPropertyDescriptor(destinationAi, 'agents')!
  Object.defineProperty(destinationAi, 'agents', { ...agents, writable: false })
  try {
    assert.throws(() => lateAi.commit(), /writable|descriptor/)
  } finally {
    Object.defineProperty(destinationAi, 'agents', agents)
  }
  assert.equal(npc.map === originMap, true)
  assert.deepEqual(position(npc), origin)
  assert.equal(Object.hasOwn(npc, 'terrainWading'), false)
  assert.deepEqual(scalar(s), before)
  const transaction = f.prepare()
  transaction.commit()
  transaction.flushEffects()
  assert.equal(npc.map === s.map, true)
  assert.equal(api.effectiveWading(npc), true)
  assert.equal(api.effectiveWading(s.player), true)
  assert.deepEqual(
    known(s),
    [
      { id: 1, cells: [36] },
      { id: 2, cells: [44] },
    ],
    'NPC formation slots do not discover additional cells',
  )
})
test('checkpoint restore keeps saved discoveries and terrain without destination re-exploration', async t => {
  const f = await fixture(t),
    s = f.server
  const transaction = f.prepare()
  transaction.commit()
  transaction.flushEffects()
  const saved = structuredClone(s.createCheckpoint())
  saved.townmaps.players[0].maps = [{ id: 1, cells: [36] }]
  saved.objectTerrain.objects.find((row: any) => row.id === '0').wading = false
  const back = f.prepare(4)
  back.commit()
  back.flushEffects()
  s.applyCheckpoint(s.validateCheckpoint(saved))
  assert.equal(s.mapId, owned.EXPEDITION_MAP)
  assert.deepEqual(position(s.player), [12, 10])
  assert.equal(api.effectiveWading(s.player), false)
  assert.deepEqual(known(s), [{ id: 1, cells: [36] }])
  assert.equal((await f.command('townmap')).result.selected.id, 1)
})
test('an advertised exit commits destination terrain and exploration before its published travel result', async t => {
  const f = await fixture(t),
    s = f.server
  const result = await f.command('travel', { targetId: owned.CAMP_EXIT_ID, expectedRevision: s.revision })
  assert.equal(result.ok, true)
  s.advanceMovement(s.movement.startedAt + 120000)
  assert.equal(s.lastCommand.status, 'completed')
  assert.equal(s.mapId, owned.EXPEDITION_MAP)
  assert.deepEqual(position(s.player), owned.EXPEDITION_START)
  assert.equal(api.effectiveWading(s.player), true)
  assert.deepEqual(known(s).find((row: any) => row.id === 2)?.cells, [27])
  assert.equal((await f.command('townmap')).result.selected.currentCell, 27)
})
