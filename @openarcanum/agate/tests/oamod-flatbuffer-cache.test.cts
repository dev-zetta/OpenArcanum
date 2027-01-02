// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')

const root = path.resolve(__dirname, '../../..')
const scratchRoot = path.join(root, 'local-tmp')
fs.mkdirSync(scratchRoot, { recursive: true })

const { MainAssetHost, OamodArchiveReader, RuntimeFlatBufferCache, writeOamodArchive, OAMOD_ALIGNMENT } = require(
  path.join(root, '@openarcanum/agate/dist/host-services.cjs'),
) as typeof import('@openarcanum/agate/host-services')

test('.oamod archive supports 64-byte aligned STORE seeking, Zstd/Deflate compression, O(1) hash lookup, and O(log N) binary-search prefix queries', async () => {
  const dir = fs.mkdtempSync(path.join(scratchRoot, 'oamod-seek-search-'))
  try {
    const archivePath = path.join(dir, 'arcanum-test.oamod')
    const pngPayload = Buffer.from('89504e470d0a1a0a' + 'aa'.repeat(256), 'hex')
    const wavPayload = Buffer.from('RIFF' + 'WAVEfmt ' + '0123456789abcdef'.repeat(32), 'ascii')
    const entries = [
      { path: 'module.json', data: Buffer.from(JSON.stringify({ id: 'openarcanum:test', version: 1 })) },
      { path: 'Gfx/2D/Critter/Human/0/North/Sprite.png', data: pngPayload },
      { path: 'Gfx/2D/Critter/Human/0/NorthEast/Sprite.png', data: pngPayload },
      { path: 'Gfx/2D/Critter/Human/0/NorthWest/Sprite.png', data: pngPayload },
      { path: 'Gfx/2D/Critter/Human/Sprite.png', data: pngPayload },
      { path: 'Sound/Music/ShroudedHills.wav', data: wavPayload },
      {
        path: 'Prototypes/Weapon/2001.json',
        data: Buffer.from(JSON.stringify({ Base: { id: '2001', type: 'Weapon' }, damage: [4, 10] })),
      },
      {
        path: 'Prototypes/Weapon/2002.json',
        data: Buffer.from(JSON.stringify({ Base: { id: '2002', type: 'Weapon' }, damage: [6, 14] })),
      },
      {
        path: 'Prototypes/Armor/3001.json',
        data: Buffer.from(JSON.stringify({ Base: { id: '3001', type: 'Armor' }, ac: 12 })),
      },
      {
        path: 'Maps/Tarant/Sector/10/12/Sector.json',
        data: Buffer.from(JSON.stringify({ tiles: [], roofs: [], lights: [] })),
      },
    ]

    const built = await writeOamodArchive(archivePath, entries, { defaultTextCompression: 'zstd' })
    assert.equal(built.entryCount, entries.length)
    assert.ok(built.byteLength > 0)

    const reader = OamodArchiveReader.openSync(archivePath)
    try {
      assert.equal(reader.entryCount, entries.length)

      // 1. O(1) exact hash lookup (case-insensitive)
      assert.equal(reader.has('gfx/2d/critter/human/sprite.png'), true)
      assert.equal(reader.has('Prototypes/Weapon/2002.json'), true)
      assert.equal(reader.has('Prototypes/Weapon/9999.json'), false)

      // 2. Verify STORE entries are 64-byte aligned and support sub-range pread byte seeking!
      const pngRec = reader.getRecord('Gfx/2D/Critter/Human/Sprite.png')!
      assert.equal(pngRec.compression, 'store')
      assert.equal(pngRec.dataOffset % OAMOD_ALIGNMENT, 0, 'STORE payload must be 64-byte aligned for zero-copy pread')
      const pngMagicSlice = reader.readBytesSync('Gfx/2D/Critter/Human/Sprite.png', { offset: 0, length: 8 })
      assert.deepEqual(pngMagicSlice, pngPayload.subarray(0, 8))

      const wavRec = reader.getRecord('Sound/Music/ShroudedHills.wav')!
      assert.equal(wavRec.compression, 'store')
      assert.equal(wavRec.dataOffset % OAMOD_ALIGNMENT, 0)
      const wavMidSlice = reader.readBytesSync('Sound/Music/ShroudedHills.wav', { offset: 12, length: 16 })
      assert.equal(wavMidSlice.toString('ascii'), '0123456789abcdef')

      // 3. Verify Zstd-compressed JSON decompresses losslessly
      const weapon2002 = JSON.parse(reader.readBytesSync('Prototypes/Weapon/2002.json').toString('utf8'))
      assert.deepEqual(weapon2002.damage, [6, 14])

      // 4. O(log N + K) binary-search prefix & extension queries
      const weapons = reader.searchPrefix('Prototypes/Weapon', { extension: '.json' })
      assert.equal(weapons.length, 2)
      assert.deepEqual(
        weapons.map(w => w.path),
        ['Prototypes/Weapon/2001.json', 'Prototypes/Weapon/2002.json'],
      )

      const protoListing = reader.listDirectory('Prototypes')
      assert.deepEqual(protoListing.dirs, ['Prototypes/Armor', 'Prototypes/Weapon'])
      assert.deepEqual(protoListing.files, [])

      const dirDirections = reader.listDirectory('Gfx/2D/Critter/Human/0')
      assert.deepEqual(dirDirections.dirs, [
        'Gfx/2D/Critter/Human/0/North',
        'Gfx/2D/Critter/Human/0/NorthEast',
        'Gfx/2D/Critter/Human/0/NorthWest',
      ])
    } finally {
      reader.close()
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('RuntimeFlatBufferCache compiles Sector, AtlasStage, and KeyValueBank JSON into zero-parse FlatBuffers on miss and invalidates on modder edit', async () => {
  const dir = fs.mkdtempSync(path.join(scratchRoot, 'fbcache-runtime-'))
  try {
    const dataRoot = path.join(dir, 'data')
    const cacheDir = path.join(dir, 'cache')
    fs.mkdirSync(path.join(dataRoot, 'archives'), { recursive: true })

    // Build a 64x64 sector JSON (source converter order [tx][ty])
    const tiles = Array.from({ length: 64 }, (_, tx) =>
      Array.from({ length: 64 }, (_, ty) => ({
        resource: `Tile/Grass/${(tx + ty) % 4}`,
        outdoor: true,
        blocked: tx === 5 && ty === 9,
        originalArtId: (tx << 8) | ty,
      })),
    )
    const roofs = Array.from({ length: 16 }, (_, rx) =>
      Array.from({ length: 16 }, (_, ry) =>
        rx === 2 && ry === 3 ? { rawId: 0xa0003000, piece: 7, fill: true, fade: false } : null,
      ),
    )
    const stageJson = {
      meta: { image: 'Sprite.png', size: { w: 512, h: 256 }, scale: '1' },
      frames: {
        'Critter/0/North/0': {
          frame: { x: 10, y: 20, w: 48, h: 96 },
          center: { x: 24, y: 88 },
          delta: { x: -2, y: 4 },
        },
        'Critter/0/North/1': {
          frame: { x: 60, y: 20, w: 50, h: 96 },
          center: { x: 25, y: 88 },
          delta: { x: 3, y: -1 },
        },
      },
    }
    const protoBank = {
      '16086': { Base: { id: '16086', type: 'Pc', prototype: 16086 }, hp: 40 },
      '02001': { Base: { id: '2001', type: 'Weapon', prototype: 2001 }, name: 'Fine Hilt' },
      '09076': { Base: { id: '9076', type: 'Gold', prototype: 9076 } },
    }

    await writeOamodArchive(path.join(dataRoot, 'archives', 'world.oamod'), [
      { path: 'ShroudedHills/Sector/10/12/Sector.json', data: Buffer.from(JSON.stringify({ tiles, roofs })) },
      { path: 'Gfx/2D/Critter/0/North/Stage.json', data: Buffer.from(JSON.stringify(stageJson)) },
      { path: 'Prototypes/Bank.json', data: Buffer.from(JSON.stringify(protoBank)) },
    ])

    const host = new MainAssetHost(dataRoot, { cacheDirectory: cacheDir })
    try {
      // First load -> compiles FlatBuffers to disk (miss = 1)
      const sectorView1 = await host.loadCachedSectorFlatBuffer('ShroudedHills/Sector/10/12/Sector.json')
      assert.ok(sectorView1)
      assert.equal(host.flatBufferCache!.stats.misses, 1)
      assert.equal(sectorView1.isTileBlocked(5, 9), true)
      assert.equal(sectorView1.isTileBlocked(4, 9), false)
      const t59 = sectorView1.readTile(5, 9)!
      assert.equal(t59.blocked, true)
      assert.equal(t59.outdoor, true)
      assert.equal(t59.originalArtId, (5 << 8) | 9)
      assert.equal(t59.resourcePath, 'Tile/Grass/2')
      const r23 = sectorView1.readRoof(2, 3)!
      assert.equal(r23.piece, 7)
      assert.equal(r23.fill, true)
      assert.equal(sectorView1.readRoof(0, 0), null)

      // Second load in a fresh MainAssetHost -> hits on-disk .fb binary cache directly without JSON compilation!
      const host2 = new MainAssetHost(dataRoot, { cacheDirectory: cacheDir })
      try {
        const sectorView2 = await host2.loadCachedSectorFlatBuffer('ShroudedHills/Sector/10/12/Sector.json')
        assert.ok(sectorView2)
        assert.equal(host2.flatBufferCache!.stats.hits, 1)
        assert.equal(host2.flatBufferCache!.stats.misses, 0)
        assert.equal(sectorView2.isTileBlocked(5, 9), true)
      } finally {
        host2.dispose()
      }

      // Atlas Stage FlatBuffer O(1) frame struct seek
      const stageView = await host.loadCachedAtlasStageFlatBuffer('Gfx/2D/Critter/0/North/Stage.json')
      assert.ok(stageView)
      assert.equal(stageView.width, 512)
      assert.equal(stageView.height, 256)
      assert.equal(stageView.frameCount, 2)
      const f1 = stageView.readFrame(1)!
      assert.equal(f1.key, 'Critter/0/North/1')
      assert.equal(f1.x, 60)
      assert.equal(f1.deltaX, 3)
      assert.equal(f1.deltaY, -1)

      // Key-Value Bank O(log N) binary search directly inside FlatBuffer
      const kvView = await host.loadCachedKeyValueBankFlatBuffer('Prototypes/Bank.json')
      assert.ok(kvView)
      assert.equal(kvView.count, 3)
      const foundWeapon = kvView.find<{ name: string }>('02001')
      assert.equal(foundWeapon?.name, 'Fine Hilt')
      assert.equal(kvView.find('99999'), null)

      // Loose modder override automatically invalidates by SHA-256 and compiles new FlatBuffer
      const looseOverrideDir = path.join(dataRoot, 'Prototypes')
      fs.mkdirSync(looseOverrideDir, { recursive: true })
      fs.writeFileSync(
        path.join(looseOverrideDir, 'Bank.json'),
        JSON.stringify({
          ...protoBank,
          '02001': { Base: { id: '2001', type: 'Weapon', prototype: 2001 }, name: 'Modded Masterwork Rapier' },
        }),
      )
      const moddedKv = await host.loadCachedKeyValueBankFlatBuffer('Prototypes/Bank.json')
      assert.equal(moddedKv?.find<{ name: string }>('02001')?.name, 'Modded Masterwork Rapier')
      assert.ok(RuntimeFlatBufferCache.sha256Hex('test').length === 64)
    } finally {
      host.dispose()
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('Offline importFullRetailWorld converter emits seekable .oamod archives with zero runtime .dat dependency', async () => {
  const dir = fs.mkdtempSync(path.join(scratchRoot, 'oamod-converter-e2e-'))
  try {
    const fakeRetail = path.join(dir, 'fake-arcanum')
    const outModule = path.join(dir, 'converted-module')
    fs.mkdirSync(path.join(fakeRetail, 'data/rules'), { recursive: true })
    fs.mkdirSync(path.join(fakeRetail, 'data/dlg'), { recursive: true })

    // Minimal valid MapList.mes + Backgrnd.mes + 7-field .dlg in loose data/
    fs.writeFileSync(
      path.join(fakeRetail, 'data/rules/maplist.mes'),
      '{5000}{ShopMap, 64, 64, Type: SHOPPING_MAP}\n{5001}{CrashSiteTest, 128, 128, Type: START_MAP, WorldMap: 0}\n',
      'utf8',
    )
    fs.writeFileSync(
      path.join(fakeRetail, 'data/rules/backgrnd.mes'),
      '{10}{Child of a Hero}\n{20}{Miracle Operation}\n',
      'utf8',
    )
    fs.writeFileSync(
      path.join(fakeRetail, 'data/dlg/01001virgil.dlg'),
      '{1}{Are you alright?}{Are you alright, madam?}{}{0}{2}{}\n{2}{Yes, where am I?}{}{1}{}{0}{}\n',
      'utf8',
    )

    const { importFullRetailWorld } = await import('../../../scripts/import/import-retail-world.mts')
    const summary = await importFullRetailWorld(fakeRetail, outModule, {
      verifyRetailHashes: false,
      maps: 'none',
    })

    assert.equal(summary.mapCount, 2)
    assert.equal(summary.backgroundCount, 2)
    assert.equal(summary.dialogueCount, 1)
    assert.ok(summary.archives.some(a => a.name === 'arcanum-core.oamod'))
    assert.ok(summary.archives.some(a => a.name === 'arcanum-dialogue.oamod'))
    assert.equal(
      fs.existsSync(path.join(outModule, 'retail-catalog.json')),
      false,
      'Legacy raw .dat offset catalog must not be emitted',
    )

    const manifest = JSON.parse(fs.readFileSync(path.join(outModule, 'module.json'), 'utf8'))
    assert.equal(manifest.retailCatalog, null)
    assert.equal(manifest.assetsRoot, 'archives')
    assert.equal(manifest.entryMapId, 'CrashSiteTest')

    const host = new MainAssetHost(outModule, { cacheDirectory: path.join(dir, 'fbcache') })
    try {
      await host.initialize()
      const mapsBytes = await host.readFile('rules/RetailMaps.json')
      assert.ok(mapsBytes)
      const parsedMaps = JSON.parse(Buffer.from(mapsBytes).toString('utf8'))
      assert.equal(parsedMaps.maps.length, 2)

      const dlgBytes = await host.readFile('dialogue/01001virgil.json')
      assert.ok(dlgBytes)
      const parsedDlg = JSON.parse(Buffer.from(dlgBytes).toString('utf8'))
      assert.equal(parsedDlg.records.length, 2)
      assert.equal(parsedDlg.records[0].text, 'Are you alright?')
    } finally {
      host.dispose()
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
