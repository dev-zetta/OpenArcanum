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
