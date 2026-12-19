// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine source facet and actual Server shutdown; only the in-flight local
// load's completion is controlled. No listener, world load, or retail assets.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { originalItemSpellWorld } =
  require('./fixtures/original-item-spell-world.cts') as import('./fixtures/original-item-spell-world.cts').OriginalItemSpellWorldFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {AuthorityServer} from './@openarcanum/agate/src/server/authority/AuthorityServer';
    export {default as OriginalMerchantInventoryHost,readOriginalItemSpellSource} from './@openarcanum/agate/src/server/authority/OriginalMerchantInventoryHost';
    export * from './@openarcanum/agate/src/server/authority/OriginalMerchantInventoryContent';
    export * from './@openarcanum/agate/src/server/authority/OriginalGenerators';
    export * from './@openarcanum/agate/src/server/authority/OriginalInventorySources';
    export * from './@openarcanum/agate/src/server/authority/OriginalStartup';
    export {originalStartingInventoryEcsItemMatches} from './@openarcanum/agate/src/server/authority/OriginalStartingInventoryEcs';
    export * from './@openarcanum/agate/src/server/authority/OriginalInventoryRecipeContent';
    export * from './@openarcanum/agate/src/server/authority/OriginalItemBirthTerrain';
    export * from './@openarcanum/agate/src/server/trade/OriginalInventoryGrid';
    export {default as Manager} from './@openarcanum/agate/src/shared/entity/Manager';
    export {default as InventoryOwnership} from './@openarcanum/agate/src/server/authority/InventoryOwnership';
    export {default as AuthorityItemTransactions} from './@openarcanum/agate/src/server/authority/AuthorityItemTransactions';
    export {default as AuthorityGold} from './@openarcanum/agate/src/server/authority/AuthorityGold';
    export {default as AuthorityItemLifecycle} from './@openarcanum/agate/src/server/authority/AuthorityItemLifecycle';
    export {default as AuthorityNpcBirths} from './@openarcanum/agate/src/server/authority/AuthorityNpcBirths';
    export {default as AuthorityItemBirths} from './@openarcanum/agate/src/server/authority/AuthorityItemBirths';
    export {default as AuthorityWholeItemTransfer} from './@openarcanum/agate/src/server/authority/AuthorityWholeItemTransfer';
    export {default as AuthoritySectorPlacement} from './@openarcanum/agate/src/server/authority/AuthoritySectorPlacement';
    export {default as AuthorityScripts} from './@openarcanum/agate/src/server/authority/AuthorityScripts';
    export * as objects from './@openarcanum/asset-converter/lib/src/maps/OriginalObject.cts';
    export * as social from './@openarcanum/asset-converter/lib/src/maps/OriginalSocialCatalog.cts';`,
      resolveDir: root,
      sourcefile: 'owned-item-spell-stop.ts',
      loader: 'ts',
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
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
function deferred() {
  let resolve!: () => void, reject!: (error: Error) => void
  const promise = new Promise<void>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}
async function fixture(t: import('node:test').TestContext) {
  const world = await originalItemSpellWorld(api, { nativeItems: false })
  const server = new api.AuthorityServer({
    dataPath: path.resolve(__dirname, '../../../local-tmp/unused-item-spell-stop'),
    mapId: 'Owned',
  })
  t.after(async () => {
    try {
      await server.stop()
    } finally {
      world.close()
    }
  })
  const entity = world.item(1),
    host = world.host,
    token = host.itemSpellSource(entity)
  assert.ok(token)
  assert.equal(api.readOriginalItemSpellSource(token, entity).slots.length, 5)
  return { server, host, token, entity, content: world.content }
}

test('actual Server.stop revokes an existing source token synchronously before a pending load settles', async t => {
  const f = await fixture(t),
    load = deferred()
  f.server.loadingWorld = load.promise
  f.server.merchantInventoryHost = f.host
  f.server.merchantInventoryContent = f.content
  const stopping = f.server.stop()
  let settled = false
  void stopping.then(() => {
    settled = true
  })
  try {
    assert.equal(f.server.stopped, true)
    assert.equal(settled, false)
    assert.equal(f.server.merchantInventoryHost === null, true)
    assert.equal(f.server.merchantInventoryContent === null, true)
    assert.throws(() => f.token.validate(), /host expired/)
    assert.throws(() => f.host.itemSpellSource(f.entity), /host expired/)
    assert.equal(f.server.stop() === stopping, true, 'concurrent shutdown shares the actual pending teardown')
  } finally {
    load.resolve()
    await stopping
  }
  assert.equal(settled, true)
  assert.equal(f.server.merchantInventoryHost === null, true)
})

for (const outcome of ['completed', 'rejected'] as const)
  test(`actual Server.stop revokes a genuine source host assigned during a ${outcome} pending load`, async t => {
    const f = await fixture(t),
      load = deferred()
    f.server.loadingWorld = load.promise
    const stopping = f.server.stop()
    let settled = false
    void stopping.then(() => {
      settled = true
    })
    try {
      assert.equal(f.server.stopped, true)
      assert.equal(f.server.merchantInventoryHost === null, true)
      // Reproduce the late assignment seam after an asynchronous supplier read.
      // The facet itself is genuine and is live until shutdown resumes.
      f.server.merchantInventoryHost = f.host
      f.server.merchantInventoryContent = f.content
      f.token.validate()
      assert.equal(settled, false)
      if (outcome === 'completed') load.resolve()
      else load.reject(Error('owned supplier read failed after stop'))
      await stopping
      assert.equal(settled, true)
      assert.equal(f.server.merchantInventoryHost === null, true)
      assert.equal(f.server.merchantInventoryContent === null, true)
      assert.throws(() => api.readOriginalItemSpellSource(f.token, f.entity), /host expired/)
      assert.throws(() => f.host.itemSpellSource(f.entity), /host expired/)
      assert.equal(f.token.slots.length, 5, 'detached source data remains diagnostic, while its permission is revoked')
      assert.equal(f.server.stop() === stopping, true, 'terminal teardown is not replayed')
      await assert.rejects(f.server.loadWorld(), /twice|stopping/)
    } finally {
      load.resolve()
      await stopping
    }
  })

module.exports = {}
