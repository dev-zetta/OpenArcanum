// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { nativeContainerInventoryFixture } =
  require('./fixtures/native-container-inventory-world.cts') as import('./fixtures/native-container-inventory-world.cts').NativeContainerInventoryFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as ContainerInteractions} from './@openarcanum/agate/src/server/authority/ContainerInteractions';
    export {default as AuthorityNativeContainerInventory} from './@openarcanum/agate/src/server/authority/AuthorityNativeContainerInventory';
    export {default as AuthorityContainerBirths} from './@openarcanum/agate/src/server/authority/AuthorityContainerBirths';
    export {default as AuthorityItemTransactions} from './@openarcanum/agate/src/server/authority/AuthorityItemTransactions';
    export * from './@openarcanum/agate/src/server/authority/OriginalContainerBirthContent';
    export {default as OriginalMerchantInventoryHost} from './@openarcanum/agate/src/server/authority/OriginalMerchantInventoryHost';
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
      sourcefile: 'owned-merchant-inventory-host.ts',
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

const fixture = (t: import('node:test').TestContext) =>
  nativeContainerInventoryFixture(api, t, { nativeItems: true, stockRecipient: true })
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}

test('born Container actions require one exact genuine world binding and retain fixed states', async t => {
  const f = await fixture(t),
    other = await fixture(t),
    ci = new api.ContainerInteractions(f.map),
    fixed = ci.states.get(f.content.stockId)
  assert.ok(fixed)
  assert.throws(() => ci.bindNativeContainers(other.containers, f.ownership), /foreign|uncaptured/)
  assert.throws(() => ci.bindNativeContainers(f.containers, other.ownership), /world/)
  ci.bindNativeContainers(f.containers, f.ownership)
  assert.equal(ci.states.get(f.content.stockId), fixed)
  assert.throws(() => ci.bindNativeContainers(f.containers, f.ownership), /one genuine/)
  const stranger = f.manager.stageEntity('not-a-birth', structuredClone(f.containerCatalog.template.sourceRaw))
  stranger.entity.sourcePath = stranger.entity.id
  stranger.entity.map = f.map
  try {
    ci.states.set(stranger.entity.id, { id: stranger.entity.id, entity: stranger.entity, map: f.map, keyId: 0 })
    assert.equal(ci.states.has(stranger.entity.id), false)
  } finally {
    stranger.dispose()
  }
})

test('only committed genuine births become public actions with frozen metadata and private inspection', async t => {
  const f = await fixture(t),
    ci = new api.ContainerInteractions(f.map)
  ci.bindNativeContainers(f.containers, f.ownership)
  let id = ''
  const tx = f.prepare((draft: any) => {
    id = f.containers.create(3023, 'Owned', [4, 4], draft)
    assert.equal(ci.states.has(id), false)
  })
  assert.equal(ci.states.has(id), false)
  commit(tx)
  const state = ci.states.get(id),
    entity = f.ownership.inventoryOwnerRecord(id).entity
  assert.ok(state)
  assert.equal(state.entity, entity)
  assert.equal(Object.isFrozen(state), true)
  assert.equal(Reflect.set(state, 'keyUseMarker', true), false, 'new metadata cannot be rewritten into key permission')
  ci.states.set(id, { ...state, keyUseMarker: true })
  assert.equal(ci.states.get(id), state, 'private dynamic state replaces an external Map substitution')
  const prepared = ci.prepare(id, f.actor)
  assert.equal(prepared.code, undefined)
  assert.deepEqual(prepared.path, [[3, 4]])
  assert.equal(ci.apply(prepared.pending, f.actor).result.targetId, id)
  assert.deepEqual(ci.inspect(id, f.actor).result.items, [])
  const publicRow = ci.snapshots().find((row: any) => row.id === id)
  assert.equal(publicRow.usable, true)
  assert.equal(Object.hasOwn(publicRow, 'items'), false, 'contents remain in the owner-only Inspect result')
})

test('destroyed, rolled-back and expired source lifetimes refresh action admission without touching fixed targets', async t => {
  const f = await fixture(t),
    ci = new api.ContainerInteractions(f.map)
  ci.bindNativeContainers(f.containers, f.ownership)
  let id = ''
  commit(
    f.prepare((draft: any) => {
      id = f.containers.create(3023, 'Owned', [4, 4], draft)
    }),
  )
  const fixed = ci.states.get(f.content.stockId),
    prepared = ci.prepare(id, f.actor)
  const destruction = f.prepare((draft: any) => f.ownership.stageOwnerDestruction(id, draft))
  destruction.commit()
  assert.equal(ci.states.has(id), false)
  assert.equal(ci.inspect(id, f.actor).code, 'UNKNOWN_TARGET')
  assert.equal(ci.apply(prepared.pending, f.actor).code, 'TARGET_CHANGED')
  destruction.rollback()
  assert.equal(ci.prepare(id, f.actor).code, undefined, 'genuine rollback restores current source action eligibility')
  f.containers.clear()
  assert.equal(ci.states.has(id), false)
  assert.equal(ci.states.get(f.content.stockId), fixed)
  assert.equal(ci.prepare(id, f.actor).code, 'UNKNOWN_TARGET')
  ci.clear()
  assert.equal(ci.states.size, 0)
})
export type {}
