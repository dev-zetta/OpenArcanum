// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const zlib = require('node:zlib') as typeof import('node:zlib')

const repoRoot = path.resolve(__dirname, '../../..')
const scratchRoot = path.join(repoRoot, 'local-tmp')
fs.mkdirSync(scratchRoot, { recursive: true })

const { ModWorkspaceHost, ModGitHost, ModPackageHost, ModAssetImporter, EditorFileHost, writeOamodArchive } = require(
  path.join(repoRoot, '@openarcanum/agate/dist/host-services.cjs'),
) as typeof import('@openarcanum/agate/host-services')

function makeTinyPng(width = 32, height = 32): Uint8Array {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const chunk = (type: string, data: Buffer) => {
    const buf = Buffer.alloc(data.length + 12)
    buf.writeUInt32BE(data.length, 0)
    buf.write(type, 4, 4, 'ascii')
    data.copy(buf, 8)
    buf.writeUInt32BE(zlib.crc32(buf.subarray(4, 8 + data.length)), 8 + data.length)
    return buf
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  const rawScanlines = Buffer.alloc((width * 4 + 1) * height, 0)
  const idat = zlib.deflateSync(rawScanlines)
  return new Uint8Array(Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]))
}

test('ModGitHost tracks commits, branches, tags, semantic RPG diffs, file restore, and ModPackageHost exports/imports securely', async () => {
  const sandbox = fs.mkdtempSync(path.join(scratchRoot, 'mod-git-pkg-'))
  const modsRoot = path.join(sandbox, 'mods')
  const wsHost = new ModWorkspaceHost({ modsRoot })
  const gitHost = new ModGitHost()
  const pkgHost = new ModPackageHost()
  const assetImporter = new ModAssetImporter()

  try {
    const mod = await wsHost.createMod({
      id: 'tarant-chronicles',
      name: 'Tarant Chronicles',
      author: 'Test Author',
    })
    const init = await gitHost.ensureRepo(mod.sourcePath)
    assert.equal(init.initialized, true)
    assert.ok(init.headOid)

    // Modify weapon override + import custom PNG sprite & OGG audio
    const editorHost = new EditorFileHost(mod.sourcePath)
    await editorHost.writeJsonAtomic('db-overrides/prototypes/Weapon/6012.json', {
      Weapon: { speed: 18, damageHealth: [10, 22] },
    })
    const spriteRes = await assetImporter.importSpriteAtlas(mod.sourcePath, {
      category: 'scenery',
      name: 'tesla_coil',
      pngBytes: makeTinyPng(64, 64),
      centerX: 32,
      centerY: 48,
    })
    assert.equal(spriteRes.width, 64)
    assert.equal(spriteRes.resourcePath, 'Custom/scenery/tesla_coil')

    const oggHeader = new Uint8Array(Buffer.from('OggS\x00\x02\x00\x00\x00\x00\x00\x00\x00\x00test-payload'))
    const audioRes = await assetImporter.importAudio(mod.sourcePath, {
      soundId: 'tesla_hum',
      format: 'ogg',
      audioBytes: oggHeader,
    })
    assert.equal(audioRes.audioRelPath, 'Audio/tesla_hum.ogg')

    // Git working-tree status + semantic diff
    const status1 = await gitHost.getStatus(mod.sourcePath)
    assert.equal(status1.clean, false)
    const weaponStatus = status1.files.find(f => f.filepath === 'db-overrides/prototypes/Weapon/6012.json')
    assert.ok(weaponStatus)
    assert.equal(weaponStatus.status, 'added')
    assert.match(weaponStatus.semanticSummary, /Prototype Override/)

    const commit2 = await gitHost.commit(mod.sourcePath, 'Add Tesla Coil scenery, audio, and sword override')
    assert.match(commit2, /^[a-f0-9]{40}$/)

    // Tweak weapon speed to verify modified semantic property diff + restoreFile
    await editorHost.writeJsonAtomic('db-overrides/prototypes/Weapon/6012.json', {
      Weapon: { speed: 24, damageHealth: [10, 22] },
    })
    const diffReport = await gitHost.getFileDiff(mod.sourcePath, 'db-overrides/prototypes/Weapon/6012.json')
    const speedChange = diffReport.semanticChanges.find(c => c.path === 'Weapon.speed')
    assert.ok(speedChange)
    assert.equal(speedChange.before, 18)
    assert.equal(speedChange.after, 24)
    assert.match(diffReport.unifiedDiff, /- {4}"speed": 18/)
    assert.match(diffReport.unifiedDiff, /\+ {4}"speed": 24/)

    // Restore file back to HEAD (speed 18)
    await gitHost.restoreFile(mod.sourcePath, 'db-overrides/prototypes/Weapon/6012.json')
    const restored = await editorHost.readJson<{ Weapon: { speed: number } }>(
      'db-overrides/prototypes/Weapon/6012.json',
    )
    assert.equal(restored?.Weapon.speed, 18)

    // Create tag & branch
    await gitHost.createTag(mod.sourcePath, 'v0.1.0')
    await gitHost.createBranch(mod.sourcePath, 'feature/dialogue', true)
    const log = await gitHost.getLog(mod.sourcePath)
    assert.equal(log.currentBranch, 'feature/dialogue')
    assert.ok(log.tags.includes('v0.1.0'))
    assert.equal(log.commits.length, 2)

    // Export .oamod package (excludes .git/) and import into clean mods folder
    const exported = await pkgHost.exportModPackage(mod.sourcePath)
    assert.ok(fs.existsSync(exported.outPath))

    const cleanImportRoot = path.join(sandbox, 'imported-mods')
    const imported = await pkgHost.importModPackage(exported.outPath, cleanImportRoot, {
      unpackToWorkspace: true,
      scratchRoot,
    })
    assert.equal(imported.id, 'mod:tarant-chronicles')
    assert.equal(imported.writable, true)
    assert.equal(fs.existsSync(path.join(imported.sourcePath, '.git')), false)
    assert.equal(fs.existsSync(path.join(imported.sourcePath, 'Audio/tesla_hum.ogg')), true)

    // Reject malicious .oamod containing forbidden executable extension
    const badArchive = path.join(sandbox, 'malicious.oamod')
    await writeOamodArchive(badArchive, [
      { path: 'module.json', data: fs.readFileSync(path.join(mod.sourcePath, 'module.json')) },
      { path: 'payload.exe', data: Buffer.from('MZ-bad') },
    ])
    await assert.rejects(
      () => pkgHost.importModPackage(badArchive, cleanImportRoot, { unpackToWorkspace: true, scratchRoot }),
      /forbidden executable/i,
    )

    // Delete mod workspace cleanly and verify load-order + filesystem cleanup
    const afterDelete = await wsHost.deleteMod(mod.id)
    assert.equal(afterDelete.length, 0)
    assert.equal(fs.existsSync(mod.sourcePath), false)
    const loadDocAfterDelete = await wsHost.readLoadOrder()
    assert.equal(loadDocAfterDelete.activeStudioModId, null)
    assert.equal(loadDocAfterDelete.entries.length, 0)
  } finally {
    fs.rmSync(sandbox, { recursive: true, force: true })
  }
})
