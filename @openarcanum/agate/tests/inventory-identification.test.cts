// SPDX-License-Identifier: GPL-3.0-or-later
// Reuse the owned economy workshop. No retail source or item permissions.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { generate, MAP_ID } = require('../../../examples/economy-workshop/generate.cts')
const { TOKEN_ID, GROUND_ITEM_ID, BOX_ID } = require('../../../examples/inventory-workshop/generate.cts')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents:
        "export {createAuthorityServer} from './server/authority/AuthorityServer';export {default as Flags} from './shared/Flags';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-inventory-identification.ts',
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
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
async function fixture(
  t: import('node:test').TestContext,
  options: { baseline?: readonly string[]; approveGold?: boolean } = {},
) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-identification-')),
    { dataPath } = await generate(directory),
    servers: any[] = []
  t.after(async () => {
    for (const server of servers.reverse()) await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  const baseline = [...(options.baseline ?? ['IsMagical', 'NoDrop'])],
    filename = path.join(dataPath, TOKEN_ID),
    token = JSON.parse(await fs.readFile(filename, 'utf8'))
  token.Item.flags = [...baseline]
  await fs.writeFile(filename, JSON.stringify(token))
  const reviewCalls: { id: string; entity: any }[] = []
  const start = async () => {
    const server = api.createAuthorityServer({ dataPath, mapId: MAP_ID })
    servers.push(server)
    await server.loadWorld()
    server.ownership.bindIdentificationProfile((entity: any) => {
      reviewCalls.push({ id: entity.sourcePath, entity })
      if (entity.sourcePath === TOKEN_ID && entity.base.prototype === 900003 && entity.base.type === 'Generic')
        return [...baseline]
      if (options.approveGold !== false && entity.base.type === 'Gold' && entity.base.prototype === 9076) return []
      return null
    })
    return server
  }
  const server = await start(),
    ownership = server.ownership,
    engine = server.scripts.engine,
    invocation = { scriptId: 'owned:identification', triggererId: '0', playerId: '0' }
  const item = (id = TOKEN_ID) => server.world.entityManager.entities.get(id) ?? ownership.items.get(id)?.entity
  const prepare = (action: (draft: any) => void, lateFault = false) =>
    engine.prepareDraft((draft: any) => {
      action(draft)
      if (lateFault)
        draft.enlist({
          apply() {
            throw new Error('owned late identification fault')
          },
          rollback() {},
        })
    })
  const saved = () => server.createCheckpoint()
  const state = () => {
    const checkpoint = saved()
    return {
      ownership: checkpoint.ownership,
      currency: checkpoint.currency,
      scripts: checkpoint.scripts,
      character: checkpoint.character,
    }
  }
  const restore = (checkpoint: any) => server.applyCheckpoint(server.validateCheckpoint(structuredClone(checkpoint)))
  return { server, ownership, engine, invocation, baseline, reviewCalls, item, prepare, saved, state, restore, start }
}

test('approved identification preserves source flags, ECS/Flags/prototype identity and grants no item transfer or destruction permissions', async t => {
  const f = await fixture(t),
    item = f.item(),
    flags = item.item.flags,
    oldSet = flags._set,
    base = item.base,
    component = item.item,
    parent = item.item.parent,
    prototype = item.item._prototype,
    prototypeFlags = prototype?.flags ? [...prototype.flags] : undefined,
    initial = f.saved(),
    revision = f.ownership.lifecycleRevision
  assert.equal(f.ownership.isIdentified(TOKEN_ID), false)
  assert.equal(initial.ownership.items.find((row: any) => row.id === TOKEN_ID).identified, false)
  assert.equal(
    Object.hasOwn(
      initial.ownership.items.find((row: any) => row.id === GROUND_ITEM_ID),
      'identified',
    ),
    false,
  )
  const movable = f.ownership.items.get(TOKEN_ID).movable,
    destroyable = f.ownership.canDestroy(TOKEN_ID)
  const transaction = f.prepare(draft => {
    f.ownership.identifyItems([TOKEN_ID], draft)
    f.ownership.identifyItems([TOKEN_ID], draft)
    assert.equal(f.ownership.isIdentified(TOKEN_ID, draft), true)
    assert.equal(f.ownership.isIdentified(TOKEN_ID), false)
    assert.deepEqual([...flags], f.baseline)
  })
  transaction.commit()
  assert.equal(f.ownership.isIdentified(TOKEN_ID), true)
  assert.deepEqual([...flags], [...f.baseline, 'Identified'])
  assert.equal(f.ownership.lifecycleRevision, revision + 1)
  assert.equal(f.item(), item)
  assert.equal(item.base, base)
  assert.equal(item.item, component)
  assert.equal(item.item.flags, flags)
  assert.equal(item.item.parent, parent)
  assert.equal(f.ownership.items.get(TOKEN_ID).movable, movable)
  assert.equal(f.ownership.canDestroy(TOKEN_ID), destroyable)
  assert.deepEqual(f.ownership.itemFlagsForIdentity(item), f.baseline)
  assert.deepEqual(prototype?.flags ? [...prototype.flags] : undefined, prototypeFlags)
  f.ownership.validateCurrent()
  transaction.rollback()
  assert.equal(flags._set, oldSet)
  assert.deepEqual([...flags], f.baseline)
  assert.equal(f.ownership.isIdentified(TOKEN_ID), false)
  assert.deepEqual(f.saved().ownership, initial.ownership)
})
test('unchanged identify-all is idempotent while unapproved, duplicate and unknown selections poison the entire draft', async t => {
  const f = await fixture(t)
  f.prepare(draft => f.ownership.identifyItems([TOKEN_ID], draft)).commit()
  const revision = f.ownership.lifecycleRevision
  f.prepare(draft => f.ownership.identifyItems([TOKEN_ID], draft)).commit()
  assert.equal(f.ownership.lifecycleRevision, revision)
  assert.throws(() => f.ownership.isIdentified(GROUND_ITEM_ID), /identification/)
  for (const ids of [[GROUND_ITEM_ID], ['unknown'], [TOKEN_ID, TOKEN_ID]]) {
    const before = f.state()
    assert.throws(
      () =>
        f.prepare(draft => {
          draft.random(1, 1000)
          try {
            f.ownership.identifyItems(ids, draft)
          } catch {}
        }),
      /identify|identification/,
    )
    assert.deepEqual(f.state(), before)
  }
})
test('late participant failure rolls back identification, owner lists, shared RNG and physical flag descriptors together', async t => {
  const f = await fixture(t),
    item = f.item(),
    flags = item.item.flags,
    set = flags._set,
    descriptor = Object.getOwnPropertyDescriptor(flags, '_set'),
    owner = f.server.ownership.owners.get(BOX_ID).component,
    entries = owner.inventory,
    before = f.state()
  const transaction = f.prepare(draft => {
    draft.random(1, 1000)
    f.ownership.identifyItems([TOKEN_ID], draft)
  }, true)
  assert.throws(() => transaction.commit(), /owned late identification fault/)
  assert.deepEqual(f.state(), before)
  assert.equal(owner.inventory, entries)
  assert.equal(flags._set, set)
  assert.deepEqual(Object.getOwnPropertyDescriptor(flags, '_set'), descriptor)
  assert.deepEqual([...flags], f.baseline)
})
test('superseded live and detached flag Set contents reject whole-group rollback before shared RNG rewinds', async t => {
  for (const target of ['live', 'detached'] as const)
    await t.test(target, async sub => {
      const f = await fixture(sub),
        flags = f.item().item.flags,
        previous = flags._set
      const transaction = f.prepare(draft => {
        draft.random(1, 1000)
        f.ownership.identifyItems([TOKEN_ID], draft)
      })
      transaction.commit()
      const committed = f.engine.snapshot(),
        current = flags._set
      ;(target === 'live' ? current : previous).add('WontSell')
      assert.throws(() => transaction.preflightRollback(), /flag|content|identif|Ownership/)
      assert.throws(() => transaction.rollback(), /flag|content|identif|Ownership/)
      assert.deepEqual(f.engine.snapshot(), committed)
      assert.equal(flags._set, current)
      if (target === 'live') assert.throws(() => f.ownership.isIdentified(TOKEN_ID), /flag|identif/i)
      else assert.equal(f.ownership.isIdentified(TOKEN_ID), true)
    })
})
test('external source flags, Flags-object replacement and precommit edits cannot be blessed as identification', async t => {
  for (const kind of ['extra-bit', 'replace-flags', 'before-apply'] as const)
    await t.test(kind, async sub => {
      const f = await fixture(sub),
        item = f.item(),
        flags = item.item.flags,
        before = f.engine.snapshot()
      if (kind === 'before-apply') {
        const transaction = f.prepare(draft => {
          draft.random(1, 1000)
          f.ownership.identifyItems([TOKEN_ID], draft)
        })
        flags.add('WontSell')
        assert.throws(() => transaction.commit(), /flag|identif|content/)
      } else {
        if (kind === 'extra-bit') flags.add('WontSell')
        else {
          const replacement = new api.Flags()
          replacement.add(f.baseline)
          Object.defineProperty(item.item, 'flags', {
            value: replacement,
            writable: true,
            configurable: true,
            enumerable: true,
          })
        }
        assert.throws(() => f.ownership.itemFlagsForIdentity(item), /flag|identif/i)
        assert.throws(() => f.ownership.validateCurrent(), /flag|identif|content/i)
      }
      assert.deepEqual(f.engine.snapshot(), before)
    })
})
test('checkpoint identification fields are exact and approved-only, while source-identified baselines cannot clear', async t => {
  const f = await fixture(t),
    initial = f.saved()
  f.prepare(draft => f.ownership.identifyItems([TOKEN_ID], draft)).commit()
  const identified = f.saved()
  f.restore(initial)
  assert.equal(f.ownership.isIdentified(TOKEN_ID), false)
  f.restore(identified)
  assert.equal(f.ownership.isIdentified(TOKEN_ID), true)
  for (const kind of ['missing', 'number', 'extra', 'unapproved'] as const) {
    const forged = structuredClone(identified),
      row = forged.ownership.items.find((item: any) => item.id === (kind === 'unapproved' ? GROUND_ITEM_ID : TOKEN_ID))
    if (kind === 'missing') delete row.identified
    if (kind === 'number') row.identified = 1
    if (kind === 'extra') row.sourceFlags = []
    if (kind === 'unapproved') row.identified = true
    const before = f.state()
    assert.throws(() => f.server.validateCheckpoint(forged), /checkpoint|identif|parent/i)
    assert.deepEqual(f.state(), before)
  }
  const source = await fixture(t, { baseline: ['NoDrop', 'Identified'] })
  assert.equal(source.ownership.isIdentified(TOKEN_ID), true)
  const forged = source.saved()
  forged.ownership.items.find((item: any) => item.id === TOKEN_ID).identified = false
  assert.throws(() => source.server.validateCheckpoint(forged), /checkpoint|identified/i)
  assert.equal(source.ownership.isIdentified(TOKEN_ID), true)
})
test('same-draft real Gold allocation and identification preserve quantity/cache/lifecycle across exhaustion and rollback', async t => {
  const f = await fixture(t)
  let id = ''
  const grant = f.prepare(draft => {
    f.server.gold.adjust('0', 7, draft, f.invocation)
    id = f.ownership
      .ownedEntries('0', draft)
      .find((entry: any) => f.ownership.itemView(entry.id, draft).entity.base.type === 'Gold').id
    f.ownership.identifyItems([id], draft)
    assert.equal(f.ownership.isIdentified(id, draft), true)
    assert.equal(f.server.gold.amount('0', draft), 7)
  })
  grant.commit()
  const entity = f.item(id),
    flags = entity.item.flags,
    born = f.saved()
  assert.equal(f.server.gold.amount('0'), 7)
  assert.equal(f.ownership.isIdentified(id), true)
  assert.deepEqual([...flags], ['Identified'])
  assert.equal(f.server.gold.reviewGold(entity), true)
  const spend = f.prepare(draft => f.server.gold.adjust('0', -7, draft, f.invocation))
  spend.commit()
  assert.equal(f.server.gold.amount('0'), 0)
  assert.equal(f.ownership.isDestroyed(id), true)
  assert.equal(entity.gold.quantity, 7)
  assert.equal(f.saved().ownership.items.find((row: any) => row.id === id).identified, true)
  assert.equal(f.ownership.isIdentified(id), true)
  assert.equal(entity.item.flags, flags)
  spend.rollback()
  assert.deepEqual(f.saved().ownership, born.ownership)
  assert.deepEqual(f.saved().currency, born.currency)
  assert.equal(f.server.gold.amount('0'), 7)
})
test('retained Gold identification resets on prebirth rewind and restores on same/fresh worlds without changing canonical instances', async t => {
  const f = await fixture(t),
    initial = f.saved()
  let id = ''
  f.prepare(draft => {
    f.server.gold.adjust('0', 4, draft, f.invocation)
    id = f.ownership
      .ownedEntries('0', draft)
      .find((entry: any) => f.ownership.itemView(entry.id, draft).entity.base.type === 'Gold').id
    f.ownership.identifyItems([id], draft)
  }).commit()
  const saved = f.saved(),
    entity = f.item(id),
    components = { base: entity.base, item: entity.item, gold: entity.gold },
    flags = entity.item.flags
  f.restore(initial)
  assert.equal(f.server.gold.isActive(id), false)
  assert.equal(f.ownership.items.has(id), false)
  assert.equal(f.item(id), entity)
  assert.deepEqual([...flags], [])
  f.restore(saved)
  assert.equal(f.item(id), entity)
  assert.equal(entity.base, components.base)
  assert.equal(entity.item, components.item)
  assert.equal(entity.gold, components.gold)
  assert.equal(entity.item.flags, flags)
  assert.equal(f.ownership.isIdentified(id), true)
  assert.equal(f.server.gold.amount('0'), 4)
  const fresh = await f.start()
  fresh.applyCheckpoint(fresh.validateCheckpoint(structuredClone(saved)))
  assert.equal(fresh.ownership.isIdentified(id), true)
  assert.equal(fresh.gold.amount('0'), 4)
  assert.deepEqual(fresh.createCheckpoint().ownership, saved.ownership)
})
test('identification source review binds once and cannot recapture a changed live baseline', async t => {
  const f = await fixture(t),
    calls = f.reviewCalls.filter(row => row.id === TOKEN_ID).length
  assert.equal(calls, 1)
  assert.throws(() => f.ownership.bindIdentificationProfile(() => []), /bind once|profile/)
  f.prepare(draft => f.ownership.identifyItems([TOKEN_ID], draft)).commit()
  f.ownership.validateCurrent()
  f.ownership.itemFlagsForIdentity(f.item())
  assert.equal(f.reviewCalls.filter(row => row.id === TOKEN_ID).length, calls)
})
test('disposed staged Gold cannot lend its source approval to a different item reusing the same pooled Entity', async t => {
  const f = await fixture(t)
  let allocated: any
  const failed = f.prepare(draft => {
    f.server.gold.adjust('0', 5, draft, f.invocation)
    const id = f.ownership
      .ownedEntries('0', draft)
      .find((entry: any) => f.ownership.itemView(entry.id, draft).entity.base.type === 'Gold').id
    allocated = f.ownership.itemView(id, draft).entity
    f.ownership.identifyItems([id], draft)
  }, true)
  assert.throws(() => failed.commit(), /owned late identification fault/)
  const manager = f.server.world.entityManager,
    allocation = manager.stageEntity('owned:unapproved-pooled-item', {
      Base: { prototype: 900003, location: [4, 4], flags: ['NoBlock'] },
      Item: { parent: null, invLocation: 0, flags: ['WontSell'] },
    })
  try {
    const entity = allocation.entity
    assert.strictEqual(entity, allocated, 'fixture must exercise actual Entity-pool reuse')
    entity.sourcePath = 'owned:unapproved-pooled-item'
    entity.map = f.server.map
    // Invoke the production birth-enrollment seam with a real newly staged
    // allocation; this is not a request to approve or publish the test item.
    const enroll = Reflect.get(f.ownership, 'enrollIdentification') as (entity: any) => unknown
    assert.equal(enroll.call(f.ownership, entity), undefined)
    assert.equal(f.reviewCalls.filter(row => row.id === entity.sourcePath).length, 1)
    assert.deepEqual(f.ownership.itemFlagsForIdentity(entity), ['WontSell'])
    assert.equal(manager.entities.has(entity.id), false)
  } finally {
    allocation.dispose()
  }
})
// A Gold source transition may return to a genuine applied predecessor after
// child undo. Script transaction revisions still advance and remain strict.
function goldPredecessorImage(f: any): string {
  const saved = f.saved()
  return JSON.stringify({
    ownership: saved.ownership,
    currency: saved.currency,
    scripts: saved.scripts,
    character: saved.character,
    references: f.server.liveReferences.snapshot(),
  })
}
function actualGoldItemCandidate(f: any, draft: any): unknown {
  const transactions = Reflect.get(f.server.gold, 'transactions')
  assert.equal(transactions === f.server.itemTransactions, true, 'Gold uses the actual shared item coordinator')
  return transactions.finalCandidate(draft)
}
test('genuine child Gold and identification undo restores only the applied parent source role across repeated fresh checkpoint reads', async t => {
  const f = await fixture(t)
  let parentDraft: any,
    id = ''
  const grant = f.prepare((draft: any) => {
    parentDraft = draft
    f.server.gold.adjust('0', 9, draft, f.invocation)
    id = f.ownership
      .ownedEntries('0', draft)
      .find((entry: any) => f.ownership.itemView(entry.id, draft).entity.base.type === 'Gold').id
  })
  grant.commit()
  assert.ok(actualGoldItemCandidate(f, parentDraft), 'the genuine allocating parent has a sealed common item candidate')
  const entity = f.item(id),
    flags = entity.item.flags,
    parentMember = f.server.gold.referenceMember(entity, { draft: parentDraft }),
    ordinaryCapture = f.server.gold.referenceMember(entity),
    parent = goldPredecessorImage(f)
  assert.ok(parentMember && ordinaryCapture)
  parentMember.assertCurrent()
  ordinaryCapture.assertCurrent()
  for (const mode of ['partial-identify', 'exhaust-identify', 'identify-only'] as const) {
    let childDraft: any
    const child = f.prepare((draft: any) => {
      childDraft = draft
      f.ownership.identifyItems([id], draft)
      if (mode !== 'identify-only')
        f.server.gold.adjust('0', mode === 'partial-identify' ? -2 : -9, draft, f.invocation)
    })
    const scoped = !!actualGoldItemCandidate(f, childDraft),
      childMember = scoped ? f.server.gold.referenceMember(entity, { draft: childDraft }) : null
    if (scoped) {
      assert.ok(childMember)
      childMember.assertCurrent()
    } else
      assert.throws(
        () => f.server.gold.referenceMember(entity, { draft: childDraft }),
        /sealed common item draft/,
        'an unscoped child never gains a fabricated draft role',
      )
    child.commit()
    assert.equal(f.ownership.isIdentified(id), true)
    const currentMember = scoped ? childMember : f.server.gold.referenceMember(entity)
    assert.ok(currentMember)
    currentMember.assertCurrent()
    assert.equal(f.server.gold.amount('0'), mode === 'partial-identify' ? 7 : mode === 'exhaust-identify' ? 0 : 9)
    assert.equal(f.ownership.isDestroyed(id), mode === 'exhaust-identify')
    // Every read is fresh; no saved verdict or synthetic epoch is reused.
    t.diagnostic(
      'actual child ' +
        mode +
        ' applied; sealed item scope=' +
        scoped +
        '; current Gold member checked before fresh checkpoint',
    )
    f.saved()
    child.preflightRollback()
    child.rollback()
    assert.equal(goldPredecessorImage(f), parent, mode + ' restores actual parent tables and Reference image')
    parentMember.assertCurrent()
    assert.equal(f.server.gold.amount('0'), 9)
    assert.equal(f.ownership.isIdentified(id), false)
    assert.equal(entity.item.flags === flags, true, 'actual original Flags instance survives child undo')
    assert.equal(f.item(id) === entity, true)
    if (scoped) assert.throws(() => childMember.assertCurrent(), /Gold|candidate|superseded|expired|sealed/i)
    else if (mode !== 'identify-only')
      assert.throws(() => currentMember.assertCurrent(), /Gold|epoch|superseded|partition/i)
    assert.throws(
      () => f.server.gold.referenceMember(entity, { draft: childDraft }),
      /Gold|candidate|superseded|expired|sealed|draft/i,
      'rolled-back scopes expire and unscoped drafts remain inadmissible',
    )
    if (mode !== 'identify-only')
      assert.throws(() => ordinaryCapture.assertCurrent(), /Gold|epoch|superseded|partition/i)
    assert.throws(
      () => child.commit(),
      (error: any) => error?.code === 'STALE_TRANSACTION',
    )
  }
  // The source role is restored, not the old ScriptEngine revision.
  assert.throws(
    () => grant.preflightRollback(),
    (error: any) => error?.code === 'STALE_TRANSACTION',
  )
  assert.equal(goldPredecessorImage(f), parent)
  assert.equal(f.engine.failure, null)
})

test('an unrelated prepared Gold source candidate stays superseded after genuine sibling history restores its parent', async t => {
  const f = await fixture(t)
  let parentDraft: any,
    id = '',
    unrelatedDraft: any,
    childDraft: any
  const grant = f.prepare((draft: any) => {
    parentDraft = draft
    f.server.gold.adjust('0', 11, draft, f.invocation)
    id = f.ownership
      .ownedEntries('0', draft)
      .find((entry: any) => f.ownership.itemView(entry.id, draft).entity.base.type === 'Gold').id
  })
  grant.commit()
  assert.ok(
    actualGoldItemCandidate(f, parentDraft),
    'the genuine allocating parent has its actual sealed item candidate',
  )
  const entity = f.item(id),
    parentMember = f.server.gold.referenceMember(entity, { draft: parentDraft }),
    before = goldPredecessorImage(f),
    unrelated = f.prepare((draft: any) => {
      unrelatedDraft = draft
      f.server.gold.adjust('0', -11, draft, f.invocation)
    }),
    unrelatedScope = actualGoldItemCandidate(f, unrelatedDraft)
  assert.ok(unrelatedScope, 'actual exhaustion creates a genuine unrelated common item candidate')
  const unrelatedMember = f.server.gold.referenceMember(entity, { draft: unrelatedDraft })
  assert.ok(parentMember && unrelatedMember)
  unrelatedMember.assertCurrent()
  const child = f.prepare((draft: any) => {
      childDraft = draft
      f.server.gold.adjust('0', -3, draft, f.invocation)
      f.ownership.identifyItems([id], draft)
    }),
    childScope = !!actualGoldItemCandidate(f, childDraft),
    childMember = childScope ? f.server.gold.referenceMember(entity, { draft: childDraft }) : null
  if (childScope) {
    assert.ok(childMember)
    childMember.assertCurrent()
  } else assert.throws(() => f.server.gold.referenceMember(entity, { draft: childDraft }), /sealed common item draft/)
  child.commit()
  const currentMember = childScope ? childMember : f.server.gold.referenceMember(entity)
  assert.ok(currentMember)
  currentMember.assertCurrent()
  assert.equal(f.server.gold.amount('0'), 8)
  assert.equal(f.ownership.isIdentified(id), true)
  t.diagnostic(
    'actual sibling applied; sealed item scope=' + childScope + '; current Gold member checked before fresh checkpoint',
  )
  f.saved()
  assert.throws(() => unrelatedMember.assertCurrent(), /Gold|baseline|superseded|expired/i)
  child.preflightRollback()
  child.rollback()
  assert.equal(goldPredecessorImage(f), before)
  parentMember.assertCurrent()
  assert.equal(f.server.gold.amount('0'), 11)
  assert.throws(() => unrelatedMember.assertCurrent(), /Gold|baseline|superseded|expired/i)
  assert.throws(
    () => f.server.gold.referenceMember(entity, { draft: unrelatedDraft }),
    /Gold|baseline|superseded|expired|sealed/i,
  )
  if (childScope) assert.throws(() => childMember.assertCurrent(), /Gold|candidate|superseded|expired|sealed/i)
  else assert.throws(() => currentMember.assertCurrent(), /Gold|epoch|superseded|partition/i)
  assert.throws(
    () => f.server.gold.referenceMember(entity, { draft: childDraft }),
    /Gold|candidate|superseded|expired|sealed|draft/i,
  )
  assert.throws(
    () => unrelated.commit(),
    (error: any) => error?.code === 'STALE_TRANSACTION',
  )
  assert.equal(goldPredecessorImage(f), before)
  assert.equal(f.engine.failure, null)
})
