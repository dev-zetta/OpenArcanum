// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const fs = require('node:fs') as typeof import('node:fs')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const test = require('node:test') as typeof import('node:test')

const root = path.resolve(__dirname, '..')
const {
  readUserSettings,
  writeUserSettings,
  resolveRetailDirectory,
  countMapsInRetailList,
  mimeTypeForVirtualPath,
} = require(path.join(root, 'dist-electron/user-settings.cjs')) as typeof import('./user-settings.cjs')
const { MainAssetHost, RetailDatVirtualFs } = require(path.join(root, '@openarcanum/agate/dist/host-services.cjs')) as typeof import('@openarcanum/agate/host-services')

test('user-settings persists retailDirectory atomically and resolves CLI > env > settings precedence', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'openarcanum-settings-'))
  try {
    const file = path.join(dir, 'settings.json')
    assert.deepEqual(readUserSettings(file), {})

    const retailDir = path.join(dir, 'Arcanum')
    writeUserSettings(file, { retailDirectory: retailDir })
    assert.equal(readUserSettings(file).retailDirectory, path.resolve(retailDir))

    const fromSettings = resolveRetailDirectory({ argv: ['electron'], env: {}, settings: readUserSettings(file) })
    assert.equal(fromSettings.source, 'settings')
    assert.equal(fromSettings.directory, path.resolve(retailDir))

    const envDir = path.join(dir, 'EnvArcanum')
    const fromEnv = resolveRetailDirectory({ argv: ['electron'], env: { OPENARCANUM_RETAIL_DIR: envDir }, settings: readUserSettings(file) })
    assert.equal(fromEnv.source, 'env')
    assert.equal(fromEnv.directory, path.resolve(envDir))

    const cliDir = path.join(dir, 'CliArcanum')
    const fromCli = resolveRetailDirectory({ argv: ['electron', `--retail-dir=${cliDir}`], env: { OPENARCANUM_RETAIL_DIR: envDir }, settings: readUserSettings(file) })
    assert.equal(fromCli.source, 'cli')
    assert.equal(fromCli.directory, path.resolve(cliDir))

    const counts = countMapsInRetailList([
      'maps/arcanum1-024-fixed/map.prp',
      'maps/arcanum1-024-fixed/100.sec',
      'maps/arcanum1-024-fixed/101.sec',
      'maps/void/1.sec',
      'scr/00001.scr',
    ])
    assert.equal(counts.mapsIndexed, 2)
    assert.equal(counts.sectorsIndexed, 3)
    assert.equal(mimeTypeForVirtualPath('sound/music/intro.mp3'), 'audio/mpeg')
    assert.equal(mimeTypeForVirtualPath('sound/fx/hit.wav'), 'audio/wav')
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('MainAssetHost falls back cleanly to read-only RetailDatVirtualFs while keeping loose disk precedence', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'openarcanum-mainhost-retail-'))
  try {
    const localData = path.join(dir, 'local-data')
    const retailRoot = path.join(dir, 'retail')
    fs.mkdirSync(path.join(localData, 'mes'), { recursive: true })
    fs.mkdirSync(path.join(retailRoot, 'data', 'mes'), { recursive: true })
    fs.mkdirSync(path.join(retailRoot, 'data', 'sound'), { recursive: true })
    fs.writeFileSync(path.join(localData, 'mes', 'override.mes'), 'local-override')
    fs.writeFileSync(path.join(retailRoot, 'data', 'mes', 'override.mes'), 'retail-value')
    fs.writeFileSync(path.join(retailRoot, 'data', 'sound', 'theme.mp3'), 'mp3-stream-bytes')

    const vfs = await RetailDatVirtualFs.open(retailRoot)
    const host = new MainAssetHost(localData, { retailFallback: vfs })
    try {
      assert.equal(await host.exists('mes/override.mes'), true)
      assert.equal(await host.exists('sound/theme.mp3'), true)
      assert.equal(await host.exists('../escape.txt'), false)

      const overrideBytes = await host.readFile('mes/override.mes')
      assert.equal(Buffer.from(overrideBytes!).toString('utf8'), 'local-override')

      const streamedBytes = await host.readFile('sound/theme.mp3')
      assert.equal(Buffer.from(streamedBytes!).toString('utf8'), 'mp3-stream-bytes')

      const listing = await host.listEntries('sound')
      assert.ok(listing.files.includes('sound/theme.mp3'))
    } finally {
      host.dispose()
      await vfs.close()
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
