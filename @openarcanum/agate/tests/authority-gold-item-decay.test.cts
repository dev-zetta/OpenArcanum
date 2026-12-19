// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createAuthorityGoldWorld } =
  require('./fixtures/authority-gold-world.cts') as import('./fixtures/authority-gold-world.cts').AuthorityGoldWorldFixtures
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents: `
    export {default as AuthorityGold} from './server/authority/AuthorityGold';
    export {default as AuthorityOriginalItemDecay} from './server/authority/AuthorityOriginalItemDecay';
    export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export {captureOriginalItemBirthTerrain} from './server/authority/OriginalItemBirthTerrain';
    export * from './server/trade/OriginalInventoryGrid';
    export {default as Manager} from './shared/entity/Manager';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'gold-item-decay.ts',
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
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}
function queue(engine: any) {
  return engine.snapshot().scheduled.map((row: any) => ({ id: row.id, dueMs: row.dueMs, event: row.event }))
}
async function fixture(t: import('node:test').TestContext) {
  const f = await createAuthorityGoldWorld(api, { sourceGrid: true, merchantGold: null, ballastWeight: 0 })
  f.engine.dispose()
  let decay: any,
    lateFailure = false
  const engine = new api.ScriptEngine({
    resolver: {
      contentIdentity: 'owned-gold-decay',
      resolve() {
        return undefined
      },
    },
    host: {
      getObject(id: string, draft?: ScriptTransactionDraft) {
        const view = f.ownership.itemView(id, draft),
          actual =
            view?.entity ??
            (id === '0' || id === f.actor.sourcePath ? f.actor : id === 'merchant' ? f.merchant : undefined)
        return actual
          ? {
              id,
              type: actual.base.type,
              prototype: actual.base.prototype,
              location: view?.location ?? [actual.base.location.x, actual.base.location.y],
            }
          : null
      },
      items: f.lifecycle,
      isOff: () => false,
      prepareObjectWrites() {
        return { apply() {}, rollback() {} }
      },
      emitPresentation() {},
      dispatchHostEvent(event: any, draft: ScriptTransactionDraft) {
        decay.dispatch(event, draft)
        if (lateFailure)
          draft.enlist({
            apply() {
              throw Error('late Gold decay')
            },
            rollback() {},
          })
      },
      finalizeDraft(draft: ScriptTransactionDraft) {
        f.gold.finalizeDraft(draft)
        f.ownership.finalizeDraft(draft)
      },
    },
  })
  decay = new api.AuthorityOriginalItemDecay({
    ownership: f.ownership,
    lifecycle: f.lifecycle,
    gold: f.gold,
    initialProcessCount: 1,
    editor: false,
    clockIdentity: 'owned-gold-zero-origin',
    dateTime(draft: ScriptTransactionDraft) {
      const ms = draft.gameClockMs()
      return { days: Math.floor(ms / 86400000), milliseconds: ms % 86400000 }
    },
    assertDraft(draft: ScriptTransactionDraft) {
      engine.assertDraft(draft)
    },
  })
  t.after(() => {
    engine.dispose()
    decay.dispose()
    f.gold.clear()
    f.ownership.clear()
  })
  const prepare = (action: (draft: ScriptTransactionDraft) => void) => engine.prepareDraft(action)
  const birth = (delay = 100): string => {
    let id = ''
    commit(
      prepare(draft => {
        f.gold.adjust('merchant', 7, draft, f.invocation)
        id = f.gold.recipientPile('merchant', draft).id
        const token = f.lifecycle.forceRemove(id, 'merchant', draft, f.invocation)
        f.ownership.finishDrop(id, token, { mapId: f.map.id, location: [8, 8] }, draft)
        decay.schedule(id, delay, draft)
      }),
    )
    return id
  }
  return {
    ...f,
    engine,
    decay,
    prepare,
    birth,
    failLate() {
      lateFailure = true
    },
  }
}

test('only a genuine same-world Gold service grants a decay source profile', async t => {
  const f = await fixture(t),
    other = await fixture(t)
  const base = {
    ownership: f.ownership,
    lifecycle: f.lifecycle,
    initialProcessCount: 1,
    editor: false,
    clockIdentity: 'owned-gold-zero-origin',
    dateTime: () => ({ days: 0, milliseconds: 0 }),
    assertDraft() {},
  }
  assert.throws(() => new api.AuthorityOriginalItemDecay(base), /source profile/)
  assert.throws(() => new api.AuthorityOriginalItemDecay({ ...base, gold: other.gold }), /another inventory world/)
  assert.throws(
    () => new api.AuthorityOriginalItemDecay({ ...base, gold: { ownership: f.ownership } }),
    /another inventory world/,
  )
  assert.equal(queue(f.engine).length, 0)
  commit(
    f.prepare(draft => {
      assert.equal(f.decay.schedule('pc-gold', 100, draft), null)
      assert.equal(f.decay.cancel('pc-gold', draft), true)
    }),
  )
  assert.equal(queue(f.engine).length, 0)
})

test('a real retained Gold birth schedules before publication and decay destroys it at candidate game time', async t => {
  const f = await fixture(t),
    id = f.birth(8)
  assert.equal(f.ownership.itemView(id).parent, null)
  assert.equal(f.gold.amount(id), 7)
  assert.deepEqual(
    queue(f.engine).map((row: any) => [row.dueMs, row.event.holderId, row.event.scheduledAtSeconds]),
    [[8, id, 0]],
  )
  f.decay.validateQueue(f.engine.snapshot())
  const ownership = f.ownership.checkpointStates(),
    currency = f.gold.checkpoint(),
    scripts = f.engine.snapshot()
  const tx = f.engine.prepareAdvance(1)
  assert.equal(f.ownership.isDestroyed(id), false)
  tx.commit()
  assert.equal(f.ownership.isDestroyed(id), true)
  assert.equal(
    f.hooks.some((row: any) => row.id === id && row.point === 2),
    true,
  )
  assert.equal(queue(f.engine).length, 0)
  tx.rollback()
  assert.deepEqual(f.ownership.checkpointStates(), ownership)
  assert.deepEqual(f.gold.checkpoint(), currency)
  assert.deepEqual(f.engine.snapshot(), scripts)
})

test('candidate Gold pickup cancels the same timer only after current parent eligibility changes', async t => {
  const f = await fixture(t),
    id = f.birth(),
    before = queue(f.engine)
  const tx = f.prepare(draft => {
    assert.equal(f.decay.cancel(id, draft), false)
    f.ownership.stageItemPickup(id, 'merchant', draft)
    f.ownership.stageGoldTransfer(id, 'merchant', 0, draft, 0)
    // Public currency insertion is responsible for cache installation; this
    // receipt is deliberately rolled back rather than committing a false cache.
    assert.equal(f.decay.cancel(id, draft), true)
    assert.equal(f.decay.schedule(id, 200, draft), null)
  })
  assert.equal(tx.candidate.scheduled.length, 0)
  tx.rollback()
  assert.deepEqual(queue(f.engine), before)
  assert.equal(f.ownership.itemView(id).parent, null)
})

test('Gold decay fault rewinds real destruction and consumed timer in the same transaction', async t => {
  const f = await fixture(t),
    id = f.birth(8),
    before = f.save(),
    scripts = f.engine.snapshot(),
    state = f.decay.snapshot()
  f.failLate()
  const tx = f.engine.prepareAdvance(1)
  assert.throws(() => tx.commit(), /late Gold decay/)
  assert.equal(f.ownership.isDestroyed(id), false)
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.engine.snapshot(), scripts)
  assert.deepEqual(f.decay.snapshot(), state)
})

test('fresh Gold allocation and candidate timer are jointly validated before checkpoint publication', async t => {
  const f = await fixture(t),
    id = f.birth(1234),
    saved = f.save(),
    scripts = f.engine.snapshot(),
    state = f.decay.snapshot()
  const fresh = await fixture(t),
    sectors = new api.AuthoritySectorPlacement()
  assert.equal(fresh.ownership.itemView(id), null)
  assert.throws(() => fresh.decay.validateQueue(scripts), /source profiles/)
  const candidate = fresh.gold.prepareRestore(saved.gold, saved.ownership, sectors)
  fresh.decay.validateQueue(scripts, candidate.universe.records)
  const ownQueue = fresh.engine.prepareRestore(scripts, (objectId: string) => candidate.getObject(objectId) ?? null)
  ownQueue.rollback()
  const scalar = fresh.decay.prepareRestore(state)
  scalar.discard()
  candidate.discard()
  assert.equal(fresh.ownership.itemView(id), null)
  assert.equal(queue(fresh.engine).length, 0)
})

test('Gold source flags and source disposal revoke pending decay work', async t => {
  const f = await fixture(t),
    id = f.birth(),
    view = f.ownership.itemView(id),
    flags = view.entity.item.flags
  flags.add('NoDecay')
  assert.throws(() => f.decay.validateQueue(f.engine.snapshot()), /source profiles|ITEM_FLAGS/)
  flags.set([])
  const pending = f.decay.prepareRestore(f.decay.snapshot())
  f.gold.clear()
  assert.throws(() => f.decay.snapshot(), /closed|superseded/)
  assert.throws(() => pending.preflightApply(), /closed|superseded/)
})

test('shadowing a genuine Gold reviewer cannot admit an unrelated candidate item', async t => {
  const f = await fixture(t),
    generic = f.ownership.items.get('ballast')!.entity
  assert.equal(generic.base.type, 'Generic')
  assert.equal([...generic.item.flags].length, 0)
  f.gold.reviewGold = () => true
  const scripts = f.engine.snapshot(),
    forged = structuredClone(scripts)
  forged.nextCall = 2
  forged.scheduled = [
    {
      id: 'call:1',
      dueMs: 1,
      event: { kind: 'original-item-decay', nativeType: 25, holderId: 'ballast', scheduledAtSeconds: 0 },
    },
  ]
  assert.throws(() => f.decay.validateQueue(forged, new Map([['ballast', { entity: generic }]])), /source profiles/)
  assert.throws(
    () =>
      f.prepare(draft => {
        f.decay.schedule('ballast', 1, draft)
      }),
    /source profiles/,
  )
  assert.deepEqual(f.engine.snapshot(), scripts)
})
