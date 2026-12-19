// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine retained item births, common registration and roster capabilities.
// No test-created lineage token or public raw-ID execution grant is used.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { originalInventoryRecipesFixture } =
  require('./fixtures/original-inventory-recipes.cts') as import('./fixtures/original-inventory-recipes.cts').OwnedOriginalInventoryRecipesFixtures
const { originalItemBirthTerrainFixture } =
  require('./fixtures/original-item-birth-terrain.cts') as import('./fixtures/original-item-birth-terrain.cts').OwnedOriginalItemBirthTerrainFixtures
type Draft = import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
let api: any
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as References} from './server/authority/AuthorityRuntimeReferences'; export * from './server/authority/AuthorityRuntimeReferences';
    export * from './server/authority/AuthorityReferenceUniverse'; export * from './server/authority/AuthorityWorldScope';
    export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths';
    export {default as AuthorityItemTransactions,readAuthorityItemFinalCandidate} from './server/authority/AuthorityItemTransactions';
    export {default as AuthorityGold} from './server/authority/AuthorityGold'; export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export * from './server/authority/OriginalInventoryRecipeContent'; export * from './server/authority/OriginalItemBirthTerrain';
    export {default as Manager} from './shared/entity/Manager'; export {default as ScriptEngine} from './shared/scripting/ScriptEngine';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-reference-birth-world.ts',
      loader: 'ts',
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
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const sameHandle = (a: any, b: any) => a?.low === b?.low && a?.high === b?.high
async function fixture(worldNamespace = '4'.repeat(32)) {
  const source = originalInventoryRecipesFixture(api),
    catalog = await source.load(),
    pc = {
      Base: { type: 'Pc', prototype: 16086, location: [5, 6], offset: [0, 0], flags: [] },
      Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null, flags: [] },
    },
    stock = {
      Base: { type: 'Container', prototype: 3401, location: [9, 10], offset: [0, 0], flags: [] },
      Container: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [], keyId: 0 },
    },
    goldRaw = {
      Base: { type: 'Gold', prototype: 9076, location: [0, 0], offset: [0, 0], flags: ['Flat', 'NoBlock'] },
      Item: { parent: null, invLocation: 0, weight: 0, magicWeightAdj: 0, magicTechComplexity: 0, flags: [] },
      Gold: { quantity: 1 },
    }
  const docs = new Map<string, unknown>(
    catalog.templates.map((template: any) => [String(template.prototypeId), template.sourceRaw]),
  )
  docs.set('16086', pc)
  docs.set('3401', stock)
  docs.set('9076', goldRaw)
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(docs.get(id))
        },
      },
    })
  for (const id of docs.keys()) await manager.loadPrototype(id, id)
  const tiles = new Map<string, any>(),
    sectors = new Map<string, any>(),
    map: any = {
      id: 'Owned',
      width: 2,
      height: 2,
      entityManager: manager,
      world: { events },
      isTileBlocked: () => false,
      getTile(x: number, y: number) {
        if (x < 0 || y < 0 || x >= 128 || y >= 128) return undefined
        const k = `${x},${y}`
        if (!tiles.has(k)) tiles.set(k, { type: 'floor' })
        return tiles.get(k)
      },
      getSectorFromLocation(p: any) {
        const k = `${p.x >> 6},${p.y >> 6}`
        if (!sectors.has(k)) sectors.set(k, { entities: new Map() })
        return sectors.get(k)
      },
    }
  const maps = new Map([['Owned', map]])
  api.bindAuthorityWorld(maps, map)
  const register = (e: any, sourcePath: string) => {
    e.sourcePath = sourcePath
    e.map = map
    const tile = map.getTile(e.base.location.x, e.base.location.y)
    ;(tile[e.base.type] ||= {})[e.id] = e
    map.getSectorFromLocation(e.base.location).entities.set(e.id, e)
    return e
  }
  const actor = register(
      await manager.newEntity('0', {
        Base: { prototype: 16086 },
        Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null },
      }),
      '16086.json',
    ),
    owner = register(
      await manager.newEntity('stock', {
        Base: { prototype: 3401 },
        Container: { inventory: [], inventoryIndex: 0, inventorySource: 0 },
      }),
      'stock',
    )
  const ownership = new api.InventoryOwnership(map, actor, { getCarryCapacity: () => 1000000 }),
    transactions = new api.AuthorityItemTransactions(ownership, manager),
    terrain = originalItemBirthTerrainFixture(api, 0),
    births = new api.AuthorityItemBirths({
      ownership,
      factory: manager,
      catalog,
      transactions,
      terrainAt: terrain.terrainAt,
    })
  ownership.bindIdentificationProfile((e: any) => births.sourceMember(e)?.template.sourceFlags ?? null)
  ownership.bindOriginalItemGrid(
    (e: any) => births.sourceMember(e)?.template.sourceRaw.Item.invLocation ?? null,
    () => {},
  )
  ownership.bindNativeItemProfile((e: any) => births.reviewItem(e))
  let lifecycle: any
  const gold = new api.AuthorityGold({
    ownership,
    factory: manager,
    transactions,
    existingIds: [],
    recipientIds: ['16086.json', 'stock'],
    cacheOwnerIds: ['16086.json'],
    insertionProfile: 'owned-single-cell-v1',
    template: { basicPrototypeId: 9056, prototypeId: 9076, raw: goldRaw },
    lifecycle: () => lifecycle,
    invokeHook: () => true,
  })
  lifecycle = new api.AuthorityItemLifecycle({
    ownership,
    reviewItem: (e: any) => gold.reviewGold(e) || births.reviewItem(e),
    invokeHook: () => true,
    stageNpcCheckWield() {},
  })
  const initial = api.captureAuthorityReferenceInitialWorld({
      manager,
      maps,
      player: actor,
      modernInitial: [owner],
      contentIdentity: 'b'.repeat(64),
    }),
    mint = (extra: any = {}) => api.captureAuthorityReferenceUniverse({ initial, itemBirths: births, gold, ...extra }),
    references = new api.References({
      manager,
      maps,
      universe: mint(),
      contentIdentity: 'b'.repeat(64),
      namespace: worldNamespace,
      currentMap: () => ({ mapId: 'Owned', nativeMapId: 1 }),
    })
  let lastCandidate: any, lastReference: any
  const engine = new api.ScriptEngine({
    seed: 123,
    resolver: { contentIdentity: 'owned-reference-birth-v1', resolve: () => undefined },
    host: {
      getObject(id: string, draft?: Draft) {
        if (id === '0' || id === actor.sourcePath) return { id, type: 'Pc' }
        if (id === 'stock') return { id, type: 'Container' }
        if (births.isActive(id, draft) === false || gold.isActive(id, draft) === false) return null
        const view = ownership.itemView(id, draft)
        return view
          ? { id, type: view.entity.base.type, prototype: view.entity.base.prototype, location: view.location }
          : null
      },
      items: lifecycle,
      currency: gold,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      finalizeDraft(draft: Draft) {
        transactions.finalizeDraft(draft)
        ownership.finalizeDraft(draft)
      },
      prepareFinalizedWorld(draft: Draft, finalization: { restoring: boolean }) {
        if (finalization.restoring) return undefined
        const value = transactions.finalCandidate(draft),
          context = value ? api.readAuthorityItemFinalCandidate(value, transactions) : null,
          universe = mint(value ? { itemCandidate: { transactions, value } } : {})
        lastCandidate = context
        lastReference = references.prepareUniverse(
          context?.entityRegistry ?? manager.entities,
          universe,
          context?.registration,
        )
        return lastReference
      },
      emitPresentation() {},
    },
  })
  const save = () => ({
    births: births.checkpoint(),
    gold: gold.checkpoint(),
    ownership: ownership.checkpointStates(),
    engine: engine.snapshot(),
    references: references.snapshot(),
  })
  const create = (fault = false) => {
    let entity: any
    const tx = engine.prepareDraft((draft: Draft) => {
      const id = births.create(10057, 'Owned', [12, 13], draft)
      entity = ownership.itemView(id, draft).entity
      if (fault)
        draft.enlist({
          apply() {
            throw Error('owned late birth fault')
          },
          rollback() {},
        })
    })
    return {
      tx,
      entity,
      get candidate() {
        return lastCandidate
      },
    }
  }
  const restore = (saved: any, preserveReferenceCache = false) => {
    const itemResources = births.stageRestore(saved.births, saved.ownership),
      goldResources = gold.stageRestore(saved.gold, saved.ownership),
      placements = new api.AuthoritySectorPlacement(),
      registration = manager.prepareStagedEntities([...itemResources.allocations, ...goldResources.allocations]),
      item = itemResources.prepare(registration, placements),
      currency = goldResources.prepare(placements, item.universe, registration),
      sector = placements.prepare(),
      scripts = engine.prepareRestore(saved.engine, (id: string) => {
        const born = item.getObject(id)
        if (born !== undefined) return born
        const pile = currency.getObject(id)
        return pile === undefined ? engine.host.getObject(id) : pile
      }),
      universe = mint({
        registration,
        ownershipUniverse: currency.universe ?? item.universe,
        goldOwnershipUniverse: currency.universe,
      }),
      reference = preserveReferenceCache
        ? references.prepareUniverse(registration.entityRegistry, universe, registration)
        : references.prepareRestore(saved.references, registration.entityRegistry, universe, registration)
    const participants = [
      registration,
      currency.ownership,
      sector,
      item.metadata,
      currency.currency,
      { apply: () => scripts.commit(), rollback: () => scripts.rollback() },
      reference,
    ]
    let applied = 0
    const rollback = () => {
      while (applied) participants[--applied].rollback()
      itemResources.discard()
      goldResources.discard()
    }
    return {
      reference,
      registration,
      item,
      apply() {
        reference.preflight()
        try {
          for (const p of participants) {
            p.apply()
            applied++
          }
        } catch (error) {
          rollback()
          throw error
        }
      },
      rollback,
      publish() {
        registration.publish()
        scripts.flushEffects()
        reference.publish()
        reference.discard()
      },
      discard() {
        scripts.rollback()
        reference.discard()
        itemResources.discard()
        goldResources.discard()
      },
    }
  }
  return {
    manager,
    actor,
    owner,
    map,
    maps,
    ownership,
    transactions,
    births,
    gold,
    initial,
    references,
    engine,
    mint,
    create,
    save,
    restore,
    get lastReference() {
      return lastReference
    },
    close() {
      references.dispose()
      initial.dispose()
      engine.dispose()
      births.clear()
      gold.clear()
      for (const e of [...manager.entities.values()]) manager.removeEntity(e)
    },
  }
}
const row = (f: any, e: any) =>
  f.references.snapshot().rows.find((r: any) => sameHandle(r.handle, f.references.handleFor(e)))

test('a finalized genuine birth is non-executable before common registration and remains current after publication drops its draft', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const born = f.create(),
    entity = born.entity,
    registry = f.manager.entities
  assert.equal(f.references.handleFor(entity), null)
  assert.equal(f.manager.entities.has(entity.id), false)
  born.tx.commit()
  const handle = f.references.handleFor(entity),
    saved = row(f, entity)
  assert.ok(handle)
  assert.equal(f.manager.entities === registry, false, 'one common registration installs the candidate')
  assert.equal(f.references.resolve(handle).entity === entity, true, 'installed exact birth')
  assert.equal(saved.originKind, 'item-birth')
  assert.equal(saved.active, true)
  assert.equal(f.references.lookupCurrent(Buffer.from(saved.rawObjectId, 'hex'), 'Owned').executable, true)
  born.tx.flushEffects()
  assert.equal(f.references.resolve(handle).entity === entity, true, 'published reviewer uses committed lifecycle')
})

test('rewind invalidates active birth handles; replay of the same retained allocation receives a new incarnation and modern ID', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const prebirth = f.save(),
    born = f.create()
  born.tx.commit()
  born.tx.flushEffects()
  const entity = born.entity,
    first = row(f, entity),
    handle = first.handle,
    rewind = f.restore(prebirth)
  rewind.apply()
  rewind.publish()
  assert.equal(f.manager.entities.get(entity.id) === entity, true, 'rewind retains exact future allocation')
  assert.equal(f.references.handleFor(entity), null)
  assert.equal(f.references.isValidHandle(handle), false)
  assert.equal(f.references.resolve(handle), null)
  assert.equal(f.references.lookupCurrent(Buffer.from(first.rawObjectId, 'hex'), 'Owned'), null)
  const inert = f.references.snapshot().rows.find((r: any) => r.memberKey === first.memberKey)
  assert.equal(inert.active, false)
  assert.equal(sameHandle(inert.handle, handle), false)
  const replay = f.create(),
    replayRegistration = replay.candidate.registration,
    replayRegistry = f.manager.entities
  assert.equal(replay.entity === entity, true, 'replay uses genuine retained item')
  assert.equal(replayRegistration.entities.length, 0)
  f.manager.assertStagedRegistration(replayRegistration)
  assert.equal(replayRegistration.entityRegistry === replayRegistry, true, 'genuine unchanged registry capability')
  assert.throws(() => f.manager.assertStagedEntityRegistration(entity, replayRegistration), /genuine/)
  replay.tx.commit()
  replay.tx.flushEffects()
  assert.equal(f.manager.entities === replayRegistry, true, 'retained replay does not replace registry collections')
  const renewed = row(f, entity)
  assert.equal(renewed.incarnation > inert.incarnation, true)
  assert.equal(sameHandle(renewed.handle, handle), false)
  assert.equal(renewed.rawObjectId === first.rawObjectId, false)
  assert.equal(f.references.lookupCurrent(Buffer.from(first.rawObjectId, 'hex'), 'Owned'), null)
  assert.equal(f.references.resolve(renewed.handle).entity === entity, true, 'new activation epoch executes')
  const again = f.restore(prebirth)
  again.apply()
  again.publish()
  assert.equal(f.references.isValidHandle(handle), false)
  assert.equal(f.references.isValidHandle(renewed.handle), false)
  const replayAgain = f.create()
  assert.equal(replayAgain.entity === entity, true, 'second replay retains allocation')
  replayAgain.tx.commit()
  replayAgain.tx.flushEffects()
  const latest = row(f, entity)
  assert.equal(latest.incarnation > renewed.incarnation, true)
  assert.equal(sameHandle(latest.handle, handle), false)
  assert.equal(sameHandle(latest.handle, renewed.handle), false)
  assert.equal(latest.rawObjectId === first.rawObjectId, false)
  assert.equal(latest.rawObjectId === renewed.rawObjectId, false)
  assert.equal(f.references.lookupCurrent(Buffer.from(renewed.rawObjectId, 'hex'), 'Owned'), null)
})

test('older genuine cache aliases survive live activation changes and fresh checkpoints without making stale handles executable', async t => {
  const old = await fixture(),
    fresh = await fixture('5'.repeat(32))
  t.after(() => old.close())
  t.after(() => fresh.close())
  const prebirth = old.save(),
    first = old.create()
  first.tx.commit()
  first.tx.flushEffects()
  const original = row(old, first.entity),
    deactivate = old.restore(prebirth, true)
  deactivate.apply()
  deactivate.publish()
  assert.equal(old.references.isValidHandle(original.handle), false)
  assert.equal(Buffer.from(old.references.currentObjectId(original.handle)).toString('hex'), original.rawObjectId)
  const replay = old.create()
  replay.tx.commit()
  replay.tx.flushEffects()
  const current = row(old, replay.entity)
  assert.equal(current.incarnation > original.incarnation, true)
  assert.equal(sameHandle(current.handle, original.handle), false)
  const saved = old.save()
  assert.equal(
    saved.references.cacheInsertions.some(
      (entry: any) => entry.key === original.key && entry.incarnation === original.incarnation,
    ),
    true,
  )
  const load = fresh.restore(saved)
  load.apply()
  load.publish()
  assert.equal(fresh.references.isValidHandle(original.handle), false)
  assert.equal(fresh.references.resolve(original.handle), null)
  assert.equal(Buffer.from(fresh.references.currentObjectId(original.handle)).toString('hex'), original.rawObjectId)
  assert.equal(fresh.references.lookupCurrent(Buffer.from(original.rawObjectId, 'hex'), 'Owned'), null)
  assert.equal(fresh.references.resolve(current.handle)?.entity.id, replay.entity.id)
  assert.equal(fresh.references.lookupCurrent(Buffer.from(current.rawObjectId, 'hex'), 'Owned').executable, true)
})

test('fresh restore preserves inactive history as inert metadata then gives a real replay a fresh lifetime', async t => {
  const old = await fixture(),
    fresh = await fixture('5'.repeat(32))
  t.after(() => old.close())
  t.after(() => fresh.close())
  const prebirth = old.save(),
    born = old.create()
  born.tx.commit()
  born.tx.flushEffects()
  const oldActive = row(old, born.entity)
  const rewind = old.restore(prebirth)
  rewind.apply()
  rewind.publish()
  const saved = old.save(),
    history = saved.references.rows.find((r: any) => r.originKind === 'item-birth')
  const restored = fresh.restore(saved)
  restored.apply()
  restored.publish()
  assert.equal(
    fresh.manager.entities.has(born.entity.id),
    false,
    'absent inactive future is not fabricated in fresh ECS',
  )
  assert.equal(fresh.references.isValidHandle(history.handle), false)
  assert.equal(fresh.references.lookupCurrent(Buffer.from(history.rawObjectId, 'hex'), 'Owned'), null)
  assert.equal(
    fresh.references.snapshot().rows.some((r: any) => r.key === history.key && !r.active),
    true,
  )
  const older = fresh.restore(prebirth)
  older.apply()
  older.publish()
  const carried = fresh.references.snapshot().rows.find((r: any) => r.key === history.key)
  assert.ok(carried)
  assert.equal(carried.active, false)
  assert.equal(carried.incarnation > history.incarnation, true)
  assert.equal(fresh.manager.entities.has(born.entity.id), false, 'older restore keeps allocation-free history inert')
  const replay = fresh.create()
  replay.tx.commit()
  replay.tx.flushEffects()
  const current = row(fresh, replay.entity)
  assert.equal(current.incarnation > carried.incarnation, true)
  assert.equal(sameHandle(current.handle, history.handle), false)
  assert.equal(sameHandle(current.handle, carried.handle), false)
  assert.equal(current.rawObjectId === oldActive.rawObjectId, false)
})

test('failed lifecycle publication and restore rollback never revive stale candidates or lose the active allocation baseline', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const prebirth = f.save(),
    failed = f.create(true)
  assert.throws(() => failed.tx.commit(), /owned late birth fault/)
  assert.equal(f.references.snapshot().rows.length, prebirth.references.rows.length)
  assert.equal(f.references.handleFor(failed.entity), null)
  const born = f.create()
  born.tx.commit()
  born.tx.flushEffects()
  const before = row(f, born.entity),
    candidate = f.restore(prebirth)
  candidate.apply()
  assert.equal(f.references.isValidHandle(before.handle), false)
  candidate.reference.preflightRollback()
  candidate.rollback()
  assert.equal(sameHandle(f.references.handleFor(born.entity), before.handle), true)
  assert.equal(
    f.references.resolve(before.handle).entity === born.entity,
    true,
    'rollback restores reviewed live birth',
  )
  candidate.discard()
  assert.throws(() => candidate.reference.apply(), /expired|superseded/)
})

test('modern generation exhaustion rejects a new birth before publication instead of wrapping an execution handle', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const saved = structuredClone(f.save())
  saved.references.pool.nextGeneration = 0x7fffff
  const exhausted = f.restore(saved)
  exhausted.apply()
  exhausted.publish()
  const before = f.references.snapshot(),
    registry = f.manager.entities
  assert.throws(() => f.create(), /generation domain exhausted/)
  assert.equal(f.manager.entities === registry, true, 'failed preparation preserves Manager registry')
  assert.equal(f.references.snapshot().rows.length, before.rows.length)
  assert.equal(f.references.snapshot().nextIncarnation, before.nextIncarnation)
  assert.equal(f.manager.entities.has('authority:item:1'), false)
})

test('genuine staged birth candidate rows remain non-executable until common registration and expire after publication', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const born = f.create(),
    reference = f.lastReference,
    cap = reference.allocations,
    registry = born.candidate.entityRegistry,
    rows = api.readAuthorityRuntimeReferenceCandidate(cap, f.references, f.manager, registry),
    candidate = rows.find((value: any) => value.actor === born.entity)
  assert.ok(candidate)
  assert.equal(candidate.row.originKind, 'item-birth')
  assert.equal(candidate.row.active, true)
  assert.equal(f.manager.entities.has(born.entity.id), false)
  assert.equal(f.references.resolve(candidate.row.handle), null)
  assert.throws(
    () => api.readAuthorityRuntimeReferenceCandidate({ ...cap }, f.references, f.manager, registry),
    /unminted/,
  )
  assert.throws(
    () => api.readAuthorityRuntimeReferenceCandidate(cap, f.references, f.manager, new Map(registry)),
    /foreign/,
  )
  born.tx.commit()
  const installed = api
    .readAuthorityRuntimeReferenceCandidate(cap, f.references, f.manager, registry, 'installed')
    .find((value: any) => value.row.key === candidate.row.key)
  assert.equal(installed.actor === born.entity, true)
  assert.equal(f.manager.captureEntityAllocation(born.entity).isCurrent(), true)
  assert.equal(f.references.resolve(candidate.row.handle).entity === born.entity, true)
  born.tx.flushEffects()
  assert.throws(
    () => api.readAuthorityRuntimeReferenceCandidate(cap, f.references, f.manager, registry, 'installed'),
    /expired/,
  )
  assert.equal(f.references.resolve(candidate.row.handle).entity === born.entity, true)
})

test('a genuine newborn notification is captured only from its installed common registration and expires at publication', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const born = f.create(),
    reference = f.lastReference,
    registry = born.candidate.entityRegistry,
    candidate = api
      .readAuthorityRuntimeReferenceCandidate(reference.allocations, f.references, f.manager, registry)
      .find((row: any) => row.actor === born.entity),
    previous = Buffer.alloc(40, 0x4d)
  assert.ok(candidate)
  assert.equal(f.manager.entities.has(born.entity.id), false)
  assert.throws(() => reference.capture(candidate.row.handle, previous), /not installed/)
  born.tx.commit()
  const revision = f.references.allocationRevision(),
    saved = reference.capture(candidate.row.handle, previous)
  assert.equal(f.manager.captureEntityAllocation(born.entity).isCurrent(), true)
  assert.equal(
    f.references.resolve(saved.currentHandle).entity === born.entity,
    true,
    'capture binds the genuine newborn allocation',
  )
  assert.equal(saved.saved.rawObjectId, candidate.row.currentObjectId)
  assert.deepEqual(saved.saved.location, { low: 0, high: 0 })
  assert.equal(saved.saved.mapId, 1)
  assert.equal(saved.saved.reservedTail, '4d4d4d4d')
  assert.deepEqual([born.entity.base.location.x, born.entity.base.location.y], [12, 13])
  assert.equal(f.references.allocationRevision() === revision, true)
  assert.equal(reference.recapture(saved).saved.rawObjectId, saved.saved.rawObjectId)
  born.tx.flushEffects()
  assert.throws(() => reference.capture(candidate.row.handle, previous), /expired/)
  assert.throws(() => reference.recapture(saved), /expired/)
  assert.equal(
    f.references.resolve(saved.currentHandle).entity === born.entity,
    true,
    'terminal capture authority does not retire its live object',
  )
})

export type OwnedRuntimeReferenceBirthTests = never

test('fresh population recipes retain both dynamic lineage reads when a real birth host returns stale active data then clears', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const born = f.create()
  born.tx.commit()
  born.tx.flushEffects()
  const rows = f.references.snapshot().rows,
    expected = [...f.manager.entities.values()].map((actor: any) => {
      const h = f.references.handleFor(actor),
        r = rows.find((value: any) => sameHandle(value.handle, h))
      assert.ok(r?.active)
      return { actor, key: r.key, incarnation: r.incarnation }
    }),
    recipe = f.references.createPopulationReview(expected),
    actual = api.AuthorityItemBirths.prototype.sourceMember,
    descriptor = Object.getOwnPropertyDescriptor(f.births, 'sourceMember'),
    oldHandle = Object.getOwnPropertyDescriptor(f.references, 'handleFor'),
    oldRow = Object.getOwnPropertyDescriptor(f.references, 'allocationRow')
  let calls = 0
  Object.defineProperty(f.references, 'handleFor', {
    configurable: true,
    value() {
      throw Error('own handle shadow')
    },
  })
  Object.defineProperty(f.references, 'allocationRow', {
    configurable: true,
    value() {
      throw Error('own allocation shadow')
    },
  })
  Object.defineProperty(f.births, 'sourceMember', {
    configurable: true,
    value: function (actor: any, universe: any) {
      if (actor !== born.entity) return actual.call(this, actor, universe)
      calls++
      const member = actual.call(this, actor, universe)
      if (!member) return null
      // A genuine retained host is disposed only AFTER obtaining its active data.
      // The explicitly owned late-return hook isolates the second true read.
      if (calls === 2) {
        this.clear()
        return { ...member, assertCurrent() {} }
      }
      return { ...member, assertCurrent() {} }
    },
  })
  try {
    assert.throws(
      () => f.references.assertPopulationReview(recipe),
      /lineage capability|dynamic population allocation expired|activation or lineage/,
    )
    assert.equal(
      calls,
      3,
      'one fresh Universe review plus both original dynamic handle/allocation reviews run despite own shadows',
    )
  } finally {
    if (descriptor) Object.defineProperty(f.births, 'sourceMember', descriptor)
    else delete f.births.sourceMember
    if (oldHandle) Object.defineProperty(f.references, 'handleFor', oldHandle)
    else delete f.references.handleFor
    if (oldRow) Object.defineProperty(f.references, 'allocationRow', oldRow)
    else delete f.references.allocationRow
  }
})
