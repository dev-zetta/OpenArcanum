// SPDX-License-Identifier: GPL-3.0-or-later
// Real pooled Projectile births and the actual Reference/Script/coordinator
// owners. This fixture does not attest retail Ground/light joins or flight.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { authorityContainerBirthFixture } =
  require('./fixtures/authority-container-births.cts') as import('./fixtures/authority-container-births.cts').OwnedAuthorityContainerBirthFixtures
const { originalProjectileBirthFixture } =
  require('./fixtures/original-projectile-births.cts') as import('./fixtures/original-projectile-births.cts').OwnedOriginalProjectileBirthFixtures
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
 export * from './server/authority/AuthorityReferenceUniverse';export * from './server/authority/AuthorityWorldScope';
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
function restoreFrame(f: any, image: any, savedReferences: any) {
  const resources = api.stageAuthorityProjectileBirthRestore(f.projectiles, image),
    registration = f.manager.prepareStagedEntities(resources.allocations),
    body = resources.prepare(registration),
    universe = f.mint({ registration, projectileRestore: body.lineage }),
    references = f.references.prepareRestore(savedReferences, registration.entityRegistry, universe, registration)
  return {
    resources,
    registration,
    body,
    universe,
    references,
    preflight() {
      body.metadata.preflightApply()
      body.physical.preflightApply()
      references.preflight()
    },
    apply() {
      registration.apply()
      body.metadata.apply()
      body.physical.apply()
      references.apply()
    },
    rollback() {
      references.preflightRollback()
      body.physical.preflightRollback()
      body.metadata.preflightRollback()
      references.rollback()
      body.physical.rollback()
      body.metadata.rollback()
      registration.rollback()
      resources.discard()
    },
    publish() {
      body.physical.publish()
      body.metadata.publish()
      references.publish()
      registration.publish()
      resources.discard()
    },
  }
}
async function fixture(native = false) {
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
    run(() => prepared.preflight())
    final = { context, prepared, universe, run }
    return {
      preflightRollback() {
        run(() => prepared.preflightRollback())
      },
      apply() {
        run(() => {
          prepared.apply()
          installedHandles = [...context.registration.entities].map((e: any) => references.handleFor(e))
        })
        if (faultAfterReference) throw Error('after projectile Reference apply')
      },
      rollback() {
        run(() => prepared.rollback())
      },
      publish() {
        try {
          run(() => prepared.publish())
        } finally {
          prepared.discard()
        }
      },
      discard() {
        prepared.discard()
      },
    }
  }
  const pools = () => {
      const p = f.pools()
      return { ...p, projectile: p.projectile ?? 0 }
    },
    prepare = (body: (draft: Draft) => void) => f.engine.prepareHostDraft(body),
    create = (count = 1) => {
      const ids: string[] = []
      const tx = prepare(d => {
        for (let i = 0; i < count; i++) ids.push(projectiles.create(5028, 'Owned', [12, 13], d))
        d.random(1, 100)
      })
      return { tx, ids, entities: ids.map(id => final.context.entityRegistry.get(id)), final }
    },
    close = () => {
      f.engine.dispose()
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
test('projectile lineage joins the exact final registration and permanent cache without inventory membership', async t => {
  const f = await fixture()
  t.after(f.close)
  const old = f.manager.entities,
    pc = f.references.handleFor(f.actor),
    born = f.create(),
    e = born.entities[0]
  assert.equal(f.references.handleFor(e), null)
  assert.equal(old.has(e.id), false)
  born.tx.commit()
  const handle = f.references.handleFor(e),
    row = f.references.snapshot().rows.find((r: any) => sameHandle(r.handle, handle))
  assert.ok(handle)
  assert.equal(row.originKind, 'projectile-birth')
  assert.equal(row.typeId, 4)
  assert.equal(row.prototypeId, 5048)
  assert.equal(row.sourceRowKey, null)
  assert.equal(f.references.resolve(handle).entity === e, true)
  assert.equal(f.references.lookupCurrent(Buffer.from(row.rawObjectId, 'hex'), 'Owned').executable, true)
  assert.equal(sameHandle(f.references.handleFor(f.actor), pc), true)
  assert.equal(f.ownership.itemView(e.id), null)
  assert.equal(e.item, undefined)
  born.tx.flushEffects()
  assert.equal(f.references.resolve(handle).entity === e, true)
  assert.throws(() => f.projectiles.assertCheckpointable(), /serialization/)
  const refreshed = f.mint({}, f.review)
  assert.equal(
    api
      .readAuthorityReferenceUniverse(refreshed, f.manager, f.manager.entities, f.review)
      .find((m: any) => m.entity === e).lineage.kind,
    'projectile-birth',
  )
  refreshed.dispose()
})
test('projectile restore retires future handles through genuine Reference commit undo and fresh retry', async t => {
  const f = await fixture()
  t.after(f.close)
  const empty = api.snapshotAuthorityProjectileBodies(f.projectiles),
    saved = f.references.snapshot(),
    born = f.create()
  born.tx.commit()
  born.tx.flushEffects()
  const e = born.entities[0],
    future = f.references.handleFor(e),
    before = f.references.snapshot(),
    futureId = before.rows.find((r: any) => sameHandle(r.handle, future)).rawObjectId,
    rng = f.engine.snapshot(),
    pools = f.pools()
  let restored = restoreFrame(f, empty, saved)
  restored.preflight()
  restored.apply()
  assert.equal(f.references.resolve(future), null)
  assert.equal(f.references.handleFor(e), null)
  assert.equal(f.projectiles.sourceMember(e).active, false)
  assert.equal(e.base.flags.has('Destroyed'), true)
  const inactive = f.references.snapshot().rows.find((r: any) => r.originKind === 'projectile-birth')
  assert.equal(inactive.active, false)
  assert.equal(sameHandle(inactive.handle, future), false)
  assert.equal(f.references.lookupCurrent(Buffer.from(futureId, 'hex'), 'Owned')?.executable === true, false)
  assert.equal(
    f.references.lookupCurrent(Buffer.from(inactive.rawObjectId, 'hex'), 'Owned')?.executable === true,
    false,
  )
  restored.rollback()
  assert.deepEqual(f.references.snapshot(), before)
  assert.deepEqual(f.engine.snapshot(), rng)
  assert.deepEqual(f.pools(), pools)
  assert.equal(f.references.resolve(future).entity === e, true)
  assert.equal(f.projectiles.sourceMember(e).active, true)
  assert.equal(e.base.flags.has('Destroyed'), false)
  restored = restoreFrame(f, empty, saved)
  restored.preflight()
  restored.apply()
  restored.publish()
  assert.equal(f.references.resolve(future), null)
  const next = f.create()
  assert.equal(next.ids[0], 'authority:projectile:2')
  next.tx.commit()
  next.tx.flushEffects()
  const current = f.references.handleFor(next.entities[0])
  assert.ok(current)
  assert.equal(sameHandle(current, future), false)
  assert.equal(f.references.resolve(future), null)
  assert.equal(f.references.handleFor(e), null)
})
test('cold projectile restore reconstructs canonical lineage and saved handles despite JSON declaration order', async t => {
  const f = await fixture(),
    g = await fixture()
  t.after(f.close)
  t.after(g.close)
  const born = f.create()
  born.tx.commit()
  born.tx.flushEffects()
  const handle = f.references.handleFor(born.entities[0]),
    image = JSON.parse(JSON.stringify(api.snapshotAuthorityProjectileBodies(f.projectiles))),
    saved = f.references.snapshot()
  image.bodies[0].declaration = Object.fromEntries(Object.entries(image.bodies[0].declaration).reverse())
  const restored = restoreFrame(g, image, saved)
  assert.equal(restored.resources.allocations.length, 1)
  restored.preflight()
  restored.apply()
  const entity = g.manager.entities.get(born.ids[0])
  assert.ok(entity)
  assert.equal(g.references.resolve(handle).entity === entity, true)
  assert.equal(entity === born.entities[0], false)
  restored.publish()
  assert.equal(g.references.resolve(handle).entity === entity, true)
  const refreshed = g.mint()
  assert.equal(
    api.readAuthorityReferenceUniverse(refreshed, g.manager, g.manager.entities).find((r: any) => r.entity === entity)
      .lineage.kind,
    'projectile-birth',
  )
  refreshed.dispose()
})
test('cold loading a rewound projectile checkpoint preserves future identity reservations', async t => {
  const f = await fixture(),
    g = await fixture()
  t.after(f.close)
  t.after(g.close)
  const empty = api.snapshotAuthorityProjectileBodies(f.projectiles),
    initialReferences = f.references.snapshot(),
    born = f.create()
  born.tx.commit()
  born.tx.flushEffects()
  const future = f.references.handleFor(born.entities[0])
  const rewind = restoreFrame(f, empty, initialReferences)
  rewind.preflight()
  rewind.apply()
  rewind.publish()
  const image = JSON.parse(JSON.stringify(api.snapshotAuthorityProjectileBodies(f.projectiles))),
    saved = f.references.snapshot()
  assert.equal(image.bodies.length, 0)
  assert.equal(image.nextSequence, 1)
  const restored = restoreFrame(g, image, saved)
  restored.preflight()
  restored.apply()
  restored.publish()
  const next = g.create()
  assert.equal(next.ids[0], 'authority:projectile:2', 'a cold load must not reuse the omitted future ID')
  next.tx.commit()
  next.tx.flushEffects()
  assert.equal(g.references.resolve(future), null)
  assert.equal(g.projectiles.counts().committed, 1)
})
test('projectile identity reservations publish atomically and never shrink on a later rewind', async t => {
  const f = await fixture()
  t.after(f.close)
  const empty = api.snapshotAuthorityProjectileBodies(f.projectiles),
    saved = f.references.snapshot(),
    reserved = { ...empty, identityFloor: 41 }
  let restored = restoreFrame(f, reserved, saved)
  restored.preflight()
  restored.apply()
  restored.rollback()
  assert.equal(
    api.snapshotAuthorityProjectileBodies(f.projectiles).identityFloor,
    1,
    'rollback must not reserve unpublished IDs',
  )
  restored = restoreFrame(f, reserved, saved)
  restored.preflight()
  restored.apply()
  restored.publish()
  assert.equal(api.snapshotAuthorityProjectileBodies(f.projectiles).identityFloor, 41)
  restored = restoreFrame(f, empty, saved)
  restored.preflight()
  restored.apply()
  restored.rollback()
  assert.equal(api.snapshotAuthorityProjectileBodies(f.projectiles).identityFloor, 41)
  restored = restoreFrame(f, empty, saved)
  restored.preflight()
  restored.apply()
  restored.publish()
  const next = f.create()
  assert.equal(next.ids[0], 'authority:projectile:41')
  next.tx.commit()
  next.tx.flushEffects()
  assert.equal(api.snapshotAuthorityProjectileBodies(f.projectiles).identityFloor, 42)
})
test('projectile Reference restore rejects cloned cross-world and expired candidate lineage before suppliers', async t => {
  const f = await fixture(),
    g = await fixture()
  t.after(f.close)
  t.after(g.close)
  const resources = api.stageAuthorityProjectileBirthRestore(
      f.projectiles,
      api.snapshotAuthorityProjectileBodies(f.projectiles),
    ),
    registration = f.manager.prepareStagedEntities(resources.allocations),
    body = resources.prepare(registration)
  let touched = 0
  const proxy = new Proxy(
    {},
    {
      get() {
        touched++
        throw Error('foreign restore lineage')
      },
      ownKeys() {
        touched++
        throw Error('foreign restore lineage keys')
      },
    },
  )
  for (const token of [{ ...body.lineage }, proxy])
    assert.throws(() => f.mint({ registration, projectileRestore: token }), /foreign|expired/)
  assert.throws(() => g.mint({ projectileRestore: body.lineage }), /owner and registration/)
  assert.equal(touched, 0)
  resources.discard()
  assert.throws(() => f.mint({ registration, projectileRestore: body.lineage }), /expired/)
})
test('native allocating Reference scope admits both real projectile allocations and publishes registered leases', async t => {
  const f = await fixture(true)
  t.after(f.close)
  const old = f.manager.entities,
    pc = f.references.handleFor(f.actor),
    born = f.create(2),
    [a, b] = born.entities
  assert.equal(f.references.handleFor(a), null)
  assert.equal(born.final.context.registration.entities.length, 2)
  assert.equal(born.final.context.entityRegistry === old, false)
  const selected = born.final.run(() =>
    api.readAuthorityRuntimeReferenceCandidateSelectedMember(
      born.final.prepared.allocations,
      f.references,
      f.manager,
      born.final.context.entityRegistry,
      a,
      'before',
      born.final.context.registration,
    ),
  )
  assert.equal(selected.row.originKind, 'projectile-birth')
  assert.equal(selected.row.typeId, 4)
  assert.equal(selected.actor === a, true)
  born.tx.commit()
  const handles = born.final.run(() => born.entities.map((e: any) => f.references.handleFor(e)))
  assert.ok(handles[0])
  assert.ok(handles[1])
  assert.equal(sameHandle(handles[0], handles[1]), false)
  assert.equal(f.notifications.length, 0)
  born.tx.flushEffects()
  for (let i = 0; i < 2; i++) assert.equal(f.references.resolve(handles[i]).entity === born.entities[i], true)
  assert.equal(sameHandle(f.references.handleFor(f.actor), pc), true)
  assert.equal(f.projectiles.counts().committed, 2)
  assert.equal(f.notifications.filter((x: string) => x === api.Manager.ENTITY_CREATED).length, 2)
  assert.equal(f.ownership.itemView(a.id), null)
  assert.equal(f.ownership.itemView(b.id), null)
})
test('failed native reference commit restores handles registry allocator pools and RNG before a retry', async t => {
  const f = await fixture(true)
  t.after(f.close)
  const registry = f.manager.entities,
    before = f.references.snapshot(),
    pools = f.pools(),
    rng = f.engine.snapshot()
  f.setReferenceFailure(true)
  const born = f.create(2)
  assert.throws(() => born.tx.commit(), /after projectile Reference apply/)
  assert.equal(f.manager.entities === registry, true)
  assert.deepEqual(f.references.snapshot(), before)
  assert.deepEqual(f.engine.snapshot(), rng)
  assert.deepEqual(f.pools(), pools)
  assert.equal(f.projectiles.counts().nextSequence, 1)
  assert.equal(f.installedHandles.length, 2)
  for (const h of f.installedHandles) {
    assert.ok(h)
    assert.equal(f.references.resolve(h), null)
  }
  f.setReferenceFailure(false)
  const retry = f.create(2)
  assert.deepEqual(retry.ids, born.ids)
  retry.tx.commit()
  retry.tx.flushEffects()
  assert.equal(f.projectiles.counts().committed, 2)
})
test('cancelling an unused projectile reference candidate revokes lineage before pooled reuse', async t => {
  const f = await fixture(true)
  t.after(f.close)
  const before = f.references.snapshot(),
    pools = f.pools(),
    born = f.create(),
    e = born.entities[0],
    member = api
      .readAuthorityReferenceUniverse(born.final.universe, f.manager, born.final.context.entityRegistry, f.review)
      .find((m: any) => m.entity === e)
  member.assertCurrent(f.review)
  born.tx.rollback()
  assert.deepEqual(f.references.snapshot(), before)
  assert.deepEqual(f.pools(), pools)
  assert.throws(() => member.assertCurrent(f.review))
  assert.equal(f.projectiles.counts().pending, 0)
  const retry = f.create()
  assert.equal(retry.ids[0], born.ids[0])
  assert.throws(() => member.assertCurrent(f.review))
  retry.tx.rollback()
})
test('foreign and copied projectile owners cannot supply reference lineage', async t => {
  const f = await fixture(),
    g = await fixture()
  t.after(f.close)
  t.after(g.close)
  let touches = 0
  const proxy = new Proxy(
    {},
    {
      get() {
        touches++
        throw Error('foreign owner dispatched')
      },
    },
  )
  for (const host of [
    g.projectiles,
    { ...f.projectiles },
    Object.create(api.AuthorityProjectileBirths.prototype),
    proxy,
  ])
    for (const review of [undefined, f.review]) assert.throws(() => f.mint({ projectileBirths: host }, review))
  assert.equal(touches, 0)
  assert.throws(
    () => api.assertAuthorityProjectileReferenceBindings(f.projectiles, f.manager, new Map(f.maps)),
    /foreign projectile reference world/,
  )
  assert.throws(
    () => api.captureAuthorityReferenceUniverse({ initial: f.initial, projectileBirths: g.projectiles }),
    /foreign projectile reference world/,
  )
})
test('public lifecycle replacements cannot forge projectile lineage or intercept its actual proof', async t => {
  const f = await fixture(true)
  t.after(f.close)
  let calls = 0
  for (const name of ['sourceMember', 'referenceMember', 'assertReferenceBindings'])
    Object.defineProperty(f.projectiles, name, {
      configurable: true,
      get() {
        calls++
        throw Error('public projectile supplier dispatched')
      },
    })
  const born = f.create()
  born.tx.commit()
  born.tx.flushEffects()
  assert.equal(calls, 0)
  assert.ok(f.references.handleFor(born.entities[0]))
})
test('a same-shaped raw Projectile in Manager staging has no projectile birth lineage', async t => {
  const f = await fixture()
  t.after(f.close)
  const allocation = f.manager.stageEntity('unowned-projectile', structuredClone(f.catalog.template.sourceRaw))
  allocation.entity.sourcePath = allocation.entity.id
  allocation.entity.map = f.map
  const registration = f.manager.prepareStagedEntities([allocation])
  assert.throws(
    () =>
      api.captureAuthorityRegisteredReferenceUniverse(
        { initial: f.initial, registration, projectileBirths: f.projectiles },
        f.review,
      ),
    /no minted lineage capability/,
  )
  registration.rollback()
  allocation.dispose()
  assert.equal(f.manager.entities.has('unowned-projectile'), false)
})
test('projectile field tampering cannot become executable through a prepared native reference candidate', async t => {
  const f = await fixture(true)
  t.after(f.close)
  const pools = f.pools(),
    before = f.references.snapshot(),
    born = f.create(),
    e = born.entities[0],
    flags = e.projectile.flagsCombat
  e.projectile.flagsCombat = flags ^ 1
  assert.throws(() => born.final.run(() => born.final.prepared.preflight()), /projectile|fields differ/)
  e.projectile.flagsCombat = flags
  born.tx.rollback()
  assert.deepEqual(f.references.snapshot(), before)
  assert.deepEqual(f.pools(), pools)
})
test('collecting projectiles stay non-executable while multiple births are still being added', async t => {
  const f = await fixture()
  t.after(f.close)
  const ids: string[] = [],
    trace: string[] = []
  const tx = f.prepare(d => {
    for (let i = 0; i < 2; i++) {
      const id = f.projectiles.create(5028, 'Owned', [12, 13], d)
      ids.push(id)
      trace.push('create' + i)
      f.projectiles.setCombatWord(id, 'flagsCombat', i + 1, d)
      trace.push('write' + i)
      assert.equal(f.manager.entities.has(id), false)
      assert.equal(
        f.references.snapshot().rows.some((r: any) => r.originKind === 'projectile-birth'),
        false,
      )
    }
  })
  assert.deepEqual(trace, ['create0', 'write0', 'create1', 'write1'])
  assert.equal(f.final.context.registration.entities.length, 2)
  tx.commit()
  tx.flushEffects()
  for (const id of ids) assert.ok(f.references.handleFor(f.manager.entities.get(id)))
})
test('pending Reference pool and sparse notification capture preserve create start order before native publication', async t => {
  const f = await fixture(true)
  t.after(f.close)
  const before = f.references.snapshot(),
    pc = f.references.handleFor(f.actor),
    rows: any[] = [],
    ids: string[] = [],
    trace: string[] = []
  const tx = f.prepare(d => {
    for (let i = 0; i < 2; i++) {
      const id = f.projectiles.create(5028, 'Owned', [12, 13], d)
      ids.push(id)
      trace.push('create' + i)
      const token = api.reserveAuthorityPendingProjectileReference(f.references, f.projectiles, id, d),
        reading = api.readAuthorityPendingProjectileReference(f.references, token, d),
        notification = api.captureAuthorityPendingProjectileGoalNotification(f.references, token, d)
      rows.push({ token, reading, notification })
      trace.push('start' + i)
      assert.equal(reading.registered, false)
      assert.equal(reading.executable, false)
      assert.equal(reading.pendingPoolLifetimeVerified, true)
      assert.equal(f.references.resolve(reading.row.handle), null)
      assert.equal(f.manager.entities.has(id), false)
      assert.equal(sameHandle(notification.currentHandle, reading.row.handle), true)
      assert.deepEqual(
        Object.keys(notification.knownBytes).map(Number),
        Array.from({ length: 36 }, (_, n) => n),
      )
      const bytes = Buffer.from(Array.from({ length: 36 }, (_, n) => notification.knownBytes[n]))
      assert.equal(bytes.subarray(0, 24).toString('hex'), reading.row.rawObjectId)
      assert.equal(bytes.readUInt32LE(24), 0)
      assert.equal(bytes.readUInt32LE(28), 0)
      assert.equal(bytes.readUInt32LE(32), 1)
      assert.equal(Object.hasOwn(notification.knownBytes, 36), false)
      assert.deepEqual(f.references.snapshot(), before)
    }
  })
  assert.deepEqual(trace, ['create0', 'start0', 'create1', 'start1'])
  assert.equal(f.final.context.registration.entities.length, 2)
  assert.equal(sameHandle(rows[0].reading.row.handle, rows[1].reading.row.handle), false)
  tx.commit()
  tx.flushEffects()
  for (let i = 0; i < 2; i++) {
    const r = rows[i].reading.row,
      e = f.manager.entities.get(ids[i])
    assert.equal(f.references.resolve(r.handle).entity === e, true)
    assert.equal(f.references.lookupCurrent(Buffer.from(r.rawObjectId, 'hex'), 'Owned').executable, true)
    assert.equal(sameHandle(f.references.handleFor(e), r.handle), true)
  }
  assert.equal(sameHandle(f.references.handleFor(f.actor), pc), true)
})
test('cancelled pending projectile handles and ObjectIDs never alias a later successful retry', async t => {
  const f = await fixture(true)
  t.after(f.close)
  const before = f.references.snapshot(),
    pools = f.pools(),
    rng = f.engine.snapshot()
  let old: any,
    id = ''
  f.setReferenceFailure(true)
  const tx = f.prepare(d => {
    id = f.projectiles.create(5028, 'Owned', [12, 13], d)
    const token = api.reserveAuthorityPendingProjectileReference(f.references, f.projectiles, id, d)
    old = { token, reading: api.readAuthorityPendingProjectileReference(f.references, token, d) }
    d.random(1, 100)
  })
  assert.throws(() => tx.commit(), /after projectile Reference apply/)
  assert.deepEqual(f.references.snapshot(), before)
  assert.deepEqual(f.pools(), pools)
  assert.deepEqual(f.engine.snapshot(), rng)
  assert.equal(f.references.isValidHandle(old.reading.row.handle), false)
  f.setReferenceFailure(false)
  let fresh: any
  const retry = f.prepare(d => {
    assert.equal(f.projectiles.create(5028, 'Owned', [12, 13], d), id)
    const token = api.reserveAuthorityPendingProjectileReference(f.references, f.projectiles, id, d)
    fresh = api.readAuthorityPendingProjectileReference(f.references, token, d)
    assert.throws(() => api.readAuthorityPendingProjectileReference(f.references, old.token, d), /expired/)
    assert.equal(sameHandle(fresh.row.handle, old.reading.row.handle), false)
    assert.notEqual(fresh.row.rawObjectId, old.reading.row.rawObjectId)
    assert.equal(fresh.row.incarnation > old.reading.row.incarnation, true)
  })
  retry.commit()
  retry.flushEffects()
  assert.ok(f.references.resolve(fresh.row.handle))
  assert.equal(f.references.resolve(old.reading.row.handle), null)
  assert.equal(f.references.lookupCurrent(Buffer.from(old.reading.row.rawObjectId, 'hex'), 'Owned'), null)
})
test('pending projectile Reference tokens reject foreign copied Proxy and expired inputs before draft suppliers', async t => {
  const f = await fixture(),
    g = await fixture()
  t.after(f.close)
  t.after(g.close)
  let token: any,
    touches = 0
  const poisoned = new Proxy(
      {},
      {
        get() {
          touches++
          throw Error('unknown draft dispatched')
        },
      },
    ),
    tx = f.prepare(d => {
      const id = f.projectiles.create(5028, 'Owned', [12, 13], d)
      token = api.reserveAuthorityPendingProjectileReference(f.references, f.projectiles, id, d)
      api.assertAuthorityPendingProjectileReferenceOwner(f.references, token, d, f.projectiles, id)
      assert.throws(
        () => api.assertAuthorityPendingProjectileReferenceOwner(f.references, token, d, g.projectiles, id),
        /another birth owner/,
      )
      assert.throws(
        () => api.assertAuthorityPendingProjectileReferenceOwner(f.references, token, d, f.projectiles, id + '-other'),
        /another birth owner or object/,
      )
      for (const bad of [
        { ...token },
        new Proxy(
          {},
          {
            get() {
              touches++
              throw Error('unknown token dispatched')
            },
          },
        ),
      ])
        assert.throws(() => api.readAuthorityPendingProjectileReference(f.references, bad, poisoned))
      assert.throws(() => api.readAuthorityPendingProjectileReference(g.references, token, poisoned))
      assert.throws(() =>
        api.reserveAuthorityPendingProjectileReference(
          Object.create(api.References.prototype),
          poisoned,
          'x',
          poisoned,
        ),
      )
      assert.equal(touches, 0)
    })
  tx.rollback()
  assert.throws(() => api.readAuthorityPendingProjectileReference(f.references, token, poisoned))
  assert.equal(touches, 0)
})
test('defining pending projectile routes bypass public owner coordinator and Reference method shadows', async t => {
  const f = await fixture(true)
  t.after(f.close)
  let touches = 0,
    reading: any
  for (const [owner, names] of [
    [f.projectiles, ['pendingReferenceAllocation']],
    [
      f.references,
      ['reserveProjectileReference', 'readPendingProjectileReference', 'capturePendingProjectileGoalNotification'],
    ],
  ] as const)
    for (const name of names)
      Object.defineProperty(owner, name, {
        configurable: true,
        get() {
          touches++
          throw Error('public pending route dispatched')
        },
      })
  const tx = f.prepare(d => {
    const id = f.projectiles.create(5028, 'Owned', [12, 13], d)
    for (const name of ['contribute', 'finalCandidate'])
      Object.defineProperty(f.transactions, name, {
        configurable: true,
        get() {
          touches++
          throw Error('public coordinator route dispatched')
        },
      })
    const token = api.reserveAuthorityPendingProjectileReference(f.references, f.projectiles, id, d)
    reading = api.readAuthorityPendingProjectileReference(f.references, token, d)
    api.captureAuthorityPendingProjectileGoalNotification(f.references, token, d)
  })
  tx.commit()
  tx.flushEffects()
  assert.equal(touches, 0)
  assert.ok(f.references.resolve(reading.row.handle))
})
test('pending Reference reservations prevent restore and dispose until actual Script teardown releases them', async t => {
  const f = await fixture()
  const before = f.references.snapshot()
  let token: any
  const tx = f.prepare(d => {
    const id = f.projectiles.create(5028, 'Owned', [12, 13], d)
    token = api.reserveAuthorityPendingProjectileReference(f.references, f.projectiles, id, d)
  })
  assert.throws(() => f.references.dispose(), /finish.*projectile/)
  const universe = f.mint()
  assert.throws(() => f.references.prepareRestore(before, f.manager.entities, universe), /pending projectile.*restore/)
  universe.dispose()
  f.engine.dispose()
  assert.deepEqual(f.references.snapshot(), before)
  assert.equal(f.projectiles.counts().pending, 0)
  f.references.dispose()
  assert.throws(() => api.readAuthorityPendingProjectileReference(f.references, token, {}))
  f.initial.dispose()
  f.projectiles.clear()
  for (const e of [...f.manager.entities.values()]) f.manager.removeEntity(e)
  assert.throws(() => tx.commit())
})
