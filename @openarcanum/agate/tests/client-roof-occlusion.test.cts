// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored complete SEC bytes; no original table or ART payload.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, after, afterEach, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api: any, restoreAdapter: () => void
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export {default as RoofOcclusion,loadRoofOcclusionContent} from './client/RoofOcclusion'",
        "export {default as RoofLayer} from './client/RoofLayer'",
        "export * from './client/render/NativeRoofOcclusion'",
        "export {default as Sprite} from './client/Sprite'",
        "export {default as PIXI} from './client/libs/PIXI'",
        "export {default as Projector} from './client/isometric/Projector'",
        "export {default as Spritesheet} from './client/isometric/Spritesheet'",
        "export {default as GameWorld} from './shared/GameWorld'",
        "export {default as GameMap} from './client/Map'",
        "export {default as Location} from './shared/Location'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-client-roof.ts',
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
  const adapter = api.PIXI.DOMAdapter.get()
  api.PIXI.DOMAdapter.set({ ...adapter, createCanvas: () => ({ getContext: () => null }) })
  restoreAdapter = () => api.PIXI.DOMAdapter.set(adapter)
})
after(() => restoreAdapter?.())
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const json = (value: unknown) => Buffer.from(JSON.stringify(value))
const MAP = 'Owned roofs',
  A = [150, 278] as const,
  B = [150, 294] as const,
  FULL = 0xa0020000
function files(options: { marker?: 0 | 1; words?: readonly number[]; ground?: number } = {}) {
  const words = options.words ? [...options.words] : Array<number>(256).fill(0xffffffff)
  if (!options.words) {
    words[85] = FULL
    words[89] = FULL
  }
  const marker = options.marker ?? 0,
    head = Buffer.alloc(4 + 4096 * 4),
    roof = Buffer.alloc(marker ? 4 : 1028),
    tail = Buffer.alloc(8)
  for (let n = 0; n < 4096; n++) head.writeUInt32LE(options.ground ?? 0, 4 + n * 4)
  roof.writeUInt32LE(marker)
  if (!marker) words.forEach((word, n) => roof.writeUInt32LE(word, 4 + n * 4))
  tail.writeUInt32LE(0xaa0000)
  const raw = Buffer.concat([head, roof, tail]),
    coverage = Buffer.alloc(208, 1),
    shade = Buffer.from('{0}{240}{1}{144}{2}{32}')
  const converted = {
    tiles: [],
    roofs: Array.from({ length: 16 }, (_, y) =>
      Array.from({ length: 16 }, (_, x) => {
        const rawId = marker ? 0xffffffff : words[y * 16 + x]!
        return rawId === 0xffffffff
          ? null
          : {
              rawId,
              piece: ((rawId >>> 14) & 31) + (rawId & 1 ? 9 : 0),
              fill: !!(rawId & 0x2000),
              fade: !!(rawId & 0x1000),
              resource: { type: 'Roof', rawId, flipped: !!(rawId & 1), resource: 'owned-roof.art' },
            }
      }),
    ),
  }
  const sourcePath = 'source/owned.sec',
    convertedPath = `${MAP}/Sector/2/4/Sector.json`,
    convertedBytes = json(converted)
  const sidecar = {
    format: 'openarcanum-original-roof-sectors',
    version: 1,
    maps: [
      {
        mapId: MAP,
        sectors: [
          {
            path: sourcePath,
            sourceEntry: 'maps/owned/134217732.sec',
            sha256: sha(raw),
            runtimeSector: [2, 4],
            convertedRoofPath: convertedPath,
            convertedRoofSha256: sha(convertedBytes),
          },
        ],
      },
    ],
  }
  const descriptor = {
    format: 'openarcanum-original-roof-occlusion',
    version: 1,
    profile: 'native-roof-occlusion-v1',
    mode: 'constant-alpha',
    coverage: { path: 'source/coverage.bin', sha256: sha(coverage) },
    shade: { path: 'source/shade.mes', sourceEntry: 'art/roof/roofshade.mes', sha256: sha(shade) },
    sectors: { path: 'source/sectors.json', sha256: sha(json(sidecar)) },
  }
  const rows = new Map<string, Uint8Array>([
    ['rules/OriginalRoofOcclusion.json', json(descriptor)],
    [descriptor.coverage.path, coverage],
    [descriptor.shade.path, shade],
    [descriptor.sectors.path, json(sidecar)],
    [sourcePath, raw],
    [convertedPath, convertedBytes],
  ])
  const update = () => {
    rows.set(convertedPath, json(converted))
    sidecar.maps[0]!.sectors[0]!.convertedRoofSha256 = sha(rows.get(convertedPath)!)
    rows.set(descriptor.sectors.path, json(sidecar))
    descriptor.sectors.sha256 = sha(rows.get(descriptor.sectors.path)!)
    rows.set('rules/OriginalRoofOcclusion.json', json(descriptor))
  }
  return { rows, raw, coverage, shade, descriptor, sidecar, converted, update }
}
const reader = (rows: Map<string, Uint8Array>) => ({
  async loadFile(name: string) {
    return rows.get(name) ?? null
  },
})
async function fixture(input = files()) {
  const content = await api.loadRoofOcclusionContent(reader(input.rows)),
    events = new EventEmitter(),
    game: any = { options: { headless: true }, events }
  const world = new api.GameWorld(game)
  game.world = world
  const map = new api.GameMap(world, MAP)
  map.width = 3
  map.height = 5
  map.loadedSectorRegion = { x: 2, y: 4, width: 1, height: 1 }
  world.maps.set(MAP, map)
  const scene: any = {
    client: { world, player: { base: { location: new api.Location(B) } } },
    gameEngine: game,
    newGroup: () => new api.PIXI.Container(),
  }
  const controller = new api.RoofOcclusion(scene, map, content)
  return {
    input,
    content,
    events,
    game,
    world,
    map,
    scene,
    controller,
    dispose() {
      controller.dispose()
      world.maps.clear()
      events.removeAllListeners()
    },
  }
}

test('optional absent profile retains legacy; source catalogs are detached frozen scalar views', async () => {
  assert.equal(await api.loadRoofOcclusionContent(reader(new Map())), null)
  const input = files(),
    original = sha(input.raw),
    content = await api.loadRoofOcclusionContent(reader(input.rows))
  assert.match(content.identity, /^[0-9a-f]{64}$/)
  assert.equal(sha(input.raw), original)
  assert.deepEqual(content.maps, [{ mapId: MAP, sectors: 1, cells: 256 }])
  assert.equal(Object.isFrozen(content.maps[0]), true)
  assert.equal(typeof content.maps.set, 'undefined')
  input.coverage.fill(0)
  assert.equal(content.profile.coverage[0], 1)
})
test('present malformed profiles, unsafe paths, wrong byte types and changed suppliers reject', async () => {
  const a = files()
  a.rows.set('rules/OriginalRoofOcclusion.json', Buffer.from('{'))
  await assert.rejects(api.loadRoofOcclusionContent(reader(a.rows)), /JSON/)
  for (const name of ['../coverage', 'asset://coverage', 'source/%2e', '/source']) {
    const f = files()
    f.descriptor.coverage.path = name
    f.rows.set('rules/OriginalRoofOcclusion.json', json(f.descriptor))
    await assert.rejects(api.loadRoofOcclusionContent(reader(f.rows)), /descriptor/)
  }
  const changed = files()
  changed.raw[0] ^= 1
  await assert.rejects(api.loadRoofOcclusionContent(reader(changed.rows)), /source hash/)
  const wrong = files()
  wrong.rows.set(wrong.descriptor.coverage.path, new Uint16Array(104) as unknown as Uint8Array)
  await assert.rejects(api.loadRoofOcclusionContent(reader(wrong.rows)), /byte supplier/)
})
test('raw nonRoof/unsupported segments reject before minting; converted scalar and resource joins are exact', async () => {
  for (const word of [0x10000000, 0xa0034000]) {
    const words = Array<number>(256).fill(0xffffffff)
    words[85] = word
    await assert.rejects(api.loadRoofOcclusionContent(reader(files({ words }).rows)), /unsupported source Roof ART/)
  }
  for (const change of ['piece', 'flags', 'resource', 'missing'] as const) {
    const f = files(),
      cell = f.converted.roofs[5]![5]!
    if (change === 'piece') cell.piece = 7
    if (change === 'flags') cell.fade = true
    if (change === 'resource') cell.resource.rawId ^= 1
    if (change === 'missing') f.converted.roofs[5]![5] = null
    f.update()
    await assert.rejects(api.loadRoofOcclusionContent(reader(f.rows)), /converted roof/)
  }
})
test('full SEC marker absence and present empty tables both admit known emptiness without inventing roof cells', async () => {
  for (const marker of [0, 1] as const) {
    const f = await fixture(files({ marker, words: Array<number>(256).fill(0xffffffff) }))
    try {
      assert.equal(f.controller.presentation(...A), null)
      f.controller.refresh(A)
      assert.equal(f.controller.snapshot().sourceRoofCount, 0)
    } finally {
      f.dispose()
    }
  }
})
test('real canonical map binding transposes once and captured A drives FILL while actual PC remains B', async () => {
  const f = await fixture()
  try {
    f.controller.refresh(A)
    assert.equal(f.controller.presentation(...A).fill, true)
    assert.equal(f.controller.presentation(...B).fill, false)
    assert.deepEqual([f.scene.client.player.base.location.x, f.scene.client.player.base.location.y], B)
    assert.deepEqual(
      f.controller.snapshot().cells.map((row: any) => row.location),
      [[278, 150]],
    )
    assert.equal(f.input.converted.roofs[5]![5]!.fill, false)
  } finally {
    f.dispose()
  }
})
test('native wall ref release clears initial FADE while preserving all other source bits and FILL', async () => {
  const words = Array<number>(256).fill(0xffffffff)
  words[85] = (FULL | 0x400000 | 0x1000) >>> 0
  const f = await fixture(files({ words }))
  try {
    assert.equal(f.controller.presentation(...A).fade, true)
    f.controller.applyFades([{ location: A, enabled: true }])
    f.controller.applyFades([{ location: A, enabled: false }])
    const current = f.controller.presentation(...A)
    assert.equal(current.fade, false)
    assert.equal(current.aid, (words[85]! & ~0x1000) >>> 0)
    f.controller.refresh(A)
    assert.equal(f.controller.presentation(...A).fill, true)
    assert.equal(f.controller.presentation(...A).fade, false)
    assert.equal(f.input.raw.readUInt32LE(16388 + 4 + 85 * 4), words[85])
  } finally {
    f.dispose()
  }
})
test('coverage consumes raw source ground and native +3 lookup; FADE and FILL are independent', async () => {
  for (const ground of [0, 0x40000000, 0x100, 0xb2000000]) {
    const f = await fixture(files({ ground }))
    try {
      assert.equal(f.controller.covers([147, 275], false), ground === 0 || ground === 0x40000000)
      f.controller.applyFades([{ location: A, enabled: true }])
      assert.equal(f.controller.covers([147, 275], false), false)
      assert.equal(f.controller.covers([147, 275], true), ground === 0 || ground === 0x40000000)
      f.controller.refresh(A)
      assert.equal(f.controller.covers([147, 275], true), false)
    } finally {
      f.dispose()
    }
  }
})
test('cached map state retains FILL; foreign world, map rename, sector closure change and disposal expire admission', async () => {
  const f = await fixture()
  try {
    f.controller.refresh(A)
    f.scene.client.player.base.location = new api.Location(B)
    assert.equal(f.controller.snapshot().cells.length, 1)
    f.map.id = 'Alias'
    f.world.maps.delete(MAP)
    f.world.maps.set('Alias', f.map)
    assert.throws(() => f.controller.refresh(A), /expired/)
    f.map.id = MAP
    f.world.maps.delete('Alias')
    f.world.maps.set(MAP, f.map)
    f.map.loadedSectorRegion.width = 2
    assert.throws(() => f.controller.refresh(A), /closure changed/)
    f.map.loadedSectorRegion.width = 1
    f.scene.client.world = {}
    assert.throws(() => f.controller.refresh(A), /expired/)
    f.scene.client.world = f.world
    f.controller.dispose()
    assert.throws(() => f.controller.presentation(...A), /expired/)
  } finally {
    f.dispose()
  }
})
test('loaded grids join every source slot and resource; replaced or missing cells fail before drawing', async () => {
  const f = await fixture()
  try {
    const grid = Array.from({ length: 16 }, (_, y) =>
      Array.from({ length: 16 }, (_, x) => structuredClone(f.input.converted.roofs[x]![y])),
    )
    const sector = { id: '2x4', x: 2, y: 4, roofs: grid }
    f.controller.assertSector(sector)
    grid[5]![5]!.resource.resource = 'unproved.art'
    assert.throws(() => f.controller.assertSector(sector), /differs from source/)
    grid[5]![5] = null
    assert.throws(() => f.controller.assertSector(sector), /record missing/)
  } finally {
    f.dispose()
  }
})
test('RoofLayer consumes captured FILL, source-ground coverage and stationary fade transitions without source mutation', async () => {
  const f = await fixture(),
    layer = new api.RoofLayer(f.scene, f.map, f.content),
    calls: any[] = []
  const roof = f.input.converted.roofs[5]![5]!,
    sprite = {
      iso: { visible: true },
      roofOcclusionPresentation: null as any,
      setRoofOcclusion(plan: any) {
        this.roofOcclusionPresentation = plan
        calls.push(plan)
      },
    }
  layer.cells.set('37,69', { roof, sprite, x: 37, y: 69 })
  const ground = { outdoor: true, location: new api.Location([147, 275]), sprite: { iso: { visible: true } } }
  layer.ground.push(ground)
  try {
    layer.updateVisibility(new api.Location(B))
    assert.equal(ground.sprite.iso.visible, false, 'raw indoor wins over converted outdoor hint')
    layer.setWallOcclusionFades([A])
    layer.updateVisibility(new api.Location(B))
    assert.equal(ground.sprite.iso.visible, true)
    assert.equal(calls.at(-1).fade, true)
    layer.setWallOcclusionFades([])
    layer.updateVisibility(new api.Location(B))
    assert.equal(ground.sprite.iso.visible, false)
    layer.refreshPosition(new api.Location(A))
    layer.updateVisibility(new api.Location(B))
    assert.equal(sprite.iso.visible, false)
    assert.equal(layer.snapshot().fillCount, 1)
    assert.equal(layer.isInteriorVisible(new api.Location([147, 275])), true)
    for (const invalid of [
      [1.5, 2],
      [-1, 2],
      [NaN, 2],
    ])
      assert.throws(() => layer.refreshPosition(invalid), /Invalid captured/)
    assert.deepEqual([roof.fill, roof.fade, roof.rawId], [false, false, FULL])
    layer.dispose()
    assert.equal(sprite.roofOcclusionPresentation, null)
    assert.throws(() => layer.trackEntity({ id: 'late' }, sprite), /disposed/)
  } finally {
    layer.dispose()
    f.dispose()
  }
})
test('accelerated endpoint normalization collapses full roof corners and preserves unsigned top-clip quirk', () => {
  const full = api.nativeRoofOcclusionEndpoints({ width: 64, height: 32, corners: [32, 144, 240, 32] })
  assert.deepEqual(
    full.corners.map((value: number) => Math.round(value * 255)),
    [32, 142, 142, 32],
  )
  const clipped = api.nativeRoofOcclusionEndpoints({
    width: 64,
    height: 32,
    clipX: 8,
    clipY: 2,
    clipWidth: 40,
    clipHeight: 10,
    corners: [240, 144, 32, 144],
  })
  // Independent uint32+float32 operation oracle; conventional bilinear inputs
  // would yield small positive values, rather than these wrapped bytes.
  const vl = Math.fround(4294967200 / 32),
    vr = Math.fround(4294967184 / 32),
    l = 240 + 2 * vl,
    r = Math.fround(144 + 2 * vr)
  const expected = [Math.trunc(l + (8 * (r - l)) / 64) & 255, Math.trunc(l + (47 * (r - l)) / 64) & 255]
  assert.deepEqual(
    clipped.corners.map((value: number) => Math.round(value * 255)),
    [expected[0], expected[1], expected[1], expected[0]],
  )
  const differentHeight = api.nativeRoofOcclusionEndpoints({
    width: 64,
    height: 32,
    clipX: 8,
    clipY: 2,
    clipWidth: 40,
    clipHeight: 29,
    corners: [240, 144, 32, 144],
  })
  assert.deepEqual(differentHeight.corners, clipped.corners)
})
test('real Sprite preserves source, picking and filter ownership; unsupported transforms retain baseline', async () => {
  const source = new api.PIXI.TextureSource({ width: 64, height: 32 }),
    prefix = 'Original/owned/roof/0/North'
  const sheet = new api.Spritesheet(source, {
    frames: { [`${prefix}/0`]: { frame: { x: 0, y: 0, w: 64, h: 32 }, center: { x: 9, y: 12 }, trimmed: false } },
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
    other = new api.PIXI.Filter(),
    previous = globalThis.AGate
  globalThis.AGate = { getDataPath: (value: string) => value } as NonNullable<typeof globalThis.AGate>
  try {
    sprite.setData({ type: 'Roof' })
    await sprite.load({
      type: 'Roof',
      rawId: FULL,
      artIdentityVersion: 1,
      resourcePath: 'Original/owned/roof',
      stage: 'North',
      frame: 0,
      palette: 0,
    })
    sprite.addToScene(group, 40, 80)
    sprite.setFilter(other)
    const texture = sprite.iso.texture,
      pose = [sprite.iso.x, sprite.iso.y, sprite.iso.anchor.x, sprite.iso.anchor.y, sprite.iso.zIndex]
    sprite.setRoofOcclusion({ aid: (FULL | 0x1000) >>> 0, corners: [32, 144, 240, 32] })
    assert.equal(sprite.roofOcclusionPresentation.supported, true)
    assert.deepEqual(sprite.iso.inlineOcclusion, { kind: 'roof', corners: [32, 144, 240, 32] })
    assert.equal(sprite.iso.filters.length, 1)
    assert.equal(sprite.iso.filters[0] === other, true)
    for (const mutate of [
      () => {
        group.rotation = Math.PI
      },
      () => {
        group.rotation = 0
        group.scale.y = -1
      },
    ]) {
      mutate()
      sprite.refreshRoofOcclusionPresentation()
      assert.equal(sprite.roofOcclusionPresentation.reason, 'transform')
      assert.equal(sprite.iso.inlineOcclusion, null)
      assert.equal(sprite.iso.filters.length, 1)
    }
    group.scale.y = 1
    group.rotation = 0
    sprite.refreshRoofOcclusionPresentation()
    assert.deepEqual(sprite.iso.inlineOcclusion, { kind: 'roof', corners: [32, 144, 240, 32] })
    assert.equal(sprite.iso.filters[0] === other, true)
    sprite.iso.alpha = 0.5
    sprite.refreshRoofOcclusionPresentation()
    assert.equal(sprite.roofOcclusionPresentation.reason, 'constant-alpha')
    assert.equal(sprite.iso.inlineOcclusion, null)
    sprite.iso.alpha = 1
    sprite.setRoofOcclusion(null)
    assert.equal(sprite.iso.inlineOcclusion, null)
    assert.equal(sprite.iso.filters.length, 1)
    assert.equal(sprite.iso.filters[0] === other, true)
    assert.equal(sprite.iso.texture === texture, true)
    assert.deepEqual([sprite.iso.x, sprite.iso.y, sprite.iso.anchor.x, sprite.iso.anchor.y, sprite.iso.zIndex], pose)
    assert.equal(sprite.iso.eventMode, 'static')
    sprite.iso.destroy()
    assert.equal(source.destroyed, false)
    assert.equal(texture.destroyed, false)
  } finally {
    if (!sprite.iso.destroyed) sprite.iso.destroy()
    other.destroy()
    group.destroy()
    for (const [key, texture] of Object.entries(sheet.textures) as [string, any][]) {
      api.PIXI.Cache.remove(key)
      texture.destroy()
    }
    source.destroy()
    if (previous === undefined) Reflect.deleteProperty(globalThis, 'AGate')
    else globalThis.AGate = previous
  }
})
