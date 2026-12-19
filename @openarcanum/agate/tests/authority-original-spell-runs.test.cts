// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine source catalog/birth/ownership + Manager/reference/resource owners.
// The controlled admission call below grants no claim about native Begin/AP.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { originalItemSpellWorld } =
  require('./fixtures/original-item-spell-world.cts') as import('./fixtures/original-item-spell-world.cts').OriginalItemSpellWorldFixtures
const { ownedItemSpell150Source, ownedItemSpell150Names } =
  require('./fixtures/original-item-spell150.cts') as import('./fixtures/original-item-spell150.cts').OwnedItemSpell150Fixtures
const { ownedItemSpell189Source, ownedItemSpell189Names } =
  require('./fixtures/original-item-spell189.cts') as import('./fixtures/original-item-spell189.cts').OwnedItemSpell189Fixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const entry = `export {default as OriginalMerchantInventoryHost,readOriginalItemSpellSource} from './server/authority/OriginalMerchantInventoryHost';
    export * from './server/authority/OriginalMerchantInventoryContent'; export * from './server/authority/OriginalGenerators';
    export * from './server/authority/OriginalInventorySources'; export * from './server/authority/OriginalStartup';
    export {originalStartingInventoryEcsItemMatches} from './server/authority/OriginalStartingInventoryEcs';
    export * from './server/authority/OriginalInventoryRecipeContent'; export * from './server/authority/OriginalItemBirthTerrain';
    export * from './server/trade/OriginalInventoryGrid'; export {default as Manager} from './shared/entity/Manager';
    export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityItemTransactions,readAuthorityItemFinalCandidate} from './server/authority/AuthorityItemTransactions';
    export {default as AuthorityGold} from './server/authority/AuthorityGold'; export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as AuthorityNpcBirths} from './server/authority/AuthorityNpcBirths'; export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths';
    export {default as AuthorityWholeItemTransfer} from './server/authority/AuthorityWholeItemTransfer';
    export {initializeOriginalBirthPrototypes} from './server/authority/OriginalInventoryRecipePrototypes';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement'; export {default as AuthorityScripts} from './server/authority/AuthorityScripts';
    export {default as References} from './server/authority/AuthorityRuntimeReferences'; export * from './server/authority/AuthorityReferenceUniverse';
    export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope'; export {prepareAuthorityWorldCommit} from './server/authority/AuthorityWorldCommit';
    export {default as Runs,findAuthorityOriginalSpellNoStack,assertAuthoritySourceSpellActorParticipationExcluded,assertAuthoritySourceSpellItemRemovalExcluded,readAuthorityOriginalSpellRunRestore,readAuthorityOriginalSpellRunRestoreBindings} from './server/authority/AuthorityOriginalSpellRuns'; export {default as Resources} from './server/authority/AuthorityResources';
    export {default as Pool} from './server/authority/OriginalSpellRuns';
    export {default as Progression} from './server/authority/CharacterProgression'; export {parseCombatRules} from './shared/combat/Combat';
    export {loadOriginalItemSpellContent} from './server/authority/OriginalItemSpellContent';
    export * as objects from '../../asset-converter/lib/src/maps/OriginalObject.cts'; export * as social from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cts';`
  const built = await build({
    stdin: {
      contents: entry,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'authority-original-spell-runs-tests.ts',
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
const attrs = {
  strength: 8,
  dexterity: 8,
  constitution: 8,
  beauty: 8,
  intelligence: 8,
  willpower: 8,
  perception: 8,
  charisma: 8,
}
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
async function fixture(
  t: import('node:test').TestContext,
  options: { slots?: readonly [number, number, number, number, number]; timedContent?: boolean } = {},
) {
  const f = await originalItemSpellWorld(api, options.slots ? { spellSlots: options.slots } : {})
  let id = '',
    item: any
  const target = [...f.manager.entities.values()].find((entity: any) => entity.base.type === 'Npc') as any
  assert.ok(target)
  f.actor.critter.progressionSupported = true
  f.actor.critter.combatSupported = true
  target.critter.combatSupported = true
  const progression = new api.Progression(f.actor, {
    version: 2,
    actorId: '16086.json',
    profile: 'neutral-human',
    baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes: attrs },
  })
  const rules = api.parseCombatRules({
    format: 'openarcanum-combat',
    version: 1,
    actorId: '16086.json',
    seed: 1,
    actors: [
      { id: '0', label: 'Owned player', side: 'player', meleeSkill: 0, dodgeSkill: 0, normalResistance: 0 },
      {
        id: target.sourcePath,
        label: 'Owned target',
        side: 'hostile',
        meleeSkill: 0,
        dodgeSkill: 0,
        normalResistance: 0,
        armorClass: 0,
        attributes: attrs,
        level: 1,
      },
    ],
    animations: [{ weapon: 'Unarmed', frameCount: 4, actionFrame: 2 }],
    encounters: [],
    criticalEffects: {
      profile: 'owned-mundane',
      damage: [],
      stunChance: 0,
      stunDurationMs: 1,
      knockdownChance: 0,
      knockdownDurationMs: 1,
      knockoutChance: 0,
    },
  })
  const published: unknown[] = [],
    resources = new api.Resources({
      map: f.map,
      player: f.actor,
      progression,
      ownedRules: rules,
      assertDraft: (draft: any) => f.scripts.engine.assertDraft(draft),
      publishVitals: (rows: unknown[]) => {
        published.push(...rows)
      },
    })
  const maps = new Map([['Owned', f.map]])
  api.bindAuthorityWorld(maps, f.map)
  const initial = api.captureAuthorityReferenceInitialWorld({
    manager: f.manager,
    maps,
    player: f.actor,
    modernInitial: [...f.manager.entities.values()].filter(entity => entity !== f.actor),
    contentIdentity: 'a'.repeat(64),
  })
  const mint = (value?: any) =>
      api.captureAuthorityReferenceUniverse({
        initial,
        itemBirths: f.itemBirths,
        ...(value ? { itemCandidate: { transactions: f.gold.transactions, value } } : {}),
      }),
    references = new api.References({
      manager: f.manager,
      maps,
      universe: mint(),
      namespace: '1'.repeat(32),
      contentIdentity: 'a'.repeat(64),
      currentMap: () => ({ mapId: 'Owned', nativeMapId: 1 }),
    })
  const spellList = options.timedContent ? ownedItemSpell189Source() : ownedItemSpell150Source(),
    names = options.timedContent ? ownedItemSpell189Names() : ownedItemSpell150Names(),
    files = new Map([
      ['Source/SpellList.mes', spellList],
      ['Source/MagicTech.mes', names],
    ])
  const content = await api.loadOriginalItemSpellContent(
    {
      format: 'openarcanum-original-item-spells',
      version: options.timedContent ? 2 : 1,
      profile: options.timedContent ? 'original-item-spell-150-189-v2' : 'original-item-spell-150-v1',
      sources: {
        spellList: { path: 'Source/SpellList.mes', sourceEntry: 'rules/SpellList.mes', sha256: hash(spellList) },
        componentNames: { path: 'Source/MagicTech.mes', sourceEntry: 'rules/MagicTech.mes', sha256: hash(names) },
      },
    },
    { readBytes: async (name: string) => files.get(name) },
  )
  const optionsFor = (overrides = {}) => ({
    manager: f.manager,
    map: f.map,
    player: f.actor,
    references,
    ownership: f.ownership,
    merchant: f.host,
    scripts: f.scripts,
    resources,
    content,
    ...overrides,
  })
  const runs = new api.Runs(optionsFor())
  let lateFault = false,
    skipCaptureJoin = false
  f.scripts.engine.host.prepareFinalizedWorld = (draft: any) => {
    const value = f.gold.transactions.finalCandidate(draft),
      candidate = value && api.readAuthorityItemFinalCandidate(value, f.gold.transactions),
      registry = candidate?.entityRegistry ?? f.manager.entities,
      prefix = runs.captures(draft),
      refs = references.prepareUniverse(
        registry,
        mint(value),
        candidate?.registration,
        skipCaptureJoin ? undefined : prefix,
      ),
      run = runs.prepareFinalizedWorld(draft, refs, registry)
    const participants = [
      refs,
      ...(run ? [run] : []),
      ...(lateFault
        ? [
            {
              preflightApply() {},
              apply() {
                throw Error('controlled late run failure')
              },
              preflightRollback() {},
              rollback() {},
              publish() {},
              discard() {},
            },
          ]
        : []),
    ]
    return api.prepareAuthorityWorldCommit(participants)
  }
  const birth = f.prepare((draft: any) => {
    id = f.itemBirths.create(10059, 'Owned', [20, 22], draft)
  })
  commit(birth)
  commit(
    f.prepare((draft: any) => {
      assert.equal(f.nativeTransfers.transfer(id, f.actor.id, draft, f.invocation).ok, true)
    }),
  )
  item = f.manager.entities.get(id)
  assert.ok(item)
  const prepare = (action: (draft: any) => void) => f.prepare(action)
  const consume = (draft: any) => {
    runs.stageConsumed(item, draft)
    f.lifecycle.destroy(item.sourcePath, draft, f.invocation)
  }
  t.after(() => {
    runs.dispose()
    resources.clear()
    references.dispose()
    initial.dispose()
    content.dispose()
    f.close?.()
  })
  return {
    f,
    item,
    target,
    references,
    resources,
    content,
    runs,
    prepare,
    consume,
    optionsFor,
    published,
    mint,
    fault(value = true) {
      lateFault = value
    },
    skipJoin(value = true) {
      skipCaptureJoin = value
    },
  }
}
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}
function prepareRestore(
  q: Awaited<ReturnType<typeof fixture>>,
  image: unknown,
  referenceImage = q.references.snapshot(),
  resourceImage = q.resources.snapshot(),
  destroyedSourceIds?: ReadonlySet<string>,
) {
  const resources = q.resources.prepareRestore(resourceImage, resourceImage.clockMs),
    registry = q.f.manager.entities,
    references = q.references.prepareRestore(referenceImage, registry, q.mint())
  try {
    const runs = q.runs.prepareRestore(image, {
      references,
      resources,
      registry,
      ...(destroyedSourceIds ? { destroyedSourceIds } : {}),
    })
    return {
      runs,
      references,
      resources,
      apply() {
        resources.preflightApply()
        references.preflightApply()
        runs.preflightApply()
        resources.apply()
        references.apply()
        runs.apply()
      },
      publish() {
        runs.publish()
        references.publish()
        resources.publish()
        runs.discard()
        references.discard()
        resources.discard()
      },
      rollback() {
        runs.preflightRollback()
        references.preflightRollback()
        resources.preflightRollback()
        runs.rollback()
        references.rollback()
        resources.rollback()
        runs.discard()
        references.discard()
        resources.discard()
      },
    }
  } catch (error) {
    references.discard()
    resources.discard()
    throw error
  }
}
function consumedRun(q: Awaited<ReturnType<typeof fixture>>) {
  let token: any
  commit(
    q.prepare(draft => {
      const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft)
      token = q.runs.stageAdmittedRun(invocation, draft)
      q.consume(draft)
    }),
  )
  return token
}
test('explicit189 content cannot allocate a live run before the actual lifetime owner is integrated', async t => {
  const q = await fixture(t, { slots: [189, 10000, 10000, 10000, 10000], timedContent: true }),
    before = JSON.stringify(q.runs.snapshot()),
    ownership = JSON.stringify(q.f.ownership.checkpointStates())
  assert.equal(q.content.definition(189).id, 189)
  assert.throws(
    () =>
      q.prepare(draft => {
        const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft)
        assert.equal(q.runs.readInvocation(invocation, draft).definition.id, 189)
        q.runs.stageAdmittedRun(invocation, draft)
      }),
    /lifetime owner/,
  )
  assert.equal(JSON.stringify(q.runs.snapshot()), before)
  assert.equal(JSON.stringify(q.f.ownership.checkpointStates()), ownership)
})

test('NoStack reads same-draft and consumed End runs in physical order without granting a writer', async t => {
  const q = await fixture(t)
  let first: any, second: any
  const tx = q.prepare(draft => {
    assert.equal(q.runs.findNoStack(null, 150, q.target, draft), null)
    const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft)
    first = q.runs.stageAdmittedRun(invocation, draft)
    assert.equal(q.runs.findNoStack(null, 150, q.target, draft), 0)
    assert.equal(q.runs.findNoStack(first, 150, q.target, draft), null)
    const [next] = q.runs.captureUiItemUsed(q.item, q.target, draft)
    second = q.runs.stageAdmittedRun(next, draft)
    assert.equal(q.runs.findNoStack(first, 150, q.target, draft), 1)
    q.consume(draft)
    q.runs.stageEnd(first, draft)
    assert.equal(q.runs.findNoStack(null, 150, q.target, draft), 0)
    assert.equal(q.runs.readStagedRun(first, draft).source, null)
    q.runs.stageRetire(first, draft)
    assert.equal(q.runs.findNoStack(null, 150, q.target, draft), 1)
  })
  commit(tx)
  const before = JSON.stringify(q.runs.snapshot()),
    probe = q.prepare(draft => {
      assert.equal(q.runs.findNoStack(null, 150, q.target, draft), 1)
      assert.equal(q.runs.findNoStack(second, 150, q.target, draft), null)
    })
  commit(probe)
  assert.equal(JSON.stringify(q.runs.snapshot()), before)
})
test('NoStack authenticates real draft and excluded ticket before caller-provided actors', async t => {
  const q = await fixture(t),
    other = await fixture(t)
  let calls = 0
  const actor = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('actor supplier')
      },
    },
  )
  assert.throws(() => q.runs.findNoStack(null, 150, actor, {}))
  assert.equal(calls, 0)
  assert.throws(() => q.prepare(draft => q.runs.findNoStack({}, 150, null, draft)), /excluded run/)
  assert.throws(
    () => q.prepare(draft => q.runs.findNoStack(null, 150, other.target, draft)),
    /allocation|reference|current/i,
  )
})
test('NoStack captured entry rejects forged owners before suppliers and ignores method shadows', async t => {
  let calls = 0
  const actor = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
    },
  )
  assert.throws(() => api.findAuthorityOriginalSpellNoStack({}, null, 150, actor, {}))
  assert.equal(calls, 0)
  const q = await fixture(t)
  q.runs.findNoStack = () => {
    throw Error('shadow')
  }
  commit(
    q.prepare(draft => {
      assert.equal(api.findAuthorityOriginalSpellNoStack(q.runs, null, 150, q.target, draft), null)
    }),
  )
})
test('NoStack subject allocation is revalidated before commit and releases its query reservation on failure', async t => {
  const q = await fixture(t),
    before = JSON.stringify(q.runs.snapshot())
  const tx = q.prepare(draft => {
    assert.equal(q.runs.findNoStack(null, 150, q.target, draft), null)
  })
  q.f.manager.removeEntity(q.target)
  assert.throws(() => tx.commit(), /allocation|reference|expired|current/i)
  assert.equal(JSON.stringify(q.runs.snapshot()), before)
})
test('NoStack cannot observe forged active flags retained in an inactive saved cell', async t => {
  const q = await fixture(t),
    image = structuredClone(q.runs.snapshot())
  image.pool.cells[400].flags = 1
  assert.throws(() => prepareRestore(q, image), /inactive run/)
})

test('genuine held source captures source,parent,target,NULL attacker and survives ConsumeFood in one world commit', async t => {
  const q = await fixture(t),
    { runs, f, item, target } = q,
    before = q.references.snapshot(),
    oldFacet = f.host.itemSpellSource(item),
    sourceLocation = { low: item.base.location.y, high: item.base.location.x }
  let token: any, prefix: any
  const tx = q.prepare(draft => {
    const invocations = runs.captureUiItemUsed(item, target, draft)
    assert.equal(invocations.length, 1)
    const invocation = runs.readInvocation(invocations[0], draft)
    assert.equal(invocation.source === item && invocation.parent === f.actor && invocation.target === target, true)
    token = runs.stageAdmittedRun(invocations[0], draft)
    prefix = runs.captures(draft)
    assert.equal(prefix.references.length, 4)
    assert.deepEqual(
      prefix.references.map((r: any) => r.currentHandle),
      [
        q.references.handleFor(item),
        q.references.handleFor(f.actor),
        q.references.handleFor(target),
        { low: 0, high: 0 },
      ],
    )
    q.consume(draft)
  })
  assert.deepEqual(q.references.snapshot(), before)
  assert.equal(runs.pending().length, 0)
  commit(tx)
  const read = runs.readForGoal(token)
  assert.equal(read.source, null)
  assert.equal(read.parent === f.actor && read.target === target, true)
  assert.deepEqual(
    [read.record.definitionId, read.record.action, read.record.flags, read.record.sourceType],
    [150, 0, 1, -1],
  )
  assert.deepEqual(read.record.source.currentHandle, { low: 0, high: 0 })
  assert.equal(read.record.source.saved.rawObjectId.slice(0, 4), '0000')
  assert.deepEqual(read.record.sourceLocation, sourceLocation)
  assert.equal(read.record.parent.saved.rawObjectId, prefix.references[1].saved.rawObjectId)
  assert.equal(read.record.target.saved.rawObjectId, prefix.references[2].saved.rawObjectId)
  assert.throws(() => api.readOriginalItemSpellSource(oldFacet, item), /destroyed|activation/)
  assert.equal(runs.pending().length, 1)
  assert.equal(q.published.length, 0, 'capturing a run never invents a heal')
})
test('a normal refused invocation still consumes Food and does not manufacture a run', async t => {
  const q = await fixture(t)
  commit(
    q.prepare(draft => {
      assert.equal(q.runs.captureUiItemUsed(q.item, q.target, draft).length, 1)
      q.consume(draft)
    }),
  )
  assert.equal(q.runs.pending().length, 0)
  assert.equal(q.f.ownership.isDestroyed(q.item.sourcePath), true)
})
test('same-draft goal reading exposes captured fields before publication and detached source after ConsumeFood', async t => {
  const q = await fixture(t)
  let token: any, capturedDraft: any, planned: any
  const tx = q.prepare(draft => {
    capturedDraft = draft
    const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft)
    token = q.runs.stageAdmittedRun(invocation, draft)
    const first = q.runs.readStagedRun(token, draft)
    assert.deepEqual(
      [first.slot, first.fields.definitionId, first.fields.sourceType, first.fields.itemTriggerMask],
      [0, 150, 9, 0x1000],
    )
    assert.equal(first.source === q.item && first.parent === q.f.actor && first.target === q.target, true)
    assert.equal(q.runs.pending().length, 0)
    assert.throws(() => q.runs.readForGoal(token), /uncommitted/)
    q.consume(draft)
    planned = q.runs.readStagedRun(token, draft)
    assert.equal(planned.source, null)
    assert.equal(planned.parent === q.f.actor && planned.target === q.target, true)
    assert.equal(planned.fields.sourceType, -1)
    assert.deepEqual(planned.fields.source.currentHandle, { low: 0, high: 0 })
    assert.equal(Object.isFrozen(planned) && Object.isFrozen(planned.fields.source.saved), true)
  })
  assert.throws(() => q.runs.readStagedRun(token, capturedDraft), /draft|active|expired|sealed/)
  commit(tx)
  const current = q.runs.readForGoal(token)
  assert.equal(current.record.id, planned.slot)
  assert.deepEqual(current.record.source, planned.fields.source)
  assert.equal(current.source, null)
})
test('goal start captures five fresh ordered references in the same reversible consumed-source prefix', async t => {
  const q = await fixture(t),
    before = q.references.snapshot()
  let token: any, goal: any, capturedDraft: any
  const tx = q.prepare(draft => {
    capturedDraft = draft
    const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft)
    token = q.runs.tryStageAdmittedRun(invocation, draft)
    assert.ok(token)
    q.consume(draft)
    const run = q.runs.readStagedRun(token, draft)
    goal = q.runs.captureGoalStart(token, draft)
    assert.equal(goal.spellRunId, run.slot)
    assert.deepEqual(goal.capturedTargetLocation, { low: 0, high: 0 })
    assert.notDeepEqual(
      run.fields.sourceLocation,
      goal.capturedTargetLocation,
      'item pose is not the selected object-target override',
    )
    assert.deepEqual(
      goal.objects.map((row: any) => row.currentHandle),
      [
        q.references.handleFor(q.f.actor),
        q.references.handleFor(q.target),
        ...Array.from({ length: 3 }, () => ({ low: 0, high: 0 })),
      ],
    )
    assert.equal(
      goal.objects[0] === run.fields.parent || goal.objects[1] === run.fields.target,
      false,
      'goal captures do not alias run notification records',
    )
    assert.deepEqual(
      goal.objects.slice(2).map((row: any) => row.saved),
      Array.from({ length: 3 }, () => ({
        rawObjectId: '0'.repeat(48),
        location: { low: 0, high: 0 },
        mapId: 0,
        reservedTail: '00000000',
      })),
    )
    assert.equal(q.runs.captures(draft).references.length, 10, 'run4 + source detach1 + goal5 share one capture prefix')
    assert.equal(q.runs.captureGoalStart(token, draft) === goal, true)
    assert.equal(q.runs.captures(draft).references.length, 10)
    assert.equal(Object.isFrozen(goal) && Object.isFrozen(goal.objects) && Object.isFrozen(goal.objects[0].saved), true)
  })
  assert.deepEqual(q.references.snapshot(), before)
  assert.throws(() => q.runs.captureGoalStart(token, capturedDraft), /draft|active|expired|sealed/)
  commit(tx)
  assert.equal(q.runs.readForGoal(token).source, null)
})
test('goal capture rejects copied run tickets without publishing reference or ownership changes', async t => {
  const q = await fixture(t),
    refs = q.references.snapshot(),
    ownership = q.f.ownership.checkpointStates()
  assert.throws(
    () =>
      q.prepare(draft => {
        const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft),
          token = q.runs.stageAdmittedRun(invocation, draft)
        try {
          q.runs.captureGoalStart({ ...token }, draft)
        } catch {}
      }),
    /foreign|expired|poison|failed/,
  )
  assert.deepEqual(q.references.snapshot(), refs)
  assert.deepEqual(q.f.ownership.checkpointStates(), ownership)
  assert.equal(q.runs.pending().length, 0)
})
test('named Begin and End writers preserve the captured item trigger after source detachment', async t => {
  const q = await fixture(t)
  let token: any
  commit(
    q.prepare(draft => {
      const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft)
      token = q.runs.stageAdmittedRun(invocation, draft)
      q.consume(draft)
      q.runs.stageBegin(token, draft)
      assert.deepEqual(
        [q.runs.readStagedRun(token, draft).fields.action, q.runs.readStagedRun(token, draft).fields.flags],
        [0, 5],
      )
      q.runs.stageEnd(token, draft)
      const end = q.runs.readStagedRun(token, draft)
      assert.deepEqual(
        [end.fields.action, end.fields.flags, end.fields.itemTriggerMask, end.fields.sourceType],
        [2, 5, 0x1000, -1],
      )
      assert.equal(end.source, null)
    }),
  )
  assert.deepEqual(
    [
      q.runs.readForGoal(token).record.action,
      q.runs.readForGoal(token).record.flags,
      q.runs.readForGoal(token).record.itemTriggerMask,
    ],
    [2, 5, 0x1000],
  )
  assert.equal(q.published.length, 0, 'processing fields grant no resource/component execution')
})
test('ordinary and cancelled End preserve action2 before the native processing4 write', async t => {
  const q = await fixture(t),
    original = api.Pool.prototype.prepareBatch,
    observed: number[][] = []
  let cancelled: any, ordinary: any
  api.Pool.prototype.prepareBatch = function (operations: any[]) {
    for (const op of operations) if (op.kind === 'replace') observed.push([op.fields.action, op.fields.flags])
    return original.call(this, operations)
  }
  let tx: any
  try {
    tx = q.prepare(draft => {
      const [first] = q.runs.captureUiItemUsed(q.item, q.target, draft)
      cancelled = q.runs.stageAdmittedRun(first, draft)
      q.runs.stageEnd(cancelled, draft)
      const [second] = q.runs.captureUiItemUsed(q.item, q.target, draft)
      ordinary = q.runs.stageAdmittedRun(second, draft)
      q.runs.stageBegin(ordinary, draft)
      q.runs.stageEnd(ordinary, draft)
    })
  } finally {
    api.Pool.prototype.prepareBatch = original
  }
  assert.deepEqual(observed, [
    [2, 1],
    [2, 5],
    [0, 1],
    [0, 5],
    [2, 5],
    [2, 5],
  ])
  commit(tx)
  for (const token of [cancelled, ordinary])
    assert.deepEqual([q.runs.readForGoal(token).record.action, q.runs.readForGoal(token).record.flags], [2, 5])
})
test('published-run End and retirement advertise explicit work without a fresh capture or item transaction', async t => {
  const q = await fixture(t),
    token = consumedRun(q)
  commit(
    q.prepare(draft => {
      assert.equal(q.runs.hasDraftOperations(draft), false)
      q.runs.stageEnd(token, draft)
      assert.equal(q.runs.captures(draft), undefined)
      assert.equal(q.runs.hasDraftOperations(draft), true)
      q.runs.stageRetire(token, draft)
      assert.equal(q.runs.hasDraftOperations(draft), true)
      assert.equal(q.runs.pending().length, 1, 'staging never retires the published run early')
    }),
  )
  assert.equal(q.runs.pending().length, 0)
  let captured: any
  commit(
    q.prepare(draft => {
      captured = draft
      assert.equal(q.runs.hasDraftOperations(draft), false)
    }),
  )
  assert.equal(q.runs.hasDraftOperations(captured), false, 'released private key cannot reveal or recreate work')
  assert.throws(() => q.runs.captureUiItemUsed(q.item, q.target, captured), /draft|active|expired/)
})
test('revoked world finalizers inspect empty clock and nonempty run work without granting draft mutations', async t => {
  const q = await fixture(t),
    host = q.f.scripts.engine.host,
    original = host.prepareFinalizedWorld,
    observed: { operations: boolean; captures: number }[] = []
  host.prepareFinalizedWorld = (draft: any) => {
    assert.throws(() => q.f.scripts.engine.assertDraft(draft), /draft|active|expired/)
    const operations = q.runs.hasDraftOperations(draft),
      captures = q.runs.captures(draft)?.references.length ?? 0
    observed.push({ operations, captures })
    assert.equal(q.runs.hasDraftOperations({ ...draft }), false, 'a copied draft is not the private Work key')
    assert.equal(q.runs.captures({ ...draft }), undefined)
    assert.throws(() => q.runs.captureUiItemUsed(q.item, q.target, draft), /draft|active|expired/)
    return original(draft)
  }
  commit(q.f.scripts.engine.prepareAdvance(25))
  assert.equal(q.f.scripts.clockMs, 200, 'script game-clock units advance eight per elapsed millisecond')
  assert.deepEqual(observed, [{ operations: false, captures: 0 }])
  const token = consumedRun(q)
  assert.equal(observed.at(-1)!.operations, true)
  assert.equal(observed.at(-1)!.captures, 5)
  commit(
    q.prepare(draft => {
      q.runs.stageEnd(token, draft)
      q.runs.stageRetire(token, draft)
    }),
  )
  assert.deepEqual(observed.at(-1), { operations: true, captures: 0 })
  assert.equal(q.runs.pending().length, 0)
  commit(q.f.scripts.engine.prepareAdvance(25))
  assert.equal(q.f.scripts.clockMs, 400)
  assert.deepEqual(observed.at(-1), { operations: false, captures: 0 })
})
test('normal goal-admission failure retires an allocated run without refunding consumed Food', async t => {
  const q = await fixture(t)
  let token: any
  commit(
    q.prepare(draft => {
      const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft)
      token = q.runs.stageAdmittedRun(invocation, draft)
      q.runs.stageRetire(token, draft)
      q.consume(draft)
    }),
  )
  assert.equal(q.runs.pending().length, 0)
  assert.equal(q.f.ownership.isDestroyed(q.item.sourcePath), true)
  assert.throws(() => q.runs.readForGoal(token), /retired|uncommitted/)
})
test('native512 run capacity refusal preserves the active draft and permits allocation after an explicit retirement', async t => {
  const q = await fixture(t)
  let first: any
  commit(
    q.prepare(draft => {
      const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft)
      first = q.runs.stageAdmittedRun(invocation, draft)
    }),
  )
  const image = structuredClone(q.runs.snapshot()),
    fields = image.pool.cells[0],
    binding = image.runs[0]
  image.pool.cells = Array.from({ length: 512 }, (_, slot) => ({ ...structuredClone(fields), id: slot }))
  image.pool.activeCount = 512
  image.runs = Array.from({ length: 512 }, (_, slot) => ({ ...structuredClone(binding), slot }))
  const restored = prepareRestore(q, image)
  restored.apply()
  restored.publish()
  const old = restored.runs.runs[0].token
  let replacement: any
  commit(
    q.prepare(draft => {
      const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft)
      assert.equal(q.runs.tryStageAdmittedRun(invocation, draft), null)
      assert.equal(q.runs.captures(draft), undefined)
      assert.equal(q.runs.hasDraftOperations(draft), false)
      q.runs.stageRetire(old, draft)
      replacement = q.runs.tryStageAdmittedRun(invocation, draft)
      assert.ok(replacement)
      assert.equal(q.runs.readStagedRun(replacement, draft).slot, 0)
      assert.equal(q.runs.captures(draft).references.length, 4)
    }),
  )
  assert.equal(q.runs.pending().length, 512)
  assert.equal(q.runs.readForGoal(replacement).record.id, 0)
  assert.throws(() => q.runs.readForGoal(first), /retired|uncommitted|expired/)
  assert.equal(q.f.ownership.isDestroyed(q.item.sourcePath), false)
})
test('a late applied world fault reverses run state and genuine source consumption together', async t => {
  const q = await fixture(t),
    beforeRefs = q.references.snapshot(),
    beforeOwnership = q.f.ownership.checkpointStates()
  q.fault()
  const tx = q.prepare(draft => {
    const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft)
    q.runs.stageAdmittedRun(invocation, draft)
    q.consume(draft)
  })
  assert.throws(() => tx.commit(), /controlled late run failure/)
  assert.equal(q.runs.pending().length, 0)
  assert.equal(q.f.ownership.isDestroyed(q.item.sourcePath), false)
  assert.deepEqual(q.references.snapshot(), beforeRefs)
  assert.deepEqual(q.f.ownership.checkpointStates(), beforeOwnership)
  q.fault(false)
  commit(
    q.prepare(draft => {
      const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft)
      q.runs.stageAdmittedRun(invocation, draft)
      q.consume(draft)
    }),
  )
  assert.equal(q.runs.pending().length, 1, 'rollback releases reservations for a new genuine transaction')
})
test('copied invocation tokens poison the real draft and leave the source held', async t => {
  const q = await fixture(t)
  assert.throws(
    () =>
      q.prepare(draft => {
        const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft)
        try {
          q.runs.stageAdmittedRun({ ...invocation }, draft)
        } catch {}
      }),
    /foreign|expired|poison|failed/,
  )
  assert.equal(q.f.ownership.isDestroyed(q.item.sourcePath), false)
  assert.equal(q.runs.pending().length, 0)
  commit(
    q.prepare(draft => {
      const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft)
      q.runs.stageAdmittedRun(invocation, draft)
    }),
  )
  assert.equal(q.runs.pending().length, 1)
})
test('source-v1 rejects a current Use binding instead of bypassing its script', async t => {
  const q = await fixture(t)
  q.f.scripts.engine.registerAttachment(`${q.item.sourcePath}#1`, {
    scriptId: 'arcanum:2816',
    flags: 0,
    counters: [0, 0, 0, 0],
  })
  assert.throws(() => q.prepare(draft => q.runs.captureUiItemUsed(q.item, q.target, draft)), /Use attachment/)
  assert.equal(q.runs.pending().length, 0)
  assert.equal(q.f.ownership.isDestroyed(q.item.sourcePath), false)
})
test('resource and source content teardown reject prepared work before any consumption', async t => {
  const q = await fixture(t),
    tx = q.prepare(draft => {
      const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft)
      q.runs.stageAdmittedRun(invocation, draft)
      q.consume(draft)
    })
  q.content.dispose()
  assert.throws(() => tx.commit(), /disposed content/)
  assert.equal(q.f.ownership.isDestroyed(q.item.sourcePath), false)
})
test('ordered duplicate source slots create independent allocations before a shared consumption prefix', async t => {
  const q = await fixture(t, { slots: [150, 150, 10000, 150, 150] })
  let tokens: any[] = []
  commit(
    q.prepare(draft => {
      const invocations = q.runs.captureUiItemUsed(q.item, q.target, draft)
      assert.equal(invocations.length, 2)
      tokens = invocations.map((invocation: any) => q.runs.stageAdmittedRun(invocation, draft))
      q.consume(draft)
      assert.equal(q.runs.captures(draft).references.length, 10)
    }),
  )
  assert.deepEqual(
    tokens.map(token => q.runs.readForGoal(token).record.id),
    [0, 1],
  )
  assert.equal(
    tokens.every(token => q.runs.readForGoal(token).source === null),
    true,
  )
})
test('a consumed source does not keep an expired target allocation executable', async t => {
  const q = await fixture(t)
  let token: any
  commit(
    q.prepare(draft => {
      const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft)
      token = q.runs.stageAdmittedRun(invocation, draft)
      q.consume(draft)
    }),
  )
  q.f.manager.removeEntity(q.target)
  assert.throws(() => q.runs.readForGoal(token), /expired|allocation/)
})
test('facade disposal revokes current run and invocation tickets without reviving the source facet', async t => {
  const q = await fixture(t)
  let token: any
  commit(
    q.prepare(draft => {
      const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft)
      token = q.runs.stageAdmittedRun(invocation, draft)
      q.consume(draft)
    }),
  )
  q.runs.dispose()
  assert.throws(() => q.runs.readForGoal(token), /disposed/)
  assert.throws(() => q.runs.pending(), /disposed/)
})
test('private pending-run image restores consumed source history with fresh tickets and retained native bytes', async t => {
  const q = await fixture(t),
    old = consumedRun(q),
    image = q.runs.snapshot(),
    prepared = prepareRestore(q, image),
    restored = prepared.runs.runs[0].token
  assert.equal(image.runs[0].origin.kind, 'item-birth')
  assert.equal(image.runs[0].consumed, true)
  assert.equal(image.pool.cells[0].source.saved.rawObjectId.slice(0, 4), '0000')
  assert.equal(Object.hasOwn(image.pool.cells[0], 'generation'), false)
  assert.equal(q.runs.readForGoal(old).source, null)
  assert.throws(() => q.runs.readForGoal(restored), /uncommitted/)
  prepared.apply()
  prepared.publish()
  assert.throws(() => q.runs.readForGoal(old), /retired|uncommitted/)
  const read = q.runs.readForGoal(restored)
  assert.equal(read.source, null)
  assert.equal(read.parent === q.f.actor && read.target === q.target, true)
  assert.deepEqual(q.runs.snapshot(), image)
  assert.equal(q.f.ownership.isDestroyed(q.item.sourcePath), true)
})
test('outer ownership tombstones must name the exact consumed source before pending-run restore', async t => {
  const q = await fixture(t)
  consumedRun(q)
  const image = q.runs.snapshot(),
    refs = q.references.snapshot(),
    resources = q.resources.snapshot()
  assert.throws(() => prepareRestore(q, image, refs, resources, new Set()), /validated ownership tombstones/)
  assert.throws(
    () => prepareRestore(q, image, refs, resources, new Set(['different-food'])),
    /validated ownership tombstones/,
  )
  const destroyed = new Set<string>(q.f.ownership.checkpointStates().destroyed.map((row: { id: string }) => row.id))
  assert.equal(destroyed.has(q.item.sourcePath), true)
  const prepared = prepareRestore(q, image, refs, resources, destroyed)
  prepared.apply()
  prepared.publish()
  assert.deepEqual(q.runs.snapshot(), image)
})
test('genuine restored-run reader joins only the exact receipt and fresh ticket until its terminal phase', async t => {
  const q = await fixture(t),
    old = consumedRun(q),
    image = q.runs.snapshot(),
    prepared = prepareRestore(q, image),
    token = prepared.runs.runs[0].token
  const before = api.readAuthorityOriginalSpellRunRestore(prepared.runs, token)
  assert.equal(api.readAuthorityOriginalSpellRunRestoreBindings(prepared.runs, q.runs) === prepared.runs.runs, true)
  assert.deepEqual(api.readAuthorityOriginalSpellRunRestore(prepared.runs, token, q.runs), before)
  const foreign = new api.Runs(q.optionsFor())
  t.after(() => foreign.dispose())
  assert.throws(() => api.readAuthorityOriginalSpellRunRestoreBindings(prepared.runs, foreign), /another facade/)
  assert.throws(() => api.readAuthorityOriginalSpellRunRestore(prepared.runs, token, foreign), /another facade/)
  assert.deepEqual(
    [before.slot, before.fields.definitionId, before.fields.sourceType, before.fields.itemTriggerMask],
    [0, 150, -1, 0x1000],
  )
  assert.equal(Object.isFrozen(before) && Object.isFrozen(before.fields.source.saved), true)
  for (const receipt of [{ ...prepared.runs }, new Proxy(prepared.runs, {})])
    assert.throws(() => api.readAuthorityOriginalSpellRunRestore(receipt, token), /genuine pending/)
  let touched = false
  assert.throws(
    () =>
      api.readAuthorityOriginalSpellRunRestoreBindings({
        get runs() {
          touched = true
          throw Error('hostile public rows')
        },
      }),
    /genuine pending/,
  )
  assert.equal(touched, false)
  for (const ticket of [old, { ...token }])
    assert.throws(() => api.readAuthorityOriginalSpellRunRestore(prepared.runs, ticket), /foreign|expired/)
  prepared.apply()
  assert.deepEqual(api.readAuthorityOriginalSpellRunRestore(prepared.runs, token), before)
  prepared.rollback()
  assert.throws(() => api.readAuthorityOriginalSpellRunRestore(prepared.runs, token), /genuine pending|terminal/)
  assert.throws(() => api.readAuthorityOriginalSpellRunRestoreBindings(prepared.runs), /genuine pending|terminal/)
  assert.equal(q.runs.readForGoal(old).source, null)
  const next = prepareRestore(q, image),
    nextToken = next.runs.runs[0].token
  next.apply()
  next.publish()
  assert.throws(() => api.readAuthorityOriginalSpellRunRestore(next.runs, nextToken), /genuine pending|terminal/)
})
test('fresh genuine world restores the same consumed source origin and binds its own parent/target allocations', async t => {
  const first = await fixture(t)
  consumedRun(first)
  const image = first.runs.snapshot(),
    refs = first.references.snapshot(),
    resources = first.resources.snapshot(),
    fresh = await fixture(t)
  // Match the actual saved tombstone through the genuine destruction owner;
  // loading a run never manufactures item consumption.
  commit(fresh.prepare(draft => fresh.consume(draft)))
  const prepared = prepareRestore(fresh, JSON.parse(JSON.stringify(image)), refs, resources)
  prepared.apply()
  prepared.publish()
  const read = fresh.runs.readForGoal(prepared.runs.runs[0].token)
  assert.equal(read.source, null)
  assert.equal(read.parent === fresh.f.actor && read.target === fresh.target, true)
  assert.equal(read.parent === first.f.actor || read.target === first.target, false)
  assert.deepEqual(fresh.runs.snapshot(), image)
  assert.equal(fresh.f.ownership.isDestroyed(fresh.item.sourcePath), true)
})
test('pending-run restore rollback keeps the old tickets and rejects its reserved restored tickets', async t => {
  const q = await fixture(t),
    old = consumedRun(q),
    image = q.runs.snapshot(),
    refs = q.references.snapshot(),
    prepared = prepareRestore(q, image),
    restored = prepared.runs.runs[0].token
  prepared.apply()
  assert.equal(q.runs.readForGoal(restored).source, null)
  prepared.rollback()
  assert.equal(q.runs.readForGoal(old).source, null)
  assert.throws(() => q.runs.readForGoal(restored), /retired|uncommitted/)
  assert.deepEqual(q.runs.snapshot(), image)
  assert.deepEqual(q.references.snapshot(), refs)
})
test('an unconsumed pending image still requires the genuine current live source facet', async t => {
  const q = await fixture(t)
  let old: any
  commit(
    q.prepare(draft => {
      const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft)
      old = q.runs.stageAdmittedRun(invocation, draft)
    }),
  )
  const image = q.runs.snapshot(),
    prepared = prepareRestore(q, image)
  prepared.apply()
  prepared.publish()
  const read = q.runs.readForGoal(prepared.runs.runs[0].token)
  assert.equal(read.source === q.item && read.parent === q.f.actor && read.target === q.target, true)
  assert.throws(() => q.runs.readForGoal(old), /retired|uncommitted/)
  assert.deepEqual(q.runs.snapshot(), image)
})
test('a consumed image cannot silently leave its active source held when the outer ownership commit is absent', async t => {
  const saved = await fixture(t)
  consumedRun(saved)
  const fresh = await fixture(t),
    before = fresh.references.snapshot(),
    prepared = prepareRestore(fresh, saved.runs.snapshot(), saved.references.snapshot())
  assert.throws(() => prepared.apply(), /consumed source destruction/)
  prepared.rollback()
  assert.equal(fresh.runs.pending().length, 0)
  assert.equal(fresh.f.ownership.isDestroyed(fresh.item.sourcePath), false)
  assert.equal(fresh.f.ownership.itemView(fresh.item.sourcePath).parent, fresh.f.actor.sourcePath)
  assert.deepEqual(fresh.references.snapshot(), before)
})
test('restore rejects stale actor/source identities and unsupported phases before installing a prefix', async t => {
  const q = await fixture(t)
  consumedRun(q)
  const before = q.runs.snapshot(),
    edit = (action: (image: any) => void) => {
      const image = JSON.parse(JSON.stringify(before))
      action(image)
      return image
    }
  for (const image of [
    edit(row => {
      row.contentIdentity = 'b'.repeat(64)
    }),
    edit(row => {
      row.runs[0].parent.incarnation++
    }),
    edit(row => {
      row.runs[0].parent = { ...row.runs[0].target }
      row.pool.cells[0].parent = structuredClone(row.pool.cells[0].target)
    }),
    edit(row => {
      row.runs[0].target.key = 'missing'
    }),
    edit(row => {
      row.runs[0].origin.reference.incarnation++
    }),
    edit(row => {
      row.runs[0].origin.catalogIdentity = 'b'.repeat(64)
    }),
    edit(row => {
      row.runs.pop()
    }),
    edit(row => {
      row.pool.cells[0].source.currentHandle.low = 1
    }),
    edit(row => {
      row.pool.cells[0].itemTriggerMask = 0
    }),
    edit(row => {
      row.pool.cells[0].attacker.currentHandle.low = 1
    }),
    edit(row => {
      row.pool.cells[0].objectList.push(row.pool.cells[0].target)
    }),
  ]) {
    assert.throws(() => prepareRestore(q, image), /spell|origin|source|actor|binding|active|unsupported|historical/)
    assert.deepEqual(q.runs.snapshot(), before)
  }
})
test('a competing reference commit expires a pending restore without retaining its reservation after discard', async t => {
  const q = await fixture(t)
  consumedRun(q)
  const image = q.runs.snapshot(),
    prepared = prepareRestore(q, image)
  commit(q.prepare(() => {}))
  assert.throws(() => prepared.runs.preflightApply(), /expired|superseded|candidate/)
  prepared.runs.discard()
  prepared.references.discard()
  prepared.resources.discard()
  const retry = prepareRestore(q, image)
  retry.apply()
  retry.publish()
  assert.equal(q.runs.pending().length, 1)
})
test('failed installed actor proof latches the restore rollback barrier and never permits discard or earlier undo', async t => {
  const q = await fixture(t)
  consumedRun(q)
  const prepared = prepareRestore(q, q.runs.snapshot())
  prepared.apply()
  q.f.manager.removeEntity(q.target)
  let blocked: unknown
  try {
    prepared.runs.preflightRollback()
  } catch (error) {
    blocked = error
  }
  assert.equal(blocked instanceof Error, true)
  for (const action of [
    () => prepared.runs.rollback(),
    () => prepared.runs.discard(),
    () => prepared.runs.preflightRollback(),
  ]) {
    let actual: unknown
    try {
      action()
    } catch (error) {
      actual = error
    }
    assert.equal(actual === blocked, true)
  }
  // Teardown owns these now-unusable reference/resource candidates, not an
  // attempted physical rewind around the failed run barrier.
})
test('a reference candidate without the exact capture prefix rejects before source consumption', async t => {
  const q = await fixture(t)
  q.skipJoin()
  const tx = q.prepare(draft => {
    const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft)
    q.runs.stageAdmittedRun(invocation, draft)
    q.consume(draft)
  })
  assert.throws(() => tx.commit(), /capture|joined|prefix/)
  assert.equal(q.runs.pending().length, 0)
  assert.equal(q.f.ownership.isDestroyed(q.item.sourcePath), false)
})
test('foreign draft callbacks are never consulted before actual engine authentication', async t => {
  const q = await fixture(t)
  let callbacks = 0
  const foreign = {
    get guard() {
      callbacks++
      throw Error('foreign guard must not run')
    },
  }
  for (const call of [
    () => q.runs.captureUiItemUsed(q.item, q.target, foreign),
    () => q.runs.readInvocation({}, foreign),
    () => q.runs.stageAdmittedRun({}, foreign),
    () => q.runs.stageConsumed(q.item, foreign),
    () => q.runs.stageRetire({}, foreign),
  ]) {
    assert.throws(call, /active draft/)
  }
  assert.equal(callbacks, 0)
  assert.equal(q.runs.pending().length, 0)
})

function removalTuple(q: Awaited<ReturnType<typeof fixture>>) {
  const { merchant, content, ...expected } = q.optionsFor()
  return expected
}
test('item removal source census uses actual pool and refuses pending SOURCE without partial effects', async t => {
  const q = await fixture(t),
    before = q.runs.snapshot(),
    ownership = q.f.ownership.checkpointStates()
  commit(q.prepare(draft => api.assertAuthoritySourceSpellItemRemovalExcluded(q.runs, removalTuple(q), q.item, draft)))
  assert.deepEqual(q.runs.snapshot(), before)
  assert.throws(
    () =>
      q.prepare(draft => {
        const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft)
        q.runs.stageAdmittedRun(invocation, draft)
        api.assertAuthoritySourceSpellItemRemovalExcluded(q.runs, removalTuple(q), q.item, draft)
      }),
    /pending spell|retained spell/,
  )
  assert.deepEqual(q.runs.snapshot(), before)
  assert.deepEqual(q.f.ownership.checkpointStates(), ownership)
})
test('item removal source census follows current SOURCE after detachment rather than historical origin', async t => {
  const q = await fixture(t)
  let token: any
  commit(
    q.prepare(draft => {
      const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft)
      token = q.runs.stageAdmittedRun(invocation, draft)
    }),
  )
  assert.throws(
    () => q.prepare(draft => api.assertAuthoritySourceSpellItemRemovalExcluded(q.runs, removalTuple(q), q.item, draft)),
    /retained spell/,
  )
  commit(
    q.prepare(draft => {
      q.consume(draft)
      api.assertAuthoritySourceSpellItemRemovalExcluded(q.runs, removalTuple(q), q.item, draft)
    }),
  )
  assert.equal(q.runs.readForGoal(token).source, null)
})
test('item removal source census requires genuine Draft before guard and exact world despite method shadows', async t => {
  const q = await fixture(t)
  let guards = 0
  assert.throws(
    () =>
      api.assertAuthoritySourceSpellItemRemovalExcluded(q.runs, removalTuple(q), q.item, {
        guard() {
          guards++
        },
      }),
    /draft|active|actual|foreign/i,
  )
  assert.equal(guards, 0)
  q.runs.assertSourceItemRemovalExcluded = () => {
    throw Error('untrusted own shadow')
  }
  commit(q.prepare(draft => api.assertAuthoritySourceSpellItemRemovalExcluded(q.runs, removalTuple(q), q.item, draft)))
  assert.throws(
    () =>
      q.prepare(draft =>
        api.assertAuthoritySourceSpellItemRemovalExcluded(
          q.runs,
          { ...removalTuple(q), references: {} },
          q.item,
          draft,
        ),
      ),
    /another Source tuple/,
  )
  const tuple = removalTuple(q)
  let calls = 0
  Object.defineProperty(tuple, 'resources', {
    get() {
      calls++
      return q.resources
    },
  })
  assert.throws(
    () => q.prepare(draft => api.assertAuthoritySourceSpellItemRemovalExcluded(q.runs, tuple, q.item, draft)),
    /data/i,
  )
  assert.equal(calls, 0)
})

test('death actor census admits an empty controlled-player bank and rejects pending and committed participation', async t => {
  const q = await fixture(t),
    { ownership, ...tuple } = removalTuple(q),
    before = q.runs.snapshot()
  commit(q.prepare(draft => api.assertAuthoritySourceSpellActorParticipationExcluded(q.runs, tuple, q.f.actor, draft)))
  assert.deepEqual(q.runs.snapshot(), before)
  assert.throws(
    () =>
      q.prepare(draft => {
        const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft)
        q.runs.stageAdmittedRun(invocation, draft)
        api.assertAuthoritySourceSpellActorParticipationExcluded(q.runs, tuple, q.f.actor, draft)
      }),
    /participation/,
  )
  assert.deepEqual(q.runs.snapshot(), before)
  commit(
    q.prepare(draft => {
      const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft)
      q.runs.stageAdmittedRun(invocation, draft)
    }),
  )
  for (const actor of [q.f.actor, q.target])
    assert.throws(
      () => q.prepare(draft => api.assertAuthoritySourceSpellActorParticipationExcluded(q.runs, tuple, actor, draft)),
      /participation/,
    )
})

test('death actor census authenticates the draft tuple and captured method before caller accessors', async t => {
  const q = await fixture(t),
    { ownership, ...tuple } = removalTuple(q)
  let calls = 0
  assert.throws(
    () =>
      api.assertAuthoritySourceSpellActorParticipationExcluded(q.runs, tuple, q.f.actor, {
        guard() {
          calls++
        },
      }),
    /draft|actual|active|foreign/i,
  )
  assert.equal(calls, 0)
  q.runs.assertSourceActorParticipationExcluded = () => {
    throw Error('own method shadow')
  }
  commit(q.prepare(draft => api.assertAuthoritySourceSpellActorParticipationExcluded(q.runs, tuple, q.f.actor, draft)))
  assert.throws(
    () =>
      q.prepare(draft =>
        api.assertAuthoritySourceSpellActorParticipationExcluded(q.runs, { ...tuple, resources: {} }, q.f.actor, draft),
      ),
    /another Source tuple/,
  )
  const bad = { ...tuple }
  Object.defineProperty(bad, 'resources', {
    get() {
      calls++
      return q.resources
    },
  })
  assert.throws(
    () => q.prepare(draft => api.assertAuthoritySourceSpellActorParticipationExcluded(q.runs, bad, q.f.actor, draft)),
    /data/i,
  )
  assert.equal(calls, 0)
})

test('dialogue absence proof reads the actual bank including a same-draft unrelated active spell', async t => {
  const q = await fixture(t),
    { ownership, ...tuple } = removalTuple(q),
    before = q.runs.snapshot()
  commit(q.prepare(draft => q.runs.assertSourceDialogueSpellAbsent(tuple, 58, draft)))
  assert.deepEqual(q.runs.snapshot(), before)
  let token: any
  commit(
    q.prepare(draft => {
      q.runs.assertSourceDialogueSpellAbsent(tuple, 58, draft)
      const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft)
      token = q.runs.stageAdmittedRun(invocation, draft)
      q.runs.stageBegin(token, draft)
      q.runs.assertSourceDialogueSpellAbsent(tuple, 58, draft)
    }),
  )
  const active = q.runs.readForGoal(token).record
  assert.equal(active.definitionId, 150)
  assert.equal(active.flags & 1, 1)
  commit(q.prepare(draft => q.runs.assertSourceDialogueSpellAbsent(tuple, 58, draft)))
})

test('dialogue absence proof authenticates before callbacks and expires after a competing bank commit', async t => {
  const q = await fixture(t),
    { ownership, ...tuple } = removalTuple(q)
  let callbacks = 0
  assert.throws(
    () =>
      q.runs.assertSourceDialogueSpellAbsent(tuple, 58, {
        guard() {
          callbacks++
        },
      }),
    /draft|actual|active|foreign/i,
  )
  assert.equal(callbacks, 0)
  assert.throws(
    () => q.prepare(draft => q.runs.assertSourceDialogueSpellAbsent({ ...tuple, resources: {} }, 58, draft)),
    /another Source tuple/,
  )
  const bad = { ...tuple }
  Object.defineProperty(bad, 'resources', {
    get() {
      callbacks++
      return q.resources
    },
  })
  assert.throws(() => q.prepare(draft => q.runs.assertSourceDialogueSpellAbsent(bad, 58, draft)), /data/i)
  assert.equal(callbacks, 0)
  const stale = q.prepare(draft => q.runs.assertSourceDialogueSpellAbsent(tuple, 58, draft))
  commit(
    q.prepare(draft => {
      const [invocation] = q.runs.captureUiItemUsed(q.item, q.target, draft)
      q.runs.stageAdmittedRun(invocation, draft)
    }),
  )
  const committed = q.runs.snapshot()
  assert.throws(() => stale.commit(), /prefix changed|no longer current/)
  assert.deepEqual(q.runs.snapshot(), committed)
})
