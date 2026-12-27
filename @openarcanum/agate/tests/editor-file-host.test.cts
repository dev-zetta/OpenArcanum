// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')

const repoRoot = path.resolve(__dirname, '../../..')
const scratchRoot = path.join(repoRoot, 'local-tmp')
fs.mkdirSync(scratchRoot, { recursive: true })

const { EditorFileHost, MainAssetHost, OamodArchiveReader } = require(
  path.join(repoRoot, '@openarcanum/agate/dist/host-services.cjs'),
) as typeof import('@openarcanum/agate/host-services')

function makeTempRoot(): string {
  return fs.mkdtempSync(path.join(scratchRoot, 'editor-host-'))
}

test('EditorFileHost enforces confinement and idempotent atomic JSON writes', async () => {
  const root = makeTempRoot()
  const assetHost = new MainAssetHost(root, { enableWorkerPool: false })
  const host = new EditorFileHost(root, assetHost)
  try {
    await assert.rejects(() => host.writeJsonAtomic('../escape.json', { bad: true }), /traversal/i)
    await assert.rejects(() => host.writeJsonAtomic('/etc/passwd', { bad: true }), /relative/i)
    await assert.rejects(() => host.writeJsonAtomic('archives/arcanum-core.oamod', {}), /forbidden/i)
    await assert.rejects(() => host.writeJsonAtomic('.fbcache/x.fb', {}), /forbidden/i)

    const first = await host.writeJsonAtomic('TestMap/Map.json', { width: 1, height: 1 })
    assert.equal(first.written, true)
    assert.equal(first.path, 'TestMap/Map.json')

    // Second write with identical content must skip disk write (zero SSD write amplification)
    const second = await host.writeJsonAtomic('TestMap/Map.json', { width: 1, height: 1 })
    assert.equal(second.written, false)
    assert.equal(second.sha256, first.sha256)

    const readBack = await host.readJson<{ width: number; height: number }>('TestMap/Map.json')
    assert.deepEqual(readBack, { width: 1, height: 1 })

    const del = await host.deleteLooseFile('TestMap/Map.json')
    assert.equal(del.deleted, true)
    assert.equal(await host.readJson('TestMap/Map.json'), null)
  } finally {
    assetHost.dispose()
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('EditorFileHost creates maps and exports valid .oamod archives', async () => {
  const root = makeTempRoot()
  const assetHost = new MainAssetHost(root, { enableWorkerPool: false })
  const host = new EditorFileHost(root, assetHost)
  try {
    const created = await host.createMap({ mapId: 'Workshop Test', width: 2, height: 1 })
    assert.equal(created.mapId, 'Workshop Test')
    assert.equal(created.sectorsWritten, 2)

    const maps = await host.listMaps()
    assert.ok(maps.includes('Workshop Test'))

    const sector = await host.readJson<{ tiles: unknown[][]; roofs: unknown[][]; lights: unknown[] }>(
      'Workshop Test/Sector/1/0/Sector.json',
    )
    assert.ok(sector)
    assert.equal(sector.tiles.length, 64)
    assert.equal(sector.tiles[0]!.length, 64)
    assert.equal(sector.roofs.length, 16)

    const exported = await host.exportOamod('workshop-patch', { compression: 'zstd' })
    assert.ok(fs.existsSync(exported.outPath))
    assert.ok(exported.entryCount >= 4)

    const reader = OamodArchiveReader.openSync(exported.outPath)
    try {
      assert.equal(reader.has('module.json'), true)
      assert.equal(reader.has('Workshop Test/Map.json'), true)
      assert.equal(reader.has('Workshop Test/Sector/0/0/Sector.json'), true)
    } finally {
      reader.close()
    }
  } finally {
    assetHost.dispose()
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('EditorFileHost.listCatalog resolves human-readable tile/roof/prototype names, biomes, and cropped sprite thumbnail URLs', async () => {
  const root = makeTempRoot()
  const assetHost = new MainAssetHost(root, { enableWorkerPool: false })
  const host = new EditorFileHost(root, assetHost)
  try {
    await host.writeJsonAtomic('rules/Description.json', {
      '6029': 'Dagger',
      '4006': 'Big Tree',
    })
    await host.writeJsonAtomic('Gfx/2D/Original/tile/CF1bse0a/Meta.json', { frames: 1 })
    await host.writeJsonAtomic('Gfx/2D/Original/facade/BatesHouse-01/Meta.json', { frames: 1 })
    await host.writeJsonAtomic('Gfx/2D/Original/roof/BB1/Meta.json', { frames: 13 })
    await host.writeJsonAtomic('Gfx/2D/Original/roof/BB1/0/North/Stage.json', {
      frames: {
        'Original/roof/BB1/0/North/0': { frame: { x: 2201, y: 0, w: 224, h: 143 } },
        'Original/roof/BB1/0/North/8': { frame: { x: 1276, y: 0, w: 318, h: 160 } },
      },
      meta: { size: { w: 2680, h: 160 } },
    })
    await host.writeJsonAtomic('Prototypes/Weapon/6049.json', {
      Base: { type: 'Weapon', prototype: 6049, descIndex: 6029 },
      Visual: { classes: { current: { resourcePath: 'Original/item/g_dagger00' } } },
    })

    const tiles = await host.listCatalog('tiles', '', 50)
    assert.equal(tiles.length, 2)
    const caveTile = tiles.find(t => t.code === 'CF1bse0a')
    assert.ok(caveTile)
    assert.equal(caveTile.name, 'Cave Floor 1 · Base A')
    assert.equal(caveTile.biome, 'stone')
    assert.equal(caveTile.thumbnailUrl, 'asset://Gfx/2D/Original/tile/CF1bse0a/0/North/Sprite.png')

    const facadeTile = tiles.find(t => t.code === 'BatesHouse-01')
    assert.ok(facadeTile)
    assert.equal(facadeTile.name, 'Bates House 01')
    assert.equal(facadeTile.biome, 'facade')

    const roofs = await host.listCatalog('roofs', '', 20)
    assert.equal(roofs.length, 1)
    assert.equal(roofs[0]!.name, 'Brick Building Slate Roof')
    assert.equal(roofs[0]!.thumbnailUrl, 'asset://Gfx/2D/Original/roof/BB1/0/North/Sprite.png')
    assert.equal(roofs[0]!.thumbnailViewBox, 'xywh(1276px 0px 318px 160px)')

    const items = await host.listCatalog('items', 'dagger', 20)
    assert.equal(items.length, 1)
    assert.equal(items[0]!.name, 'Dagger')
    assert.equal(items[0]!.code, '#6049')
    assert.equal(items[0]!.resourcePath, 'Original/item/g_dagger00')
    assert.equal(items[0]!.thumbnailUrl, 'asset://Gfx/2D/Original/item/g_dagger00/0/North/Sprite.png')

    // Strict biome:<id> filter excludes Facade Named "StoneHouse" when filtering biome:stone
    await host.writeJsonAtomic('Gfx/2D/Original/facade/StoneHouse-01/Meta.json', { frames: 1 })
    await host.writeJsonAtomic('Gfx/2D/Custom/tile/clockwork_floor/Meta.json', { frames: 1 })
    const stoneOnly = await host.listCatalog('tiles', 'biome:stone', 10)
    assert.equal(
      stoneOnly.every(t => t.biome === 'stone'),
      true,
    )
    assert.equal(stoneOnly[0]!.code, 'clockwork_floor')

    // Unsafe resourcePath traversal and out-of-bounds/float Stage.json rects are rejected cleanly
    await host.writeJsonAtomic('Prototypes/Weapon/6050.json', {
      Base: { type: 'Weapon', prototype: 6050 },
      Visual: { classes: { current: { resourcePath: '../escape/evil' } } },
    })
    await host.writeJsonAtomic('Gfx/2D/Original/roof/BadRoof/Meta.json', { frames: 2 })
    await host.writeJsonAtomic('Gfx/2D/Original/roof/BadRoof/0/North/Stage.json', {
      frames: { 'Original/roof/BadRoof/0/North/8': { frame: { x: -5, y: 1.5, w: 9999, h: 160 } } },
      meta: { size: { w: 2680, h: 160 } },
    })
    const allWeapons = await host.listCatalog('items', 'subtype:weapon', 20)
    const badWep = allWeapons.find(w => w.code === '#6050')
    assert.ok(badWep)
    assert.equal(badWep.thumbnailUrl, undefined)
    assert.equal(badWep.resourcePath, undefined)

    const allRoofs = await host.listCatalog('roofs', 'BadRoof', 10)
    assert.equal(allRoofs.length, 1)
    assert.equal(allRoofs[0]!.thumbnailViewBox, undefined)
  } finally {
    assetHost.dispose()
    fs.rmSync(root, { recursive: true, force: true })
  }
})
