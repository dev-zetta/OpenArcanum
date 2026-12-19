// SPDX-License-Identifier: GPL-3.0-or-later
// Real Manager/coordinator/ScriptDraft allocations over authored bytes. These
// owned worlds do not certify retail Source publication, goal0 or rendering.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { authorityContainerBirthFixture } =
  require('./fixtures/authority-container-births.cts') as import('./fixtures/authority-container-births.cts').OwnedAuthorityContainerBirthFixtures
const { originalBloodBirthFixture } =
  require('./fixtures/original-blood-births.cts') as import('./fixtures/original-blood-births.cts').OwnedOriginalBloodBirthFixtures
type Draft = import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: `export {default as CritterTerrain} from './server/authority/AuthorityCritterTerrainState';export {default as Ai,reviewBloodAiRegistry} from './server/authority/AuthorityAi';export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope';export {default as AuthorityBloodBirths} from './server/authority/AuthorityBloodBirths';export * from './server/authority/AuthorityBloodBirths';export {default as BloodPublication,nativeBloodTemplateDeclaration} from './server/authority/AuthorityNativeBloodPublication';export * from './server/authority/OriginalBloodBirthContent';export * from './server/authority/OriginalBloodCheckpoint';export * from './server/authority/OriginalInventoryRecipePrototypes';export * from './server/authority/AuthorityItemTransactions';export {default as AuthorityItemTransactions} from './server/authority/AuthorityItemTransactions';export {default as AuthorityContainerBirths} from './server/authority/AuthorityContainerBirths';export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths';export {default as AuthorityGold} from './server/authority/AuthorityGold';export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';export {default as InventoryOwnership} from './server/authority/InventoryOwnership';export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';export * from './server/authority/OriginalContainerBirthContent';export * from './server/authority/OriginalInventoryRecipeContent';export * from './server/authority/OriginalItemBirthTerrain';export {default as Manager} from './shared/entity/Manager';export {default as ScriptEngine} from './shared/scripting/ScriptEngine';export * from '@openarcanum/original-formats/maps/OriginalEntityProjection';export * from '@openarcanum/original-formats/art/OriginalVisualArt';export * from '@openarcanum/original-formats/art/BinaryArt';export * from '@openarcanum/original-formats/mes/OriginalMes';`,
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-blood-owner.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
    })
  const m = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(r.outputFiles[0]!.text, m.filename)
  api = m.exports
})
async function fixture() {
  const f = await authorityContainerBirthFixture(api),
    source = originalBloodBirthFixture(api, 8),
    catalog = await source.load()
  api.initializeOriginalBirthPrototypes(f.manager, { blood: catalog })
  f.transactions.bindScriptEngine(f.engine)
  const maps = new Map([['Owned', f.map]]),
    terrains = await api.loadOriginalItemBirthTerrains(f.terrain.descriptor('Owned', [[12, 13]]), f.terrain.reader),
    options = {
      manager: f.manager,
      engine: f.engine,
      transactions: f.transactions,
      ownership: f.ownership,
      map: f.map,
      player: f.actor,
      maps,
      catalog,
      terrains,
    },
    blood = new api.AuthorityBloodBirths(options)
  return {
    ...f,
    source,
    catalog,
    options,
    blood,
    pools: () => ({ ...f.pools(), scenery: f.pools().scenery ?? 0 }),
    prepare: (body: (draft: Draft) => void) => f.engine.prepareHostDraft(body),
  }
}
test('blood constructor authenticates its separate catalog and real coordinator/world tuple', async () => {
  const f = await fixture(),
    g = await fixture()
  assert.throws(() => new api.AuthorityBloodBirths({ ...f.options, catalog: structuredClone(f.catalog) }), /genuine/)
  assert.throws(() => new api.AuthorityBloodBirths({ ...f.options, catalog: f.itemCatalog }), /genuine/)
  assert.throws(() => new api.AuthorityBloodBirths({ ...f.options, manager: g.manager }), /coordinator|bindings/)
  assert.throws(() => new api.AuthorityBloodBirths({ ...f.options, engine: g.engine }), /coordinator/)
  assert.deepEqual(f.blood.counts(), { committed: 0, pending: 0, nextSequence: 1, contentIdentity: f.catalog.identity })
})
test('blood uses a genuine pooled Scenery allocation outside inventory, observers and live registry until commit', async () => {
  const f = await fixture(),
    registry = f.manager.entities,
    pools = f.pools()
  let id = '',
    draft: Draft,
    reading: any
  const tx = f.prepare(d => {
    draft = d
    id = api.createAuthorityBloodBirth(f.blood, 4028, 'Owned', [12, 13], d)
    reading = api.readAuthorityPendingBloodBirth(f.blood, id, d)
    assert.equal(f.manager.entities.has(id), false)
    assert.equal(f.ownership.itemView(id, d), null)
  })
  assert.equal(f.manager.entities === registry, true)
  assert.equal(reading.privateManagerLifetimeVerified, true)
  assert.equal(reading.registered, false)
  assert.equal(reading.declaration.basicPrototypeId, 4028)
  assert.equal(reading.declaration.prototypeId, 4048)
  assert.equal(reading.baseFlags.includes('Dynamic'), true)
  assert.equal(f.notifications.length, 0)
  const view = api.readAuthorityItemFinalCandidate(f.transactions.finalCandidate(draft!), f.transactions),
    e = view.entityRegistry.get(id)
  assert.equal(e.base.type, 'Scenery')
  assert.equal(e.item, undefined)
  assert.equal(e.projectile, undefined)
  assert.equal(e.scenery.flags.has('NoAutoAnimate'), true)
  assert.equal(e === f.manager.entities.get(id), false)
  assert.equal(f.blood.sourceMember(e).active, true)
  tx.rollback()
  assert.equal(f.manager.entities === registry, true)
  assert.deepEqual(f.pools(), pools)
  assert.equal(f.blood.counts().pending, 0)
  assert.equal(f.notifications.length, 0)
})
test('pending blood offsets are per-allocation and leave the canonical prototype and another birth unchanged', async () => {
  const f = await fixture(),
    prototype = f.manager.prototypes.get('4048'),
    pools = f.pools()
  let a = '',
    b = ''
  const tx = f.prepare(d => {
    a = f.blood.create(4028, 'Owned', [12, 13], d)
    b = f.blood.create(4028, 'Owned', [12, 13], d)
    api.setAuthorityPendingBloodOffset(f.blood, a, [-9, 12], d)
    assert.deepEqual(f.blood.readPending(a, d).offset, [-9, 12])
    assert.deepEqual(f.blood.readPending(b, d).offset, [0, 0])
    assert.equal(f.manager.prototypes.get('4048') === prototype, true)
    assert.deepEqual([prototype.base.offset.x, prototype.base.offset.y], [0, 0])
  })
  tx.rollback()
  assert.deepEqual(f.pools(), pools)
  assert.equal(f.blood.counts().nextSequence, 1)
})
test('blood stages the ordered Find/world-entry/facts and light tape against its actual sealed final candidate', async () => {
  const f = await fixture()
  let id = '',
    draft: Draft
  const tx = f.prepare(d => {
    draft = d
    id = f.blood.create(4028, 'Owned', [12, 13], d)
    assert.throws(() => f.blood.worldPlan(d), /sealed/)
    f.blood.setOffset(id, [7, -3], d)
  })
  const plan = api.readAuthorityBloodWorldPlan(f.blood, draft!),
    view = api.readAuthorityItemFinalCandidate(f.transactions.finalCandidate(draft!), f.transactions),
    e = view.entityRegistry.get(id)
  assert.deepEqual(
    plan.operations.map((x: any) => x.kind),
    ['admit', 'find-attach', 'world-entry', 'facts', 'offset'],
  )
  assert.equal(
    plan.operations.every((x: any) => x.actor === e),
    true,
  )
  assert.deepEqual(plan.operations.at(-1).from.offset, [0, 0])
  assert.deepEqual(plan.operations.at(-1).to.offset, [7, -3])
  assert.equal(plan.unavailable.length, 0)
  assert.deepEqual(
    plan.lightFlagsAt.map((x: any) => [x.index, x.operation.kind]),
    [
      [4, 'synchronize'],
      [4, 'mask-render'],
    ],
  )
  assert.equal(Object.isFrozen(plan.operations), true)
  tx.rollback()
})
test('committed blood publishes once as Scenery and retains lineage while checkpoint support explicitly refuses', async () => {
  const f = await fixture()
  let id = '',
    draft: Draft
  const tx = f.prepare(d => {
    draft = d
    id = f.blood.create(4028, 'Owned', [12, 13], d)
    f.blood.setOffset(id, [2, -4], d)
  })
  assert.equal(f.notifications.length, 0)
  tx.commit()
  const e = f.manager.entities.get(id)
  assert.equal(e.base.type, 'Scenery')
  assert.deepEqual([e.base.offset.x, e.base.offset.y], [2, -4])
  assert.equal(f.ownership.itemView(id), null)
  const lineage = api.readAuthorityBloodSourceMember(f.blood, e)
  assert.equal(lineage.active, true)
  lineage.assertCurrent()
  assert.equal(lineage.template.type, 'Scenery')
  assert.throws(() => f.blood.assertCheckpointable(), /serialization/)
  assert.throws(() => f.blood.readPending(id, draft!), /draft|collecting/)
  tx.flushEffects()
  assert.equal(f.notifications.filter((x: string) => x === api.Manager.ENTITY_CREATED).length, 1)
  assert.equal(f.blood.counts().committed, 1)
  f.blood.clear()
  assert.throws(() => lineage.assertCurrent(), /expired|disposed/)
})
test('late failure rolls back actual blood registration, offsets, metadata and RNG without observer delivery', async () => {
  const f = await fixture(),
    registry = f.manager.entities,
    pools = f.pools(),
    before = f.engine.snapshot()
  let id = ''
  const tx = f.prepare(d => {
    id = f.blood.create(4028, 'Owned', [12, 13], d)
    f.blood.setOffset(id, [8, 9], d)
    d.random(1, 100)
    d.enlist({
      apply() {
        throw new Error('owned late blood fault')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /late blood fault/)
  assert.equal(f.manager.entities === registry, true)
  assert.equal(f.manager.entities.has(id), false)
  assert.deepEqual(f.pools(), pools)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.notifications.length, 0)
  assert.equal(f.blood.counts().pending, 0)
})
test('invalid blood operations poison the shared ScriptDraft even when the caller catches the fault', async () => {
  for (const operation of ['prototype', 'map', 'offset'] as const) {
    const f = await fixture(),
      pools = f.pools(),
      rng = f.engine.snapshot()
    assert.throws(
      () =>
        f.prepare(d => {
          const id = f.blood.create(4028, 'Owned', [12, 13], d)
          try {
            if (operation === 'prototype') f.blood.create(5028, 'Owned', [12, 13], d)
            else if (operation === 'map') f.blood.create(4028, 'Other', [12, 13], d)
            else f.blood.setOffset(id, [NaN, 0], d)
          } catch {}
        }),
      /script|failed|blood/i,
    )
    assert.deepEqual(f.pools(), pools)
    assert.deepEqual(f.engine.snapshot(), rng)
    assert.equal(f.blood.counts().pending, 0)
  }
})
test('defining blood routes reject forged owners before draft suppliers and bypass public method shadows', async () => {
  const f = await fixture()
  let touches = 0
  const proxy = new Proxy(
    {},
    {
      get() {
        touches++
        throw new Error('unexpected foreign draft read')
      },
    },
  )
  for (const owner of [{}, Object.create(api.AuthorityBloodBirths.prototype), { ...f.blood }])
    assert.throws(() => api.createAuthorityBloodBirth(owner, 4028, 'Owned', [12, 13], proxy))
  assert.equal(touches, 0)
  Object.defineProperty(f.blood, 'create', {
    value() {
      throw new Error('public create shadow')
    },
  })
  Object.defineProperty(f.blood, 'setOffset', {
    value() {
      throw new Error('public offset shadow')
    },
  })
  const tx = f.prepare(d => {
    const id = api.createAuthorityBloodBirth(f.blood, 4028, 'Owned', [12, 13], d)
    api.setAuthorityPendingBloodOffset(f.blood, id, [3, 5], d)
    assert.deepEqual(api.readAuthorityPendingBloodBirth(f.blood, id, d).offset, [3, 5])
  })
  tx.rollback()
})
test('mutated pending Scenery cannot repair blood provenance through copied source metadata', async () => {
  const f = await fixture()
  let id = '',
    draft: Draft
  const tx = f.prepare(d => {
      draft = d
      id = f.blood.create(4028, 'Owned', [12, 13], d)
    }),
    view = api.readAuthorityItemFinalCandidate(f.transactions.finalCandidate(draft!), f.transactions),
    e = view.entityRegistry.get(id)
  e.scenery.respawnDelay = 3
  assert.throws(() => f.blood.sourceMember(e), /fields differ/)
  assert.equal(f.blood.sourceMember({ ...e }), null)
  tx.rollback()
  assert.equal(f.blood.counts().pending, 0)
})
test('canonical blood prototype replacement is rejected before entering an allocation draft', async () => {
  const f = await fixture(),
    old = f.manager.prototypes.get('4048')
  f.manager.prototypes.set('4048', f.manager.prototypes.get('3043'))
  assert.throws(() => f.prepare(d => f.blood.create(4028, 'Owned', [12, 13], d)), /prototype/)
  f.manager.prototypes.set('4048', old)
  assert.equal(f.blood.counts().pending, 0)
})
function bodyFields(e: any) {
  return {
    location: [e.base.location.x, e.base.location.y],
    offset: [e.base.offset.x, e.base.offset.y],
    flags: [...e.base.flags],
    aid: e.visual.classes.current.rawId,
  }
}
function restoreBodies(f: any, image: any) {
  const resources = api.stageAuthorityBloodBirthRestore(f.blood, image),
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
test('blood body image is detached frozen DATA with only the canonical birth and committed body fields', async () => {
  const f = await fixture()
  let id = ''
  const tx = f.prepare(d => {
    id = f.blood.create(4028, 'Owned', [12, 13], d)
    f.blood.setOffset(id, [-3, 6], d)
  })
  tx.commit()
  tx.flushEffects()
  const image = api.snapshotAuthorityBloodBodies(f.blood),
    body = image.bodies[0]
  assert.equal(image.version, 1)
  assert.equal(image.contentIdentity, f.catalog.identity)
  assert.equal(Object.isFrozen(body.offset), true)
  assert.deepEqual(Object.keys(body), ['declaration', 'location', 'offset', 'baseFlags', 'currentAid'])
  assert.equal(body.declaration.id, id)
  assert.deepEqual(body.offset, [-3, 6])
  assert.equal(body.currentAid, 0x40000000)
  assert.equal(
    JSON.stringify(api.readOriginalBloodBodiesCheckpoint(JSON.parse(JSON.stringify(image)))),
    JSON.stringify(image),
  )
  assert.throws(() => f.blood.assertCheckpointable(), /serialization/)
  f.blood.clear()
})
test('blood restore changes only owned body fields and undo restores the exact old descriptors before retry', async () => {
  const f = await fixture()
  let id = ''
  const tx = f.prepare(d => {
    id = f.blood.create(4028, 'Owned', [12, 13], d)
  })
  tx.commit()
  tx.flushEffects()
  const e = f.manager.entities.get(id),
    before = bodyFields(e),
    originals = [e.base.location, e.base.offset, e.base.flags, e.visual.classes.current],
    image = structuredClone(api.snapshotAuthorityBloodBodies(f.blood))
  Object.assign(image.bodies[0], { offset: [-5, 8], currentAid: 0x40004000 })
  let p = restoreBodies(f, image)
  assert.deepEqual(bodyFields(e), before)
  p.preflight()
  p.apply()
  assert.deepEqual(bodyFields(e), { ...before, offset: [-5, 8], aid: 0x40004000 })
  p.rollback()
  assert.deepEqual(bodyFields(e), before)
  assert.equal(
    [e.base.location, e.base.offset, e.base.flags, e.visual.classes.current].every((v, i) => v === originals[i]),
    true,
  )
  p = restoreBodies(f, image)
  p.preflight()
  p.apply()
  p.publish()
  assert.equal(api.snapshotAuthorityBloodBodies(f.blood).bodies[0].currentAid, 0x40004000)
  assert.equal(api.readAuthorityCommittedBloodArt(f.blood, e).visual.frame, 1)
  assert.throws(
    () => p.prepared.physical.apply(),
    (e: any) => e.code === 'UNSUPPORTED_ORIGINAL_BLOOD_BIRTH',
  )
  f.blood.clear()
})
test('fresh blood restore allocates canonical Scenery through the real manager with selected ART and offsets', async () => {
  const f = await fixture(),
    g = await fixture()
  let id = ''
  const tx = f.prepare(d => {
    id = f.blood.create(4028, 'Owned', [12, 13], d)
    f.blood.setOffset(id, [7, -4], d)
  })
  tx.commit()
  tx.flushEffects()
  const image = structuredClone(api.snapshotAuthorityBloodBodies(f.blood))
  image.bodies[0].currentAid = 0x40008000
  const p = restoreBodies(g, image)
  assert.equal(p.resources.allocations.length, 1)
  assert.equal(g.manager.entities.has(id), false)
  const e = p.registration.entityRegistry.get(id)
  assert.equal(e.base.type, 'Scenery')
  assert.equal(e.item, undefined)
  assert.equal(e.visual.classes.current.frame, 2)
  const member = api.readAuthorityBloodReferenceMember(
    g.blood,
    e,
    g.manager,
    g.options.maps,
    p.prepared.lineage,
    p.registration.entityRegistry,
  )
  assert.equal(member.active, true)
  member.assertCurrent()
  p.preflight()
  p.apply()
  assert.equal(g.manager.entities.get(id) === e, true)
  p.publish()
  assert.equal(JSON.stringify(api.snapshotAuthorityBloodBodies(g.blood)), JSON.stringify(image))
  f.blood.clear()
  g.blood.clear()
})
test('rewinding blood retires future identities, preserves retained allocation and never reuses its ID', async () => {
  const f = await fixture(),
    empty = api.snapshotAuthorityBloodBodies(f.blood)
  let id = ''
  const tx = f.prepare(d => {
    id = f.blood.create(4028, 'Owned', [12, 13], d)
  })
  tx.commit()
  tx.flushEffects()
  const e = f.manager.entities.get(id),
    saved = api.snapshotAuthorityBloodBodies(f.blood),
    old = f.blood.sourceMember(e),
    p = restoreBodies(f, empty)
  const candidate = api.readAuthorityBloodReferenceMember(
    f.blood,
    e,
    f.manager,
    f.options.maps,
    p.prepared.lineage,
    p.registration.entityRegistry,
  )
  assert.equal(candidate.active, false)
  p.preflight()
  p.apply()
  assert.equal(e.base.flags.has('Destroyed'), true)
  assert.equal(f.blood.sourceMember(e).active, false)
  assert.throws(() => old.assertCurrent(), /activation/)
  p.publish()
  const after = api.snapshotAuthorityBloodBodies(f.blood)
  assert.equal(after.bodies.length, 0)
  assert.equal(after.nextSequence, 1)
  assert.equal(after.identityFloor, 2)
  const birth = f.prepare(d => {
    assert.equal(f.blood.create(4028, 'Owned', [12, 13], d), 'authority:blood:2')
  })
  birth.rollback()
  const again = restoreBodies(f, saved)
  assert.equal(again.resources.allocations.length, 0)
  again.preflight()
  again.apply()
  again.publish()
  assert.equal(f.manager.entities.get(id) === e, true)
  assert.equal(e.base.flags.has('Destroyed'), false)
  assert.equal(f.blood.sourceMember(e).active, true)
  f.blood.clear()
})
test('real retained blood publication preserves an existing viewer across rewind and hides inactive history from a new viewer', async () => {
  const f = await fixture(),
    empty = api.snapshotAuthorityBloodBodies(f.blood)
  let id = ''
  const tx = f.prepare(d => {
    id = f.blood.create(4028, 'Owned', [12, 13], d)
  })
  tx.commit()
  tx.flushEffects()
  const saved = api.snapshotAuthorityBloodBodies(f.blood),
    template = api.nativeBloodTemplateDeclaration(f.catalog.template.sourceRaw, 8),
    viewer = new api.BloodPublication([template]),
    newViewer = new api.BloodPublication([template]),
    records = () =>
      api.readAuthorityBloodPublicObjects(f.blood).map((row: any) => ({ ...row, templateHash: template.templateHash }))
  assert.equal(viewer.project(records(), 'Owned').objects[0].state, 'visible')
  const rewind = restoreBodies(f, empty)
  rewind.preflight()
  rewind.apply()
  rewind.publish()
  const inactive = records()
  assert.equal(inactive.length, 1)
  assert.equal(inactive[0].id, id)
  assert.equal(inactive[0].active, false)
  assert.equal(inactive[0].destroyed, false)
  assert.equal(inactive[0].visible, false)
  const known = viewer.project(inactive, 'Owned')
  assert.equal(known.objects.length, 1)
  assert.equal(known.objects[0].id, id)
  assert.equal(known.objects[0].state, 'inactive')
  assert.equal(newViewer.project(inactive, 'Owned').objects.length, 0)
  const again = restoreBodies(f, saved)
  again.preflight()
  again.apply()
  again.publish()
  assert.equal(viewer.project(records(), 'Owned').objects[0].state, 'visible')
  assert.equal(newViewer.project(records(), 'Owned').objects[0].id, id)
  f.blood.clear()
})
test('terrain rewind omits only the genuine future blood partition and restores it on reactivation', async () => {
  const f = await fixture(),
    terrain = new api.CritterTerrain({ manager: f.manager, maps: f.options.maps, player: f.actor }),
    empty = api.snapshotAuthorityBloodBodies(f.blood),
    early = terrain.snapshot({ omittedFutureBlood: { owner: f.blood } })
  let id = ''
  const tx = f.prepare(d => {
    id = f.blood.create(4028, 'Owned', [12, 13], d)
  })
  tx.commit()
  tx.flushEffects()
  const actor = f.manager.entities.get(id),
    saved = api.snapshotAuthorityBloodBodies(f.blood),
    late = terrain.snapshot({ omittedFutureBlood: { owner: f.blood } })
  assert.equal(
    late.objects.some((r: any) => r.id === id),
    true,
  )
  assert.equal(api.readAuthorityBloodOmittedFutureTerrain(f.blood, f.manager, f.manager.entities).length, 0)
  const p = restoreBodies(f, empty),
    future = api.readAuthorityBloodOmittedFutureTerrain(
      f.blood,
      f.manager,
      p.registration.entityRegistry,
      p.prepared.lineage,
    )
  assert.equal(future.length, 1)
  assert.equal(future[0].entity === actor, true)
  assert.equal(future[0].id, id)
  assert.equal(future[0].wading, actor.base.flags.has('Wading'))
  const restore = terrain.prepareRestore(early, p.registration, {
    omittedFutureBlood: { owner: f.blood, restore: p.prepared.lineage },
  })
  p.preflight()
  restore.preflightApply()
  p.registration.apply()
  p.prepared.metadata.apply()
  restore.apply()
  p.prepared.physical.apply()
  p.prepared.physical.publish()
  p.prepared.metadata.publish()
  p.registration.publish()
  p.prepared.discard()
  assert.equal(
    terrain.snapshot({ omittedFutureBlood: { owner: f.blood } }).objects.some((r: any) => r.id === id),
    false,
  )
  assert.equal(
    api.readAuthorityBloodOmittedFutureTerrain(f.blood, f.manager, f.manager.entities)[0].entity === actor,
    true,
  )
  const again = restoreBodies(f, saved),
    reactivate = terrain.prepareRestore(late, again.registration, {
      omittedFutureBlood: { owner: f.blood, restore: again.prepared.lineage },
    })
  assert.equal(
    api.readAuthorityBloodOmittedFutureTerrain(
      f.blood,
      f.manager,
      again.registration.entityRegistry,
      again.prepared.lineage,
    ).length,
    0,
  )
  again.preflight()
  reactivate.preflightApply()
  again.registration.apply()
  again.prepared.metadata.apply()
  reactivate.apply()
  again.prepared.physical.apply()
  again.prepared.physical.publish()
  again.prepared.metadata.publish()
  again.registration.publish()
  again.prepared.discard()
  assert.equal(
    terrain.snapshot({ omittedFutureBlood: { owner: f.blood } }).objects.some((r: any) => r.id === id),
    true,
  )
  assert.equal(f.manager.entities.get(id) === actor, true)
  terrain.dispose()
  f.blood.clear()
})
test('blood terrain omissions reject copied lineage foreign registries and owner shadows', async () => {
  const f = await fixture(),
    g = await fixture(),
    empty = api.snapshotAuthorityBloodBodies(f.blood),
    p = restoreBodies(f, empty)
  let touched = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        touched++
        throw Error('foreign terrain supplier')
      },
    },
  )
  for (const owner of [{}, Object.create(api.AuthorityBloodBirths.prototype), supplier])
    assert.throws(() => api.readAuthorityBloodOmittedFutureTerrain(owner, supplier, supplier, supplier))
  assert.throws(
    () =>
      api.readAuthorityBloodOmittedFutureTerrain(f.blood, f.manager, p.registration.entityRegistry, {
        ...p.prepared.lineage,
      }),
    /lineage/,
  )
  assert.throws(
    () => api.readAuthorityBloodOmittedFutureTerrain(g.blood, g.manager, supplier, p.prepared.lineage),
    /lineage/,
  )
  assert.throws(
    () =>
      api.readAuthorityBloodOmittedFutureTerrain(
        f.blood,
        f.manager,
        new Map(p.registration.entityRegistry),
        p.prepared.lineage,
      ),
    /registry/,
  )
  Object.defineProperty(f.blood, 'omittedFutureTerrain', {
    value() {
      throw Error('public terrain shadow')
    },
  })
  assert.equal(
    api.readAuthorityBloodOmittedFutureTerrain(f.blood, f.manager, p.registration.entityRegistry, p.prepared.lineage)
      .length,
    0,
  )
  assert.equal(touched, 0)
  p.resources.discard()
  assert.throws(
    () =>
      api.readAuthorityBloodOmittedFutureTerrain(f.blood, f.manager, p.registration.entityRegistry, p.prepared.lineage),
    /lineage/,
  )
  f.blood.clear()
  g.blood.clear()
})
test('destroyed blood tombstones remain declared bodies and survive a fresh restore', async () => {
  const f = await fixture(),
    g = await fixture()
  let id = ''
  const tx = f.prepare(d => {
    id = f.blood.create(4028, 'Owned', [12, 13], d)
  })
  tx.commit()
  tx.flushEffects()
  const image = structuredClone(api.snapshotAuthorityBloodBodies(f.blood))
  image.bodies[0].baseFlags.push('Destroyed')
  image.bodies[0].currentAid = 0x4001c000
  const p = restoreBodies(g, image)
  p.preflight()
  p.apply()
  p.publish()
  const e = g.manager.entities.get(id)
  assert.equal(e.base.flags.has('Destroyed'), true)
  assert.equal(g.blood.sourceMember(e).active, true)
  assert.equal(g.blood.publicObjects()[0].visible, false)
  assert.equal(JSON.stringify(api.snapshotAuthorityBloodBodies(g.blood)), JSON.stringify(image))
  f.blood.clear()
  g.blood.clear()
})
test('blood restore rejects moved logical tiles, invented flags, wrong content, ART and immutable recipe changes without leaking pools', async () => {
  const f = await fixture()
  let id = ''
  const tx = f.prepare(d => {
    id = f.blood.create(4028, 'Owned', [12, 13], d)
  })
  tx.commit()
  tx.flushEffects()
  const saved = api.snapshotAuthorityBloodBodies(f.blood),
    pools = f.pools(),
    e = f.manager.entities.get(id),
    before = bodyFields(e)
  const mutations = [
    (s: any) => (s.bodies[0].location = [13, 13]),
    (s: any) => s.bodies[0].baseFlags.push('Off'),
    (s: any) => s.bodies[0].baseFlags.push('MadeUp'),
    (s: any) => (s.bodies[0].currentAid = 0x40020000),
    (s: any) => (s.bodies[0].currentAid = 0x40000100),
    (s: any) => (s.bodies[0].declaration.prototypeId = 4049),
    (s: any) => (s.contentIdentity = '0'.repeat(64)),
    (s: any) => (s.bodies[0].declaration.location = [11, 13]),
  ]
  for (const mutate of mutations) {
    const image = structuredClone(saved)
    mutate(image)
    assert.throws(() => api.stageAuthorityBloodBirthRestore(f.blood, image))
    assert.deepEqual(f.pools(), pools)
    assert.deepEqual(bodyFields(e), before)
    assert.equal(JSON.stringify(api.snapshotAuthorityBloodBodies(f.blood)), JSON.stringify(saved))
  }
  f.blood.clear()
})
test('blood parser rejects callbacks proxies holes duplicate IDs and undeclared state without invoking suppliers', async () => {
  const f = await fixture(),
    empty = api.snapshotAuthorityBloodBodies(f.blood)
  let touches = 0
  const proxy = new Proxy(
    {},
    {
      get() {
        touches++
        throw Error('foreign read')
      },
      getPrototypeOf() {
        touches++
        throw Error('foreign prototype')
      },
      ownKeys() {
        touches++
        throw Error('foreign keys')
      },
    },
  )
  assert.throws(() => api.readOriginalBloodBodiesCheckpoint(proxy))
  const getter = { ...empty }
  Object.defineProperty(getter, 'bodies', {
    enumerable: true,
    get() {
      touches++
      throw Error('getter')
    },
  })
  assert.throws(() => api.readOriginalBloodBodiesCheckpoint(getter))
  assert.equal(touches, 0)
  const hole = { ...empty, bodies: new Array(1) }
  assert.throws(() => api.readOriginalBloodBodiesCheckpoint(hole))
  assert.throws(() => api.readOriginalBloodBodiesCheckpoint({ ...empty, extra: true }))
  assert.throws(() => api.readOriginalBloodBodiesCheckpoint({ ...empty, contentIdentity: 'a'.repeat(63) + '\n' }))
  const born = f.prepare(d => {
    f.blood.create(4028, 'Owned', [12, 13], d)
    f.blood.create(4028, 'Owned', [12, 13], d)
  })
  born.commit()
  born.flushEffects()
  const valid = api.snapshotAuthorityBloodBodies(f.blood)
  for (const mutate of [
    (v: any) => (v.bodies[1] = v.bodies[0]),
    (v: any) => v.bodies.reverse(),
    (v: any) => (v.identityFloor = 1),
    (v: any) => (v.bodies[0].declaration.mapId = 'Owned\n'),
    (v: any) => v.bodies[0].baseFlags.push(v.bodies[0].baseFlags[0]),
    (v: any) => (v.bodies[0].offset[0] = 1.5),
  ]) {
    const image = structuredClone(valid)
    mutate(image)
    assert.throws(
      () => api.readOriginalBloodBodiesCheckpoint(image),
      (e: any) => e.code === 'INVALID_ORIGINAL_BLOOD_CHECKPOINT',
    )
  }
  const nested = structuredClone(valid)
  Object.defineProperty(nested.bodies[0].offset, '0', {
    enumerable: true,
    get() {
      touches++
      throw Error('nested getter')
    },
  })
  assert.throws(() => api.readOriginalBloodBodiesCheckpoint(nested))
  assert.equal(touches, 0)
  f.blood.clear()
})
test('blood restore authenticates defining owner, token and exact registration before external suppliers', async () => {
  const f = await fixture(),
    g = await fixture(),
    image = api.snapshotAuthorityBloodBodies(f.blood),
    p = restoreBodies(f, image)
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
      ownKeys() {
        touches++
        throw Error('keys')
      },
    },
  )
  for (const owner of [{}, Object.create(api.AuthorityBloodBirths.prototype), proxy]) {
    assert.throws(() => api.snapshotAuthorityBloodBodies(owner))
    assert.throws(() => api.stageAuthorityBloodBirthRestore(owner, proxy))
    assert.throws(() => api.readAuthorityBloodRestoreImage(owner, proxy, proxy, proxy))
  }
  assert.throws(() => api.readAuthorityBloodRestoreImage(f.blood, { ...p.prepared.lineage }, proxy, proxy))
  assert.throws(() => api.readAuthorityBloodRestoreImage(g.blood, p.prepared.lineage, g.manager, proxy))
  assert.equal(touches, 0)
  for (const method of ['checkpointBodies', 'restoreImage', 'assertRestoreBindings'])
    Object.defineProperty(f.blood, method, {
      value() {
        throw Error('public shadow')
      },
    })
  assert.equal(
    api.readAuthorityBloodRestoreImage(f.blood, p.prepared.lineage, f.manager, p.registration.entityRegistry) ===
      p.prepared.image,
    true,
  )
  assert.throws(
    () =>
      api.assertAuthorityBloodRestoreBindings(
        f.blood,
        p.prepared.lineage,
        f.manager,
        new Map(p.registration.entityRegistry),
      ),
    /registry/,
  )
  assert.throws(() => p.prepared.metadata.apply(), /registration/)
  p.resources.discard()
  p.resources.discard()
  assert.throws(
    () => api.readAuthorityBloodRestoreImage(f.blood, p.prepared.lineage, f.manager, p.registration.entityRegistry),
    /expired/,
  )
  assert.equal(api.snapshotAuthorityBloodBodies(f.blood).bodies.length, 0)
  f.blood.clear()
  g.blood.clear()
})
test('blood restore reserves births and capture until cleanup and cannot begin in a live Script invocation', async () => {
  const f = await fixture(),
    image = api.snapshotAuthorityBloodBodies(f.blood),
    before = f.engine.snapshot(),
    pools = f.pools()
  const tx = f.prepare(() => {
    assert.throws(() => api.stageAuthorityBloodBirthRestore(f.blood, image), /actual idle engine/)
  })
  tx.rollback()
  assert.deepEqual(f.engine.snapshot(), before)
  const resources = api.stageAuthorityBloodBirthRestore(f.blood, image)
  assert.throws(() => f.prepare(d => f.blood.create(4028, 'Owned', [12, 13], d)), /restore reserves/)
  assert.throws(() => api.snapshotAuthorityBloodBodies(f.blood), /restore/)
  assert.throws(() => f.blood.publicObjects(), /restore/)
  resources.discard()
  assert.deepEqual(f.pools(), pools)
  const retry = f.prepare(d => {
    f.blood.create(4028, 'Owned', [12, 13], d)
  })
  retry.rollback()
  f.blood.clear()
})
test('partial blood body write failure restores descriptors and allows complete undo and fresh retry', async () => {
  const f = await fixture()
  let id = ''
  const tx = f.prepare(d => {
    id = f.blood.create(4028, 'Owned', [12, 13], d)
  })
  tx.commit()
  tx.flushEffects()
  const e = f.manager.entities.get(id),
    before = bodyFields(e),
    originals = [e.base.location, e.base.offset, e.base.flags, e.visual.classes.current],
    image = structuredClone(api.snapshotAuthorityBloodBodies(f.blood))
  image.bodies[0].offset = [7, -9]
  image.bodies[0].currentAid = 0x40004000
  const p = restoreBodies(f, image)
  p.preflight()
  p.registration.apply()
  p.prepared.metadata.apply()
  const define = Object.defineProperty
  let injected = false
  Object.defineProperty = ((object: object, key: PropertyKey, descriptor: PropertyDescriptor) => {
    if (!injected && key === 'current' && descriptor.value.rawId === 0x40004000) {
      injected = true
      throw Error('late blood physical fault')
    }
    return define(object, key, descriptor)
  }) as typeof define
  try {
    assert.throws(() => p.prepared.physical.apply(), /late blood physical fault/)
  } finally {
    Object.defineProperty = define
  }
  assert.equal(injected, true)
  assert.deepEqual(bodyFields(e), before)
  assert.equal(
    [e.base.location, e.base.offset, e.base.flags, e.visual.classes.current].every((v, i) => v === originals[i]),
    true,
  )
  p.prepared.physical.rollback()
  p.prepared.metadata.rollback()
  p.registration.rollback()
  p.resources.discard()
  const retry = restoreBodies(f, image)
  retry.preflight()
  retry.apply()
  retry.publish()
  assert.deepEqual(bodyFields(e).offset, [7, -9])
  f.blood.clear()
})
test('blood metadata writer rechecks the real body after preflight and refuses stale installation', async () => {
  const f = await fixture(),
    empty = api.snapshotAuthorityBloodBodies(f.blood)
  let id = ''
  const tx = f.prepare(d => {
    id = f.blood.create(4028, 'Owned', [12, 13], d)
  })
  tx.commit()
  tx.flushEffects()
  const p = restoreBodies(f, empty),
    e = f.manager.entities.get(id)
  p.preflight()
  p.registration.apply()
  e.base.offset.x = 1
  assert.throws(() => p.prepared.metadata.apply(), /fields differ/)
  e.base.offset.x = 0
  p.prepared.physical.rollback()
  p.prepared.metadata.rollback()
  p.registration.rollback()
  p.resources.discard()
  assert.equal(f.blood.sourceMember(e).active, true)
  f.blood.clear()
})
test('terminal blood restore receipts release pooled world graphs and keep cleanup idempotent', async () => {
  async function terminal() {
    const f = await fixture(),
      p = restoreBodies(f, api.snapshotAuthorityBloodBodies(f.blood))
    p.preflight()
    p.apply()
    p.publish()
    const owner = new WeakRef(f.blood)
    f.blood.clear()
    return { owner, resources: p.resources, prepared: p.prepared }
  }
  const retained = await terminal()
  assert.equal(typeof global.gc, 'function')
  for (let i = 0; i < 8; i++) {
    await new Promise(resolve => setImmediate(resolve))
    global.gc!()
  }
  assert.equal(retained.owner.deref() === undefined, true, 'terminal receipts must release the pooled world')
  assert.equal(retained.resources.allocations.length, 0)
  retained.resources.discard()
  retained.prepared.discard()
  retained.prepared.physical.discard()
  retained.prepared.metadata.discard()
  assert.throws(() => retained.prepared.metadata.apply(), /expired/)
})
test('failed blood rewind holds the physical barrier until a genuine full undo can finish', async () => {
  const f = await fixture()
  let id = ''
  const born = f.prepare(d => {
    id = f.blood.create(4028, 'Owned', [12, 13], d)
  })
  born.commit()
  born.flushEffects()
  const e = f.manager.entities.get(id),
    before = bodyFields(e),
    oldOffset = e.base.offset,
    image = JSON.parse(JSON.stringify(api.snapshotAuthorityBloodBodies(f.blood)))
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
      throw Error('blood rewind provider fault')
    }
    const result = define(object, key, descriptor)
    if (!armed) {
      writes.push({ object, key, descriptor })
      if (key === 'current') {
        armed = true
        define(f.manager.prototypes, 'get', {
          value() {
            throw Error('post-write blood provider fault')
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
        error.errors[0].message === 'post-write blood provider fault' &&
        error.errors[1].message === 'blood rewind provider fault',
    )
  } finally {
    Object.defineProperty = define
    if (prototypeGet) define(f.manager.prototypes, 'get', prototypeGet)
    else Reflect.deleteProperty(f.manager.prototypes, 'get')
  }
  assert.equal(f.manager.prototypes.get === nativeGet, true)
  assert.equal(failedUndo, true)
  assert.throws(() => p.prepared.metadata.rollback(), /undo blood physical/)
  assert.throws(() => p.resources.discard(), /undo blood body/)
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
  f.blood.clear()
})
function aiWorld(f: any) {
  api.bindAuthorityWorld(f.options.maps, f.map)
  const ai = new api.Ai(
      f.map,
      { format: 'openarcanum-ai-profiles', version: 1, profiles: [] },
      new Map([['0', f.actor]]),
    ),
    services = new Map([['Owned', ai]]),
    saved = api.Ai.snapshotWorld(services)
  return {
    ai,
    services,
    saved,
    prepare: (cap?: any, registry?: any) =>
      api.Ai.prepareWorldRestore(
        services,
        saved,
        0,
        undefined,
        registry,
        undefined,
        undefined,
        undefined,
        undefined,
        cap,
      ),
  }
}
test('AI restore admits genuine cold blood allocations without creating a Scenery brain and undoes the common registration', async () => {
  const source = await fixture(),
    f = await fixture(),
    ai = aiWorld(f)
  let id = ''
  const tx = source.prepare(d => {
    id = source.blood.create(4028, 'Owned', [12, 13], d)
  })
  tx.commit()
  tx.flushEffects()
  const p = restoreBodies(f, api.snapshotAuthorityBloodBodies(source.blood)),
    cap = api.reviewBloodAiRegistry(
      p.registration.entityRegistry,
      f.blood,
      p.prepared.lineage,
      f.manager,
      f.options.maps,
    )
  assert.throws(() => ai.prepare(undefined, p.registration.entityRegistry), /registry/)
  assert.throws(() => ai.prepare({ ...cap }), /unreviewed|capability/)
  const prepared = ai.prepare(cap)
  assert.equal(prepared.byMap.get('Owned').positions.size, 0)
  p.preflight()
  p.apply()
  prepared.apply()
  assert.equal(api.Ai.snapshotWorld(ai.services).maps[0].state.brains.length, 0)
  prepared.rollback()
  p.rollback()
  assert.equal(f.manager.entities.has(id), false)
  assert.deepEqual(api.Ai.snapshotWorld(ai.services), ai.saved)
  source.blood.clear()
  f.blood.clear()
})
test('blood AI registry rejects foreign copied and expired proof before registry suppliers', async () => {
  const f = await fixture(),
    g = await fixture()
  let touches = 0
  const proxy = new Proxy(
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
  for (const owner of [{}, Object.create(api.AuthorityBloodBirths.prototype), proxy])
    assert.throws(() => api.reviewBloodAiRegistry(proxy, owner, proxy, proxy, proxy))
  const p = restoreBodies(f, api.snapshotAuthorityBloodBodies(f.blood))
  assert.throws(() => api.reviewBloodAiRegistry(proxy, f.blood, { ...p.prepared.lineage }, f.manager, f.options.maps))
  assert.throws(() => api.reviewBloodAiRegistry(proxy, g.blood, p.prepared.lineage, g.manager, g.options.maps))
  assert.equal(touches, 0)
  p.resources.discard()
  assert.throws(
    () =>
      api.reviewBloodAiRegistry(p.registration.entityRegistry, f.blood, p.prepared.lineage, f.manager, f.options.maps),
    /expired/,
  )
  f.blood.clear()
  g.blood.clear()
})
test('a same-prototype unowned Scenery cannot borrow genuine blood AI registry admission', async () => {
  const source = await fixture(),
    f = await fixture(),
    ai = aiWorld(f)
  const tx = source.prepare(d => {
    source.blood.create(4028, 'Owned', [12, 13], d)
  })
  tx.commit()
  tx.flushEffects()
  const resources = api.stageAuthorityBloodBirthRestore(f.blood, api.snapshotAuthorityBloodBodies(source.blood)),
    clone = f.manager.stageEntity('unowned-blood', structuredClone(f.catalog.template.sourceRaw))
  clone.entity.sourcePath = clone.entity.id
  clone.entity.map = f.map
  const registration = f.manager.prepareStagedEntities([...resources.allocations, clone]),
    prepared = resources.prepare(registration),
    cap = api.reviewBloodAiRegistry(registration.entityRegistry, f.blood, prepared.lineage, f.manager, f.options.maps)
  assert.throws(() => ai.prepare(cap), /registry/)
  registration.rollback()
  resources.discard()
  clone.dispose()
  source.blood.clear()
  f.blood.clear()
})
export type {}
