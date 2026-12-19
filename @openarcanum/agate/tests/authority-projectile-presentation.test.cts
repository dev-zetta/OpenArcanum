// SPDX-License-Identifier: GPL-3.0-or-later
// Real pooled Projectile births and the actual Reference/Script/coordinator
// owners. Seed provenance and canonical render binding only, not retail flight.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { authorityContainerBirthFixture } =
  require('./fixtures/authority-container-births.cts') as import('./fixtures/authority-container-births.cts').OwnedAuthorityContainerBirthFixtures
const { originalProjectileBirthFixture } =
  require('./fixtures/original-projectile-births.cts') as import('./fixtures/original-projectile-births.cts').OwnedOriginalProjectileBirthFixtures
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
 export {default as AuthorityProjectileBirths} from './server/authority/AuthorityProjectileBirths';export * from './server/authority/AuthorityProjectileBirths';
 export * from './server/authority/OriginalProjectileBirthContent';export * from './server/authority/OriginalInventoryRecipePrototypes';
 export {default as References} from './server/authority/AuthorityRuntimeReferences';export * from './server/authority/AuthorityRuntimeReferences';
 export {default as Seeds} from './server/authority/AuthorityObjectLightSeeds';export * from './server/authority/AuthorityObjectLightSeeds';export * from './server/authority/OriginalObjectLightContent';export {default as RenderState} from './server/authority/AuthorityRenderState';export * from './server/authority/AuthorityRenderState';export * from './server/authority/AuthorityReferenceUniverse';export * from './server/authority/AuthorityWorldScope';
 export * from './server/authority/AuthorityItemTransactions';export {default as AuthorityItemTransactions} from './server/authority/AuthorityItemTransactions';
 export {default as AuthorityContainerBirths} from './server/authority/AuthorityContainerBirths';export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths';
 export {default as AuthorityGold} from './server/authority/AuthorityGold';export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
 export {default as InventoryOwnership} from './server/authority/InventoryOwnership';export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
 export * from './server/authority/OriginalContainerBirthContent';export * from './server/authority/OriginalInventoryRecipeContent';export * from './server/authority/OriginalItemBirthTerrain';
 export {default as Manager} from './shared/entity/Manager';export {default as ScriptEngine} from './shared/scripting/ScriptEngine';
 export * from '@openarcanum/original-formats/maps/OriginalEntityProjection';export * from '@openarcanum/original-formats/art/OriginalVisualArt';
 export * from '@openarcanum/original-formats/art/BinaryArt';export * from '@openarcanum/original-formats/mes/OriginalMes';`,
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-projectile-reference.ts',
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
async function fixture(native = false, initialWord = 0) {
  const f = await authorityContainerBirthFixture(api),
    source = originalProjectileBirthFixture(api),
    catalog = await source.load()
  api.initializeOriginalBirthPrototypes(f.manager, { projectiles: catalog })
  f.transactions.bindScriptEngine(f.engine)
  const maps = new Map([['Owned', f.map]])
  api.bindAuthorityWorld(maps, f.map)
  const terrains = await api.loadOriginalItemBirthTerrains(f.terrain.descriptor('Owned', [[12, 13]]), f.terrain.reader),
    projectiles = new api.AuthorityProjectileBirths({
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
      api.captureAuthorityReferenceUniverse({ initial, projectileBirths: projectiles, ...extra }, review),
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
    seeds = new api.Seeds({ content, manager: f.manager, maps, references, projectileBirths: projectiles }),
    render = new api.RenderState({ manager: f.manager, maps, identity: 'b'.repeat(64) })
  let final: any,
    faultAfterReference = false,
    installedHandles: any[] = []
  f.engine.host.prepareFinalizedWorld = (draft: Draft) => {
    const token = api.readAuthorityAllocationFinalCandidate(f.transactions, draft)
    if (!token) return undefined
    const context = api.readAuthorityItemFinalCandidate(token, f.transactions),
      options = {
        initial,
        projectileBirths: projectiles,
        itemCandidate: { transactions: f.transactions, value: token },
      },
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
            key: 'projectile-render:' + e.sourcePath,
            initialWord,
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
        if (faultAfterReference) throw Error('after projectile render apply')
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
      return { ...p, projectile: p.projectile ?? 0 }
    },
    prepare = (body: (draft: Draft) => void) => f.engine.prepareHostDraft(body),
    create = (count = 1, hook?: (draft: Draft, id: string) => void) => {
      const ids: string[] = []
      const tx = prepare(d => {
        for (let i = 0; i < count; i++) {
          const id = projectiles.create(5028, 'Owned', [12, 13], d)
          ids.push(id)
          hook?.(d, id)
        }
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
      projectiles.clear()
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
    projectiles,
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

test('pending canonical render words stay outside live bindings and are revoked when their collecting draft rolls back', async t => {
  const f = await fixture(true)
  t.after(f.close)
  let cap: any, draft: Draft
  const born = f.create(1, (d, id) => {
    draft = d
    cap = api.reserveAuthorityPendingProjectileRender(f.render, f.projectiles, id, d)
    assert.equal(api.readAuthorityPendingProjectileRender(f.render, cap, d), 0)
    assert.equal(f.render.pendingProjectileCount(), 1)
    assert.equal(f.render.snapshot().words.length, 0)
    assert.throws(() => f.render.read(f.projectiles.pendingReferenceAllocation(id, d, f.manager, f.maps).entity))
    api.writeAuthorityPendingProjectileRender(f.render, cap, 0xa8000005, d)
    assert.equal(api.readAuthorityPendingProjectileRender(f.render, cap, d), 0xa8000005)
  })
  assert.throws(() => api.readAuthorityPendingProjectileRender(f.render, cap, draft!))
  born.tx.rollback()
  assert.equal(f.render.pendingProjectileCount(), 0)
  assert.equal(f.render.snapshot().words.length, 0)
  assert.throws(() => api.readAuthorityPendingProjectileRender(f.render, cap, draft!))
})
test('one actual common render candidate adopts pending words and undo restores registration pools allocator and RNG', async t => {
  const f = await fixture(true, 0x80000000)
  t.after(f.close)
  const registry = f.manager.entities,
    pools = f.pools(),
    rng = f.engine.snapshot(),
    before = f.render.snapshot()
  let cap: any, draft: Draft
  const born = f.create(1, (d, id) => {
    draft = d
    cap = api.reserveAuthorityPendingProjectileRender(f.render, f.projectiles, id, d)
    api.writeAuthorityPendingProjectileRender(f.render, cap, 0x80000000, d)
  })
  born.tx.commit()
  assert.equal(f.render.read(born.entities[0]), 0x80000000)
  born.tx.preflightRollback()
  born.tx.rollback()
  assert.equal(f.manager.entities === registry, true)
  assert.deepEqual(f.render.snapshot(), before)
  assert.deepEqual(f.pools(), pools)
  assert.deepEqual(f.engine.snapshot(), rng)
  assert.equal(f.projectiles.counts().nextSequence, 1)
  assert.equal(f.render.pendingProjectileCount(), 0)
  assert.throws(() => api.readAuthorityPendingProjectileRender(f.render, cap, draft!))
})
test('publication retires the pending render capability while preserving its adopted canonical word', async t => {
  const f = await fixture(true, 0x80000000)
  t.after(f.close)
  let cap: any, draft: Draft
  const born = f.create(1, (d, id) => {
    draft = d
    cap = api.reserveAuthorityPendingProjectileRender(f.render, f.projectiles, id, d)
    api.writeAuthorityPendingProjectileRender(f.render, cap, 0x80000000, d)
  })
  born.tx.commit()
  assert.equal(f.render.pendingProjectileCount(), 1)
  born.tx.flushEffects()
  assert.equal(born.tx.publicationErrors.length, 0)
  assert.equal(f.render.pendingProjectileCount(), 0)
  assert.equal(f.render.read(born.entities[0]), 0x80000000)
  assert.throws(() => api.readAuthorityPendingProjectileRender(f.render, cap, draft!))
})
test('a mismatched final render candidate cannot discard the pending canonical word or commit the projectile', async t => {
  const f = await fixture(true)
  t.after(f.close)
  const registry = f.manager.entities,
    pools = f.pools(),
    rng = f.engine.snapshot()
  const born = f.create(1, (d, id) => {
    const cap = api.reserveAuthorityPendingProjectileRender(f.render, f.projectiles, id, d)
    api.writeAuthorityPendingProjectileRender(f.render, cap, 0x80000000, d)
  })
  assert.throws(() => born.tx.commit(), /adoption/)
  assert.equal(f.manager.entities === registry, true)
  assert.equal(f.render.pendingProjectileCount(), 0)
  assert.equal(f.render.snapshot().words.length, 0)
  assert.deepEqual(f.pools(), pools)
  assert.deepEqual(f.engine.snapshot(), rng)
  assert.equal(f.projectiles.counts().nextSequence, 1)
})
test('late common apply failure restores live render state and releases its genuine pending allocation', async t => {
  const f = await fixture(true, 0x80000000)
  t.after(f.close)
  const registry = f.manager.entities,
    pools = f.pools(),
    refs = f.references.snapshot()
  f.setReferenceFailure(true)
  const born = f.create(2, (d, id) => {
    const cap = api.reserveAuthorityPendingProjectileRender(f.render, f.projectiles, id, d)
    api.writeAuthorityPendingProjectileRender(f.render, cap, 0x80000000, d)
  })
  assert.throws(() => born.tx.commit(), /after projectile render/)
  assert.equal(f.manager.entities === registry, true)
  assert.equal(f.render.pendingProjectileCount(), 0)
  assert.equal(f.render.snapshot().words.length, 0)
  assert.deepEqual(f.pools(), pools)
  assert.deepEqual(f.references.snapshot(), refs)
})
test('pending render capabilities require their actual service world draft and private defining methods', async t => {
  const f = await fixture(true),
    g = await fixture(true)
  t.after(f.close)
  t.after(g.close)
  let cap: any, draft: Draft
  Object.defineProperty(f.render, 'reservePendingProjectile', {
    value() {
      throw Error('public reserve shadow dispatched')
    },
  })
  Object.defineProperty(f.render, 'readPendingProjectile', {
    value() {
      throw Error('public read shadow dispatched')
    },
  })
  const born = f.create(1, (d, id) => {
    draft = d
    cap = api.reserveAuthorityPendingProjectileRender(f.render, f.projectiles, id, d)
    assert.equal(api.readAuthorityPendingProjectileRender(f.render, cap, d), 0)
    assert.throws(() => api.readAuthorityPendingProjectileRender(g.render, cap, d), /foreign/)
    assert.throws(() => api.readAuthorityPendingProjectileRender(f.render, {}, d))
    assert.throws(() => api.reserveAuthorityPendingProjectileRender(g.render, f.projectiles, id, d), /foreign/)
    assert.throws(() => api.reserveAuthorityPendingProjectileRender(f.render, f.projectiles, id, d), /already/)
  })
  born.tx.rollback()
  const retry = f.create(1, (d, id) => {
    const fresh = api.reserveAuthorityPendingProjectileRender(f.render, f.projectiles, id, d)
    assert.equal(fresh === cap, false)
    assert.throws(() => api.readAuthorityPendingProjectileRender(f.render, cap, d))
    assert.equal(api.readAuthorityPendingProjectileRender(f.render, fresh, d), 0)
  })
  retry.tx.rollback()
})
