// SPDX-License-Identifier: GPL-3.0-or-later
// Real Manager/Scene/Sprite/Pixi and owned atlas providers. Captured Source wire
// bodies exercise async acquisition; no Source/queue authority or GPU parity claim.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const fs = require('node:fs/promises') as typeof import('node:fs/promises'),
  os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let runtime: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: [
          "export {snapshotNpcs} from './client/ClientNpcTypes'",
          "export {readOriginalNpcBodyPose,originalNpcBodySelection} from './shared/render/OriginalNpcBodyPose'",
          "export {snapshotVisual} from './client/SpriteVisual'",
          "export {default as GameMap} from './shared/map/GameMap';export {default as Sector} from './shared/map/Sector'",
          "export {prepareOriginalNpcBodyClips} from './client/OriginalNpcBodyPresentation'",
          "export {default as ClientEngine} from './client/ClientEngine'",
          "export {default as Manager} from './shared/entity/Manager'",
          "export {default as AssetLoader} from './shared/assets/AssetLoader'",
          "export {default as Scene} from './client/Scene';export {default as Sprite} from './client/Sprite';export {default as Isometric} from './client/isometric/Isometric';export {default as Camera} from './client/isometric/Camera';export {default as Spritesheet} from './client/isometric/Spritesheet';export * as PIXI from 'pixi.js'",
        ].join('\n'),
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'original-npc-body-presentation.ts',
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
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  runtime = compiled.exports
})
const ID = 'Owned/Sector/0/0/Npc/ranged.json',
  identity = 'b'.repeat(64),
  mutable = (31 << 6) | (7 << 11) | (31 << 14) | 15
const suppliers = [
  ['Unarmed/Stand', 1, 6, 0],
  ['Unarmed/Walk', 10, 17, 9],
  ['Unarmed/Run', 10, 20, 9],
  ['Bow/Stand', 5, 5, 4],
  ['Bow/Walk', 10, 17, 9],
  ['Default/Stand', 5, 5, 4],
  ['Unarmed/Throw', 11, 12, 4],
  ['Default/Attack', 9, 15, 6],
  ['Default/AttackLow', 7, 13, 5],
  ['Bow/Attack', 8, 10, 6],
  ['Bow/AttackLow', 8, 10, 6],
  ['Dagger/Stand', 5, 5, 4],
  ['Dagger/Walk', 10, 17, 9],
  ['Dagger/Attack', 9, 12, 6],
  ['Dagger/AttackLow', 7, 11, 5],
  ['Unarmed/FallDown', 6, 10, 3],
  ['Unarmed/GetUp', 19, 14, 18],
  ['Default/Stunned', 8, 6, 7],
  ['Unarmed/Decapitation', 7, 11, 3],
  ['Unarmed/BlownOut', 8, 12, 4],
  ['Unarmed/SeveredLeg', 9, 13, 4],
] as const
const roles = [
  [0, 0],
  [0, 1],
  [0, 6],
  [0, 7],
  [0, 17],
  [0, 18],
  [0, 19],
  [8, 0],
  [8, 1],
  [8, 6],
  [1, 0],
  [1, 14],
  [1, 20],
  [1, 21],
  [8, 14],
  [8, 20],
  [8, 21],
  [2, 0],
  [2, 1],
  [2, 6],
  [2, 14],
  [2, 20],
  [2, 21],
] as const
function supplier(weapon: number, animation: number) {
  const a =
      animation === 1
        ? 'Walk'
        : animation === 6
          ? 'Run'
          : animation === 7
            ? 'FallDown'
            : animation === 8
              ? 'GetUp'
              : animation === 23
                ? 'Stunned'
                : animation === 17
                  ? 'Decapitation'
                  : animation === 18
                    ? 'BlownOut'
                    : animation === 19
                      ? 'SeveredLeg'
                      : animation === 14
                        ? 'Throw'
                        : animation === 20
                          ? 'Attack'
                          : animation === 21
                            ? 'AttackLow'
                            : 'Stand',
    w =
      animation === 23
        ? 'Default'
        : animation === 7 || animation === 8 || animation === 14 || ((weapon === 8 || weapon === 2) && animation === 6)
          ? 'Unarmed'
          : weapon === 1
            ? 'Default'
            : weapon === 8
              ? 'Bow'
              : weapon === 2
                ? 'Dagger'
                : 'Unarmed'
  return suppliers.find(row => row[0] === `${w}/${a}`)!
}
function body(frame = 0, weapon = 8, animation = 20, rotation = 3) {
  const clip = supplier(weapon, animation)
  return {
    version: 1,
    profile: 'source-npc17208-attack-body-v1',
    contentIdentity: identity,
    currentAid: ((0x2a102020 & ~mutable) | weapon | (animation << 6) | (rotation << 11) | (frame << 14)) >>> 0,
    screenOffset: [0, 0],
    frameCount: clip[1],
    actionFrame: clip[3],
    sourceFps: clip[2],
  }
}
function humanBody(frame = 0, weapon = 1, animation = 20, rotation = 3, palette = 2) {
  return {
    ...body(frame, weapon, animation, rotation),
    profile: 'source-npc17092-attack-body-v1',
    currentAid:
      ((0x28501820 & ~(mutable | 48)) |
        (palette << 4) |
        weapon |
        (animation << 6) |
        (rotation << 11) |
        (frame << 14)) >>>
      0,
  }
}
function nativeBody(frame = 0, animation = 7, rotation = 3, unique = false, weapon = 0) {
  const clip = supplier(weapon, animation),
    sourceAid = unique ? 0xd0102010 : 0x2a102020
  return {
    ...body(frame, weapon, animation, rotation),
    profile: 'source-npc-body-v1',
    sourceAid,
    prototypeId: unique ? 17102 : 17208,
    currentAid: ((sourceAid & ~mutable) | weapon | (animation << 6) | (rotation << 11) | (frame << 14)) >>> 0,
    resourcePath: (unique ? 'UniqueNpc/HumanTownsperson/None/' : 'Critter/Gnome/Male/Villager/None/') + clip[0],
  }
}
const wire = (value: unknown = body(), lifecycle?: { life: string; corpseApplied: boolean; destroyed?: boolean }) => ({
  id: ID,
  location: [2, 2],
  movement: null,
  sourcePose: null,
  sourceBody: value,
  ...(value &&
  typeof value === 'object' &&
  Object.getOwnPropertyDescriptor(value, 'profile')?.value === 'source-npc-body-v1'
    ? {
        sourceLifecycle: {
          destroyed: false,
          ...(lifecycle ?? {
            life: [7, 17, 18, 19].includes(((value as { currentAid: number }).currentAid >>> 6) & 31)
              ? 'dead'
              : 'conscious',
            corpseApplied: false,
          }),
        },
      }
    : {}),
})
function deferred() {
  let resolve!: () => void, reject!: (error: Error) => void
  const promise = new Promise<void>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}
const flush = async () => {
  for (let i = 0; i < 30; i++) await Promise.resolve()
}
async function fixture(
  t: import('node:test').TestContext,
  human = false,
  palette = 2,
  unique = false,
  actualMap = false,
) {
  const previous = {
      AGate: Object.getOwnPropertyDescriptor(globalThis, 'AGate'),
      lll: Object.getOwnPropertyDescriptor(globalThis, 'lll'),
      lle: Object.getOwnPropertyDescriptor(globalThis, 'lle'),
    },
    directory = await fs.mkdtemp(path.join(os.tmpdir(), 'native-body-owned-atlas-')),
    paths = Object.fromEntries(
      suppliers.map(([name]) => [
        name,
        (unique
          ? 'UniqueNpc/HumanTownsperson/None/'
          : human
            ? 'Critter/Human/Male/Robe/None/'
            : 'Critter/Gnome/Male/Villager/None/') + name,
      ]),
    ),
    dirs = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest']
  Object.defineProperty(globalThis, 'AGate', {
    configurable: true,
    value: {
      getDataPath: (name: string) => path.join(directory, name),
      getAppPath: (name: string) => (path.isAbsolute(name) ? name : path.join(directory, name)),
      Const: { Sprite: { DefaultExt: 'png' } },
    },
  })
  Object.defineProperty(globalThis, 'lll', { configurable: true, value: () => {} })
  Object.defineProperty(globalThis, 'lle', { configurable: true, value: () => {} })
  const errors: Error[] = [],
    client = Object.create(runtime.ClientEngine.prototype),
    loader = new runtime.AssetLoader(),
    game: any = { events: new EventEmitter(), options: { headless: true, standaloneMode: true }, assetLoader: loader },
    manager = new runtime.Manager(game),
    root = new runtime.PIXI.Container(),
    group = new runtime.PIXI.Container(),
    world: any = { gameEngine: game, events: game.events, entityManager: manager, maps: new Map() },
    map: any = actualMap
      ? new runtime.GameMap(world, 'Owned')
      : { id: 'Owned', getTile: () => ({ outdoor: true }), moveEntity() {} }
  Object.assign(map, { world, objectGroup: group, rootGroup: root })
  world.maps.set('Owned', map)
  if (actualMap) {
    map.width = map.height = 1
    const sector = new runtime.Sector(map)
    Object.assign(sector, {
      id: '0/0',
      x: 0,
      y: 0,
      entities: new Map(),
      tiles: Array.from({ length: 64 }, () =>
        Array.from({ length: 64 }, () => ({ type: 1, blocked: false, outdoor: true })),
      ),
    })
    map.sectors.add(sector)
  }
  root.addChild(group)
  game.world = world
  const document = {
    Base: { type: 'Npc', prototype: human ? 17092 : 17208, location: [2, 2], offset: [0, 0], flags: [] },
    Critter: {},
    Npc: {},
    Visual: {
      classes: {
        current: {
          type: 'Critter',
          artIdentityVersion: 1,
          rawId: human ? ((0x28501820 & ~48) | (palette << 4)) >>> 0 : 0x2a102020,
          race: human ? 'Human' : 'Gnome',
          gender: 'Male',
          armor: human ? 'Robe' : 'Villager',
          shield: 'None',
          weapon: 'Unarmed',
          animation: 'Stand',
          stage: 'South',
          frame: 0,
          variant: palette,
        },
      },
      render: { flags: [], scale: 100, alpha: 255 },
    },
  }
  if (unique) {
    document.Base.prototype = 17102
    Object.assign(document.Visual.classes.current, {
      type: 'UniqueNpc',
      name: 'HumanTownsperson',
      rawId: 0xd0102010,
      variant: 1,
    })
  }
  await fs.writeFile(path.join(directory, 'owned-healer'), JSON.stringify(document))
  const textures: any[] = [],
    sources: any[] = [],
    keys: string[] = [],
    requests: string[] = [],
    pending = new Set<ReturnType<typeof deferred>>()
  let held: { suffix: string; gate: ReturnType<typeof deferred> } | undefined
  for (const [animation, frames, fps, trigger] of suppliers) {
    const clip = path.join(directory, 'Gfx/2D', paths[animation])
    await fs.mkdir(clip, { recursive: true })
    await fs.writeFile(
      path.join(clip, 'Meta.json'),
      JSON.stringify({
        frameRate: fps,
        triggerFrame: trigger,
        animated: false,
        imageExtension: 'png',
        paletteSlots: [0, 1, 2, 3],
        stageCount: 8,
        sourceFlags: 0,
      }),
    )
    const source = new runtime.PIXI.TextureSource({
      resource: { width: frames * 4, height: 4, pixels: new Uint8ClampedArray(frames * 64) },
      width: frames * 4,
      height: 4,
    })
    sources.push(source)
    for (const direction of dirs) {
      await fs.mkdir(path.join(clip, String(palette), direction), { recursive: true })
      const key = paths[animation] + '/' + palette + '/' + direction,
        entries: any = {}
      for (let frame = 0; frame < frames; frame++)
        entries[key + '/' + frame] = { frame: { x: frame * 4, y: 0, w: 4, h: 4 }, trimmed: false }
      const sheet = new runtime.Spritesheet(source, { frames: entries })
      textures.push(...Object.values(sheet.textures))
      keys.push(...Object.keys(entries))
      loader.loadedAssets.set(key, { key, type: 'atlas', spritesheet: sheet })
    }
  }
  const actualJson = loader.loadJsonFile,
    actualDirs = loader.findDirs,
    actualAsset = loader.loadAsset,
    providerCalls: { provider: string; path: string }[] = []
  let blocked = false
  const provider = (name: string, file: string) => {
    providerCalls.push({ provider: name, path: file })
    if (blocked) throw new Error('Hot prepared clip invoked provider ' + name)
  }
  loader.loadJsonFile = async function (file: string) {
    provider('json', file)
    if (file.endsWith('/Meta.json')) requests.push(file)
    if (held && file.endsWith(held.suffix)) {
      const item = held
      held = undefined
      await item.gate.promise
      pending.delete(item.gate)
    }
    return actualJson.call(this, file)
  }
  loader.findDirs = function (file: string, ...args: unknown[]) {
    provider('dirs', file)
    return actualDirs.call(this, file, ...args)
  }
  loader.loadAsset = function (descriptor: any, ...args: unknown[]) {
    provider('atlas', String(descriptor.key))
    return actualAsset.call(this, descriptor, ...args)
  }
  await manager.loadPrototype(String(document.Base.prototype), 'owned-healer')
  const entity = await manager.newEntity('owned-healer-instance', {
    Base: { prototype: document.Base.prototype, location: [2, 2] },
  })
  entity.sourcePath = ID
  entity.map = map
  if (actualMap) map.sectors.get(0, 0).addEntity(entity)
  const visual = entity.visual.classes.current,
    calls: any[] = [],
    frames: number[] = [],
    updates: number[] = [],
    positions: number[][] = []
  client.gameEngine = game
  client.world = world
  client.options = {}
  client.ready = true
  client.stopped = false
  client.map = map
  client.mapGeneration = 0
  client.npcVisualEpoch = 0
  client.authorityState = { pause: { paused: false } }
  client.authorityReceivedAt = performance.now()
  const scene = new runtime.Scene(client)
  client.scene = scene
  const camera = new runtime.Camera()
  Object.assign(camera, { x: 0, y: 0, width: 800, height: 600 })
  scene.camera = camera
  scene.isometric = new runtime.Isometric(scene)
  scene.renderer = { stop() {} }
  scene.roofLayer = { isInteriorVisible: () => true }
  for (const key of [
    'npcPoses',
    'npcEntities',
    'npcDirections',
    'npcSpriteLoads',
    'scriptSpriteLoads',
    'scriptObjects',
  ])
    client[key] = new Map()
  client.onRuntimeError = (error: Error) => errors.push(error)
  const sprite = new runtime.Sprite(scene)
  sprite.setData(entity)
  visual.sprite = sprite
  await sprite.load(visual)
  group.addChild(sprite.iso)
  sprite.iso.offset = { x: 4, y: -2 }
  const change = sprite.change,
    setFrame = sprite.setFrame,
    setPosition = sprite.setPosition,
    update = sprite.update
  sprite.change = async function (selected: any) {
    calls.push(runtime.snapshotVisual(selected))
    return change.call(this, selected)
  }
  sprite.setFrame = function (frame: number) {
    frames.push(frame)
    return setFrame.call(this, frame)
  }
  sprite.setPosition = function (x: number, y: number) {
    positions.push([x, y])
    return setPosition.call(this, x, y)
  }
  sprite.update = function (ms: number) {
    updates.push(ms)
    return update.call(this, ms)
  }
  t.after(async () => {
    try {
      for (const gate of pending) gate.resolve()
      if (!client.stopped) client.stop()
      await flush()
    } finally {
      if (!sprite.iso.destroyed) sprite.iso.destroy({ children: true })
      for (const e of [...manager.entities.values()]) manager.removeEntity(e)
      game.events.removeAllListeners()
      loader.loadedAssets.clear()
      loader.pendingAssets.clear()
      root.destroy({ children: true })
      for (const texture of textures) texture.destroy(false)
      for (const source of sources) source.destroy()
      for (const key of keys) runtime.PIXI.Cache.remove(key)
      for (const [name, descriptor] of Object.entries(previous))
        if (descriptor) Object.defineProperty(globalThis, name, descriptor)
        else Reflect.deleteProperty(globalThis, name)
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  const apply = (
    value: unknown = human ? humanBody(0, 1, 20, 3, palette) : body(),
    lifecycle?: { life: string; corpseApplied: boolean; destroyed?: boolean },
  ) => {
    const row = wire(value, lifecycle)
    if (row.sourceLifecycle)
      client.resourceState = {
        epoch: 1,
        clockMs: 0,
        sequence: 0,
        actors: [
          {
            id: ID,
            life: row.sourceLifecycle.life,
            hitPoints: row.sourceLifecycle.life === 'dead' ? -1 : 10,
            maxHitPoints: 10,
            fatiguePoints: row.sourceLifecycle.life === 'unconscious' ? 0 : 100,
            maxFatigue: 100,
            profile: 'original-npc82-68',
            healthSequence: 0,
            fatigueSequence: 0,
          },
        ],
      }
    client.applyNpcPoses(runtime.snapshotNpcs([row]), new Map([[ID, entity]]))
  }
  const holdMeta = (animation: string) => {
    const gate = deferred()
    pending.add(gate)
    held = { suffix: paths[animation] + '/Meta.json', gate }
    return gate
  }
  const hideRotation = async (animation: string, direction: string) => {
    const from = path.join(directory, 'Gfx/2D', paths[animation], String(palette), direction),
      to = path.join(directory, 'Gfx/2D', paths[animation], 'held-' + direction)
    await fs.rename(from, to)
    return () => fs.rename(to, from)
  }
  const replaceSheet = (animation: string, direction: string) => {
    const key = paths[animation] + '/' + palette + '/' + direction,
      old = loader.loadedAssets.get(key)
    assert.ok(old?.spritesheet)
    const sheet = new runtime.Spritesheet(old.spritesheet.baseTexture, old.spritesheet.data)
    textures.push(...Object.values(sheet.textures))
    loader.loadedAssets.set(key, { ...old, spritesheet: sheet })
    return sheet
  }
  assert.equal(manager.captureEntityAllocation(entity).isCurrent(), true)
  return {
    client,
    entity,
    visual,
    sprite,
    calls,
    frames,
    updates,
    positions,
    errors,
    apply,
    manager,
    requests,
    holdMeta,
    hideRotation,
    providerCalls,
    blockProviders: (value: boolean) => {
      blocked = value
    },
    replaceSheet,
  }
}

test('native body wire admits the declared combat and unarmed death roles while preserving word palette and strict data fields', () => {
  for (const [weapon, animation] of roles)
    for (let rotation = 0; rotation < 8; rotation++) {
      const clip = supplier(weapon, animation),
        input = body(clip[1] - 1, weapon, animation, rotation),
        [row] = runtime.snapshotNpcs([wire(input)]),
        selected = runtime.originalNpcBodySelection(row.sourceBody)
      assert.equal(row.sourceBody.currentAid, input.currentAid)
      assert.equal(selected.weapon + '/' + selected.animation, clip[0])
      assert.equal(selected.frame, clip[1] - 1)
      assert.equal(
        selected.stage,
        ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest'][rotation],
      )
      assert.equal((row.sourceBody.currentAid >>> 4) & 3, 2)
      input.screenOffset[0] = 9
      assert.deepEqual(row.sourceBody.screenOffset, [0, 0])
      assert.ok(Object.isFrozen(row.sourceBody))
    }
  for (const bad of [
    { ...body(), currentAid: body().currentAid ^ 16 },
    { ...body(), currentAid: body().currentAid ^ 0x10000000 },
    { ...body(), currentAid: (body().currentAid & ~15) | 3 },
    { ...body(), currentAid: (body().currentAid & ~(31 << 6)) | (2 << 6) },
    { ...body(), frameCount: 0 },
    { ...body(), sourceFps: 0 },
    { ...body(), sourceFps: 10.5 },
    { ...body(), goal: 18 },
    { ...body(), contentIdentity: 'bad' },
  ])
    assert.throws(() => runtime.snapshotNpcs([wire(bad)]), /NPC body pose/)
  let calls = 0
  for (const key of ['profile', 'currentAid', 'sourceFps']) {
    const row: any = { ...body() }
    Object.defineProperty(row, key, {
      get() {
        calls++
        throw Error('accessor')
      },
    })
    assert.throws(() => runtime.readOriginalNpcBodyPose(row), /NPC body pose/)
  }
  assert.equal(calls, 0)
  assert.throws(
    () => runtime.snapshotNpcs([{ ...wire(), sourcePose: { screenOffset: [0, 0], direction: 3, animation: null } }]),
    /conflicting body/,
  )
})
test('real Sprite displays every attack supplier frame and direction using palette two without client extrapolation', async t => {
  const f = await fixture(t),
    source = runtime.snapshotVisual(f.visual)
  for (const [weapon, animation] of roles) {
    const clip = supplier(weapon, animation)
    for (let direction = 0; direction < 8; direction++)
      for (let frame = 0; frame < clip[1]; frame++) {
        f.apply({ ...body(frame, weapon, animation, direction), screenOffset: [3, -7] })
        await f.client.npcVisualReady
        assert.equal(f.sprite.path, 'Critter/Gnome/Male/Villager/None/' + clip[0])
        assert.equal(f.sprite.frame, frame)
        assert.equal(
          f.sprite.stage,
          ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest'][direction],
        )
        assert.equal(f.sprite.meta.variant, 2)
        assert.equal(f.sprite.totalFrames, clip[1])
        assert.equal(f.sprite.triggerFrame, clip[3])
        assert.equal(f.sprite.frameRate, clip[2])
        assert.equal(f.sprite.artworkReady, true)
      }
  }
  f.client.updateNpcPresentation(60000)
  f.client.authorityState.pause.paused = true
  f.client.updateNpcPresentation(60000)
  assert.deepEqual(f.updates, [])
  assert.deepEqual(f.positions.at(-1), [74.5, 75.5])
  assert.deepEqual(runtime.snapshotVisual(f.visual), source)
  assert.deepEqual(f.errors, [])
})
test('Human body wire admits combat and unarmed death in four palettes without borrowing bow or another body', () => {
  for (const palette of [0, 1, 2, 3])
    for (const [weapon, animation] of [
      [0, 0],
      [0, 1],
      [0, 6],
      [0, 7],
      [0, 17],
      [0, 18],
      [0, 19],
      [1, 0],
      [1, 14],
      [1, 20],
      [1, 21],
    ]) {
      const row = runtime.readOriginalNpcBodyPose(humanBody(0, weapon, animation, 5, palette))
      assert.equal(row.profile, 'source-npc17092-attack-body-v1')
      assert.equal((row.currentAid >>> 4) & 3, palette)
    }
  for (const invalid of [
    humanBody(0, 8, 20),
    humanBody(0, 2, 20),
    { ...humanBody(), currentAid: humanBody().currentAid ^ (1 << 24) },
    { ...humanBody(), profile: 'source-npc17208-attack-body-v1' },
    { ...humanBody(), sourceFps: 0 },
  ])
    assert.throws(() => runtime.readOriginalNpcBodyPose(invalid), /NPC body pose/)
})
test('real Human Sprite displays every unarmed death supplier and terminal frame without changing the Source visual', async t => {
  const f = await fixture(t, true, 1),
    source = runtime.snapshotVisual(f.visual)
  for (const animation of [7, 17, 18, 19]) {
    const clip = supplier(0, animation)
    for (let direction = 0; direction < 8; direction++) {
      f.apply(humanBody(clip[1] - 1, 0, animation, direction, 1))
      await f.client.npcVisualReady
      assert.equal(f.sprite.path, 'Critter/Human/Male/Robe/None/' + clip[0])
      assert.equal(f.sprite.frame, clip[1] - 1)
      assert.equal(f.sprite.meta.variant, 1)
      assert.equal(f.sprite.artworkReady, true)
    }
    for (const weapon of [1, 2, 8])
      assert.throws(
        () =>
          runtime.readOriginalNpcBodyPose({
            ...humanBody(0, 0, animation, 0, 1),
            currentAid: humanBody(0, 0, animation, 0, 1).currentAid | weapon,
          }),
        /NPC body pose/,
      )
  }
  f.client.updateNpcPresentation(60000)
  assert.deepEqual(f.updates, [])
  assert.deepEqual(runtime.snapshotVisual(f.visual), source)
  assert.deepEqual(f.errors, [])
})
test('catalog body wire preserves its Source identity and rejects unsafe paths, foreign immutable bits and unowned fields', () => {
  for (const unique of [false, true])
    for (const animation of [0, 7, 17, 18, 19]) {
      const input = nativeBody(0, animation, 7, unique),
        body = runtime.readOriginalNpcBodyPose(input)
      assert.equal(body.sourceAid, input.sourceAid)
      assert.equal(body.resourcePath, input.resourcePath)
      assert.equal(body.prototypeId, input.prototypeId)
      assert.equal(runtime.originalNpcBodySelection(body).stage, 'NorthWest')
      assert.ok(Object.isFrozen(body) && Object.isFrozen(body.screenOffset))
    }
  for (const change of [
    { resourcePath: '../Stand' },
    { resourcePath: 'Critter//Stand' },
    { resourcePath: 'Critter/../Stand' },
    { resourcePath: 'UniqueNpc/Wrong/Unarmed/FallDown' },
    { resourcePath: 'Critter/C:\\Stand' },
    { sourceAid: 0x2a102021 },
    { sourceAid: 0x2a102020 | (7 << 6) },
    { sourceAid: 0x2a102020 | (1 << 14) },
    { currentAid: nativeBody().currentAid ^ 16 },
    { currentAid: nativeBody().currentAid | 15 },
    { currentAid: (nativeBody().currentAid & ~(31 << 6)) | (2 << 6) },
    { prototypeId: 0 },
    { prototypeId: 1.5 },
    { sourceFps: 0 },
    { sourceFps: NaN },
    { goal: 31 },
  ]) {
    assert.throws(() => runtime.readOriginalNpcBodyPose({ ...nativeBody(), ...change }), /NPC body pose/)
  }
  let reads = 0
  const unsafe = { ...nativeBody() }
  Object.defineProperty(unsafe, 'resourcePath', {
    get() {
      reads++
      throw Error('unexpected supplier')
    },
  })
  assert.throws(() => runtime.readOriginalNpcBodyPose(unsafe), /NPC body pose/)
  assert.equal(reads, 0)
})
for (const unique of [false, true])
  test(`catalog ${unique ? 'UniqueNpc' : 'Critter'} body renders all death frames and directions through real Sprite acquisition`, async t => {
    const f = await fixture(t, false, unique ? 1 : 2, unique),
      source = runtime.snapshotVisual(f.visual)
    for (const animation of [7, 17, 18, 19]) {
      const clip = supplier(0, animation)
      for (let direction = 0; direction < 8; direction++)
        for (let frame = 0; frame < clip[1]; frame++) {
          const value = nativeBody(frame, animation, direction, unique)
          f.apply(value)
          await f.client.npcVisualReady
          assert.equal(f.sprite.path, value.resourcePath)
          assert.equal(f.sprite.frame, frame)
          assert.equal(
            f.sprite.stage,
            ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest'][direction],
          )
          assert.equal(f.sprite.meta.variant, unique ? 1 : 2)
          assert.equal(f.sprite.frameRate, clip[2])
          assert.equal(f.sprite.totalFrames, clip[1])
          assert.equal(f.sprite.artworkReady, true)
        }
    }
    const calls = f.providerCalls.length
    f.blockProviders(true)
    f.apply(nativeBody(2, 7, 4, unique))
    await f.client.npcVisualReady
    assert.equal(f.providerCalls.length, calls)
    assert.deepEqual(runtime.snapshotVisual(f.visual), source)
    f.client.updateNpcPresentation(60000)
    assert.deepEqual(f.updates, [])
    assert.deepEqual(f.errors, [])
    const before = f.providerCalls.length
    assert.throws(() => f.apply({ ...nativeBody(0, 7, 3, unique), prototypeId: 123 }), /loaded Source artwork/)
    assert.throws(
      () =>
        f.apply({
          ...nativeBody(0, 7, 3, unique),
          sourceAid: (nativeBody(0, 7, 3, unique).sourceAid ^ 0x100000) >>> 0,
          currentAid: (nativeBody(0, 7, 3, unique).currentAid ^ 0x100000) >>> 0,
        }),
      /loaded Source artwork/,
    )
    assert.equal(f.providerCalls.length, before)
    const palette = f.visual.variant
    f.visual.variant = palette ^ 1
    try {
      assert.throws(() => f.apply(nativeBody(0, 7, 3, unique)), /loaded Source artwork/)
    } finally {
      f.visual.variant = palette
    }
    assert.equal(f.providerCalls.length, before)
  })
for (const unique of [false, true])
  test(`catalog ${unique ? 'UniqueNpc' : 'Critter'} body presents actual defender combat words and verified missing-art aliases`, async t => {
    const f = await fixture(t, false, unique ? 1 : 2, unique),
      source = runtime.snapshotVisual(f.visual)
    for (const animation of [0, 14, 20, 21]) {
      const clip = supplier(1, animation)
      for (let direction = 0; direction < 8; direction++)
        for (let frame = 0; frame < clip[1]; frame++) {
          const value = nativeBody(frame, animation, direction, unique, 1)
          f.apply(value)
          await f.client.npcVisualReady
          assert.equal(f.sprite.path, value.resourcePath)
          assert.equal(f.sprite.frame, frame)
          assert.equal(f.sprite.totalFrames, clip[1])
        }
    }
    // The original resolver may map a requested special death to FallDown. Only
    // the selected atlas changes; requested word and imported Source stay intact.
    const resolved = nativeBody(3, 7, 5, unique),
      alias = { ...resolved, currentAid: ((resolved.currentAid & ~(31 << 6)) | (17 << 6)) >>> 0 }
    f.apply(alias)
    await f.client.npcVisualReady
    assert.equal(f.sprite.path, resolved.resourcePath)
    assert.equal(f.sprite.frame, 3)
    assert.equal(f.sprite.meta.rawId, alias.currentAid)
    assert.deepEqual(runtime.snapshotVisual(f.visual), source)
    assert.deepEqual(f.errors, [])
  })
test('real Human Sprite applies committed default attacks and throw frames and rejects a changed source palette', async t => {
  const f = await fixture(t, true, 1),
    source = runtime.snapshotVisual(f.visual)
  for (const [weapon, animation] of [
    [1, 0],
    [1, 14],
    [1, 20],
    [1, 21],
  ]) {
    const clip = supplier(weapon, animation)
    for (let direction = 0; direction < 8; direction++) {
      f.apply(humanBody(clip[1] - 1, weapon, animation, direction, 1))
      await f.client.npcVisualReady
      assert.equal(f.sprite.path, 'Critter/Human/Male/Robe/None/' + clip[0])
      assert.equal(f.sprite.frame, clip[1] - 1)
      assert.equal(f.sprite.meta.variant, 1)
      assert.equal(f.sprite.artworkReady, true)
    }
  }
  f.client.updateNpcPresentation(60000)
  assert.deepEqual(f.updates, [])
  assert.deepEqual(runtime.snapshotVisual(f.visual), source)
  assert.deepEqual(f.errors, [])
  assert.throws(() => f.apply(humanBody(0, 1, 20, 3, 2)), /Source17092 artwork/)
})
test('prepared attack clips distinguish Bow from Default and reuse aliased suppliers without provider calls', async t => {
  const f = await fixture(t)
  for (const [weapon, animation] of [
    [1, 20],
    [8, 20],
    [1, 14],
    [8, 14],
  ]) {
    f.apply(body(0, weapon, animation))
    await f.client.npcVisualReady
  }
  const acquired = f.providerCalls.length
  f.blockProviders(true)
  for (const [weapon, animation] of [
    [1, 20],
    [8, 20],
    [1, 14],
    [8, 14],
    [1, 20],
  ]) {
    const clip = supplier(weapon, animation)
    f.apply(body(clip[1] - 1, weapon, animation, 6))
    await f.client.npcVisualReady
    assert.equal(f.sprite.path, 'Critter/Gnome/Male/Villager/None/' + clip[0])
    assert.equal(f.sprite.frame, clip[1] - 1)
    assert.equal(f.sprite.stage, 'West')
  }
  assert.equal(f.providerCalls.length, acquired)
  assert.deepEqual(f.errors, [])
})
async function until(predicate: () => boolean) {
  for (let n = 0; n < 50 && !predicate(); n++) await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(predicate(), true, 'actual provider boundary was reached')
}
test('pending attack acquisition consumes the newest weapon frame and epoch and teardown discards stale work', async t => {
  const f = await fixture(t),
    gate = f.holdMeta('Bow/Attack')
  f.apply(body())
  const pending = f.client.npcVisualReady
  await until(() => f.requests.some(p => p.endsWith('/Bow/Attack/Meta.json')))
  f.apply(body(6, 1, 21, 6))
  f.client.npcVisualEpoch++
  f.apply(body(10, 8, 14, 7))
  gate.resolve()
  await pending
  await f.client.npcVisualReady
  assert.equal(f.sprite.path, 'Critter/Gnome/Male/Villager/None/Unarmed/Throw')
  assert.equal(f.sprite.frame, 10)
  assert.equal(f.sprite.stage, 'NorthWest')
  assert.deepEqual(f.errors, [])
  const late = f.holdMeta('Bow/AttackLow')
  f.apply(body(7, 8, 21))
  const stopped = f.client.npcVisualReady
  await until(() => f.requests.some(p => p.endsWith('/Bow/AttackLow/Meta.json')))
  f.client.stop()
  late.reject(Error('obsolete owned attack'))
  await stopped
  assert.deepEqual(f.errors, [])
  assert.equal(f.client.npcSpriteLoads.size, 0)
})
test('attack acquisition checks full directions source selectors metadata and genuine allocation retirement', async t => {
  const f = await fixture(t),
    restore = await f.hideRotation('Bow/Attack', 'NorthEast')
  f.apply(body())
  await assert.rejects(f.client.npcVisualReady, /complete original clip/)
  assert.equal(f.calls.length, 0)
  await restore()
  f.apply(body(7))
  await f.client.npcVisualReady
  assert.equal(f.sprite.frame, 7)
  await assert.rejects(
    runtime.prepareOriginalNpcBodyClips(
      f.entity,
      runtime.readOriginalNpcBodyPose({ ...body(), sourceFps: 11 }),
      f.sprite,
      () => true,
    ),
    /metadata changed/,
  )
  const descriptor = Object.getOwnPropertyDescriptor(f.visual, 'rawId')
  Object.defineProperty(f.visual, 'rawId', { value: 0x2a102010, writable: true, configurable: true, enumerable: true })
  try {
    assert.throws(() => f.apply(body()), /Source17208 artwork/)
  } finally {
    if (descriptor) Object.defineProperty(f.visual, 'rawId', descriptor)
    else delete f.visual.rawId
  }
  const gate = f.holdMeta('Bow/AttackLow')
  f.apply(body(7, 8, 21))
  const pending = f.client.npcVisualReady
  await until(() => f.requests.some(p => p.endsWith('/Bow/AttackLow/Meta.json')))
  const lease = f.manager.captureEntityAllocation(f.entity)
  f.manager.removeEntity(f.entity)
  assert.equal(lease.isCurrent(), false)
  gate.resolve()
  await pending
  assert.equal(f.calls.length, 1)
  assert.equal(f.client.npcSpriteLoads.size, 0)
})

test('attack atlas invalidation reacquires the selected clip and failed metadata allows a genuine retry', async t => {
  const f = await fixture(t)
  f.apply(body(7))
  await f.client.npcVisualReady
  const replacement = f.replaceSheet('Bow/Attack', 'SouthEast')
  f.apply(body(8, 1, 20))
  await f.client.npcVisualReady
  const count = f.requests.length
  f.apply(body(6))
  await f.client.npcVisualReady
  assert.equal(f.requests.length, count + 1)
  assert.equal(f.sprite.spritesheet === replacement, true)
  assert.equal(f.sprite.frame, 6)
  const acquired = f.providerCalls.length
  f.blockProviders(true)
  f.apply(body(7))
  await f.client.npcVisualReady
  assert.equal(f.providerCalls.length, acquired)
  f.blockProviders(false)
  const gate = f.holdMeta('Bow/AttackLow'),
    error = Error('owned attack metadata failure')
  f.apply(body(7, 8, 21))
  const pending = f.client.npcVisualReady
  await until(() => f.requests.some(p => p.endsWith('/Bow/AttackLow/Meta.json')))
  gate.reject(error)
  await assert.rejects(pending, value => value === error)
  assert.equal(f.sprite.path, 'Critter/Gnome/Male/Villager/None/Bow/Attack')
  f.apply(body(6, 8, 21, 5))
  await f.client.npcVisualReady
  assert.equal(f.sprite.path, 'Critter/Gnome/Male/Villager/None/Bow/AttackLow')
  assert.equal(f.sprite.frame, 6)
  assert.equal(f.sprite.stage, 'SouthWest')
  assert.ok(f.errors.every(value => value === error))
  const fresh = f.requests.length
  f.apply({ ...body(7, 8, 21), contentIdentity: 'c'.repeat(64) })
  await f.client.npcVisualReady
  assert.equal(f.requests.length, fresh + 1)
  assert.equal(f.sprite.meta.authoritativeBodyContentIdentity, 'c'.repeat(64))
})

test('explicit Source NPC lifecycle is copied, mandatory for catalog bodies, and independent of lethal HP or final frames', () => {
  const last = nativeBody(5),
    raw = wire(last, { life: 'dead', corpseApplied: false }),
    row = runtime.snapshotNpcs([raw])[0]
  assert.equal(row.sourceLifecycle.corpseApplied, false)
  assert.equal(Object.isFrozen(row.sourceLifecycle), true)
  raw.sourceLifecycle!.corpseApplied = true
  assert.equal(row.sourceLifecycle.corpseApplied, false)
  const missing: any = wire(last)
  delete missing.sourceLifecycle
  assert.throws(() => runtime.snapshotNpcs([missing]), /omitted its lifecycle/)
  for (const state of [
    { life: 'dead', corpseApplied: 1, destroyed: false },
    { life: 'alive', corpseApplied: false, destroyed: false },
    { life: 'conscious', corpseApplied: true, destroyed: false },
    { life: 'dead', corpseApplied: true, destroyed: 1 },
    { life: 'dead', corpseApplied: false, goal: 31, destroyed: false },
    { life: 'dead', corpseApplied: true },
  ])
    assert.throws(() => runtime.snapshotNpcs([{ ...wire(last), sourceLifecycle: state }]), /NPC lifecycle/)
  assert.throws(
    () =>
      runtime.snapshotNpcs([
        { ...wire(body()), sourceLifecycle: { life: 'dead', corpseApplied: true, destroyed: false } },
      ]),
    /requires its Source body/,
  )
  assert.throws(
    () => runtime.snapshotNpcs([wire(nativeBody(0), { life: 'dead', corpseApplied: true })]),
    /terminal death frame/,
  )
  assert.throws(
    () => runtime.snapshotNpcs([wire(nativeBody(0, 0), { life: 'dead', corpseApplied: true })]),
    /terminal death frame/,
  )
  let reads = 0
  for (const key of ['life', 'corpseApplied', 'destroyed']) {
    const state: any = { life: 'dead', corpseApplied: true, destroyed: false }
    Object.defineProperty(state, key, {
      get() {
        reads++
        throw Error('unexpected lifecycle getter')
      },
    })
    assert.throws(() => runtime.snapshotNpcs([{ ...wire(last), sourceLifecycle: state }]), /NPC lifecycle/)
  }
  const unsafe: any = wire(last)
  Object.defineProperty(unsafe, 'sourceLifecycle', {
    get() {
      reads++
      throw Error('unexpected row getter')
    },
  })
  assert.throws(() => runtime.snapshotNpcs([unsafe]), /NPC pose/)
  assert.equal(reads, 0)
})

test('actual client NPC life and corpse flags change collision and same-tile render order and rewind without changing the prototype', async t => {
  const f = await fixture(t, false, 2, false, true),
    base = f.entity.base,
    sourceFlags = base.flags,
    descriptor = Object.getOwnPropertyDescriptor(base, 'flags'),
    prototype = f.manager.prototypes.get('17208'),
    prototypeFlags = [...prototype.base.flags],
    visual = runtime.snapshotVisual(f.visual),
    map = f.client.map
  f.apply(nativeBody(0, 0), { life: 'conscious', corpseApplied: false })
  await f.client.npcVisualReady
  assert.equal(map.isTileBlocked(2, 2), true)
  assert.equal(f.entity.combatLife, 'conscious')
  f.apply(nativeBody(5), { life: 'dead', corpseApplied: false })
  await f.client.npcVisualReady
  assert.equal(
    map.isTileBlocked(2, 2),
    true,
    'Native death and its final frame must retain collision until the explicit corpse action',
  )
  const other = await f.manager.newEntity('standing-neighbor', { Base: { prototype: 17208, location: [2, 2] } })
  other.map = map
  other.sourcePath = ID + '-neighbor'
  map.sectors.get(0, 0).addEntity(other)
  const standing = new runtime.Sprite(f.client.scene)
  standing.setData(other)
  other.visual.classes.current.sprite = standing
  await standing.load(other.visual.classes.current)
  map.objectGroup.addChildAt(standing.iso, 0)
  f.apply(nativeBody(5), { life: 'dead', corpseApplied: false })
  await f.client.npcVisualReady
  assert.equal(base.flags === sourceFlags, true)
  assert.equal(base.flags.has('Flat'), false)
  assert.equal(base.flags.has('NoBlock'), false, 'Dying/final frame alone cannot install corpse flags')
  // The neighboring conscious actor still blocks the shared tile.
  assert.equal(map.isTileBlocked(2, 2), true)
  f.apply(nativeBody(5), { life: 'dead', corpseApplied: true })
  await f.client.npcVisualReady
  assert.equal(base.flags === sourceFlags, false)
  assert.equal(base.flags === prototype.base.flags, false)
  assert.equal(base.flags.has('Flat') && base.flags.has('NoBlock'), true)
  assert.equal(map.objectGroup.sortDirty, true)
  f.client.scene.sortGroup(map.objectGroup)
  assert.equal(map.objectGroup.children[0] === f.sprite.iso, true)
  assert.deepEqual([...prototype.base.flags], prototypeFlags)
  assert.equal(other.base.flags.has('Flat'), false)
  assert.deepEqual(runtime.snapshotVisual(f.visual), visual)
  map.sectors.get(0, 0).removeEntityFromTile(map.getTile(2, 2), other)
  map.sectors.get(0, 0).entities.delete(other.id)
  f.manager.removeEntity(other)
  standing.iso.destroy({ children: true })
  assert.equal(map.isTileBlocked(2, 2), false)
  f.client.authorityState.pause.paused = true
  f.client.updateNpcPresentation(60000)
  assert.equal(f.sprite.frame, 5)
  assert.equal(base.flags.has('Flat'), true)
  f.apply(nativeBody(0, 0), { life: 'conscious', corpseApplied: false })
  await f.client.npcVisualReady
  assert.equal(base.flags === sourceFlags, true)
  assert.deepEqual(Object.getOwnPropertyDescriptor(base, 'flags'), descriptor)
  assert.equal(map.isTileBlocked(2, 2), true)
  assert.equal(f.entity.combatLife, 'conscious')
  assert.deepEqual(f.errors, [])
  f.client.stop()
  assert.equal(Object.hasOwn(f.entity, 'combatLife'), false)
  assert.equal(Object.hasOwn(f.entity, 'originalNpcLifecycle'), false)
  assert.equal(base.flags === sourceFlags, true)
})

test('NPC lifecycle refuses mismatched Resources before any movement, flag installation or async sprite acquisition', async t => {
  const f = await fixture(t),
    before = [f.entity.base.location.x, f.entity.base.location.y],
    flags = f.entity.base.flags
  const row = runtime.snapshotNpcs([
    { ...wire(nativeBody(5), { life: 'dead', corpseApplied: true }), location: [3, 2] },
  ])
  f.client.resourceState = { actors: [{ id: ID, life: 'conscious' }] }
  assert.throws(() => f.client.applyNpcPoses(row, new Map([[ID, f.entity]])), /differs from Resources/)
  assert.deepEqual([f.entity.base.location.x, f.entity.base.location.y], before)
  assert.equal(f.entity.base.flags === flags, true)
  assert.equal(Object.hasOwn(f.entity, 'combatLife'), false)
  assert.equal(f.calls.length, 0)
})

test('dead and unconscious Source NPCs refuse stale attack and conversation targets and a conscious rewind restores those actions', async t => {
  const f = await fixture(t),
    target = { id: ID, kind: 'conversation', label: 'Owned speaker', location: [2, 2] }
  let calls = 0
  f.client.authorityState.conversationTargets = [target]
  f.client.getCombatSession = () => ({
    attack: () => {
      calls++
      return Promise.resolve()
    },
  })
  f.client.getConversationSession = () => ({
    begin: () => {
      calls++
      return Promise.resolve()
    },
  })
  f.apply(nativeBody(5), { life: 'dead', corpseApplied: true })
  await f.client.npcVisualReady
  assert.equal(f.client.getInteractionTarget(ID), undefined)
  await assert.rejects(f.client.attackTarget(ID), { code: 'ATTACK_UNAVAILABLE' })
  await assert.rejects(f.client.beginConversation(ID), { code: 'CONVERSATION_UNAVAILABLE' })
  assert.equal(calls, 0)
  f.apply(nativeBody(0, 0), { life: 'unconscious', corpseApplied: false })
  await f.client.npcVisualReady
  assert.equal(f.client.getInteractionTarget(ID), undefined)
  await assert.rejects(f.client.attackTarget(ID), { code: 'ATTACK_UNAVAILABLE' })
  f.apply(nativeBody(0, 0), { life: 'conscious', corpseApplied: false })
  await f.client.npcVisualReady
  assert.equal(f.client.getInteractionTarget(ID) === target, true)
  await f.client.attackTarget(ID)
  assert.equal(calls, 1)
  assert.deepEqual(f.errors, [])
})

test('NPC corpse session overlays restore on roster omission and map reset without replaying death or altering Source flags', async t => {
  const f = await fixture(t),
    flags = f.entity.base.flags
  f.apply(nativeBody(5), { life: 'dead', corpseApplied: true })
  await f.client.npcVisualReady
  f.client.applyNpcPoses([], new Map())
  assert.equal(f.entity.base.flags === flags, true)
  assert.equal(Object.hasOwn(f.entity, 'combatLife'), false)
  f.apply(nativeBody(5), { life: 'dead', corpseApplied: true })
  await f.client.npcVisualReady
  f.client.resetMapProjections()
  assert.equal(f.entity.base.flags === flags, true)
  assert.equal(Object.hasOwn(f.entity, 'combatLife'), false)
  assert.equal(f.client.npcPoses.size, 0)
  assert.deepEqual(f.errors, [])
})

test('retired NPC corpse overlays cannot restore flags or life into a reused Manager allocation', async t => {
  const f = await fixture(t)
  f.apply(nativeBody(5), { life: 'dead', corpseApplied: true })
  await f.client.npcVisualReady
  const old = f.entity,
    lease = f.manager.captureEntityAllocation(old)
  f.manager.removeEntity(old)
  assert.equal(lease.isCurrent(), false)
  const replacement = await f.manager.newEntity('replacement', {
    Base: { prototype: 17208, flags: ['Dynamic'], location: [2, 2] },
  })
  replacement.map = f.client.map
  replacement.sourcePath = ID
  const flags = replacement.base.flags
  f.client.stop()
  assert.equal(replacement.base.flags === flags, true)
  assert.deepEqual([...replacement.base.flags], ['Dynamic'])
  assert.equal(Object.hasOwn(replacement, 'combatLife'), false)
})

test('native unarmed GetUp keeps the NPC conscious and plays only authoritative frames through real Sprite acquisition', async t => {
  const f = await fixture(t),
    visual = runtime.snapshotVisual(f.visual),
    flags = f.entity.base.flags
  for (const rotation of [0, 3, 7]) {
    f.apply(nativeBody(0, 8, rotation), { life: 'conscious', corpseApplied: false })
    await f.client.npcVisualReady
    assert.equal(f.sprite.path, 'Critter/Gnome/Male/Villager/None/Unarmed/GetUp')
    assert.equal(f.sprite.frame, 0)
    assert.equal(f.sprite.totalFrames, 19)
    assert.equal(f.sprite.frameRate, 14)
    f.apply(nativeBody(18, 8, rotation), { life: 'conscious', corpseApplied: false })
    await f.client.npcVisualReady
    assert.equal(f.sprite.frame, 18)
    f.client.updateNpcPresentation(60000)
    assert.equal(f.sprite.frame, 18)
  }
  assert.equal(f.entity.combatLife, 'conscious')
  assert.equal(f.entity.base.flags === flags, true)
  assert.deepEqual(runtime.snapshotVisual(f.visual), visual)
  assert.deepEqual(f.errors, [])
  const bad = { ...nativeBody(0, 8), currentAid: (nativeBody(0, 8).currentAid | 15) >>> 0 }
  assert.throws(() => runtime.readOriginalNpcBodyPose(bad), /Invalid authoritative NPC body/)
})

test('destroyed NPC corpse visibility follows its explicit server marker and rewinds with the same sprite and Source flags', async t => {
  const f = await fixture(t, false, 2, false, true),
    flags = f.entity.base.flags,
    prototype = f.manager.prototypes.get('17208'),
    prototypeFlags = [...prototype.base.flags]
  f.apply(nativeBody(5), { life: 'dead', corpseApplied: true, destroyed: false })
  await f.client.npcVisualReady
  assert.equal(f.sprite.iso.visible, true)
  assert.equal(f.entity.base.flags.has('Destroyed'), false)
  f.apply(nativeBody(5), { life: 'dead', corpseApplied: true, destroyed: true })
  await f.client.npcVisualReady
  assert.equal(f.sprite.iso.visible, false)
  assert.equal(f.sprite.iso.renderable, false)
  assert.equal(f.entity.base.flags.has('Destroyed'), true)
  assert.equal(f.client.map.isTileBlocked(2, 2), false)
  f.client.updateNpcPresentation(60000)
  assert.equal(f.sprite.iso.visible, false)
  assert.deepEqual([...prototype.base.flags], prototypeFlags)
  // A culling visibility write cannot make a destroyed body render or prevent
  // its separate renderable state from being restored on a genuine rewind.
  f.sprite.iso.visible = true
  assert.equal(f.sprite.iso.renderable, false)
  f.apply(nativeBody(5), { life: 'dead', corpseApplied: true, destroyed: false })
  await f.client.npcVisualReady
  assert.equal(f.sprite.iso.visible, true)
  assert.equal(f.sprite.iso.renderable, true)
  assert.equal(f.entity.base.flags.has('Destroyed'), false)
  assert.equal(f.entity.base.flags.has('Flat'), true)
  f.apply(nativeBody(5), { life: 'dead', corpseApplied: true, destroyed: true })
  await f.client.npcVisualReady
  f.client.applyNpcPoses([], new Map())
  assert.equal(f.entity.base.flags === flags, true)
  assert.equal(f.sprite.iso.visible, true)
  assert.deepEqual(f.errors, [])
})

// Original 00503E50 changes animation bits while retaining the worn weapon.
// The native catalog selects the captured unarmed fall/get-up resource.
test('native NPC fall and get-up preserve Default weapon bits while loading unarmed artwork', async t => {
  const f = await fixture(t),
    flags = f.entity.base.flags,
    visual = runtime.snapshotVisual(f.visual)
  for (const [animation, frames] of [
    [7, 6],
    [8, 19],
  ] as const) {
    const value = nativeBody(frames - 1, animation, 3, false, 1)
    assert.equal(value.currentAid & 15, 1)
    const decoded = runtime.readOriginalNpcBodyPose(value)
    assert.equal(decoded.currentAid, value.currentAid)
    f.apply(value, { life: 'conscious', corpseApplied: false })
    await f.client.npcVisualReady
    assert.equal(f.sprite.path, 'Critter/Gnome/Male/Villager/None/Unarmed/' + (animation === 7 ? 'FallDown' : 'GetUp'))
    assert.equal(f.sprite.frame, frames - 1)
    f.client.updateNpcPresentation(60000)
    assert.equal(f.sprite.frame, frames - 1)
  }
  assert.equal(f.entity.combatLife, 'conscious')
  assert.equal(f.entity.base.flags === flags, true)
  assert.deepEqual(runtime.snapshotVisual(f.visual), visual)
  assert.deepEqual(f.errors, [])
})

test('native NPC Stunned23 keeps the conscious collider and uses only server frames with Default art for both weapon words', async t => {
  const f = await fixture(t, false, 2, false, true),
    flags = f.entity.base.flags,
    visual = runtime.snapshotVisual(f.visual)
  for (const weapon of [0, 1])
    for (let rotation = 0; rotation < 8; rotation++)
      for (let frame = 0; frame < 8; frame++) {
        const value = nativeBody(frame, 23, rotation, false, weapon)
        assert.equal(runtime.readOriginalNpcBodyPose(value).currentAid, value.currentAid)
        f.apply(value, { life: 'conscious', corpseApplied: false })
        await f.client.npcVisualReady
        assert.equal(f.sprite.path, 'Critter/Gnome/Male/Villager/None/Default/Stunned')
        assert.equal(f.sprite.frame, frame)
        assert.equal(f.sprite.frameRate, 6)
        f.client.updateNpcPresentation(60000)
        assert.equal(f.sprite.frame, frame)
        assert.equal(f.entity.combatLife, 'conscious')
        assert.equal(f.client.map.isTileBlocked(2, 2), true)
        assert.equal(f.entity.base.flags === flags, true)
      }
  assert.deepEqual(runtime.snapshotVisual(f.visual), visual)
  assert.deepEqual(f.errors, [])
  for (const profile of ['source-npc17208-attack-body-v1', 'source-npc17092-attack-body-v1']) {
    const value = profile === 'source-npc17208-attack-body-v1' ? body() : humanBody()
    assert.throws(
      () =>
        runtime.readOriginalNpcBodyPose({ ...value, currentAid: ((value.currentAid & ~(31 << 6)) | (23 << 6)) >>> 0 }),
      /NPC body pose/,
    )
  }
})

test('explicit non-corpse destruction preserves independent life and admits ordinary source poses', () => {
  for (const life of ['conscious', 'unconscious', 'dead']) {
    const marker = { life, corpseApplied: false, destroyed: true },
      row = {
        id: ID,
        location: [2, 2],
        movement: null,
        sourcePose: { screenOffset: [0, 0], direction: 3, animation: null },
        sourceLifecycle: marker,
      }
    const parsed = runtime.snapshotNpcs([row])[0]
    assert.deepEqual(parsed.sourceLifecycle, marker)
    assert.equal(Object.isFrozen(parsed.sourceLifecycle), true)
    assert.equal(runtime.snapshotNpcs([wire(nativeBody(0, 0), marker)])[0].sourceLifecycle.destroyed, true)
  }
  assert.throws(
    () =>
      runtime.snapshotNpcs([
        {
          id: ID,
          location: [2, 2],
          movement: null,
          sourcePose: null,
          sourceLifecycle: { life: 'dead', corpseApplied: true, destroyed: true },
        },
      ]),
    /corpse requires its Source body/,
  )
})
test('live destroyed NPC hides and stops blocking and targeting without inventing a corpse or changing health', async t => {
  const f = await fixture(t, false, 2, false, true),
    base = f.entity.base,
    sourceFlags = base.flags,
    prototype = f.manager.prototypes.get('17208'),
    prototypeFlags = [...prototype.base.flags]
  f.apply(nativeBody(0, 0), { life: 'conscious', corpseApplied: false, destroyed: false })
  await f.client.npcVisualReady
  assert.equal(f.client.map.isTileBlocked(2, 2), true)
  const before = structuredClone(f.client.resourceState)
  f.apply(nativeBody(0, 0), { life: 'conscious', corpseApplied: false, destroyed: true })
  await f.client.npcVisualReady
  assert.equal(f.entity.combatLife, 'conscious')
  assert.deepEqual(f.client.resourceState, before)
  assert.equal(base.flags.has('Destroyed'), true)
  assert.equal(base.flags.has('Flat'), false)
  assert.equal(base.flags.has('NoBlock'), false)
  assert.equal(f.sprite.iso.visible, false)
  assert.equal(f.sprite.iso.renderable, false)
  assert.equal(f.client.map.isTileBlocked(2, 2), false)
  assert.equal(f.client.getInteractionTarget(ID), undefined)
  await assert.rejects(f.client.attackTarget(ID), { code: 'ATTACK_UNAVAILABLE' })
  f.client.updateNpcPresentation(60000)
  assert.equal(f.sprite.iso.renderable, false)
  assert.deepEqual([...prototype.base.flags], prototypeFlags)
  f.apply(nativeBody(0, 0), { life: 'conscious', corpseApplied: false, destroyed: false })
  await f.client.npcVisualReady
  assert.equal(base.flags === sourceFlags, true)
  assert.equal(f.sprite.iso.visible, true)
  assert.equal(f.sprite.iso.renderable, true)
  assert.equal(f.client.map.isTileBlocked(2, 2), true)
  assert.deepEqual(f.errors, [])
})
