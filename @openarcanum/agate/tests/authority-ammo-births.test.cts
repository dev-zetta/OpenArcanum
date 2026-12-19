// SPDX-License-Identifier: GPL-3.0-or-later
// Real byte-backed four-PRO catalog, real pooled Manager/Ownership/coordinator.
// The map/PC below are independently authored test owners, not retail actors.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Draft = import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
const enabled = process.env.OPENARCANUM_TEST_AMMO_BIRTH_CONTENT === '1',
  root = path.resolve(__dirname, '../../..')
const packagePath = path.join(
  root,
  'local-tmp/scratch/ammo-birth-source-materializer-timing-attempt1/successor2-authenticated-loose-prototypes/actual-package2',
)
const terrainBase = path.join(root, 'local-data/workshops/source-gold-ground-attempt3/data')
let api: any, catalog: any
before(async () => {
  if (!enabled) return
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: `
    export * from './server/authority/OriginalAmmoBirthContent';
    export * from './server/authority/OriginalInventoryRecipePrototypes';
    export * from './server/authority/AuthorityItemBirths';
    export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths';
    export {default as AuthorityItemTransactions,readAuthorityItemFinalCandidate} from './server/authority/AuthorityItemTransactions';
    export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as Manager} from './shared/entity/Manager';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';`,
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'real-ammo-normal-birth-tests.ts',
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
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
  const document = JSON.parse(fs.readFileSync(path.join(packagePath, 'rules/OriginalAmmoBirths.json'), 'utf8'))
  const source = (name: string) => {
    const local = path.join(packagePath, name)
    return fs.existsSync(local) ? local : path.join(terrainBase, name)
  }
  catalog = await api.loadOriginalAmmoBirthContent(document, {
    async readBytes(name: string) {
      return fs.readFileSync(source(name))
    },
    async readJson(name: string) {
      return JSON.parse(fs.readFileSync(source(name), 'utf8'))
    },
  })
  assert.equal(catalog.templates.length, 4)
  assert.deepEqual(
    catalog.templates.map((t: any) => [t.basicPrototypeId, t.prototypeId, t.ammoType, t.sourceRaw.Ammo.quantity]),
    [
      [7038, 7058, 0, 10],
      [7039, 7059, 1, 10],
      [7040, 7060, 2, 10],
      [7041, 7061, 3, 10],
    ],
  )
})
async function fixture() {
  const sector = catalog.terrain.sectors[0],
    point: [number, number] = [sector.sector.y * 64 + 12, sector.sector.x * 64 + 13],
    mapId = sector.mapId
  catalog.terrain.terrainAt(mapId, point)
  const pcRaw = {
    Base: { type: 'Pc', prototype: 16086, location: point, offset: [0, 0], flags: [] },
    Critter: {
      inventory: [],
      inventoryIndex: 0,
      inventorySource: 0,
      goldId: null,
      arrowsId: null,
      bulletsId: null,
      powerCellsId: null,
      fuelId: null,
      flags: [],
    },
  }
  const documents = new Map<string, unknown>(catalog.templates.map((t: any) => [String(t.prototypeId), t.sourceRaw]))
  documents.set('16086', pcRaw)
  const events = new EventEmitter(),
    notifications: string[] = [],
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(documents.get(id))
        },
      },
    })
  for (const id of documents.keys()) await manager.loadPrototype(id, id)
  const prototypeReceipt = api.initializeOriginalBirthPrototypes(manager, { ammo: catalog })
  assert.equal(prototypeReceipt.ammoContentIdentity, catalog.identity)
  prototypeReceipt.assertCurrent()
  const tiles = new Map<string, any>(),
    sectors = new Map<string, any>()
  const map: any = {
    id: mapId,
    width: Math.ceil(point[0] / 64) + 2,
    height: Math.ceil(point[1] / 64) + 2,
    entityManager: manager,
    world: { events },
    isTileBlocked: () => false,
    getTile(x: number, y: number) {
      if (x < 0 || y < 0 || x >= this.width * 64 || y >= this.height * 64) return undefined
      const key = x + ',' + y
      if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
      return tiles.get(key)
    },
    getSectorFromLocation(location: any) {
      const key = (location.x >> 6) + ',' + (location.y >> 6)
      if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
      return sectors.get(key)
    },
  }
  const actor = await manager.newEntity('0', {
    Base: { prototype: 16086 },
    Critter: {
      inventory: [],
      inventoryIndex: 0,
      inventorySource: 0,
      goldId: null,
      arrowsId: null,
      bulletsId: null,
      powerCellsId: null,
      fuelId: null,
    },
  })
  actor.sourcePath = 'owned-pc'
  actor.map = map
  map.getTile(point[0], point[1]).Pc = { [actor.id]: actor }
  map.getSectorFromLocation(actor.base.location).entities.set(actor.id, actor)
  const ownership = new api.InventoryOwnership(map, actor, { getCarryCapacity: () => 1000000 }),
    transactions = new api.AuthorityItemTransactions(ownership, manager)
  assert.equal(ownership.invalidBaseline, false)
  const births = new api.AuthorityItemBirths({
    ownership,
    factory: manager,
    catalog: null,
    ammoCatalog: catalog,
    transactions,
    terrainAt: (id: string, location: [number, number]) => catalog.terrain.terrainAt(id, location),
  })
  ownership.bindIdentificationProfile((entity: any) => births.sourceMember(entity)?.template.sourceFlags ?? null)
  ownership.bindOriginalItemGrid(
    (entity: any) => births.sourceMember(entity)?.template.sourceRaw.Item.invLocation ?? null,
    () => {},
  )
  ownership.bindNativeItemProfile((entity: any) => births.reviewItem(entity))
  let final: any, actualDraft: Draft | undefined
  const definition = {
    id: 'ammo-birth:random',
    name: 'Ammo birth rollback RNG',
    realm: 'server',
    entryPoints: {
      0(ctx: any) {
        ctx.shared.variable(1).value = ctx.game.random(1, 100)
      },
    },
  }
  const engine = new api.ScriptEngine({
    seed: 123,
    randomProfile: 'original-lcg15-v1',
    resolver: {
      contentIdentity: 'real-ammo-birth-catalog-test-v1',
      resolve: (id: string) => (id === definition.id ? definition : undefined),
    },
    host: {
      getObject(id: string, draft?: Draft) {
        if (id === '0' || id === 'owned-pc') return { id, type: 'Pc' }
        if (births.isActive(id, draft) === false) return null
        const view = ownership.itemView(id, draft)
        return view
          ? { id, type: view.entity.base.type, prototype: view.entity.base.prototype, location: view.location }
          : null
      },
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      finalizeDraft(draft: Draft) {
        transactions.finalizeDraft(draft)
        ownership.finalizeDraft(draft)
        final = transactions.finalCandidate(draft)
      },
    },
  })
  transactions.bindScriptEngine(engine)
  for (const kind of [api.Manager.COMPONENT_ADDED, api.Manager.ENTITY_CREATED, api.Manager.ENTITY_REMOVE])
    manager.messenger.listenTo(kind, () => notifications.push(kind))
  const save = () => ({
      births: births.checkpoint(),
      ownership: ownership.checkpointStates(),
      script: engine.snapshot(),
    }),
    pools = () =>
      Object.fromEntries(Object.entries(manager.poolStats()).map(([name, v]: [string, any]) => [name, v.used]))
  const prepare = (action: (draft: Draft) => void, fault = false) =>
    engine.prepareDraft((draft: Draft) => {
      actualDraft = draft
      action(draft)
      if (fault)
        draft.enlist({
          apply() {
            throw new Error('last Ammo birth apply fault')
          },
          rollback() {},
        })
    })
  return {
    manager,
    map,
    mapId,
    point,
    actor,
    ownership,
    transactions,
    births,
    engine,
    notifications,
    prototypeReceipt,
    save,
    pools,
    prepare,
    get draft() {
      return actualDraft!
    },
    get registration() {
      return api.readAuthorityItemFinalCandidate(final, transactions).registration
    },
  }
}

test('real four-type normal Ammo births capture construction quantities before ItemView and common registration', {
  skip: !enabled,
}, async () => {
  const f = await fixture(),
    before = f.save(),
    registry = f.manager.entities,
    rows: any[] = []
  const tx = f.prepare(draft => {
    for (const [index, template] of catalog.templates.entries()) {
      const amount = 37 + index,
        id = f.births.createAmmo(template.basicPrototypeId, amount, f.mapId, f.point, draft),
        pending = f.births.pendingAmmoBirth(id, draft),
        view = f.ownership.itemView(id, draft)
      assert.strictEqual(view.entity, pending.entity)
      assert.equal(view.entity.ammo.quantity, amount)
      assert.equal(view.entity.ammo.type, index)
      assert.equal(f.manager.entities.has(id), false)
      const proof = api.readPendingOriginalAmmoItemBirthMember(
        pending.member,
        f.births,
        f.ownership,
        pending.entity,
        draft,
      )
      assert.equal(proof.phase, 'pending')
      assert.equal(proof.constructionQuantity, amount)
      assert.equal(proof.sourceRaw.Ammo.quantity, amount)
      assert.equal(proof.declaration.ammoQuantity, amount)
      assert.equal(proof.template.sourceRaw.Ammo.quantity, 10)
      assert.ok(Object.isFrozen(proof.sourceRaw) && Object.isFrozen(proof.sourceRaw.Ammo))
      rows.push({ ...pending, id, amount })
    }
  })
  assert.strictEqual(f.manager.entities, registry)
  assert.deepEqual(f.save(), before)
  assert.equal(f.notifications.length, 0)
  const registration = f.registration
  for (const row of rows) {
    assert.throws(
      () => api.readPendingOriginalAmmoItemBirthMember(row.member, f.births, f.ownership, row.entity, f.draft),
      /pending|superseded/i,
    )
    const proof = api.readOriginalAmmoItemBirthMember(row.member, f.births, f.ownership, row.entity, registration)
    assert.equal(proof.phase, 'prepared')
    assert.equal(proof.sourceRaw.Ammo.quantity, row.amount)
  }
  tx.commit()
  assert.equal(f.manager.entities.size, 5)
  for (const row of rows) {
    assert.strictEqual(f.manager.entities.get(row.id), row.entity)
    assert.equal(row.entity.ammo.quantity, row.amount)
    assert.equal(f.births.reviewItem(row.entity), true)
    const member = f.births.sourceMember(row.entity),
      history = f.births.sourceHistory(row.id),
      reading = api.readOriginalItemBirthHistory(history, f.ownership)
    assert.equal(member.constructionRaw.Ammo.quantity, row.amount)
    assert.strictEqual(reading.constructionRaw, member.constructionRaw)
    assert.equal(reading.declaration.ammoQuantity, row.amount)
  }
  assert.equal(f.notifications.length, 0)
  tx.flushEffects()
  assert.equal(f.notifications.filter(x => x === api.Manager.ENTITY_CREATED).length, 4)
  assert.deepEqual(
    catalog.templates.map((t: any) => t.sourceRaw.Ammo.quantity),
    [10, 10, 10, 10],
  )
  f.prototypeReceipt.assertCurrent()
})

test('normal Ammo construction receipts reject copied foreign draft and equal-registry substitutes', {
  skip: !enabled,
}, async () => {
  const f = await fixture(),
    baseline = f.save()
  let pending: any
  const tx = f.prepare(draft => {
    const id = f.births.createAmmo(7038, 37, f.mapId, f.point, draft)
    pending = f.births.pendingAmmoBirth(id, draft)
    assert.throws(
      () =>
        api.readPendingOriginalAmmoItemBirthMember({ ...pending.member }, f.births, f.ownership, pending.entity, draft),
      /pending|unreviewed/i,
    )
    assert.throws(
      () =>
        api.readPendingOriginalAmmoItemBirthMember(pending.member, f.births, f.ownership, pending.entity, { ...draft }),
      /pending|unreviewed/i,
    )
    assert.throws(
      () => api.readPendingOriginalAmmoItemBirthMember(pending.member, f.births, f.ownership, f.actor, draft),
      /pending|unreviewed/i,
    )
  })
  const registration = f.registration
  assert.throws(
    () =>
      api.readOriginalAmmoItemBirthMember({ ...pending.member }, f.births, f.ownership, pending.entity, registration),
    /registration|unreviewed/i,
  )
  assert.throws(
    () =>
      api.readOriginalAmmoItemBirthMember(pending.member, f.births, f.ownership, pending.entity, { ...registration }),
    /registration|unreviewed/i,
  )
  assert.throws(
    () =>
      api.readOriginalAmmoItemBirthMember(pending.member, f.births, f.ownership, pending.entity, {
        ...registration,
        entityRegistry: new Map(registration.entityRegistry),
      }),
    /registration|unreviewed/i,
  )
  assert.equal(
    api.readOriginalAmmoItemBirthMember(pending.member, f.births, f.ownership, pending.entity, registration)
      .constructionQuantity,
    37,
  )
  tx.rollback()
  assert.deepEqual(f.save(), baseline)
  assert.throws(
    () => api.readOriginalAmmoItemBirthMember(pending.member, f.births, f.ownership, pending.entity, registration),
    /revoked|superseded|unreviewed|allocation/i,
  )
})

test('late common Ammo birth failure restores registry ownership allocator pools and RNG then retries quantity37', {
  skip: !enabled,
}, async () => {
  const f = await fixture(),
    before = f.save(),
    registry = f.manager.entities,
    items = f.ownership.items,
    pools = f.pools()
  let rejected: any, oldReceipt: any
  const failed = f.prepare(draft => {
      const id = f.births.createAmmo(7038, 37, f.mapId, f.point, draft)
      const pending = f.births.pendingAmmoBirth(id, draft)
      rejected = pending.entity
      oldReceipt = pending.member
      draft.invoke({ scriptId: 'ammo-birth:random' })
    }, true),
    registration = f.registration
  assert.throws(() => failed.commit(), /last Ammo birth apply fault/)
  assert.strictEqual(f.manager.entities, registry)
  assert.strictEqual(f.ownership.items, items)
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.pools(), pools)
  assert.equal(f.notifications.length, 0)
  assert.equal(f.births.reviewItem(rejected), false)
  assert.throws(
    () => api.readOriginalAmmoItemBirthMember(oldReceipt, f.births, f.ownership, rejected, registration),
    /revoked|superseded|unreviewed|allocation/i,
  )
  let retry: any
  const prepared = f.prepare(draft => {
    const id = f.births.createAmmo(7038, 37, f.mapId, f.point, draft)
    assert.equal(id, 'authority:item:1')
    retry = f.births.pendingAmmoBirth(id, draft)
    assert.equal(f.ownership.itemView(id, draft).entity.ammo.quantity, 37)
  })
  prepared.commit()
  assert.equal(f.births.reviewItem(retry.entity), true)
  assert.equal(retry.entity.ammo.quantity, 37)
  assert.equal(f.births.checkpoint().births[0].ammoQuantity, 37)
  assert.throws(
    () => api.readOriginalAmmoItemBirthMember(oldReceipt, f.births, f.ownership, rejected, registration),
    /revoked|superseded|unreviewed|allocation/i,
  )
})

test('mixed-catalog Source members require the genuine minted owner entity and pending partition instead of a callback or hash', {
  skip: !enabled,
}, async () => {
  const f = await fixture(),
    foreign = await fixture(),
    baseline = f.save()
  let member: any, entity: any
  assert.notEqual(
    baseline.births.contentIdentity,
    catalog.identity,
    'case reaches the actual combined catalog identity branch',
  )
  const tx = f.prepare(draft => {
    const id = f.births.createAmmo(7038, 37, f.mapId, f.point, draft)
    entity = f.ownership.itemView(id, draft).entity
    member = f.births.sourceMember(entity)
    const proof = api.readOriginalItemBirthSourceMember(member, f.ownership, entity)
    assert.equal(proof.contentIdentity, baseline.births.contentIdentity)
    assert.strictEqual(proof.declaration, member.declaration)
    assert.strictEqual(proof.template, catalog.templates[0])
    assert.equal(proof.active, true)
    assert.strictEqual(proof.constructionRaw, member.constructionRaw)
    assert.equal(proof.constructionRaw.Ammo.quantity, 37)
    assert.equal(proof.template.sourceRaw.Ammo.quantity, 10)
    assert.throws(
      () => api.readOriginalItemBirthSourceMember({ ...member }, f.ownership, entity),
      /genuine|Source member/i,
    )
    assert.throws(
      () =>
        api.readOriginalItemBirthSourceMember(
          { ...member, contentIdentity: proof.contentIdentity },
          f.ownership,
          entity,
        ),
      /genuine|Source member/i,
    )
    assert.throws(() => api.readOriginalItemBirthSourceMember(member, foreign.ownership, entity), /genuine|Ownership/i)
    assert.throws(() => api.readOriginalItemBirthSourceMember(member, f.ownership, f.actor), /genuine|entity/i)
    let traps = 0
    const proxy = new Proxy(member, {
      get(target, key, receiver) {
        traps++
        return Reflect.get(target, key, receiver)
      },
      getPrototypeOf(target) {
        traps++
        return Reflect.getPrototypeOf(target)
      },
      getOwnPropertyDescriptor(target, key) {
        traps++
        return Reflect.getOwnPropertyDescriptor(target, key)
      },
    })
    assert.throws(() => api.readOriginalItemBirthSourceMember(proxy, f.ownership, entity), /genuine|Source member/i)
    assert.equal(traps, 0)
  })
  // A sealed metadata reading is still only Source identity; operations need
  // their actual Script draft and the independently checked final registration.
  assert.equal(
    api.readOriginalItemBirthSourceMember(member, f.ownership, entity).contentIdentity,
    baseline.births.contentIdentity,
  )
  tx.commit()
  const live = f.births.sourceMember(entity)
  assert.equal(api.readOriginalItemBirthSourceMember(live, f.ownership, entity).constructionRaw.Ammo.quantity, 37)
  tx.rollback()
  assert.deepEqual(f.save(), baseline)
  assert.throws(
    () => api.readOriginalItemBirthSourceMember(member, f.ownership, entity),
    /expired|changed|revoked|superseded/i,
  )
  assert.throws(
    () => api.readOriginalItemBirthSourceMember(live, f.ownership, entity),
    /expired|changed|revoked|superseded/i,
  )
})

test('normal Ammo metadata lifetime survives draft revocation without restoring native operation authority and expires on rollback', {
  skip: !enabled,
}, async () => {
  const f = await fixture(),
    baseline = f.save(),
    registry = f.manager.entities
  let pending: any, actual: Draft | undefined
  const tx = f.prepare(draft => {
    actual = draft
    const id = f.births.createAmmo(7038, 37, f.mapId, f.point, draft)
    pending = f.births.pendingAmmoBirth(id, draft)
    assert.equal(f.engine.assertDraft(draft), undefined)
    assert.equal(
      api.readOriginalAmmoPendingMetadata(pending.member, f.births, f.ownership, pending.entity, draft),
      undefined,
    )
    assert.equal(
      api.readPendingOriginalAmmoItemBirthMember(pending.member, f.births, f.ownership, pending.entity, draft)
        .constructionQuantity,
      37,
    )
  })
  assert.equal(actual === f.draft, true)
  assert.equal(f.manager.entities === registry, true)
  assert.equal(f.manager.entities.has(pending.entity.id), false)
  assert.deepEqual(f.save(), baseline)
  // buildPrepared revoked the actual SDK draft before finalization/seal. The
  // exact metadata receipt remains valid for contributor structural checks.
  assert.throws(() => f.engine.assertDraft(actual), /active|draft|revoked|transaction/i)
  assert.equal(
    api.readOriginalAmmoPendingMetadata(pending.member, f.births, f.ownership, pending.entity, actual),
    undefined,
  )
  assert.throws(
    () => api.readOriginalAmmoPendingMetadata({ ...pending.member }, f.births, f.ownership, pending.entity, actual),
    /pending|metadata|foreign/i,
  )
  assert.throws(
    () => api.readOriginalAmmoPendingMetadata(pending.member, f.births, f.ownership, f.actor, actual),
    /pending|metadata|foreign/i,
  )
  assert.throws(
    () => api.readOriginalAmmoPendingMetadata(pending.member, f.births, f.ownership, pending.entity, { ...actual }),
    /pending|metadata|foreign/i,
  )
  assert.throws(() => f.births.createAmmo(7038, 1, f.mapId, f.point, actual), /active|draft|revoked|transaction/i)
  assert.equal(f.manager.entities === registry, true)
  assert.deepEqual(f.save(), baseline)
  tx.rollback()
  assert.equal(f.manager.entities === registry, true)
  assert.deepEqual(f.save(), baseline)
  assert.throws(
    () => api.readOriginalAmmoPendingMetadata(pending.member, f.births, f.ownership, pending.entity, actual),
    /revoked|expired|pending|metadata|allocation|superseded|discard/i,
  )
})
