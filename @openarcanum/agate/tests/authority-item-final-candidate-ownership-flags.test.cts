// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createAuthorityGoldWorld } =
  require('./fixtures/authority-gold-world.cts') as import('./fixtures/authority-gold-world.cts').AuthorityGoldWorldFixtures
type Draft = import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents: `
    export {default as AuthorityGold} from './server/authority/AuthorityGold';
    export {default as InventoryOwnership,readInventoryOwnershipFinalizedDraftTerrainFlags,readOwnershipTerrainFlags,readSelectedOwnershipTerrainFlags} from './server/authority/InventoryOwnership';
    export {default as AuthorityItemTransactions,readAuthorityItemFinalCandidate,readAuthorityItemFinalCandidateOwnershipFlags} from './server/authority/AuthorityItemTransactions';
    export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export {captureOriginalItemBirthTerrain} from './server/authority/OriginalItemBirthTerrain';
    export * from './server/trade/OriginalInventoryGrid';
    export {default as Manager} from './shared/entity/Manager';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-final-item-ownership-flags.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})

/** Existing authored Gold/Manager/Ownership/engine fixture, not a Source actor
 * or same-registry NPC binding witness. All flag tokens below are minted by
 * real Ownership physical writes, never copied or supplied by a facade. */
async function fixture(t: import('node:test').TestContext, options: { bind?: boolean; emptyRecipient?: boolean } = {}) {
  const f = await createAuthorityGoldWorld(api, {
    sourceGrid: true,
    ...(options.emptyRecipient ? { merchantGold: null } : {}),
  })
  const coordinator = f.gold.transactions
  if (options.bind !== false) coordinator.bindScriptEngine(f.engine)
  t.after(() => {
    f.engine.dispose()
    f.gold.clear()
    f.ownership.clear()
  })
  const expected = (draft: Draft) => ({ draft, engine: f.engine, ownership: f.ownership })
  const proof = (value: any, draft: Draft) =>
    api.readAuthorityItemFinalCandidateOwnershipFlags(value, coordinator, expected(draft))
  return { ...f, coordinator, expected, proof }
}
const noOp = () => ({
  allocations: () => [],
  seal: () => ({ preflight() {}, apply() {}, rollback() {} }),
  discard() {},
})
function transfer(f: any, draft: Draft) {
  f.gold.transfer('0', 'merchant', 3, draft, f.invocation)
}

test('actual sealed quantity transfer exposes the exact Ownership Flags token after draft revocation and through publication', async t => {
  const f = await fixture(t),
    registry = f.manager.entities,
    item = f.manager.entities.get('pc-gold')!,
    flags = item.base.flags
  let draft!: Draft
  const tx = f.prepare((value: Draft) => {
    draft = value
    transfer(f, value)
  })
  assert.throws(
    () => f.engine.assertDraft(draft),
    /active draft/,
    'writable capability was revoked before the sealed read',
  )
  const value = f.coordinator.finalCandidate(draft),
    proof = f.proof(value, draft)
  assert.ok(proof)
  assert.equal(f.proof(value, draft) === proof, true, 'reader returns the same actual participant token')
  const before = api.readOwnershipTerrainFlags(proof, f.manager, registry)
  assert.equal(before.phase, 'before')
  assert.equal(before.epoch, 0)
  const row = before.rows.find((entry: any) => entry.entity === item)
  assert.ok(row)
  assert.equal(row.before === flags, true)
  assert.equal(row.after === flags, false)
  assert.equal(f.manager.entities === registry, true)
  tx.commit()
  assert.equal(f.manager.entities === registry, true, 'zero allocations keep the genuine registry Map')
  assert.equal(item.base.flags === row.after, true)
  const applied = api.readOwnershipTerrainFlags(f.proof(value, draft), f.manager, registry)
  assert.equal(applied.phase, 'after')
  assert.equal(applied.epoch, 1)
  assert.equal(f.gold.amount('0'), 7)
  assert.equal(f.gold.amount('merchant'), 7)
  tx.flushEffects()
  assert.deepEqual(tx.publicationErrors, [])
  assert.equal(f.proof(value, draft) === proof, true)
  assert.equal(api.readAuthorityItemFinalCandidate(value, f.coordinator).phase, 'published')
})

test('a true no-op finalized coordinated draft returns undefined and never fabricates a Flags transition', async t => {
  const f = await fixture(t),
    registry = f.manager.entities,
    flags = f.manager.entities.get('pc-gold')!.base.flags,
    before = f.save()
  let draft!: Draft
  const tx = f.prepare((value: Draft) => {
    draft = value
    f.coordinator.contribute(value, noOp())
  })
  const value = f.coordinator.finalCandidate(draft)
  assert.equal(f.proof(value, draft), undefined)
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(tx.publicationErrors, [])
  assert.equal(f.proof(value, draft), undefined)
  assert.equal(f.manager.entities === registry, true)
  assert.equal(f.manager.entities.get('pc-gold')!.base.flags === flags, true)
  assert.deepEqual(f.save(), before)
})

test('source association rejects copied/foreign candidates, engine/draft/Ownership substitution and inactive fake drafts', async t => {
  const f = await fixture(t),
    foreign = await fixture(t)
  let draft!: Draft, foreignDraft!: Draft
  const tx = f.prepare((value: Draft) => {
      draft = value
      transfer(f, value)
    }),
    other = foreign.prepare((value: Draft) => {
      foreignDraft = value
    })
  const value = f.coordinator.finalCandidate(draft),
    read = (candidate: any, owner = f.coordinator, expected = f.expected(draft)) =>
      api.readAuthorityItemFinalCandidateOwnershipFlags(candidate, owner, expected)
  assert.throws(() => read({ ...value }), /unreviewed|expired/)
  assert.throws(() => read(value, foreign.coordinator), /unreviewed|expired/)
  assert.throws(
    () => read(value, f.coordinator, { ...f.expected(draft), engine: foreign.engine }),
    /unreviewed|expired/,
  )
  assert.throws(
    () => read(value, f.coordinator, { ...f.expected(draft), ownership: foreign.ownership }),
    /unreviewed|expired/,
  )
  assert.throws(() => read(value, f.coordinator, { ...f.expected(draft), draft: foreignDraft }), /unreviewed|expired/)
  assert.throws(() => f.coordinator.bindScriptEngine(f.engine), /bound only once/)
  const fake = { guard: (action: () => unknown) => action(), enlist() {} }
  assert.throws(() => f.coordinator.contribute(fake, noOp()), /active draft/)
  assert.throws(() => api.readInventoryOwnershipFinalizedDraftTerrainFlags(f.ownership, draft, {}), /Unreviewed/)
  other.rollback()
  tx.rollback()
  assert.throws(() => read(value), /unreviewed|expired/)
})

test('legacy unbound coordinators keep generic final candidates but cannot attest source Flags, and binding is not retroactive', async t => {
  const f = await fixture(t, { bind: false })
  let draft!: Draft
  const tx = f.prepare((value: Draft) => {
      draft = value
      transfer(f, value)
    }),
    value = f.coordinator.finalCandidate(draft)
  assert.equal(api.readAuthorityItemFinalCandidate(value, f.coordinator).phase, 'prepared')
  assert.throws(() => f.proof(value, draft), /unreviewed|expired/)
  f.coordinator.bindScriptEngine(f.engine)
  assert.throws(
    () => f.proof(value, draft),
    /unreviewed|expired/,
    'late binding does not authenticate an old candidate',
  )
  tx.rollback()
})

test('the real outer discard tail can read rolled-back epoch2 or never-applied epoch0, then ItemTransactions discard revokes it', async t => {
  for (const apply of [false, true]) {
    const f = await fixture(t),
      before = f.save(),
      registry = f.manager.entities
    let draft!: Draft, value: any, proof: any, observed: any
    // Owned observation facade only; all item/registration/Ownership phases are
    // actual engine participants. Last-world discard runs after their rewind.
    f.engine.host.prepareFinalizedWorld = (current: Draft) => {
      value = f.coordinator.finalCandidate(current)
      proof = f.proof(value, current)
      return {
        apply() {},
        rollback() {},
        discard() {
          const actual = f.proof(value, current),
            view = api.readOwnershipTerrainFlags(actual, f.manager, registry)
          observed = {
            same: actual === proof,
            phase: view.phase,
            epoch: view.epoch,
            registry: f.manager.entities === registry,
          }
        },
      }
    }
    const tx = f.prepare((current: Draft) => {
      draft = current
      transfer(f, current)
    })
    if (apply) tx.commit()
    tx.rollback()
    assert.deepEqual(observed, { same: true, phase: 'before', epoch: apply ? 2 : 0, registry: true })
    assert.deepEqual(f.save(), before)
    assert.throws(() => f.proof(value, draft), /unreviewed|expired/)
  }
})

test('a late common-world apply failure exposes the genuine rewound token only until discard and permits an exact retry', async t => {
  const f = await fixture(t),
    before = f.save(),
    registry = f.manager.entities
  let firstDraft!: Draft,
    firstValue: any,
    rewindEpoch = -1
  f.engine.host.prepareFinalizedWorld = (draft: Draft) => {
    firstValue = f.coordinator.finalCandidate(draft)
    return {
      apply() {
        throw Error('owned late common-world fault')
      },
      rollback() {},
      discard() {
        rewindEpoch = api.readOwnershipTerrainFlags(f.proof(firstValue, draft), f.manager, registry).epoch
      },
    }
  }
  const failed = f.prepare((draft: Draft) => {
    firstDraft = draft
    transfer(f, draft)
  })
  assert.throws(() => failed.commit(), /owned late common-world fault/)
  assert.equal(rewindEpoch, 2)
  assert.deepEqual(f.save(), before)
  assert.equal(f.manager.entities === registry, true)
  assert.throws(() => f.proof(firstValue, firstDraft), /unreviewed|expired/)
  delete f.engine.host.prepareFinalizedWorld
  let retryDraft!: Draft
  const retry = f.prepare((draft: Draft) => {
      retryDraft = draft
      transfer(f, draft)
    }),
    retryValue = f.coordinator.finalCandidate(retryDraft)
  assert.equal(api.readOwnershipTerrainFlags(f.proof(retryValue, retryDraft), f.manager, registry).epoch, 0)
  retry.commit()
  retry.flushEffects()
  assert.deepEqual(retry.publicationErrors, [])
  assert.equal(f.gold.amount('0'), 7)
  assert.equal(f.gold.amount('merchant'), 7)
})

test('the same actual-token reader also supports a genuine changed-registry item birth, without granting a Source registration', async t => {
  const f = await fixture(t, { emptyRecipient: true }),
    registry = f.manager.entities
  let draft!: Draft
  const tx = f.prepare((value: Draft) => {
      draft = value
      transfer(f, value)
    }),
    value = f.coordinator.finalCandidate(draft),
    candidate = api.readAuthorityItemFinalCandidate(value, f.coordinator),
    proof = f.proof(value, draft)
  assert.ok(proof)
  assert.equal(candidate.entityRegistry === registry, false)
  assert.equal(candidate.entityRegistry.size, registry.size + 1)
  assert.equal(api.readOwnershipTerrainFlags(proof, f.manager, candidate.entityRegistry).epoch, 0)
  tx.commit()
  assert.equal(f.manager.entities === candidate.entityRegistry, true)
  const installed = api.readOwnershipTerrainFlags(f.proof(value, draft), f.manager, candidate.entityRegistry)
  assert.equal(installed.phase, 'after')
  assert.equal(installed.epoch, 1)
  tx.flushEffects()
  assert.deepEqual(tx.publicationErrors, [])
  assert.equal(f.gold.amount('0'), 7)
  assert.equal(f.gold.amount('merchant'), 3)
  f.ownership.clear()
  assert.throws(() => f.proof(value, draft), /Unreviewed finalized Ownership/)
})

test('selected actual rows survive an allocating birth and its expired-lease outer rollback while the full reader remains strict', async t => {
  const f = await fixture(t, { emptyRecipient: true }),
    registry = f.manager.entities,
    before = f.save(),
    existing = f.manager.entities.get('pc-gold')!
  let proof: any, value: any, outer: any
  f.engine.host.prepareFinalizedWorld = (draft: Draft) => {
    value = f.coordinator.finalCandidate(draft)
    proof = f.proof(value, draft)
    return {
      apply() {},
      rollback() {},
      discard() {
        // Real registration already rewound. The born row was leased by the full
        // reader after apply below, and is now absent from this current registry.
        assert.throws(() => api.readOwnershipTerrainFlags(proof, f.manager, registry), /superseded/)
        const selected = api.readSelectedOwnershipTerrainFlags(proof, f.manager, registry, [existing])
        outer = {
          phase: selected.phase,
          epoch: selected.epoch,
          ids: selected.rows.map((row: any) => row.entity.id),
          flags: selected.rows.every((row: any) => row.entity.base.flags === row.before),
          registry: f.manager.entities === registry,
        }
      },
    }
  }
  const tx = f.prepare((draft: Draft) => {
      transfer(f, draft)
    }),
    candidate = api.readAuthorityItemFinalCandidate(value, f.coordinator)
  assert.equal(candidate.entityRegistry === registry, false)
  assert.throws(
    () => api.readOwnershipTerrainFlags(proof, f.manager, registry),
    /superseded/,
    'newborn is not in the current pre-registration registry',
  )
  const initial = api.readSelectedOwnershipTerrainFlags(proof, f.manager, registry, [existing])
  assert.deepEqual(
    [initial.phase, initial.epoch, initial.rows.map((row: any) => row.entity.id)],
    ['before', 0, ['pc-gold']],
  )
  tx.commit()
  const complete = api.readOwnershipTerrainFlags(proof, f.manager, candidate.entityRegistry)
  assert.equal(
    complete.rows.some((row: any) => row.entity !== existing),
    true,
    'full reader really observes and leases the installed newborn',
  )
  const installed = api.readSelectedOwnershipTerrainFlags(proof, f.manager, candidate.entityRegistry, [existing])
  assert.deepEqual(
    [installed.phase, installed.epoch, installed.rows.map((row: any) => row.entity.id)],
    ['after', 1, ['pc-gold']],
  )
  assert.equal(installed.rows[0].before === initial.rows[0].before, true)
  assert.equal(
    installed.rows[0].after === initial.rows[0].after,
    true,
    'selected reader returns actual transitions from the original token',
  )
  tx.rollback()
  assert.deepEqual(outer, { phase: 'before', epoch: 2, ids: ['pc-gold'], flags: true, registry: true })
  assert.deepEqual(f.save(), before)
})

test('selected Flags requests require actual unique current allocations and cannot hide a selected transition replacement', async t => {
  const f = await fixture(t),
    foreign = await fixture(t),
    registry = f.manager.entities,
    existing = f.manager.entities.get('pc-gold')!
  let draft!: Draft
  const tx = f.prepare((current: Draft) => {
      draft = current
      transfer(f, current)
    }),
    value = f.coordinator.finalCandidate(draft),
    proof = f.proof(value, draft),
    read = (selected: any, token = proof, manager = f.manager, current = registry) =>
      api.readSelectedOwnershipTerrainFlags(token, manager, current, selected)
  const all = api.readOwnershipTerrainFlags(proof, f.manager, registry),
    selected = read([existing]),
    fullRow = all.rows.find((row: any) => row.entity === existing)
  assert.equal(selected.rows.length, 1)
  assert.equal(selected.rows[0].base === fullRow.base, true)
  assert.equal(selected.rows[0].before === fullRow.before, true)
  assert.equal(selected.rows[0].after === fullRow.after, true)
  assert.deepEqual(read([f.actor]).rows, [], 'a genuine current actor with no Flags write grants no transition')
  assert.deepEqual(read([]).rows, [])
  assert.throws(() => read([existing, existing]), /duplicate|foreign|not current/)
  assert.throws(() => read([foreign.manager.entities.get('pc-gold')]), /duplicate|foreign|not current/)
  assert.throws(
    () => read([{ id: existing.id, sourcePath: existing.sourcePath, manager: f.manager, base: existing.base }]),
    /duplicate|foreign|not current/,
  )
  assert.throws(() => read([existing], { ...proof }), /Unreviewed ownership terrain flag proof/)
  assert.throws(
    () => read([existing], proof, foreign.manager, foreign.manager.entities),
    /Unreviewed ownership terrain flag proof/,
  )
  assert.throws(() => read([existing], proof, f.manager, new Map(registry)), /Unreviewed ownership terrain flag proof/)
  let calls = 0
  const accessor: any[] = []
  Object.defineProperty(accessor, '0', {
    get() {
      calls++
      return existing
    },
    configurable: true,
  })
  accessor.length = 1
  assert.throws(() => read(accessor), /duplicate|foreign|not current/)
  assert.equal(calls, 0)
  const original = existing.base.flags,
    descriptor = Object.getOwnPropertyDescriptor(existing.base, 'flags'),
    replacement = f.manager.entities.get('merchant-gold')!.base.flags
  assert.ok(descriptor)
  assert.equal(Object.hasOwn(descriptor, 'value'), true)
  assert.deepEqual(
    [...replacement],
    [...original],
    'replacement preserves flag values while changing the object identity',
  )
  try {
    Object.defineProperty(existing.base, 'flags', { ...descriptor, value: replacement })
    assert.equal(existing.base.flags === replacement, true)
    assert.throws(
      () => read([existing]),
      /superseded/,
      'equal-value Flags from a different real item are not an authorized replacement',
    )
  } finally {
    Object.defineProperty(existing.base, 'flags', descriptor)
  }
  assert.equal(read([existing]).rows[0].before === original, true)
  tx.rollback()
})

test('optional Ownership restore proof binding requires its exact live creator while legacy readers keep their contract', async t => {
  const f = await fixture(t),
    registry = f.manager.entities
  // A distinct genuine ledger over the SAME map/player cannot adopt another
  // ledger's proof. No copied token or facade stands in for either owner.
  const other = new api.InventoryOwnership(f.map, f.actor, { getCarryCapacity: () => 1 })
  t.after(() => other.clear())
  let draft!: Draft
  const tx = f.prepare((value: Draft) => {
      draft = value
      transfer(f, value)
    }),
    candidate = f.coordinator.finalCandidate(draft),
    proof = f.proof(candidate, draft)
  assert.ok(proof)
  assert.equal(api.readOwnershipTerrainFlags(proof, f.manager, registry).phase, 'before')
  assert.equal(api.readOwnershipTerrainFlags(proof, f.manager, registry, f.ownership).phase, 'before')
  assert.throws(
    () => api.readOwnershipTerrainFlags(proof, f.manager, registry, other),
    /Unreviewed ownership terrain flag proof/,
  )
  let gets = 0
  const proxy = new Proxy(
    {},
    {
      get() {
        gets++
        throw new Error('unknown owner getter')
      },
    },
  )
  assert.throws(
    () => api.readOwnershipTerrainFlags(proof, f.manager, registry, proxy),
    /Unreviewed ownership terrain flag proof/,
  )
  assert.equal(gets, 0)
  assert.throws(
    () => api.readOwnershipTerrainFlags({ ...proof }, f.manager, registry, f.ownership),
    /Unreviewed ownership terrain flag proof/,
  )
  tx.commit()
  assert.deepEqual(
    [
      api.readOwnershipTerrainFlags(proof, f.manager, registry, f.ownership).phase,
      api.readOwnershipTerrainFlags(proof, f.manager, registry, f.ownership).epoch,
    ],
    ['after', 1],
  )
  tx.preflightRollback()
  tx.rollback()
  assert.deepEqual(
    [
      api.readOwnershipTerrainFlags(proof, f.manager, registry, f.ownership).phase,
      api.readOwnershipTerrainFlags(proof, f.manager, registry, f.ownership).epoch,
    ],
    ['before', 2],
  )
  // Owner.clear revokes the defining-owner binding even though the caller
  // still holds a real old proof and the Manager/flags remain allocated.
  f.ownership.clear()
  assert.throws(
    () => api.readOwnershipTerrainFlags(proof, f.manager, registry, f.ownership),
    /Unreviewed ownership terrain flag proof/,
  )
  assert.equal(
    api.readOwnershipTerrainFlags(proof, f.manager, registry).phase,
    'before',
    'legacy callers do not acquire a new owner argument',
  )
})
