// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os'),
  path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const { generate, MAP_ID } = require('../../../examples/economy-workshop/generate.cts') as {
  generate(directory: string): Promise<{ dataPath: string }>
  MAP_ID: string
}
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const output = await build({
    stdin: {
      contents: "export {createAuthorityServer} from './server/authority/AuthorityServer';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-merchant-inventory-authority.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(output.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
async function fixture(t: import('node:test').TestContext, merchant?: unknown) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-merchant-inventory-authority-')),
    { dataPath } = await generate(directory)
  if (merchant !== undefined)
    await fs.writeFile(path.join(dataPath, 'rules/OriginalMerchantInventory.json'), JSON.stringify(merchant))
  const server = api.createAuthorityServer({ dataPath, mapId: MAP_ID })
  t.after(async () => {
    await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  return server
}
test('an absent merchant source opt-in preserves owned currency and exposes no merchant definition or source metadata', async t => {
  const server = await fixture(t)
  await server.loadWorld()
  assert.equal(server.originalMerchantInventoryContent, null)
  assert.equal(server.gold.amount('0'), 0)
  assert.equal(Object.hasOwn(server.getSnapshot(), 'originalMerchantInventoryContent'), false)
  const saved = server.createCheckpoint()
  server.applyCheckpoint(server.validateCheckpoint(saved))
  assert.deepEqual(server.createCheckpoint().ownership, saved.ownership)
  assert.equal(server.originalMerchantInventoryContent, null)
})
test('a declared merchant source cannot be silently ignored without its original generator and failed startup publishes no world', async t => {
  const server = await fixture(t, { format: 'openarcanum-original-merchant-inventory', version: 1 })
  await assert.rejects(server.start(), /Original merchant inventory requires its reviewed generator source/)
  assert.equal(server.started, false)
  assert.equal(server.httpServer?.listening ?? false, false)
  assert.equal(server.originalMerchantInventoryContent, null)
  assert.equal(server.world.entityManager.entities.size, 0)
})
