// SPDX-License-Identifier: GPL-3.0-or-later
// Real pooled Manager, source-captured NPC copy graph, branded item catalog,
// retained birth service and ScriptEngine. All source bytes are authored here.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { originalInventoryRecipesFixture } =
  require('./fixtures/original-inventory-recipes.cts') as import('./fixtures/original-inventory-recipes.cts').OwnedOriginalInventoryRecipesFixtures
const { originalItemBirthTerrainFixture } =
  require('./fixtures/original-item-birth-terrain.cts') as import('./fixtures/original-item-birth-terrain.cts').OwnedOriginalItemBirthTerrainFixtures
type Draft = import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as Ai,reviewGeneratedAiRegistry,reviewItemAiRegistry} from './server/authority/AuthorityAi';
    export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths';
    export {default as AuthorityItemTransactions} from './server/authority/AuthorityItemTransactions';
    export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export * from './server/authority/OriginalInventoryRecipeContent';
    export * from './server/authority/OriginalItemBirthTerrain';
    export * from './server/authority/OriginalNpcCopyEcs';
    export {default as Manager} from './shared/entity/Manager';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-ai-item-registry.ts',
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
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
async function fixture() {
  const authored = originalInventoryRecipesFixture(api),
    catalog = await authored.load(),
    seedId = 'Owned/source/Npc/seed.json'
  const kinds = ['Armor', 'Weapon', 'Food', 'Food', 'Scroll', 'Scroll', 'Ammo'],
    prototypes = [8159, 6117, 10079, 10079, 11079, 11106, 7058]
  const children = kinds.map((type, slot) => {
    const sourceRaw = catalog.templates.find((row: any) => row.prototypeId === prototypes[slot])?.sourceRaw
    const raw: any = sourceRaw
      ? structuredClone(sourceRaw)
      : {
          Base: { type, prototype: prototypes[slot] },
          Item: { flags: [], weight: 1, magicWeightAdj: 0, magicTechComplexity: 0 },
          Visual: { render: { flags: [] }, classes: { current: { type: 'Item', number: slot, frame: 0 } } },
          [type]: { flags: [], ...(type === 'Ammo' ? { quantity: 12 } : {}) },
        }
    raw.Base = {
      ...raw.Base,
      type,
      prototype: prototypes[slot],
      location: [12 + slot, 18],
      offset: [0, 0],
      flags: ['Inventory', 'Flat', 'NoBlock'],
    }
    raw.Item = { ...raw.Item, parent: seedId, invLocation: slot === 0 ? 1006 : slot === 1 ? 1004 : slot - 2 }
    return {
      sourceId: `Owned/source/${type}/child-${slot}.json`,
      sourceSha256: String(slot + 1).repeat(64),
      slots: {},
      raw,
    }
  })
  const source: any = {
    profile: 'source-gaylin-generator-copy-v1',
    npc: {
      sourceId: seedId,
      sourceSha256: 'a'.repeat(64),
      slots: {},
      raw: {
        Base: {
          type: 'Npc',
          prototype: 17139,
          location: [11, 17],
          offset: [0, 0],
          flags: ['Off', 'SeeThrough', 'ShootThrough', 'ProvidesCover', 'Invulnerable'],
        },
        Critter: {
          inventory: children.map((child, slot) => ({ id: child.sourceId, slot })),
          inventoryIndex: 7,
          inventorySource: 0,
          goldId: null,
          arrowsId: children[6]!.sourceId,
          bulletsId: null,
          powerCellsId: null,
          fuelId: null,
          flags: [],
          effectIds: [79, 330, 66],
          effectCauses: [2, 9, 0],
        },
        Npc: {
          flags: ['WaypointsDay', 'CheckWield', 'Generator', 'GeneratorRate1', 'GeneratorRate2'],
          generatorData: -1200603008,
          substituteInventoryId: 'Owned/source/Container/stock.json',
          standpointDay: [10, 16],
          standpointNight: [10, 15],
          waypoints: [],
        },
        Visual: {
          render: { flags: [] },
          classes: { current: { type: 'Critter', number: 123, frame: 0, weapon: 'Bow' } },
        },
      },
    },
    children,
  }
  const captured = api.captureOriginalNpcCopySource(source),
    documents = new Map<string, any>(catalog.templates.map((row: any) => [String(row.prototypeId), row.sourceRaw]))
  for (const member of [source.npc, ...children])
    if (!documents.has(String(member.raw.Base.prototype))) documents.set(String(member.raw.Base.prototype), member.raw)
  documents.set('16086', {
    Base: { type: 'Pc', prototype: 16086, location: [5, 6], offset: [0, 0], flags: [] },
    Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null, flags: [] },
  })
  documents.set('20000', {
    Base: { type: 'Npc', prototype: 20000, location: [40, 40], offset: [0, 0], flags: [] },
    Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null, flags: [] },
    Npc: { flags: [], waypoints: [], aiProfile: 'owned:patrol' },
  })
  const events = new EventEmitter(),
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
  const tiles = new Map<string, any>(),
    sectors = new Map<string, any>()
  const map: any = {
    id: 'Owned',
    width: 2,
    height: 2,
    world: { events },
    entityManager: manager,
    isTileBlocked: () => false,
    getTile(x: number, y: number) {
      if (x < 0 || y < 0 || x >= 128 || y >= 128) return undefined
      const key = `${x},${y}`
      if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
      return tiles.get(key)
    },
    getSectorFromLocation(point: any) {
      const key = `${point.x >> 6},${point.y >> 6}`
      if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
      return sectors.get(key)
    },
  }
  const add = async (id: string, sourcePath: string, raw: any) => {
    const entity = await manager.newEntity(id, structuredClone(raw))
    entity.map = map
    entity.sourcePath = sourcePath
    ;(map.getTile(entity.base.location.x, entity.base.location.y)[entity.base.type] ||= {})[id] = entity
    map.getSectorFromLocation(entity.base.location).entities.set(id, entity)
    return entity
  }
  const pc = await add('0', '16086.json', documents.get('16086')),
    patrol = await add('patrol', 'owned:patrol', documents.get('20000'))
  const originalObjects: any[] = []
  for (const [index, member] of [source.npc, ...children].entries())
    originalObjects.push(await add(`source:${index}`, member.sourceId, member.raw))
  const ownership = new api.InventoryOwnership(map, pc),
    transactions = new api.AuthorityItemTransactions(ownership, manager)
  assert.equal(ownership.invalidBaseline, false)
  const births = new api.AuthorityItemBirths({
    ownership,
    factory: manager,
    catalog,
    transactions,
    terrainAt: originalItemBirthTerrainFixture(api).terrainAt,
  })
  ownership.bindIdentificationProfile((entity: any) => births.sourceMember(entity)?.template.sourceFlags ?? null)
  ownership.bindOriginalItemGrid(
    (entity: any) => births.sourceMember(entity)?.template.sourceRaw.Item.invLocation ?? null,
    () => {},
  )
  ownership.bindNativeItemProfile((entity: any) => births.reviewItem(entity))
  const engine = new api.ScriptEngine({
    resolver: { contentIdentity: 'owned-ai-item-registry-v1', resolve: () => undefined },
    host: {
      getObject(id: string, draft?: Draft) {
        const view = ownership.itemView(id, draft)
        return view ? { id, type: view.entity.base.type } : id === '0' ? { id, type: 'Pc' } : null
      },
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      finalizeDraft(draft: Draft) {
        transactions.finalizeDraft(draft)
        ownership.finalizeDraft(draft)
      },
      emitPresentation() {},
    },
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
  const ai = new api.Ai(map, rules, new Map([['0', pc]])),
    services = new Map([['Owned', ai]])
  const pools = () =>
    Object.fromEntries(Object.entries(manager.poolStats()).map(([name, row]: [string, any]) => [name, row.used]))
  const save = () => ({ births: births.checkpoint(), ownership: ownership.checkpointStates() })
  const prepare = (action: (draft: Draft) => void) => engine.prepareDraft(action)
  const stage = (saved: any) => {
    const graph = api.stageOriginalNpcCopyEcs({
      source: captured,
      map,
      manager,
      npc: originalObjects[0],
      children: originalObjects.slice(1),
      id: 'authority:generated:owned:1',
      birthTileWading: false,
      reviewSource: () => true,
    })
    const resources = births.stageRestore(saved.births, saved.ownership),
      registration = manager.prepareStagedEntities([...graph.allocations, ...resources.allocations]),
      sectors = new api.AuthoritySectorPlacement()
    const generatedUniverse = ownership.prepareGeneratedUniverse(
      [
        {
          owner: graph.npc,
          items: graph.children,
          active: false,
          review: () => {
            graph.assertLineage(registration.entityRegistry)
            return true
          },
        },
      ],
      registration.entityRegistry,
    )
    const item = resources.prepare(registration, sectors, generatedUniverse),
      inventory = ownership.validateCheckpoint(saved.ownership, sectors, item.universe),
      sector = sectors.prepare()
    const npcCapsule = api.reviewGeneratedAiRegistry(registration.entityRegistry, [graph]),
      itemCapsule = api.reviewItemAiRegistry(registration.entityRegistry, births, item.universe)
    return {
      graph,
      resources,
      registration,
      item,
      inventory,
      sector,
      npcCapsule,
      itemCapsule,
      discard() {
        resources.discard()
        graph.discard()
      },
      restore(npc = npcCapsule, born = itemCapsule) {
        return api.Ai.prepareWorldRestore(services, api.Ai.snapshotWorld(services), 0, undefined, undefined, npc, born)
      },
    }
  }
  return { catalog, manager, map, pc, patrol, ownership, births, engine, ai, services, pools, save, prepare, stage }
}
async function savedBirths() {
  const f = await fixture()
  f.prepare(draft => {
    for (const [index, basic] of [10057, 14062, 15065].entries())
      f.births.create(basic, 'Owned', [70 + index, 71], draft)
  }).commit()
  return f.save()
}

test('AI fresh restore admits the exact NPC graph and three source-attested born kinds in one registry', async () => {
  const saved = await savedBirths(),
    f = await fixture(),
    before = api.Ai.snapshotWorld(f.services),
    live = f.manager.entities,
    pools = f.pools(),
    staged = f.stage(saved),
    restored = staged.restore()
  assert.equal(staged.registration.entities.length, 11)
  assert.ok(f.manager.entities === live, 'AI preparation preserves the exact live registry')
  assert.deepEqual(api.Ai.snapshotWorld(f.services), before)
  assert.equal(restored.byMap.get('Owned').positions.size, 1)
  staged.registration.apply()
  staged.inventory.apply()
  staged.sector.apply()
  staged.item.metadata.apply()
  restored.apply()
  assert.equal(f.births.checkpoint().births.length, 3)
  assert.equal(f.manager.entities.size, live.size + 11)
  assert.deepEqual(
    [...staged.resources.allocations].map((row: any) => row.entity.base.type),
    ['Food', 'Written', 'Generic'],
  )
  assert.equal(
    api.Ai.snapshotWorld(f.services).maps[0].state.brains.length,
    1,
    'registry admission creates no invented item or generated NPC brain',
  )
  restored.rollback()
  staged.item.metadata.rollback()
  staged.sector.rollback()
  staged.inventory.rollback()
  staged.registration.rollback()
  staged.discard()
  assert.ok(f.manager.entities === live, 'rollback restores the exact live registry')
  assert.deepEqual(f.pools(), pools)
  assert.deepEqual(api.Ai.snapshotWorld(f.services), before)
})

test('neither NPC nor item registry proof can substitute for the other partition', async () => {
  const saved = await savedBirths(),
    f = await fixture(),
    staged = f.stage(saved),
    before = api.Ai.snapshotWorld(f.services)
  assert.throws(
    () => api.Ai.prepareWorldRestore(f.services, before, 0, undefined, undefined, staged.npcCapsule),
    /pending.*registry/,
  )
  assert.throws(
    () => api.Ai.prepareWorldRestore(f.services, before, 0, undefined, undefined, undefined, staged.itemCapsule),
    /pending.*registry/,
  )
  staged.discard()
  assert.deepEqual(api.Ai.snapshotWorld(f.services), before)
})

test('forged capsules, substituted services and a registry alias cannot grant pending item admission', async () => {
  const saved = await savedBirths(),
    f = await fixture(),
    staged = f.stage(saved),
    snapshot = api.Ai.snapshotWorld(f.services)
  assert.throws(
    () =>
      api.Ai.prepareWorldRestore(f.services, snapshot, 0, undefined, undefined, staged.npcCapsule, {
        entityRegistry: staged.registration.entityRegistry,
      }),
    /unreviewed|capability/,
  )
  assert.throws(
    () =>
      api.reviewItemAiRegistry(staged.registration.entityRegistry, { sourceMember: () => true }, staged.item.universe),
    /source service/,
  )
  assert.throws(
    () => api.reviewItemAiRegistry(staged.registration.entityRegistry, Object.create(f.births), staged.item.universe),
    /source service/,
  )
  const originalAssertion = f.births.assertSourceRegistry
  f.births.assertSourceRegistry = () => {}
  assert.throws(
    () => api.reviewItemAiRegistry(staged.registration.entityRegistry, f.births, staged.item.universe),
    /source service/,
  )
  f.births.assertSourceRegistry = originalAssertion
  const alias = new Map(staged.registration.entityRegistry)
  assert.throws(() => api.reviewItemAiRegistry(alias, f.births, staged.item.universe), /source registry|unreviewed/)
  assert.throws(
    () =>
      api.reviewItemAiRegistry(staged.registration.entityRegistry, f.births, {
        ...staged.item.universe,
        nativeContainers: { version: 1, templates: [], objects: [] },
        nativeItems: {},
      }),
    /unreviewed|source universe/,
  )
  staged.discard()
  assert.deepEqual(api.Ai.snapshotWorld(f.services), snapshot)
})

test('an appended same-prototype clone remains unreviewed despite the valid native item capsule', async () => {
  const saved = await savedBirths(),
    f = await fixture(),
    staged = f.stage(saved),
    template = f.catalog.templates.find((row: any) => row.basicPrototypeId === 10057)
  const raw: any = structuredClone(template.sourceRaw)
  raw.Base.prototype = template.prototypeId
  const clone = f.manager.stageEntity('invented:clone', raw)
  clone.entity.sourcePath = clone.entity.id
  clone.entity.map = f.map
  staged.registration.entityRegistry.set(clone.entity.id, clone.entity)
  assert.throws(() => staged.restore(), /registry|superseded/)
  staged.registration.entityRegistry.delete(clone.entity.id)
  clone.dispose()
  staged.discard()
})

test('discarded source allocations and changed source components invalidate prepared AI before apply', async () => {
  for (const fault of ['discard', 'component'] as const) {
    const saved = await savedBirths(),
      f = await fixture(),
      before = api.Ai.snapshotWorld(f.services),
      staged = f.stage(saved),
      prepared = staged.restore()
    if (fault === 'discard') staged.resources.discard()
    else staged.resources.allocations[1].entity.written.textEndLine = 999
    assert.throws(() => prepared.apply(), /source|fields|witness|allocation|superseded|registry/i)
    assert.deepEqual(api.Ai.snapshotWorld(f.services), before)
    staged.discard()
  }
})

test('source witness mutation prevents AI rollback before restoring a stale service state', async () => {
  const saved = await savedBirths(),
    f = await fixture(),
    staged = f.stage(saved),
    restored = staged.restore()
  staged.registration.apply()
  staged.inventory.apply()
  staged.sector.apply()
  staged.item.metadata.apply()
  restored.apply()
  const committed = api.Ai.snapshotWorld(f.services),
    agents = f.ai.agents,
    entity = staged.resources.allocations[1].entity,
    oldLine = entity.written.textEndLine
  entity.written.textEndLine = 999
  assert.throws(() => restored.rollback(), /source|fields|witness|allocation|superseded/i)
  assert.ok(f.ai.agents === agents, 'failed rollback leaves the exact committed AI service registry')
  assert.deepEqual(api.Ai.snapshotWorld(f.services), committed)
  entity.written.textEndLine = oldLine
  restored.rollback()
  staged.item.metadata.rollback()
  staged.sector.rollback()
  staged.inventory.rollback()
  staged.registration.rollback()
  staged.discard()
})
