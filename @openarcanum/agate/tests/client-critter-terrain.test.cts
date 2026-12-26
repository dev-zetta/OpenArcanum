// SPDX-License-Identifier: GPL-3.0-or-later
// Real pooled Manager and client projection participants; no render or retail
// terrain claim. Source flags remain independent from instance presentation.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] },
  path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents: `export * from './client/ClientCritterTerrain'; export * from './client/ClientGeneratedNpcs';
    export {syncRemoteCoopAvatars} from './client/engine/session-and-world';
    export {effectiveWading} from './shared/entity/EntityTerrain'; export {default as ClientEngine} from './client/ClientEngine';
    export {default as AuthorityClient} from './client/network/AuthorityClient'; export {default as Manager} from './shared/entity/Manager';
    export {default as World} from './shared/GameWorld';
    export {default as Location} from './shared/Location'; export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-client-critter-terrain.ts',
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
const fixedId = 'Owned/Npc/fixed.json',
  bornId = 'runtime/Npc/owned/1',
  home = 'Owned home',
  away = 'Owned away'
const terrain = (...rows: [string, boolean][]) => ({
  version: 1,
  objects: rows.map(([id, wading]) => ({ id, wading })),
})
const published = (extra: any = {}) => ({
  actors: [{ id: '0' }],
  npcs: [{ id: fixedId }],
  managedNpcs: { objects: [{ id: fixedId }] },
  generatedNpcs: { objects: [] },
  ...extra,
})
const emptyNative = () => ({ version: 1, templates: [], objects: [] })
function frame(revision = 1, extra: any = {}): any {
  return {
    version: api.AUTHORITY_PROTOCOL_VERSION,
    revision,
    mutationRevision: revision,
    mapId: home,
    scriptEpoch: 1,
    scriptObjects: [],
    actors: [{ id: '0', location: [2, 5] }],
    managedNpcs: { version: 1, objects: [] },
    generatedNpcs: emptyNative(),
    nativeItems: emptyNative(),
    nativeContainers: emptyNative(),
    itemLifecycle: { version: 1, objects: [] },
    npcs: [],
    critterTerrain: terrain(['0', false]),
    ...extra,
  }
}
async function fixture(
  t: import('node:test').TestContext,
  options: { deferPlayer?: boolean; rawWading?: boolean } = {},
) {
  const events = new EventEmitter(),
    documents = new Map<string, any>()
  const npcRaw = {
    Base: {
      type: 'Npc',
      prototype: 17001,
      location: [3, 5],
      offset: [0, 0],
      flags: ['Off', ...(options.rawWading ? ['Wading'] : [])],
    },
    Visual: {
      classes: {
        current: {
          type: 'Critter',
          race: 'OwnedGuide',
          gender: 'Male',
          armor: 'None',
          shield: 'None',
          weapon: 'Unarmed',
          animation: 'Stand',
          stage: 'SouthEast',
        },
      },
      render: { flags: [] },
    },
    Critter: { flags: [], inventory: [], inventoryIndex: 0 },
    Npc: { flags: [], waypoints: [] },
  }
  const pcRaw = {
    Base: { type: 'Pc', prototype: 10001, location: [2, 5], offset: [0, 0], flags: [] },
    Critter: { flags: [], inventory: [], inventoryIndex: 0 },
    Pc: { flags: [] },
  }
  documents.set('npc', npcRaw)
  documents.set('pc', pcRaw)
  const logger = Object.getOwnPropertyDescriptor(globalThis, 'lll')
  Object.defineProperty(globalThis, 'lll', { value: () => {}, configurable: true, writable: true })
  let manager: any
  try {
    manager = new api.Manager({
      options: { standaloneMode: true },
      events,
      assetLoader: {
        async loadJsonFile(name: string) {
          return structuredClone(documents.get(name))
        },
      },
    })
  } finally {
    if (logger) Object.defineProperty(globalThis, 'lll', logger)
    else Reflect.deleteProperty(globalThis, 'lll')
  }
  await manager.loadPrototype('17001', 'npc')
  await manager.loadPrototype('10001', 'pc')
  const makeMap = (id: string) => {
    const tiles = new Map<string, any>(),
      sectors = new Map<string, any>(),
      map: any = {
        id,
        width: 2,
        height: 1,
        world: { events },
        entityManager: manager,
        getTile(x: number, y: number) {
          const k = `${x},${y}`
          if (!tiles.has(k)) tiles.set(k, { outdoor: true })
          return tiles.get(k)
        },
        getSectorFromLocation(point: any) {
          const k = `${point.sectorX},${point.sectorY}`
          if (!sectors.has(k)) {
            const entities = new Map()
            sectors.set(k, {
              entities,
              addEntity(entity: any) {
                entities.set(entity.id, entity)
                map.getTile(entity.base.location.x, entity.base.location.y)[entity.base.type] = { [entity.id]: entity }
              },
            })
          }
          return sectors.get(k)
        },
      }
    return map
  }
  const source = makeMap(home),
    destination = makeMap(away),
    maps = new Map([
      [home, source],
      [away, destination],
    ])
  const place = (entity: any) => {
    entity.map = source
    source.getTile(entity.base.location.x, entity.base.location.y)[entity.base.type] = { [entity.id]: entity }
    source.getSectorFromLocation(entity.base.location).entities.set(entity.id, entity)
  }
  const seed = await manager.newEntity('fixed-runtime', structuredClone(npcRaw))
  seed.sourcePath = fixedId
  place(seed)
  let player: any
  const createPlayer = async () => {
    player = await manager.newEntity('0', structuredClone(pcRaw))
    player.sourcePath = '16086.json'
    place(player)
    return player
  }
  if (!options.deferPlayer) await createPlayer()
  const templateHash = createHash('sha256').update(api.generatedNpcTemplateText(seed)).digest('hex')
  const templates = await api.captureGeneratedNpcTemplates([{ sourceId: fixedId, templateHash, entity: seed }])
  const generated = () => ({
    version: 1,
    templates: [{ sourceId: fixedId, templateHash }],
    objects: [{ id: bornId, sourceId: fixedId, templateHash, mapId: home, location: [4, 5], off: false }],
  })
  const client = Object.create(api.ClientEngine.prototype)
  client.world = { maps, entityManager: manager }
  client.player = player
  client.map = source
  client.stopped = false
  client.ready = false
  client.generatedNpcTemplates = templates
  client.generatedNpcTemplateSignature = JSON.stringify(generated().templates)
  client.scene = {}
  client.npcVisualEpoch = 0
  client.nativeItemVisualEpoch = 0
  client.nativeContainerVisualEpoch = 0
  client.npcDirections = new Map()
  client.npcPoses = new Map()
  client.nativeItemSpriteLoads = new Map()
  client.nativeContainerSpriteLoads = new Map()
  t.after(() => {
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
  })
  const snapshot = (wading: boolean, born = false): any =>
    frame(1, {
      managedNpcs: { version: 1, objects: [{ id: fixedId, mapId: home, location: [3, 5] }] },
      generatedNpcs: born ? generated() : { version: 1, templates: generated().templates, objects: [] },
      critterTerrain: terrain(
        ['0', wading],
        [fixedId, wading],
        ...(born ? [[bornId, wading] as [string, boolean]] : []),
      ),
    })
  const prepare = (value: any = snapshot(true)) => client.prepareNpcWorld(value, source)
  return {
    manager,
    seed,
    get player() {
      return player
    },
    createPlayer,
    source,
    destination,
    maps,
    npcRaw,
    pcRaw,
    client,
    snapshot,
    prepare,
    generated,
    templates,
    templateHash,
    simple: (value: any) => api.prepareCritterTerrain(value, manager, manager.entities, { actorIds: new Set(['0']) }),
  }
}

test('wire is exact detached and complete over published IDs without duplicate pose disclosures', () => {
  const ids = api.publishedCritterTerrainIds(published()),
    input = terrain(['0', false], [fixedId, true]),
    parsed = api.readCritterTerrainSnapshot(input, ids)
  input.objects[0]!.wading = true
  input.objects.pop()
  assert.equal(parsed.objects.length, 2)
  assert.equal(parsed.objects[0].wading, false)
  assert.equal(Object.isFrozen(parsed.objects[0]), true)
  assert.equal([...ids].join(','), `0,${fixedId}`)
  assert.equal(JSON.stringify(parsed).includes('inventory'), false)
  assert.equal(Object.keys(parsed.objects[0]).join(','), 'id,wading')
})
test('missing extra private malformed and duplicate terrain rows reject before any callback', () => {
  const ids = api.publishedCritterTerrainIds(published())
  let gets = 0
  const accessor = {
    id: fixedId,
    get wading() {
      gets++
      return true
    },
  }
  for (const value of [
    undefined,
    null,
    { version: 2, objects: [] },
    { ...terrain(['0', false], [fixedId, true]), flags: [] },
    terrain(['0', false]),
    terrain(['0', false], [fixedId, true], ['hidden-npc', false]),
    terrain(['0', false], [fixedId, true], [fixedId, false]),
    {
      version: 1,
      objects: [
        { id: '0', wading: false },
        { id: fixedId, wading: 1 },
      ],
    },
    { version: 1, objects: [{ id: '0', wading: false }, accessor] },
    {
      version: 1,
      objects: [
        { id: '0', wading: false },
        { id: fixedId, wading: true, mapId: home },
      ],
    },
  ])
    assert.throws(() => api.readCritterTerrainSnapshot(value, ids), /critter terrain/)
  assert.equal(gets, 0)
  assert.throws(() => api.publishedCritterTerrainIds(published({ npcs: [{ id: '0' }] })), /ambiguous/)
})
test('real PC and fixed NPC overrides commit and rollback atomically without changing imported flags', async t => {
  const f = await fixture(t),
    pcSet = f.player.base.flags._set,
    npcSet = f.seed.base.flags._set,
    prepared = f.simple(terrain(['0', true], [fixedId, true]))
  assert.equal(api.effectiveWading(f.player), false)
  assert.equal(prepared.changed.size, 2)
  prepared.apply()
  assert.equal(api.effectiveWading(f.player), true)
  assert.equal(api.effectiveWading(f.seed), true)
  assert.equal(f.player.base.flags._set === pcSet, true)
  assert.equal(f.seed.base.flags._set === npcSet, true)
  assert.equal(npcSet.has('Wading'), false)
  prepared.preflightRollback()
  prepared.rollback()
  assert.equal(Object.hasOwn(f.player, 'terrainWading'), false)
  assert.equal(Object.hasOwn(f.seed, 'terrainWading'), false)
  assert.equal(api.effectiveWading(f.seed), false)
})
test('same-location wet dry and rewind snapshots overwrite runtime state while preserving the raw source Wading bit', async t => {
  const f = await fixture(t, { rawWading: true }),
    raw = f.seed.base.flags._set
  f.simple(terrain([fixedId, false])).apply()
  assert.equal(api.effectiveWading(f.seed), false)
  assert.equal(raw.has('Wading'), true)
  f.simple(terrain([fixedId, true])).apply()
  assert.equal(api.effectiveWading(f.seed), true)
  f.simple(terrain([fixedId, false])).apply()
  assert.equal(api.effectiveWading(f.seed), false)
  assert.equal(f.seed.base.flags._set === raw, true)
  assert.equal(f.seed.base.location.x, 3)
})
test('late allocation component or instance-override drift rejects before the first terrain write', async t => {
  for (const kind of ['component', 'override', 'source-flags'] as const) {
    const f = await fixture(t),
      base = f.seed.base,
      prepared = f.simple(terrain(['0', true], [fixedId, true]))
    if (kind === 'component') Reflect.set(f.seed, 'base', { ...f.seed.base })
    if (kind === 'override') f.seed.terrainWading = false
    if (kind === 'source-flags') f.seed.base.flags.add('Wading')
    assert.throws(() => prepared.apply(), /superseded/)
    assert.equal(Object.hasOwn(f.player, 'terrainWading'), false)
    if (kind === 'component') Reflect.set(f.seed, 'base', base)
  }
})
test('real pooled same-object ABA cannot revive a prepared terrain lease even with restored aliases', async t => {
  const f = await fixture(t),
    prepared = f.simple(terrain(['0', true])),
    base = f.player.base,
    source = f.player.sourcePath
  f.manager.removeEntity(f.player)
  const replacement = await f.manager.newEntity('0', structuredClone(f.pcRaw))
  replacement.sourcePath = source
  replacement.map = f.source
  Reflect.set(replacement, 'base', base)
  assert.equal(replacement === f.player, true)
  assert.throws(() => prepared.apply(), /superseded/)
  assert.equal(Object.hasOwn(replacement, 'terrainWading'), false)
})
test('rollback rejects a later override without clobbering accepted state', async t => {
  const f = await fixture(t),
    first = f.simple(terrain(['0', true]))
  first.apply()
  f.simple(terrain(['0', false])).apply()
  assert.throws(() => first.rollback(), /superseded/)
  assert.equal(api.effectiveWading(f.player), false)
})
test('generated birth stages its runtime override before publication and preserves template flags and hash', async t => {
  const f = await fixture(t),
    before = f.seed.base.flags._set
  const tx = api.prepareGeneratedNpcs(f.generated(), f.manager, f.maps, f.templates, {
      wading: new Map([[bornId, true]]),
    }),
    born = tx.births[0]
  assert.equal(Object.hasOwn(born, 'terrainWading'), false)
  tx.apply()
  assert.equal(api.effectiveWading(born), true)
  assert.equal(born.base.flags.has('Wading'), false)
  tx.preflightRollback()
  tx.publish()
  assert.equal(f.seed.base.flags._set === before, true)
  assert.equal(createHash('sha256').update(api.generatedNpcTemplateText(f.seed)).digest('hex'), f.templateHash)
  const dry = api.prepareGeneratedNpcs(f.generated(), f.manager, f.maps, f.templates, {
    pinned: tx.roster,
    wading: new Map([[bornId, false]]),
  })
  dry.apply()
  assert.equal(api.effectiveWading(born), false)
  dry.rollback()
  assert.equal(api.effectiveWading(born), true)
})
test('generated late rollback removes a first birth override and releases only its owned allocation', async t => {
  const f = await fixture(t),
    before = f.manager.entities.size
  const tx = api.prepareGeneratedNpcs(f.generated(), f.manager, f.maps, f.templates, {
      wading: new Map([[bornId, true]]),
    }),
    born = tx.births[0]
  tx.apply()
  tx.preflightRollback()
  tx.rollback()
  tx.discard()
  assert.equal(f.manager.entities.size, before)
  assert.equal(f.manager.entities.has(bornId), false)
  assert.equal(f.manager.entities.get(f.seed.id) === f.seed, true)
  const reused = await f.manager.newEntity('owned-reused', structuredClone(f.npcRaw))
  reused.sourcePath = 'owned-reused.json'
  reused.map = f.source
  assert.equal(reused === born, true)
  assert.equal(Object.hasOwn(reused, 'terrainWading'), false, 'Manager reuse clears instance state')
})
test('actual ClientEngine world batch commits PC fixed and newly staged generated terrain together', async t => {
  const f = await fixture(t),
    candidate = f.prepare(f.snapshot(true, true))
  assert.equal(Object.hasOwn(f.player, 'terrainWading'), false)
  assert.equal(f.manager.entities.has(bornId), false)
  f.client.commitAuthorityWorldProjection(candidate)
  const born = f.manager.entities.get(bornId)!
  assert.equal(api.effectiveWading(f.player), true)
  assert.equal(api.effectiveWading(f.seed), true)
  assert.equal(api.effectiveWading(born), true)
  assert.equal(f.player.base.flags.has('Wading'), false)
  assert.equal(born.base.flags.has('Wading'), false)
  const dry = f.prepare(f.snapshot(false, true))
  f.client.commitAuthorityWorldProjection(dry)
  assert.equal(api.effectiveWading(f.player), false)
  assert.equal(api.effectiveWading(born), false)
  assert.equal(f.manager.entities.get(bornId) === born, true)
})
test('a late world-batch participant fault rolls back generated registration and every terrain override', async t => {
  const f = await fixture(t),
    candidate = f.prepare(f.snapshot(true, true)),
    applied = candidate.terrain.apply.bind(candidate.terrain)
  candidate.terrain.apply = () => {
    applied()
    throw Error('owned late terrain participant')
  }
  assert.throws(() => f.client.commitAuthorityWorldProjection(candidate), /owned late terrain participant/)
  assert.equal(f.manager.entities.has(bornId), false)
  assert.equal(Object.hasOwn(f.player, 'terrainWading'), false)
  assert.equal(Object.hasOwn(f.seed, 'terrainWading'), false)
})
test('initial NPC state can commit before PC allocation and the deferred actor is applied before first attachment', async t => {
  const f = await fixture(t, { deferPlayer: true }),
    snapshot = f.snapshot(true)
  f.client.commitAuthorityWorldProjection(f.prepare(snapshot))
  assert.equal(api.effectiveWading(f.seed), true)
  const player = await f.createPlayer()
  f.client.player = player
  const row = api
    .readCritterTerrainSnapshot(snapshot.critterTerrain, api.publishedCritterTerrainIds(snapshot))
    .objects.filter((value: any) => value.id === player.id)
  api
    .prepareCritterTerrain({ version: 1, objects: row }, f.manager, f.manager.entities, { actorIds: new Set(['0']) })
    .apply()
  assert.equal(api.effectiveWading(player), true)
  assert.equal(player.base.flags.has('Wading'), false)
})
test('AuthorityClient binds terrain to the complete frame and ignores stale packets while accepting rewind epochs', () => {
  const seen: boolean[] = [],
    errors: Error[] = [],
    client = new api.AuthorityClient(
      { protocolVersion: api.AUTHORITY_PROTOCOL_VERSION, url: 'http://127.0.0.1:1', token: 'owned' },
      {
        onSnapshot(value: any) {
          seen.push(value.critterTerrain.objects[0].wading)
        },
        onError(error: Error) {
          errors.push(error)
        },
      },
    )
  client.receiveSnapshot(frame(1))
  client.receiveSnapshot(frame(2, { critterTerrain: terrain(['0', true]) }))
  client.receiveSnapshot(frame(1))
  client.receiveSnapshot(frame(3, { scriptEpoch: 2, critterTerrain: terrain(['0', false]) }))
  assert.equal(seen.join(','), 'false,true,false')
  assert.equal(errors.length, 0)
  assert.equal(client.snapshot.scriptEpoch, 2)
  client.receiveSnapshot(frame(4, { critterTerrain: terrain(['hidden-npc', true]) }))
  assert.equal(client.closed, true)
  assert.equal(errors.length, 1)
  assert.equal(client.snapshot.revision, 3)
})
test('GameWorld.addPlayer allocates custom co-op controlled actor IDs instead of hardcoding 0', async t => {
  const f = await fixture(t, { deferPlayer: true })
  const fakeWorld = Object.create(api.World.prototype)
  fakeWorld.entityManager = f.manager
  fakeWorld.loadPlayer = async () => structuredClone(f.pcRaw)
  const guestEntity = await fakeWorld.addPlayer(new api.Location([3, 5]), f.source, 'pc-2')
  assert.equal(guestEntity.id, 'pc-2')
  assert.equal(f.manager.entities.get('pc-2') === guestEntity, true)
  assert.equal(f.manager.entities.has('0'), false)
  await assert.rejects(() => fakeWorld.addPlayer(new api.Location([3, 5]), f.source, '   '), /valid actorId/)
})
test('multi-player co-op snapshots commit cleanly on both Host (0) and Guest (pc-2) across terrain, resources, and combat', async t => {
  const host = await fixture(t)
  const makeMultiFrame = (templates: any, includePlayers = true) =>
    frame(1, {
      actors: [
        { id: '0', location: [2, 5] },
        { id: 'pc-2', playerId: 'p-guest', displayName: 'Garret Ironhand', location: [3, 5] },
      ],
      ...(includePlayers
        ? {
            players: [
              {
                playerId: 'owner',
                actorId: '0',
                displayName: 'Living One',
                role: 'owner',
                connected: true,
                mapId: home,
                location: [2, 5],
              },
              {
                playerId: 'p-guest',
                actorId: 'pc-2',
                displayName: 'Garret Ironhand',
                role: 'player',
                connected: true,
                mapId: home,
                location: [3, 5],
              },
            ],
          }
        : {}),
      npcs: [{ id: fixedId, location: [3, 5], movement: null, sourcePose: null }],
      managedNpcs: { version: 1, objects: [{ id: fixedId, mapId: home, location: [3, 5] }] },
      generatedNpcs: { version: 1, templates, objects: [] },
      critterTerrain: terrain(['0', true], ['pc-2', false], [fixedId, true]),
      resources: {
        epoch: 1,
        clockMs: 120,
        sequence: 1,
        actors: [
          {
            id: '0',
            hitPoints: 20,
            maxHitPoints: 20,
            fatiguePoints: 20,
            maxFatigue: 20,
            life: 'conscious',
            profile: 'owned-combat',
            healthSequence: 1,
            fatigueSequence: 1,
          },
          {
            id: fixedId,
            hitPoints: 12,
            maxHitPoints: 12,
            fatiguePoints: 10,
            maxFatigue: 10,
            life: 'conscious',
            profile: 'owned-combat',
            healthSequence: 1,
            fatigueSequence: 1,
          },
        ],
      },
      combat: {
        epoch: 1,
        clockMs: 120,
        actors: [
          {
            id: '0',
            life: 'conscious',
            health: 20,
            maxHealth: 20,
            fatigue: 20,
            maxFatigue: 20,
            pose: 'Stand',
            action: null,
          },
          {
            id: fixedId,
            life: 'conscious',
            health: 12,
            maxHealth: 12,
            fatigue: 10,
            maxFatigue: 10,
            pose: 'Stand',
            action: null,
          },
        ],
      },
    })

  // 1. Host client ('0') commits multi-actor snapshot without requiring a local Entity for guest 'pc-2',
  //    while still requiring its own controlled '0' allocation.
  const hostFrame = makeMultiFrame(host.generated().templates)
  host.client.authority = { actorId: '0', role: 'owner' }
  host.client.ready = true
  const hostPrepared = host.client.prepareAuthorityNpcProjection(hostFrame)
  host.client.commitAuthorityWorldProjection(hostPrepared)
  host.client.validateInitialAuthorityPlayer(hostFrame)
  assert.equal(api.effectiveWading(host.player), true)
  assert.equal(api.effectiveWading(host.seed), true)

  // Single-player snapshots without verified multiplayer `players` must still reject extra unallocated actor IDs!
  assert.throws(
    () => host.client.prepareNpcWorld(makeMultiFrame(host.generated().templates, false), host.source),
    /allocated identity/,
  )

  // Removing host's own controlled player '0' must still reject!
  host.manager.removeEntity(host.player)
  assert.throws(() => host.client.prepareNpcWorld(hostFrame, host.source), /allocated identity/)

  // 2. Guest client ('pc-2') commits initial-before-player AND active multi-actor snapshots
  //    even though '0' is in actors, resources.actors, and combat.actors without a local '0' Pc entity!
  const guest = await fixture(t, { deferPlayer: true })
  const guestFrame = makeMultiFrame(guest.generated().templates)
  guest.client.authority = { actorId: 'pc-2', role: 'player' }
  guest.client.applyInitialManagedNpcs(guestFrame)
  assert.equal(api.effectiveWading(guest.seed), true)

  const fakeWorld = Object.create(api.World.prototype)
  fakeWorld.entityManager = guest.manager
  fakeWorld.loadPlayer = async () => structuredClone(guest.pcRaw)
  const guestPlayer = await fakeWorld.addPlayer(new api.Location([3, 5]), guest.source, 'pc-2')
  guest.client.player = guestPlayer
  guest.client.validateInitialAuthorityPlayer(guestFrame)
  guest.client.ready = true

  const guestPrepared = guest.client.prepareAuthorityNpcProjection(guestFrame)
  guest.client.commitAuthorityWorldProjection(guestPrepared)
  guest.client.applyCombatProjection(guestPrepared.combat, guestPrepared.combatEntities)
  assert.equal(guestPlayer.id, 'pc-2')
  assert.equal(guest.seed.combatLife, 'conscious')
  assert.equal(guest.client.combatPoseStarts.has('0'), false)

  // Removing guest's own controlled 'pc-2' entity must also reject!
  guest.manager.removeEntity(guestPlayer)
  assert.throws(() => guest.client.prepareNpcWorld(guestFrame, guest.source), /allocated identity/)

  // 3. AuthorityClient wire validation & syncRemoteCoopAvatars cross-map/disconnect hygiene
  const errors: Error[] = []
  const wireClient = new api.AuthorityClient(
    { protocolVersion: api.AUTHORITY_PROTOCOL_VERSION, url: 'http://127.0.0.1:1', token: 'owned' },
    { onSnapshot() {}, onError(e: Error) { errors.push(e) } },
  )
  wireClient.receiveSnapshot(hostFrame)
  assert.equal(errors.length, 0)
  wireClient.receiveSnapshot(frame(2, { players: [{ playerId: 'bad', actorId: 'pc-2', displayName: 'Bad', role: 'player', connected: true, mapId: home, location: ['nan', 0] }] }))
  assert.equal(errors.length, 1)

  const syncedCalls: any[] = []
  guest.client.authority = { actorId: 'pc-2', role: 'player' }
  guest.client.map = { id: away }
  guest.client.scene = {
    syncRemotePartyAvatars(members: any[], localId: string, mapId: string) {
      syncedCalls.push({ members, localId, mapId })
    },
  }
  guest.client.authorityState = frame(3, {
    mapId: away,
    actors: [
      { id: '0', location: [2, 5] },
      { id: 'pc-2', location: [10, 12] },
    ],
    players: [
      { playerId: 'owner', actorId: '0', displayName: 'Living One', role: 'owner', connected: true, mapId: home, location: [2, 5] },
      { playerId: 'p-guest', actorId: 'pc-2', displayName: 'Garret Ironhand', role: 'player', connected: true, mapId: away, location: [10, 12] },
    ],
  })
  api.syncRemoteCoopAvatars(guest.client)
  assert.equal(syncedCalls.length, 1)
  const hostAvatarRow = syncedCalls[0].members.find((m: any) => m.actorId === '0')
  assert.equal(hostAvatarRow.mapId, home, 'Host on home map must keep home mapId when guest is on away map')

  guest.client.authorityState = frame(4, { mapId: away, actors: [{ id: '0', location: [2, 5] }], players: [] })
  api.syncRemoteCoopAvatars(guest.client)
  assert.equal(syncedCalls.at(-1).members.length, 0, 'Empty roster must flush syncRemotePartyAvatars([])')
})
