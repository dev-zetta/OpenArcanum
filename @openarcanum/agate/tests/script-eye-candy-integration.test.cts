// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const { critterTerrain } =
  require('./fixtures/client-critter-frame.cts') as import('./fixtures/client-critter-frame.cjs').ClientCritterFrameFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {default as ClientEngine} from './client/ClientEngine';export {default as AuthorityClient} from './client/network/AuthorityClient';
    export {default as Manager} from './shared/entity/Manager';export {Container,Sprite} from 'pixi.js';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function catalog() {
  const resourcePath = 'Original/eye_candy/Owned_F',
    prefix = 'Gfx/2D/' + resourcePath
  return {
    version: 1,
    identity: 'a'.repeat(64),
    definitions: [
      {
        id: 35,
        identity: 'b'.repeat(64),
        scalePercent: 50,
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
  }
}
function snapshot(revision = 1, epoch = 1, animationMs = 0): any {
  return {
    version: AUTHORITY_PROTOCOL_VERSION,
    revision,
    mutationRevision: revision,
    scriptEpoch: epoch,
    mapId: 'Owned',
    mapEpoch: 1,
    actors: [{ id: '0', location: [1, 2] }],
    travel: { mapIds: ['Owned'], targets: [] },
    critterTerrain: critterTerrain('0'),
    scriptObjects: [],
    scriptTargets: [],
    generatedNpcs: { version: 1, templates: [], objects: [] },
    nativeContainers: { version: 1, templates: [], objects: [] },
    nativeItems: { version: 1, templates: [], objects: [] },
    itemLifecycle: { version: 1, objects: [] },
    managedNpcs: { version: 1, objects: [] },
    npcs: [],
    scriptEyeCandy: { version: 1, catalog: catalog(), animationMs, actors: [{ id: '0', incarnation: 'lease-1' }] },
  }
}
function event(extras = {}): any {
  return {
    version: 1,
    epoch: 1,
    mapId: 'Owned',
    mapEpoch: 1,
    sequence: 1,
    revision: 1,
    effectId: 'effect-1',
    definitionId: 35,
    catalogIdentity: 'a'.repeat(64),
    actorId: '0',
    actorIncarnation: 'lease-1',
    rotation: 0,
    beginAnimationMs: 0,
    ...extras,
  }
}
function network(t: import('node:test').TestContext) {
  const events: any[] = [],
    frames: any[] = [],
    errors: Error[] = []
  const client = new api.AuthorityClient(
    { protocolVersion: AUTHORITY_PROTOCOL_VERSION, url: 'http://127.0.0.1', token: 'private' },
    {
      onSnapshot: value => frames.push(value),
      onScriptEyeCandy: value => events.push(value),
      onError: error => errors.push(error),
    },
  )
  t.after(() => client.close())
  client.receiveSnapshot(snapshot())
  return { client, events, frames, errors }
}
test('public FX transport waits for the exact snapshot revision and deduplicates without a private owner result', t => {
  const f = network(t)
  f.client.receiveScriptEyeCandy(event({ revision: 2 }))
  assert.equal(f.events.length, 0)
  f.client.receiveSnapshot(snapshot(2))
  assert.equal(f.events.length, 1)
  f.client.receiveScriptEyeCandy(event({ revision: 2 }))
  assert.equal(f.events.length, 1)
  assert.deepEqual(
    Object.keys(f.events[0]).sort(),
    [
      'actorId',
      'actorIncarnation',
      'beginAnimationMs',
      'catalogIdentity',
      'definitionId',
      'effectId',
      'epoch',
      'mapEpoch',
      'mapId',
      'revision',
      'rotation',
      'sequence',
      'version',
    ].sort(),
  )
  assert.equal(f.errors.length, 0)
})
test('new script epoch clears pending old FX and permits a reset Animation clock and sequence', t => {
  const f = network(t)
  f.client.receiveScriptEyeCandy(event({ revision: 9 }))
  f.client.receiveSnapshot(snapshot(2, 2, 0))
  f.client.receiveScriptEyeCandy(event({ epoch: 1, revision: 2 }))
  assert.equal(f.events.length, 0)
  f.client.receiveScriptEyeCandy(event({ epoch: 2, revision: 2 }))
  assert.equal(f.events.length, 1)
  assert.equal(f.errors.length, 0)
})
test('FX supplier changes, same-epoch clock rollback and private item fields close the invalid channel', t => {
  for (const kind of ['supplier', 'clock', 'private']) {
    const f = network(t)
    if (kind === 'private') f.client.receiveScriptEyeCandy(event({ itemId: 'must-not-be-public' }))
    else {
      const next = snapshot(2, 1, kind === 'clock' ? 5 : 0)
      if (kind === 'clock') {
        f.client.receiveSnapshot(snapshot(2, 1, 10))
        next.revision = 3
        next.mutationRevision = 3
      } else next.scriptEyeCandy.catalog.definitions[0].scalePercent = 100
      f.client.receiveSnapshot(next)
    }
    assert.equal(f.client.closed, true)
    assert.equal(f.errors.length, 1)
  }
})
test('snapshots without the marker need no script FX catalog or channel', t => {
  const errors: Error[] = [],
    client = new api.AuthorityClient(
      { protocolVersion: AUTHORITY_PROTOCOL_VERSION, url: 'http://127.0.0.1', token: 'private' },
      { onSnapshot() {}, onError: error => errors.push(error) },
    )
  t.after(() => client.close())
  const frame = snapshot()
  delete frame.scriptEyeCandy
  client.receiveSnapshot(frame)
  assert.equal(client.closed, false)
  assert.equal(client.snapshot.scriptEyeCandy, undefined)
  assert.equal(errors.length, 0)
})
async function renderer(t: import('node:test').TestContext) {
  const document = {
    Base: { type: 'Pc', prototype: 990001, location: [1, 2], offset: [0, 0], flags: [] },
    Critter: {},
    Visual: { classes: { current: { type: 'Critter' } } },
  }
  const game: any = {
      events: new EventEmitter(),
      options: { headless: true, standaloneMode: true },
      assetLoader: {
        async loadFile() {
          return null
        },
        async loadJsonFile() {
          return structuredClone(document)
        },
      },
    },
    manager = new api.Manager(game)
  await manager.loadPrototype('990001', 'owned-pc-prototype')
  const player = await manager.newEntity('0', { Base: { prototype: 990001 } })
  const root = new api.Container(),
    objects = new api.Container()
  root.addChild(objects)
  const iso = new api.Sprite()
  Object.assign(iso, { isoX: 40, isoY: 80, offset: { x: 1, y: 2 } })
  objects.addChild(iso)
  player.sourcePath = '16086.json'
  const map: any = { id: 'Owned', rootGroup: root, objectGroup: objects },
    world: any = { events: game.events, entityManager: manager, maps: new Map([['Owned', map]]) }
  map.world = world
  player.map = map
  game.world = world
  player.visual.classes.current.sprite = { iso }
  const client = Object.create(api.ClientEngine.prototype),
    errors: unknown[] = [],
    frame = snapshot()
  Object.assign(client, {
    gameEngine: game,
    world,
    map,
    player,
    ready: true,
    stopped: false,
    authorityState: frame,
    scene: { roofLayer: { isInteriorVisible: () => true } },
    onRuntimeError: error => errors.push(error),
  })
  t.after(() => {
    client.disposeScriptEyeCandy()
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
    root.destroy({ children: true })
    game.events.removeAllListeners()
  })
  client.applyScriptEyeCandyProjection(frame)
  return { client, player, manager, game, map, root, iso, errors, frame }
}
test('actual client renderer binds a genuine allocation, current pose and separate noninteractive overlay groups', async t => {
  const f = await renderer(t),
    binding = f.client.scriptEyeCandy.host.actor('0', 'lease-1')
  assert.equal(binding.allocation === f.player, true)
  assert.equal(binding.isCurrent(), true)
  assert.deepEqual(binding.pose(), { x: -39, y: 62, depth: 0, scale: 1, visible: true })
  f.iso.isoX = 80
  f.iso.isoY = 80
  f.iso.scale.set(2)
  f.iso.alpha = 0.1
  f.player.terrainWading = true
  assert.deepEqual(binding.pose(), { x: 1, y: 97, depth: 0, scale: 2, visible: true })
  assert.equal(f.root.children.length, 3)
  assert.equal(f.client.scriptEyeCandyGroups.fore.eventMode, 'none')
})
test('pooled actor reuse and a replaced public incarnation cannot revive an old FX binding', async t => {
  const f = await renderer(t),
    binding = f.client.scriptEyeCandy.host.actor('0', 'lease-1')
  f.manager.removeEntity(f.player)
  const replacement = await f.manager.newEntity('0', { Base: { prototype: 990001 } })
  replacement.map = f.map
  assert.equal(replacement === f.player, true, 'fixture witnesses real pooled allocation reuse')
  assert.equal(binding.isCurrent(), false)
  assert.throws(() => binding.pose(), /allocation was retired/)
})
test('map retirement clears real groups and prevents a queued late resource failure from affecting a new renderer', async t => {
  const f = await renderer(t)
  let resolve!: (value: Uint8Array) => void
  f.game.assetLoader.loadFile = () =>
    new Promise<Uint8Array>(yes => {
      resolve = yes
    })
  f.client.receiveScriptEyeCandy(event())
  const previous = f.client.scriptEyeCandy
  f.client.disposeScriptEyeCandy()
  resolve(Buffer.from('late old metadata'))
  await previous.settled()
  assert.equal(f.root.children.length, 1)
  assert.equal(f.errors.length, 0)
  assert.equal(previous.snapshot().disposed, true)
})
test('events received during async map attachment remain pending until its new genuine renderer is ready', async t => {
  const f = await renderer(t)
  f.client.disposeScriptEyeCandy()
  f.client.receiveScriptEyeCandy(event())
  assert.equal(f.client.scriptEyeCandyPending.length, 1)
  f.game.assetLoader.loadFile = () => new Promise(() => {})
  f.client.applyScriptEyeCandyProjection(f.frame)
  assert.equal(f.client.scriptEyeCandyPending.length, 0)
  assert.equal(f.client.scriptEyeCandy.snapshot().effects.length, 1)
  f.client.disposeScriptEyeCandy()
})
