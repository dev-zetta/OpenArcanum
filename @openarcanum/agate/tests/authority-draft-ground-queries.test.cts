// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const fixtures =
  require('./fixtures/authority-source-ground-world.cts') as import('./fixtures/authority-source-ground-world.cts').OwnedAuthoritySourceGroundWorldFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `
    export {default as Ground} from './server/authority/AuthoritySourceGroundOrder';
    export {default as DraftGround} from './server/authority/AuthorityDraftGroundQueries';
    export {default as References} from './server/authority/AuthorityRuntimeReferences';
    export * from './server/authority/AuthorityReferenceUniverse'; export * from './server/authority/AuthorityWorldScope';
    export * from './server/authority/OriginalSourceHistory'; export * from './server/authority/OriginalRuntimeReferences';
    export * from './server/authority/OriginalGroundReferences'; export * from './server/authority/OriginalGroundSources';
    export * from './server/authority/OriginalInventoryRecipeContent'; export * from './server/authority/OriginalItemBirthTerrain';
    export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths';
    export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityItemTransactions,readAuthorityItemFinalCandidate} from './server/authority/AuthorityItemTransactions';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';
    export {default as Manager} from './shared/entity/Manager';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'draft-ground-queries.ts',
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
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
async function fixture(t: import('node:test').TestContext) {
  const f = await fixtures.createAuthoritySourceGroundWorld(api, { births: true })
  t.after(() => f.close())
  const order = f.boot(),
    queries = new api.DraftGround({
      ownership: f.ownership,
      references: f.references,
      ground: order,
      maps: f.maps,
      assertDraft(draft: ScriptTransactionDraft) {
        f.engine.assertDraft(draft)
      },
    })
  const lifecycle = new api.AuthorityItemLifecycle({
    ownership: f.ownership,
    reviewItem: (entity: any) => f.births.reviewItem(entity),
    invokeHook() {
      return true
    },
  })
  Object.assign(f, { order, queries, lifecycle })
  return f
}
function ids(rows: readonly any[]) {
  return rows.map(row => row.id)
}

test('native query reads staged births before registry sealing and never mutates the loaded list', async t => {
  const f = await fixture(t),
    before = f.order.snapshot()
  const born = f.createBirth((draft: ScriptTransactionDraft, entity: any, id: string) => {
    assert.equal(f.references.handleFor(entity), null)
    const rows = f.queries.query(f.map.id, [131, 258], 0x7fe0, draft)
    assert.equal(
      rows.some((row: any) => row.id === id && row.entity === entity),
      true,
    )
    assert.equal(rows.find((row: any) => row.id === id).prototypeId, entity.base.prototype)
    assert.equal(f.references.handleFor(entity), null)
    assert.deepEqual(f.order.snapshot(), before)
  })
  born.tx.rollback()
  assert.deepEqual(f.order.snapshot(), before)
  assert.equal(f.manager.entities.has(born.id), false)
})

test('pickup removes the current draft node and a real forced drop reinserts it at current native pose', async t => {
  const f = await fixture(t),
    before = f.order.snapshot()
  const born = f.createBirth((draft: ScriptTransactionDraft, _entity: any, id: string) => {
    assert.equal(ids(f.queries.query(f.map.id, [131, 258], 0x7fe0, draft)).includes(id), true)
    f.ownership.stageItemPickup(id, f.player.sourcePath, draft)
    f.ownership.stageItemInsertion(id, f.player.sourcePath, 0, draft)
    assert.equal(ids(f.queries.query(f.map.id, [131, 258], 0x7fe0, draft)).includes(id), false)
    const removed = f.lifecycle.forceRemove(id, f.player.sourcePath, draft, {
      scriptId: 'owned:query-test',
      playerId: '0',
    })
    f.ownership.finishDrop(id, removed, { mapId: f.map.id, location: [132, 258] }, draft)
    assert.equal(ids(f.queries.query(f.map.id, [131, 258], 0x7fe0, draft)).includes(id), false)
    assert.equal(ids(f.queries.query(f.map.id, [132, 258], 0x7fe0, draft)).includes(id), true)
  })
  born.tx.rollback()
  assert.deepEqual(f.order.snapshot(), before)
})

test('multiple native births keep insertion order, while Destroy marking filters without resplicing survivors', async t => {
  const f = await fixture(t),
    before = f.order.snapshot()
  let first = '',
    second = '',
    third = ''
  const tx = f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
    first = f.births.create(10057, f.map.id, [131, 258], draft)
    second = f.births.create(10057, f.map.id, [131, 258], draft)
    third = f.births.create(10057, f.map.id, [131, 258], draft)
    const bornOnly = () =>
      ids(f.queries.query(f.map.id, [131, 258], 0x7fe0, draft)).filter(id => [first, second, third].includes(id))
    assert.deepEqual(bornOnly(), [first, second, third])
    f.lifecycle.destroy(second, draft, { scriptId: 'owned:query-test' })
    assert.equal(f.ownership.isDestroyed(second, draft), true)
    assert.deepEqual(bornOnly(), [first, third])
  })
  tx.rollback()
  assert.deepEqual(f.order.snapshot(), before)
})

test('Container mask excludes a known staged item while item mask includes its actual native type', async t => {
  const f = await fixture(t)
  const born = f.createBirth((draft: ScriptTransactionDraft, _entity: any, id: string) => {
    const rows = f.queries.query(f.map.id, [131, 258], 4, draft)
    assert.equal(
      rows.every((row: any) => row.typeId === 2),
      true,
    )
    assert.equal(
      rows.some((row: any) => row.id === id),
      false,
    )
    const items = f.queries.query(f.map.id, [131, 258], 0x7fe0, draft)
    assert.equal(
      items.some((row: any) => row.id === id),
      true,
    )
    assert.equal(
      items.every((row: any) => row.typeId >= 5 && row.typeId <= 14),
      true,
    )
    assert.equal(
      items.some((row: any) => row.typeId === 15),
      false,
    )
  })
  born.tx.rollback()
})

test('foreign and revoked drafts refuse query without installing candidate links', async t => {
  const f = await fixture(t),
    foreign = await fixture(t),
    before = f.order.snapshot()
  assert.throws(
    () =>
      new api.DraftGround({
        ownership: f.ownership,
        references: foreign.references,
        ground: foreign.order,
        maps: f.maps,
        assertDraft(draft: ScriptTransactionDraft) {
          f.engine.assertDraft(draft)
        },
      }),
    /foreign.*world/,
  )
  assert.throws(
    () =>
      foreign.engine.prepareDraft((draft: ScriptTransactionDraft) => {
        f.queries.query(f.map.id, [131, 258], 0x7fe0, draft)
      }),
    /draft|transaction/i,
  )
  let retained: ScriptTransactionDraft
  const tx = f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
    retained = draft
  })
  assert.throws(() => f.queries.query(f.map.id, [131, 258], 0x7fe0, retained!), /draft|transaction|expired/i)
  tx.rollback()
  assert.deepEqual(f.order.snapshot(), before)
})

test('a reentrant source flag read cannot publish a stale materialized item prefix', async t => {
  const f = await fixture(t),
    before = f.order.snapshot()
  let changed = false,
    active: ScriptTransactionDraft | undefined
  f.engine.host.isOff = () => {
    if (active && !changed) {
      changed = true
      f.births.create(10057, f.map.id, [131, 258], active)
    }
    return false
  }
  assert.throws(
    () =>
      f.createBirth((draft: ScriptTransactionDraft) => {
        active = draft
        f.queries.query(f.map.id, [131, 258], 0x7fe0, draft)
      }),
    /prefix changed during query/,
  )
  assert.equal(changed, true)
  assert.deepEqual(f.order.snapshot(), before)
})
