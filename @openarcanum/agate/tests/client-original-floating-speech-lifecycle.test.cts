// SPDX-License-Identifier: GPL-3.0-or-later
// Actual ClientEngine methods and genuine Manager/AssetLoader ownership; this
// authored presentation fixture grants no SourceServer role or gameplay writer.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs') as typeof import('node:fs')
const Module = require('node:module') as typeof import('node:module')
let api, root: string
before(async () => {
  root = path.resolve(__dirname, '../../..')
  const { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol';export {default as ClientEngine} from './client/ClientEngine';export {default as Manager} from './shared/entity/Manager';export {default as AssetLoader} from './shared/assets/AssetLoader';export {default as Sprite} from './client/Sprite';export {default as Spritesheet} from './client/isometric/Spritesheet';export {default as Projector} from './client/isometric/Projector';export {Container,TextureSource,Cache} from 'pixi.js';`,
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
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const FONT = 'fc88f695a07daf048888fd9101751c473a9af33dbe5115a0a68627c38f930fd8'
const resource = 'local-data/research/lukan-encounter-2026-10-21/font229-installed-attempt2/flare12font.art'
const id = 'Owned/Sector/0/0/Npc/static-owned.json',
  session = 'a'.repeat(32)
function actor() {
  return {
    id,
    allocationId: 'r1:0:00000001:00000000',
    type: 'Npc',
    prototypeId: 990002,
    mapId: 'Owned',
    location: [5, 3],
    screenOffset: [5, -3],
    currentArtId: 0x10000000,
  }
}
function snapshot(revision = 1, sessionId = session, mapEpoch = 1) {
  return {
    revision,
    scriptEpoch: 1,
    mapEpoch,
    mapId: 'Owned',
    originalFloatingSpeech: {
      version: 1,
      sessionId,
      font: { profile: 'arcanum-font229-ascii-rgba8-v1', path: resource, sha256: FONT, byteLength: 21122 },
      actors: [actor()],
    },
  }
}
function envelope(frame, sequence = 1) {
  return {
    version: api.AUTHORITY_PROTOCOL_VERSION,
    sessionId: frame.originalFloatingSpeech.sessionId,
    revision: frame.revision,
    scriptEpoch: frame.scriptEpoch,
    mapEpoch: frame.mapEpoch,
    mapId: frame.mapId,
    lines: [
      {
        version: 1,
        kind: 'native-text-bubble',
        sequence,
        actor: frame.originalFloatingSpeech.actors[0],
        text: 'A',
        style: 0,
        durationSeconds: -1,
        speechId: -1,
        revision: frame.revision,
        scriptEpoch: frame.scriptEpoch,
        mapEpoch: frame.mapEpoch,
        mapId: frame.mapId,
      },
    ],
  }
}

test('actual map projection retirement preserves only matching incoming session events and their original receipt DWORD', () => {
  const client = Object.create(api.ClientEngine.prototype),
    old = snapshot(),
    incoming = snapshot(2, 'b'.repeat(32), 2)
  Object.assign(client, {
    stopped: false,
    authorityState: old,
    authority: { snapshot: old },
    originalFloatingSpeechPending: [],
  })
  client.receiveOriginalFloatingSpeech(envelope(old), 11)
  client.authority.snapshot = incoming
  client.receiveOriginalFloatingSpeech(envelope(incoming), 0xfffffff0)
  assert.equal(client.originalFloatingSpeechPending.length, 2)
  client.disposeOriginalFloatingSpeech(incoming)
  assert.equal(client.originalFloatingSpeechPending.length, 1)
  assert.equal(client.originalFloatingSpeechPending[0].event.sessionId, incoming.originalFloatingSpeech.sessionId)
  assert.equal(client.originalFloatingSpeechPending[0].receivedAt, 0xfffffff0)
  client.disposeOriginalFloatingSpeech()
  assert.equal(client.originalFloatingSpeechPending.length, 0)
})

test('actual ClientEngine binds a basename-indexed genuine NPC uniquely, retains future revision envelopes and refuses pooled/ambiguous allocations', async t => {
  if (!fs.existsSync(path.join(root, resource))) {
    t.skip('private installed font229 fixture unavailable')
    return
  }
  const previous = (globalThis as any).AGate
  ;(globalThis as any).AGate = { getAppPath: (part: string) => path.join(root, part) }
  const loader = new api.AssetLoader(),
    prototype = {
      Base: { type: 'Npc', prototype: 990002, location: [5, 3], offset: [0, 0], flags: [] },
      Critter: {},
      Npc: {},
    }
  const ordinary = loader.loadJsonFile.bind(loader)
  loader.loadJsonFile = async (file: string) => (file === 'owned-npc' ? structuredClone(prototype) : ordinary(file))
  const game = { events: new EventEmitter(), options: { headless: true, standaloneMode: true }, assetLoader: loader },
    manager = new api.Manager(game)
  let client, stage
  try {
    await manager.loadPrototype('990002', 'owned-npc')
    const npc = await manager.newEntity('static-owned', { Base: { prototype: 990002 } })
    npc.sourcePath = id
    stage = new api.Container()
    const mapRoot = new api.Container()
    stage.addChild(mapRoot)
    mapRoot.position.set(400, 0)
    const map = { id: 'Owned', rootGroup: mapRoot },
      world = { events: game.events, entityManager: manager, maps: new Map([['Owned', map]]) }
    Object.assign(map, { world })
    Object.assign(game, { world })
    npc.map = map
    const first = snapshot(),
      errors: unknown[] = []
    client = Object.create(api.ClientEngine.prototype)
    Object.assign(client, {
      gameEngine: game,
      world,
      map,
      ready: true,
      stopped: false,
      authorityState: first,
      originalFloatingSpeechPending: [],
      scene: { pixi: { stage } },
      onRuntimeError: (error: unknown) => errors.push(error),
    })
    assert.equal(manager.entities.get(id), undefined)
    client.applyOriginalFloatingSpeechProjection(first)
    await client.originalFloatingSpeechVisualReady
    assert.equal(errors.length, 0)
    assert.ok(client.originalFloatingSpeech)
    const view = { world: mapRoot, width: 1000, height: 700, zoomPolicy: 'screen-pixel-fixed' }
    client.receiveOriginalFloatingSpeech(envelope(first), 100)
    client.renderOriginalFloatingSpeech(101, view)
    assert.equal(
      client.originalFloatingSpeech.state.slots.some(slot => slot.flags & 1),
      true,
    )
    assert.equal(
      client.originalFloatingSpeech.group.children.some(sprite => sprite.visible),
      true,
    )
    // Received revision3 is valid for the network's latest snapshot but cannot
    // be consumed by the still-applied revision2 map/context. Keep its age.
    const second = snapshot(2),
      third = snapshot(3)
    client.authorityState = second
    client.authority = { snapshot: third }
    client.applyOriginalFloatingSpeechProjection(second)
    client.receiveOriginalFloatingSpeech(envelope(third, 2), 102)
    client.renderOriginalFloatingSpeech(103, view)
    assert.equal(client.originalFloatingSpeechPending.length, 1)
    assert.equal(client.originalFloatingSpeechPending[0].receivedAt, 102)
    client.authorityState = third
    client.applyOriginalFloatingSpeechProjection(third)
    client.renderOriginalFloatingSpeech(104, view)
    assert.equal(client.originalFloatingSpeechPending.length, 0)
    assert.equal(client.originalFloatingSpeech.state.slots.find(slot => slot.flags & 1).timestamp, 102)
    const duplicate = await manager.newEntity('duplicate', { Base: { prototype: 990002 } })
    duplicate.sourcePath = id
    duplicate.map = map
    client.renderOriginalFloatingSpeech(105, view)
    assert.equal(
      client.originalFloatingSpeech.state.slots.some(slot => slot.flags & 1),
      false,
    )
    manager.removeEntity(duplicate)
    client.receiveOriginalFloatingSpeech(envelope(third, 3), 106)
    client.renderOriginalFloatingSpeech(106, view)
    const controller = client.originalFloatingSpeech
    assert.equal(
      controller.state.slots.some(slot => slot.flags & 1),
      true,
    )
    manager.removeEntity(npc)
    const reused = await manager.newEntity('static-owned', { Base: { prototype: 990002 } })
    reused.sourcePath = id
    reused.map = map
    assert.equal(reused === npc, true, 'reaches actual Manager pooled reuse')
    client.renderOriginalFloatingSpeech(107, view)
    assert.equal(
      controller.state.slots.some(slot => slot.flags & 1),
      false,
    )
    client.disposeOriginalFloatingSpeech()
    assert.equal(controller.disposed, true)
    assert.equal(stage.children.length, 1)
  } finally {
    client?.disposeOriginalFloatingSpeech()
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
    stage?.destroy({ children: true })
    game.events.removeAllListeners()
    if (previous === undefined) delete (globalThis as any).AGate
    else (globalThis as any).AGate = previous
  }
})

test('actual NPC octant projection selects real Stand textures while one bubble survives; restore retires old speech without replay', async t => {
  if (!fs.existsSync(path.join(root, resource))) {
    t.skip('private installed font229 fixture unavailable')
    return
  }
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'AGate'),
    directions = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest'],
    clip = 'Critter/Human/Male/OwnedSpeechTurn/None/Unarmed/Stand',
    rawWord = 0x28003000,
    source = new api.TextureSource({ width: 8, height: 1 }),
    sheets = new Map<string, any>(),
    stage = new api.Container(),
    mapRoot = new api.Container()
  Object.defineProperty(globalThis, 'AGate', {
    configurable: true,
    value: {
      getAppPath: (part: string) => path.join(root, part),
      getDataPath: (part: string) => part,
      Const: { Sprite: { DefaultExt: 'png' } },
    },
  })
  const loader = new api.AssetLoader(),
    ordinary = loader.loadJsonFile.bind(loader),
    findDirs = loader.findDirs.bind(loader),
    prototype = {
      Base: { type: 'Npc', prototype: 990002, location: [5, 3], offset: [0, 0], flags: [] },
      Critter: {},
      Npc: {},
      Visual: {
        classes: {
          current: {
            type: 'Critter',
            artIdentityVersion: 1,
            race: 'Human',
            gender: 'Male',
            armor: 'OwnedSpeechTurn',
            shield: 'None',
            weapon: 'Unarmed',
            animation: 'Stand',
            stage: 'West',
            frame: 0,
            variant: 0,
            rawId: rawWord,
          },
        },
        render: { flags: [], alpha: 255, scale: 100 },
      },
    },
    game: any = { events: new EventEmitter(), options: { headless: true, standaloneMode: true }, assetLoader: loader },
    manager = new api.Manager(game),
    errors: unknown[] = []
  let client: any, sprite: any
  try {
    for (const [index, direction] of directions.entries()) {
      const key = clip + '/0/' + direction,
        sheet = new api.Spritesheet(source, {
          frames: { [key + '/0']: { frame: { x: index, y: 0, w: 1, h: 1 }, trimmed: false } },
        })
      sheets.set(direction, sheet)
      loader.loadedAssets.set(key, { key, spritesheet: sheet })
    }
    loader.loadJsonFile = async (file: string) =>
      file === 'owned-turn-npc'
        ? structuredClone(prototype)
        : file === 'Gfx/2D/' + clip + '/Meta.json'
          ? { frameRate: 0, animated: false, imageExtension: 'png', paletteSlots: [0], stageCount: 8, sourceFlags: 2 }
          : ordinary(file)
    loader.findDirs = async (dir: string, ...rest: unknown[]) =>
      dir === 'Gfx/2D/' + clip + '/0' ? directions : Reflect.apply(findDirs, loader, [dir, ...rest])
    await manager.loadPrototype('990002', 'owned-turn-npc')
    const npc = await manager.newEntity('static-owned', { Base: { prototype: 990002 } })
    npc.sourcePath = id
    stage.addChild(mapRoot)
    mapRoot.position.set(400, 0)
    const map: any = { id: 'Owned', rootGroup: mapRoot, objectGroup: mapRoot },
      world: any = { events: game.events, entityManager: manager, maps: new Map([['Owned', map]]) }
    map.world = world
    game.world = world
    npc.map = map
    const scene: any = {
      assetLoader: loader,
      isometric: { projector: new api.Projector({ width: 1000, height: 700 }, 0) },
      pixi: { stage },
      roofLayer: { isInteriorVisible: () => true },
    }
    sprite = new api.Sprite(scene)
    npc.visual.classes.current.sprite = sprite
    await sprite.load(npc.visual.classes.current)
    mapRoot.addChild(sprite.iso)
    client = Object.create(api.ClientEngine.prototype)
    Object.assign(client, {
      gameEngine: game,
      options: game.options,
      world,
      map,
      scene,
      ready: true,
      stopped: false,
      npcEntities: new Map(),
      npcPoses: new Map(),
      npcDirections: new Map(),
      npcSpriteLoads: new Map(),
      npcVisualEpoch: 1,
      originalFloatingSpeechPending: [],
      onRuntimeError: (error: unknown) => errors.push(error),
    })
    const view = { world: mapRoot, width: 1000, height: 700, zoomPolicy: 'screen-pixel-fixed' },
      entities = new Map([[id, npc]])
    const apply = async (revision: number, direction: number, sessionId = session, epoch = 1) => {
      const frame: any = snapshot(revision, sessionId, epoch)
      frame.scriptEpoch = epoch
      frame.pause = { supported: true, paused: true }
      frame.originalFloatingSpeech.actors[0].currentArtId = ((rawWord & ~0x3800) | (direction << 11)) >>> 0
      frame.npcs = [
        { id, location: [5, 3], movement: null, sourcePose: { direction, screenOffset: [5, -3], animation: null } },
      ]
      client.authorityState = frame
      client.applyNpcPoses(frame.npcs, entities)
      client.applyOriginalFloatingSpeechProjection(frame)
      await Promise.all([client.npcVisualReady, client.originalFloatingSpeechVisualReady])
      client.updateNpcPresentation(60000)
      assert.equal(sprite.stage, directions[direction])
      assert.equal(sprite.frame, 0)
      assert.equal(sprite.iso.texture === sheets.get(directions[direction]).getTextureByIndex(0), true)
      assert.equal(
        npc.visual.classes.current.rawId,
        rawWord,
        'public octants never rewrite the immutable authored AID supplier',
      )
      assert.deepEqual([npc.base.location.x, npc.base.location.y], [5, 3])
      assert.equal(sprite.iso.visible, true)
      return frame
    }
    const first = await apply(1, 6)
    client.receiveOriginalFloatingSpeech(envelope(first), 100)
    client.renderOriginalFloatingSpeech(100, view)
    const controller = client.originalFloatingSpeech,
      buffer = controller.group.children[7].texture.source,
      position = [sprite.iso.isoX, sprite.iso.isoY],
      originalLine = envelope(first)
    for (const [index, direction] of [7, 0, 1, 2, 3, 4, 5, 6].entries()) {
      await apply(index + 2, direction)
      client.renderOriginalFloatingSpeech(101 + index, view)
      assert.equal(client.originalFloatingSpeech === controller, true)
      assert.equal(controller.state.slots.filter(slot => slot.flags & 1).length, 1)
      assert.equal(controller.state.slots[7].timestamp, 100)
      assert.equal(controller.group.children[7].texture.source === buffer, true)
      assert.deepEqual([sprite.iso.isoX, sprite.iso.isoY], position)
    }
    const incoming: any = snapshot(20, 'b'.repeat(32), 2)
    incoming.scriptEpoch = 2
    client.disposeOriginalFloatingSpeech(incoming)
    assert.equal(controller.disposed, true)
    assert.equal(buffer.destroyed, true)
    await apply(20, 1, 'b'.repeat(32), 2)
    client.renderOriginalFloatingSpeech(200, view)
    assert.equal(
      client.originalFloatingSpeech.state.slots.every(slot => !(slot.flags & 1)),
      true,
      'restored pose alone does not replay a float',
    )
    client.receiveOriginalFloatingSpeech(originalLine, 201)
    client.renderOriginalFloatingSpeech(201, view)
    assert.equal(client.originalFloatingSpeechPending.length, 0)
    assert.equal(
      client.originalFloatingSpeech.state.slots.every(slot => !(slot.flags & 1)),
      true,
    )
    assert.equal(errors.length, 0)
  } finally {
    client?.disposeOriginalFloatingSpeech()
    if (sprite && !sprite.iso.destroyed) sprite.iso.destroy()
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
    stage.destroy({ children: true })
    for (const sheet of sheets.values())
      for (const [key, texture] of Object.entries(sheet.textures) as [string, any][]) {
        api.Cache.remove(key)
        texture.destroy(false)
      }
    source.destroy()
    game.events.removeAllListeners()
    if (previous) Object.defineProperty(globalThis, 'AGate', previous)
    else Reflect.deleteProperty(globalThis, 'AGate')
  }
})
