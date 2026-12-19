// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine encoded source fixtures and actual timers/lifecycle/ownership. No
// retail Source7/native UI acceptance follows from these owned tests.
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
      contents: `export {default as AuthorityOriginalItemDecay} from './@openarcanum/agate/src/server/authority/AuthorityOriginalItemDecay';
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
  nativeContainerInventoryFixture(api, t, { nativeItems: true, stockRecipient: true, retailDecay: true })
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}
const queue = (f: any) => f.scripts.engine.snapshot().scheduled
function bornGround(f: any, delay = 1000): string {
  let id = ''
  commit(
    f.prepare((draft: any) => {
      id = f.itemBirths.create(10057, 'Owned', [70, 71], draft)
      f.decay.schedule(id, delay, draft)
    }),
  )
  return id
}

test('actual ordinary recipe item held in a genuine3023 Container stays decay-eligible and destroys at candidate time', async t => {
  const f = await fixture(t)
  let owner = '',
    item = ''
  commit(
    f.prepare((draft: any) => {
      owner = f.containers.create(3023, 'Owned', [12, 13], draft)
      item = f.itemBirths.create(10057, 'Owned', [70, 71], draft)
      assert.equal(f.nativeTransfers.transfer(item, owner, draft, f.invocation).ok, true)
      assert.equal(f.ownership.itemView(item, draft).parent, owner)
      assert.equal(f.decay.cancel(item, draft), false, 'actual runtime3043-minus20 retains native3023 eligibility')
      assert.equal(typeof f.decay.schedule(item, 8, draft), 'string')
    }),
  )
  assert.equal(queue(f).length, 1)
  assert.equal(queue(f)[0].event.holderId, item)
  const before = f.state(),
    tx = f.scripts.engine.prepareAdvance(1)
  assert.equal(f.ownership.isDestroyed(item), false)
  tx.commit()
  assert.equal(f.ownership.isDestroyed(item), true)
  assert.equal(queue(f).length, 0)
  tx.rollback()
  assert.deepEqual(f.state(), before, 'timer, source owner and real destruction rewind together')
})

test('a real native transfer from junk Container to PC cancels ordinary-item decay without inventing flags', async t => {
  const f = await fixture(t)
  let owner = '',
    item = ''
  commit(
    f.prepare((draft: any) => {
      owner = f.containers.create(3023, 'Owned', [12, 13], draft)
      item = f.itemBirths.create(10057, 'Owned', [70, 71], draft)
      assert.equal(f.nativeTransfers.transfer(item, owner, draft, f.invocation).ok, true)
      f.decay.schedule(item, 1000, draft)
    }),
  )
  assert.equal(queue(f).length, 1)
  commit(
    f.prepare((draft: any) => {
      assert.equal(f.nativeTransfers.transfer(item, f.actor.sourcePath, draft, f.invocation).ok, true)
      assert.equal(f.ownership.itemView(item, draft).parent, f.actor.sourcePath)
      assert.equal(f.decay.schedule(item, 1000, draft), null, 'the actual controlled PC is not native3023')
    }),
  )
  assert.equal(queue(f).length, 0)
  assert.equal(f.ownership.itemView(item).parent, f.actor.sourcePath)
})

test('foreign and shadowed Merchant hosts cannot manufacture ordinary decay source authority', async t => {
  const f = await fixture(t),
    foreign = await fixture(t),
    options = {
      ownership: f.ownership,
      lifecycle: f.lifecycle,
      merchant: f.host,
      initialProcessCount: 1,
      editor: false,
      clockIdentity: 'owned-native-container-item-decay-zero-origin',
      dateTime: () => ({ days: 0, milliseconds: 0 }),
      assertDraft: (draft: any) => f.scripts.engine.assertDraft(draft),
    }
  assert.throws(() => new api.AuthorityOriginalItemDecay({ ...options, merchant: foreign.host }), /another world|world/)
  assert.throws(
    () =>
      new api.AuthorityOriginalItemDecay({
        ...options,
        merchant: Object.create(api.OriginalMerchantInventoryHost.prototype),
      }),
    /expired|world/,
  )
  const template = f.catalog.templates.find((row: any) => row.basicPrototypeId === 10057),
    fake = f.manager.stageEntity('unreviewed-item', structuredClone(template.sourceRaw))
  Object.defineProperty(fake.entity, 'sourcePath', { value: fake.entity.id, configurable: true })
  fake.entity.map = f.map
  const before = f.scripts.engine.snapshot(),
    saved = structuredClone(before)
  saved.nextCall = 2
  saved.scheduled = [
    {
      id: 'call:1',
      dueMs: 1,
      event: { kind: 'original-item-decay', nativeType: 25, holderId: fake.entity.sourcePath, scheduledAtSeconds: 0 },
    },
  ]
  let calls = 0
  f.host.assertSourceWorld = () => {
    calls++
  }
  f.host.sourceContentIdentity = () => {
    calls++
    return 'invented'
  }
  f.host.itemDecaySource = () => {
    calls++
    return { itemFlags: 0 }
  }
  try {
    assert.throws(
      () => f.decay.validateQueue(saved, new Map([[fake.entity.sourcePath, { entity: fake.entity }]])),
      /source profiles/,
    )
    assert.equal(calls, 0, 'captured genuine implementations bypass own source-method shadows')
    assert.deepEqual(f.scripts.engine.snapshot(), before)
  } finally {
    delete f.host.assertSourceWorld
    delete f.host.sourceContentIdentity
    delete f.host.itemDecaySource
    fake.dispose()
  }
})

test('fresh genuine ordinary birth resources authenticate a saved queue before publication and expire on discard', async t => {
  const f = await fixture(t),
    item = bornGround(f),
    state = f.state(),
    fresh = await fixture(t),
    sectors = new api.AuthoritySectorPlacement()
  assert.equal(fresh.ownership.itemView(item), null)
  assert.throws(() => fresh.decay.validateQueue(state.scripts), /source profiles/)
  const resources = fresh.itemBirths.stageRestore(state.itemBirths, state.ownership),
    money = fresh.gold.stageRestore(state.currency, state.ownership)
  const registration = fresh.transactions.prepareRegistration([...resources.allocations, ...money.allocations])
  let script: any
  try {
    const born = resources.prepare(registration, sectors),
      currency = money.prepare(sectors, born.universe, registration)
    fresh.decay.validateQueue(state.scripts, born.universe.records)
    script = fresh.scripts.engine.prepareRestore(state.scripts, (id: string) => {
      const object = born.getObject(id)
      if (object !== undefined) return object
      const pile = currency.getObject(id)
      return pile === undefined ? fresh.scripts.engine.host.getObject(id) : pile
    })
    script.rollback()
    script = null
    const scalar = fresh.decay.prepareRestore(state.decay)
    scalar.discard()
  } finally {
    script?.rollback()
    resources.discard()
    money.discard()
  }
  assert.equal(fresh.ownership.itemView(item), null)
  assert.equal(queue(fresh).length, 0)
  assert.throws(() => fresh.decay.validateQueue(state.scripts), /source profiles/)
})

export type {}
