// SPDX-License-Identifier: GPL-3.0-or-later
// Real Manager/ownership/common coordinator and byte-branded owned fixtures.
// This proves composition, not original source-world admission or a drop UI.
import type { ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { originalStockAuthorityFixture } =
  require('./fixtures/authority-stock-refresh.cts') as import('./fixtures/authority-stock-refresh.cts').OwnedStockAuthorityFixture
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as AuthorityOriginalStockGeneration} from './server/authority/AuthorityOriginalStockGeneration';
    export {default as OriginalMerchantInventoryHost} from './server/authority/OriginalMerchantInventoryHost';
    export * from './server/authority/OriginalMerchantInventoryContent'; export * from './server/authority/OriginalGenerators';
    export * from './server/authority/OriginalInventorySources'; export * from './server/authority/OriginalStartup';
    export * from './server/authority/OriginalInventoryRecipeContent'; export * from './server/authority/OriginalItemBirthTerrain';
    export {default as Manager} from './shared/entity/Manager'; export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityGold} from './server/authority/AuthorityGold'; export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths';
    export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as AuthorityWholeItemTransfer} from './server/authority/AuthorityWholeItemTransfer';
    export {default as AuthorityNamedItemTransfers} from './server/authority/AuthorityNamedItemTransfers';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export {default as AuthorityScripts} from './server/authority/AuthorityScripts'; export * from './shared/scripting/ScriptApi';
    export * as objects from '@openarcanum/original-formats/maps/OriginalObject';
    export * as social from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cts';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-named-common-registration.ts',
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
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})

const BORN_NAME = 46001
async function fixture() {
  const f = await originalStockAuthorityFixture(api, {
    // Change native PRO bytes/facts before the real loader and Manager run.
    // No live NAME edit or prototype-only permission manufactures this proof.
    prepareRecipeSource(source) {
      source.replacePrototype(10057, record => {
        record.fields.NAME = BORN_NAME
      })
    },
  })
  const named = new api.AuthorityNamedItemTransfers(f.ownership, f.nativeTransfers, f.gold.transactions)
  const registrations: any[] = [],
    batches: string[][] = [],
    original = f.manager.prepareStagedEntities.bind(f.manager)
  f.manager.prepareStagedEntities = (allocations: any[]) => {
    // Observe/delegate the REAL Manager implementation, including all exact
    // registry/placement preflights. No authored permissive registration.
    const registration = original(allocations)
    registrations.push(registration)
    batches.push(allocations.map(allocation => allocation.entity.id))
    return registration
  }
  return { ...f, named, registrations, batches }
}
function fixedSelection(f: Awaited<ReturnType<typeof fixture>>) {
  const entry = f.ownership.ownedEntries(f.content.stockId)[0],
    view = f.ownership.itemView(entry.id)
  const name = view.entity.base.nameIndex
  assert.equal(Number.isInteger(name), true, 'fixed source item has an explicit native NAME')
  return { id: entry.id as string, entity: view.entity, name: name as number }
}

test('native NAME read composes with a real common Manager birth registration', async () => {
  const f = await fixture(),
    selected = fixedSelection(f),
    before = f.state(),
    registry = f.manager.entities,
    ownership = f.ownership.items,
    pools = f.used(),
    notices = f.notices.length
  let bornId = '',
    bornEntity: any
  const tx = f.prepare((draft: ScriptTransactionDraft) => {
    assert.equal(f.named.findNamed(selected.name, f.content.stockId, draft), selected.id)
    bornId = f.itemBirths.create(10057, f.map.id, [15, 15], draft)
    bornEntity = f.ownership.itemView(bornId, draft).entity
    assert.equal(f.manager.entities.has(bornId), false, 'pending birth is absent from the live registry')
  })
  assert.equal(f.batches.length, 1)
  assert.deepEqual(f.batches[0], [bornId])
  const postRegistry = f.registrations[0].entityRegistry
  assert.ok(postRegistry !== registry, 'real Manager stages a distinct exact registry')
  assert.ok(postRegistry.get(bornId) === bornEntity, 'staged registry owns the exact born allocation')
  assert.ok(f.manager.entities === registry, 'preparation retains the original live registry')
  assert.deepEqual(f.state(), before)
  tx.commit()
  assert.ok(f.manager.entities === postRegistry, 'commit installs the exact real Manager candidate registry')
  assert.ok(
    f.manager.entities.get(selected.entity.id) === selected.entity,
    'fixed selected allocation survives registry replacement',
  )
  assert.ok(f.manager.entities.get(bornId) === bornEntity, 'born allocation is registered exactly once')
  assert.equal(f.notices.length, notices, 'unpublished commit emits no Manager notifications')
  tx.rollback()
  assert.ok(f.manager.entities === registry, 'rollback restores the exact original Manager registry')
  assert.ok(f.ownership.items === ownership, 'rollback restores the exact ownership registry')
  assert.deepEqual(f.state(), before)
  f.assertUsed(pools)
  assert.equal(f.notices.length, notices)
})

function pendingMixed(f: Awaited<ReturnType<typeof fixture>>, draft: ScriptTransactionDraft) {
  // Ordinary Gold service semantics retire the existing captured pile at zero
  // and mint the new one. No raw owner-list or runtime component edit creates
  // this pending allocation, and the real stock Container needs no PC/NPC
  // carry or maintenance fallback.
  const amount = f.gold.amount(f.content.stockId, draft)
  assert.equal(amount > 0, true, 'authored source stock starts with actual Gold')
  f.gold.adjust(f.content.stockId, -amount, draft, f.invocation)
  f.gold.adjust(f.content.stockId, 11, draft, f.invocation)
  const goldEntries = f.ownership
    .ownedEntries(f.content.stockId, draft)
    .filter((entry: any) => f.ownership.itemView(entry.id, draft).entity.base.type === 'Gold')
  assert.equal(goldEntries.length, 1, 'real Gold mutation leaves one pending reciprocal pile')
  const goldId = goldEntries[0].id as string,
    goldEntity = f.ownership.itemView(goldId, draft).entity
  const id = f.itemBirths.create(10057, f.map.id, [15, 15], draft),
    entity = f.ownership.itemView(id, draft).entity
  const transferred = f.nativeTransfers.transfer(id, f.content.stockId, draft, f.invocation)
  assert.equal(transferred.ok, true, 'real source grid and native transfer place the pending item')
  assert.equal(
    f.named.findNamed(BORN_NAME, f.content.stockId, draft),
    id,
    'NAME search selects the actual candidate allocation',
  )
  assert.equal(f.manager.entities.has(id), false, 'pending item remains unpublished')
  assert.equal(f.manager.entities.has(goldId), false, 'pending Gold remains unpublished')
  return { id, entity, goldId, goldEntity }
}

test('pending native NAME selection composes with real Gold and item births in one exact registry', async () => {
  const f = await fixture(),
    before = f.state(),
    registry = f.manager.entities,
    ownership = f.ownership.items,
    pools = f.used(),
    notices = f.notices.length
  let selected: ReturnType<typeof pendingMixed> | undefined
  const tx = f.prepare((draft: ScriptTransactionDraft) => {
    selected = pendingMixed(f, draft)
  })
  assert.equal(f.batches.length, 1)
  assert.deepEqual([...f.batches[0]!].sort(), [selected!.id, selected!.goldId].sort())
  const postRegistry = f.registrations[0].entityRegistry
  assert.ok(postRegistry.get(selected!.id) === selected!.entity, 'real common registry contains selected pending item')
  assert.ok(postRegistry.get(selected!.goldId) === selected!.goldEntity, 'same common registry contains pending Gold')
  assert.ok(f.manager.entities === registry, 'pending lookup does not install the registry')
  assert.deepEqual(f.state(), before)
  tx.commit()
  assert.ok(f.manager.entities === postRegistry, 'commit uses the exact sealed common registry')
  assert.ok(
    f.ownership.itemView(selected!.id).entity === selected!.entity,
    'ownership retains the selected pending item identity',
  )
  assert.ok(
    f.ownership.itemView(selected!.goldId).entity === selected!.goldEntity,
    'ownership retains the exact Gold birth identity',
  )
  assert.equal(f.itemBirths.reviewItem(selected!.entity), true)
  assert.equal(f.gold.reviewGold(selected!.goldEntity), true)
  assert.equal(f.ownership.itemView(selected!.id).parent, f.content.stockId)
  assert.equal(f.gold.amount(f.content.stockId), 11)
  assert.equal(f.notices.length, notices)
  tx.rollback()
  assert.ok(f.manager.entities === registry, 'mixed rollback restores exact Manager registry')
  assert.ok(f.ownership.items === ownership, 'mixed rollback restores exact ownership registry')
  assert.deepEqual(f.state(), before)
  f.assertUsed(pools)
  assert.equal(f.notices.length, notices)
})

test('late failure after pending NAME and mixed registration restores allocation pools, ledger, timers and RNG', async () => {
  const f = await fixture(),
    before = f.state(),
    registry = f.manager.entities,
    ownership = f.ownership.items,
    pools = f.used(),
    notices = f.notices.length
  let selected: ReturnType<typeof pendingMixed> | undefined, witness: any
  const tx = f.prepare((draft: ScriptTransactionDraft) => {
    selected = pendingMixed(f, draft)
    witness = f.itemBirths.sourceMember(selected.entity)
    witness.assertCurrent()
    draft.random(1, 100)
    draft.enqueueHostEvent({ kind: 'original-stock-refresh', nativeType: 22, holderId: f.content.stockId }, 5000)
  }, true)
  assert.throws(() => tx.commit(), /owned late stock fault/)
  assert.ok(f.manager.entities === registry, 'late fault restores exact Manager registry')
  assert.ok(f.ownership.items === ownership, 'late fault restores exact ownership registry')
  assert.deepEqual(f.state(), before)
  f.assertUsed(pools)
  assert.equal(f.notices.length, notices)
  assert.equal(f.itemBirths.reviewItem(selected!.entity), false)
  assert.throws(() => witness.assertCurrent(), /witness|allocation|superseded|source/i)
})

test('shadowed, missing and extra entries in the real candidate registry reject before any publication', async () => {
  for (const mode of ['shadow-fixed', 'missing-pending', 'extra-alias'] as const) {
    const f = await fixture(),
      fixed = fixedSelection(f),
      before = f.state(),
      registry = f.manager.entities,
      ownership = f.ownership.items,
      pools = f.used(),
      notices = f.notices.length
    let id = ''
    const tx = f.prepare((draft: ScriptTransactionDraft) => {
      assert.equal(f.named.findNamed(fixed.name, f.content.stockId, draft), fixed.id)
      id = f.itemBirths.create(10057, f.map.id, [15, 15], draft)
    })
    const candidate = f.registrations[0].entityRegistry
    assert.ok(candidate !== registry, 'tampering targets the actual staged Manager registry')
    if (mode === 'shadow-fixed') candidate.set(fixed.entity.id, f.actor)
    else if (mode === 'missing-pending') candidate.delete(id)
    else candidate.set('owned:unexpected-alias', f.actor)
    assert.throws(() => tx.commit(), /source|registry|registration|superseded|topology|changed/i, mode)
    assert.ok(f.manager.entities === registry, `${mode} preserves exact live Manager registry`)
    assert.ok(f.ownership.items === ownership, `${mode} preserves exact live ownership registry`)
    assert.deepEqual(f.state(), before)
    f.assertUsed(pools)
    assert.equal(f.notices.length, notices)
  }
})

test('an equal-content post-commit registry alias blocks rollback before ownership or allocation writes', async () => {
  const f = await fixture(),
    fixed = fixedSelection(f),
    before = f.state(),
    registry = f.manager.entities,
    pools = f.used()
  let bornId = '',
    bornEntity: any
  const tx = f.prepare((draft: ScriptTransactionDraft) => {
    assert.equal(f.named.findNamed(fixed.name, f.content.stockId, draft), fixed.id)
    bornId = f.itemBirths.create(10057, f.map.id, [15, 15], draft)
    bornEntity = f.ownership.itemView(bornId, draft).entity
  })
  tx.commit()
  const postRegistry = f.manager.entities,
    postOwnership = f.ownership.items,
    scripts = JSON.stringify(f.engine.snapshot()),
    alias = new Map(postRegistry)
  assert.ok(postRegistry === f.registrations[0].entityRegistry, 'commit installs the sealed candidate identity')
  f.manager.entities = alias
  assert.throws(() => tx.rollback(), /source|registry|registration|superseded|topology|changed/i)
  assert.ok(f.manager.entities === alias, 'rejected rollback preserves the newer registry reference')
  assert.ok(f.ownership.items === postOwnership, 'rejected rollback performs no ownership writes')
  assert.ok(alias.get(bornId) === bornEntity, 'rejected rollback retains the exact born allocation')
  assert.equal(JSON.stringify(f.engine.snapshot()), scripts)
  // Repair only the deliberate external test mutation, then use the actual
  // reversible transaction to prove its source proof was not consumed.
  f.manager.entities = postRegistry
  tx.rollback()
  assert.ok(f.manager.entities === registry, 'valid retry restores the original registry identity')
  assert.deepEqual(f.state(), before)
  f.assertUsed(pools)
})
