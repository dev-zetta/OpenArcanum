// SPDX-License-Identifier: GPL-3.0-or-later
// Actual Manager, branded byte intake, retained births, common coordinator and
// AI restore. The patrol is independently authored; no retail AI is admitted.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { authorityContainerBirthFixture } =
  require('./fixtures/authority-container-births.cts') as import('./fixtures/authority-container-births.cts').OwnedAuthorityContainerBirthFixtures
type Draft = import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {default as Ai,reviewGeneratedAiRegistry,reviewItemAiRegistry,reviewContainerAiRegistry} from './server/authority/AuthorityAi';
    export {default as AuthorityContainerBirths} from './server/authority/AuthorityContainerBirths';
    export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths';
    export {default as AuthorityItemTransactions} from './server/authority/AuthorityItemTransactions';
    export {default as AuthorityGold} from './server/authority/AuthorityGold';
    export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export * from './server/authority/OriginalContainerBirthContent';
    export * from './server/authority/OriginalInventoryRecipeContent';
    export * from './server/authority/OriginalItemBirthTerrain';
    export {default as Manager} from './shared/entity/Manager';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-ai-container-registry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})

async function fixture() {
  // The patrol is part of the authored world and needs the loader's document
  // identity when AI binds it. Restored Container and item allocations still
  // enter through the staged registration path under test.
  const patrol = {
    Base: { type: 'Npc', prototype: 20000, location: [40, 40], offset: [0, 0], flags: [] },
    Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null, flags: [] },
    Npc: { flags: [], waypoints: [], aiProfile: 'owned:patrol' },
  }
  const f = await authorityContainerBirthFixture(api, {
    initialNpc: { id: 'patrol', sourcePath: 'owned:patrol', raw: patrol },
  })
  const rules = {
    format: 'openarcanum-ai-profiles',
    version: 1,
    profiles: [
      {
        id: 'owned:patrol',
        objectId: 'owned:patrol',
        home: [40, 40],
        waypoints: [[41, 40]],
        stepGameMs: 80,
        waypointWaitGameMs: 80,
        thinkGameMs: 80,
        leash: 4,
        switchMargin: 0.1,
        minCommitGameMs: 80,
      },
    ],
  }
  const ai = new api.Ai(f.map, rules, new Map([['0', f.actor]])),
    services = new Map([['Owned', ai]])
  const snapshot = () => api.Ai.snapshotWorld(services)
  const candidate = () => {
    const value = snapshot()
    for (const row of value.maps) row.state.clockMs = 80
    return value
  }
  const stage = (saved: any) => {
    const restored = f.restore(saved, true),
      registry = restored.registration.entityRegistry,
      universe = restored.currency.universe
    const containers = api.reviewContainerAiRegistry(registry, f.births, f.ownership, universe),
      items = api.reviewItemAiRegistry(registry, f.items, universe)
    // Exact empty generated universe/capsule composes with both birth proofs;
    // real eight-member NPC-copy coverage remains in authority-ai-item-registry.
    const generated = api.reviewGeneratedAiRegistry(registry, [])
    return {
      restored,
      registry,
      universe,
      containers,
      items,
      generated,
      prepare(container = containers, item = items, npc = generated, goldRegistry: any = registry) {
        return api.Ai.prepareWorldRestore(services, candidate(), 80, undefined, goldRegistry, npc, item, container)
      },
    }
  }
  return { ...f, ai, services, snapshot, candidate, stage }
}
async function mixedSaved() {
  const f = await fixture()
  f.prepare((draft: Draft) => {
    const owner = f.births.create(3023, 'Owned', [12, 13], draft),
      item = f.items.create(10057, 'Owned', [14, 13], draft)
    f.ownership.stageItemInsertion(item, owner, 17, draft)
    f.gold.adjust('stock', 23, draft, f.invocation)
  }).commit()
  return f.save()
}

test('fresh AI restore composes exact Container, item, generated and Gold registry proofs without adding brains', async () => {
  const saved = await mixedSaved(),
    f = await fixture(),
    before = f.snapshot(),
    registry = f.manager.entities,
    pools = f.pools(),
    staged = f.stage(saved),
    restoredAi = staged.prepare()
  assert.equal(staged.restored.registration.entities.length, 3)
  assert.ok(f.manager.entities === registry, 'AI preparation retains the original registry')
  assert.deepEqual(f.snapshot(), before)
  staged.restored.apply()
  restoredAi.apply()
  assert.equal(f.snapshot().maps[0].state.clockMs, 80)
  assert.equal(f.snapshot().maps[0].state.brains.length, 1)
  assert.deepEqual(
    f.snapshot().maps[0].state.brains.map((brain: any) => brain.id),
    ['owned:patrol'],
  )
  assert.equal(f.births.sourceMember(f.manager.entities.get('authority:container:1'), staged.universe).active, true)
  assert.equal(f.ownership.items.has('authority:container:1'), false)
  restoredAi.rollback()
  staged.restored.rollback()
  assert.ok(f.manager.entities === registry, 'rollback restores exact pre-registration map')
  assert.deepEqual(f.snapshot(), before)
  assert.deepEqual(f.pools(), pools)
})

test('no other registry capsule substitutes for Container proof and Container proof does not admit items', async () => {
  const saved = await mixedSaved(),
    f = await fixture(),
    staged = f.stage(saved),
    before = f.snapshot()
  assert.throws(
    () =>
      api.Ai.prepareWorldRestore(
        f.services,
        f.candidate(),
        80,
        undefined,
        staged.registry,
        staged.generated,
        staged.items,
      ),
    /pending.*registry/,
  )
  assert.throws(
    () =>
      api.Ai.prepareWorldRestore(
        f.services,
        f.candidate(),
        80,
        undefined,
        staged.registry,
        staged.generated,
        undefined,
        staged.containers,
      ),
    /pending.*registry/,
  )
  staged.restored.discard()
  assert.deepEqual(f.snapshot(), before)
})

test('Container-only restore can derive the registry from its separate capsule', async () => {
  const source = await fixture()
  source
    .prepare((draft: Draft) => {
      source.births.create(3023, 'Owned', [12, 13], draft)
    })
    .commit()
  const f = await fixture(),
    staged = f.stage(source.save())
  const restoredAi = api.Ai.prepareWorldRestore(
    f.services,
    f.candidate(),
    80,
    undefined,
    undefined,
    undefined,
    undefined,
    staged.containers,
  )
  staged.restored.apply()
  restoredAi.apply()
  assert.equal(f.snapshot().maps[0].state.brains.length, 1)
  restoredAi.rollback()
  staged.restored.rollback()
})

test('private Container brand, ownership, token and exact source registry reject structural substitutes', async () => {
  const saved = await mixedSaved(),
    f = await fixture(),
    other = await fixture(),
    staged = f.stage(saved),
    before = f.snapshot()
  for (const service of [
    { sourceMember: () => null, assertSourceRegistry() {} },
    Object.create(f.births),
    Object.create(api.AuthorityContainerBirths.prototype),
  ]) {
    assert.throws(
      () => api.reviewContainerAiRegistry(staged.registry, service, f.ownership, staged.universe),
      /exact source service/,
    )
  }
  assert.throws(
    () => api.reviewContainerAiRegistry(staged.registry, f.births, other.ownership, staged.universe),
    /exact source service/,
  )
  assert.throws(
    () => api.reviewContainerAiRegistry(new Map(staged.registry), f.births, f.ownership, staged.universe),
    /source registry/,
  )
  assert.throws(
    () =>
      api.reviewContainerAiRegistry(staged.registry, f.births, f.ownership, { ...staged.universe, nativeOwners: {} }),
    /unreviewed|source universe/,
  )
  assert.throws(() => staged.prepare({ entityRegistry: staged.registry }), /unreviewed|capability/)
  f.births.sourceMember = () => null
  assert.throws(
    () => api.reviewContainerAiRegistry(staged.registry, f.births, f.ownership, staged.universe),
    /exact source service/,
  )
  delete f.births.sourceMember
  staged.restored.discard()
  assert.deepEqual(f.snapshot(), before)
})

test('Container capsule from a different final registry cannot compose with item or generated capsules', async () => {
  const saved = await mixedSaved(),
    f = await fixture(),
    other = await fixture(),
    staged = f.stage(saved),
    foreign = other.stage(saved),
    before = f.snapshot()
  assert.throws(() => staged.prepare(foreign.containers), /mismatched.*Container|unreviewed/)
  staged.restored.discard()
  foreign.restored.discard()
  assert.deepEqual(f.snapshot(), before)
})

test('same-prototype staged Container without private birth lineage is not admitted by a valid capsule', async () => {
  const saved = await mixedSaved(),
    f = await fixture(),
    original = f.manager.prepareStagedEntities.bind(f.manager)
  let clone: any
  f.manager.prepareStagedEntities = (allocations: any[]) => {
    const raw = structuredClone(f.catalog.template.sourceRaw)
    raw.Base.location = [16, 17]
    clone = f.manager.stageEntity('unreviewed:container', raw)
    clone.entity.sourcePath = 'unreviewed:container'
    clone.entity.map = f.map
    return original([...allocations, clone])
  }
  const staged = f.stage(saved),
    before = f.snapshot()
  assert.throws(() => staged.prepare(), /pending.*registry/)
  staged.restored.discard()
  clone.dispose()
  assert.deepEqual(f.snapshot(), before)
})

test('active destroyed and inactive future retained Containers remain exact registry members without AI', async () => {
  const f = await fixture()
  let first = '',
    second = ''
  f.prepare((draft: Draft) => {
    first = f.births.create(3023, 'Owned', [12, 13], draft)
    f.ownership.stageOwnerDestruction(first, draft)
  }).commit()
  const saved = f.save()
  f.prepare((draft: Draft) => {
    second = f.births.create(3023, 'Owned', [13, 13], draft)
  }).commit()
  const firstEntity = f.manager.entities.get(first),
    secondEntity = f.manager.entities.get(second),
    staged = f.stage(saved),
    restoredAi = staged.prepare()
  assert.equal(f.births.sourceMember(firstEntity, staged.universe).active, true)
  assert.equal(f.births.sourceMember(secondEntity, staged.universe).active, false)
  staged.restored.apply()
  restoredAi.apply()
  assert.ok(
    f.manager.entities.get(first) === firstEntity && f.manager.entities.get(second) === secondEntity,
    'both retained allocations remain exact',
  )
  assert.deepEqual(f.ownership.nativeContainerState(first), { id: first, destroyed: true })
  assert.equal(f.births.isActive(second), false)
  assert.equal(f.snapshot().maps[0].state.brains.length, 1)
  restoredAi.rollback()
  staged.restored.rollback()
})

test('discarded pooled allocations and late source drift reject AI apply before any service writes', async () => {
  for (const kind of ['discard', 'source', 'candidate-registry'] as const) {
    const saved = await mixedSaved(),
      f = await fixture(),
      before = f.snapshot(),
      agents = f.ai.agents,
      staged = f.stage(saved),
      restoredAi = staged.prepare()
    if (kind === 'discard') staged.restored.containerResources.discard()
    if (kind === 'source') staged.restored.containerResources.allocations[0].entity.container.keyId = 91
    if (kind === 'candidate-registry')
      staged.registry.set('unexpected-alias', staged.restored.containerResources.allocations[0].entity)
    assert.throws(() => restoredAi.apply(), /source|fields|witness|allocation|registry|revoked|superseded/i)
    assert.ok(f.ai.agents === agents, 'rejected source leaves exact AI agent registry')
    assert.deepEqual(f.snapshot(), before)
    if (kind === 'candidate-registry') staged.registry.delete('unexpected-alias')
    staged.restored.discard()
  }
})

test('post-commit source mutation prevents AI rollback before restoring captured service arrays', async () => {
  const saved = await mixedSaved(),
    f = await fixture(),
    staged = f.stage(saved),
    restoredAi = staged.prepare()
  staged.restored.apply()
  restoredAi.apply()
  const committed = f.snapshot(),
    agents = f.ai.agents,
    entity = f.manager.entities.get('authority:container:1'),
    key = entity.container.keyId
  entity.container.keyId = 91
  assert.throws(() => restoredAi.rollback(), /source|fields|witness|allocation/i)
  assert.ok(f.ai.agents === agents, 'failed rollback preserves exact committed agent map')
  assert.deepEqual(f.snapshot(), committed)
  entity.container.keyId = key
  restoredAi.rollback()
  staged.restored.rollback()
})
