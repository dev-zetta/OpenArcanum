// SPDX-License-Identifier: GPL-3.0-or-later
// Real pooled Blood births and the actual Reference/Script/coordinator
// owners. Seed provenance and canonical render binding only, not retail animation playback.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { authorityContainerBirthFixture } =
  require('./fixtures/authority-container-births.cts') as import('./fixtures/authority-container-births.cts').OwnedAuthorityContainerBirthFixtures
const { originalBloodBirthFixture } =
  require('./fixtures/original-blood-births.cts') as import('./fixtures/original-blood-births.cts').OwnedOriginalBloodBirthFixtures
const { createOriginalObjectLightsFixture } =
  require('./fixtures/original-object-lights.cts') as import('./fixtures/original-object-lights.cts').OwnedOriginalObjectLightsFixtures
type Draft = import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: `
 export {default as AuthorityBloodBirths} from './server/authority/AuthorityBloodBirths';export * from './server/authority/AuthorityBloodBirths';
 export * from './server/authority/OriginalBloodBirthContent';export * from './server/authority/OriginalInventoryRecipePrototypes';
 export {default as References} from './server/authority/AuthorityRuntimeReferences';export * from './server/authority/AuthorityRuntimeReferences';
 export {default as Seeds} from './server/authority/AuthorityObjectLightSeeds';export * from './server/authority/AuthorityObjectLightSeeds';export * from './server/authority/OriginalObjectLightContent';export {default as RenderState} from './server/authority/AuthorityRenderState';export * from './server/authority/AuthorityReferenceUniverse';export * from './server/authority/AuthorityWorldScope';
 export * from './server/authority/AuthorityItemTransactions';export {default as AuthorityItemTransactions} from './server/authority/AuthorityItemTransactions';
 export {default as AuthorityContainerBirths} from './server/authority/AuthorityContainerBirths';export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths';
 export {default as AuthorityGold} from './server/authority/AuthorityGold';export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
 export {default as InventoryOwnership} from './server/authority/InventoryOwnership';export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
 export * from './server/authority/OriginalContainerBirthContent';export * from './server/authority/OriginalInventoryRecipeContent';export * from './server/authority/OriginalItemBirthTerrain';
 export {default as Manager} from './shared/entity/Manager';export {default as ScriptEngine} from './shared/scripting/ScriptEngine';
 export * from '@openarcanum/original-formats/maps/OriginalEntityProjection';export * from '@openarcanum/original-formats/art/OriginalVisualArt';
 export * from '@openarcanum/original-formats/art/BinaryArt';export * from '@openarcanum/original-formats/mes/OriginalMes';`,
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-blood-reference.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
    })
  const m = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(s: string, f: string): void
  }
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(built.outputFiles[0]!.text, m.filename)
  api = m.exports
})
const sameHandle = (a: any, b: any) => !!a && !!b && a.low === b.low && a.high === b.high
async function fixture(native = false) {
  const f = await authorityContainerBirthFixture(api),
    source = originalBloodBirthFixture(api),
    catalog = await source.load()
  api.initializeOriginalBirthPrototypes(f.manager, { blood: catalog })
  f.transactions.bindScriptEngine(f.engine)
  const maps = new Map([['Owned', f.map]])
  api.bindAuthorityWorld(maps, f.map)
  const terrains = await api.loadOriginalItemBirthTerrains(f.terrain.descriptor('Owned', [[12, 13]]), f.terrain.reader),
    bloods = new api.AuthorityBloodBirths({
      manager: f.manager,
      engine: f.engine,
      transactions: f.transactions,
      ownership: f.ownership,
      map: f.map,
      player: f.actor,
      maps,
      catalog,
      terrains,
    }),
    initial = api.captureAuthorityReferenceInitialWorld({
      manager: f.manager,
      maps,
      player: f.actor,
      modernInitial: [f.stock],
      contentIdentity: 'b'.repeat(64),
    }),
    mint = (extra: any = {}, review?: any) =>
      api.captureAuthorityReferenceUniverse({ initial, bloodBirths: bloods, ...extra }, review),
    references = new api.References({
      manager: f.manager,
      maps,
      universe: mint(),
      contentIdentity: 'b'.repeat(64),
      namespace: '7'.repeat(32),
      currentMap: () => ({ mapId: 'Owned', nativeMapId: 1 }),
    }),
    review = <T,>(body: () => T): T => body()
  const lightSource = createOriginalObjectLightsFixture(),
    content = await api.loadOriginalObjectLightContent(lightSource.descriptor, lightSource.reader),
    seeds = new api.Seeds({ content, manager: f.manager, maps, references, bloodBirths: bloods }),
    render = new api.RenderState({ manager: f.manager, maps, identity: 'b'.repeat(64) })
  let final: any,
    faultAfterReference = false,
    installedHandles: any[] = []
  f.engine.host.prepareFinalizedWorld = (draft: Draft) => {
    const token = api.readAuthorityAllocationFinalCandidate(f.transactions, draft)
    if (!token) return undefined
    const context = api.readAuthorityItemFinalCandidate(token, f.transactions),
      options = { initial, bloodBirths: bloods, itemCandidate: { transactions: f.transactions, value: token } },
      universe = native
        ? api.captureAuthorityRegisteredReferenceUniverseNative(options, review)
        : mint({ itemCandidate: options.itemCandidate }),
      prepared = native
        ? api.prepareAuthorityRuntimeReferenceRegistrationUniverse(
            references,
            context.entityRegistry,
            universe,
            context.registration,
            review,
          )
        : references.prepareUniverse(context.entityRegistry, universe, context.registration),
      run = <T,>(body: () => T): T =>
        native ? api.withAuthorityRuntimeReferenceRegistrationUniverse(references, prepared, review, body) : body()
    const entities = [...context.registration.entities],
      caps = run(() =>
        entities.map((e: any) =>
          seeds.capture(e, {
            allocations: prepared.allocations,
            registry: context.entityRegistry,
            registration: context.registration,
            draft,
          }),
        ),
      ),
      rendered = render.prepareChanges(
        {
          bind: entities.map((e: any) => ({
            actor: e,
            key: 'blood-render:' + e.sourcePath,
            initialWord: 0,
            mapId: 'Owned',
          })),
        },
        context.registration,
      )
    run(() => prepared.preflight())
    rendered.preflightApply()
    final = { context, prepared, universe, run, caps, rendered, draft }
    return {
      preflightRollback() {
        rendered.preflightRollback()
        run(() => prepared.preflightRollback())
      },
      apply() {
        run(() => {
          prepared.apply()
          installedHandles = [...context.registration.entities].map((e: any) => references.handleFor(e))
        })
        rendered.apply()
        if (faultAfterReference) throw Error('after blood render apply')
      },
      rollback() {
        rendered.rollback()
        run(() => prepared.rollback())
      },
      publish() {
        try {
          run(() => prepared.publish())
          rendered.publish()
        } finally {
          rendered.discard()
          prepared.discard()
        }
      },
      discard() {
        rendered.discard()
        prepared.discard()
      },
    }
  }
  const pools = () => {
      const p = f.pools()
      return { ...p, scenery: p.scenery ?? 0 }
    },
    prepare = (body: (draft: Draft) => void) => f.engine.prepareHostDraft(body),
    create = (count = 1) => {
      const ids: string[] = []
      const tx = prepare(d => {
        for (let i = 0; i < count; i++) ids.push(bloods.create(4028, 'Owned', [12, 13], d))
        d.random(1, 100)
      })
      return { tx, ids, entities: ids.map(id => final.context.entityRegistry.get(id)), final }
    },
    close = () => {
      f.engine.dispose()
      seeds.dispose()
      render.dispose()
      references.dispose()
      initial.dispose()
      bloods.clear()
      for (const e of [...f.manager.entities.values()]) f.manager.removeEntity(e)
    }
  return {
    ...f,
    maps,
    source,
    catalog,
    content,
    seeds,
    render,
    bloods,
    initial,
    mint,
    references,
    review,
    pools,
    prepare,
    create,
    close,
    get final() {
      return final
    },
    get installedHandles() {
      return installedHandles
    },
    setReferenceFailure(value: boolean) {
      faultAfterReference = value
    },
  }
}
function facts(f: any, born: any, index = 0, phase: 'before' | 'installed' = 'before') {
  return born.final.run(() =>
    api.readAuthorityObjectLightSeed(born.final.caps[index], {
      actor: born.entities[index],
      manager: f.manager,
      references: f.references,
      registry: born.final.context.entityRegistry,
      allocations: born.final.prepared.allocations,
      registration: born.final.context.registration,
      phase,
    }),
  )
}
test('genuine blood seed retains all original light fields including literal zero and immutable initial ART', async t => {
  const f = await fixture(true)
  t.after(f.close)
  const born = f.create(),
    read = facts(f, born)
  assert.equal(read.seed.provenance, 'original-fields')
  assert.equal(read.seed.typeId, 3)
  assert.equal(read.seed.prototypeId, 4048)
  assert.deepEqual(
    read.seed.slots.map((r: any) => [r.slot, r.aid]),
    [
      [-1, 0xffffffff],
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
    ],
  )
  assert.equal(read.seed.currentArt.rawId, 0x40000000)
  assert.equal(f.render.has(born.entities[0]), false)
  born.tx.rollback()
})
test('the common registration installs blood references and the one canonical render owner atomically', async t => {
  const f = await fixture(true)
  t.after(f.close)
  const born = f.create(2)
  assert.equal(f.render.snapshot().words.length, 0)
  born.tx.commit()
  for (let i = 0; i < 2; i++) {
    assert.equal(facts(f, born, i, 'installed').seed.type, 'Scenery')
    assert.equal(f.render.read(born.entities[i]), 0)
    assert.equal(
      born.final.run(() => f.references.resolve(f.references.handleFor(born.entities[i]))).entity === born.entities[i],
      true,
    )
  }
  born.tx.flushEffects()
  assert.equal(f.render.snapshot().words.length, 2)
  const e = born.entities[0]
  f.render.write(e, 0xa8000005)
  const masked = f.render.prepareWrites([{ actor: e, word: (f.render.read(e) & 0xf7ffffff) >>> 0 }])
  masked.preflightApply()
  masked.apply()
  assert.equal(f.render.read(e), 0xa0000005)
  masked.preflightRollback()
  masked.rollback()
  assert.equal(f.render.read(e), 0xa8000005)
  masked.discard()
})
test('late blood render failure restores registry references canonical words allocator pools and RNG', async t => {
  const f = await fixture(true)
  t.after(f.close)
  const registry = f.manager.entities,
    before = f.references.snapshot(),
    render = f.render.snapshot(),
    pools = f.pools(),
    rng = f.engine.snapshot()
  f.setReferenceFailure(true)
  const born = f.create(2)
  assert.throws(() => born.tx.commit(), /after blood render apply/)
  assert.equal(f.manager.entities === registry, true)
  assert.deepEqual(f.references.snapshot(), before)
  assert.deepEqual(f.render.snapshot(), render)
  assert.deepEqual(f.pools(), pools)
  assert.deepEqual(f.engine.snapshot(), rng)
  assert.equal(f.bloods.counts().nextSequence, 1)
  for (const e of born.entities) assert.equal(f.render.has(e), false)
})
test('blood light seeds reject foreign birth worlds before accepting an actual allocation', async t => {
  const f = await fixture(),
    g = await fixture()
  t.after(f.close)
  t.after(g.close)
  assert.throws(
    () =>
      new api.Seeds({
        content: f.content,
        manager: f.manager,
        maps: f.maps,
        references: f.references,
        bloodBirths: g.bloods,
      }),
    /foreign/,
  )
  assert.throws(
    () =>
      new api.Seeds({
        content: f.content,
        manager: f.manager,
        maps: f.maps,
        references: f.references,
        bloodBirths: Object.create(api.AuthorityBloodBirths.prototype),
      }),
  )
  const born = f.create()
  assert.throws(() =>
    api.readAuthorityObjectLightSeed(born.final.caps[0], {
      actor: born.entities[0],
      manager: g.manager,
      references: g.references,
      registry: born.final.context.entityRegistry,
      allocations: born.final.prepared.allocations,
      registration: born.final.context.registration,
      phase: 'before',
    }),
  )
  born.tx.rollback()
})

test('cold blood restore light seeds require exact body lineage and expire after complete undo', async t => {
  const source = await fixture(),
    f = await fixture()
  t.after(source.close)
  t.after(f.close)
  const born = source.create()
  born.tx.commit()
  born.tx.flushEffects()
  const image = api.snapshotAuthorityBloodBodies(source.bloods),
    savedReferences = source.references.snapshot(),
    beforeRegistry = f.manager.entities,
    resources = api.stageAuthorityBloodBirthRestore(f.bloods, image),
    registration = f.transactions.prepareRegistration(resources.allocations),
    body = resources.prepare(registration),
    registry = registration.entityRegistry,
    actor = registry.get(born.ids[0]),
    references = f.references.prepareRestore(
      savedReferences,
      registry,
      f.mint({ registration, bloodRestore: body.lineage }),
      registration,
    ),
    context = { allocations: references.allocations, registry, registration }
  assert.equal(resources.allocations.length, 1)
  assert.throws(() => f.seeds.capture(actor, context), /blood birth lineage/)
  assert.throws(() => f.seeds.capture(actor, { ...context, bloodRestore: { ...body.lineage } }), /foreign or expired/)
  Object.defineProperty(f.bloods, 'assertRestoreBindings', {
    value() {
      throw Error('public restore shadow')
    },
  })
  Object.defineProperty(f.bloods, 'referenceMember', {
    value() {
      throw Error('public member shadow')
    },
  })
  const seed = f.seeds.capture(actor, { ...context, bloodRestore: body.lineage }),
    read = (phase: 'before' | 'installed') =>
      api.readAuthorityObjectLightSeed(seed, {
        actor,
        manager: f.manager,
        references: f.references,
        registry,
        allocations: references.allocations,
        registration,
        phase,
      })
  assert.equal(read('before').seed.prototypeId, 4048)
  references.preflight()
  body.metadata.preflightApply()
  body.physical.preflightApply()
  registration.apply()
  body.metadata.apply()
  body.physical.apply()
  references.apply()
  assert.equal(read('installed').seed.type, 'Scenery')
  assert.equal(f.references.resolve(f.references.handleFor(actor)).entity === actor, true)
  references.rollback()
  body.physical.rollback()
  body.metadata.rollback()
  registration.rollback()
  references.discard()
  resources.discard()
  assert.equal(f.manager.entities === beforeRegistry, true)
  assert.throws(() => read('before'))
  assert.equal(api.readAuthorityBloodReferenceMember(f.bloods, actor, f.manager, f.maps, body.lineage), null)
  assert.throws(() => api.readAuthorityBloodRestoreImage(f.bloods, body.lineage, f.manager, registry), /expired/)
})
test('blood light lineage uses defining birth methods and stale caps cannot survive rollback or pooled reuse', async t => {
  const f = await fixture(true)
  t.after(f.close)
  const born = f.create(),
    old = born.final.caps[0]
  Object.defineProperty(f.bloods, 'referenceMember', {
    value() {
      throw Error('public member shadow dispatched')
    },
  })
  assert.equal(facts(f, born).seed.typeId, 3)
  born.tx.rollback()
  const retry = f.create()
  assert.equal(retry.ids[0], born.ids[0])
  assert.throws(() =>
    api.readAuthorityObjectLightSeed(old, {
      actor: retry.entities[0],
      manager: f.manager,
      references: f.references,
      registry: retry.final.context.entityRegistry,
      allocations: retry.final.prepared.allocations,
      registration: retry.final.context.registration,
      phase: 'before',
    }),
  )
  retry.tx.rollback()
})

export type {}
