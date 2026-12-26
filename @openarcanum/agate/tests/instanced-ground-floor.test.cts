// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const fs = require('node:fs') as typeof import('node:fs')
const os = require('node:os') as typeof import('node:os')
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
          GroundFacadeSheetPacker,
          buildGroundTileMegaAtlas,
          decodePngToRgba,
          encodeRgbaPng,
          GROUND_ATLAS_CELL_W,
          GROUND_ATLAS_CELL_H,
        } from './@openarcanum/asset-converter/lib/src/art/GroundTileMegaAtlas.cts';
        export {
          RuntimeFlatBufferCache,
          SectorFlatBufferView,
          FB_CACHE_SCHEMA_VERSION,
        } from './@openarcanum/agate/src/shared/cache/RuntimeFlatBufferCache';
        export {
          GroundTileAtlasManager,
          SectorFloorMesh,
          TILE_FLAG_OUTDOOR,
          TILE_FLAG_FLIPPED,
          TILE_FLAG_HIDDEN_ROOF,
          TILE_FLAG_ABSENT,
          OVERFLOW_SHEET_BIT,
        } from './@openarcanum/agate/src/client/render/InstancedGroundFloor';
        export { default as Scene } from './@openarcanum/agate/src/client/Scene';
        export { default as GameMap } from './@openarcanum/agate/src/client/Map';
        export { default as Sector } from './@openarcanum/agate/src/shared/map/Sector';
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
  const compiled = new Module(path.join(__dirname, 'instanced-ground-floor.bundle.cjs'), module)
  compiled.filename = path.join(__dirname, 'instanced-ground-floor.bundle.cjs')
  compiled.paths = (Module as any)._nodeModulePaths(root)
  ;(compiled as any)._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})

test('GroundTileMegaAtlas packs 78x40 and 78x39 frames into isolated 80x42 cells with 1px transparent guard borders', () => {
  const tileA = new Uint8Array(78 * 40 * 4)
  for (let i = 0; i < 78 * 40; i++) {
    tileA[i * 4] = 120
    tileA[i * 4 + 1] = 180
    tileA[i * 4 + 2] = 60
    tileA[i * 4 + 3] = 255
  }
  const tileB = new Uint8Array(78 * 39 * 4)
  for (let i = 0; i < 78 * 39; i++) {
    tileB[i * 4] = 40
    tileB[i * 4 + 1] = 90
    tileB[i * 4 + 2] = 220
    tileB[i * 4 + 3] = 255
  }

  const decA = api.decodePngToRgba(api.encodeRgbaPng(78, 40, tileA))
  const decB = api.decodePngToRgba(api.encodeRgbaPng(78, 39, tileB))

  const built = api.buildGroundTileMegaAtlas([
    {
      resourcePath: 'Original/tile/ZebraGrass',
      width: decA.width,
      height: decA.height,
      rgba: decA.rgba,
    },
    {
      resourcePath: 'Original/tile/ElfBridge43',
      width: decB.width,
      height: decB.height,
      rgba: decB.rgba,
    },
  ])

  assert.equal(built.manifest.tileCount, 2)
  assert.equal(built.manifest.entries['Original/tile/ElfBridge43'], 0, 'sorted deterministically')
  assert.equal(built.manifest.entries['Original/tile/ZebraGrass'], 1)

  const decoded = api.decodePngToRgba(built.png)
  assert.equal(decoded.width, 4096)
  assert.equal(decoded.height, 1024)

  const pixelAlpha = (x: number, y: number) => decoded.rgba[(y * decoded.width + x) * 4 + 3]
  const pixelRgb = (x: number, y: number) => {
    const o = (y * decoded.width + x) * 4
    return [decoded.rgba[o], decoded.rgba[o + 1], decoded.rgba[o + 2]]
  }

  // Slot 0 (78x39): 1px transparent guard border at x=0, y=0, x=79, y=41 AND row 39 (atlas y=40) is transparent!
  assert.equal(pixelAlpha(0, 0), 0)
  assert.equal(pixelAlpha(1, 0), 0)
  assert.equal(pixelAlpha(0, 1), 0)
  assert.equal(pixelAlpha(79, 1), 0)
  assert.deepEqual(pixelRgb(1, 1), [40, 90, 220])
  assert.equal(pixelAlpha(1, 39), 255, '39th row (y=38 local -> y=39 atlas) is opaque')
  assert.equal(pixelAlpha(1, 40), 0, '40th row (y=39 local -> y=40 atlas) remains transparent for 78x39 frame')

  // Slot 1 (78x40) starts at x = 80: guard border at x=80 is transparent, interior at x=81..158, y=1..40 is opaque
  assert.equal(pixelAlpha(80, 1), 0)
  assert.deepEqual(pixelRgb(81, 40), [120, 180, 60])
  assert.equal(pixelAlpha(159, 40), 0)
})

test('OASC v2 SectorFlatBufferView preserves flipped, isFacade, isBlackYall, frame, palette, and zero-copy rawBytes', () => {
  const scratchDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oasc-v2-floor-'))
  try {
    const cache = new api.RuntimeFlatBufferCache({ cacheDirectory: scratchDir })
    const tiles = Array.from({ length: 64 }, () =>
      Array.from({ length: 64 }, () => ({
        type: 'Tile',
        resourcePath: 'Original/tile/GrsDrk',
        outdoor: true,
        blocked: false,
      })),
    )
    // Note: Sector.json stores tiles[tx][ty], which OASC transposes to runtime (tx, ty)
    tiles[3]![5] = {
      type: 'Tile',
      resourcePath: 'Original/tile/CblStn',
      outdoor: false,
      blocked: true,
      flipped: true,
      palette: 2,
    } as any
    tiles[10]![12] = {
      type: 'Facade',
      resourcePath: 'Original/facade/ZeppelinWreck',
      outdoor: true,
      blocked: false,
      flipped: true,
      frame: 47,
    } as any
    tiles[0]![0] = {
      type: 'Tile',
      resourcePath: 'Original/tile/BlkYll',
      outdoor: false,
      blocked: true,
      end: { category: 'BlackYall' },
    } as any

    const rawJson = Buffer.from(JSON.stringify({ tiles, roofs: [] }), 'utf8')
    const view = cache.loadSector(rawJson)
    assert.equal(api.FB_CACHE_SCHEMA_VERSION, 2)
    assert.equal(view.tileCount, 4096)

    // Re-wrap rawBytes across contextBridge simulation
    const rewrapped = new api.SectorFlatBufferView(new Uint8Array(view.rawBytes))
    const tCobble = rewrapped.readTile(3, 5)
    assert.deepEqual(tCobble, {
      blocked: true,
      outdoor: false,
      flipped: true,
      isFacade: false,
      isBlackYall: false,
      palette: 2,
      frame: 0,
      originalArtId: 0,
      resourcePath: 'Original/tile/CblStn',
    })

    const tFacade = rewrapped.readTile(10, 12)
    assert.equal(tFacade?.isFacade, true)
    assert.equal(tFacade?.frame, 47)
    assert.equal(tFacade?.flipped, true)

    const tVoid = rewrapped.readTile(0, 0)
    assert.equal(tVoid?.isBlackYall, true)
  } finally {
    fs.rmSync(scratchDir, { recursive: true, force: true })
  }
})

test('SectorFloorMesh packs exact Troika coordinates, masks roof-covered interiors, patches WorldEd tiles, and picks diamonds in O(1)', async () => {
  const manifest = {
    format: 'openarcanum-ground-atlas',
    version: 1,
    width: 4096,
    height: 1024,
    cols: 51,
    tileCount: 2,
    entries: {
      'Original/tile/GrsDrk': 7,
      'Original/tile/WoodFlr': 19,
    },
  }
  const fakePng = api.encodeRgbaPng(4, 4, new Uint8Array(4 * 4 * 4))
  const fakeAssetLoader = {
    async loadJsonFile(p: string) {
      if (p === 'Gfx/GroundAtlas/BaseTiles.json') return manifest
      if (p.endsWith('/Stage.json')) {
        return { frames: { 'Zeppelin/14': { frame: { x: 0, y: 0, w: 78, h: 40 } } } }
      }
      return null
    },
    async loadFile(p: string) {
      if (p === 'Gfx/GroundAtlas/BaseTiles.png' || p.endsWith('/Sprite.png')) return fakePng
      return null
    },
  }

  const map = new api.GameMap({ gameEngine: {} }, 'TestInstancedMap')
  map.width = 4
  map.height = 4
  const sector = new api.Sector(map)
  sector.x = 1
  sector.y = 2
  sector.id = '1x2'
  // Sector.tiles is indexed [ly][lx] via sector.getTile(lx, ly) -> this.tiles[y][x]
  sector.tiles = Array.from({ length: 64 }, (_, ly) =>
    Array.from({ length: 64 }, (_, lx) => ({
      type: 'Tile',
      resourcePath: ly === 5 && lx === 4 ? 'Original/tile/WoodFlr' : 'Original/tile/GrsDrk',
      outdoor: !(ly === 5 && lx === 4),
      flipped: ly === 2 && lx === 3,
      location: [64 + lx, 128 + ly],
    })),
  )
  // Add a Facade with flipped=true (must NOT set TILE_FLAG_FLIPPED on Facade!) and a BlackYall void tile
  sector.tiles[10][8] = {
    type: 'Facade',
    resourcePath: 'Original/facade/Zeppelin',
    frame: 14,
    outdoor: true,
    flipped: true,
    location: [64 + 8, 128 + 10],
  }
  sector.tiles[0][0] = {
    type: 'Tile',
    resourcePath: 'Original/tile/BlkYll',
    outdoor: false,
    end: { category: 'BlackYall' },
    location: [64, 128],
  }
  map.sectors.add(sector)

  const manager = new api.GroundTileAtlasManager(fakeAssetLoader)
  const tileGroup = new api.PIXI.Container()
  const floorMesh = await api.SectorFloorMesh.build(sector, manager, tileGroup)

  try {
    assert.equal(tileGroup.children.length, 1, 'entire 4,096-tile sector collapses to 1 container + 1 Mesh')
    const buf = floorMesh.mesh.geometry.attributes.iTile.buffer.data as Float32Array

    // Check BlackYall at (0, 0) -> marked absent
    assert.equal((buf[3]! | 0) & api.TILE_FLAG_ABSENT, api.TILE_FLAG_ABSENT)

    // Check flipped outdoor base tile at lx=3, ly=2 -> global gx=67, gy=130
    const idxFlip = (2 * 64 + 3) * 4
    assert.equal(buf[idxFlip], (67 - 130) * 40 - 39)
    assert.equal(buf[idxFlip + 1], (67 + 130) * 20 - 20)
    assert.equal(buf[idxFlip + 2], 7)
    assert.equal(buf[idxFlip + 3], api.TILE_FLAG_OUTDOOR | api.TILE_FLAG_FLIPPED)

    // Check Facade at lx=8, ly=10 -> allocated in uOverflowAtlas, flipped suppressed
    const idxFacade = (10 * 64 + 8) * 4
    assert.equal(buf[idxFacade + 2]! >= api.OVERFLOW_SHEET_BIT, true)
    assert.equal((buf[idxFacade + 3]! | 0) & api.TILE_FLAG_FLIPPED, 0, 'Facades must never horizontally flip')

    // Wire Scene.pickInstancedGroundTile & test O(1) isometric diamond hit-testing
    const scene = Object.create(api.Scene.prototype)
    Object.assign(scene, {
      client: { options: { regionalGroundAtlases: true } },
      activeMap: map,
      renderedFloorSectors: new WeakSet([sector]),
      sectorFloorMeshes: new WeakMap([[sector, floorMesh]]),
      groundAtlasManager: manager,
    })

    // Diamond center of indoor tile (lx=4, ly=5 -> gx=68, gy=133) is ((68-133)*40, (68+133)*20) = (-2600, 4020)
    const pickedBeforeRoof = scene.pickInstancedGroundTile(-2600 + 12, 4020 - 5)
    assert.equal(pickedBeforeRoof?.data?.data?.resourcePath, 'Original/tile/WoodFlr')

    // Cover indoor tile (68, 133) and outdoor tile (67, 130) with an active roof:
    // non-native mode hides ONLY indoor tiles (`!outdoor && covered`)
    const changed = floorMesh.updateRoofCoverage(
      false,
      (gx: number, gy: number) => gx >= 67 && gx <= 68 && gy >= 130 && gy <= 133,
    )
    assert.equal(changed, true)
    assert.equal(floorMesh.isLocalTileHiddenByRoof(4, 5), true, 'indoor tile under roof is hidden')
    assert.equal(floorMesh.isLocalTileHiddenByRoof(3, 2), false, 'outdoor tile remains visible')
    assert.equal(scene.pickInstancedGroundTile(-2600, 4020), null, 'roof-hidden interior floor cannot be clicked')

    // Peel roof away -> indoor tile becomes visible & clickable again
    floorMesh.updateRoofCoverage(false, () => false)
    assert.equal(floorMesh.isLocalTileHiddenByRoof(4, 5), false)
    assert.equal(scene.pickInstancedGroundTile(-2600, 4020)?.data?.data?.resourcePath, 'Original/tile/WoodFlr')

    // WorldEd Studio live tile paint updates GPU slot in place
    const patchedCount = await floorMesh.patchTiles([
      { lx: 4, ly: 5, resourcePath: 'Original/tile/GrsDrk', outdoor: true, flipped: false },
    ])
    assert.equal(patchedCount, 1)
    const idxIndoor = (5 * 64 + 4) * 4
    assert.equal(buf[idxIndoor + 2], 7)
    assert.equal(buf[idxIndoor + 3], api.TILE_FLAG_OUTDOOR)
  } finally {
    manager.dispose()
    tileGroup.destroy({ children: true })
  }
})

test('GroundFacadeSheetPacker v2 pre-bakes multi-frame Facades with cell deduplication and SectorFloorMesh.park() unpins overflow slots', async () => {
  const baseTile = new Uint8Array(78 * 40 * 4).fill(100)
  const facadeSheet = new Uint8Array(156 * 40 * 4)
  // Frame 0 and Frame 2 are byte-identical (deduplicated), Frame 1 is distinct
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 78; x++) {
      const o0 = (y * 156 + x) * 4
      facadeSheet[o0] = 200
      facadeSheet[o0 + 1] = 150
      facadeSheet[o0 + 2] = 90
      facadeSheet[o0 + 3] = 255
      const o1 = (y * 156 + (78 + x)) * 4
      facadeSheet[o1] = 80
      facadeSheet[o1 + 1] = 120
      facadeSheet[o1 + 2] = 210
      facadeSheet[o1 + 3] = 255
    }
  }

  const packer = new api.GroundFacadeSheetPacker()
  packer.addFacadeStageSheet('Original/facade/TarantCobble', 156, 40, facadeSheet, {
    frames: {
      'Original/facade/TarantCobble/0/North/0': { frame: { x: 0, y: 0, w: 78, h: 40 } },
      'Original/facade/TarantCobble/0/North/1': { frame: { x: 78, y: 0, w: 78, h: 40 } },
      'Original/facade/TarantCobble/0/North/2': { frame: { x: 0, y: 0, w: 78, h: 40 } },
    },
  })
  const packedFacades = packer.finalize()
  assert.equal(packedFacades.facadeCount, 1)
  assert.equal(packedFacades.totalFrames, 3)
  assert.equal(packedFacades.uniqueCells, 2, 'identical 78x40 cells deduplicate across frames')
  assert.equal(packedFacades.sheets.length, 1)

  const built = api.buildGroundTileMegaAtlas(
    [{ resourcePath: 'Original/tile/BaseCobble', width: 78, height: 40, rgba: baseTile }],
    packedFacades,
  )
  assert.equal(built.manifest.version, 2)
  assert.equal(built.manifest.facades['Original/facade/TarantCobble'][0], (1 << 16) | 0)
  assert.equal(built.manifest.facades['Original/facade/TarantCobble'][1], (1 << 16) | 1)
  assert.equal(built.manifest.facades['Original/facade/TarantCobble'][2], (1 << 16) | 0)

  let stageJsonReads = 0
  const fakePng = api.encodeRgbaPng(4, 4, new Uint8Array(4 * 4 * 4))
  const fakeLoader = {
    async loadJsonFile(p: string) {
      if (p === 'Gfx/GroundAtlas/BaseTiles.json') return built.manifest
      if (p.endsWith('/Stage.json')) {
        stageJsonReads++
        return { frames: { 'Custom/0': { frame: { x: 0, y: 0, w: 78, h: 40 } } } }
      }
      return null
    },
    async loadFile(p: string) {
      if (p === 'Gfx/GroundAtlas/BaseTiles.png') return built.png
      if (p === 'Gfx/GroundAtlas/FacadeTiles0.png') return packedFacades.sheets[0].png
      if (p.endsWith('/Sprite.png')) return fakePng
      return null
    },
  }

  const map = new api.GameMap({ gameEngine: {} }, 'TestTarantV2')
  map.width = 4
  map.height = 4
  const sector = new api.Sector(map)
  sector.x = 0
  sector.y = 0
  sector.id = '0x0'
  sector.tiles = Array.from({ length: 64 }, () =>
    Array.from({ length: 64 }, () => ({
      type: 'Facade',
      resourcePath: 'Original/facade/TarantCobble',
      frame: 1,
      outdoor: true,
    })),
  )
  // Include 1 custom WorldEd mod facade to verify park()/unpark() overflow slot lifecycle
  sector.tiles[0][1] = {
    type: 'Facade',
    resourcePath: 'Original/facade/CustomModRoad',
    frame: 0,
    outdoor: true,
  }

  const manager = new api.GroundTileAtlasManager(fakeLoader)
  const tileGroup = new api.PIXI.Container()
  const floorMesh = await api.SectorFloorMesh.build(sector, manager, tileGroup)
  try {
    const telemetryActive = manager.getTelemetry()
    assert.equal(telemetryActive.prebakedFacadeCount, 1)
    assert.equal(telemetryActive.loadedFacadeSheets, 1)
    assert.equal(telemetryActive.overflowUsedSlots, 1, 'retail Facade uses 0 overflow slots; only CustomModRoad uses 1')
    assert.equal(telemetryActive.overflowPinnedSlots, 1)
    assert.equal(stageJsonReads, 1, 'retail Facade never reads individual Stage.json')

    const buf = floorMesh.mesh.geometry.attributes.iTile.buffer.data as Float32Array
    assert.equal(buf[0 * 4 + 2], (1 << 16) | 1, 'retail Facade resolves directly to sheetId=1 slot=1')
    assert.equal(buf[1 * 4 + 2] >= api.OVERFLOW_SHEET_BIT, true, 'custom mod Facade uses uOverflowAtlas')

    // Parking the sector unpins its overflow slot and removes it from active telemetry
    floorMesh.park()
    const telemetryParked = manager.getTelemetry()
    assert.equal(telemetryParked.overflowPinnedSlots, 0)
    assert.equal(telemetryParked.activeSectorMeshes, 0)

    // Unparking restores active telemetry and re-pins custom overflow slot
    await floorMesh.unpark()
    const telemetryRestored = manager.getTelemetry()
    assert.equal(telemetryRestored.overflowPinnedSlots, 1)
    assert.equal(telemetryRestored.activeSectorMeshes, 1)
  } finally {
    manager.dispose()
    tileGroup.destroy({ children: true })
  }
})
