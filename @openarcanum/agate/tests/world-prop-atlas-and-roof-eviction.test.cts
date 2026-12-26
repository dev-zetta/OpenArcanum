// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const { before, test } = require('node:test') as typeof import('node:test')

let api: any

before(async () => {
  const root = path.resolve(__dirname, '../../..')
  const { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `
        export {
          WorldPropAtlasPacker,
          classifyWorldAtlasCategory,
        } from './@openarcanum/asset-converter/lib/src/art/WorldTextureAtlas.cts';
        export {
          decodePngToRgba,
        } from './@openarcanum/asset-converter/lib/src/art/GroundTileMegaAtlas.cts';
        export {
          tryLoadUnifiedWorldAtlasClip,
          invalidateWorldPropAtlasOverride,
          clearWorldPropAtlasOverrides,
        } from './@openarcanum/agate/src/client/WorldPropAtlasRuntime';
        export { default as AssetLoader } from './@openarcanum/agate/src/shared/assets/AssetLoader';
        export { default as Sprite } from './@openarcanum/agate/src/client/Sprite';
        export { default as RoofLayer } from './@openarcanum/agate/src/client/RoofLayer';
        export { default as Scene } from './@openarcanum/agate/src/client/Scene';
        export { default as GameMap } from './@openarcanum/agate/src/client/Map';
        export { default as Sector } from './@openarcanum/agate/src/shared/map/Sector';
        export { default as Isometric } from './@openarcanum/agate/src/client/isometric/Isometric';
        export { default as PIXI } from './@openarcanum/agate/src/client/libs/PIXI';
      `,
      resolveDir: root,
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(path.join(__dirname, 'world-prop-atlas.bundle.cjs'), module)
  compiled.filename = path.join(__dirname, 'world-prop-atlas.bundle.cjs')
  compiled.paths = (Module as any)._nodeModulePaths(root)
  ;(compiled as any)._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})

test('WorldPropAtlasPacker + WorldPropAtlasRuntime resolve Wall, Portal, Roof, and Scenery on shared 2048x2048 pages and honor WorldEd overrides', async () => {
  const previous = (globalThis as any).AGate
  ;(globalThis as any).AGate = { getDataPath: (v: string) => v }

  const packer = new api.WorldPropAtlasPacker({ maxPageDimension: 2048 })
  const wallPixels = new Uint8Array(78 * 100 * 4).fill(200)
  const portalPixels = new Uint8Array(70 * 92 * 4).fill(180)
  const roofPixels = new Uint8Array(224 * 143 * 4).fill(160)

  packer.addClip({
    resourcePath: 'Original/wall/BB1Hotspot',
    category: 'wall',
    meta: {
      frameRate: 8,
      triggerFrame: 0,
      animated: false,
      sourceFlags: 1,
      stageCount: 1,
      paletteSlots: [0, 1],
      paletteFallback: 'zero',
    },
    stages: [
      {
        paletteSlot: 0,
        direction: 'North',
        sheetWidth: 78,
        sheetHeight: 100,
        sheetRgba: wallPixels,
        frames: [{ index: 0, x: 0, y: 0, w: 78, h: 100, cx: 31, cy: 86, dx: 0, dy: 0 }],
      },
      {
        paletteSlot: 1,
        direction: 'North',
        sheetWidth: 78,
        sheetHeight: 100,
        sheetRgba: wallPixels,
        frames: [{ index: 0, x: 0, y: 0, w: 78, h: 100, cx: 31, cy: 86, dx: 0, dy: 0 }],
      },
    ],
  })

  packer.addClip({
    resourcePath: 'Original/portal/BB1Door',
    category: 'portal',
    meta: {
      frameRate: 8,
      triggerFrame: 1,
      animated: false,
      sourceFlags: 1,
      stageCount: 1,
      paletteSlots: [0],
      paletteFallback: 'zero',
    },
    stages: [
      {
        paletteSlot: 0,
        direction: 'North',
        sheetWidth: 70,
        sheetHeight: 92,
        sheetRgba: portalPixels,
        frames: [
          { index: 0, x: 0, y: 0, w: 35, h: 92, cx: 29, cy: 76, dx: 0, dy: 0 },
          { index: 1, x: 35, y: 0, w: 35, h: 92, cx: 10, cy: 76, dx: 0, dy: 0 },
        ],
      },
    ],
  })

  packer.addClip({
    resourcePath: 'Original/roof/BB1Roof',
    category: 'roof',
    meta: {
      frameRate: 8,
      triggerFrame: 0,
      animated: false,
      sourceFlags: 1,
      stageCount: 1,
      paletteSlots: [0, 2],
    },
    stages: [
      {
        paletteSlot: 0,
        direction: 'North',
        sheetWidth: 224,
        sheetHeight: 143,
        sheetRgba: roofPixels,
        frames: [{ index: 0, x: 0, y: 0, w: 224, h: 143, cx: -95, cy: 0, dx: 0, dy: 0 }],
      },
      {
        paletteSlot: 2,
        direction: 'North',
        sheetWidth: 224,
        sheetHeight: 143,
        sheetRgba: roofPixels,
        frames: [{ index: 0, x: 0, y: 0, w: 224, h: 143, cx: -95, cy: 0, dx: 0, dy: 0 }],
      },
    ],
  })

  const built = packer.finalize()
  assert.equal(built.index.totalClips, 3)
  assert.equal(built.index.totalPages, 3, 'one shared page per category')
  assert.equal(
    built.index.deduplicatedFrames,
    3,
    'identical wall palette 1, portal frame 1, and roof palette 2 frames deduplicated on shared pages',
  )

  const fileMap = new Map<string, Uint8Array>()
  for (const f of built.files) fileMap.set(f.virtualPath, f.data)

  const loader = new api.AssetLoader({ basePath: '' })
  loader.loadJsonFile = async (relPath: string) => {
    if (relPath === 'Gfx/WorldAtlas/Index.json') return built.index
    return null
  }
  let pageImageLoads = 0
  loader.createAndLoadImage = async (relPath: string) => {
    pageImageLoads++
    const bytes = fileMap.get(relPath)
    assert.ok(bytes, `Expected generated page at ${relPath}`)
    const dec = api.decodePngToRgba(bytes)
    return { width: dec.width, height: dec.height }
  }

  const fakeScene = {
    assetLoader: loader,
    loadAsset: (key: string, type: string, options: any, target?: any) =>
      loader.loadAsset({ key, type, ...options }, target),
    isometric: new api.Isometric({ camera: { width: 800, height: 600 } }),
    addSprite(spr: any, parent: any, x: number, y: number, z: number, off: { x: number; y: number }) {
      spr.addToScene(parent, x, y, z, off)
    },
  }
  const target = new api.PIXI.Container()

  try {
    // 1. Load Wall with rawId rotation 0 + flipped=true -> verify exact Troika hotspot mirror compensation
    const wallSpriteA = new api.Sprite(fakeScene)
    const wallSpriteB = new api.Sprite(fakeScene)
    const rawIdWall = ((1 << 28) | (0 << 11) | 1) >>> 0
    await wallSpriteA.load({
      type: 'Wall',
      artIdentityVersion: 1,
      resourcePath: 'Original/wall/BB1Hotspot',
      rawId: rawIdWall,
      palette: 0,
      stage: 'North',
      flipped: true,
    })
    await wallSpriteB.load({
      type: 'Wall',
      artIdentityVersion: 1,
      resourcePath: 'Original/wall/BB1Hotspot',
      rawId: rawIdWall,
      palette: 1,
      stage: 'North',
      flipped: true,
    })
    assert.equal(pageImageLoads, 1, 'both wall palettes share the same Wall_Page0.png TextureSource')
    assert.equal(wallSpriteA.iso.texture.source, wallSpriteB.iso.texture.source)
    wallSpriteA.addToScene(target, 100, 200, 0, { x: 5, y: 7 })
    const sourceHotX = 31 - 40
    const originalHotX = 78 - sourceHotX - 2
    // Isometric projector maps (x=100, y=200, z=0) -> screenX = 100 - 200 = -100; plus offset.x=5 -> -95
    assert.equal(wallSpriteA.iso.getBounds().minX, -95 - originalHotX)

    // 2. Load Portal and toggle open/closed state via setPortalState
    const portalSprite = new api.Sprite(fakeScene)
    await portalSprite.load({
      type: 'Portal',
      artIdentityVersion: 1,
      resourcePath: 'Original/portal/BB1Door',
      rawId: (3 << 28) >>> 0,
      palette: 0,
      stage: 'North',
    })
    assert.equal(portalSprite.frame, 0)
    portalSprite.setPortalState(1)
    assert.equal(portalSprite.frame, 1)

    // 3. Load Roof with palette 2, and ensure undeclared palette 1 rejects identically to loose Meta.json
    const roofSprite = new api.Sprite(fakeScene)
    await roofSprite.load({
      type: 'Roof',
      artIdentityVersion: 1,
      resourcePath: 'Original/roof/BB1Roof',
      palette: 2,
      stage: 'North',
    })
    assert.equal(roofSprite.variant, 2)
    await assert.rejects(
      roofSprite.load({
        type: 'Roof',
        artIdentityVersion: 1,
        resourcePath: 'Original/roof/BB1Roof',
        palette: 1,
        stage: 'North',
      }),
      /absent from paletteSlots/,
    )

    // 4. WorldEd mod override invalidation evicts cached atlas clip and falls back to loose Meta.json/Stage.json
    let looseMetaLoads = 0
    const origLoadJson = loader.loadJsonFile
    loader.loadJsonFile = async (p: string) => {
      if (p === 'Gfx/2D/Original/wall/BB1Hotspot/Meta.json') {
        looseMetaLoads++
        return {
          frameRate: 8,
          triggerFrame: 0,
          animated: false,
          imageExtension: 'png',
          sourceFlags: 1,
          stageCount: 1,
          paletteSlots: [0],
        }
      }
      if (p === 'Gfx/2D/Original/wall/BB1Hotspot/0/North/Stage.json') {
        return {
          frames: {
            'Original/wall/BB1Hotspot/0/North/0': {
              frame: { x: 0, y: 0, w: 32, h: 48 },
              center: { x: 11, y: 27 },
              delta: { x: 0, y: 0 },
              sourceSize: { w: 32, h: 48 },
              trimmed: false,
              rotated: false,
            },
          },
          meta: { image: 'Sprite.png', size: { w: 32, h: 48 }, scale: '1' },
        }
      }
      return origLoadJson(p)
    }
    loader.findDirs = async () => ['North']
    const origLoadImg = loader.createAndLoadImage
    loader.createAndLoadImage = async (p: string) => {
      if (p === 'Gfx/2D/Original/wall/BB1Hotspot/0/North/Sprite.png') {
        return { width: 32, height: 48 }
      }
      return origLoadImg(p)
    }

    api.invalidateWorldPropAtlasOverride('Original/wall/BB1Hotspot', loader)
    const bypassed = api.tryLoadUnifiedWorldAtlasClip(
      loader,
      'Original/wall/BB1Hotspot',
      { type: 'Wall', artIdentityVersion: 1, resourcePath: 'Original/wall/BB1Hotspot', palette: 0 },
      true,
      false,
    )
    assert.equal(bypassed, null)

    const moddedWallSprite = new api.Sprite(fakeScene)
    await moddedWallSprite.load({
      type: 'Wall',
      artIdentityVersion: 1,
      resourcePath: 'Original/wall/BB1Hotspot',
      palette: 0,
      rawId: rawIdWall,
    })
    assert.equal(looseMetaLoads, 1, 'Sprite.load must reload loose override rather than stale cached atlas Spritesheet')
    assert.notEqual(
      moddedWallSprite.iso.texture.source,
      wallSpriteB.iso.texture.source,
      'Mod-overridden wall must not alias the shared WorldAtlas page TextureSource',
    )
    moddedWallSprite.iso.destroy()

    // 5. Trimmed frame packing preserves exact hotspot relative to cropped bounds
    const trimPacker = new api.WorldPropAtlasPacker({ maxPageDimension: 512 })
    trimPacker.addClip({
      resourcePath: 'Original/scenery/TrimmedSign',
      category: 'scenery',
      meta: { frameRate: 8, animated: false, sourceFlags: 1, stageCount: 1, paletteSlots: [0] },
      stages: [
        {
          paletteSlot: 0,
          direction: 'North',
          sheetWidth: 20,
          sheetHeight: 24,
          sheetRgba: new Uint8Array(20 * 24 * 4).fill(200),
          frames: [
            {
              index: 0,
              x: 0,
              y: 0,
              w: 20,
              h: 24,
              cx: 22,
              cy: 26,
              dx: 0,
              dy: 0,
              trimX: 10,
              trimY: 8,
              origW: 40,
              origH: 40,
            },
          ],
        },
      ],
    })
    const trimBuilt = trimPacker.finalize()
    const trimFlat = trimBuilt.index.clips['Original/scenery/TrimmedSign']!.variants['0']!.North!
    assert.equal(trimFlat[3], 20)
    assert.equal(trimFlat[4], 24)
    assert.equal(trimFlat[5], 12, 'cx must shift by -trimX relative to cropped rect')
    assert.equal(trimFlat[6], 18, 'cy must shift by -trimY relative to cropped rect')

    wallSpriteA.iso.destroy()
    wallSpriteB.iso.destroy()
    portalSprite.iso.destroy()
    roofSprite.iso.destroy()
  } finally {
    api.clearWorldPropAtlasOverrides()
    target.destroy({ children: true })
    if (previous === undefined) delete (globalThis as any).AGate
    else (globalThis as any).AGate = previous
  }
})

test('RoofLayer.evictSector removes off-window overland roof sprites and tracked objects and restores cleanly on re-entry', async () => {
  const previous = (globalThis as any).AGate
  ;(globalThis as any).AGate = { getDataPath: (v: string) => v }

  const packer = new api.WorldPropAtlasPacker({ maxPageDimension: 2048 })
  packer.addClip({
    resourcePath: 'Original/roof/TestTownRoof',
    category: 'roof',
    meta: {
      frameRate: 8,
      triggerFrame: 0,
      animated: false,
      sourceFlags: 1,
      stageCount: 1,
      paletteSlots: [0],
    },
    stages: [
      {
        paletteSlot: 0,
        direction: 'North',
        sheetWidth: 64,
        sheetHeight: 64,
        sheetRgba: new Uint8Array(64 * 64 * 4).fill(255),
        frames: [{ index: 0, x: 0, y: 0, w: 64, h: 64, cx: 0, cy: 0, dx: 0, dy: 0 }],
      },
    ],
  })
  const built = packer.finalize()
  const fileMap = new Map<string, Uint8Array>()
  for (const f of built.files) fileMap.set(f.virtualPath, f.data)

  const loader = new api.AssetLoader({ basePath: '' })
  loader.loadJsonFile = async (p: string) => (p === 'Gfx/WorldAtlas/Index.json' ? built.index : null)
  loader.createAndLoadImage = async (p: string) => {
    const dec = api.decodePngToRgba(fileMap.get(p)!)
    return { width: dec.width, height: dec.height }
  }

  const rootGroup = new api.PIXI.Container()
  const fakeScene: any = {
    assetLoader: loader,
    isometric: new api.Isometric({ camera: { width: 800, height: 600 } }),
    newGroup(parent?: any) {
      const c = new api.PIXI.Container()
      c.sortableChildren = true
      ;(parent ?? rootGroup).addChild(c)
      return c
    },
    addSprite(spr: any, parent: any, x: number, y: number, z: number, off: { x: number; y: number }) {
      spr.addToScene(parent, x, y, z, off)
    },
    getSectorFloorMesh: () => null,
  }
  const map = new api.GameMap({ gameEngine: {} }, 'StreamedOverland')
  map.width = 32
  map.height = 32
  map.rootGroup = rootGroup

  const roofLayer = new api.RoofLayer(fakeScene, map, null)
  const makeSector = (sx: number, sy: number, entityId: string) => {
    const s: any = new api.Sector(map)
    s.x = sx
    s.y = sy
    s.id = `${sx}x${sy}`
    s.roofs = Array.from({ length: 16 }, () => Array.from({ length: 16 }, () => null))
    s.roofs[2][3] = {
      piece: 8,
      resource: {
        type: 'Roof',
        artIdentityVersion: 1,
        resourcePath: 'Original/roof/TestTownRoof',
        palette: 0,
        stage: 'North',
        frame: 0,
      },
    }
    s.roofs[2][4] = {
      piece: 8,
      resource: {
        type: 'Roof',
        artIdentityVersion: 1,
        resourcePath: 'Original/roof/TestTownRoof',
        palette: 0,
        stage: 'North',
        frame: 0,
      },
    }
    const ent = {
      id: entityId,
      map,
      ground: true,
      base: { location: { x: sx * 64 + 10, y: sy * 64 + 10 }, flags: { has: () => false } },
    }
    const spr = new api.Sprite(fakeScene)
    s.entities = new Map([[entityId, ent]])
    return { sector: s, ent, spr }
  }

  const secA = makeSector(5, 5, 'shrouded-npc-1')
  const secB = makeSector(20, 20, 'tarant-npc-1')
  const follower = {
    id: 'virgil-follower',
    map,
    ground: true,
    base: { location: { x: 20 * 64 + 12, y: 20 * 64 + 12 }, flags: { has: () => false } },
  }
  const followerSpr = new api.Sprite(fakeScene)
  // Simulate a stale entity map entry in secA after Virgil walked/teleported to secB (20, 20)
  secA.sector.entities.set(follower.id, follower)

  try {
    await roofLayer.addSector(secA.sector)
    roofLayer.trackEntity(secA.ent as any, secA.spr)
    roofLayer.trackEntity(follower as any, followerSpr)
    await roofLayer.addSector(secB.sector)
    roofLayer.trackEntity(secB.ent as any, secB.spr)

    assert.equal(roofLayer.cells.size, 4)
    assert.equal(roofLayer.container.children.length, 4)
    assert.equal(roofLayer.objects.size, 3)

    // Evict Shrouded Hills sector when travelling to Tarant
    const evicted = roofLayer.evictSector(secA.sector)
    assert.equal(evicted, true)
    assert.equal(roofLayer.hasLoadedSector(secA.sector), false)
    assert.equal(roofLayer.hasLoadedSector(secB.sector), true)
    assert.equal(roofLayer.cells.size, 2, 'off-window roof cells removed')
    assert.equal(roofLayer.container.children.length, 2, 'off-window roof IsoSprites destroyed from scene graph')
    assert.equal(roofLayer.objects.size, 2, 'off-window NPC removed while follower in active sector is preserved')
    assert.equal(roofLayer.objects.has('virgil-follower'), true)

    // Re-enter Shrouded Hills sector cleanly
    await roofLayer.addSector(secA.sector)
    roofLayer.trackEntity(secA.ent as any, secA.spr)
    assert.equal(roofLayer.hasLoadedSector(secA.sector), true)
    assert.equal(roofLayer.cells.size, 4)
    assert.equal(roofLayer.container.children.length, 4)
    assert.equal(roofLayer.objects.size, 3)
  } finally {
    followerSpr.iso.destroy()
    secA.spr.iso.destroy()
    secB.spr.iso.destroy()
    roofLayer.dispose()
    rootGroup.destroy({ children: true })
    if (previous === undefined) delete (globalThis as any).AGate
    else (globalThis as any).AGate = previous
  }
})
