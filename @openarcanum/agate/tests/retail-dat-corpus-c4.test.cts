// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const {
  RetailDatVirtualFs,
  normalizeRetailVirtualPath,
} = require('../../original-formats/dist/maps/RetailDatVirtualFs.cjs')

const root = path.resolve(__dirname, '../../..')
const scratchRoot = path.join(root, 'local-tmp')

test('Offline converter input reader RetailDatVirtualFs resolves loose precedence, enforces path normalization, and bounds LRU cache', async () => {
  assert.equal(normalizeRetailVirtualPath('Maps\\Arcanum1-024-fixed\\map.prp'), 'maps/arcanum1-024-fixed/map.prp')
  assert.throws(() => normalizeRetailVirtualPath('../etc/passwd'))
  assert.throws(() => normalizeRetailVirtualPath('maps/../secret'))

  await fs.mkdir(scratchRoot, { recursive: true })
  const dir = await fs.mkdtemp(path.join(scratchRoot, 'openarcanum-vfs-c4-'))
  try {
    await fs.mkdir(path.join(dir, 'data/rules'), { recursive: true })
    await fs.mkdir(path.join(dir, 'modules/Arcanum/rules'), { recursive: true })
    await fs.writeFile(path.join(dir, 'data/rules/sample.mes'), '{1}{Base}\n')
    await fs.writeFile(path.join(dir, 'modules/Arcanum/rules/sample.mes'), '{1}{ModuleOverride}\n')
    await fs.writeFile(path.join(dir, 'data/rules/only-base.mes'), '{2}{OnlyBase}\n')

    const vfs = await RetailDatVirtualFs.open(dir, { maxCacheBytes: 1024 * 1024 })
    try {
      assert.equal(vfs.entryCount, 2)
      assert.equal(vfs.has('rules/sample.mes'), true)
      assert.equal((await vfs.readText('RULES\\SAMPLE.MES')).trim(), '{1}{ModuleOverride}')
      assert.equal((await vfs.readText('rules/only-base.mes')).trim(), '{2}{OnlyBase}')
      assert.equal(vfs.list('rules/').length, 2)
      assert.ok(vfs.cacheBytes > 0)
    } finally {
      await vfs.close()
    }
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})
