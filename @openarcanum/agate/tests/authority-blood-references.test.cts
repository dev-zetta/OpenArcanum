// SPDX-License-Identifier: GPL-3.0-or-later
// Real pooled Scenery births and the actual Reference/Script/coordinator
// owners. This fixture does not attest retail Ground/light joins or blood playback.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { authorityContainerBirthFixture } =
  require('./fixtures/authority-container-births.cts') as import('./fixtures/authority-container-births.cts').OwnedAuthorityContainerBirthFixtures
const { originalBloodBirthFixture } =
  require('./fixtures/original-blood-births.cts') as import('./fixtures/original-blood-births.cts').OwnedOriginalBloodBirthFixtures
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
 export {default as AuthorityBloodBirths} from './server/authority/AuthorityBloodBirths';export * from './server/authority/AuthorityBloodBirths';
 export {default as AuthorityProjectileBirths} from './server/authority/AuthorityProjectileBirths';export * from './server/authority/OriginalProjectileBirthContent';
 export * from './server/authority/OriginalBloodBirthContent';export * from './server/authority/OriginalInventoryRecipePrototypes';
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
async function fixture(native = false, mixed = false) {
  const f = await authorityContainerBirthFixture(api),
    source = originalBloodBirthFixture(api),
    catalog = await source.load()
  const projectileCatalog = mixed ? await originalProjectileBirthFixture(api).load() : undefined
  api.initializeOriginalBirthPrototypes(f.manager, {
    blood: catalog,
    ...(projectileCatalog ? { projectiles: projectileCatalog } : {}),
  })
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
    projectiles = projectileCatalog
      ? new api.AuthorityProjectileBirths({
          manager: f.manager,
          engine: f.engine,
          transactions: f.transactions,
          ownership: f.ownership,
          map: f.map,
          player: f.actor,
          maps,
          catalog: projectileCatalog,
          terrains,
        })
      : undefined,
    initial = api.captureAuthorityReferenceInitialWorld({
      manager: f.manager,
      maps,
      player: f.actor,
      modernInitial: [f.stock],
      contentIdentity: 'b'.repeat(64),
    }),
    mint = (extra: any = {}, review?: any) =>
      api.captureAuthorityReferenceUniverse(
        { initial, bloodBirths: bloods, projectileBirths: projectiles, ...extra },
        review,
      ),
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
        bloodBirths: bloods,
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
        if (faultAfterReference) throw Error('after blood Reference apply')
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
      return { ...p, scenery: p.scenery ?? 0, projectile: p.projectile ?? 0 }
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
      references.dispose()
      initial.dispose()
      bloods.clear()
      projectiles?.clear()
      for (const e of [...f.manager.entities.values()]) f.manager.removeEntity(e)
    }
  return {
    ...f,
    maps,
    source,
    catalog,
    bloods,
    projectiles,
    projectileCatalog,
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
test('blood lineage joins real final registration and permanent cache as Scenery without inventory membership', async t => {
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
  assert.equal(row.originKind, 'blood-birth')
  assert.equal(row.type, 'Scenery')
  assert.equal(row.typeId, 3)
  assert.equal(row.prototypeId, 4048)
  assert.equal(row.sourceRowKey, null)
  assert.equal(f.references.resolve(handle).entity === e, true)
  assert.equal(f.references.lookupCurrent(Buffer.from(row.rawObjectId, 'hex'), 'Owned').executable, true)
  assert.equal(sameHandle(f.references.handleFor(f.actor), pc), true)
  assert.equal(f.ownership.itemView(e.id), null)
  assert.equal(e.item, undefined)
  assert.equal(e.projectile, undefined)
  born.tx.flushEffects()
  assert.throws(() => f.bloods.assertCheckpointable(), /serialization/)
  const refreshed = f.mint({}, f.review)
  assert.equal(
    api
      .readAuthorityReferenceUniverse(refreshed, f.manager, f.manager.entities, f.review)
      .find((m: any) => m.entity === e).lineage.kind,
    'blood-birth',
  )
  refreshed.dispose()
})
test('native allocating Reference candidate admits real blood bodies and publishes their registered leases', async t => {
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
  assert.equal(selected.row.originKind, 'blood-birth')
  assert.equal(selected.row.typeId, 3)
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
  assert.equal(f.bloods.counts().committed, 2)
  assert.equal(f.notifications.filter((x: string) => x === api.Manager.ENTITY_CREATED).length, 2)
  assert.equal(f.ownership.itemView(a.id), null)
  assert.equal(f.ownership.itemView(b.id), null)
})
test('failure after blood Reference apply restores actual registry handles allocator pools RNG and observers', async t => {
  const f = await fixture(true)
  t.after(f.close)
  const registry = f.manager.entities,
    before = f.references.snapshot(),
    pools = f.pools(),
    rng = f.engine.snapshot()
  f.setReferenceFailure(true)
  const born = f.create(2)
  assert.throws(() => born.tx.commit(), /after blood Reference apply/)
  assert.equal(f.manager.entities === registry, true)
  assert.deepEqual(f.references.snapshot(), before)
  assert.deepEqual(f.engine.snapshot(), rng)
  assert.deepEqual(f.pools(), pools)
  assert.equal(f.bloods.counts().nextSequence, 1)
  assert.equal(f.installedHandles.length, 2)
  for (const h of f.installedHandles) {
    assert.ok(h)
    assert.equal(f.references.resolve(h), null)
  }
  assert.equal(f.notifications.length, 0)
  f.setReferenceFailure(false)
  const retry = f.create(2)
  assert.deepEqual(retry.ids, born.ids)
  retry.tx.commit()
  retry.tx.flushEffects()
  assert.equal(f.bloods.counts().committed, 2)
})
test('cancelled blood candidate revokes its lineage before pooled object reuse', async t => {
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
  assert.equal(f.bloods.counts().pending, 0)
  const retry = f.create()
  assert.equal(retry.ids[0], born.ids[0])
  assert.throws(() => member.assertCurrent(f.review))
  retry.tx.rollback()
})
test('foreign copied and proxy blood owners cannot supply Reference lineage', async t => {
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
  for (const host of [g.bloods, { ...f.bloods }, Object.create(api.AuthorityBloodBirths.prototype), proxy])
    for (const review of [undefined, f.review]) assert.throws(() => f.mint({ bloodBirths: host }, review))
  assert.equal(touches, 0)
  assert.throws(
    () => api.assertAuthorityBloodReferenceBindings(f.bloods, f.manager, new Map(f.maps)),
    /foreign blood reference world/,
  )
})
test('public lifecycle replacements cannot forge blood lineage or intercept actual private proofs', async t => {
  const f = await fixture(true)
  t.after(f.close)
  let calls = 0
  for (const name of ['sourceMember', 'referenceMember', 'assertReferenceBindings'])
    Object.defineProperty(f.bloods, name, {
      configurable: true,
      get() {
        calls++
        throw Error('public blood supplier dispatched')
      },
    })
  const born = f.create()
  born.tx.commit()
  born.tx.flushEffects()
  assert.equal(calls, 0)
  assert.ok(f.references.handleFor(born.entities[0]))
})
test('same-shaped unowned Scenery has no blood birth lineage', async t => {
  const f = await fixture()
  t.after(f.close)
  const allocation = f.manager.stageEntity('unowned-blood', structuredClone(f.catalog.template.sourceRaw))
  allocation.entity.sourcePath = allocation.entity.id
  allocation.entity.map = f.map
  const registration = f.manager.prepareStagedEntities([allocation])
  assert.throws(
    () =>
      api.captureAuthorityRegisteredReferenceUniverse(
        { initial: f.initial, registration, bloodBirths: f.bloods },
        f.review,
      ),
    /no minted lineage capability/,
  )
  registration.rollback()
  allocation.dispose()
  assert.equal(f.manager.entities.has('unowned-blood'), false)
})
test('tampered blood fields cannot become executable through a prepared native Reference candidate', async t => {
  const f = await fixture(true)
  t.after(f.close)
  const pools = f.pools(),
    before = f.references.snapshot(),
    born = f.create(),
    e = born.entities[0],
    delay = e.scenery.respawnDelay
  e.scenery.respawnDelay = 1
  assert.throws(() => born.final.run(() => born.final.prepared.preflight()), /blood|fields differ/)
  e.scenery.respawnDelay = delay
  born.tx.rollback()
  assert.deepEqual(f.references.snapshot(), before)
  assert.deepEqual(f.pools(), pools)
})
test('collecting blood reserves native Scenery handles and sparse goal notifications before publication', async t => {
  const f = await fixture(true)
  t.after(f.close)
  const before = f.references.snapshot(),
    rows: any[] = [],
    ids: string[] = []
  const tx = f.prepare(d => {
    for (let i = 0; i < 2; i++) {
      const id = f.bloods.create(4028, 'Owned', [12, 13], d),
        token = api.reserveAuthorityPendingBloodReference(f.references, f.bloods, id, d),
        reading = api.readAuthorityPendingBloodReference(f.references, token, d),
        notification = api.captureAuthorityPendingBloodGoalNotification(f.references, token, d)
      ids.push(id)
      rows.push(reading.row)
      api.assertAuthorityPendingBloodReferenceOwner(f.references, token, d, f.bloods, id)
      assert.equal(reading.row.typeId, 3)
      assert.equal(reading.row.prototypeId, 4048)
      assert.equal(reading.row.originKind, 'blood-birth')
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
  assert.equal(sameHandle(rows[0].handle, rows[1].handle), false)
  assert.equal(f.notifications.length, 0)
  tx.commit()
  tx.flushEffects()
  for (let i = 0; i < 2; i++) {
    const entity = f.manager.entities.get(ids[i])
    assert.equal(f.references.resolve(rows[i].handle).entity === entity, true)
    assert.equal(f.references.lookupCurrent(Buffer.from(rows[i].rawObjectId, 'hex'), 'Owned').executable, true)
  }
})
test('mixed blood and projectile reservations share one real pool in either creation order', async t => {
  for (const order of [
    ['blood', 'projectile', 'blood', 'projectile'],
    ['projectile', 'blood', 'projectile', 'blood'],
  ]) {
    const f = await fixture(true, true)
    t.after(f.close)
    const rows: any[] = [],
      pc = f.references.handleFor(f.actor)
    const tx = f.prepare(d => {
      for (const kind of order) {
        const owner = kind === 'blood' ? f.bloods : f.projectiles,
          id = owner.create(kind === 'blood' ? 4028 : 5028, 'Owned', [12, 13], d),
          token =
            kind === 'blood'
              ? api.reserveAuthorityPendingBloodReference(f.references, owner, id, d)
              : api.reserveAuthorityPendingProjectileReference(f.references, owner, id, d),
          reading =
            kind === 'blood'
              ? api.readAuthorityPendingBloodReference(f.references, token, d)
              : api.readAuthorityPendingProjectileReference(f.references, token, d)
        rows.push({ kind, id, row: reading.row })
        assert.equal(f.references.resolve(reading.row.handle), null)
      }
    })
    assert.equal(new Set(rows.map(x => x.row.handle.low + ':' + x.row.handle.high)).size, 4)
    assert.equal(new Set(rows.map(x => x.row.rawObjectId)).size, 4)
    assert.equal(new Set(rows.map(x => x.row.incarnation)).size, 4)
    tx.commit()
    tx.flushEffects()
    for (const x of rows) {
      const entity = f.manager.entities.get(x.id)
      assert.equal(f.references.resolve(x.row.handle).entity === entity, true)
      assert.equal(x.row.typeId, x.kind === 'blood' ? 3 : 4)
      assert.equal(x.row.prototypeId, x.kind === 'blood' ? 4048 : 5048)
    }
    assert.equal(sameHandle(f.references.handleFor(f.actor), pc), true)
    assert.equal(f.notifications.filter((x: string) => x === api.Manager.ENTITY_CREATED).length, 4)
  }
})
test('failed mixed Reference commit revokes both kinds and retries never alias cancelled handles or ObjectIDs', async t => {
  const f = await fixture(true, true)
  t.after(f.close)
  const before = f.references.snapshot(),
    rng = f.engine.snapshot(),
    pools = f.pools(),
    old: any[] = [],
    fresh: any[] = []
  const reserve = (kind: string, d: Draft, rows: any[]) => {
    const owner = kind === 'blood' ? f.bloods : f.projectiles,
      id = owner.create(kind === 'blood' ? 4028 : 5028, 'Owned', [12, 13], d),
      token =
        kind === 'blood'
          ? api.reserveAuthorityPendingBloodReference(f.references, owner, id, d)
          : api.reserveAuthorityPendingProjectileReference(f.references, owner, id, d),
      reading =
        kind === 'blood'
          ? api.readAuthorityPendingBloodReference(f.references, token, d)
          : api.readAuthorityPendingProjectileReference(f.references, token, d)
    rows.push({ kind, id, token, row: reading.row })
  }
  f.setReferenceFailure(true)
  const tx = f.prepare(d => {
    reserve('blood', d, old)
    reserve('projectile', d, old)
    d.random(1, 100)
  })
  assert.throws(() => tx.commit(), /after blood Reference apply/)
  assert.deepEqual(f.references.snapshot(), before)
  assert.deepEqual(f.engine.snapshot(), rng)
  assert.deepEqual(f.pools(), pools)
  assert.equal(f.notifications.length, 0)
  for (const x of old) assert.equal(f.references.resolve(x.row.handle), null)
  f.setReferenceFailure(false)
  const retry = f.prepare(d => {
    reserve('projectile', d, fresh)
    reserve('blood', d, fresh)
    for (const x of old)
      assert.throws(
        () =>
          x.kind === 'blood'
            ? api.readAuthorityPendingBloodReference(f.references, x.token, d)
            : api.readAuthorityPendingProjectileReference(f.references, x.token, d),
        /expired/,
      )
  })
  for (const x of fresh) {
    assert.equal(
      old.some(y => y.kind === x.kind && y.id === x.id),
      true,
    )
    assert.equal(
      old.some(y => sameHandle(y.row.handle, x.row.handle) || y.row.rawObjectId === x.row.rawObjectId),
      false,
    )
  }
  retry.commit()
  retry.flushEffects()
  for (const x of fresh) assert.equal(f.references.resolve(x.row.handle).entity === f.manager.entities.get(x.id), true)
  for (const x of old) {
    assert.equal(f.references.resolve(x.row.handle), null)
    assert.equal(f.references.lookupCurrent(Buffer.from(x.row.rawObjectId, 'hex'), 'Owned'), null)
  }
})
test('pending blood and projectile tokens retain distinct roles before unknown draft suppliers can run', async t => {
  const f = await fixture(true, true),
    g = await fixture()
  t.after(f.close)
  t.after(g.close)
  let touches = 0,
    old: any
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
      const blood = f.bloods.create(4028, 'Owned', [12, 13], d),
        projectile = f.projectiles.create(5028, 'Owned', [12, 13], d),
        b = api.reserveAuthorityPendingBloodReference(f.references, f.bloods, blood, d),
        p = api.reserveAuthorityPendingProjectileReference(f.references, f.projectiles, projectile, d)
      old = b
      assert.throws(() => api.readAuthorityPendingBloodReference(f.references, p, poisoned), /foreign|expired/)
      assert.throws(() => api.readAuthorityPendingProjectileReference(f.references, b, poisoned), /foreign|expired/)
      for (const token of [
        { ...b },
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
        assert.throws(() => api.readAuthorityPendingBloodReference(f.references, token, poisoned))
      assert.throws(() => api.readAuthorityPendingBloodReference(g.references, b, poisoned))
      assert.throws(() =>
        api.reserveAuthorityPendingBloodReference(Object.create(api.References.prototype), poisoned, 'x', poisoned),
      )
      assert.throws(
        () => api.assertAuthorityPendingBloodReferenceOwner(f.references, b, d, g.bloods, blood),
        /another birth owner/,
      )
      assert.equal(touches, 0)
    })
  tx.rollback()
  assert.throws(() => api.readAuthorityPendingBloodReference(f.references, old, poisoned))
  assert.equal(touches, 0)
})
test('defining pending blood routes bypass public owner Reference and coordinator shadows', async t => {
  const f = await fixture(true)
  t.after(f.close)
  let touches = 0,
    reading: any
  for (const [owner, names] of [
    [f.bloods, ['pendingReferenceAllocation']],
    [f.references, ['reserveBloodReference', 'readPendingBloodReference', 'capturePendingBloodGoalNotification']],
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
    const id = f.bloods.create(4028, 'Owned', [12, 13], d)
    for (const name of ['contribute', 'finalCandidate'])
      Object.defineProperty(f.transactions, name, {
        configurable: true,
        get() {
          touches++
          throw Error('public coordinator route dispatched')
        },
      })
    const token = api.reserveAuthorityPendingBloodReference(f.references, f.bloods, id, d)
    reading = api.readAuthorityPendingBloodReference(f.references, token, d)
    api.captureAuthorityPendingBloodGoalNotification(f.references, token, d)
  })
  tx.commit()
  tx.flushEffects()
  assert.equal(touches, 0)
  assert.ok(f.references.resolve(reading.row.handle))
})
test('pending blood reservations block restore and disposal until actual Script teardown releases the draft', async () => {
  const f = await fixture(),
    before = f.references.snapshot()
  let token: any
  const tx = f.prepare(d => {
    const id = f.bloods.create(4028, 'Owned', [12, 13], d)
    token = api.reserveAuthorityPendingBloodReference(f.references, f.bloods, id, d)
  })
  assert.throws(() => f.references.dispose(), /finish.*blood/)
  const universe = f.mint()
  assert.throws(() => f.references.prepareRestore(before, f.manager.entities, universe), /pending.*restore/)
  universe.dispose()
  f.engine.dispose()
  assert.deepEqual(f.references.snapshot(), before)
  assert.equal(f.bloods.counts().pending, 0)
  f.references.dispose()
  assert.throws(() => api.readAuthorityPendingBloodReference(f.references, token, {}))
  f.initial.dispose()
  f.bloods.clear()
  for (const e of [...f.manager.entities.values()]) f.manager.removeEntity(e)
  assert.throws(() => tx.commit())
})
test('a caught token-construction fault poisons the entire blood or projectile reservation draft', async t => {
  for (const kind of ['blood', 'projectile']) {
    const f = await fixture(true, true)
    t.after(f.close)
    const before = f.references.snapshot(),
      pools = f.pools(),
      rng = f.engine.snapshot()
    let caught: unknown
    assert.throws(() =>
      f.prepare(d => {
        const owner = kind === 'blood' ? f.bloods : f.projectiles,
          id = owner.create(kind === 'blood' ? 4028 : 5028, 'Owned', [12, 13], d),
          freeze = Object.freeze
        Object.freeze = ((value: object) => {
          if (
            Object.getOwnPropertyDescriptor(value, 'profile')?.value ===
            'authority-pending-' + kind + '-reference-v1'
          )
            throw Error('owned reservation token fault')
          return freeze(value)
        }) as typeof Object.freeze
        try {
          try {
            if (kind === 'blood') api.reserveAuthorityPendingBloodReference(f.references, owner, id, d)
            else api.reserveAuthorityPendingProjectileReference(f.references, owner, id, d)
          } catch (error) {
            caught = error
          }
        } finally {
          Object.freeze = freeze
        }
      }),
    )
    assert.match(String(caught), /owned reservation token fault/)
    assert.deepEqual(f.references.snapshot(), before)
    assert.deepEqual(f.pools(), pools)
    assert.deepEqual(f.engine.snapshot(), rng)
    assert.equal(f.notifications.length, 0)
    assert.equal(f.bloods.counts().pending, 0)
    assert.equal(f.projectiles.counts().pending, 0)
  }
})
function restoreFrame(f: any, image: any, savedReferences: any) {
  const resources = api.stageAuthorityBloodBirthRestore(f.bloods, image),
    registration = f.manager.prepareStagedEntities(resources.allocations),
    body = resources.prepare(registration),
    universe = f.mint({ registration, bloodRestore: body.lineage }),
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
test('blood restore retires future handles through genuine Reference commit undo and fresh retry', async t => {
  const f = await fixture()
  t.after(f.close)
  const empty = api.snapshotAuthorityBloodBodies(f.bloods),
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
  assert.equal(f.bloods.sourceMember(e).active, false)
  assert.equal(e.base.flags.has('Destroyed'), true)
  const inactive = f.references.snapshot().rows.find((r: any) => r.originKind === 'blood-birth')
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
  assert.equal(f.bloods.sourceMember(e).active, true)
  assert.equal(e.base.flags.has('Destroyed'), false)
  restored = restoreFrame(f, empty, saved)
  restored.preflight()
  restored.apply()
  restored.publish()
  assert.equal(f.references.resolve(future), null)
  const next = f.create()
  assert.equal(next.ids[0], 'authority:blood:2')
  next.tx.commit()
  next.tx.flushEffects()
  const current = f.references.handleFor(next.entities[0])
  assert.ok(current)
  assert.equal(sameHandle(current, future), false)
  assert.equal(f.references.resolve(future), null)
  assert.equal(f.references.handleFor(e), null)
})
test('cold blood restore reconstructs canonical lineage and saved handles despite JSON declaration order', async t => {
  const f = await fixture(),
    g = await fixture()
  t.after(f.close)
  t.after(g.close)
  const born = f.create()
  born.tx.commit()
  born.tx.flushEffects()
  const handle = f.references.handleFor(born.entities[0]),
    image = JSON.parse(JSON.stringify(api.snapshotAuthorityBloodBodies(f.bloods))),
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
    'blood-birth',
  )
  refreshed.dispose()
})
test('cold loading a rewound blood checkpoint preserves future identity reservations', async t => {
  const f = await fixture(),
    g = await fixture()
  t.after(f.close)
  t.after(g.close)
  const empty = api.snapshotAuthorityBloodBodies(f.bloods),
    initialReferences = f.references.snapshot(),
    born = f.create()
  born.tx.commit()
  born.tx.flushEffects()
  const future = f.references.handleFor(born.entities[0])
  const rewind = restoreFrame(f, empty, initialReferences)
  rewind.preflight()
  rewind.apply()
  rewind.publish()
  const image = JSON.parse(JSON.stringify(api.snapshotAuthorityBloodBodies(f.bloods))),
    saved = f.references.snapshot()
  assert.equal(image.bodies.length, 0)
  assert.equal(image.nextSequence, 1)
  const restored = restoreFrame(g, image, saved)
  restored.preflight()
  restored.apply()
  restored.publish()
  const next = g.create()
  assert.equal(next.ids[0], 'authority:blood:2', 'a cold load must not reuse the omitted future ID')
  next.tx.commit()
  next.tx.flushEffects()
  assert.equal(g.references.resolve(future), null)
  assert.equal(g.bloods.counts().committed, 1)
})
test('blood identity reservations publish atomically and never shrink on a later rewind', async t => {
  const f = await fixture()
  t.after(f.close)
  const empty = api.snapshotAuthorityBloodBodies(f.bloods),
    saved = f.references.snapshot(),
    reserved = { ...empty, identityFloor: 41 }
  let restored = restoreFrame(f, reserved, saved)
  restored.preflight()
  restored.apply()
  restored.rollback()
  assert.equal(api.snapshotAuthorityBloodBodies(f.bloods).identityFloor, 1, 'rollback must not reserve unpublished IDs')
  restored = restoreFrame(f, reserved, saved)
  restored.preflight()
  restored.apply()
  restored.publish()
  assert.equal(api.snapshotAuthorityBloodBodies(f.bloods).identityFloor, 41)
  restored = restoreFrame(f, empty, saved)
  restored.preflight()
  restored.apply()
  restored.rollback()
  assert.equal(api.snapshotAuthorityBloodBodies(f.bloods).identityFloor, 41)
  restored = restoreFrame(f, empty, saved)
  restored.preflight()
  restored.apply()
  restored.publish()
  const next = f.create()
  assert.equal(next.ids[0], 'authority:blood:41')
  next.tx.commit()
  next.tx.flushEffects()
  assert.equal(api.snapshotAuthorityBloodBodies(f.bloods).identityFloor, 42)
})
test('blood Reference restore rejects cloned cross-world and expired candidate lineage before suppliers', async t => {
  const f = await fixture(),
    g = await fixture()
  t.after(f.close)
  t.after(g.close)
  const resources = api.stageAuthorityBloodBirthRestore(f.bloods, api.snapshotAuthorityBloodBodies(f.bloods)),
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
    assert.throws(() => f.mint({ registration, bloodRestore: token }), /foreign|expired/)
  assert.throws(() => g.mint({ bloodRestore: body.lineage }), /owner and registration/)
  assert.equal(touched, 0)
  resources.discard()
  assert.throws(() => f.mint({ registration, bloodRestore: body.lineage }), /expired/)
})

test('fresh blood restore classifies the exact candidate in both fenced allocating capture paths', async t => {
  const source = await fixture()
  t.after(source.close)
  const born = source.create()
  born.tx.commit()
  born.tx.flushEffects()
  const image = api.snapshotAuthorityBloodBodies(source.bloods)
  for (const native of [false, true]) {
    const f = await fixture()
    t.after(f.close)
    const resources = api.stageAuthorityBloodBirthRestore(f.bloods, image),
      registration = f.manager.prepareStagedEntities(resources.allocations),
      body = resources.prepare(registration),
      options = { initial: f.initial, bloodBirths: f.bloods, registration, bloodRestore: body.lineage },
      capture = native
        ? api.captureAuthorityRegisteredReferenceUniverseNative
        : api.captureAuthorityRegisteredReferenceUniverse,
      universe = capture(options, f.review),
      rows = api.readAuthorityReferenceUniverse(universe, f.manager, registration.entityRegistry, f.review),
      actor = registration.entityRegistry.get(born.ids[0]),
      row = rows.find((r: any) => r.entity === actor)
    assert.equal(row.active, true)
    assert.equal(row.lineage.kind, 'blood-birth')
    row.assertCurrent(f.review)
    assert.throws(() => capture({ ...options, bloodRestore: { ...body.lineage } }, f.review), /foreign|expired/)
    universe.dispose()
    registration.rollback()
    resources.discard()
    assert.equal(f.manager.entities.has(born.ids[0]), false)
  }
})
test('unchanged-registry fenced capture uses restored activation and publishes without retaining the restore token', async t => {
  const f = await fixture()
  t.after(f.close)
  const empty = api.snapshotAuthorityBloodBodies(f.bloods),
    born = f.create()
  born.tx.commit()
  born.tx.flushEffects()
  const e = born.entities[0],
    resources = api.stageAuthorityBloodBirthRestore(f.bloods, empty),
    registration = f.transactions.prepareRegistration(resources.allocations),
    body = resources.prepare(registration),
    universe = f.mint({ registration, bloodRestore: body.lineage }, f.review)
  const row = api
    .readAuthorityReferenceUniverse(universe, f.manager, registration.entityRegistry, f.review)
    .find((r: any) => r.entity === e)
  assert.equal(row.active, false)
  row.assertCurrent(f.review)
  registration.apply()
  body.metadata.apply()
  body.physical.apply()
  body.physical.publish()
  body.metadata.publish()
  universe.publish(f.review)
  registration.publish()
  resources.discard()
  row.assertCurrent(f.review)
  assert.equal(f.bloods.sourceMember(e).active, false)
  universe.dispose()
})
test('immutable blood birth notifications survive destruction and never recapture the Destroyed sentinel', async t => {
  const f = await fixture()
  t.after(f.close)
  const born = f.create()
  born.tx.commit()
  born.tx.flushEffects()
  const actor = born.entities[0],
    before = f.references.snapshot(),
    notification = api.readAuthorityBloodBirthNotification(f.references, f.bloods, actor)
  assert.equal(Object.keys(notification.knownBytes).length, 36)
  assert.deepEqual(f.references.snapshot(), before)
  const image = structuredClone(api.snapshotAuthorityBloodBodies(f.bloods))
  image.bodies[0].baseFlags.push('Destroyed')
  const restored = restoreFrame(f, image, before)
  restored.preflight()
  restored.apply()
  restored.publish()
  const destroyed = f.references.snapshot()
  assert.equal(actor.base.flags.has('Destroyed'), true)
  assert.deepEqual(api.readAuthorityBloodBirthNotification(f.references, f.bloods, actor), notification)
  assert.deepEqual(f.references.snapshot(), destroyed)
  Object.defineProperty(f.references, 'peekBloodBirthGoalNotification', {
    value() {
      throw Error('public birth notification shadow')
    },
  })
  assert.deepEqual(api.readAuthorityBloodBirthNotification(f.references, f.bloods, actor), notification)
})
test('blood birth notification read authenticates the Reference and birth world before actor suppliers', async t => {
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
        throw Error('supplier')
      },
      getPrototypeOf() {
        touches++
        throw Error('prototype')
      },
    },
  )
  for (const refs of [{}, Object.create(api.References.prototype), proxy])
    assert.throws(() => api.readAuthorityBloodBirthNotification(refs, proxy, proxy))
  for (const owner of [{}, Object.create(api.AuthorityBloodBirths.prototype), g.bloods, proxy])
    assert.throws(() => api.readAuthorityBloodBirthNotification(f.references, owner, proxy))
  assert.equal(touches, 0)
  assert.throws(() => api.readAuthorityBloodBirthNotification(f.references, f.bloods, f.actor), /retained blood birth/)
})
export type {}
