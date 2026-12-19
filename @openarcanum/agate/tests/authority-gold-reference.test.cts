// SPDX-License-Identifier: GPL-3.0-or-later
// Real Manager allocations, common sealed item drafts and currency restores.
// No raw handle, string ID, or copied universe can mint a born-Gold member.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const { originalItemBirthTerrainFixture } =
  require('./fixtures/original-item-birth-terrain.cts') as import('./fixtures/original-item-birth-terrain.cts').OwnedOriginalItemBirthTerrainFixtures
const MAP = 'owned-gold',
  PC = '16086.json',
  BORN = 'authority:gold:1'
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const built = await build({
    stdin: {
      contents: `export {default as AuthorityGold} from './server/authority/AuthorityGold';
    export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export {captureOriginalItemBirthTerrain} from './server/authority/OriginalItemBirthTerrain';
    export {default as Manager} from './shared/entity/Manager';
    export {default as Entity} from './shared/entity/Entity';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-gold-reference.ts',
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
  compiled.filename = __filename
  compiled.paths = module.paths
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
function cleanup(cell: { current: { gold: any; manager: any } | null }) {
  return () => {
    const current = cell.current
    cell.current = null
    if (!current) return
    current.gold?.clear()
    for (const entity of [...current.manager.entities.values()] as any[]) current.manager.removeEntity(entity)
  }
}
async function fixture(
  t: import('node:test').TestContext,
  options: { original?: boolean; empty?: boolean; fixed?: boolean } = {},
) {
  const documents: Record<string, any> = {
    '9076': {
      Base: { type: 'Gold', prototype: 9076, location: [5, 5], offset: [0, 0], flags: ['Flat', 'NoBlock'] },
      Item: { parent: null, invLocation: 0, weight: 0, worth: 1, magicWeightAdj: 0, magicTechComplexity: 0, flags: [] },
      Gold: { quantity: 1, flags: [] },
      Spell: { flags: [] },
    },
    '16086': {
      Base: { type: 'Pc', prototype: 16086, location: [5, 5], offset: [0, 0], flags: [] },
      Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] },
    },
    '900001': { Base: { type: 'Scenery', prototype: 900001, location: [6, 5], offset: [0, 0], flags: [] } },
  }
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(documents[id])
        },
      },
    })
  const cell = { current: { manager, gold: null } as { manager: any; gold: any } | null },
    dispose = cleanup(cell)
  t.after(dispose)
  for (const id of Object.keys(documents)) await manager.loadPrototype(id, id)
  const tiles = new Map<string, any>(),
    sectors = new Map<string, any>()
  const map: any = {
    id: MAP,
    width: 4,
    height: 4,
    entityManager: manager,
    world: { events },
    getTile(x: number, y: number) {
      if (x < 0 || y < 0 || x >= 256 || y >= 256) return undefined
      const key = x + ',' + y
      if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
      return tiles.get(key)
    },
    getSectorFromLocation(point: any) {
      const key = (point.x >> 6) + ',' + (point.y >> 6)
      if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
      return sectors.get(key)
    },
    isTileBlocked() {
      return false
    },
  }
  const register = (entity: any, source: string) => {
    entity.sourcePath = source
    entity.map = map
    const tile = map.getTile(entity.base.location.x, entity.base.location.y)
    ;(tile[entity.base.type] ||= {})[entity.id] = entity
    map.getSectorFromLocation(entity.base.location).entities.set(entity.id, entity)
    return entity
  }
  const player = register(
    await manager.newEntity('0', {
      Base: { prototype: 16086 },
      Critter: {
        inventory: options.fixed ? [{ id: 'fixed-gold', slot: 0 }] : [],
        inventoryIndex: options.fixed ? 1 : 0,
        inventorySource: 0,
        goldId: options.fixed ? 'fixed-gold' : null,
      },
    }),
    PC,
  )
  const fixed = options.fixed
    ? register(
        await manager.newEntity('fixed-gold', {
          Base: { prototype: 9076, flags: ['Flat', 'NoBlock', 'Inventory'] },
          Item: { parent: PC, invLocation: 0 },
          Gold: { quantity: 2 },
        }),
        'fixed-gold',
      )
    : null
  const ownership = new api.InventoryOwnership(map, player, { getCarryCapacity: () => 1 }),
    terrain = originalItemBirthTerrainFixture(api, 2)
  const template = { basicPrototypeId: 9056, prototypeId: 9076, raw: { Base: { prototype: 9076 } } }
  let lifecycle: any
  const gold = new api.AuthorityGold({
    ownership,
    factory: manager,
    existingIds: fixed ? ['fixed-gold'] : [],
    recipientIds: [PC],
    cacheOwnerIds: [PC],
    template,
    insertionProfile: options.original ? 'original-grid-v1' : 'owned-single-cell-v1',
    ...(options.original
      ? {
          originalGrid: {
            insertionHost() {
              throw Error('No insertion in source ground restore fixture')
            },
            validateOwnership(snapshot: any) {
              assert.equal(
                snapshot.owners.every((row: any) => row.items.length === 0),
                true,
              )
            },
            stageNpcCheckWield() {
              throw Error('No NPC in source ground restore fixture')
            },
          },
          terrainAt: (mapId: string, point: [number, number]) => terrain.terrainAt(mapId, point),
        }
      : {}),
    lifecycle: () => lifecycle,
    invokeHook: () => true,
  })
  cell.current!.gold = gold
  lifecycle = new api.AuthorityItemLifecycle({
    ownership,
    reviewItem: (entity: any) => gold.reviewGold(entity),
    invokeHook: () => true,
    stageNpcCheckWield() {},
  })
  const engine = new api.ScriptEngine({
    resolver: {
      contentIdentity: 'owned-gold-reference',
      resolve() {
        return undefined
      },
    },
    host: {
      getObject(id: string, draft?: any) {
        const view = ownership.itemView(id, draft),
          entity = view?.entity ?? (id === '0' ? player : undefined)
        return entity
          ? {
              id,
              type: entity.base.type,
              prototype: entity.base.prototype,
              location: view?.location ?? [entity.base.location.x, entity.base.location.y],
            }
          : null
      },
      items: lifecycle,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
      finalizeDraft(draft: any) {
        gold.finalizeDraft(draft)
        ownership.finalizeDraft(draft)
      },
    },
  })
  const save = () => ({ gold: gold.checkpoint(), ownership: ownership.checkpointStates() })
  const prepare = (saved: any) => {
    const sectors = new api.AuthoritySectorPlacement(),
      candidate = gold.stageRestore(saved.gold, saved.ownership).prepare(sectors)
    return {
      candidate,
      sector: sectors.prepare(),
      registry: candidate.registration.entityRegistry ?? manager.entities,
      entity: candidate.universe.retained.get(BORN)?.entity,
    }
  }
  const apply = (prepared: ReturnType<typeof prepare>, publish = true) => {
    const { candidate, sector } = prepared
    candidate.registration.apply()
    candidate.ownership.apply()
    sector.apply()
    candidate.currency.apply()
    gold.validateCurrent()
    if (publish) candidate.registration.publish()
  }
  const rollback = (prepared: ReturnType<typeof prepare>) => {
    prepared.candidate.currency.rollback()
    prepared.sector.rollback()
    prepared.candidate.ownership.rollback()
    prepared.candidate.registration.rollback()
  }
  const initial = save(),
    active = structuredClone(initial)
  if (!fixed) {
    active.gold = {
      version: 2,
      allocator: 2,
      births: [
        {
          id: BORN,
          sequence: 1,
          prototypeId: 9076,
          mapId: MAP,
          location: [5, 5],
          terrainIdentity: options.original ? terrain.terrainAt(MAP, [5, 5]).identity : null,
        },
      ],
      quantities: [{ id: BORN, quantity: 3 }],
      caches: [{ id: PC, goldId: options.original ? null : BORN }],
    }
    if (options.original)
      active.ownership.items.push({
        id: BORN,
        parent: null,
        groundLocation: [5, 5],
        inventoryLocation: 0,
        nativePose: { mapId: MAP, location: [5, 5], offset: [0, 0] },
      })
    else {
      active.ownership.owners[0].items.push({ id: BORN, slot: 0 })
      active.ownership.owners[0].inventoryIndex = 1
      active.ownership.items.push({ id: BORN, parent: PC, groundLocation: null })
    }
    if (!options.empty) {
      const born = prepare(active)
      apply(born)
      born.candidate.discard()
    }
  }
  const invocation = { scriptId: 'owned:gold', playerId: '0', triggererId: '0' }
  const draft = (action: (draft: any) => void, late?: () => void) => {
    let captured: any
    const transaction = engine.prepareDraft((value: any) => {
      captured = value
      action(value)
      if (late) value.enlist({ apply: late, rollback() {} })
    })
    return { transaction, draft: captured }
  }
  return {
    manager,
    map,
    player,
    ownership,
    gold,
    documents,
    template,
    fixed,
    initial,
    active,
    save,
    prepare,
    apply,
    rollback,
    invocation,
    draft,
    entity: manager.entities.get(BORN),
    dispose,
  }
}

test('owned born Gold has modern lineage while fixed/startup piles remain unrelated', async t => {
  const f = await fixture(t),
    member = f.gold.referenceMember(f.entity)
  assert.equal(member.profile, 'owned-single-cell-v1')
  assert.equal(member.active, true)
  assert.equal(member.declaration.id, BORN)
  assert.equal(member.declaration.terrainIdentity, null)
  assert.match(member.templateIdentity, /^[a-f0-9]{64}$/)
  member.assertCurrent()
  assert.equal(Object.isFrozen(member) && Object.isFrozen(member.declaration.location), true)
  assert.equal(f.gold.sourceMember(f.entity), null, 'modern currency is never relabeled original source')
  assert.equal(f.gold.referenceMember(f.player), null)
})
test('approved fixed Gold does not acquire born-Gold lineage', async t => {
  const f = await fixture(t, { fixed: true })
  assert.equal(f.gold.referenceMember(f.fixed), null)
  assert.equal(f.gold.amount('0'), 2)
})
test('source ground born Gold keeps its separate original provenance', async t => {
  const f = await fixture(t, { original: true }),
    member = f.gold.referenceMember(f.entity)
  assert.equal(member.profile, 'original-grid-v1')
  assert.equal(member.active, true)
  assert.match(member.declaration.terrainIdentity, /^[a-f0-9]{64}$/)
  assert.equal(f.gold.sourceMember(f.entity).active, true)
  member.assertCurrent()
})
test('genuine restore resolves unregistered allocations before and after metadata apply', async t => {
  const f = await fixture(t, { empty: true }),
    pending = f.prepare(f.active)
  assert.equal(f.manager.entities.has(BORN), false)
  const member = f.gold.referenceMember(pending.entity, { universe: pending.candidate.universe })
  assert.equal(member.active, true)
  member.assertCurrent()
  f.apply(pending, false)
  member.assertCurrent()
  pending.candidate.registration.publish()
  pending.candidate.discard()
  assert.throws(() => member.assertCurrent(), /unreviewed or expired/)
  f.gold.referenceMember(pending.entity).assertCurrent()
})
test('restore uses final inactive partition before apply and preserves exact live lineage afterward', async t => {
  const f = await fixture(t),
    old = f.gold.referenceMember(f.entity),
    pending = f.prepare(f.initial)
  const inactive = f.gold.referenceMember(f.entity, { universe: pending.candidate.universe })
  assert.equal(inactive.active, false)
  inactive.assertCurrent()
  assert.equal(old.active, true)
  f.apply(pending, false)
  inactive.assertCurrent()
  assert.throws(() => old.assertCurrent(), /superseded/)
  pending.candidate.registration.publish()
  pending.candidate.discard()
  const live = f.gold.referenceMember(f.entity)
  assert.equal(live.active, false)
  assert.equal(live.templateIdentity, old.templateIdentity)
  live.assertCurrent()
})
test('copied and foreign restore universes cannot grant membership', async t => {
  const f = await fixture(t),
    pending = f.prepare(f.initial)
  assert.throws(() => f.gold.referenceMember(f.entity, { universe: { ...pending.candidate.universe } }), /unreviewed/)
  assert.throws(
    () =>
      f.gold.referenceMember(f.entity, {
        universe: { records: pending.candidate.universe.records, retained: pending.candidate.universe.retained },
      }),
    /unreviewed/,
  )
  pending.candidate.discard()
})
test('probing an unrelated pending NPC does not consume its generated universe as Gold restore authority', async t => {
  const f = await fixture(t)
  f.documents['17000'] = {
    Base: { type: 'Npc', prototype: 17000, location: [6, 5], offset: [0, 0], flags: [] },
    Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] },
    Npc: { flags: [] },
  }
  await f.manager.loadPrototype('17000', '17000')
  const allocation = f.manager.stageEntity('unrelated-generated-npc', { Base: { prototype: 17000 } })
  allocation.entity.sourcePath = 'unrelated-generated-npc'
  allocation.entity.map = f.map
  const registration = f.manager.prepareStagedEntities([allocation])
  const generated = f.ownership.prepareGeneratedUniverse([], registration.entityRegistry)
  try {
    assert.equal(f.manager.entities.has(allocation.entity.id), false)
    assert.equal(generated.generated !== undefined, true, 'the context is minted by the real ownership service')
    assert.equal(f.gold.referenceMember(allocation.entity, { universe: generated }), null)
    assert.equal(f.gold.referenceMember(f.player, { universe: generated }), null)
    assert.throws(
      () => f.gold.referenceMember(f.entity, { universe: generated }),
      /unreviewed or expired born Gold restore universe/,
      'a real born pile still requires its own genuine Gold restore capability',
    )
    f.gold.referenceMember(f.entity).assertCurrent()
  } finally {
    allocation.dispose()
  }
})
test('fixed Gold stays unrelated when another lifecycle owns the candidate ownership partition', async t => {
  const f = await fixture(t, { fixed: true }),
    generated = f.ownership.prepareGeneratedUniverse([])
  assert.equal(f.gold.referenceMember(f.fixed, { universe: generated }), null)
  assert.equal(f.gold.amount('0'), 2)
})
test('discard and replacement of a prepared restore expire its member', async t => {
  const f = await fixture(t),
    first = f.prepare(f.initial),
    member = f.gold.referenceMember(f.entity, { universe: first.candidate.universe })
  const second = f.prepare(f.initial)
  assert.throws(() => member.assertCurrent(), /expired/)
  first.candidate.discard()
  const fresh = f.gold.referenceMember(f.entity, { universe: second.candidate.universe })
  fresh.assertCurrent()
  second.candidate.discard()
  assert.throws(() => fresh.assertCurrent(), /expired/)
})
test('metadata rollback cannot revive old live or candidate capability through restored maps', async t => {
  const f = await fixture(t),
    old = f.gold.referenceMember(f.entity),
    pending = f.prepare(f.initial)
  const candidate = f.gold.referenceMember(f.entity, { universe: pending.candidate.universe })
  f.apply(pending, false)
  candidate.assertCurrent()
  f.rollback(pending)
  assert.throws(() => candidate.assertCurrent(), /superseded/)
  assert.throws(() => old.assertCurrent(), /superseded/)
  f.gold.referenceMember(f.entity).assertCurrent()
  pending.candidate.discard()
})
test('sealed currency draft proves a real pending birth and fresh published live lookup', async t => {
  const f = await fixture(t, { empty: true }),
    prepared = f.draft(value => f.gold.adjust('0', 4, value, f.invocation))
  const final = f.gold.transactions.finalCandidate(prepared.draft)
  assert.equal(final !== null, true)
  const item = f.ownership.itemView(BORN, prepared.draft).entity
  assert.equal(f.manager.entities.has(BORN), false)
  const member = f.gold.referenceMember(item, { draft: prepared.draft })
  assert.equal(member.active, true)
  member.assertCurrent()
  prepared.transaction.commit()
  member.assertCurrent()
  prepared.transaction.flushEffects()
  const live = f.gold.referenceMember(item)
  assert.equal(live.templateIdentity, member.templateIdentity)
  live.assertCurrent()
  assert.equal(f.gold.amount('0'), 4)
})
test('unchanged born Gold uses the common sealed registry without a Gold contributor', async t => {
  const f = await fixture(t),
    allocation = f.manager.stageEntity('other-born', { Base: { prototype: 900001 } })
  allocation.entity.sourcePath = 'other-born'
  allocation.entity.map = f.map
  const before = f.manager.entities,
    prepared = f.draft(value =>
      f.gold.transactions.contribute(value, {
        allocations: () => [allocation],
        seal: () => ({ preflight() {}, apply() {}, rollback() {} }),
        discard() {
          if (f.manager.entities.get('other-born') !== allocation.entity) allocation.dispose()
        },
      }),
    )
  const member = f.gold.referenceMember(f.entity, { draft: prepared.draft })
  assert.equal(f.manager.entities === before && !f.manager.entities.has('other-born'), true)
  member.assertCurrent()
  prepared.transaction.commit()
  prepared.transaction.flushEffects()
  assert.equal(f.manager.entities !== before && f.manager.entities.get('other-born') === allocation.entity, true)
  f.gold.referenceMember(f.entity).assertCurrent()
  assert.equal(f.gold.amount('0'), 3)
})
test('unsealed or discarded drafts cannot authorize a born member', async t => {
  const f = await fixture(t),
    prepared = f.draft(value =>
      f.gold.transactions.contribute(value, {
        allocations: () => [],
        seal: () => ({ preflight() {}, apply() {}, rollback() {} }),
        discard() {},
      }),
    )
  assert.throws(() => f.gold.referenceMember(f.entity, { draft: {} }), /sealed common/)
  const member = f.gold.referenceMember(f.entity, { draft: prepared.draft })
  prepared.transaction.rollback()
  assert.throws(() => member.assertCurrent(), /expired/)
})
test('late common-draft fault rolls back currency without reviving prepared member', async t => {
  const f = await fixture(t),
    prepared = f.draft(
      value => f.gold.adjust('0', 2, value, f.invocation),
      () => {
        throw Error('late currency fault')
      },
    )
  const member = f.gold.referenceMember(f.entity, { draft: prepared.draft })
  assert.throws(() => prepared.transaction.commit(), /late currency fault/)
  assert.equal(f.gold.amount('0'), 3)
  assert.throws(() => member.assertCurrent(), /expired|superseded/)
  f.gold.referenceMember(f.entity).assertCurrent()
})
test('private template and canonical prototype source changes invalidate captured lineage', async t => {
  const f = await fixture(t),
    member = f.gold.referenceMember(f.entity)
  ;(f.template.raw.Base as any).nameIndex = 42
  assert.throws(() => member.assertCurrent(), /lineage/)
  delete (f.template.raw.Base as any).nameIndex
  member.assertCurrent()
  f.manager.prototypes.get('9076').base._originalData.nameIndex = 43
  assert.throws(() => member.assertCurrent(), /lineage/)
})
test('component replacement and pooled same-ID reuse cannot revive a held member', async t => {
  const f = await fixture(t),
    member = f.gold.referenceMember(f.entity),
    entity = f.entity
  const componentList = entity.components,
    tokens = [...componentList],
    aliases = tokens.map(
      (token: any) =>
        [api.Entity.componentToName(token), Reflect.get(entity, api.Entity.componentToName(token))] as const,
    )
  const item = entity.item
  Object.defineProperty(entity, 'item', { value: { ...item }, writable: true, configurable: true, enumerable: true })
  assert.throws(() => member.assertCurrent(), /allocation/)
  Object.defineProperty(entity, 'item', { value: item, writable: true, configurable: true, enumerable: true })
  member.assertCurrent()
  f.manager.removeEntity(entity)
  const replacement = await f.manager.newEntity(BORN, { Base: { prototype: 9076, location: [5, 5] } })
  replacement.sourcePath = BORN
  replacement.map = f.map
  assert.equal(replacement === entity, true, 'actual pooled object reused with same string ID')
  assert.throws(() => member.assertCurrent(), /allocation|lease/)
  // Restore the old visible aliases deliberately: lineage must still reject a
  // fresh capability because the underlying Manager allocation is different.
  componentList.splice(0, componentList.length, ...tokens)
  Object.defineProperty(replacement, 'components', {
    value: componentList,
    writable: true,
    configurable: true,
    enumerable: true,
  })
  for (const [name, value] of aliases)
    Object.defineProperty(replacement, name, { value, writable: true, configurable: true, enumerable: true })
  assert.throws(() => f.gold.referenceMember(replacement), { code: 'UNSUPPORTED_OPERATION' })
})
test('clearing Gold expires scalar members and never grants a detached ID lookalike', async t => {
  const f = await fixture(t),
    member = f.gold.referenceMember(f.entity)
  assert.equal(f.gold.referenceMember({ ...f.entity }), null)
  f.gold.clear()
  assert.throws(() => member.assertCurrent(), /expired/)
  assert.equal(member.declaration.id, BORN)
  assert.match(member.templateIdentity, /^[a-f0-9]{64}$/)
})
