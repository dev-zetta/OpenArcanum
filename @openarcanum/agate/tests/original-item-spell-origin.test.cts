// SPDX-License-Identifier: GPL-3.0-or-later
// Historical source provenance uses genuine catalogs, birth/ownership restore,
// and the real reference candidate. It never grants a live Use capability.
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
  const entry = `export {default as OriginalMerchantInventoryHost} from './server/authority/OriginalMerchantInventoryHost';
    export * from './server/authority/OriginalMerchantInventoryHost'; export * from './server/authority/OriginalMerchantInventoryContent';
    export * from './server/authority/OriginalGenerators'; export * from './server/authority/OriginalInventorySources'; export * from './server/authority/OriginalStartup';
    export {originalStartingInventoryEcsItemMatches} from './server/authority/OriginalStartingInventoryEcs';
    export * from './server/authority/OriginalInventoryRecipeContent'; export * from './server/authority/OriginalItemBirthTerrain';
    export * from './server/trade/OriginalInventoryGrid'; export {default as Manager} from './shared/entity/Manager';
    export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityItemTransactions} from './server/authority/AuthorityItemTransactions'; export * from './server/authority/AuthorityItemTransactions';
    export {default as AuthorityGold} from './server/authority/AuthorityGold'; export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as AuthorityNpcBirths} from './server/authority/AuthorityNpcBirths'; export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths';
    export * from './server/authority/AuthorityItemBirths'; export {default as AuthorityWholeItemTransfer} from './server/authority/AuthorityWholeItemTransfer';
    export {initializeOriginalBirthPrototypes} from './server/authority/OriginalInventoryRecipePrototypes';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement'; export {default as AuthorityScripts} from './server/authority/AuthorityScripts';
    export {default as References} from './server/authority/AuthorityRuntimeReferences'; export * from './server/authority/AuthorityReferenceUniverse';
    export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope';
    export * as objects from '../../asset-converter/lib/src/maps/OriginalObject.cts'; export * as social from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cts';`
  const built = await build({
    stdin: {
      contents: entry,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'original-item-spell-origin-tests.ts',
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
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
async function fixture(
  t: import('node:test').TestContext,
  options: { nativeItems?: boolean; itemBirths?: boolean } = {},
) {
  const f = await originalItemSpellWorld(api, options),
    maps = new Map([['Owned', f.map]])
  api.bindAuthorityWorld(maps, f.map)
  const initial = api.captureAuthorityReferenceInitialWorld({
      manager: f.manager,
      maps,
      player: f.actor,
      modernInitial: [...f.manager.entities.values()].filter(row => row !== f.actor),
      contentIdentity: 'a'.repeat(64),
    }),
    universe = (extra = {}) =>
      api.captureAuthorityReferenceUniverse({
        initial,
        itemBirths: f.itemBirths,
        gold: f.gold,
        npcBirths: f.births,
        ...extra,
      }),
    references = new api.References({
      manager: f.manager,
      maps,
      universe: universe(),
      namespace: '4'.repeat(32),
      contentIdentity: 'a'.repeat(64),
      currentMap: () => ({ mapId: 'Owned', nativeMapId: 1 }),
    })
  f.scripts.engine.host.prepareFinalizedWorld = (draft: any, context: { restoring: boolean }) => {
    if (context.restoring) return undefined
    const value = f.gold.transactions.finalCandidate(draft),
      final = value ? api.readAuthorityItemFinalCandidate(value, f.gold.transactions) : null
    return references.prepareUniverse(
      final?.entityRegistry ?? f.manager.entities,
      universe(value ? { itemCandidate: { transactions: f.gold.transactions, value } } : {}),
      final?.registration,
    )
  }
  const capture = (entity: any) =>
      f.host.captureItemSpellOrigin(f.host.itemSpellSource(entity), { references, manager: f.manager }),
    read = (cap: any, context?: any) => api.readOriginalItemSpellOrigin(cap, f.host, context),
    create = () => {
      let id = ''
      const tx = f.prepare((draft: any) => {
        id = f.itemBirths.create(10059, 'Owned', [20, 22], draft)
      })
      tx.commit()
      tx.flushEffects()
      return f.manager.entities.get(id)
    },
    save = () => ({ ...f.state(), references: references.snapshot() })
  const restore = (saved: any) => {
    const birthResources = f.itemBirths.stageRestore(saved.itemBirths, saved.ownership),
      goldResources = f.gold.stageRestore(saved.currency, saved.ownership),
      sectors = new api.AuthoritySectorPlacement(),
      registration = f.manager.prepareStagedEntities([...birthResources.allocations, ...goldResources.allocations]),
      item = birthResources.prepare(registration, sectors),
      gold = goldResources.prepare(sectors, item.universe, registration),
      sector = sectors.prepare(),
      scripts = f.scripts.engine.prepareRestore(saved.scripts, (id: string) => {
        const born = item.getObject(id)
        if (born !== undefined) return born
        const pile = gold.getObject(id)
        return pile === undefined ? f.scripts.engine.host.getObject(id) : pile
      }),
      refs = references.prepareRestore(
        saved.references,
        registration.entityRegistry,
        universe({ registration, ownershipUniverse: gold.universe, goldOwnershipUniverse: gold.universe }),
        registration,
      ),
      parts = [
        registration,
        gold.ownership,
        sector,
        item.metadata,
        gold.currency,
        { apply: () => scripts.commit(), rollback: () => scripts.rollback() },
        refs,
      ]
    let applied = 0,
      published = false
    const context = (phase = 'before') => ({
      references,
      manager: f.manager,
      registry: registration.entityRegistry,
      allocations: refs.allocations,
      universe: gold.universe,
      phase,
    })
    return {
      refs,
      item,
      context,
      apply() {
        refs.preflightApply()
        try {
          for (const part of parts) {
            part.apply()
            applied++
          }
        } catch (error) {
          while (applied) parts[--applied].rollback()
          throw error
        }
      },
      rollback() {
        assert.equal(published, false)
        while (applied) parts[--applied].rollback()
      },
      publish() {
        registration.publish()
        published = true
        scripts.flushEffects()
        refs.publish()
      },
      discard() {
        if (published) return
        while (applied) parts[--applied].rollback()
        scripts.rollback()
        refs.discard()
        birthResources.discard()
        goldResources.discard()
      },
    }
  }
  t.after(() => {
    references.dispose()
    initial.dispose()
    f.close?.()
  })
  return { f, references, create, capture, read, save, restore }
}
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}

test('a genuine born origin retains exact fields after Destroy while the live Use facet expires', async t => {
  const q = await fixture(t),
    item = q.create(),
    facet = q.f.host.itemSpellSource(item),
    cap = q.capture(item),
    before = q.read(cap)
  const history = q.f.itemBirths.sourceHistory(item.sourcePath)
  assert.equal(api.readOriginalItemBirthHistory(history).template.prototypeId, item.base.prototype)
  commit(q.f.prepare((draft: any) => q.f.lifecycle.destroy(item.sourcePath, draft, q.f.invocation)))
  assert.throws(() => api.readOriginalItemSpellSource(facet), /destroyed|activation/)
  assert.deepEqual(q.read(cap), before)
  assert.equal(q.read(cap).snapshot.kind, 'item-birth')
  assert.deepEqual(q.read(cap).facts.slots, [150, 10000, 10000, 10000, 10000])
  assert.equal(q.read(cap).facts.complexity, -65)
  assert.equal(q.f.ownership.isDestroyed(item.sourcePath), true)
  assert.equal(Object.isFrozen(q.read(cap).snapshot.birth.location), true)
  assert.throws(() => api.readOriginalItemBirthHistory({ ...history }), /genuine/)
  assert.throws(() => api.readOriginalItemSpellOrigin({ ...cap }, q.f.host), /genuine/)
})
test('a fixed origin joins its exact private source and survives a committed native tombstone', async t => {
  const q = await fixture(t, { itemBirths: false }),
    item = q.f.item(1),
    cap = q.capture(item),
    before = q.read(cap)
  assert.equal(before.snapshot.kind, 'fixed')
  assert.equal(before.snapshot.birth, null)
  commit(q.f.prepare((draft: any) => q.f.lifecycle.destroy(item.sourcePath, draft, q.f.invocation)))
  assert.deepEqual(q.read(cap), before)
  assert.throws(() => q.f.host.itemSpellSource(item), /destroyed|activation/)
})
test('same-service consumed restore authenticates before and installed phases and survives reference publication', async t => {
  const q = await fixture(t),
    item = q.create(),
    cap = q.capture(item),
    snapshot = q.read(cap).snapshot
  commit(q.f.prepare((draft: any) => q.f.lifecycle.destroy(item.sourcePath, draft, q.f.invocation)))
  const saved = q.save(),
    restore = q.restore(saved)
  try {
    const restored = q.f.host.restoreItemSpellOrigin(structuredClone(snapshot), restore.context())
    assert.deepEqual(q.read(restored, restore.context()).facts, q.read(cap).facts)
    restore.apply()
    assert.deepEqual(q.read(restored, restore.context('installed')).snapshot, snapshot)
    restore.publish()
    assert.deepEqual(q.read(restored).snapshot, snapshot)
    assert.throws(() => q.read(restored, restore.context('installed')), /expired|allocation candidate/)
  } finally {
    restore.discard()
  }
})
test('a fresh world joins consumed birth declarations to the genuine restore universe', async t => {
  const a = await fixture(t),
    item = a.create(),
    snapshot = a.read(a.capture(item)).snapshot
  commit(a.f.prepare((draft: any) => a.f.lifecycle.destroy(item.sourcePath, draft, a.f.invocation)))
  const saved = a.save(),
    b = await fixture(t),
    restore = b.restore(saved)
  try {
    const cap = b.f.host.restoreItemSpellOrigin(structuredClone(snapshot), restore.context())
    assert.equal(b.read(cap, restore.context()).facts.complexity, -65)
    restore.apply()
    restore.publish()
    assert.equal(b.read(cap).snapshot.sourceId, item.sourcePath)
    assert.equal(b.f.ownership.isDestroyed(item.sourcePath), true)
    assert.throws(() => b.f.host.itemSpellSource(b.f.manager.entities.get(item.sourcePath)), /destroyed|activation/)
  } finally {
    restore.discard()
  }
})
test('a discarded restore candidate revokes its historical birth witness and origin context', async t => {
  const a = await fixture(t),
    item = a.create(),
    snapshot = a.read(a.capture(item)).snapshot,
    saved = a.save(),
    b = await fixture(t),
    restore = b.restore(saved)
  const history = b.f.itemBirths.sourceHistory(item.sourcePath, restore.item.universe),
    cap = b.f.host.restoreItemSpellOrigin(snapshot, restore.context())
  restore.discard()
  assert.throws(() => api.readOriginalItemBirthHistory(history), /expired|revoked|unreviewed/)
  assert.throws(() => b.read(cap, restore.context()), /expired|candidate/)
  assert.throws(() => b.read(cap), /reference|allocation/)
})
test('retained inactive birth history is data only and a prebirth rewind cannot authorize its old run incarnation', async t => {
  const q = await fixture(t),
    initial = q.save(),
    item = q.create(),
    cap = q.capture(item),
    snapshot = q.read(cap).snapshot,
    restore = q.restore(initial)
  try {
    restore.apply()
    restore.publish()
    const history = q.f.itemBirths.sourceHistory(item.sourcePath),
      read = api.readOriginalItemBirthHistory(history)
    assert.equal(read.active, false)
    assert.equal(read.declaration.id, item.sourcePath)
    assert.equal(q.f.itemBirths.isActive(item.sourcePath), false)
    assert.throws(() => q.f.host.itemSpellSource(item), /inactive/)
    assert.throws(() => q.read(cap), /reference|allocation|incarnation/)
    const candidate = q.restore(q.save())
    try {
      assert.throws(
        () => q.f.host.restoreItemSpellOrigin(snapshot, candidate.context()),
        /reference|allocation|incarnation/,
      )
    } finally {
      candidate.discard()
    }
  } finally {
    restore.discard()
  }
})
test('canonical prototype drift cannot be blessed by retaining the historical declaration', async t => {
  const q = await fixture(t),
    item = q.create(),
    cap = q.capture(item),
    prototype = q.f.manager.prototypes.get(String(item.base.prototype)),
    weight = prototype.item.weight
  prototype.item.weight++
  try {
    assert.throws(() => q.read(cap), /prototype|serialized/)
  } finally {
    prototype.item.weight = weight
  }
  const canonical = q.f.manager.prototypes.get(String(item.base.prototype))
  q.f.manager.prototypes.set(String(item.base.prototype), {})
  try {
    assert.throws(() => q.read(cap), /prototype|allocation or component identity/)
  } finally {
    q.f.manager.prototypes.set(String(item.base.prototype), canonical)
  }
})
test('forged declaration, catalog, reference incarnation and source ID are refused without minting Use', async t => {
  const q = await fixture(t),
    item = q.create(),
    snapshot = q.read(q.capture(item)).snapshot,
    restore = q.restore(q.save())
  try {
    for (const change of [
      (row: any) => row.birth.location[0]++,
      (row: any) => (row.catalogIdentity = 'f'.repeat(64)),
      (row: any) => row.reference.incarnation++,
      (row: any) => (row.reference.originKey = '0'.repeat(64)),
      (row: any) => (row.sourceId = 'authority:item:60000'),
    ]) {
      const forged = structuredClone(snapshot)
      change(forged)
      assert.throws(
        () => q.f.host.restoreItemSpellOrigin(forged, restore.context()),
        /history|historical|declaration|reference|retained/,
      )
    }
  } finally {
    restore.discard()
  }
})
test('untrusted historical snapshot accessors, proxies and cloned universes do not run getters or gain provenance', async t => {
  const q = await fixture(t),
    item = q.create(),
    snapshot = q.read(q.capture(item)).snapshot,
    restore = q.restore(q.save())
  let reads = 0
  try {
    const accessor = structuredClone(snapshot)
    Object.defineProperty(accessor, 'birth', {
      get() {
        reads++
        throw Error('untrusted')
      },
    })
    assert.throws(() => q.f.host.restoreItemSpellOrigin(accessor, restore.context()), /own data/)
    assert.throws(
      () =>
        q.f.host.restoreItemSpellOrigin(
          new Proxy(snapshot, {
            getPrototypeOf() {
              reads++
              throw Error('untrusted')
            },
          }),
          restore.context(),
        ),
      /plain bounded/,
    )
    assert.equal(reads, 0)
    assert.throws(
      () =>
        q.f.host.restoreItemSpellOrigin(snapshot, {
          ...restore.context(),
          universe: { ...restore.item.universe, nativeItems: {} },
        }),
      /unreviewed|history/,
    )
  } finally {
    restore.discard()
  }
})
test('a forged birth history callback and disposed genuine owner cannot authorize saved origins', async t => {
  const q = await fixture(t),
    item = q.create(),
    snapshot = q.read(q.capture(item)).snapshot,
    restore = q.restore(q.save())
  const fake = new api.OriginalMerchantInventoryHost({
    ...q.f.hostOptions,
    itemSourceHistory: () => ({ profile: 'original-item-birth-history-v1', version: 1 }),
  })
  try {
    assert.throws(() => fake.restoreItemSpellOrigin(snapshot, restore.context()), /genuine retained/)
  } finally {
    fake.disposeItemSpellSources()
    restore.discard()
  }
  const cap = q.capture(item)
  q.f.host.disposeItemSpellSources()
  assert.throws(() => q.read(cap), /expired/)
})
test('a genuine matching declaration from another world cannot authorize this world origin', async t => {
  const a = await fixture(t),
    b = await fixture(t),
    item = a.create(),
    other = b.create(),
    snapshot = a.read(a.capture(item)).snapshot,
    foreignHistory = b.f.itemBirths.sourceHistory(other.sourcePath),
    saved = a.save(),
    restore = a.restore(saved),
    host = new api.OriginalMerchantInventoryHost({ ...a.f.hostOptions, itemSourceHistory: () => foreignHistory })
  assert.equal(
    api.readOriginalItemBirthHistory(foreignHistory).declaration.id,
    item.sourcePath,
    'the foreign declaration intentionally has the same serialized identity',
  )
  try {
    assert.throws(() => api.readOriginalItemBirthHistory(foreignHistory, a.f.ownership), /ownership world/)
    assert.throws(() => host.restoreItemSpellOrigin(snapshot, restore.context()), /ownership world/)
  } finally {
    host.disposeItemSpellSources()
    restore.discard()
  }
})
