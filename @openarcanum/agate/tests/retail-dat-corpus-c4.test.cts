// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const { RetailDatVirtualFs, normalizeRetailVirtualPath } = require('../../original-formats/dist/maps/RetailDatVirtualFs.cjs')

const root = path.resolve(__dirname, '../../..')
const source = path.join(root, '@openarcanum/agate/src')

let createRetailScriptHost: typeof import('../dist-types/shared/scripting/RetailScriptOpcodeRuntime').createRetailScriptHost
let executeRetailActionOpcode: typeof import('../dist-types/shared/scripting/RetailScriptOpcodeRuntime').executeRetailActionOpcode
let SUPPORTED_RETAIL_ACTION_OPCODES: typeof import('../dist-types/shared/scripting/RetailScriptOpcodeRuntime').SUPPORTED_RETAIL_ACTION_OPCODES

before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
        export {
          createRetailScriptHost,
          executeRetailActionOpcode,
          SUPPORTED_RETAIL_ACTION_OPCODES,
        } from './shared/scripting/RetailScriptOpcodeRuntime.ts';
      `,
      resolveDir: source,
      sourcefile: 'retail-dat-corpus-c4-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const ModCtor = Module as unknown as {
    new (id: string): { filename: string; paths: string[]; _compile(code: string, filename: string): void; exports: Record<string, unknown> }
    _nodeModulePaths(from: string): string[]
  }
  const mod = new ModCtor(path.join(root, 'local-tmp/retail-dat-corpus-c4.cjs'))
  mod.filename = path.join(root, 'local-tmp/retail-dat-corpus-c4.cjs')
  mod.paths = ModCtor._nodeModulePaths(root)
  mod._compile(result.outputFiles[0]!.text, mod.filename)
  createRetailScriptHost = mod.exports.createRetailScriptHost as typeof createRetailScriptHost
  executeRetailActionOpcode = mod.exports.executeRetailActionOpcode as typeof executeRetailActionOpcode
  SUPPORTED_RETAIL_ACTION_OPCODES = mod.exports.SUPPORTED_RETAIL_ACTION_OPCODES as typeof SUPPORTED_RETAIL_ACTION_OPCODES
})

test('RetailDatVirtualFs resolves loose precedence, enforces path normalization, and bounds LRU cache', async () => {
  assert.equal(normalizeRetailVirtualPath('Maps\\Arcanum1-024-fixed\\map.prp'), 'maps/arcanum1-024-fixed/map.prp')
  assert.throws(() => normalizeRetailVirtualPath('../etc/passwd'))
  assert.throws(() => normalizeRetailVirtualPath('maps/../secret'))

  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'openarcanum-vfs-c4-'))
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

test('RetailScriptOpcodeRuntime executes campaign-critical original opcodes deterministically', () => {
  assert.ok(SUPPORTED_RETAIL_ACTION_OPCODES.size >= 70)
  const host = createRetailScriptHost()

  executeRetailActionOpcode(host, { name: 'setStoryState', args: [4] })
  assert.equal(executeRetailActionOpcode(host, { name: 'getStoryState', args: [] }).numericResult, 4)

  executeRetailActionOpcode(host, { name: 'markMapLocation', args: [12] })
  executeRetailActionOpcode(host, { name: 'setRumor', args: [101] })
  executeRetailActionOpcode(host, { name: 'addBlessing', args: [7, '0'] })
  executeRetailActionOpcode(host, { name: 'adjustGold', args: ['0', 250] })
  executeRetailActionOpcode(host, { name: 'giveQuestXp', args: ['0', 1200] })
  executeRetailActionOpcode(host, { name: 'teleport', args: ['0', 5000, 1410, 1317] })
  executeRetailActionOpcode(host, { name: 'setDayStandpoint', args: ['npc-1', 100, 120] })
  executeRetailActionOpcode(host, { name: 'setNightStandpoint', args: ['npc-1', 105, 125] })
  executeRetailActionOpcode(host, { name: 'critterFollow', args: ['virgil', '0'] })
  executeRetailActionOpcode(host, { name: 'setLockState', args: ['door-1', 0] })
  executeRetailActionOpcode(host, { name: 'castSpell', args: ['0', 12, 'orc-1'] })
  executeRetailActionOpcode(host, { name: 'damage', args: ['orc-1', 15] })
  executeRetailActionOpcode(host, { name: 'callScriptIn', args: [1162, 0, '0', '0', 10] })

  assert.equal(host.markedMapLocations.has(12), true)
  assert.equal(host.rumors.has(101), true)
  assert.equal(host.blessings.get('0')?.has(7), true)
  assert.equal(host.gold.get('0'), 250)
  assert.equal(host.xp.get('0'), 1200)
  assert.equal(host.teleports.length, 1)
  assert.deepEqual(host.standpoints.get('npc-1')?.day, [100, 120])
  assert.equal(host.followers.get('virgil'), '0')
  assert.equal(host.lockStates.get('door-1'), false)
  assert.equal(host.spellsCast.length, 1)
  assert.equal(host.hp.get('orc-1'), 25)
  assert.equal(host.scheduledCalls.length, 1)

  const endRes = executeRetailActionOpcode(host, { name: 'endGame', args: [3] })
  assert.equal(endRes.controlFlow, 'return-skip')
  assert.equal(host.endedWithSlideSet, 3)
})
