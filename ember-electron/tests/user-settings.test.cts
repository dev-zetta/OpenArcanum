// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const test = require('node:test') as typeof import('node:test')
const { deflateRawSync, crc32 } = require('node:zlib') as typeof import('node:zlib')

const root = path.resolve(__dirname, '../..')
const scratchRoot = path.join(root, 'local-tmp')
fs.mkdirSync(scratchRoot, { recursive: true })

const { readUserSettings, writeUserSettings } = require(
  path.join(root, 'dist-electron/user-settings.cjs'),
) as typeof import('../user-settings.cjs')
const { MainAssetHost } = require(
  path.join(root, '@openarcanum/agate/dist/host-services.cjs'),
) as typeof import('@openarcanum/agate/host-services')

function writeMinimalZip(filePath: string, entries: readonly { name: string; content: Buffer }[]): void {
  const localChunks: Buffer[] = []
  const centralChunks: Buffer[] = []
  let offset = 0
  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8')
    const compressed = deflateRawSync(entry.content)
    const crc = crc32(entry.content) >>> 0
    const local = Buffer.alloc(30 + nameBuf.length)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(0, 6)
    local.writeUInt16LE(8, 8)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(compressed.length, 18)
    local.writeUInt32LE(entry.content.length, 22)
    local.writeUInt16LE(nameBuf.length, 26)
    nameBuf.copy(local, 30)
    localChunks.push(local, compressed)

    const central = Buffer.alloc(46 + nameBuf.length)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(20, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(0, 8)
    central.writeUInt16LE(8, 10)
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(compressed.length, 20)
    central.writeUInt32LE(entry.content.length, 24)
    central.writeUInt16LE(nameBuf.length, 28)
    central.writeUInt32LE(offset, 42)
    nameBuf.copy(central, 46)
    centralChunks.push(central)
    offset += local.length + compressed.length
  }
  const centralBuf = Buffer.concat(centralChunks)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(entries.length, 8)
  eocd.writeUInt16LE(entries.length, 10)
  eocd.writeUInt32LE(centralBuf.length, 12)
  eocd.writeUInt32LE(offset, 16)
  fs.writeFileSync(filePath, Buffer.concat([...localChunks, centralBuf, eocd]))
}

test('user-settings persists converted modulesDirectory and activeModules atomically', () => {
  const dir = fs.mkdtempSync(path.join(scratchRoot, 'openarcanum-settings-'))
  try {
    const file = path.join(dir, 'settings.json')
    assert.deepEqual(readUserSettings(file), {})

    const modDir = path.join(dir, 'modules')
    writeUserSettings(file, {
      modulesDirectory: modDir,
      activeModules: ['openarcanum:arcanum-1074', 'community:extra-quests'],
    })
    const loaded = readUserSettings(file)
    assert.equal(loaded.modulesDirectory, path.resolve(modDir))
    assert.deepEqual(loaded.activeModules, ['openarcanum:arcanum-1074', 'community:extra-quests'])
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('MainAssetHost mounts .oamod module archives and enforces loose disk override precedence without .dat fallback', async () => {
  const dir = fs.mkdtempSync(path.join(scratchRoot, 'openarcanum-mainhost-oamod-'))
  try {
    const localData = path.join(dir, 'local-data')
    fs.mkdirSync(path.join(localData, 'archives'), { recursive: true })
    fs.mkdirSync(path.join(localData, 'rules'), { recursive: true })
    writeMinimalZip(path.join(localData, 'archives', 'base.oamod'), [
      { name: 'rules/override.json', content: Buffer.from('{"from":"archive"}') },
      { name: 'rules/only-archive.json', content: Buffer.from('{"from":"oamod"}') },
    ])
    fs.writeFileSync(path.join(localData, 'rules', 'override.json'), '{"from":"loose"}')

    const host = new MainAssetHost(localData)
    try {
      assert.equal(await host.exists('rules/override.json'), true)
      assert.equal(await host.exists('rules/only-archive.json'), true)
      assert.equal(await host.exists('../escape.txt'), false)

      const overrideBytes = await host.readFile('rules/override.json')
      assert.equal(Buffer.from(overrideBytes!).toString('utf8'), '{"from":"loose"}')

      const archiveBytes = await host.readFile('rules/only-archive.json')
      assert.equal(Buffer.from(archiveBytes!).toString('utf8'), '{"from":"oamod"}')

      const listing = await host.listEntries('rules')
      assert.ok(listing.files.includes('rules/override.json'))
      assert.ok(listing.files.includes('rules/only-archive.json'))
    } finally {
      host.dispose()
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
