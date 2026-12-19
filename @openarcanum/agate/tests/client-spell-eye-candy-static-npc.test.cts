// SPDX-License-Identifier: GPL-3.0-or-later
// Owned source-path/allocation fixture. No retail source or gameplay grant.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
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
      contents: `export {default as ClientEngine} from './client/ClientEngine'; export {default as AuthorityClient} from './client/network/AuthorityClient';
    export {default as Manager} from './shared/entity/Manager'; export {Container,Sprite} from 'pixi.js';`,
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
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const npcId = 'Owned/Sector/0/0/Npc/static-owned.json'
function frame(): any {
  const resourcePath = 'Original/eye_candy/Owned_F',
    prefix = 'Gfx/2D/' + resourcePath
  return {
    version: AUTHORITY_PROTOCOL_VERSION,
    revision: 1,
    mutationRevision: 1,
    scriptEpoch: 1,
    mapId: 'Owned',
    mapEpoch: 1,
    actors: [{ id: '0', location: [1, 2] }],
    npcs: [{ id: npcId, location: [3, 4], movement: null, sourcePose: null }],
    travel: { mapIds: ['Owned'], targets: [] },
    critterTerrain: critterTerrain('0', npcId),
    scriptObjects: [],
    scriptTargets: [],
    generatedNpcs: { version: 1, templates: [], objects: [] },
    managedNpcs: { version: 1, objects: [] },
    nativeContainers: { version: 1, templates: [], objects: [] },
    nativeItems: { version: 1, templates: [], objects: [] },
    itemLifecycle: { version: 1, objects: [] },
    resources: {
      epoch: 1,
      clockMs: 0,
      sequence: 0,
      actors: [
        {
          id: npcId,
          hitPoints: 55,
          maxHitPoints: 58,
          fatiguePoints: 50,
          maxFatigue: 50,
          life: 'conscious',
          profile: 'original-npc82-68',
          healthSequence: 0,
          fatigueSequence: 0,
        },
      ],
    },
    spellEyeCandy: {
      version: 1,
      animationMs: 0,
      actors: [{ id: npcId, incarnation: 'owned-static-lease' }],
      catalog: {
        version: 1,
        identity: 'a'.repeat(64),
        definitions: [
          {
            id: 902,
            identity: 'b'.repeat(64),
            scalePercent: 100,
            blend: 'add',
            fps: 15,
            frameCount: 3,
            layers: [
              {
                kind: 'fore',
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
              },
            ],
          },
        ],
      },
    },
  }
}
async function fixture(t: import('node:test').TestContext, shared = false) {
  const documents: Record<string, unknown> = {
    pc: {
      Base: { type: 'Pc', prototype: 990001, location: [1, 2], offset: [0, 0], flags: [] },
      Critter: {},
      Visual: { classes: { current: { type: 'Critter', animation: 'Stand', stage: 'South', frame: 0 } } },
    },
    npc: {
      Base: { type: 'Npc', prototype: 990002, location: [3, 4], offset: [0, 0], flags: [] },
      Critter: {},
      Npc: {},
      Visual: {
        classes: { current: { type: 'UniqueNpc', name: 'Owned', animation: 'Stand', stage: 'South', frame: 0 } },
      },
    },
  }
  const game: any = {
      events: new EventEmitter(),
      options: { headless: true, standaloneMode: true },
      assetLoader: {
        async loadFile() {
          return new Promise<null>(() => {})
        },
        async loadJsonFile(name: string) {
          return structuredClone(documents[name])
        },
      },
    },
    manager = new api.Manager(game)
  await manager.loadPrototype('990001', 'pc')
  await manager.loadPrototype('990002', 'npc')
  const player = await manager.newEntity('0', { Base: { prototype: 990001 } }),
    npc = await manager.newEntity('static-owned', { Base: { prototype: 990002 } })
  player.sourcePath = '16086.json'
  npc.sourcePath = npcId
  const root = new api.Container(),
    objects = new api.Container()
  root.addChild(objects)
  const iso = new api.Sprite()
  Object.assign(iso, { isoX: 120, isoY: 160, offset: { x: 0, y: 0 } })
  objects.addChild(iso)
  const map: any = { id: 'Owned', rootGroup: root, objectGroup: objects },
    world: any = { events: game.events, entityManager: manager, maps: new Map([['Owned', map]]) }
  map.world = world
  game.world = world
  player.map = map
  npc.map = map
  npc.visual.classes.current.sprite = { iso }
  const client = Object.create(api.ClientEngine.prototype),
    errors: unknown[] = [],
    snapshot = frame()
  if (shared) {
    snapshot.scriptEyeCandy = structuredClone(snapshot.spellEyeCandy)
    snapshot.scriptEyeCandy.catalog.identity = 'c'.repeat(64)
    snapshot.scriptEyeCandy.catalog.definitions[0].id = 35
    snapshot.scriptEyeCandy.catalog.definitions[0].identity = 'd'.repeat(64)
  }
  Object.assign(client, {
    gameEngine: game,
    world,
    map,
    player,
    ready: true,
    stopped: false,
    authorityState: snapshot,
    scene: { roofLayer: { isInteriorVisible: () => true } },
    onRuntimeError: (error: unknown) => errors.push(error),
  })
  t.after(() => {
    client.disposeSpellEyeCandy()
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
    root.destroy({ children: true })
    game.events.removeAllListeners()
  })
  if (shared) client.applyScriptEyeCandyProjection(snapshot)
  client.applySpellEyeCandyProjection(snapshot)
  return { client, manager, player, npc, map, root, iso, snapshot, errors }
}
test('a static resource NPC is public through its pose without acquiring combat or AI membership', t => {
  const session = { protocolVersion: AUTHORITY_PROTOCOL_VERSION, url: 'http://127.0.0.1', token: 'private' }
  const errors: Error[] = [],
    client = new api.AuthorityClient(session, { onSnapshot() {}, onError: (error: Error) => errors.push(error) })
  t.after(() => client.close())
  client.receiveSnapshot(frame())
  assert.equal(client.closed, false, errors[0]?.message)
  assert.equal(errors.length, 0)
  assert.equal(client.snapshot.npcs[0].id, npcId)
  assert.equal(client.snapshot.combat, undefined)
  assert.deepEqual(client.snapshot.managedNpcs.objects, [])
  const hiddenErrors: Error[] = [],
    hidden = new api.AuthorityClient(session, { onSnapshot() {}, onError: (error: Error) => hiddenErrors.push(error) })
  t.after(() => hidden.close())
  const missing = frame()
  missing.npcs = []
  missing.critterTerrain = critterTerrain('0')
  hidden.receiveSnapshot(missing)
  assert.equal(hidden.closed, true)
  assert.equal(hiddenErrors.length, 1)
  assert.match(hiddenErrors[0].message, /nonpublic|absent from.*public/)
})
test('spell binding resolves a basename-keyed genuine NPC by its unique public source path', async t => {
  const f = await fixture(t),
    visual = f.npc.visual.classes.current,
    before = [visual.type, visual.name, visual.animation, visual.stage, visual.frame]
  assert.equal(f.manager.entities.get(npcId), undefined)
  assert.equal(f.client.npcEntities, undefined)
  assert.equal(f.client.combatEntities, undefined)
  const binding = f.client.spellEyeCandy.host.actor(npcId, 'owned-static-lease')
  assert.ok(binding)
  assert.equal(binding.allocation === f.npc, true)
  assert.equal(binding.isCurrent(), true)
  assert.deepEqual(binding.pose(), { x: -40, y: 140, depth: 0, scale: 1, visible: true })
  assert.deepEqual([visual.type, visual.name, visual.animation, visual.stage, visual.frame], before)
  assert.equal(f.errors.length, 0)
  assert.equal(f.client.spellEyeCandy.host.actor(npcId, 'wrong-incarnation'), null)
})
test('ambiguous source paths and missing allocations cannot borrow the static NPC binding', async t => {
  const f = await fixture(t),
    duplicate = await f.manager.newEntity('another-basename', { Base: { prototype: 990002 } })
  duplicate.sourcePath = npcId
  duplicate.map = f.map
  assert.equal(f.client.spellEyeCandy.host.actor(npcId, 'owned-static-lease'), null)
  f.client.npcEntities = new Map([[npcId, f.npc]])
  assert.equal(
    f.client.spellEyeCandy.host.actor(npcId, 'owned-static-lease'),
    null,
    'a retained public-pose lookup does not bypass source-path ambiguity',
  )
  f.manager.removeEntity(duplicate)
  f.manager.removeEntity(f.npc)
  assert.equal(f.client.spellEyeCandy.host.actor(npcId, 'owned-static-lease'), null)
})
test('a retired basename allocation cannot keep a spell binding alive after real pooled reuse', async t => {
  const f = await fixture(t),
    binding = f.client.spellEyeCandy.host.actor(npcId, 'owned-static-lease')
  assert.ok(binding)
  f.manager.removeEntity(f.npc)
  const next = await f.manager.newEntity('static-owned', { Base: { prototype: 990002 } })
  next.sourcePath = npcId
  next.map = f.map
  assert.equal(next === f.npc, true, 'fixture reaches genuine pool reuse')
  assert.equal(binding.isCurrent(), false)
  assert.throws(() => binding.pose(), /allocation was retired/)
})
test('dual catalogs share one actual ClientEngine owner and preserve unique basename actor leases', async t => {
  const f = await fixture(t, true)
  assert.equal(f.client.scriptEyeCandy, undefined)
  assert.equal(f.client.spellEyeCandyShared, true)
  const binding = f.client.spellEyeCandy.host.actor(npcId, 'owned-static-lease')
  assert.ok(binding)
  assert.equal(binding.allocation === f.npc, true)
  assert.equal(binding.isCurrent(), true)
  assert.deepEqual(f.client.scriptEyeCandySnapshot(), f.client.spellEyeCandySnapshot())
  const duplicate = await f.manager.newEntity('duplicate-shared', { Base: { prototype: 990002 } })
  duplicate.sourcePath = npcId
  duplicate.map = f.map
  assert.equal(f.client.spellEyeCandy.host.actor(npcId, 'owned-static-lease'), null)
  f.manager.removeEntity(duplicate)
  f.snapshot.scriptEyeCandy.actors[0].incarnation = 'different-lane-incarnation'
  assert.equal(binding.isCurrent(), false, 'both namespace rosters must retain the shared allocation incarnation')
  assert.equal(f.errors.length, 0)
})
test('actual ClientEngine merges both attachment queues by global sequence before reserving shared slots', async t => {
  const f = await fixture(t, true),
    controller = f.client.spellEyeCandy,
    waiting: (() => void)[] = []
  let released = 0
  // Controlled leases exercise the actual controller's pending decode path.
  // No resource/pixel admission claim is made by this engine-method test.
  controller.host.load = (definition: any, layer: any) =>
    new Promise(resolve =>
      waiting.push(() =>
        resolve({
          sourceHash: layer.sourceHash,
          frames: Array.from({ length: definition.frameCount }, () => ({
            texture: { destroyed: false, source: { destroyed: false } },
            width: 1,
            height: 1,
            hotspot: [0, 0],
          })),
          release() {
            released++
          },
        }),
      ),
    )
  const event = (sequence: number, lane: 'script' | 'spell') => ({
    version: 1,
    epoch: 1,
    mapId: 'Owned',
    mapEpoch: 1,
    revision: 1,
    sequence,
    effectId: 'owned-shared-' + sequence,
    definitionId: lane === 'script' ? 35 : 902,
    catalogIdentity: lane === 'script' ? 'c'.repeat(64) : 'a'.repeat(64),
    actorId: npcId,
    actorIncarnation: 'owned-static-lease',
    rotation: 0,
    beginAnimationMs: 0,
    overlaySlots: { fore: sequence - 1, back: null },
  })
  // Simulate map attachment: both genuine receive methods queue while its
  // same-context controller is temporarily unavailable to the engine.
  f.client.spellEyeCandy = undefined
  try {
    f.client.receiveSpellEyeCandy(event(2, 'spell'))
    f.client.receiveScriptEyeCandy(event(3, 'script'))
    f.client.receiveScriptEyeCandy(event(1, 'script'))
  } finally {
    f.client.spellEyeCandy = controller
  }
  f.client.applyScriptEyeCandyProjection(f.snapshot)
  f.client.applySpellEyeCandyProjection(f.snapshot)
  const state = f.client.spellEyeCandySnapshot()
  assert.equal(state.sequence, 3)
  assert.deepEqual(
    state.effects.map((row: any) => row.slots[0].index),
    [0, 1, 2],
  )
  assert.equal(f.client.scriptEyeCandyPending.length, 0)
  assert.equal(f.client.spellEyeCandyPending.length, 0)
  assert.equal(f.client.scriptEyeCandy, undefined)
  assert.equal(f.errors.length, 0)
  f.client.disposeSpellEyeCandy()
  while (waiting.length) waiting.shift()!()
  await controller.settled()
  assert.equal(released, 3)
})
test('actual ClientEngine preserves queued play clear reuse order while map artwork is attaching', async t => {
  const f = await fixture(t, true),
    controller = f.client.spellEyeCandy,
    waiting: (() => void)[] = []
  let released = 0
  controller.host.load = (definition: any, layer: any) =>
    new Promise(resolve =>
      waiting.push(() =>
        resolve({
          sourceHash: layer.sourceHash,
          frames: Array.from({ length: definition.frameCount }, () => ({
            texture: { destroyed: false, source: { destroyed: false } },
            width: 1,
            height: 1,
            hotspot: [0, 0],
          })),
          release() {
            released++
          },
        }),
      ),
    )
  const play = (sequence: number, lane: 'script' | 'spell') => ({
    version: 1,
    epoch: 1,
    mapId: 'Owned',
    mapEpoch: 1,
    revision: 1,
    sequence,
    effectId: 'slot-' + sequence,
    definitionId: lane === 'script' ? 35 : 902,
    catalogIdentity: lane === 'script' ? 'c'.repeat(64) : 'a'.repeat(64),
    actorId: npcId,
    actorIncarnation: 'owned-static-lease',
    rotation: 0,
    beginAnimationMs: 0,
    overlaySlots: { fore: 0, back: null },
  })
  const remove = {
    version: 1,
    epoch: 1,
    mapId: 'Owned',
    mapEpoch: 1,
    revision: 1,
    sequence: 2,
    actorId: npcId,
    actorIncarnation: 'owned-static-lease',
    kind: 6,
    index: 0,
    animationMs: 0,
  }
  f.client.spellEyeCandy = undefined
  try {
    f.client.receiveScriptEyeCandy(play(3, 'script'))
    f.client.receiveEyeCandyRemoval(remove)
    f.client.receiveSpellEyeCandy(play(1, 'spell'))
  } finally {
    f.client.spellEyeCandy = controller
  }
  assert.equal(f.client.eyeCandyRemovalPending.length, 1)
  f.client.applyScriptEyeCandyProjection(f.snapshot)
  f.client.applySpellEyeCandyProjection(f.snapshot)
  const state = f.client.spellEyeCandySnapshot()
  assert.equal(state.sequence, 3)
  assert.equal(state.effects.length, 1)
  assert.equal(state.effects[0].id, 'slot-3')
  assert.equal(state.effects[0].slots[0].index, 0)
  assert.equal(f.client.eyeCandyRemovalPending.length, 0)
  assert.throws(
    () => f.client.receiveEyeCandyRemoval({ ...remove, sequence: 4, actorIncarnation: 'retired' }),
    /snapshot context/,
  )
  f.client.disposeSpellEyeCandy()
  for (const resolve of waiting) resolve()
  await controller.settled()
  assert.equal(released, 2)
  assert.equal(f.errors.length, 0)
})
