// SPDX-License-Identifier: GPL-3.0-or-later
// Actual network readers + ClientEngine/Manager/Pixi ownership boundaries.
// Owned JSON and deferred file IO do not prove source authority or GPU pixels.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { critterTerrain } =
  require('./fixtures/client-critter-frame.cts') as import('./fixtures/client-critter-frame.cjs').ClientCritterFrameFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: [
        "export {default as ClientEngine} from './client/ClientEngine'",
        "export {default as AuthorityClient} from './client/network/AuthorityClient'",
        "export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol'",
        "export {default as Manager} from './shared/entity/Manager'",
        "export {Container,Sprite} from 'pixi.js'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      loader: 'ts',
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
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const MAP = 'Arcanum1-024-fixed',
  NPC = MAP + '/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
const pcInc = (epoch = 1) => String(epoch).repeat(32),
  npcInc = (epoch = 1) => String(epoch + 1).repeat(32)
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T
const immediate = (): Promise<void> => new Promise(resolve => setImmediate(resolve))
function catalog(): any {
  const layer = (kind: string) => {
    const resourcePath = 'Original/eye_candy/Owned_' + kind,
      prefix = 'Gfx/2D/' + resourcePath
    return {
      kind,
      resourcePath,
      sourceHash: '1'.repeat(64),
      metaPath: prefix + '/Meta.json',
      metaHash: '2'.repeat(64),
      stages: [
        {
          rotation: 0,
          palette: 0,
          stagePath: prefix + '/0/North/Stage.json',
          stageHash: '3'.repeat(64),
          texturePath: prefix + '/0/North/Sprite.png',
          textureHash: '4'.repeat(64),
        },
      ],
    }
  }
  return {
    version: 1,
    identity: 'a'.repeat(64),
    definitions: [
      {
        id: 902,
        identity: 'b'.repeat(64),
        scalePercent: 100,
        blend: 'add',
        fps: 15,
        frameCount: 13,
        layers: [layer('fore'), layer('back')],
      },
    ],
  }
}
function lane(kind = 'fore', epoch = 1, actorId = '0', extras: Record<string, unknown> = {}): any {
  const pc = actorId === '0'
  return {
    actorId,
    actorIncarnation: pc ? pcInc(epoch) : npcInc(epoch),
    kind,
    index: 0,
    effectId: 'e'.repeat(32),
    playSequence: 1,
    beginAnimationMs: 0,
    rotation: 4,
    frame: kind === 'fore' ? 5 : 8,
    sourceScale: {
      profile: 'selected-source-overlay-scale-v1',
      nativeCode: pc ? 3 : 4,
      actorPercent: 100,
      effectivePercent: pc ? 87 : 100,
    },
    ...extras,
  }
}
function frame(
  revision = 1,
  epoch = 1,
  clock = 330,
  sequence = 1,
  lanes: any[] = [lane('fore', epoch), lane('back', epoch)],
): any {
  return {
    version: api.AUTHORITY_PROTOCOL_VERSION,
    revision,
    mutationRevision: revision,
    scriptEpoch: epoch,
    mapId: MAP,
    mapEpoch: 1,
    actors: [{ id: '0', location: [1, 2] }],
    npcs: [{ id: NPC, location: [3, 4], movement: null, sourcePose: null }],
    travel: { mapIds: [MAP], targets: [] },
    critterTerrain: critterTerrain('0', NPC),
    scriptObjects: [],
    scriptTargets: [],
    generatedNpcs: { version: 1, templates: [], objects: [] },
    managedNpcs: { version: 1, objects: [] },
    nativeItems: { version: 1, templates: [], objects: [] },
    nativeContainers: { version: 1, templates: [], objects: [] },
    itemLifecycle: { version: 1, objects: [] },
    spellEyeCandy: {
      version: 1,
      catalog: catalog(),
      animationMs: clock,
      actors: [
        { id: '0', incarnation: pcInc(epoch) },
        { id: NPC, incarnation: npcInc(epoch) },
      ],
    },
    originalOverlays: {
      version: 1,
      profile: 'selected-source-overlay-presentation-v1',
      epoch,
      mapId: MAP,
      mapEpoch: 1,
      catalogIdentity: 'a'.repeat(64),
      animationMs: clock,
      sequence,
      lanes,
    },
  }
}
function play(sequence = 1, extras: Record<string, unknown> = {}): any {
  return {
    version: 1,
    epoch: 1,
    mapId: MAP,
    mapEpoch: 1,
    sequence,
    revision: 1,
    effectId: 'f'.repeat(32),
    definitionId: 902,
    catalogIdentity: 'a'.repeat(64),
    actorId: '0',
    actorIncarnation: pcInc(),
    rotation: 4,
    beginAnimationMs: 0,
    overlaySlots: { fore: 0, back: 0 },
    ...extras,
  }
}
function removal(sequence = 2, extras: Record<string, unknown> = {}): any {
  return {
    version: 1,
    epoch: 1,
    mapId: MAP,
    mapEpoch: 1,
    sequence,
    revision: 1,
    actorId: '0',
    actorIncarnation: pcInc(),
    kind: 6,
    index: 0,
    animationMs: 330,
    ...extras,
  }
}
function network(t: import('node:test').TestContext) {
  const snapshots: any[] = [],
    events: any[] = [],
    errors: Error[] = []
  const client = new api.AuthorityClient(
    { protocolVersion: api.AUTHORITY_PROTOCOL_VERSION, url: 'http://127.0.0.1', token: 'private' },
    {
      onSnapshot: (value: any) => snapshots.push(value),
      onSpellEyeCandy: (value: any) => events.push(['spell', value.sequence]),
      onScriptEyeCandy: (value: any) => events.push(['script', value.sequence]),
      onEyeCandyRemoval: (value: any) => events.push(['overlay', value.sequence]),
      onError: (error: Error) => errors.push(error),
    },
  )
  t.after(() => client.close())
  return { client, snapshots, events, errors }
}
async function renderer(
  t: import('node:test').TestContext,
  options: { npc?: boolean; dual?: boolean; queues?: boolean; timed?: boolean } = {},
) {
  const documents: any = {
    pc: {
      Base: { type: 'Pc', prototype: 16086, location: [1, 2], offset: [0, 0], flags: [] },
      Critter: {},
      Visual: { classes: { current: { type: 'Critter' } } },
    },
    npc: {
      Base: { type: 'Npc', prototype: 17190, location: [3, 4], offset: [0, 0], flags: [] },
      Critter: {},
      Npc: {},
      Visual: { classes: { current: { type: 'UniqueNpc', name: 'Owned' } } },
    },
  }
  const pending: { path: string; resolve: (value: Uint8Array | null) => void }[] = [],
    reads: string[] = [],
    events = new EventEmitter()
  const game: any = {
    events,
    options: { headless: true, standaloneMode: true },
    assetLoader: {
      async loadJsonFile(name: string) {
        return clone(documents[name])
      },
      async loadFile(name: string) {
        reads.push(name)
        return new Promise<Uint8Array | null>(resolve => pending.push({ path: name, resolve }))
      },
    },
  }
  const manager = new api.Manager(game)
  await manager.loadPrototype('16086', 'pc')
  await manager.loadPrototype('17190', 'npc')
  const player = await manager.newEntity('0', { Base: { prototype: 16086 } }),
    npc = await manager.newEntity('static-source-npc', { Base: { prototype: 17190 } })
  player.sourcePath = '16086.json'
  npc.sourcePath = NPC
  const root = new api.Container(),
    objects = new api.Container()
  root.addChild(objects)
  const map: any = { id: MAP, rootGroup: root, objectGroup: objects },
    world: any = { events, entityManager: manager, maps: new Map([[MAP, map]]) }
  map.world = world
  map.entityManager = manager
  game.world = world
  for (const [actor, x, y] of [
    [player, 40, 80],
    [npc, 120, 160],
  ] as const) {
    actor.map = map
    actor.terrainWading = false
    const iso = new api.Sprite()
    Object.assign(iso, { isoX: x, isoY: y, offset: { x: 0, y: 0 } })
    objects.addChild(iso)
    actor.visual.classes.current.sprite = { iso }
  }
  const client = Object.create(api.ClientEngine.prototype),
    errors: unknown[] = [],
    initial = options.npc ? frame(1, 1, 330, 1, [lane('fore', 1, NPC), lane('back', 1, NPC)]) : frame()
  if (options.timed) {
    const definition = clone(initial.spellEyeCandy.catalog.definitions[0])
    definition.id = 1136
    definition.identity = '9'.repeat(64)
    initial.spellEyeCandy.catalog.definitions.push(definition)
    initial.originalOverlays.version = 3
    initial.originalOverlays.profile = 'source-timed-overlay-presentation-v3'
    for (const row of initial.originalOverlays.lanes) {
      row.namespace = 'spell'
      row.definitionId = 1136
      row.playFlags = 1
      row.frame = 12
    }
  }
  if (options.dual) {
    initial.scriptEyeCandy = clone(initial.spellEyeCandy)
    initial.scriptEyeCandy.catalog.identity = 'c'.repeat(64)
    initial.scriptEyeCandy.catalog.definitions[0].id = 35
    initial.scriptEyeCandy.catalog.definitions[0].identity = 'd'.repeat(64)
  }
  Object.assign(client, {
    gameEngine: game,
    world,
    map,
    player,
    ready: true,
    stopped: false,
    authorityState: initial,
    scene: { roofLayer: { isInteriorVisible: () => true } },
    onRuntimeError: (error: unknown) => errors.push(error),
  })
  if (options.queues) {
    client.spellEyeCandyPending = [play()]
    client.scriptEyeCandyPending = [play(2, { definitionId: 35, catalogIdentity: 'c'.repeat(64) })]
    client.eyeCandyRemovalPending = [removal(3)]
  }
  const install = (value: any) => {
    client.authorityState = value
    client.applyScriptEyeCandyProjection(value)
    client.applySpellEyeCandyProjection(value)
  }
  install(initial)
  t.after(async () => {
    client.disposeSpellEyeCandy()
    client.disposeScriptEyeCandy()
    for (const waiter of pending.splice(0)) waiter.resolve(Buffer.from('retired metadata'))
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
    root.destroy({ children: true })
    events.removeAllListeners()
    await immediate()
  })
  return { client, manager, player, npc, game, map, world, root, initial, errors, reads, pending, install }
}

test('actual AuthorityClient admits and detaches the exact selected source image without transient replay', t => {
  const f = network(t),
    raw = frame()
  f.client.receiveSnapshot(raw)
  assert.equal(f.client.closed, false)
  assert.equal(f.snapshots.length, 1)
  assert.equal(f.errors.length, 0)
  assert.equal(f.events.length, 0)
  raw.originalOverlays.lanes[0].frame = 12
  assert.deepEqual(
    f.client.snapshot.originalOverlays.lanes.map((row: any) => row.frame),
    [5, 8],
  )
  assert.equal(Object.isFrozen(f.client.snapshot.originalOverlays.lanes), true)
})

test('transport selects the timed1136 definition and preserves descending authoritative frames', t => {
  const f = network(t),
    raw = frame(),
    definition = clone(raw.spellEyeCandy.catalog.definitions[0])
  definition.id = 1136
  definition.identity = '9'.repeat(64)
  definition.frameCount = 7
  raw.spellEyeCandy.catalog.definitions.push(definition)
  raw.originalOverlays.version = 3
  raw.originalOverlays.profile = 'source-timed-overlay-presentation-v3'
  for (const row of raw.originalOverlays.lanes) {
    row.namespace = 'spell'
    row.definitionId = 1136
    row.playFlags = 1
    row.frame = 6
  }
  f.client.receiveSnapshot(raw)
  assert.equal(f.errors.length, 0)
  assert.deepEqual(
    f.client.snapshot.originalOverlays.lanes.map((r: any) => r.frame),
    [6, 6],
  )
  const next = clone(raw)
  next.revision++
  next.mutationRevision++
  next.spellEyeCandy.animationMs = 396
  next.originalOverlays.animationMs = 396
  for (const row of next.originalOverlays.lanes) row.frame = 5
  f.client.receiveSnapshot(next)
  assert.equal(f.errors.length, 0)
  assert.deepEqual(
    f.client.snapshot.originalOverlays.lanes.map((r: any) => r.frame),
    [5, 5],
  )
  const invalid = clone(next)
  invalid.revision++
  invalid.originalOverlays.lanes[0].frame = 7
  f.client.receiveSnapshot(invalid)
  assert.equal(f.errors.length, 1)
})

test('actual ClientEngine retains reverse1136 direction and rejects frames moving the wrong way', async t => {
  const f = await renderer(t, { timed: true }),
    controller = f.client.originalOverlayPlayback
  assert.deepEqual(
    f.client.spellEyeCandySnapshot().lanes.map((row: any) => row.frame),
    [12, 12],
  )
  const next = clone(f.initial)
  next.revision++
  next.mutationRevision++
  next.spellEyeCandy.animationMs = 396
  next.originalOverlays.animationMs = 396
  for (const row of next.originalOverlays.lanes) row.frame = 11
  f.install(next)
  assert.equal(f.client.originalOverlayPlayback === controller, true)
  assert.deepEqual(
    f.client.spellEyeCandySnapshot().lanes.map((row: any) => row.frame),
    [11, 11],
  )
  assert.equal(f.errors.length, 0)
  const wrong = clone(next)
  wrong.revision++
  wrong.mutationRevision++
  wrong.spellEyeCandy.animationMs = 462
  wrong.originalOverlays.animationMs = 462
  for (const row of wrong.originalOverlays.lanes) row.frame = 12
  assert.throws(() => f.install(wrong), /frame regressed/)
})
test('actual transport refuses mismatched source catalog epoch lane frame incarnation and non-own marker data', t => {
  for (const mutate of [
    (x: any) => (x.originalOverlays.epoch = 2),
    (x: any) => (x.originalOverlays.mapEpoch = 2),
    (x: any) => (x.originalOverlays.catalogIdentity = 'c'.repeat(64)),
    (x: any) => (x.originalOverlays.lanes[0].frame = 13),
    (x: any) => (x.originalOverlays.lanes[0].actorIncarnation = '3'.repeat(32)),
    (x: any) => (x.originalOverlays.animationMs = 331),
    (x: any) => {
      delete x.originalOverlays.lanes[0]
    },
    (x: any) => (x.originalOverlays.extra = true),
  ]) {
    const f = network(t),
      raw = frame()
    mutate(raw)
    f.client.receiveSnapshot(raw)
    assert.equal(f.client.closed, true)
    assert.equal(f.errors.length, 1)
    assert.equal(f.snapshots.length, 0)
  }
  const f = network(t),
    raw = frame()
  let calls = 0
  Object.defineProperty(raw, 'originalOverlays', {
    get() {
      calls++
      throw Error('marker getter')
    },
  })
  f.client.receiveSnapshot(raw)
  assert.equal(f.client.closed, true)
  assert.equal(calls, 0)
})
test('source profile presence and same-epoch sequence are retained across actual network snapshots', t => {
  for (const mode of ['missing', 'appeared', 'sequence'] as const) {
    const f = network(t),
      first = frame(1, 1, 330, 3)
    if (mode === 'appeared') delete first.originalOverlays
    f.client.receiveSnapshot(first)
    assert.equal(f.client.closed, false)
    const next = frame(2, 1, 330, mode === 'sequence' ? 2 : 3)
    if (mode === 'missing') delete next.originalOverlays
    f.client.receiveSnapshot(next)
    assert.equal(f.client.closed, true)
    assert.equal(f.errors.length, 1)
    assert.equal(f.snapshots.length, 1)
  }
})
test('a new source epoch resets sequence clock and pending old transport events without replaying old effects', t => {
  const f = network(t)
  f.client.receiveSnapshot(frame())
  f.client.receiveSpellEyeCandy(play(4, { revision: 9 }))
  assert.equal(f.events.length, 0)
  f.client.receiveSnapshot(frame(2, 2, 0, 0, []))
  assert.equal(f.client.closed, false)
  assert.equal(f.client.snapshot.originalOverlays.sequence, 0)
  assert.equal(f.client.snapshot.originalOverlays.animationMs, 0)
  assert.equal(f.events.length, 0)
  f.client.receiveSpellEyeCandy(play(5))
  assert.equal(f.events.length, 0)
  assert.equal(f.errors.length, 0)
})
test('actual ClientEngine retains unequal authoritative frames before FX artwork and reuses its prepared owner', async t => {
  const f = await renderer(t),
    owner = f.client.spellEyeCandyResources,
    controller = f.client.originalOverlayPlayback,
    groups = f.client.spellEyeCandyGroups
  assert.ok(owner)
  assert.equal(f.reads.length, 2)
  assert.deepEqual(
    f.client.spellEyeCandySnapshot().lanes.map((row: any) => [row.kind, row.frame, row.ready]),
    [
      ['back', 8, false],
      ['fore', 5, false],
    ],
  )
  const next = frame(2, 1, 10000)
  f.install(next)
  assert.equal(f.client.spellEyeCandyResources === owner, true)
  assert.equal(f.client.originalOverlayPlayback === controller, true)
  assert.equal(f.client.spellEyeCandyGroups === groups, true)
  assert.equal(f.reads.length, 2)
  assert.deepEqual(
    f.client.spellEyeCandySnapshot().lanes.map((row: any) => row.frame),
    [8, 5],
  )
  assert.equal(f.errors.length, 0)
})
test('source NPC rendering binds the genuine basename allocation and refuses its pooled replacement', async t => {
  const f = await renderer(t, { npc: true }),
    binding = f.client.spellEyeCandy.host.actor(NPC, npcInc())
  assert.ok(binding)
  assert.equal(binding.allocation === f.npc, true)
  assert.equal(f.manager.entities.get(NPC), undefined)
  assert.equal(f.client.combatEntities, undefined)
  assert.equal(f.client.npcEntities, undefined)
  assert.equal(binding.isCurrent(), true)
  assert.deepEqual(
    f.client.spellEyeCandySnapshot().lanes.map((row: any) => row.actorId),
    [NPC, NPC],
  )
  f.manager.removeEntity(f.npc)
  const replacement = await f.manager.newEntity('static-source-npc', { Base: { prototype: 17190 } })
  replacement.sourcePath = NPC
  replacement.map = f.map
  assert.equal(replacement === f.npc, true, 'real pooled reuse is reached')
  assert.equal(binding.isCurrent(), false)
  assert.throws(() => binding.pose(), /allocation was retired/)
})
test('actual source Engine clears old attachment queues and suppresses spell clear replay while rejecting scripts', async t => {
  const f = await renderer(t, { dual: true, queues: true }),
    controller = f.client.originalOverlayPlayback
  assert.equal(f.client.spellEyeCandyPending.length, 0)
  assert.equal(f.client.scriptEyeCandyPending.length, 0)
  assert.equal(f.client.eyeCandyRemovalPending.length, 0)
  f.client.receiveSpellEyeCandy(play(10))
  f.client.receiveEyeCandyRemoval(removal(11))
  assert.equal(f.client.spellEyeCandyPending.length, 0)
  assert.equal(f.client.eyeCandyRemovalPending.length, 0)
  assert.equal(f.client.originalOverlayPlayback === controller, true)
  assert.deepEqual(
    f.client.spellEyeCandySnapshot().lanes.map((row: any) => row.frame),
    [8, 5],
  )
  assert.throws(
    () => f.client.receiveScriptEyeCandy(play(12, { definitionId: 35, catalogIdentity: 'c'.repeat(64) })),
    /does not admit script transients/,
  )
})
test('source epoch replacement retires old groups and prepared leases before late metadata can affect its successor', async t => {
  const f = await renderer(t),
    oldController = f.client.originalOverlayPlayback,
    oldGroups = f.client.spellEyeCandyGroups,
    oldResources = f.client.spellEyeCandyResources,
    oldWaiters = f.pending.splice(0)
  f.install(frame(2, 2, 0, 0, []))
  const replacement = f.client.spellEyeCandyResources
  assert.equal(replacement !== oldResources, true)
  assert.equal(f.client.originalOverlayPlayback !== oldController, true)
  assert.equal(oldGroups.disposed, true)
  assert.equal(oldController.snapshot().disposed, true)
  assert.equal(f.root.children.length, 3)
  for (const waiter of oldWaiters) waiter.resolve(Buffer.from('retired metadata'))
  await oldController.settled()
  await immediate()
  assert.equal(f.client.spellEyeCandyResources === replacement, true)
  assert.equal(f.client.spellEyeCandySnapshot().sequence, 0)
  assert.equal(f.errors.length, 0)
  f.client.disposeSpellEyeCandy()
  assert.equal(f.root.children.length, 1)
  assert.equal(f.client.spellEyeCandyResources, undefined)
})
test('captured source presentation cannot survive same-world genuine Manager substitution', async t => {
  const f = await renderer(t),
    binding = f.client.spellEyeCandy.host.actor('0', pcInc()),
    other = new api.Manager(f.game)
  assert.ok(binding)
  f.world.entityManager = other
  assert.equal(binding.isCurrent(), false)
  assert.throws(() => binding.pose(), /allocation was retired/)
  f.client.originalOverlayPlayback.update()
  assert.equal(f.client.spellEyeCandySnapshot().disposed, true)
})
test('actual source actor pose refuses unsupported Shrunk WaterWalking and current terrain-Wading geometry', async t => {
  const f = await renderer(t),
    binding = f.client.spellEyeCandy.host.actor('0', pcInc())
  assert.ok(binding)
  for (const name of ['Shrunk', 'Wading', 'WaterWalking']) {
    f.player.base.flags.add(name)
    assert.equal(f.player.base.flags.has(name), true)
    assert.throws(() => binding.pose(), /dry, unshrunk/)
    f.player.base.flags.remove(name)
  }
  f.player.terrainWading = true
  assert.throws(() => binding.pose(), /dry, unshrunk/)
  f.player.terrainWading = false
  assert.equal(binding.pose().visible, true)
  assert.equal(f.errors.length, 0)
})

export type {}
