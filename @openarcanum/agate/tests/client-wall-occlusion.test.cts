// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, after, afterEach, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api: any, restoreAdapter: () => void
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: [
        "export {default as WallOcclusion,loadWallOcclusionContent} from './client/WallOcclusion'",
        "export * from './client/render/NativeWallOcclusion'",
        "export * from './shared/render/OriginalWallOcclusion'",
        "export {default as Sprite} from './client/Sprite'",
        "export {default as Scene} from './client/Scene'",
        "export {default as ClientEngine} from './client/ClientEngine'",
        "export {default as RoofLayer} from './client/RoofLayer'",
        "export {default as PIXI} from './client/libs/PIXI'",
        "export {default as Projector} from './client/isometric/Projector'",
        "export {default as Spritesheet} from './client/isometric/Spritesheet'",
        "export {default as Manager} from './shared/entity/Manager'",
        "export {default as Prototype} from './shared/entity/Prototype'",
        "export {default as Location} from './shared/Location'",
        "export {default as Flags} from './shared/Flags'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-client-wall-occlusion.ts',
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
  const adapter = api.PIXI.DOMAdapter.get()
  api.PIXI.DOMAdapter.set({ ...adapter, createCanvas: () => ({ getContext: () => null }) })
  restoreAdapter = () => api.PIXI.DOMAdapter.set(adapter)
})
after(() => restoreAdapter?.())
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))

// Independent full-layout source with one short active ray. Unused rows remain
// valid but inactive; no retail tables, ART or executable bytes are copied.
function source() {
  const bytes = new Uint8Array(5328),
    view = new DataView(bytes.buffer),
    base = 0x5a3e80
  const word = (address: number, value: number) => view.setInt32(address - base, value, true)
  word(0x5a3e90, 1)
  bytes.fill(1, 20, 36)
  bytes.set([1, 2, 4, 8], 36)
  for (let n = 0; n < 27; n++) {
    word(0x5a3ea8 + n * 12 + 4, n === 0 ? 0 : 1000)
    word(0x5a3ea8 + n * 12 + 8, n === 0 ? 0 : 1000)
  }
  for (let n = 0; n < 34; n++) {
    const at = 0x5a3ff0 + n * 144
    word(at, n === 0 ? 1 : 0)
    word(at + 4, n === 0 ? 0 : 26)
    word(at + 8, 26)
    for (let j = 0; j < 10; j++) word(at + 24 + j * 4, -1)
    for (let j = 0; j < 20; j++) word(at + 64 + j * 4, -1)
  }
  for (let n = 0; n < 8; n++) word(0x5a5310 + n * 4, 1)
  return bytes
}
const sha = (value: Uint8Array) => createHash('sha256').update(value).digest('hex')
function files() {
  const table = source(),
    descriptor = {
      format: 'openarcanum-original-wall-occlusion',
      version: 1,
      profile: 'native-wall-occlusion-v1',
      mode: 'constant-alpha',
      tables: { path: 'source/owned-wall.bin', sha256: sha(table) },
    }
  return {
    table,
    descriptor,
    rows: new Map<string, Uint8Array>([
      ['rules/OriginalWallOcclusion.json', Buffer.from(JSON.stringify(descriptor))],
      ['source/owned-wall.bin', table],
    ]),
  }
}
const read = (rows: Map<string, Uint8Array>) => ({
  async loadFile(name: string) {
    return rows.get(name) ?? null
  },
})

test('optional visual profile absence retains baseline; exact byte suppliers produce a detached identity', async () => {
  assert.equal(await api.loadWallOcclusionContent(read(new Map())), null)
  const f = files(),
    loaded = await api.loadWallOcclusionContent(read(f.rows))
  assert.match(loaded.identity, /^[0-9a-f]{64}$/)
  assert.equal(loaded.mode, 'constant-alpha')
  assert.equal(Object.isFrozen(loaded), true)
  f.table.fill(255)
  assert.equal(loaded.profile.patterns[0].flags, 1)
  assert.equal(loaded.profile.cells[0].offset[0], 0)
})

test('invalid present profile, unsafe source path and changed table bytes fail closed', async () => {
  const malformed = files()
  malformed.rows.set('rules/OriginalWallOcclusion.json', Buffer.from('{'))
  await assert.rejects(api.loadWallOcclusionContent(read(malformed.rows)), /descriptor JSON/)
  for (const sourcePath of ['../wall.bin', '/wall.bin', 'source\\wall.bin', 'asset://wall', 'source/./wall.bin']) {
    const f = files()
    f.descriptor.tables.path = sourcePath
    f.rows.set('rules/OriginalWallOcclusion.json', Buffer.from(JSON.stringify(f.descriptor)))
    await assert.rejects(api.loadWallOcclusionContent(read(f.rows)), /descriptor/)
  }
  const changed = files()
  changed.table[0] ^= 1
  await assert.rejects(api.loadWallOcclusionContent(read(changed.rows)), /table hash or length/)
  const wrongType = files()
  wrongType.rows.set('source/owned-wall.bin', new Uint16Array(2664) as unknown as Uint8Array)
  await assert.rejects(api.loadWallOcclusionContent(read(wrongType.rows)), /byte supplier/)
})

test('visual identity changes with exact source content while profile input remains immutable', async () => {
  const a = files(),
    before = sha(a.table),
    first = await api.loadWallOcclusionContent(read(a.rows))
  assert.equal(sha(a.table), before)
  const b = files()
  b.table[0] = 1
  b.descriptor.tables.sha256 = sha(b.table)
  b.rows.set('rules/OriginalWallOcclusion.json', Buffer.from(JSON.stringify(b.descriptor)))
  const second = await api.loadWallOcclusionContent(read(b.rows))
  assert.notEqual(first.identity, second.identity)
})

test('real repeated startup disposes the previous visual binding before replacing its world', async () => {
  const client = Object.create(api.ClientEngine.prototype),
    events = new EventEmitter(),
    priorWorld = {},
    order: string[] = []
  const game: any = { options: { headless: true, standaloneMode: true }, events }
  const sentinel = new Error('owned stop before world loading')
  Object.defineProperty(game, 'world', {
    set(world) {
      assert.equal(world === priorWorld, false)
      assert.equal(client.scene.wallOcclusion, null)
      order.push('world')
      throw sentinel
    },
  })
  Object.assign(client, {
    stopped: false,
    world: priorWorld,
    wallOcclusionGeneration: 0,
    gameEngine: game,
    scene: {
      wallOcclusion: {
        dispose() {
          order.push('dispose')
        },
      },
      disposeRoofOcclusion() {
        order.push('roof-dispose')
      },
      configureObjectLights(enabled: boolean, ambient: boolean) {
        assert.deepEqual([enabled, ambient], [false, false])
      },
    },
  })
  await assert.rejects(client.startOffline('Owned walls', null), error => error === sentinel)
  assert.deepEqual(order, ['dispose', 'roof-dispose', 'world'])
  events.removeAllListeners()
})

test('real movement presentation captures the committed tile and refreshes roof before wall before rendering', () => {
  const client = Object.create(api.ClientEngine.prototype),
    map = {},
    positions: number[][] = [],
    captured: number[][] = [],
    order: string[] = []
  const sprite = {
    loading: true,
    iso: { visible: true },
    setPosition(x: number, y: number) {
      positions.push([x, y])
    },
  }
  Object.assign(client, {
    mapLoading: false,
    player: {
      id: '0',
      map,
      base: { location: new api.Location([7, 3]), flags: new api.Flags() },
      visual: { classes: { current: { sprite } } },
    },
    authorityState: {
      pause: { paused: true },
      actors: [
        {
          id: '0',
          location: [7, 3],
          movement: {
            path: [
              [7, 3],
              [8, 3],
            ],
            index: 0,
            elapsedMs: 50,
            durationMs: 100,
          },
        },
      ],
    },
    combatDirection: () => undefined,
  })
  client.updateAuthorityPresentation()
  const scene = Object.create(api.Scene.prototype)
  Object.assign(scene, {
    client,
    activeMap: map,
    roofLayer: {
      refreshPosition(location: { x: number; y: number }) {
        captured.push([location.x, location.y])
        order.push('roof')
      },
    },
    wallOcclusion: {
      refresh(point: number[]) {
        captured.push([...point])
        order.push('wall')
      },
    },
    renderer: {
      update() {
        order.push('render')
      },
    },
  })
  scene.update(0, 16)
  assert.deepEqual(positions, [[300, 120]])
  assert.deepEqual(captured, [
    [7, 3],
    [7, 3],
  ])
  assert.deepEqual(order, ['roof', 'wall', 'render'])
  assert.deepEqual([client.player.base.location.x, client.player.base.location.y], [7, 3])
})

async function controllerFixture(
  currentArt: Record<string, unknown> = { type: 'Wall', rawId: 0x10000000 },
  prototypeArt = currentArt,
  includeWall = true,
) {
  const events = new EventEmitter(),
    game: any = { options: { headless: true, standaloneMode: true }, events }
  const manager = new api.Manager(game),
    world: any = { entityManager: manager, maps: new Map(), events }
  game.world = world
  const tiles = new Map<string, any>(),
    map: any = {
      id: 'Owned walls',
      width: 1,
      height: 1,
      world,
      getTile(x: number, y: number) {
        return tiles.get(`${x},${y}`) ?? {}
      },
    }
  world.maps.set(map.id, map)
  const roofs: (readonly (readonly number[])[])[] = [],
    scene: any = {
      client: { world },
      gameEngine: game,
      roofLayer: {
        setWallOcclusionFades(rows: readonly (readonly number[])[]) {
          roofs.push(rows)
        },
      },
    }
  const raw = {
    Base: { type: 'Wall', prototype: 990003, flags: [], location: [6, 3], offset: [0, 0] },
    ...(includeWall ? { Wall: { flags: [] } } : {}),
    Visual: { classes: { current: currentArt }, render: { flags: [], alpha: 255 } },
  }
  const prototypeReads: string[] = [],
    prototypePath = 'Prototypes/Wall/990003.json'
  const prototypeDocument = { ...raw, Visual: { ...raw.Visual, classes: { current: prototypeArt } } }
  game.assetLoader = {
    async loadJsonFile(fileName: string) {
      prototypeReads.push(fileName)
      assert.equal(fileName, prototypePath)
      return structuredClone(prototypeDocument)
    },
  }
  await manager.loadPrototype('990003', prototypePath)
  const entity = await manager.newEntity('owned-wall', raw)
  entity.map = map
  const sides: (number | null)[] = [],
    sprite: any = {
      iso: { destroyed: false },
      setWallOcclusion(value: number | null) {
        sides.push(value)
      },
    }
  entity.visual.classes.current.sprite = sprite
  tiles.set('6,3', { Wall: { [entity.id]: entity } })
  const content = await api.loadWallOcclusionContent(read(files().rows)),
    controller = new api.WallOcclusion(scene, content, world)
  controller.activate(map)
  return {
    manager,
    world,
    game,
    map,
    tiles,
    entity,
    sprite,
    sides,
    roofs,
    controller,
    raw,
    prototypeReads,
    dispose() {
      controller.dispose()
      for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
      world.maps.clear()
      events.removeAllListeners()
    },
  }
}

test('real registered walls use one axis transpose, current loaded buckets and presentation-only flags', async () => {
  const f = await controllerFixture()
  try {
    const result = f.controller.refresh([7, 3])
    assert.equal(result.walls.length, 1)
    assert.equal(result.walls[0].id, 'owned-wall')
    assert.equal(result.walls[0].sideFlags, 6)
    assert.equal(f.sides.at(-1), 6)
    assert.deepEqual(f.roofs.at(-1), [[6, 2]])
    assert.deepEqual([...f.entity.wall.flags], [])
    assert.equal(f.entity.visual.render.alpha, 255)
    assert.equal(f.controller.snapshot().policy, 'modern-current-pc-loaded-wall-buckets')
    f.controller.refresh([11, 3])
    assert.equal(f.sides.at(-1), 0)
    assert.deepEqual(f.roofs.at(-1), [])
  } finally {
    f.dispose()
  }
})

test('legacy Wall stages preserve all eight original rotations and the instance stage wins over its prototype', async () => {
  const f = await controllerFixture(
    { type: 'Wall', stage: 'NorthEast', resource: 'owned-legacy.art' },
    { type: 'Wall', stage: 'West', resource: 'owned-legacy.art' },
  )
  try {
    const entity = f.entity,
      visual = entity.visual,
      art = visual.classes.current
    const describe = Reflect.get(f.controller, 'describe').bind(f.controller)
    assert.equal(describe(entity).rotation, 1, 'own NorthEast must not become prototype West')
    for (const [rotation, stage] of [
      'North',
      'NorthEast',
      'East',
      'SouthEast',
      'South',
      'SouthWest',
      'West',
      'NorthWest',
    ].entries()) {
      art.stage = stage
      assert.equal(describe(entity).rotation, rotation, stage)
    }
    assert.notEqual(f.controller.refresh([7, 3]), null)
    assert.equal(f.controller.snapshot().error, null)
    assert.equal(f.manager.entities.get('owned-wall') === entity, true)
    assert.equal(entity.visual === visual, true)
    assert.equal(visual.classes.current === art, true)
    assert.equal('rawId' in art, false, 'no reconstructed ART identity is installed')
    assert.equal('artIdentityVersion' in art, false)
    assert.deepEqual([...entity.wall.flags], [])
  } finally {
    f.dispose()
  }
})

test('raw Wall identity remains authoritative and malformed present identity cannot downgrade to a legacy stage', async () => {
  const f = await controllerFixture({ type: 'Wall', stage: 'NorthEast' })
  try {
    const art = f.entity.visual.classes.current,
      describe = Reflect.get(f.controller, 'describe').bind(f.controller)
    art.rawId = 0x10000000 | (5 << 11)
    art.artIdentityVersion = 1
    assert.equal(describe(f.entity).rotation, 5, 'valid raw direction wins over the legacy label')
    for (const rawId of [undefined, null, 0, -1, 0.5, NaN, 0x100000000, 0x20000000, '268435456']) {
      art.rawId = rawId
      assert.throws(() => describe(f.entity), /original Wall ART identity/)
    }
    Reflect.deleteProperty(art, 'rawId')
    for (const marker of [1, undefined, 0]) {
      art.artIdentityVersion = marker
      assert.throws(() => describe(f.entity), /original Wall ART identity/)
    }
    Reflect.deleteProperty(art, 'artIdentityVersion')
    assert.equal(describe(f.entity).rotation, 1)
  } finally {
    f.dispose()
  }
})

test('legacy fallback rejects absent, numeric or noncanonical stages and non-Wall visual classes', async () => {
  const f = await controllerFixture({ type: 'Wall' })
  try {
    const art = f.entity.visual.classes.current,
      describe = Reflect.get(f.controller, 'describe').bind(f.controller)
    assert.throws(() => describe(f.entity), /explicit legacy Wall stage/)
    for (const stage of [undefined, null, 0, 1, '', 'north', 'North-East', 'Southwest', 'NorthEast ']) {
      art.stage = stage
      assert.throws(() => describe(f.entity), /explicit legacy Wall stage/)
    }
    art.stage = 'NorthEast'
    art.type = undefined
    assert.equal(art.type, 'Wall', 'undefined own type retains the effective prototype Wall class')
    assert.equal(describe(f.entity).rotation, 1)
    for (const type of ['', 'Scenery', 'wall']) {
      art.type = type
      assert.throws(() => describe(f.entity), /original Wall ART identity/)
    }
    art.type = 'Wall'
    assert.equal(describe(f.entity).rotation, 1)
  } finally {
    f.dispose()
  }
})

test('real component getter inheritance keeps raw identity authoritative even without a proxy has trap', async () => {
  const rawId = 0x10000000 | (5 << 11)
  const f = await controllerFixture(
    { type: 'Wall', stage: 'NorthEast' },
    { type: 'Wall', stage: 'West', rawId, artIdentityVersion: 1 },
  )
  try {
    const art = f.entity.visual.classes.current,
      prototype = f.manager.prototypes.get('990003').visual.classes.current
    const describe = Reflect.get(f.controller, 'describe').bind(f.controller)
    assert.equal(Object.hasOwn(art, 'rawId'), false)
    assert.equal('rawId' in art, false)
    assert.equal(art.rawId, rawId)
    assert.equal(describe(f.entity).rotation, 5)
    prototype.rawId = 0x20000000
    assert.throws(() => describe(f.entity), /original Wall ART identity/)
    Reflect.deleteProperty(prototype, 'rawId')
    assert.equal(Object.hasOwn(art, 'artIdentityVersion'), false)
    assert.equal('artIdentityVersion' in art, false)
    assert.equal(art.artIdentityVersion, 1)
    assert.throws(() => describe(f.entity), /original Wall ART identity/)
    Reflect.deleteProperty(prototype, 'artIdentityVersion')
    assert.equal(describe(f.entity).rotation, 1)
  } finally {
    f.dispose()
  }
})

test('an omitted legacy zero stage cannot be replaced by prototype West through the component getter', async () => {
  const f = await controllerFixture({ type: 'Wall' }, { type: 'Wall', stage: 'West' })
  try {
    const art = f.entity.visual.classes.current,
      describe = Reflect.get(f.controller, 'describe').bind(f.controller)
    assert.equal(art.stage, 'West')
    assert.equal(Object.hasOwn(art, 'stage'), false)
    assert.throws(() => describe(f.entity), /explicit legacy Wall stage/)
    art.stage = undefined
    assert.equal(Object.hasOwn(art, 'stage'), true)
    assert.equal(art.stage, 'West')
    assert.throws(() => describe(f.entity), /explicit legacy Wall stage/)
    art.stage = 'NorthEast'
    assert.equal(describe(f.entity).rotation, 1)
  } finally {
    f.dispose()
  }
})

test('empty legacy Wall instance and canonical prototype supply only the four known zero masks without installing a component', async () => {
  const visual = { type: 'Wall', stage: 'NorthEast' }
  const f = await controllerFixture(visual, { type: 'Wall', stage: 'West' }, false)
  try {
    const entity = f.entity,
      art = entity.visual.classes.current,
      prototype = f.manager.prototypes.get('990003')
    const describe = Reflect.get(f.controller, 'describe').bind(f.controller)
    assert.equal(entity.wall, undefined)
    assert.equal(prototype.wall, undefined)
    assert.equal(describe(entity).wallFlags, 0)
    assert.notEqual(f.controller.refresh([7, 3]), null)
    assert.equal(f.controller.snapshot().error, null)
    assert.equal(entity.wall, undefined)
    assert.equal(prototype.wall, undefined)
    assert.equal(entity.visual.classes.current === art, true)
    assert.equal('rawId' in art, false)
    assert.equal(f.manager.entities.get('owned-wall') === entity, true)
    entity.addComponent('Wall', { flags: [] })
    assert.equal(f.controller.refresh([7, 3]), null)
    assert.match(f.controller.snapshot().error, /Wall component changed/)
    assert.equal(f.sides.at(-1), null)
  } finally {
    f.dispose()
  }
})

test('missing legacy Wall flags require the actual canonical numeric Manager prototype', async () => {
  const visual = { type: 'Wall', stage: 'NorthEast' },
    f = await controllerFixture(visual, visual, false)
  try {
    const prototype = f.manager.prototypes.get('990003'),
      describe = Reflect.get(f.controller, 'describe').bind(f.controller)
    assert.equal(describe(f.entity).wallFlags, 0)
    for (const id of ['990003', 0, 990003.5]) {
      f.entity.base.prototype = id
      assert.throws(() => describe(f.entity), /empty legacy Wall prototype/)
    }
    f.entity.base.prototype = 990003
    f.manager.prototypes.delete('990003')
    assert.throws(() => describe(f.entity), /empty legacy Wall prototype/)
    f.manager.prototypes.set('990003', { id: '990003', manager: f.manager, base: { type: 'Wall' }, components: [] })
    assert.throws(() => describe(f.entity), /empty legacy Wall prototype/)
    f.manager.prototypes.set('990003', prototype)
    assert.equal(describe(f.entity).wallFlags, 0)
  } finally {
    f.dispose()
  }
})

test('real Manager.loadPrototype uses the source numeric identity without assigning an Entity id', async () => {
  const f = await controllerFixture({ type: 'Wall', stage: 'NorthEast' }, { type: 'Wall', stage: 'West' }, false)
  try {
    const prototype = f.manager.prototypes.get('990003')
    assert.deepEqual(f.prototypeReads, ['Prototypes/Wall/990003.json'])
    assert.equal(prototype.id, undefined)
    assert.equal(prototype.base.prototype, 990003)
    assert.notEqual(f.controller.refresh([7, 3]), null)
    assert.equal(f.controller.snapshot().error, null)
    assert.equal(f.entity.wall, undefined)
    f.entity.sourcePath = 'Owned walls/Sector/0/0/Wall/owned-wall.json'
    prototype.base.prototype = 990004
    assert.equal(f.controller.refresh([7, 3]), null)
    const error = f.controller.snapshot().error
    assert.match(error, /prototype Base\.prototype does not match/)
    assert.match(error, /object=owned-wall; source=Owned walls\/Sector\/0\/0\/Wall\/owned-wall\.json/)
    assert.equal(error.length <= 512, true)
  } finally {
    f.dispose()
  }
})

test('raw ART identity cannot use the missing legacy component fallback', async () => {
  const visual = { type: 'Wall', rawId: 0x10000000, stage: 'NorthEast' },
    f = await controllerFixture(visual, visual, false)
  try {
    assert.equal(f.controller.refresh([7, 3]), null)
    assert.match(f.controller.snapshot().error, /requires Wall flags/)
    assert.equal(f.entity.wall, undefined)
  } finally {
    f.dispose()
  }
})

test('existing Wall flag contents remain mutable but malformed flags and component removal are rejected', async () => {
  const f = await controllerFixture({ type: 'Wall', stage: 'NorthEast' })
  try {
    const wall = f.entity.wall,
      flags = wall.flags,
      describe = Reflect.get(f.controller, 'describe').bind(f.controller)
    assert.equal(describe(f.entity).wallFlags, 0)
    flags.add('TransDisallow')
    flags.add('TransLeft')
    assert.equal(describe(f.entity).wallFlags, 3)
    assert.equal(f.entity.wall === wall, true)
    for (const malformed of [
      null,
      {},
      new Set(),
      {
        has() {
          return false
        },
      },
    ]) {
      Object.defineProperty(wall, 'flags', { value: malformed, configurable: true, writable: true, enumerable: true })
      assert.throws(() => describe(f.entity), /requires Wall flags/)
    }
    Object.defineProperty(wall, 'flags', { value: flags, configurable: true, writable: true, enumerable: true })
    assert.notEqual(f.controller.refresh([7, 3]), null)
    f.entity.removeComponent('Wall')
    assert.equal(f.controller.refresh([7, 3]), null)
    assert.match(f.controller.snapshot().error, /Wall component changed/)
    assert.equal(f.sides.at(-1), null)
  } finally {
    f.dispose()
  }
})

test('normal Wall query excludes Off/Destroyed but does not invent Inventory or DontDraw filtering', async () => {
  for (const [flag, expected] of [
    ['Off', 0],
    ['Destroyed', 0],
    ['Inventory', 1],
    ['DontDraw', 1],
  ] as const) {
    const f = await controllerFixture()
    try {
      f.entity.base.flags.add(flag)
      assert.equal(f.controller.refresh([7, 3]).walls.length, expected)
    } finally {
      f.dispose()
    }
    await new Promise<void>(resolve => setImmediate(resolve))
  }
})

test('retained allocations cannot revive after real same-id Entity pool reuse', async () => {
  const f = await controllerFixture()
  try {
    f.controller.refresh([7, 3])
    const old = f.entity
    f.manager.removeEntity(old)
    const replacement = await f.manager.newEntity('owned-wall', f.raw)
    replacement.map = f.map
    assert.equal(replacement === old, true, 'fixture exercises actual pooled Entity reuse')
    replacement.visual.classes.current.sprite = f.sprite
    f.tiles.set('6,3', { Wall: { [replacement.id]: replacement } })
    assert.equal(f.controller.refresh([7, 3]), null)
    assert.match(f.controller.snapshot().error, /allocation expired/)
    assert.equal(f.sides.at(-1), null, 'expired presentation returns to baseline')
  } finally {
    f.dispose()
  }
})

test('cached anchors revalidate current map, type and ART even while the allocation lease remains current', async () => {
  for (const mutate of [
    (f: Awaited<ReturnType<typeof controllerFixture>>) => {
      f.entity.map = { ...f.map }
    },
    (f: Awaited<ReturnType<typeof controllerFixture>>) => {
      f.entity.base.type = 'Scenery'
    },
    (f: Awaited<ReturnType<typeof controllerFixture>>) => {
      f.entity.visual.classes.current.rawId = 0x20000000
    },
  ]) {
    const f = await controllerFixture()
    try {
      f.controller.refresh([7, 3])
      const lease = f.manager.captureEntityAllocation(f.entity)
      mutate(f)
      assert.equal(lease.isCurrent(), true)
      assert.equal(f.controller.refresh([7, 3]), null)
      assert.match(f.controller.snapshot().error, /allocation changed|original Wall ART identity/)
      assert.equal(f.sides.at(-1), null)
    } finally {
      f.dispose()
    }
    await new Promise<void>(resolve => setImmediate(resolve))
  }
})

test('a later first-time Sprite setter fault clears every earlier and partially changed new Sprite', async () => {
  const f = await controllerFixture()
  try {
    const other = await f.manager.newEntity('zz-owned-second', { ...f.raw, Base: { ...f.raw.Base, location: [6, 4] } })
    other.map = f.map
    const second: (number | null)[] = []
    other.visual.classes.current.sprite = {
      iso: { destroyed: false },
      setWallOcclusion(value: number | null) {
        second.push(value)
        if (value !== null) throw new Error('owned later wall setter fault')
      },
    }
    f.tiles.set('6,4', { Wall: { [other.id]: other } })
    assert.equal(f.controller.refresh([7, 3]), null)
    assert.match(f.controller.snapshot().error, /owned later wall setter fault/)
    assert.deepEqual(f.sides.slice(-2), [6, null])
    assert.deepEqual(second, [6, null])
    assert.deepEqual(f.roofs.at(-1), [])
  } finally {
    f.dispose()
  }
})

test('incomplete loaded coverage produces one bounded baseline diagnostic and map activation resets it', async () => {
  const f = await controllerFixture()
  try {
    f.map.getTile = () => null
    assert.equal(f.controller.refresh([7, 3]), null)
    assert.match(f.controller.snapshot().error, /leaves loaded terrain/)
    assert.equal(f.controller.refresh([7, 3]), null)
    f.map.getTile = (x: number, y: number) => f.tiles.get(`${x},${y}`) ?? {}
    f.controller.activate(f.map)
    assert.equal(f.controller.refresh([7, 3]).walls.length, 1)
    f.controller.dispose()
    assert.equal(f.sides.at(-1), null)
    assert.equal(f.controller.snapshot().disposed, true)
    assert.throws(() => f.controller.refresh([7, 3]), /expired/)
  } finally {
    f.dispose()
  }
})

test('foreign world/map replacement is rejected without accepting an equal-shaped renderer context', async () => {
  const f = await controllerFixture()
  try {
    f.world.maps.set(f.map.id, { ...f.map })
    assert.throws(() => f.controller.activate(f.map), /canonical map/)
    f.world.maps.set(f.map.id, f.map)
    f.game.world = { ...f.world }
    assert.throws(() => f.controller.refresh([7, 3]), /world expired/)
  } finally {
    f.game.world = f.world
    f.dispose()
  }
})

function spriteFixture() {
  const source = new api.PIXI.TextureSource({ width: 32, height: 40 }),
    prefix = 'Original/owned/wall/0/North'
  const sheet = new api.Spritesheet(source, {
    frames: { [`${prefix}/0`]: { frame: { x: 0, y: 0, w: 32, h: 40 }, center: { x: 7, y: 36 }, trimmed: false } },
  })
  const scene = {
    isometric: { projector: new api.Projector({ width: 256, height: 256 }, 0) },
    assetLoader: {
      getCachedAsset: (key: string) => (key === prefix ? { spritesheet: sheet } : undefined),
      async loadJsonFile() {
        return {
          frameRate: 0,
          animated: false,
          stageCount: 1,
          sourceFlags: 1,
          paletteSlots: [0],
          imageExtension: 'png',
        }
      },
      async findDirs() {
        return ['North']
      },
    },
  }
  const sprite = new api.Sprite(scene),
    group = new api.PIXI.Container(),
    flags = new Set<string>()
  const entity = {
    base: { type: 'Wall', flags: { has: (value: string) => flags.has(value) } },
    visual: { render: { flags: { has: () => false } } },
  }
  const previous = globalThis.AGate
  globalThis.AGate = { getDataPath: (value: string) => value } as NonNullable<typeof globalThis.AGate>
  return {
    source,
    sheet,
    sprite,
    group,
    flags,
    entity,
    visual: {
      type: 'Wall',
      artIdentityVersion: 1,
      resourcePath: 'Original/owned/wall',
      rawId: 0x10000000,
      stage: 'North',
      frame: 0,
    },
    dispose() {
      sprite.iso.destroy()
      group.destroy()
      for (const [key, texture] of Object.entries(sheet.textures) as [string, any][]) {
        api.PIXI.Cache.remove(key)
        texture.destroy()
      }
      source.destroy()
      if (previous === undefined) Reflect.deleteProperty(globalThis, 'AGate')
      else globalThis.AGate = previous
    },
  }
}

test('verified wall alpha endpoints remain explicit and unsupported blend profiles retain baseline', () => {
  for (const [sideFlags, left, right] of [
    [0, 255, 255],
    [2, 128, 255],
    [4, 255, 128],
    [6, 64, 64],
  ] as const) {
    const plan = api.nativeWallOcclusionGeometry({ sideFlags })
    assert.equal(plan.alphaLeft, left / 255)
    assert.equal(plan.alphaRight, right / 255)
    assert.equal(Object.isFrozen(plan), true)
  }
  for (const [extra, reason] of [
    [{ blendMode: 'add' }, 'blend-mode'],
    [{ alpha: 0.5 }, 'constant-alpha'],
    [{ specialColor: true }, 'special-color'],
  ] as const) {
    const plan = api.nativeWallOcclusionGeometry({ sideFlags: 2, ...extra })
    assert.equal(plan.supported, false)
    assert.equal(plan.reason, reason)
    assert.equal(plan.alphaLeft, 1)
  }
  assert.throws(() => api.nativeWallOcclusionGeometry({ sideFlags: 8 }), /Invalid wall/)
  const full = api.nativeWallOcclusionEndpoints({ width: 64, alphaLeft: 128, alphaRight: 255 })
  assert.deepEqual([full.alphaLeft, full.alphaRight, full.start, full.span], [128 / 255, 253 / 255, 0, 1])
  const clipped = api.nativeWallOcclusionEndpoints({
    width: 64,
    clipX: 16,
    clipWidth: 48,
    alphaLeft: 128,
    alphaRight: 255,
  })
  assert.deepEqual(
    [clipped.alphaLeft, clipped.alphaRight, clipped.start, clipped.span],
    [159 / 255, 253 / 255, 0.25, 0.75],
  )
  const descending = api.nativeWallOcclusionEndpoints({ width: 64, alphaLeft: 255, alphaRight: 128 })
  assert.deepEqual([descending.alphaLeft, descending.alphaRight], [1, 129 / 255])
  // Independent rational byte oracle: float32(-127/381)*3 overshoots -1 and
  // incorrectly truncates253. The retained horizontal x87 path has no FSTP32.
  const odd = api.nativeWallOcclusionEndpoints({
    width: 381,
    clipX: 3,
    clipWidth: 378,
    alphaLeft: 255,
    alphaRight: 128,
  })
  assert.deepEqual([odd.alphaLeft, odd.alphaRight], [254 / 255, 128 / 255])
  assert.throws(
    () => api.nativeWallOcclusionEndpoints({ width: 64, clipX: 63, clipWidth: 2, alphaLeft: 128, alphaRight: 255 }),
    /source rectangle/,
  )
})

test('real Sprite composes fading with lighting filters without changing ART, hotspot, depth, visibility or picking', async () => {
  const f = spriteFixture()
  try {
    f.sprite.setData(f.entity)
    await f.sprite.load(f.visual)
    f.sprite.addToScene(f.group, 40, 80, 0, { x: 3, y: -4 })
    const iso = f.sprite.iso,
      texture = iso.texture,
      offset = iso.offset,
      pose = [iso.x, iso.y, iso.zIndex, iso.anchor.x, iso.anchor.y],
      hit = { contains: () => true }
    iso.hitArea = hit
    iso.visible = false
    iso.eventMode = 'static'
    const lighting = new api.PIXI.AlphaFilter({ alpha: 1 })
    f.sprite.setFilter(lighting)
    f.sprite.setWallOcclusion(2)
    assert.deepEqual(iso.inlineOcclusion, { kind: 'wall', alphaLeft: 128, alphaRight: 255 })
    assert.equal(iso.filters[0] === lighting, true)
    assert.equal(iso.filters.length, 1)
    f.sprite.setFilter(lighting)
    assert.deepEqual(iso.inlineOcclusion, { kind: 'wall', alphaLeft: 128, alphaRight: 255 })
    assert.equal(iso.filters[0] === lighting, true)
    assert.equal(iso.filters.length, 1)
    iso.scale.set(-2, 2)
    f.group.scale.set(2)
    iso.onRender({})
    assert.equal(f.sprite.wallOcclusionPresentation.alphaLeft, 128 / 255)
    assert.deepEqual([iso.x, iso.y, iso.zIndex, iso.anchor.x, iso.anchor.y], pose)
    assert.equal(iso.texture === texture, true)
    assert.equal(iso.offset === offset, true)
    assert.equal(iso.hitArea === hit, true)
    assert.equal(iso.visible, false)
    assert.equal(iso.eventMode, 'static')
    f.sprite.setWallOcclusion(null)
    assert.equal(iso.inlineOcclusion, null)
    assert.equal(iso.filters.length, 1)
    assert.equal(iso.filters[0] === lighting, true)
    f.sprite.setWallOcclusion(6)
    assert.deepEqual(iso.inlineOcclusion, { kind: 'wall', alphaLeft: 64, alphaRight: 64 })
    iso.destroy()
    assert.equal(iso.inlineOcclusion, null)
    assert.equal(lighting.glProgram !== null, true)
    assert.equal(f.source.destroyed, false)
    assert.equal(texture.destroyed, false)
    lighting.destroy()
  } finally {
    f.dispose()
  }
})

test('render-time unsupported changes remove only owned fading and preserve serialized alpha/blend state', async () => {
  const f = spriteFixture()
  try {
    f.sprite.setData(f.entity)
    await f.sprite.load(f.visual)
    f.sprite.addToScene(f.group, 0, 0)
    f.sprite.setWallOcclusion(2)
    assert.deepEqual(f.sprite.iso.inlineOcclusion, { kind: 'wall', alphaLeft: 128, alphaRight: 255 })
    f.group.blendMode = 'add'
    f.sprite.iso.onRender({})
    assert.equal(f.sprite.wallOcclusionPresentation.reason, 'blend-mode')
    assert.equal(f.sprite.iso.inlineOcclusion, null)
    assert.equal(Boolean(f.sprite.iso.filters?.length), false)
    f.group.blendMode = 'normal'
    f.sprite.iso.alpha = 0.5
    f.sprite.iso.onRender({})
    assert.equal(f.sprite.wallOcclusionPresentation.reason, 'constant-alpha')
    assert.equal(f.sprite.iso.inlineOcclusion, null)
    assert.equal(f.sprite.iso.alpha, 0.5)
    f.sprite.iso.alpha = 1
    f.sprite.iso.onRender({})
    assert.deepEqual(f.sprite.iso.inlineOcclusion, { kind: 'wall', alphaLeft: 128, alphaRight: 255 })
    assert.equal(Boolean(f.sprite.iso.filters?.length), false)
  } finally {
    f.dispose()
  }
})

test('wall roof references refresh same-location coverage without changing source fade or roof pixels', () => {
  const layer = new api.RoofLayer({ newGroup: () => new api.PIXI.Container() }, { rootGroup: {}, height: 1 })
  const roof = { piece: 8, fade: false },
    iso = { visible: true, alpha: 1 },
    tileIso = { visible: false }
  layer.cells.set('1,1', { roof, sprite: { iso }, x: 1, y: 1 })
  layer.ground.push({ outdoor: false, location: new api.Location([3, 3]), sprite: { iso: tileIso } })
  layer.updateVisibility(new api.Location([0, 0]))
  assert.equal(tileIso.visible, false)
  layer.setWallOcclusionFades([[6, 6]])
  assert.equal(layer.lastLocation, null)
  layer.updateVisibility(new api.Location([0, 0]))
  assert.equal(tileIso.visible, true)
  assert.equal(roof.fade, false)
  assert.equal(iso.alpha, 1)
  assert.equal(iso.visible, true)
  layer.setWallOcclusionFades([])
  layer.updateVisibility(new api.Location([0, 0]))
  assert.equal(tileIso.visible, false)
  layer.container.destroy()
})
