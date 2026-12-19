// SPDX-License-Identifier: GPL-3.0-or-later
// Real pooled allocations/coordinator/drafts. These owned worlds do not prove
// retail Source Ground/light placement, goal36, flight or client replication.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { authorityContainerBirthFixture } =
  require('./fixtures/authority-container-births.cts') as import('./fixtures/authority-container-births.cts').OwnedAuthorityContainerBirthFixtures
const { originalProjectileBirthFixture } =
  require('./fixtures/original-projectile-births.cts') as import('./fixtures/original-projectile-births.cts').OwnedOriginalProjectileBirthFixtures
const { originalProjectileArtContentFixture } =
  require('./fixtures/original-projectile-art-content.cts') as import('./fixtures/original-projectile-art-content.cts').OwnedProjectileArtContentFixtures
type Draft = import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: `export {default as CritterTerrain} from './server/authority/AuthorityCritterTerrainState';export {default as AuthorityProjectileBirths} from './server/authority/AuthorityProjectileBirths';export * from './server/authority/OriginalProjectileBirthContent';export * from './server/authority/OriginalProjectileArtContent';export * from './server/authority/AuthorityProjectileBirths';export * from './server/authority/OriginalInventoryRecipePrototypes';export * from './server/authority/AuthorityItemTransactions';export {default as AuthorityItemTransactions} from './server/authority/AuthorityItemTransactions';export {default as AuthorityContainerBirths} from './server/authority/AuthorityContainerBirths';export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths';export {default as AuthorityGold} from './server/authority/AuthorityGold';export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';export {default as InventoryOwnership} from './server/authority/InventoryOwnership';export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';export * from './server/authority/OriginalContainerBirthContent';export * from './server/authority/OriginalInventoryRecipeContent';export * from './server/authority/OriginalItemBirthTerrain';export {default as Manager} from './shared/entity/Manager';export {default as ScriptEngine} from './shared/scripting/ScriptEngine';export * from '@openarcanum/original-formats/maps/OriginalEntityProjection';export * from '@openarcanum/original-formats/art/OriginalVisualArt';export * from '@openarcanum/original-formats/art/BinaryArt';export * from '@openarcanum/original-formats/mes/OriginalMes';`,
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-projectile-owner.ts',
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
  m._compile(r.outputFiles[0]!.text, m.filename)
  api = m.exports
})
async function fixture(withArt = false) {
  const f = await authorityContainerBirthFixture(api),
    source = originalProjectileBirthFixture(api),
    catalog = await source.load()
  api.initializeOriginalBirthPrototypes(f.manager, { projectiles: catalog })
  f.transactions.bindScriptEngine(f.engine)
  const artwork = withArt ? originalProjectileArtContentFixture(source) : null,
    artCatalog = artwork ? await api.loadOriginalProjectileArtContent(artwork.descriptor, artwork.reader) : null
  const maps = new Map([['Owned', f.map]]),
    terrain = await api.loadOriginalItemBirthTerrains(f.terrain.descriptor('Owned', [[12, 13]]), f.terrain.reader),
    options = {
      manager: f.manager,
      engine: f.engine,
      transactions: f.transactions,
      ownership: f.ownership,
      map: f.map,
      player: f.actor,
      maps,
      catalog,
      terrains: terrain,
      ...(artCatalog ? { artCatalog } : {}),
    },
    births = new api.AuthorityProjectileBirths(options)
  return {
    ...f,
    source,
    catalog,
    artCatalog,
    artwork,
    options,
    projectiles: births,
    pools: () => {
      const values = f.pools()
      return { ...values, projectile: values.projectile ?? 0 }
    },
    prepare: (body: (d: Draft) => void) => f.engine.prepareHostDraft(body),
  }
}
test('projectile owner authenticates exact engine factory catalog and world before allocating', async () => {
  const f = await fixture(),
    g = await fixture()
  assert.throws(
    () => new api.AuthorityProjectileBirths({ ...f.options, catalog: structuredClone(f.catalog) }),
    /genuine/,
  )
  assert.throws(() => new api.AuthorityProjectileBirths({ ...f.options, manager: g.manager }), /coordinator|bindings/)
  assert.throws(() => new api.AuthorityProjectileBirths({ ...f.options, engine: g.engine }), /coordinator/)
  let touched = 0
  assert.throws(() =>
    api.AuthorityProjectileBirths.prototype.create.call(
      { ...f.projectiles },
      5028,
      'Owned',
      [12, 13],
      new Proxy(
        {},
        {
          get() {
            touched++
            throw Error('foreign draft dispatched')
          },
        },
      ),
    ),
  )
  assert.equal(touched, 0)
  assert.deepEqual(f.projectiles.counts(), {
    committed: 0,
    pending: 0,
    nextSequence: 1,
    contentIdentity: f.catalog.identity,
  })
})
test('pending real projectile stays outside live registry observers and inventory while its fields share one draft', async () => {
  const f = await fixture(),
    registry = f.manager.entities,
    before = f.pools()
  let id = '',
    reading: any
  const tx = f.prepare(d => {
    id = f.projectiles.create(5028, 'Owned', [12, 13], d)
    f.projectiles.setCombatWord(id, 'flagsCombat', 0x50202, d)
    f.projectiles.setCombatWord(id, 'flagsCombatDamage', 7, d)
    f.projectiles.setCombatWord(id, 'hitLoc', 3, d)
    f.projectiles.setWeapon(id, null, d)
    reading = f.projectiles.readPending(id, d)
    assert.equal(f.manager.entities.has(id), false)
    assert.equal(f.ownership.itemView(id, d), null)
  })
  assert.equal(f.manager.entities === registry, true)
  assert.equal(reading.privateManagerLifetimeVerified, true)
  assert.equal(reading.registered, false)
  assert.equal(reading.baseFlags.includes('Dynamic'), true)
  assert.deepEqual(
    [reading.flagsCombat, reading.flagsCombatDamage, reading.hitLoc, reading.parentWeaponId],
    [0x50202, 7, 3, null],
  )
  assert.equal(f.notifications.length, 0)
  tx.rollback()
  assert.deepEqual(f.pools(), before)
  assert.deepEqual(f.projectiles.counts(), {
    committed: 0,
    pending: 0,
    nextSequence: 1,
    contentIdentity: f.catalog.identity,
  })
  assert.equal(f.manager.entities.has(id), false)
})
test('common coordinator registers and publishes the exact Projectile allocation without an ItemRecord', async () => {
  const f = await fixture()
  let id = ''
  const tx = f.prepare(d => {
    id = f.projectiles.create(5028, 'Owned', [12, 13], d)
  })
  assert.equal(f.manager.entities.has(id), false)
  tx.commit()
  const e = f.manager.entities.get(id)
  assert.ok(e)
  assert.equal(e.base.type, 'Projectile')
  assert.equal(e.item, undefined)
  assert.equal(f.ownership.itemView(id), null)
  assert.equal(f.projectiles.sourceMember(e)!.active, true)
  assert.equal(f.notifications.length, 0)
  assert.throws(() => f.projectiles.assertCheckpointable(), /serialization/)
  tx.flushEffects()
  assert.equal(f.notifications.filter((x: string) => x === api.Manager.ENTITY_CREATED).length, 1)
  assert.equal(f.projectiles.counts().committed, 1)
})
test('late actual participant failure restores registry allocator pools RNG and rejects retained draft access', async () => {
  const f = await fixture(),
    registry = f.manager.entities,
    before = f.pools(),
    rng = f.engine.snapshot()
  let id = '',
    draft: Draft
  const tx = f.prepare(d => {
    draft = d
    id = f.projectiles.create(5028, 'Owned', [12, 13], d)
    d.random(1, 100)
    d.enlist({
      apply() {
        throw Error('late projectile fault')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /late projectile fault/)
  assert.equal(f.manager.entities === registry, true)
  assert.equal(f.manager.entities.has(id), false)
  assert.deepEqual(f.pools(), before)
  assert.deepEqual(f.engine.snapshot(), rng)
  assert.equal(f.projectiles.counts().nextSequence, 1)
  assert.throws(() => f.projectiles.readPending(id, draft!))
  assert.equal(f.notifications.length, 0)
})
test('a caught invalid projectile write poisons the real shared draft and releases its allocation', async () => {
  const f = await fixture(),
    before = f.pools()
  assert.throws(
    () =>
      f.prepare(d => {
        const id = f.projectiles.create(5028, 'Owned', [12, 13], d)
        try {
          f.projectiles.setCombatWord(id, 'hitLoc', NaN, d)
        } catch {}
      }),
    /hit location|script|failed/i,
  )
  assert.deepEqual(f.pools(), before)
  assert.equal(f.projectiles.counts().pending, 0)
})
test('rollback permits a fresh same-ID allocation with a new lifetime and revokes retained membership', async () => {
  const f = await fixture()
  let id = '',
    draft: Draft
  const tx = f.prepare(d => {
      draft = d
      id = f.projectiles.create(5028, 'Owned', [12, 13], d)
    }),
    candidate = f.transactions.finalCandidate(draft!),
    view = api.readAuthorityItemFinalCandidate(candidate, f.transactions),
    entity = view.entityRegistry.get(id),
    member = f.projectiles.sourceMember(entity)!
  member.assertCurrent()
  tx.rollback()
  assert.throws(() => member.assertCurrent(), /expired/)
  const retry = f.prepare(d => {
    assert.equal(f.projectiles.create(5028, 'Owned', [12, 13], d), id)
  })
  assert.throws(() => member.assertCurrent(), /expired/)
  retry.rollback()
  assert.equal(f.projectiles.counts().pending, 0)
})
test('disposing owner revokes pending allocations and retained source membership', async () => {
  const f = await fixture()
  let id = '',
    draft: Draft
  const tx = f.prepare(d => {
      draft = d
      id = f.projectiles.create(5028, 'Owned', [12, 13], d)
    }),
    candidate = f.transactions.finalCandidate(draft!),
    e = api.readAuthorityItemFinalCandidate(candidate, f.transactions).entityRegistry.get(id),
    member = f.projectiles.sourceMember(e)!
  tx.rollback()
  f.projectiles.clear()
  assert.throws(() => member.assertCurrent(), /expired/)
  assert.throws(() => f.projectiles.counts(), /disposed/)
})
test('projectile lineage rejects replacement component Proxies before dispatch and safely releases original pools', async () => {
  const f = await fixture(),
    before = f.pools()
  let id = '',
    draft: Draft
  const tx = f.prepare(d => {
      draft = d
      id = f.projectiles.create(5028, 'Owned', [12, 13], d)
    }),
    candidate = f.transactions.finalCandidate(draft!),
    e = api.readAuthorityItemFinalCandidate(candidate, f.transactions).entityRegistry.get(id)
  let touched = 0
  e.projectile = new Proxy(
    {},
    {
      get() {
        touched++
        throw Error('foreign component dispatched')
      },
      ownKeys() {
        touched++
        throw Error('foreign enumeration dispatched')
      },
    },
  )
  assert.throws(() => f.projectiles.sourceMember(e), /component links/)
  assert.equal(touched, 0)
  tx.rollback()
  assert.deepEqual(f.pools(), before)
  assert.equal(f.projectiles.counts().pending, 0)
})
test('equal canonical prototype copies cannot replace the owner captured definition', async () => {
  const f = await fixture(),
    g = await fixture(),
    before = f.pools(),
    canonical = f.manager.prototypes.get('5048')
  f.manager.prototypes.set('5048', g.manager.prototypes.get('5048'))
  assert.throws(
    () => f.prepare(d => f.projectiles.create(5028, 'Owned', [12, 13], d)),
    /canonical projectile prototype replaced/,
  )
  f.manager.prototypes.set('5048', canonical)
  assert.deepEqual(f.pools(), before)
  assert.equal(f.projectiles.counts().pending, 0)
})
test('pending projectile art uses byte-backed frame geometry and restores pools without publishing Source state', async () => {
  const f = await fixture(true),
    pools = f.pools(),
    prototype = f.manager.prototypes.get('5048')
  let id = '',
    reading: any
  const tx = f.prepare(d => {
    id = f.projectiles.create(5028, 'Owned', [12, 13], d)
    reading = api.prepareAuthorityProjectileCurrentArt(f.projectiles, id, 0x40081000, d)
    const actual = f.projectiles.readPending(id, d)
    assert.equal(actual.currentAid, 0x40081000)
    assert.equal(actual.preparedArt === reading, true)
    assert.equal(f.manager.entities.has(id), false)
  })
  assert.equal(reading.sourcePresentationJoined, false)
  assert.deepEqual(reading.before.bounds, { left: 0, top: 0, width: 5, height: 3 })
  assert.deepEqual(reading.after.bounds, { left: -4, top: -6, width: 13, height: 7 })
  assert.deepEqual(reading.relativeDirtyBounds, { left: -4, top: -6, width: 13, height: 9 })
  assert.deepEqual(reading.after.motion, { x: 2, y: -2 })
  assert.equal(f.manager.prototypes.get('5048') === prototype, true)
  assert.equal(f.notifications.length, 0)
  tx.rollback()
  assert.deepEqual(f.pools(), pools)
  assert.equal(f.projectiles.counts().pending, 0)
  assert.equal(f.projectiles.counts().nextSequence, 1)
})
test('pending projectile art preparation leaves another allocation and the shared prototype unchanged', async () => {
  const f = await fixture(true)
  let first = '',
    second = ''
  const tx = f.prepare(d => {
    first = f.projectiles.create(5028, 'Owned', [12, 13], d)
    second = f.projectiles.create(5028, 'Owned', [12, 13], d)
    f.projectiles.prepareCurrentArt(first, 0x40081000, d)
    assert.equal(f.projectiles.readPending(second, d).currentAid, 0x40000000)
  })
  tx.rollback()
  const retry = f.prepare(d => {
    const id = f.projectiles.create(5028, 'Owned', [12, 13], d)
    assert.equal(id, first)
    assert.equal(f.projectiles.readPending(id, d).currentAid, 0x40000000)
  })
  retry.rollback()
  assert.equal(f.projectiles.counts().pending, 0)
})
test('pending projectile art defining route rejects forged owners before draft suppliers and bypasses public shadows', async () => {
  const f = await fixture(true)
  let touches = 0
  const proxy = new Proxy(
    {},
    {
      get() {
        touches++
        throw Error('foreign draft dispatched')
      },
    },
  )
  assert.throws(() =>
    api.prepareAuthorityProjectileCurrentArt({ ...f.projectiles }, 'authority:projectile:1', 0x40081000, proxy),
  )
  assert.equal(touches, 0)
  Object.defineProperty(f.projectiles, 'prepareCurrentArt', {
    value() {
      throw Error('public shadow dispatched')
    },
  })
  const tx = f.prepare(d => {
    const id = f.projectiles.create(5028, 'Owned', [12, 13], d)
    assert.equal(api.prepareAuthorityProjectileCurrentArt(f.projectiles, id, 0x40081000, d).after.aid, 0x40081000)
  })
  tx.rollback()
})
test('missing or undeclared pending projectile art poisons the real draft before changing an allocation', async () => {
  for (const withArt of [false, true]) {
    const f = await fixture(withArt),
      pools = f.pools()
    assert.throws(
      () =>
        f.prepare(d => {
          const id = f.projectiles.create(5028, 'Owned', [12, 13], d)
          try {
            f.projectiles.prepareCurrentArt(id, 0x40200000, d)
          } catch {}
        }),
      /ART|script|failed/i,
    )
    assert.deepEqual(f.pools(), pools)
    assert.equal(f.projectiles.counts().pending, 0)
  }
})
test('late failure after pending art preparation restores registry allocation RNG and revokes the draft', async () => {
  const f = await fixture(true),
    pools = f.pools(),
    rng = f.engine.snapshot(),
    registry = f.manager.entities
  let id = '',
    draft: Draft
  const tx = f.prepare(d => {
    draft = d
    id = f.projectiles.create(5028, 'Owned', [12, 13], d)
    f.projectiles.prepareCurrentArt(id, 0x40081000, d)
    d.random(1, 100)
    d.enlist({
      apply() {
        throw Error('late art fault')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /late art fault/)
  assert.equal(f.manager.entities === registry, true)
  assert.equal(f.manager.entities.has(id), false)
  assert.deepEqual(f.pools(), pools)
  assert.deepEqual(f.engine.snapshot(), rng)
  assert.throws(() => f.projectiles.prepareCurrentArt(id, 0x40081000, draft!))
  assert.equal(f.notifications.length, 0)
})
test('owned coordinator publication retains prepared art without granting original Source placement or save support', async () => {
  const f = await fixture(true)
  let id = ''
  const tx = f.prepare(d => {
    id = f.projectiles.create(5028, 'Owned', [12, 13], d)
    assert.equal(f.projectiles.prepareCurrentArt(id, 0x40081000, d).sourcePresentationJoined, false)
  })
  tx.commit()
  const e = f.manager.entities.get(id)
  assert.equal(e.visual.classes.current.rawId, 0x40081000)
  assert.equal(e.visual.classes.current.rotation, 2)
  assert.equal(f.projectiles.sourceMember(e).active, true)
  assert.throws(() => f.projectiles.assertCheckpointable(), /serialization/)
  tx.flushEffects()
  assert.equal(f.notifications.filter((x: string) => x === api.Manager.ENTITY_CREATED).length, 1)
})
test('equal pending ART writes still retain separate preparations and independent immutable bounds', async () => {
  const f = await fixture(true)
  const tx = f.prepare(d => {
    const id = f.projectiles.create(5028, 'Owned', [12, 13], d),
      a = f.projectiles.prepareCurrentArt(id, 0x40081000, d),
      b = f.projectiles.prepareCurrentArt(id, 0x40081000, d)
    assert.equal(a.sequence, 1)
    assert.equal(b.sequence, 2)
    assert.equal(b.before.aid, b.after.aid)
    assert.equal(a === b, false)
    assert.equal(Object.isFrozen(b) && Object.isFrozen(b.after.bounds), true)
  })
  tx.rollback()
})
test('committed projectile ART reads require the real registered allocation and reject forged owners before suppliers', async () => {
  const f = await fixture(true)
  let id = '',
    draft: Draft
  const tx = f.prepare(d => {
      draft = d
      id = f.projectiles.create(5028, 'Owned', [12, 13], d)
      f.projectiles.prepareCurrentArt(id, 0x40081000, d)
    }),
    candidate = api.readAuthorityItemFinalCandidate(f.transactions.finalCandidate(draft!), f.transactions),
    pending = candidate.entityRegistry.get(id)
  assert.throws(() => api.readAuthorityCommittedProjectileArt(f.projectiles, pending), /committed/)
  tx.commit()
  tx.flushEffects()
  const entity = f.manager.entities.get(id),
    art = api.readAuthorityCommittedProjectileArt(f.projectiles, entity)
  assert.equal(art.aid, 0x40081000)
  assert.equal(art.fps > 0, true)
  assert.equal(Object.isFrozen(art), true)
  assert.throws(() => api.readAuthorityCommittedProjectileArt(f.projectiles, {}), /committed/)
  let reads = 0
  const operand = new Proxy(
    {},
    {
      get() {
        reads++
        throw Error('unexpected projectile ART supplier')
      },
    },
  )
  for (const owner of [{}, Object.create(api.AuthorityProjectileBirths.prototype), operand])
    assert.throws(() => api.readAuthorityCommittedProjectileArt(owner, operand))
  assert.equal(reads, 0)
  f.projectiles.clear()
  assert.throws(() => api.readAuthorityCommittedProjectileArt(f.projectiles, entity), /disposed/)
})
test('prepared art tampering cannot repair projectile lineage through copied metadata', async () => {
  const f = await fixture(true)
  let id = '',
    draft: Draft
  const tx = f.prepare(d => {
      draft = d
      id = f.projectiles.create(5028, 'Owned', [12, 13], d)
      f.projectiles.prepareCurrentArt(id, 0x40081000, d)
    }),
    view = api.readAuthorityItemFinalCandidate(f.transactions.finalCandidate(draft!), f.transactions),
    e = view.entityRegistry.get(id)
  e.visual.classes.current.rawId = 0x40000000
  assert.throws(() => f.projectiles.sourceMember(e), /fields differ/)
  tx.rollback()
  assert.equal(f.projectiles.counts().pending, 0)
})
test('projectile checkpoint body capture retains whitelisted committed data and rejects pending births', async () => {
  const f = await fixture(true)
  assert.equal(api.snapshotAuthorityProjectileBodies(f.projectiles).bodies.length, 0)
  const tx = f.prepare(d => {
    const id = f.projectiles.create(5028, 'Owned', [12, 13], d)
    f.projectiles.prepareCurrentArt(id, 0x40081000, d)
    f.projectiles.setCombatWord(id, 'flagsCombat', 0x50202, d)
    f.projectiles.setCombatWord(id, 'hitLoc', -1, d)
  })
  assert.throws(() => api.snapshotAuthorityProjectileBodies(f.projectiles), /finish projectile birth/)
  tx.commit()
  tx.flushEffects()
  const image = api.snapshotAuthorityProjectileBodies(f.projectiles),
    b = image.bodies[0]
  assert.equal(image.nextSequence, 2)
  assert.deepEqual(b.location, [12, 13])
  assert.deepEqual(b.offset, [0, 0])
  assert.equal(b.currentAid, 0x40081000)
  assert.equal(b.flagsCombat, 0x50202)
  assert.equal(b.hitLoc, -1)
  assert.equal(b.declaration.prototypeId, 5048)
  assert.equal(Object.isFrozen(b.baseFlags), true)
  assert.equal(Object.hasOwn(b, 'Visual'), false)
  assert.equal(Object.hasOwn(b, 'entity'), false)
  assert.throws(() => f.projectiles.assertCheckpointable(), /serialization/)
  const e = f.manager.entities.get(b.declaration.id)
  e.projectile.flagsCombat = 0
  assert.throws(() => api.snapshotAuthorityProjectileBodies(f.projectiles), /fields differ/)
  e.projectile.flagsCombat = 0x50202
  f.projectiles.clear()
})
test('projectile checkpoint defining route rejects forged owners and bypasses public shadows', async () => {
  const f = await fixture()
  let touches = 0
  const proxy = new Proxy(
    {},
    {
      get() {
        touches++
        throw Error('get')
      },
      ownKeys() {
        touches++
        throw Error('keys')
      },
    },
  )
  for (const o of [{}, Object.create(api.AuthorityProjectileBirths.prototype), proxy])
    assert.throws(() => api.snapshotAuthorityProjectileBodies(o))
  assert.equal(touches, 0)
  Object.defineProperty(f.projectiles, 'checkpointBodies', {
    value() {
      throw Error('public shadow')
    },
  })
  assert.equal(api.snapshotAuthorityProjectileBodies(f.projectiles).bodies.length, 0)
  f.projectiles.clear()
  assert.throws(() => api.snapshotAuthorityProjectileBodies(f.projectiles), /disposed/)
})

test('committed projectile motion defining routes refuse forged owners before world grant draft or pose suppliers', async () => {
  const f = await fixture(true)
  let touches = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        touches++
        throw Error('foreign motion supplier dispatched')
      },
    },
  )
  for (const owner of [{}, Object.create(api.AuthorityProjectileBirths.prototype), foreign]) {
    assert.throws(() => api.readAuthorityProjectileMotionPose(owner, foreign, foreign, foreign))
    assert.throws(() => api.stageAuthorityProjectileMotionArt(owner, foreign, foreign, foreign, foreign))
    assert.throws(() => api.stageAuthorityProjectileMotionPose(owner, foreign, foreign, foreign, foreign, foreign))
    assert.throws(() => api.prepareAuthorityProjectileMotion(owner, foreign, foreign, foreign))
    assert.throws(() => api.readAuthorityCommittedProjectileCombat(owner, foreign))
  }
  for (const method of ['motionPose', 'stageMotionArt', 'stageMotionPose', 'prepareMotion'])
    Object.defineProperty(f.projectiles, method, {
      value() {
        throw Error('public motion shadow dispatched')
      },
    })
  assert.throws(
    () => api.readAuthorityProjectileMotionPose(f.projectiles, foreign, foreign, foreign),
    error => !String(error).includes('shadow dispatched'),
  )
  assert.equal(touches, 0)
  assert.equal(f.projectiles.counts().committed, 0)
  assert.equal(f.projectiles.counts().pending, 0)
})
test('a forged motion world cannot repair a committed projectile body or change its immutable birth declaration', async () => {
  const f = await fixture(true)
  let id = ''
  const tx = f.prepare(d => {
    id = f.projectiles.create(5028, 'Owned', [12, 13], d)
  })
  tx.commit()
  tx.flushEffects()
  const entity = f.manager.entities.get(id),
    member = f.projectiles.sourceMember(entity),
    old = entity.base.offset.x
  const combat = api.readAuthorityCommittedProjectileCombat(f.projectiles, entity)
  assert.equal(Object.isFrozen(combat), true)
  entity.base.offset.x = old + 1
  assert.throws(() => f.projectiles.sourceMember(entity), /fields differ/)
  assert.throws(() => api.readAuthorityCommittedProjectileCombat(f.projectiles, entity), /fields differ/)
  assert.throws(() => api.stageAuthorityProjectileMotionPose(f.projectiles, {}, {}, {}, [12, 13], [old + 1, 0]))
  assert.throws(() => f.projectiles.sourceMember(entity), /fields differ/)
  entity.base.offset.x = old
  assert.equal(f.projectiles.sourceMember(entity).declaration === member.declaration, true)
  assert.deepEqual(member.declaration.location, [12, 13])
})

test('committed combat and destruction routes reject counterfeit owners before world draft or value providers', async () => {
  const f = await fixture(true)
  let touches = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        touches++
        throw Error('foreign destruction provider')
      },
    },
  )
  for (const owner of [{}, Object.create(api.AuthorityProjectileBirths.prototype), foreign]) {
    assert.throws(() => api.readAuthorityProjectileMotionCombat(owner, foreign, foreign, foreign))
    assert.throws(() =>
      api.stageAuthorityProjectileMotionCombat(owner, foreign, foreign, foreign, 'flagsCombat', foreign),
    )
    assert.throws(() => api.stageAuthorityProjectileDestroyed(owner, foreign, foreign, foreign))
    assert.throws(() => api.assertAuthorityProjectileDestructionProfile(owner, foreign, foreign, foreign))
  }
  assert.throws(() =>
    api.stageAuthorityProjectileMotionCombat(f.projectiles, foreign, foreign, foreign, 'flagsCombat', foreign),
  )
  assert.equal(touches, 0)
  assert.equal(f.projectiles.counts().committed, 0)
  assert.equal(f.projectiles.counts().pending, 0)
})
function bodyFields(e: any) {
  return {
    location: [e.base.location.x, e.base.location.y],
    offset: [e.base.offset.x, e.base.offset.y],
    flags: [...e.base.flags],
    aid: e.visual.classes.current.rawId,
    combat: [
      e.projectile.flagsCombat,
      e.projectile.flagsCombatDamage,
      e.projectile.hitLoc,
      e.projectile.parentWeaponId,
    ],
  }
}
function restoreBodies(f: any, image: any) {
  const resources = api.stageAuthorityProjectileBirthRestore(f.projectiles, image),
    registration = f.manager.prepareStagedEntities(resources.allocations),
    prepared = resources.prepare(registration)
  return {
    resources,
    registration,
    prepared,
    preflight() {
      prepared.metadata.preflightApply()
      prepared.physical.preflightApply()
      registration.preflight()
    },
    apply() {
      registration.apply()
      prepared.metadata.apply()
      prepared.physical.apply()
    },
    rollback() {
      prepared.physical.preflightRollback()
      prepared.metadata.preflightRollback()
      prepared.physical.rollback()
      prepared.metadata.rollback()
      registration.rollback()
      prepared.discard()
    },
    publish() {
      prepared.physical.publish()
      prepared.metadata.publish()
      registration.publish()
      prepared.discard()
    },
  }
}
test('projectile body restore applies canonical fields and reverses exact objects before a fresh retry', async () => {
  const f = await fixture(true)
  let id = ''
  const birth = f.prepare(d => {
    id = f.projectiles.create(5028, 'Owned', [12, 13], d)
  })
  birth.commit()
  birth.flushEffects()
  const e = f.manager.entities.get(id),
    before = bodyFields(e),
    originals = [e.base.location, e.base.offset, e.base.flags, e.visual.classes.current],
    image = JSON.parse(JSON.stringify(api.snapshotAuthorityProjectileBodies(f.projectiles)))
  Object.assign(image.bodies[0], {
    location: [13, 13],
    offset: [-5, 8],
    currentAid: 0x40081000,
    flagsCombat: 0x50202,
    flagsCombatDamage: 0x200000,
    hitLoc: -1,
  })
  let p = restoreBodies(f, image)
  assert.deepEqual(bodyFields(e), before)
  p.preflight()
  p.apply()
  assert.deepEqual(bodyFields(e), {
    location: [13, 13],
    offset: [-5, 8],
    flags: before.flags,
    aid: 0x40081000,
    combat: [0x50202, 0x200000, -1, null],
  })
  p.rollback()
  assert.deepEqual(bodyFields(e), before)
  assert.equal(
    [e.base.location, e.base.offset, e.base.flags, e.visual.classes.current].every((v, i) => v === originals[i]),
    true,
    'undo must restore original descriptor values',
  )
  p = restoreBodies(f, image)
  p.preflight()
  p.apply()
  p.publish()
  assert.equal(api.snapshotAuthorityProjectileBodies(f.projectiles).bodies[0].currentAid, 0x40081000)
  assert.equal(api.readAuthorityCommittedProjectileArt(f.projectiles, e).bounds.width, 13)
  assert.throws(
    () => p.prepared.physical.apply(),
    (e: any) => e.code === 'UNSUPPORTED_ORIGINAL_PROJECTILE_BIRTH',
  )
  f.projectiles.clear()
})
test('rewinding projectile bodies retires future identities and fresh births never reuse them', async () => {
  const f = await fixture(true),
    empty = api.snapshotAuthorityProjectileBodies(f.projectiles)
  let first = ''
  const birth = f.prepare(d => {
    first = f.projectiles.create(5028, 'Owned', [12, 13], d)
  })
  birth.commit()
  birth.flushEffects()
  const e = f.manager.entities.get(first),
    old = f.projectiles.sourceMember(e),
    p = restoreBodies(f, empty)
  p.preflight()
  p.apply()
  assert.equal(e.base.flags.has('Destroyed'), true)
  assert.equal(f.projectiles.sourceMember(e).active, false)
  assert.throws(() => old.assertCurrent(), /activation/)
  p.publish()
  assert.equal(f.projectiles.counts().committed, 0)
  assert.equal(f.projectiles.counts().nextSequence, 1)
  assert.throws(() => f.projectiles.assertCheckpointable(), /serialization/)
  let second = ''
  const retry = f.prepare(d => {
    second = f.projectiles.create(5028, 'Owned', [12, 13], d)
  })
  assert.equal(second, 'authority:projectile:2')
  retry.rollback()
  assert.equal(f.projectiles.counts().nextSequence, 1)
  const committed = f.prepare(d => {
    assert.equal(f.projectiles.create(5028, 'Owned', [12, 13], d), second)
  })
  committed.commit()
  committed.flushEffects()
  const image = api.snapshotAuthorityProjectileBodies(f.projectiles)
  assert.equal(image.nextSequence, 3)
  assert.deepEqual(
    image.bodies.map((b: any) => b.declaration.sequence),
    [2],
  )
  assert.equal(f.projectiles.sourceMember(e).active, false)
  f.projectiles.clear()
})
test('terrain rewind admits only genuinely retained future projectiles and reconstructs their birth wading with exact undo', async () => {
  const f = await fixture(true),
    terrain = new api.CritterTerrain({ manager: f.manager, maps: f.options.maps, player: f.actor }),
    empty = api.snapshotAuthorityProjectileBodies(f.projectiles),
    before = terrain.snapshot()
  let id = ''
  const birth = f.prepare(d => {
    id = f.projectiles.create(5028, 'Owned', [12, 13], d)
  })
  birth.commit()
  birth.flushEffects()
  const entity = f.manager.entities.get(id),
    birthWading = entity.base.flags.has('Wading')
  entity.terrainWading = !birthWading
  const p = restoreBodies(f, empty),
    options = { omittedFutureProjectiles: { owner: f.projectiles, restore: p.prepared.lineage } }
  const rows = api.readAuthorityProjectileOmittedFutureTerrain(
    f.projectiles,
    f.manager,
    p.registration.entityRegistry,
    p.prepared.lineage,
  )
  assert.equal(rows.length, 1)
  assert.equal(rows[0].id, id)
  assert.equal(rows[0].entity === entity, true)
  assert.equal(rows[0].wading, birthWading)
  assert.ok(Object.isFrozen(rows) && Object.isFrozen(rows[0]))
  assert.throws(() => terrain.prepareRestore(before, p.registration), /object universe/)
  const t = terrain.prepareRestore(before, p.registration, options)
  t.preflightApply()
  p.preflight()
  p.registration.apply()
  p.prepared.metadata.apply()
  t.apply()
  p.prepared.physical.apply()
  assert.equal(entity.terrainWading, birthWading)
  assert.equal(entity.base.flags.has('Destroyed'), true)
  p.prepared.physical.preflightRollback()
  p.prepared.physical.rollback()
  t.preflightRollback()
  t.rollback()
  p.prepared.metadata.rollback()
  p.registration.rollback()
  p.prepared.discard()
  assert.equal(entity.terrainWading, !birthWading)
  assert.equal(entity.base.flags.has('Destroyed'), false)
  assert.equal(f.manager.entities.get(id) === entity, true)
  const retry = restoreBodies(f, empty),
    r = terrain.prepareRestore(before, retry.registration, {
      omittedFutureProjectiles: { owner: f.projectiles, restore: retry.prepared.lineage },
    })
  r.preflightApply()
  retry.preflight()
  retry.registration.apply()
  retry.prepared.metadata.apply()
  r.apply()
  retry.prepared.physical.apply()
  retry.publish()
  assert.equal(f.manager.entities.get(id) === entity, true)
  assert.equal(entity.base.flags.has('Destroyed'), true)
  const current = terrain.snapshot({ omittedFutureProjectiles: { owner: f.projectiles } })
  assert.deepEqual(current, before)
  assert.equal(
    api.readAuthorityProjectileOmittedFutureTerrain(
      f.projectiles,
      f.manager,
      retry.registration.entityRegistry,
      retry.prepared.lineage,
    )[0].entity === entity,
    true,
  )
  const next = f.prepare(d => {
    assert.equal(f.projectiles.create(5028, 'Owned', [12, 13], d), 'authority:projectile:2')
  })
  next.commit()
  next.flushEffects()
  assert.throws(
    () =>
      api.readAuthorityProjectileOmittedFutureTerrain(
        f.projectiles,
        f.manager,
        retry.registration.entityRegistry,
        retry.prepared.lineage,
      ),
    /metadata changed/,
  )
  terrain.dispose()
  f.projectiles.clear()
})
test('future projectile terrain rejects forged owners managers registries and copied restore tokens before supplied getters', async () => {
  const f = await fixture(true),
    g = await fixture(true),
    p = restoreBodies(f, api.snapshotAuthorityProjectileBodies(f.projectiles))
  let calls = 0
  const untrusted = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('untrusted terrain supplier')
      },
    },
  )
  for (const owner of [{}, Object.create(api.AuthorityProjectileBirths.prototype), untrusted])
    assert.throws(() => api.readAuthorityProjectileOmittedFutureTerrain(owner, untrusted, untrusted, untrusted))
  assert.throws(() =>
    api.readAuthorityProjectileOmittedFutureTerrain(f.projectiles, g.manager, untrusted, p.prepared.lineage),
  )
  assert.throws(() =>
    api.readAuthorityProjectileOmittedFutureTerrain(f.projectiles, f.manager, untrusted, { ...p.prepared.lineage }),
  )
  assert.equal(calls, 0)
  p.prepared.discard()
  f.projectiles.clear()
  g.projectiles.clear()
})
test('missing saved projectile allocates through the real manager and verified ART rather than saved component data', async () => {
  const f = await fixture(true),
    g = await fixture(true)
  let id = ''
  const birth = f.prepare(d => {
    id = f.projectiles.create(5028, 'Owned', [12, 13], d)
    f.projectiles.prepareCurrentArt(id, 0x40081000, d)
  })
  birth.commit()
  birth.flushEffects()
  const image = api.snapshotAuthorityProjectileBodies(f.projectiles),
    p = restoreBodies(g, image)
  assert.equal(p.resources.allocations.length, 1)
  assert.equal(g.manager.entities.has(id), false)
  const candidate = p.registration.entityRegistry.get(id)
  assert.ok(candidate)
  assert.equal(candidate.visual.classes.current.rawId, 0x40081000)
  assert.equal(candidate.visual.classes.current.rotation, 2)
  p.preflight()
  p.apply()
  assert.equal(g.manager.entities.get(id) === candidate, true)
  assert.equal(g.projectiles.sourceMember(candidate).active, true)
  p.publish()
  assert.equal(JSON.stringify(g.projectiles.checkpointBodies()), JSON.stringify(image))
  f.projectiles.clear()
  g.projectiles.clear()
})
test('projectile restore rejects malformed content and reserves births until actual resource cleanup', async () => {
  const f = await fixture(true),
    pools = f.pools(),
    empty = api.snapshotAuthorityProjectileBodies(f.projectiles)
  let touched = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        touched++
        throw Error('foreign restore supplier')
      },
      ownKeys() {
        touched++
        throw Error('foreign restore keys')
      },
    },
  )
  for (const owner of [{}, Object.create(api.AuthorityProjectileBirths.prototype), foreign])
    assert.throws(() => api.stageAuthorityProjectileBirthRestore(owner, foreign))
  assert.throws(() => api.stageAuthorityProjectileBirthRestore(f.projectiles, foreign))
  assert.equal(touched, 0)
  assert.throws(
    () => api.stageAuthorityProjectileBirthRestore(f.projectiles, { ...empty, contentIdentity: 'wrong' }),
    /identity/,
  )
  const resources = api.stageAuthorityProjectileBirthRestore(f.projectiles, empty)
  assert.throws(() => f.prepare(d => f.projectiles.create(5028, 'Owned', [12, 13], d)), /restore reserves/)
  assert.throws(() => api.snapshotAuthorityProjectileBodies(f.projectiles), /restore/)
  resources.discard()
  resources.discard()
  assert.deepEqual(f.pools(), pools)
  const retried = f.prepare(d => {
    f.projectiles.create(5028, 'Owned', [12, 13], d)
  })
  retried.rollback()
  f.projectiles.clear()
})
test('projectile restore candidate lineage refuses cloned cross-world and unregistered scopes', async () => {
  const f = await fixture(),
    g = await fixture(),
    resources = api.stageAuthorityProjectileBirthRestore(
      f.projectiles,
      api.snapshotAuthorityProjectileBodies(f.projectiles),
    ),
    registration = f.manager.prepareStagedEntities(resources.allocations),
    prepared = resources.prepare(registration)
  api.assertAuthorityProjectileRestoreBindings(f.projectiles, prepared.lineage, f.manager, registration.entityRegistry)
  assert.throws(
    () =>
      api.assertAuthorityProjectileRestoreBindings(
        f.projectiles,
        { ...prepared.lineage },
        f.manager,
        registration.entityRegistry,
      ),
    /foreign|expired/,
  )
  assert.throws(
    () => api.assertAuthorityProjectileRestoreBindings(g.projectiles, prepared.lineage, g.manager, g.manager.entities),
    /foreign|expired/,
  )
  assert.throws(() => prepared.metadata.apply(), /registration/)
  prepared.discard()
  assert.throws(
    () =>
      api.assertAuthorityProjectileRestoreBindings(
        f.projectiles,
        prepared.lineage,
        f.manager,
        registration.entityRegistry,
      ),
    /expired/,
  )
  assert.equal(f.projectiles.counts().committed, 0)
  f.projectiles.clear()
  g.projectiles.clear()
})
test('native body restore image comes only from the defining owner and exact registration', async () => {
  const f = await fixture(),
    g = await fixture(),
    image = api.snapshotAuthorityProjectileBodies(f.projectiles),
    p = restoreBodies(f, image)
  let touches = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        touches++
        throw Error('supplier')
      },
      ownKeys() {
        touches++
        throw Error('keys')
      },
      getPrototypeOf() {
        touches++
        throw Error('prototype')
      },
    },
  )
  for (const owner of [{}, Object.create(api.AuthorityProjectileBirths.prototype), supplier])
    assert.throws(() => api.readAuthorityProjectileRestoreImage(owner, supplier, supplier, supplier))
  assert.throws(() =>
    api.readAuthorityProjectileRestoreImage(f.projectiles, { ...p.prepared.lineage }, supplier, supplier),
  )
  assert.throws(() => api.readAuthorityProjectileRestoreImage(f.projectiles, p.prepared.lineage, g.manager, supplier))
  assert.equal(touches, 0)
  Object.defineProperty(f.projectiles, 'restoreImage', {
    value() {
      throw Error('public image shadow')
    },
  })
  Object.defineProperty(f.projectiles, 'assertRestoreBindings', {
    value() {
      throw Error('public bindings shadow')
    },
  })
  const saved = api.readAuthorityProjectileRestoreImage(
    f.projectiles,
    p.prepared.lineage,
    f.manager,
    p.registration.entityRegistry,
  )
  assert.equal(saved === p.prepared.image, true)
  assert.equal(Object.isFrozen(saved), true)
  p.resources.discard()
  assert.throws(
    () =>
      api.readAuthorityProjectileRestoreImage(
        f.projectiles,
        p.prepared.lineage,
        f.manager,
        p.registration.entityRegistry,
      ),
    /expired/,
  )
  f.projectiles.clear()
  g.projectiles.clear()
})
test('terminal projectile restore handles release the owner graph and keep cleanup idempotent', async () => {
  async function terminal() {
    const f = await fixture(),
      p = restoreBodies(f, api.snapshotAuthorityProjectileBodies(f.projectiles))
    p.preflight()
    p.apply()
    p.publish()
    const owner = new WeakRef(f.projectiles)
    f.projectiles.clear()
    return { owner, resources: p.resources, prepared: p.prepared }
  }
  const retained = await terminal()
  assert.equal(typeof global.gc, 'function')
  for (let i = 0; i < 8; i++) {
    await new Promise(resolve => setImmediate(resolve))
    global.gc!()
  }
  assert.equal(retained.owner.deref() === undefined, true, 'retained receipts must not hold the pooled world')
  assert.equal(retained.resources.allocations.length, 0)
  retained.resources.discard()
  retained.prepared.discard()
  retained.prepared.physical.discard()
  retained.prepared.metadata.discard()
  assert.throws(() => retained.prepared.metadata.apply(), /expired/)
})
test('partial projectile body write failure restores every descriptor and permits metadata undo', async () => {
  const f = await fixture(true)
  let id = ''
  const born = f.prepare(d => {
    id = f.projectiles.create(5028, 'Owned', [12, 13], d)
  })
  born.commit()
  born.flushEffects()
  const e = f.manager.entities.get(id),
    before = bodyFields(e),
    values = [e.base.location, e.base.offset, e.base.flags, e.visual.classes.current],
    image = JSON.parse(JSON.stringify(api.snapshotAuthorityProjectileBodies(f.projectiles)))
  Object.assign(image.bodies[0], {
    offset: [7, -9],
    currentAid: 0x40081000,
    flagsCombat: 6,
    flagsCombatDamage: 7,
    hitLoc: -1,
  })
  const p = restoreBodies(f, image)
  p.preflight()
  p.registration.apply()
  p.prepared.metadata.apply()
  const define = Object.defineProperty
  let injected = false
  Object.defineProperty = ((object: object, key: PropertyKey, descriptor: PropertyDescriptor) => {
    if (!injected && key === 'flagsCombatDamage' && descriptor.value === 7) {
      injected = true
      throw Error('late projectile physical write fault')
    }
    return define(object, key, descriptor)
  }) as typeof define
  try {
    assert.throws(() => p.prepared.physical.apply(), /late projectile physical write fault/)
  } finally {
    Object.defineProperty = define
  }
  assert.equal(injected, true)
  assert.deepEqual(bodyFields(e), before)
  assert.equal(
    [e.base.location, e.base.offset, e.base.flags, e.visual.classes.current].every((v, i) => v === values[i]),
    true,
  )
  p.prepared.physical.rollback()
  p.prepared.metadata.rollback()
  p.registration.rollback()
  p.resources.discard()
  assert.equal(f.projectiles.counts().committed, 1)
  const retry = restoreBodies(f, image)
  retry.preflight()
  retry.apply()
  retry.publish()
  assert.equal(e.projectile.flagsCombatDamage, 7)
  f.projectiles.clear()
})
test('projectile restore cannot begin inside a live Script invocation', async () => {
  const f = await fixture(),
    image = api.snapshotAuthorityProjectileBodies(f.projectiles),
    before = f.engine.snapshot()
  const tx = f.prepare(() => {
    assert.throws(() => api.stageAuthorityProjectileBirthRestore(f.projectiles, image), /actual idle engine/)
  })
  tx.rollback()
  assert.deepEqual(f.engine.snapshot(), before)
  const p = restoreBodies(f, image)
  p.preflight()
  p.apply()
  p.publish()
  f.projectiles.clear()
})
test('projectile metadata apply rechecks the body prefix after preflight', async () => {
  const f = await fixture(),
    image = api.snapshotAuthorityProjectileBodies(f.projectiles)
  let id = ''
  const born = f.prepare(d => {
    id = f.projectiles.create(5028, 'Owned', [12, 13], d)
  })
  born.commit()
  born.flushEffects()
  const p = restoreBodies(f, image),
    e = f.manager.entities.get(id)
  p.preflight()
  p.registration.apply()
  e.base.offset.x = 1
  assert.throws(() => p.prepared.metadata.apply(), /fields differ/)
  assert.equal(f.projectiles.counts().committed, 1)
  e.base.offset.x = 0
  p.prepared.physical.rollback()
  p.prepared.metadata.rollback()
  p.registration.rollback()
  p.resources.discard()
  assert.equal(f.projectiles.sourceMember(e).active, true)
  f.projectiles.clear()
})
test('failed projectile rewind holds the physical barrier until a genuine full undo can finish', async () => {
  const f = await fixture(true)
  let id = ''
  const born = f.prepare(d => {
    id = f.projectiles.create(5028, 'Owned', [12, 13], d)
  })
  born.commit()
  born.flushEffects()
  const e = f.manager.entities.get(id),
    before = bodyFields(e),
    oldOffset = e.base.offset,
    image = JSON.parse(JSON.stringify(api.snapshotAuthorityProjectileBodies(f.projectiles)))
  image.bodies[0].offset = [7, 9]
  const p = restoreBodies(f, image)
  p.preflight()
  p.registration.apply()
  p.prepared.metadata.apply()
  const define = Object.defineProperty,
    prototypeGet = Object.getOwnPropertyDescriptor(f.manager.prototypes, 'get'),
    nativeGet = f.manager.prototypes.get,
    writes: { object: object; key: PropertyKey; descriptor: PropertyDescriptor }[] = []
  let armed = false,
    failedUndo = false
  Object.defineProperty = ((object: object, key: PropertyKey, descriptor: PropertyDescriptor) => {
    if (armed && key === 'offset' && descriptor.value === oldOffset && !failedUndo) {
      failedUndo = true
      throw Error('projectile rewind provider fault')
    }
    const result = define(object, key, descriptor)
    if (!armed) {
      writes.push({ object, key, descriptor })
      if (key === 'parentWeaponId') {
        armed = true
        define(f.manager.prototypes, 'get', {
          value() {
            throw Error('post-write projectile provider fault')
          },
          writable: true,
          configurable: true,
        })
      }
    }
    return result
  }) as typeof define
  try {
    assert.throws(
      () => p.prepared.physical.apply(),
      (error: any) =>
        error instanceof AggregateError &&
        error.errors.length === 2 &&
        error.errors[0].message === 'post-write projectile provider fault' &&
        error.errors[1].message === 'projectile rewind provider fault',
    )
  } finally {
    Object.defineProperty = define
    if (prototypeGet) define(f.manager.prototypes, 'get', prototypeGet)
    else Reflect.deleteProperty(f.manager.prototypes, 'get')
  }
  assert.equal(f.manager.prototypes.get === nativeGet, true)
  assert.equal(failedUndo, true)
  assert.throws(() => p.prepared.metadata.rollback(), /undo projectile physical/)
  assert.throws(() => p.resources.discard(), /undo projectile body/)
  // Reinstall the exact candidate values observed from the real writer, then
  // use its genuine receipt to complete undo. No substitute allocation/token.
  for (const v of writes) define(v.object, v.key, v.descriptor)
  p.prepared.physical.preflightRollback()
  p.prepared.physical.rollback()
  p.prepared.metadata.rollback()
  p.registration.rollback()
  p.resources.discard()
  assert.deepEqual(bodyFields(e), before)
  assert.equal(e.base.offset === oldOffset, true)
  f.projectiles.clear()
})
