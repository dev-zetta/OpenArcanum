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
    spellEyeCandy: { version: 1, catalog: catalog(), animationMs, actors: [{ id: '0', incarnation: 'lease-1' }] },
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
    definitionId: 902,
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
      onSpellEyeCandy: value => events.push(value),
      onError: error => errors.push(error),
    },
  )
  t.after(() => client.close())
  client.receiveSnapshot(snapshot())
  return { client, events, frames, errors }
}
test('public FX transport waits for the exact snapshot revision and deduplicates without a private owner result', t => {
  const f = network(t)
  f.client.receiveSpellEyeCandy(event({ revision: 2 }))
  assert.equal(f.events.length, 0)
  f.client.receiveSnapshot(snapshot(2))
  assert.equal(f.events.length, 1)
  f.client.receiveSpellEyeCandy(event({ revision: 2 }))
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
test('new world epoch clears pending old FX and permits a reset Animation clock and sequence', t => {
  const f = network(t)
  f.client.receiveSpellEyeCandy(event({ revision: 9 }))
  f.client.receiveSnapshot(snapshot(2, 2, 0))
  f.client.receiveSpellEyeCandy(event({ epoch: 1, revision: 2 }))
  assert.equal(f.events.length, 0)
  f.client.receiveSpellEyeCandy(event({ epoch: 2, revision: 2 }))
  assert.equal(f.events.length, 1)
  assert.equal(f.errors.length, 0)
})
test('FX supplier changes, same-epoch clock rollback and private item fields close the invalid channel', t => {
  for (const kind of ['supplier', 'clock', 'private']) {
    const f = network(t)
    if (kind === 'private') f.client.receiveSpellEyeCandy(event({ itemId: 'must-not-be-public' }))
    else {
      const next = snapshot(2, 1, kind === 'clock' ? 5 : 0)
      if (kind === 'clock') {
        f.client.receiveSnapshot(snapshot(2, 1, 10))
        next.revision = 3
        next.mutationRevision = 3
      } else next.spellEyeCandy.catalog.definitions[0].scalePercent = 50
      f.client.receiveSnapshot(next)
    }
    assert.equal(f.client.closed, true)
    assert.equal(f.errors.length, 1)
  }
})
test('snapshots without the marker need no spell FX catalog or channel', t => {
  const errors: Error[] = [],
    client = new api.AuthorityClient(
      { protocolVersion: AUTHORITY_PROTOCOL_VERSION, url: 'http://127.0.0.1', token: 'private' },
      { onSnapshot() {}, onError: error => errors.push(error) },
    )
  t.after(() => client.close())
  const frame = snapshot()
  delete frame.spellEyeCandy
  client.receiveSnapshot(frame)
  assert.equal(client.closed, false)
  assert.equal(client.snapshot.spellEyeCandy, undefined)
  assert.equal(errors.length, 0)
})
async function renderer(
  t: import('node:test').TestContext,
  readFile?: (path: string, client: any) => Promise<Uint8Array | null>,
) {
  const document = {
    Base: { type: 'Pc', prototype: 990001, location: [1, 2], offset: [0, 0], flags: [] },
    Critter: {},
    Visual: { classes: { current: { type: 'Critter' } } },
  }
  const game: any = {
      events: new EventEmitter(),
      options: { headless: true, standaloneMode: true },
      assetLoader: {
        async loadFile(name: string) {
          return readFile ? readFile(name, client) : new Promise<null>(() => {})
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
    client.disposeSpellEyeCandy()
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
    root.destroy({ children: true })
    game.events.removeAllListeners()
  })
  client.applySpellEyeCandyProjection(frame)
  return { client, player, manager, game, map, root, iso, errors, frame }
}
test('actual client renderer binds a genuine allocation, current pose and separate noninteractive overlay groups', async t => {
  const f = await renderer(t),
    binding = f.client.spellEyeCandy.host.actor('0', 'lease-1')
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
  assert.equal(f.client.spellEyeCandyGroups.fore.eventMode, 'none')
})
test('pooled actor reuse and a replaced public incarnation cannot revive an old FX binding', async t => {
  const f = await renderer(t),
    binding = f.client.spellEyeCandy.host.actor('0', 'lease-1')
  f.manager.removeEntity(f.player)
  const replacement = await f.manager.newEntity('0', { Base: { prototype: 990001 } })
  replacement.map = f.map
  assert.equal(replacement === f.player, true, 'fixture witnesses real pooled allocation reuse')
  assert.equal(binding.isCurrent(), false)
  assert.throws(() => binding.pose(), /allocation was retired/)
})
test('map retirement clears real groups and prevents a queued late resource failure from affecting a new renderer', async t => {
  let resolve!: (value: Uint8Array) => void
  const f = await renderer(
    t,
    () =>
      new Promise<Uint8Array>(yes => {
        resolve = yes
      }),
  )
  f.client.receiveSpellEyeCandy(event())
  const previous = f.client.spellEyeCandy
  f.client.disposeSpellEyeCandy()
  resolve(Buffer.from('late old metadata'))
  await previous.settled()
  assert.equal(f.root.children.length, 1)
  assert.equal(f.errors.length, 0)
  assert.equal(previous.snapshot().disposed, true)
})
test('events received during async map attachment remain pending until its new genuine renderer is ready', async t => {
  const f = await renderer(t)
  f.client.disposeSpellEyeCandy()
  f.client.receiveSpellEyeCandy(event())
  assert.equal(f.client.spellEyeCandyPending.length, 1)
  f.game.assetLoader.loadFile = () => new Promise(() => {})
  f.client.applySpellEyeCandyProjection(f.frame)
  assert.equal(f.client.spellEyeCandyPending.length, 0)
  assert.equal(f.client.spellEyeCandy.snapshot().effects.length, 1)
  f.client.disposeSpellEyeCandy()
})

test('spell transport rejects script-namespace events and simultaneous mismatched actor incarnations', t => {
  const f = network(t)
  f.client.receiveSpellEyeCandy(event({ definitionId: 35 }))
  assert.equal(f.client.closed, true)
  assert.equal(f.events.length, 0)
  assert.equal(f.errors.length, 1)
  const errors: Error[] = [],
    client = new api.AuthorityClient(
      { protocolVersion: 27, url: 'http://127.0.0.1', token: 'private' },
      { onSnapshot() {}, onError: (error: Error) => errors.push(error) },
    )
  t.after(() => client.close())
  const frame = snapshot()
  frame.scriptEyeCandy = structuredClone(frame.spellEyeCandy)
  frame.scriptEyeCandy.catalog.definitions[0].id = 35
  frame.scriptEyeCandy.actors[0].incarnation = 'independent-owner-lease'
  client.receiveSnapshot(frame)
  assert.equal(client.closed, true)
  assert.equal(errors.length, 1)
  assert.match(errors[0].message, /incarnations/)
})
function sharedSnapshot(revision = 1, epoch = 1, animationMs = 0): any {
  const value = snapshot(revision, epoch, animationMs)
  value.scriptEyeCandy = structuredClone(value.spellEyeCandy)
  value.scriptEyeCandy.catalog.identity = 'c'.repeat(64)
  value.scriptEyeCandy.catalog.definitions[0].id = 35
  value.scriptEyeCandy.catalog.definitions[0].identity = 'd'.repeat(64)
  return value
}
function sharedEvent(sequence: number, scope: 'script' | 'spell', extras = {}): any {
  return event({
    sequence,
    effectId: `${scope}-${sequence}`,
    definitionId: scope === 'script' ? 35 : 902,
    catalogIdentity: scope === 'script' ? 'c'.repeat(64) : 'a'.repeat(64),
    overlaySlots: { fore: (sequence - 1) % 7, back: null },
    ...extras,
  })
}
function sharedNetwork(t: import('node:test').TestContext, dual = true) {
  const events: [string, number][] = [],
    errors: Error[] = [],
    frames: any[] = []
  const client = new api.AuthorityClient(
    { protocolVersion: 27, url: 'http://127.0.0.1', token: 'private' },
    {
      onSnapshot: value => frames.push(value),
      onScriptEyeCandy: value => events.push(['script', value.sequence]),
      onSpellEyeCandy: value => events.push(['spell', value.sequence]),
      onEyeCandyRemoval: value => events.push(['overlay', value.sequence]),
      onError: error => errors.push(error),
    },
  )
  t.after(() => client.close())
  client.receiveSnapshot(dual ? sharedSnapshot() : snapshot())
  return { client, events, errors, frames }
}
test('dual-catalog queued transport releases both socket lanes in one global order at their snapshot revision', t => {
  const f = sharedNetwork(t)
  f.client.receiveSpellEyeCandy(sharedEvent(2, 'spell', { revision: 2 }))
  f.client.receiveScriptEyeCandy(sharedEvent(1, 'script', { revision: 2 }))
  f.client.receiveScriptEyeCandy(sharedEvent(3, 'script', { revision: 2 }))
  assert.equal(f.events.length, 0)
  f.client.receiveSnapshot(sharedSnapshot(2))
  assert.deepEqual(f.events, [
    ['script', 1],
    ['spell', 2],
    ['script', 3],
  ])
  f.client.receiveScriptEyeCandy(sharedEvent(3, 'script', { revision: 2 }))
  assert.equal(f.events.length, 3)
  assert.equal(f.client.closed, false)
  assert.equal(f.errors.length, 0)
})
test('a reused global sequence across namespaces rejects both pending and already delivered conflicts', t => {
  const queued = sharedNetwork(t)
  queued.client.receiveScriptEyeCandy(sharedEvent(1, 'script', { revision: 2 }))
  queued.client.receiveSpellEyeCandy(sharedEvent(1, 'spell', { revision: 2 }))
  assert.equal(queued.client.closed, true)
  assert.equal(queued.errors.length, 1)
  assert.match(queued.errors[0].message, /sequence reused/)
  assert.equal(queued.events.length, 0)
  const delivered = sharedNetwork(t)
  delivered.client.receiveSpellEyeCandy(sharedEvent(1, 'spell'))
  delivered.client.receiveScriptEyeCandy(sharedEvent(1, 'script'))
  assert.equal(delivered.client.closed, true)
  assert.equal(delivered.errors.length, 1)
  assert.equal(delivered.events.length, 1)
})
test('shared admission rejects missing slots before queueing and mismatched snapshot clocks or rosters', t => {
  const missing = sharedNetwork(t),
    noSlots = sharedEvent(1, 'script', { revision: 9 })
  delete noSlots.overlaySlots
  missing.client.receiveScriptEyeCandy(noSlots)
  assert.equal(missing.client.closed, true)
  assert.equal(missing.errors.length, 1)
  assert.equal(missing.events.length, 0)
  for (const kind of ['clock', 'roster']) {
    const f = sharedNetwork(t),
      next = sharedSnapshot(2)
    if (kind === 'clock') next.scriptEyeCandy.animationMs = 1
    else next.scriptEyeCandy.actors[0].incarnation = 'different-current-roster'
    f.client.receiveSnapshot(next)
    assert.equal(f.client.closed, true)
    assert.equal(f.errors.length, 1)
    assert.match(f.errors[0].message, kind === 'clock' ? /clock/ : /incarnations/)
  }
})
test('new epochs retire both pending lanes and permit a fresh global sequence without replaying old effects', t => {
  const f = sharedNetwork(t)
  f.client.receiveScriptEyeCandy(sharedEvent(3, 'script', { revision: 9 }))
  f.client.receiveSpellEyeCandy(sharedEvent(4, 'spell', { revision: 9 }))
  f.client.receiveSnapshot(sharedSnapshot(2, 2))
  assert.equal(f.events.length, 0)
  f.client.receiveScriptEyeCandy(sharedEvent(5, 'script', { revision: 2 }))
  assert.equal(f.events.length, 0)
  f.client.receiveSpellEyeCandy(sharedEvent(1, 'spell', { epoch: 2, revision: 2 }))
  f.client.receiveScriptEyeCandy(sharedEvent(2, 'script', { epoch: 2, revision: 2 }))
  assert.deepEqual(f.events, [
    ['spell', 1],
    ['script', 2],
  ])
  assert.equal(f.errors.length, 0)
})
test('shared pending transport has one bounded capacity across both namespaces', t => {
  const f = sharedNetwork(t)
  for (let sequence = 1; sequence <= 1000; sequence++) {
    const scope = sequence % 2 ? 'script' : 'spell',
      value = sharedEvent(sequence, scope, { revision: 9 })
    if (scope === 'script') f.client.receiveScriptEyeCandy(value)
    else f.client.receiveSpellEyeCandy(value)
  }
  assert.equal(f.client.closed, false)
  assert.equal(f.events.length, 0)
  f.client.receiveScriptEyeCandy(sharedEvent(1001, 'script', { revision: 9 }))
  assert.equal(f.client.closed, true)
  assert.equal(f.errors.length, 1)
  assert.match(f.errors[0].message, /pending shared/)
})
function removal(sequence: number, extras = {}): any {
  return {
    version: 1,
    epoch: 1,
    mapId: 'Owned',
    mapEpoch: 1,
    sequence,
    revision: 1,
    actorId: '0',
    actorIncarnation: 'lease-1',
    kind: 6,
    index: 0,
    animationMs: 0,
    ...extras,
  }
}
test('queued slot clears are a third globally ordered lane between script and spell plays', t => {
  const f = sharedNetwork(t)
  f.client.receiveSpellEyeCandy(sharedEvent(3, 'spell', { revision: 2 }))
  f.client.receiveEyeCandyRemoval(removal(2, { revision: 2 }))
  f.client.receiveScriptEyeCandy(sharedEvent(1, 'script', { revision: 2 }))
  assert.equal(f.events.length, 0)
  f.client.receiveSnapshot(sharedSnapshot(2))
  assert.deepEqual(f.events, [
    ['script', 1],
    ['overlay', 2],
    ['spell', 3],
  ])
  f.client.receiveSpellEyeCandy(sharedEvent(3, 'spell', { revision: 2 }))
  assert.equal(f.events.length, 3)
  assert.equal(f.errors.length, 0)
})
test('clear duplicates are idempotent and conflicting global sequences reject before another slot can be changed', t => {
  const pending = sharedNetwork(t)
  pending.client.receiveEyeCandyRemoval(removal(1, { revision: 2 }))
  pending.client.receiveScriptEyeCandy(sharedEvent(1, 'script', { revision: 2 }))
  assert.equal(pending.client.closed, true)
  assert.equal(pending.events.length, 0)
  assert.match(pending.errors[0].message, /sequence reused/)
  const delivered = sharedNetwork(t)
  delivered.client.receiveEyeCandyRemoval(removal(1))
  delivered.client.receiveEyeCandyRemoval(removal(1))
  assert.deepEqual(delivered.events, [['overlay', 1]])
  delivered.client.receiveEyeCandyRemoval(removal(1, { index: 1 }))
  assert.equal(delivered.client.closed, true)
  assert.match(delivered.errors[0].message, /sequence reused/)
})
test('clear admission rejects wrong slots private fields stale incarnations and impossible current clocks', t => {
  for (const extra of [
    { kind: 8 },
    { index: 7 },
    { itemId: 'private/held-source' },
    { actorIncarnation: 'retired-lease' },
    { animationMs: 1 },
  ]) {
    const f = sharedNetwork(t)
    f.client.receiveEyeCandyRemoval(removal(1, extra))
    assert.equal(f.client.closed, true)
    assert.equal(f.events.length, 0)
    assert.equal(f.errors.length, 1)
  }
})
test('epoch retirement clears queued removals and single-catalog slot plays still share the global clear order', t => {
  const f = sharedNetwork(t)
  f.client.receiveEyeCandyRemoval(removal(4, { revision: 9 }))
  f.client.receiveSnapshot(sharedSnapshot(2, 2))
  f.client.receiveEyeCandyRemoval(removal(1, { epoch: 2, revision: 2 }))
  assert.deepEqual(f.events, [['overlay', 1]])
  const one = sharedNetwork(t, false),
    single = snapshot(2)
  one.client.receiveSnapshot(single)
  one.client.receiveSpellEyeCandy(sharedEvent(1, 'spell', { revision: 2 }))
  one.client.receiveEyeCandyRemoval(removal(2, { revision: 2 }))
  assert.deepEqual(one.events, [
    ['spell', 1],
    ['overlay', 2],
  ])
  assert.equal(one.errors.length, 0)
  const legacy = sharedNetwork(t, false)
  legacy.client.receiveSpellEyeCandy(event())
  legacy.client.receiveEyeCandyRemoval(removal(2))
  assert.equal(legacy.client.closed, true)
  assert.match(legacy.errors[0].message, /legacy/)
  const assigned = sharedNetwork(t, false)
  assigned.client.receiveEyeCandyRemoval(removal(1))
  assigned.client.receiveSpellEyeCandy(event({ sequence: 2 }))
  assert.equal(assigned.client.closed, true)
  assert.match(assigned.errors[0].message, /overlay slots/)
})

test('actual client prepares the admitted902 catalog before any event and preserves one owner across cloned snapshots', async t => {
  const reads: string[] = []
  let resolve!: (value: Uint8Array) => void
  const f = await renderer(t, name => {
      reads.push(name)
      return new Promise<Uint8Array>(yes => {
        resolve = yes
      })
    }),
    owner = f.client.spellEyeCandyResources
  assert.equal(reads.length, 1, 'initial Meta intake starts during catalog attachment, before any play event')
  assert.equal(f.client.spellEyeCandySnapshot().effects.length, 0)
  assert.equal(f.client.spellEyeCandySnapshot().sequence, 0)
  const next = structuredClone(f.frame)
  next.revision = 2
  f.client.authorityState = next
  f.client.applySpellEyeCandyProjection(next)
  assert.equal(f.client.spellEyeCandyResources === owner, true)
  assert.equal(reads.length, 1, 'fresh parsed catalog objects do not start duplicate preparation')
  const ready = assert.rejects(owner.ready, /superseded/)
  f.client.disposeSpellEyeCandy()
  resolve(Buffer.from('retired metadata'))
  await ready
  assert.equal(f.client.spellEyeCandyResources, undefined)
  assert.equal(f.errors.length, 0, 'old preparation cannot fault a retired context')
})

test('selected resource preparation failure faults only its still current renderer without inventing an effect', async t => {
  const f = await renderer(t, async () => null),
    owner = f.client.spellEyeCandyResources
  await assert.rejects(owner.ready, /missing/)
  assert.equal(f.errors.length, 1)
  assert.match(String(f.errors[0]), /missing/)
  assert.equal(f.client.spellEyeCandySnapshot().effects.length, 0)
  assert.equal(f.client.spellEyeCandySnapshot().animationMs, 0)
})

test('resource intake reentrancy cannot install a prepared owner into an already retired spell context', async t => {
  let finish!: (value: Uint8Array) => void
  const f = await renderer(t, (_name, client) => {
    client.disposeSpellEyeCandy()
    return new Promise<Uint8Array>(resolve => {
      finish = resolve
    })
  })
  assert.equal(f.client.spellEyeCandy, undefined)
  assert.equal(f.client.spellEyeCandyResources, undefined)
  assert.equal(f.root.children.length, 1)
  finish(Buffer.from('late retired intake'))
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(f.errors.length, 0)
})

test('prepared failure observers may throw without creating a detached rejection or losing the terminal runtime cause', async t => {
  const unhandled: unknown[] = [],
    observe = (error: unknown) => unhandled.push(error)
  process.on('unhandledRejection', observe)
  t.after(() => process.off('unhandledRejection', observe))
  for (const mode of ['cleanup', 'event', 'noncoercible'] as const) {
    let finish!: (value: Uint8Array | null) => void
    const f = await renderer(
        t,
        () =>
          new Promise<Uint8Array | null>(resolve => {
            finish = resolve
          }),
      ),
      owner = f.client.spellEyeCandyResources
    f.client.onRuntimeError = api.ClientEngine.prototype.onRuntimeError
    // The genuine runtime-error method owns flags/cause and Game:Error. This
    // bounded stop adapter exercises its actual disposal call/observer failure
    // without constructing unrelated renderer/audio/legacy world services.
    f.client.stop = function () {
      this.stopped = true
      this.ready = false
      this.disposeSpellEyeCandy()
      if (mode === 'cleanup') throw new AggregateError([new Error('bounded cleanup')], 'owned stop cleanup failure')
    }
    if (mode !== 'cleanup')
      f.game.events.on('Game:Error', () => {
        throw mode === 'event' ? new Error('owned Game:Error observer failure') : Object.create(null)
      })
    const rejected = assert.rejects(owner.ready, /missing/)
    finish(null)
    await rejected
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(f.client.stopped, true)
    assert.equal(f.client.ready, false)
    assert.match(f.client.runtimeError, /missing/)
    assert.match(f.client.runtimeError, /spell resource error observer failed/)
    assert.match(
      f.client.runtimeError,
      mode === 'cleanup'
        ? /owned stop cleanup failure/
        : mode === 'event'
          ? /owned Game:Error observer failure/
          : /Unprintable observer failure/,
    )
    assert.equal(f.client.spellEyeCandyResources, undefined)
  }
  assert.equal(unhandled.length, 0)
})

test('an old ready-failure observer cannot append diagnostics into its reentrant replacement spell context', async t => {
  const unhandled: unknown[] = [],
    observe = (error: unknown) => unhandled.push(error)
  process.on('unhandledRejection', observe)
  t.after(() => process.off('unhandledRejection', observe))
  let finish!: (value: Uint8Array | null) => void, replacement: any
  const f = await renderer(
      t,
      () =>
        new Promise<Uint8Array | null>(resolve => {
          finish = resolve
        }),
    ),
    old = f.client.spellEyeCandyResources
  f.client.onRuntimeError = api.ClientEngine.prototype.onRuntimeError
  f.client.stop = function () {
    this.stopped = true
    this.ready = false
    this.disposeSpellEyeCandy()
  }
  f.game.events.once('Game:Error', () => {
    f.game.assetLoader.loadFile = () => new Promise<null>(() => {})
    f.client.stopped = false
    f.client.ready = true
    f.client.runtimeError = 'replacement context sentinel'
    f.client.applySpellEyeCandyProjection(f.frame)
    replacement = f.client.spellEyeCandyResources
    throw new Error('old observer failed after replacement')
  })
  const rejected = assert.rejects(old.ready, /missing/)
  finish(null)
  await rejected
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(!!replacement && replacement !== old, true)
  assert.equal(f.client.spellEyeCandyResources === replacement, true)
  assert.equal(f.client.runtimeError, 'replacement context sentinel')
  assert.equal(f.client.stopped, false)
  assert.equal(f.client.ready, true)
  assert.equal(unhandled.length, 0)
})

test('a non-coercible resource rejection still reaches the terminal hook and cannot escape its observer boundary', async t => {
  const unhandled: unknown[] = [],
    observe = (error: unknown) => unhandled.push(error)
  process.on('unhandledRejection', observe)
  t.after(() => process.off('unhandledRejection', observe))
  let reject!: (reason: unknown) => void
  const f = await renderer(
      t,
      () =>
        new Promise<Uint8Array | null>((_resolve, no) => {
          reject = no
        }),
    ),
    owner = f.client.spellEyeCandyResources,
    value = Object.create(null)
  f.client.onRuntimeError = api.ClientEngine.prototype.onRuntimeError
  f.client.stop = function () {
    this.stopped = true
    this.ready = false
    this.disposeSpellEyeCandy()
  }
  f.game.events.on('Game:Error', () => {
    throw Object.create(null)
  })
  const rejected = assert.rejects(owner.ready, (error: unknown) => {
    assert.equal(error === value, true)
    return true
  })
  reject(value)
  await rejected
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(f.client.stopped, true)
  assert.equal(f.client.ready, false)
  assert.match(f.client.runtimeError, /Spell resource preparation failed/)
  assert.match(f.client.runtimeError, /Unprintable observer failure/)
  assert.equal(unhandled.length, 0)
})
