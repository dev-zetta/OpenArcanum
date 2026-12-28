// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')

const repoRoot = path.resolve(__dirname, '../../..')
const scratchRoot = path.join(repoRoot, 'local-tmp')
fs.mkdirSync(scratchRoot, { recursive: true })

const { MainAssetHost, ModWorkspaceHost, EditorFileHost, writeOamodArchive, AUTHORITY_PROTOCOL_VERSION } = (() => {
  const host = require(
    path.join(repoRoot, '@openarcanum/agate/dist/host-services.cjs'),
  ) as typeof import('@openarcanum/agate/host-services')
  const engine = require(path.join(repoRoot, '@openarcanum/agate/dist/index.cjs')) as {
    AUTHORITY_PROTOCOL_VERSION?: number
  }
  return { ...host, AUTHORITY_PROTOCOL_VERSION: engine.AUTHORITY_PROTOCOL_VERSION ?? 53 }
})()

test('Layered Mod VFS resolves mod dir > mod .oamod > stock .oamod, enforces tombstones, and isolates save profiles', async () => {
  const sandbox = fs.mkdtempSync(path.join(scratchRoot, 'mod-layered-vfs-'))
  const baseRoot = path.join(sandbox, 'base-data')
  const modsRoot = path.join(sandbox, 'mods')
  const profilesRoot = path.join(sandbox, 'mod-profiles')
  fs.mkdirSync(path.join(baseRoot, 'archives'), { recursive: true })

  const baseManifest = {
    format: 'openarcanum-module',
    version: 1,
    id: 'openarcanum:base-fixture',
    name: 'Base Fixture',
    semver: '1.0.0',
    engineProtocol: [AUTHORITY_PROTOCOL_VERSION, AUTHORITY_PROTOCOL_VERSION],
    contentProfile: 'arcanum-1074-full-v1',
    rulesProfile: 'source-native-unified-v1',
    entryMapId: 'ShroudedHills',
    maps: ['ShroudedHills'],
    dependencies: [],
    conflicts: [],
    loadOrder: 0,
  }

  const stockArchivePath = path.join(baseRoot, 'archives', '00-stock.oamod')
  await writeOamodArchive(stockArchivePath, [
    { path: 'module.json', data: Buffer.from(JSON.stringify(baseManifest)) },
    {
      path: 'Prototypes/Weapon/6012.json',
      data: Buffer.from(JSON.stringify({ Base: { type: 'Weapon', prototype: 6012 }, Weapon: { speed: 10, range: 0 } })),
    },
    {
      path: 'ShroudedHills/Sector/0/0/Npc/stock-guard.json',
      data: Buffer.from(JSON.stringify({ Base: { id: 'stock-guard', type: 'Npc', location: [5, 5] } })),
    },
  ])
  const stockMtimeBefore = fs.statSync(stockArchivePath).mtimeMs

  const assetHost = new MainAssetHost(baseRoot, { enableWorkerPool: false })
  const wsHost = new ModWorkspaceHost({
    modsRoot,
    profilesRoot,
    baseManifestSupplier: async () => hostParseManifest(baseManifest),
  })

  function hostParseManifest(raw: unknown) {
    const { parseModuleManifest } = require(
      path.join(repoRoot, '@openarcanum/agate/dist/host-services.cjs'),
    ) as typeof import('@openarcanum/agate/host-services')
    return parseModuleManifest(raw)
  }

  try {
    // Vanilla stack -> zero overlays, null isolatedProfileDir
    const vanillaStack = await wsHost.resolveActiveStack(AUTHORITY_PROTOCOL_VERSION)
    assert.equal(vanillaStack.overlays.length, 0)
    assert.equal(vanillaStack.isolatedProfileDir, null)

    // Create Mod A (packed .oamod) and Mod B (writable Studio workspace)
    const packedModPath = path.join(modsRoot, 'balance-pack.oamod')
    fs.mkdirSync(modsRoot, { recursive: true })
    await writeOamodArchive(packedModPath, [
      {
        path: 'module.json',
        data: Buffer.from(
          JSON.stringify({
            ...baseManifest,
            id: 'mod:balance-pack',
            name: 'Balance Pack',
            semver: '0.1.0',
            loadOrder: 10,
          }),
        ),
      },
      {
        path: 'db-overrides/prototypes/Weapon/6012.json',
        data: Buffer.from(JSON.stringify({ Weapon: { speed: 15 } })),
      },
    ])

    const studioMod = await wsHost.createMod({
      id: 'my-studio-mod',
      name: 'My Studio Mod',
      entryMapId: 'ShroudedHills',
    })
    assert.equal(studioMod.writable, true)

    const editorHost = new EditorFileHost(studioMod.sourcePath, assetHost)
    // Studio mod overrides Weapon 6012 range (stacking with Balance Pack's speed: 15!)
    await editorHost.writeJsonAtomic('db-overrides/prototypes/Weapon/6012.json', {
      Weapon: { range: 2 },
    })
    // Studio mod tombstones stock-guard non-destructively
    await editorHost.deleteSectorEntity('ShroudedHills/Sector/0/0/Npc/stock-guard.json', true)

    const activeStack = await wsHost.resolveActiveStack(AUTHORITY_PROTOCOL_VERSION)
    assert.equal(activeStack.overlays.length, 2)
    assert.ok(activeStack.isolatedProfileDir && activeStack.isolatedProfileDir.startsWith(profilesRoot))
    await assetHost.setModOverlays(activeStack.overlays)

    // Verify stacked sparse prototype override (stock speed 10 -> modA speed 15 + studio range 2)
    const mergedBytes = await assetHost.readFile('Prototypes/Weapon/6012.json')
    assert.ok(mergedBytes)
    const mergedProto = JSON.parse(Buffer.from(mergedBytes).toString('utf8'))
    assert.equal(mergedProto.Base.prototype, 6012)
    assert.equal(mergedProto.Weapon.speed, 15)
    assert.equal(mergedProto.Weapon.range, 2)

    // Verify stock-guard is hidden by tombstone while stock .oamod remains untouched!
    assert.equal(await assetHost.exists('ShroudedHills/Sector/0/0/Npc/stock-guard.json'), false)
    assert.equal(await assetHost.readFile('ShroudedHills/Sector/0/0/Npc/stock-guard.json'), null)
    assert.equal(fs.statSync(stockArchivePath).mtimeMs, stockMtimeBefore)
  } finally {
    assetHost.dispose()
    fs.rmSync(sandbox, { recursive: true, force: true })
  }
})
