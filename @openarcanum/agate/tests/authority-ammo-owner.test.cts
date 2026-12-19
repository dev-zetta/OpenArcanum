// SPDX-License-Identifier: GPL-3.0-or-later
// Real authored MOB/PRO/ART intake + Host, Manager, Ownership, References and
// one actual ScriptEngine item coordinator. No retail Source/runtime claim.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs') as typeof import('node:fs')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const formats = require('@openarcanum/original-formats') as typeof import('@openarcanum/original-formats')
const { originalMerchantInventoryFixture } =
  require('./fixtures/original-merchant-inventory.cts') as import('./fixtures/original-merchant-inventory.cts').OwnedOriginalMerchantInventoryFixtures
const { originalStartupFixture } =
  require('./fixtures/original-startup.cts') as import('./fixtures/original-startup.cts').OwnedOriginalStartupFixtures
const { originalItemBirthTerrainFixture } =
  require('./fixtures/original-item-birth-terrain.cts') as import('./fixtures/original-item-birth-terrain.cts').OwnedOriginalItemBirthTerrainFixtures
const { native, oid } =
  require('./fixtures/original-generators.cts') as import('./fixtures/original-generators.cts').OwnedOriginalGeneratorsFixtures
const CONTENT = 'a'.repeat(64),
  NAMESPACE = 'b'.repeat(32),
  PC = '16086.json'
const normalAmmoEnabled = process.env.OPENARCANUM_TEST_AMMO_BIRTH_CONTENT === '1'
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `
    export {default as Host} from './server/authority/OriginalMerchantInventoryHost';
    export {readOriginalSourceWeaponAttack,__testReadWeaponAttackFields} from './server/authority/OriginalSourceWeaponAttack';
    export * from './server/authority/OriginalMerchantInventoryContent';
    export * from './server/authority/OriginalGenerators';
    export * from './server/authority/OriginalInventorySources';
    export * from './server/authority/OriginalStartup';
    export * as objects from '../../asset-converter/lib/src/maps/OriginalObject.cts';
    export * as social from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cts';
    export {default as Manager} from './shared/entity/Manager';
    export {default as Ownership,readInventoryNativePlanningAmmo,readInventoryUnmanagedInitialAmmo,readInventoryUnmanagedInitialAmmoActor,readInventoryOwnershipRestoreWeightSelection} from './server/authority/InventoryOwnership';
    export {default as Transactions,readAuthorityItemFinalCandidate} from './server/authority/AuthorityItemTransactions';
    export {default as Lifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as Ammo,activateAuthorityAmmoReferences,readAuthorityAmmoItemProjection,prepareAuthorityAmmoSavedChange,readAuthorityAmmoSavedChange,assertAuthorityAmmoRestoreWeight,readAuthorityAmmoRestoreWeightQuantity,readAuthorityAmmoRestoreWeightOwnership} from './server/authority/AuthorityAmmo';
    export * from './server/authority/OriginalAmmoBirthContent';
    export {initializeOriginalBirthPrototypes} from './server/authority/OriginalInventoryRecipePrototypes';
    export {default as ItemBirths,readPendingOriginalAmmoItemBirthMember,readOriginalAmmoItemBirthMember} from './server/authority/AuthorityItemBirths';
    export {default as MtAiCache,assertAuthorityOriginalMtAiCache as assertMtAiCache} from './server/authority/AuthorityOriginalMtAiCache';
    export {default as InventoryPresentation} from './server/authority/AuthorityOriginalInventoryPresentation';
    export {reviewItemAiRegistry} from './server/authority/AuthorityAi';
    export {default as AmmoSource} from './server/authority/OriginalAmmoSource';
    export {default as Gold} from './server/authority/AuthorityGold';
    export * from './server/authority/OriginalItemBirthTerrain';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export {originalStartingInventoryEcsItemMatches} from './server/authority/OriginalStartingInventoryEcs';
    export {originalInventoryFootprint,buildOriginalInventoryOccupancy,findOriginalInventoryLocation} from './server/trade/OriginalInventoryGrid';
    export {default as References} from './server/authority/AuthorityRuntimeReferences';
    export {captureAuthorityReferenceInitialWorld,captureAuthorityReferenceUniverse} from './server/authority/AuthorityReferenceUniverse';
    export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'authored-finite-ammo-owner.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
    plugins: [
      {
        name: 'source-weapon-test-only-decoder',
        setup(plugin: any) {
          plugin.onLoad({ filter: /OriginalSourceWeaponAttack\.ts$/ }, (args: { path: string }) => {
            const actual = path.join(root, '@openarcanum/agate/src/server/authority/OriginalSourceWeaponAttack.ts')
            assert.equal(args.path, actual)
            return {
              loader: 'ts',
              contents:
                fs.readFileSync(actual, 'utf8') +
                `\nexport function __testReadWeaponAttackFields(fields:unknown){const recipe=createAuthorityRawPlanningData();try{const value=decodeOriginalWeaponAttackFields(fields,recipe);assertAuthorityRawPlanningData(recipe);return value}finally{disposeAuthorityRawPlanningData(recipe)}}\n`,
            }
          })
        },
      },
    ],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const jsonCopy = <T,>(value: T): T => JSON.parse(JSON.stringify(value))
/** Keep the exact 28-member merchant shape, but author native Ammo bytes in
 * one ordinary stock cell. The real native loaders re-authenticate every
 * changed byte/fact/document below; a hand-built Source DTO never enters. */
function stockAmmoVariant(f: any): { sourceId: string; raw: any } {
  const json = (name: string) => JSON.parse(f.files.get(name).toString('utf8'))
  const put = (ref: any, value: unknown) => {
    const bytes = Buffer.isBuffer(value) ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    f.files.set(ref.path, bytes)
    ref.sha256 = createHash('sha256').update(bytes).digest('hex')
  }
  const row = f.descriptor.stockItems[1],
    oldId = row.sourceId,
    guid = oldId.slice(oldId.lastIndexOf('/') + 1, -5),
    sourceId = oldId.replace('/Food/', '/Ammo/'),
    proto = f.descriptor.prototypes.find((p: any) => p.prototypeId === 7058),
    prototype = json(proto.facts.path),
    seed = f.generatorDocument.children.find((p: any) => json(p.runtime.path).Base.type === 'Ammo'),
    seedRaw = json(seed.runtime.path),
    stockGuid = f.stock.sourceId.slice(f.stock.sourceId.lastIndexOf('/') + 1, -5),
    inventoryLocation = json(row.runtime.path).Item.invLocation
  assert.ok(proto && seed)
  assert.notEqual(sourceId, oldId)
  const source = native(
      'Ammo',
      7058,
      'owned/' + guid + '.mob',
      'mobile',
      {
        LOCATION: { kind: 'int64', low: 12, high: 10 },
        FLAGS: 0x1434,
        ITEM_PARENT: oid(2, stockGuid),
        ITEM_INV_LOCATION: inventoryLocation,
        AMMO_QUANTITY: 20,
      },
      guid,
    ),
    fields = formats.resolveOriginalEntityFields(source.record, prototype),
    raw = formats.projectOriginalEntity(source.record, prototype, {
      mapName: 'Owned',
      resolveArt: () => seedRaw.Visual.classes.current,
    }).document
  ;(raw.Item as any).parent = f.stock.sourceId
  row.sourceId = sourceId
  put(row.source, source.bytes)
  put(row.facts, {
    format: 'openarcanum-original-merchant-item-facts',
    version: 1,
    sourcePath: sourceId,
    type: 'Ammo',
    prototypeId: 7058,
    mobile: source.record,
    prototype,
    effectiveFields: fields,
  })
  put(row.runtime, raw)
  const stockRaw = json(f.stock.runtime.path)
  stockRaw.Container.inventory[1].id = sourceId
  put(f.stock.runtime, stockRaw)
  put(f.descriptor.inventorySources, f.inventoryDocument)
  const world = f.reader.world.find((p: any) => p.sourcePath === oldId)
  Object.assign(world, { sourcePath: sourceId, type: 'Ammo', prototype: 7058 })
  return { sourceId, raw }
}
/** The actual four-PRO package has the same7058 identity as the authored
 * merchant fixture. Rebuild that fixture's byte-backed source BEFORE allocation;
 * never replace a canonical prototype beneath existing ECS instances. */
async function normalAmmoCatalog(point: [number, number] = [30, 30]) {
  const root = path.resolve(__dirname, '../../..'),
    base = path.join(
      root,
      'local-tmp/scratch/ammo-birth-source-materializer-timing-attempt1/successor2-authenticated-loose-prototypes/actual-package2',
    ),
    descriptor = JSON.parse(fs.readFileSync(path.join(base, 'rules/OriginalAmmoBirths.json'), 'utf8')),
    terrain = originalItemBirthTerrainFixture(api),
    document = terrain.descriptor('Owned', [point]),
    terrainBytes = Buffer.from(JSON.stringify(document)),
    files = new Map<string, Buffer>(terrain.files)
  files.set('owned/normal-ammo-terrain.json', terrainBytes)
  descriptor.terrain = {
    path: 'owned/normal-ammo-terrain.json',
    sha256: createHash('sha256').update(terrainBytes).digest('hex'),
  }
  const read = (name: string) => files.get(name) ?? fs.readFileSync(path.join(base, name)),
    catalog = await api.loadOriginalAmmoBirthContent(descriptor, {
      async readBytes(name: string) {
        return read(name)
      },
      async readJson(name: string) {
        return JSON.parse(read(name).toString('utf8'))
      },
    })
  assert.equal(catalog.templates.length, 4)
  assert.deepEqual(
    catalog.templates.map((v: any) => [v.basicPrototypeId, v.prototypeId, v.ammoType]),
    [
      [7038, 7058, 0],
      [7039, 7059, 1],
      [7040, 7060, 2],
      [7041, 7061, 3],
    ],
  )
  return { catalog, descriptor, read, point }
}
function rebaseAuthoredAmmoPrototype(f: any, normal: any): void {
  const put = (ref: any, value: unknown) => {
      const bytes = Buffer.isBuffer(value) ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
      f.files.set(ref.path, bytes)
      ref.sha256 = createHash('sha256').update(bytes).digest('hex')
    },
    json = (name: string) => JSON.parse(f.files.get(name).toString('utf8')),
    v = f.generatorDocument.visualSources,
    m = f.descriptor.visualSources,
    authoredTable = (name: 'itemGround' | 'itemInventory', rawId: number) => {
      const bytes = normal.read(normal.descriptor.visualSources[name].path),
        entry = normal.descriptor.visualSources.arts.find((row: any) => row.rawId === rawId)
      assert.ok(entry && entry.sourceEntry.startsWith('art/item/'), 'actual Arrow ART for authored fixture selector')
      assert.equal(formats.parseOriginalMes(bytes).has(0), false, 'actual table has no authored itemType0 key')
      // The independently authored fixture uses itemType0/key0. Add that
      // fixture entry with the real catalog ART file, without changing the
      // actual four-PRO catalog, original MES buffers or native selectors.
      return Buffer.concat([
        bytes,
        Buffer.from(
          '\r\n// Authored fixture itemType0 selector\r\n{0}{' + path.posix.basename(entry.sourceEntry) + '}\r\n',
        ),
      ])
    },
    ground = authoredTable('itemGround', normal.catalog.templates[0].sourceRecord.fields.CURRENT_AID >>> 0),
    inventory = authoredTable('itemInventory', normal.catalog.templates[0].sourceRecord.fields.ITEM_INV_AID >>> 0)
  put(v.itemGround, ground)
  put(v.itemInventory, inventory)
  put(m.itemGround, ground)
  put(m.itemInventory, inventory)
  const prototypeRows = [
      ...f.generatorDocument.prototypes,
      ...f.descriptor.prototypes,
      f.stock.prototype,
      ...f.generatorDocument.reviewedUnlistedItems.map((x: any) => x.prototype),
    ],
    unique = new Map<number, any>(prototypeRows.map((row: any) => [row.prototypeId, row])),
    records = new Map<number, any>()
  for (const row of unique.values()) records.set(row.prototypeId, json(row.facts.path))
  const template = normal.catalog.templates[0],
    actual = normal.descriptor.prototypes[0],
    rawRecord = template.sourceRecord,
    ammo = unique.get(7058)
  assert.ok(ammo)
  put(ammo.source, normal.read(actual.source.path))
  put(ammo.facts, rawRecord)
  records.set(7058, rawRecord)
  // Authored itemType0 selects the new fixture MES key0; actual Ammo
  // itemType1 retains its original key1000. Both bind the genuine Arrow ART.
  // Full loaders verify exact selectors, palettes, frames and projections.
  const actualArt = (id: number) =>
      normal.descriptor.visualSources.arts.find((row: any) => row.rawId >>> 6 === id >>> 6),
    addOrReplace = (rows: any[], id: number) => {
      const entry = actualArt(id)
      assert.ok(entry, 'actual item ART file for ' + id)
      let row = rows.find((x: any) => x.rawId === id)
      if (!row) {
        row = { rawId: id, sourceEntry: entry.sourceEntry, file: { ...entry.file } }
        rows.push(row)
      }
      row.sourceEntry = entry.sourceEntry
      row.file = { ...entry.file }
      f.files.set(row.file.path, Buffer.from(normal.read(entry.file.path)))
    }
  for (const rows of [v.arts, m.arts]) {
    for (const row of [...rows]) if (row.rawId >>> 28 === 6) addOrReplace(rows, row.rawId)
    addOrReplace(rows, rawRecord.fields.CURRENT_AID >>> 0)
    addOrReplace(rows, rawRecord.fields.ITEM_INV_AID >>> 0)
  }
  const tables = new Map([
      ['art/item/item_ground.mes', formats.parseOriginalMes(ground)],
      ['art/item/item_inven.mes', formats.parseOriginalMes(inventory)],
      ['art/container/container.mes', formats.parseOriginalMes(f.files.get(m.container.path))],
    ]),
    visuals = new Map<number, any>(),
    frames = new Map<number, any>()
  for (const row of [...v.arts, ...m.arts])
    if (!visuals.has(row.rawId)) {
      const resolved = formats.resolveOriginalVisualArt(row.rawId, {
          missingArt: f.files.get(v.missingArt.path),
          mes: tables,
        }),
        art = formats.parseArt(f.files.get(row.file.path), row.sourceEntry, { trailingData: 'preserve' }),
        presented = formats.applyOriginalVisualArtPresentation(resolved, {
          sourceFlags: art.header.flags,
          storedRotations: art.storedRotations,
          framesPerRotation: art.header.framesPerRotation,
          paletteSlots: art.palettes.map((x: any) => x.slot),
          sourceSha256: art.sha256,
        })
      if (row.rawId >>> 28 === 6) {
        const selected = art.frames.find(
          (frame: any) =>
            frame.rotation === (art.storedRotations === 1 ? 0 : presented.visual.rotation) &&
            frame.frame === presented.visual.frame,
        )
        assert.ok(selected, 'actual selected item ART frame ' + row.rawId.toString(16))
        frames.set(row.rawId, selected)
      }
      visuals.set(row.rawId, presented.visual)
    }
  const resolveArt = (id: number) => visuals.get(id >>> 0)
  for (const row of unique.values()) {
    // Declared Source PRO runtime stays the exact native projection. The
    // separate Manager documents use the branded normalized Ammo templates.
    const native = records.get(row.prototypeId),
      runtime = formats.projectOriginalEntity(native, native, {
        mapName: 'Owned',
        prototype: true,
        resolveArt,
      }).document
    put(row.runtime, runtime)
  }
  // Re-author native grid positions for the genuinely captured icon sizes.
  // Dense owner list slots and GUID parent relationships remain independent.
  const repack = (holder: 'Npc' | 'Container', rows: any[]) => {
    const packed: { id: string; inventoryLocation: number; footprint: () => any }[] = []
    for (const row of rows) {
      const facts = json(row.facts.path),
        mob = facts.mobile,
        fields = formats.resolveOriginalEntityFields(mob, records.get(facts.prototypeId)),
        oldLocation = fields.ITEM_INV_LOCATION as number
      if ((oldLocation >= 1000 && oldLocation <= 1008) || (oldLocation >= 2000 && oldLocation <= 2009)) {
        packed.push({
          id: row.sourceId,
          inventoryLocation: oldLocation,
          footprint: () => {
            throw Error('special locations must not request a footprint')
          },
        })
        continue
      }
      const frame = frames.get((fields.ITEM_INV_AID as number) >>> 0)
      assert.ok(frame, 'actual Source inventory frame for repacking')
      const shape = api.originalInventoryFootprint(frame),
        grid = api.buildOriginalInventoryOccupancy(holder, packed),
        location = api.findOriginalInventoryLocation(grid, shape)
      assert.ok(
        typeof location === 'number' && Number.isInteger(location) && location >= 0,
        'all authored Source rows fit the actual holder grid',
      )
      const authored = native(
        mob.type,
        mob.prototype,
        mob.sourceEntry,
        'mobile',
        { ...mob.fields, ITEM_INV_LOCATION: location },
        mob.serializedId.id,
      )
      facts.mobile = authored.record
      facts.prototype = records.get(facts.prototypeId)
      facts.effectiveFields = formats.resolveOriginalEntityFields(authored.record, facts.prototype)
      put(row.source, authored.bytes)
      put(row.facts, facts)
      packed.push({ id: row.sourceId, inventoryLocation: location, footprint: () => shape })
    }
    api.buildOriginalInventoryOccupancy(holder, packed)
  }
  repack('Npc', [...f.generatorDocument.children, ...f.generatorDocument.reviewedUnlistedItems])
  repack('Container', f.descriptor.stockItems)
  const members = [
    f.generatorDocument.seed,
    ...f.generatorDocument.children,
    ...f.generatorDocument.reviewedUnlistedItems,
    f.stock,
    ...f.descriptor.stockItems,
  ]
  for (const row of members) {
    const facts = json(row.facts.path),
      native = facts.mobile,
      prototype = records.get(facts.prototypeId),
      previous = json(row.runtime.path),
      runtime = formats.projectOriginalEntity(native, prototype, { mapName: 'Owned', resolveArt }).document
    for (const [name, keys] of [
      ['Item', ['parent']],
      ['Critter', ['inventory', 'arrowsId', 'bulletsId', 'powerCellsId', 'fuelId', 'goldId']],
      ['Npc', ['substituteInventoryId']],
      ['Container', ['inventory']],
    ] as const)
      for (const key of keys)
        if (previous[name] && Object.hasOwn(previous[name], key))
          (runtime[name] as any)[key] = structuredClone(previous[name][key])
    facts.prototype = prototype
    facts.effectiveFields = formats.resolveOriginalEntityFields(native, prototype)
    put(row.facts, facts)
    put(row.runtime, runtime)
  }
  put(f.descriptor.generators, f.generatorDocument)
  put(f.descriptor.inventorySources, f.inventoryDocument)
}
interface Cleanup {
  current: {
    ammo: any
    gold: any
    references: any
    initial: any
    engine: any
    source: any
    host: any
    manager: any
    itemBirths?: any
  } | null
}
function release(cell: Cleanup): void {
  const f = cell.current
  if (!f) return
  f.engine?.dispose()
  f.ammo?.dispose()
  f.gold?.clear()
  f.references?.dispose()
  f.initial?.dispose()
  f.source?.dispose()
  f.itemBirths?.clear()
  f.host?.disposeItemSpellSources()
  for (const entity of [...f.manager.entities.values()] as any[]) f.manager.removeEntity(entity)
  cell.current = null
}
async function fixture(
  t: import('node:test').TestContext,
  includeInitialSeed = false,
  options: {
    normalBirths?: true
    savedWeight?: true
    withoutNative?: true
    weaponRuntimeIds?: true
    npcRuntimeIds?: true
  } = {},
) {
  const source: any = await originalMerchantInventoryFixture(api, { runtimeInventoryProfile: true }),
    selected = stockAmmoVariant(source),
    normal = options.normalBirths ? await normalAmmoCatalog(options.savedWeight ? [3, 4] : [30, 30]) : null
  if (normal) {
    rebaseAuthoredAmmoPrototype(source, normal)
    selected.raw = JSON.parse(source.files.get(source.descriptor.stockItems[1].runtime.path).toString('utf8'))
  }
  const starter = originalStartupFixture(api),
    startup = await starter.load(),
    json = (filename: string) => JSON.parse(source.files.get(filename).toString('utf8')),
    documents = new Map<string, any>()
  for (const row of [
    ...source.generatorDocument.prototypes,
    ...source.descriptor.prototypes,
    source.stock.prototype,
    ...source.generatorDocument.reviewedUnlistedItems.map((p: any) => p.prototype),
  ])
    documents.set(String(row.prototypeId), json(row.runtime.path))
  documents.set('16086', {
    Base: { type: 'Pc', prototype: 16086, location: [3, 4], offset: [0, 0], flags: [] },
    Critter: {
      flags: [],
      inventory: [],
      inventoryIndex: 0,
      inventorySource: 0,
      goldId: null,
      arrowsId: null,
      bulletsId: null,
      powerCellsId: null,
      fuelId: null,
    },
    Pc: { flags: [], background: 0 },
  })
  // A single canonical prototype per ID is chosen before any allocation.
  // Stock9076 retains its native merchant basis; full startup.raw still owns
  // the PC Gold instance and the unchanged Host matcher must validate it.
  if (normal)
    for (const template of Object.values(startup.templates) as any[])
      if (!documents.has(String(template.prototypeId)))
        documents.set(String(template.prototypeId), structuredClone(template.raw))
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(documents.get(id))
        },
      },
    }),
    cell: Cleanup = {
      current: {
        manager,
        ammo: null,
        gold: null,
        references: null,
        initial: null,
        engine: null,
        source: null,
        host: null,
      },
    }
  t.after(release.bind(null, cell))
  if (normal)
    for (const template of normal.catalog.templates) documents.set(String(template.prototypeId), template.sourceRaw)
  for (const id of documents.keys()) await manager.loadPrototype(id, id)
  const prototypeReceipt = normal ? api.initializeOriginalBirthPrototypes(manager, { ammo: normal.catalog }) : null
  prototypeReceipt?.assertCurrent()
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
        const key = x + ',' + y
        if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
        return tiles.get(key)
      },
      getSectorFromLocation(point: any) {
        const key = (point.x >> 6) + ',' + (point.y >> 6)
        if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
        return sectors.get(key)
      },
    }
  const attach = (entity: any, id: string) => {
      entity.sourcePath = id
      entity.map = map
      const tile = map.getTile(entity.base.location.x, entity.base.location.y)
      ;(tile[entity.base.type] ||= {})[entity.id] = entity
      map.getSectorFromLocation(entity.base.location).entities.set(entity.id, entity)
      return entity
    },
    entities = new Map<string, any>()
  for (const row of [
    source.generatorDocument.seed,
    ...source.generatorDocument.children,
    ...source.generatorDocument.reviewedUnlistedItems,
    source.stock,
    ...source.descriptor.stockItems,
  ])
    entities.set(
      row.sourceId,
      attach(
        await manager.newEntity(
          (options.weaponRuntimeIds && row.sourceId.includes('/Weapon/')) ||
            (options.npcRuntimeIds && row.sourceId === source.generatorDocument.seed.sourceId)
            ? path.basename(row.sourceId, '.json')
            : row.sourceId,
          json(row.runtime.path),
        ),
        row.sourceId,
      ),
    )
  source.reader.entities = entities
  source.reader.generator = await api.loadOriginalGenerators(source.generatorDocument, source.reader)
  source.reader.inventorySources = await api.loadOriginalInventorySources(source.inventoryDocument, source.reader)
  const content = await source.load(),
    generator = source.reader.generator,
    goldId = 'owned:ammo-starter-gold',
    clothingId = 'owned:ammo-starter-clothing',
    actor = attach(
      await manager.newEntity('0', {
        Base: { prototype: 16086 },
        Critter: {
          inventory: [
            { id: goldId, slot: 0 },
            { id: clothingId, slot: 1 },
          ],
          inventoryIndex: 2,
          goldId,
          arrowsId: selected.sourceId,
          bulletsId: null,
          powerCellsId: null,
          fuelId: null,
        },
      }),
      PC,
    )
  if (!normal)
    for (const template of Object.values(startup.templates) as any[]) {
      documents.set(String(template.prototypeId), structuredClone(template.raw))
      await manager.loadPrototype(String(template.prototypeId), String(template.prototypeId))
    }
  for (const [id, template, location] of [
    [goldId, startup.templates.gold, 0],
    [clothingId, startup.templates.clothing, 2],
  ] as const) {
    const raw = structuredClone(template.raw)
    raw.Base.location = [3, 4]
    raw.Base.flags = [...raw.Base.flags, 'Inventory']
    raw.Item.parent = PC
    raw.Item.invLocation = location
    if (raw.Gold) raw.Gold.quantity = startup.content.goldQuantity
    attach(await manager.newEntity(id, raw), id)
  }
  const quarantine = generator.reviewedUnlistedItems.map((row: any) => ({
      entity: entities.get(row.sourceId),
      owner: entities.get(row.ownerId),
      review: () => api.matchesOriginalGeneratorDocument(entities.get(row.sourceId), row.raw),
    })),
    ownership = new api.Ownership(map, actor, {
      inventorySources: source.reader.inventorySources,
      reviewedUnlistedItems: quarantine,
      ...(options.savedWeight
        ? {
            getCarryCapacity: () => startup.carryCapacity,
            reviewedCarriedArmor: [
              {
                id: clothingId,
                source: startup.content.clothing,
                review: (entity: any) =>
                  entity === manager.entities.get(clothingId) &&
                  api.originalStartingInventoryEcsItemMatches(entity, startup.templates.clothing),
              },
            ],
          }
        : {}),
    }),
    transactions = new api.Transactions(ownership, manager)
  let ammo: any = null,
    gold: any = null,
    references: any = null,
    initial: any = null
  const itemBirths = normal
    ? new api.ItemBirths({
        ownership,
        factory: manager,
        catalog: null,
        ammoCatalog: normal.catalog,
        transactions,
        terrainAt: (id: string, point: [number, number]) => normal.catalog.terrain.terrainAt(id, point),
      })
    : null
  if (itemBirths) cell.current!.itemBirths = itemBirths
  const host = new api.Host({
    content,
    generator,
    startup,
    ownership,
    gold: () => gold,
    ammoOwner: () => ammo,
    sourceMember: () => null,
    itemSourceMember: (entity: any, universe?: any) => itemBirths?.sourceMember(entity, universe) ?? null,
    itemSourceHistory: (id: string, universe?: any) => itemBirths?.sourceHistory(id, universe) ?? null,
    ...(includeInitialSeed ? { initialSeedSource: true } : {}),
    pcCarryCapacity: () => 4000,
    npcCarryCapacity: () => 4000,
    stageNpcCheckWield() {
      throw Error('No NPC removal in finite Ammo fixture')
    },
  })
  cell.current!.host = host
  ownership.bindIdentificationProfile((entity: any) => host.identificationSource(entity))
  ownership.bindOriginalItemGrid(
    (entity: any) => host.itemGridSource(entity),
    (snapshot: any, records: any) => host.validateOwnership(snapshot, records),
  )
  // Actual Source admission, installed before initial Reference capture. With
  // no quantity owner yet, initial Ammo remains immutable/unadmitted here;
  // future births reach the same real Host after its genuine owner binds.
  if (normal)
    ownership.bindNativeItemProfile(
      (entity: any) => host.reviewNativeItem(entity),
      (entity: any, universe?: any) => host.weight(entity, universe),
    )
  let lastNormalFinal: any = null
  const hooks: number[] = [],
    control = {
      veto: false,
      normalFinalFault: null as Error | null,
      normalExpectedId: null as string | null,
      normalQuantityAtFinal: null as number | null,
    },
    fanout: (string | null)[] = [],
    lifecycle = new api.Lifecycle({
      ownership,
      transactions,
      reviewItem: (entity: any) => ammo?.reviewAmmo(entity) === true || gold?.reviewGold(entity) === true,
      invokeHook(point: number) {
        hooks.push(point)
        return point !== 2 || !control.veto
      },
    }),
    definition = {
      id: 'finite-ammo:rng',
      name: 'finite Ammo rollback RNG',
      realm: 'server',
      entryPoints: {
        0(ctx: any) {
          ctx.shared.variable(1).value = ctx.game.random(1, 100)
        },
      },
    },
    engine = new api.ScriptEngine({
      seed: 123,
      randomProfile: 'original-lcg15-v1',
      resolver: {
        contentIdentity: CONTENT,
        resolve(id: string) {
          return id === definition.id ? definition : undefined
        },
      },
      host: {
        getObject(id: string, draft?: any) {
          const view = ownership.itemView(id, draft),
            entity = view?.entity ?? (id === '0' || id === PC ? actor : manager.entities.get(id))
          return entity
            ? {
                id,
                type: entity.base.type,
                prototype: entity.base.prototype,
                mapId: 'Owned',
                location: view?.location ?? [entity.base.location.x, entity.base.location.y],
              }
            : null
        },
        items: lifecycle,
        isOff: () => false,
        prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
        emitPresentation() {},
        finalizeDraft(draft: any) {
          transactions.finalizeDraft(draft)
          ownership.finalizeDraft(draft)
        },
        ...(normal
          ? {
              prepareFinalizedWorld(draft: any) {
                const value = transactions.finalCandidate(draft)
                if (!value) return undefined
                const candidate = api.readAuthorityItemFinalCandidate(value, transactions),
                  universe = api.captureAuthorityReferenceUniverse({
                    initial,
                    itemBirths,
                    ...(gold ? { gold } : {}),
                    itemCandidate: { transactions, value },
                  })
                let prepared: any
                try {
                  prepared = references.prepareUniverse(candidate.entityRegistry, universe, candidate.registration)
                } catch (error) {
                  universe.dispose()
                  throw error
                }
                lastNormalFinal = { value, registration: candidate.registration, allocations: prepared.allocations }
                let applied = false,
                  published = false
                return {
                  preflightApply() {
                    prepared.preflightApply()
                  },
                  preflightRollback() {
                    if (applied) prepared.preflightRollback()
                  },
                  apply() {
                    try {
                      prepared.apply()
                      applied = true
                      api.activateAuthorityAmmoReferences(ammo)
                      ammo.validateCurrent()
                      if (control.normalExpectedId)
                        control.normalQuantityAtFinal = ammo.quantity(control.normalExpectedId)
                      if (control.normalFinalFault) throw control.normalFinalFault
                    } catch (error) {
                      if (applied) {
                        prepared.rollback()
                        applied = false
                      }
                      throw error
                    }
                  },
                  rollback() {
                    if (applied) {
                      prepared.rollback()
                      applied = false
                    }
                  },
                  publish() {
                    prepared.publish()
                    published = true
                    prepared.discard()
                  },
                  discard() {
                    if (!published) {
                      if (applied) throw Error('normal Reference world must roll back first')
                      prepared.discard()
                      universe.dispose()
                    }
                  },
                }
              },
            }
          : {}),
      },
    })
  transactions.bindScriptEngine(engine)
  cell.current!.engine = engine
  if (includeInitialSeed || options.savedWeight) {
    const terrain = originalItemBirthTerrainFixture(api)
    gold = new api.Gold({
      ownership,
      factory: manager,
      transactions,
      template: { basicPrototypeId: 9056, prototypeId: 9076, raw: startup.templates.gold.raw },
      existingIds: options.savedWeight
        ? [goldId, content.initialStockGold.sourceId].sort((a, b) => a.localeCompare(b))
        : [goldId, content.initialStockGold.sourceId],
      recipientIds: [PC, content.stockId],
      cacheOwnerIds: [PC],
      insertionProfile: 'original-grid-v1',
      originalGrid: host.originalGrid,
      terrainAt: terrain.terrainAt,
      reviewAdditionalRecipient: (entity: any, universe: any) => host.reviewAdditionalRecipient(entity, universe),
      lifecycle: () => lifecycle,
      invokeHook() {
        throw Error('Gold hooks are outside this finite Ammo case')
      },
    })
    cell.current!.gold = gold
  }
  const maps = new Map([['Owned', map]]),
    scope = api.bindAuthorityWorld(maps, map)
  initial = api.captureAuthorityReferenceInitialWorld({
    manager,
    maps,
    player: actor,
    modernInitial: [...manager.entities.values()].filter((entity: any) => entity !== actor),
    contentIdentity: CONTENT,
  })
  const universe = api.captureAuthorityReferenceUniverse({ initial })
  references = new api.References({
    manager,
    maps,
    universe,
    namespace: NAMESPACE,
    contentIdentity: CONTENT,
    currentMap: () => ({ mapId: scope.activeMap.id, nativeMapId: 1 }),
  })
  cell.current!.initial = initial
  cell.current!.references = references
  const ammoSource = new api.AmmoSource({ ownership, manager, host, content }),
    item = entities.get(selected.sourceId)
  cell.current!.source = ammoSource
  const seedAmmo = generator.copySource.children.find((row: any) => row.raw.Ammo)
  ammo = new api.Ammo({
    ownership,
    manager,
    engine,
    transactions,
    references,
    source: ammoSource,
    lifecycle,
    ...(itemBirths ? { itemBirths } : {}),
    existingIds: [selected.sourceId, ...(includeInitialSeed ? [seedAmmo.sourceId] : [])],
    cacheActorIds: [PC, ...(includeInitialSeed ? [content.sourceNpcId] : [])],
    ...(options.withoutNative
      ? {}
      : {
          native: {
            objectType(id: string) {
              if (id === '0' || id === PC) return 'Pc'
              const entity =
                manager.entities.get(id) ?? (options.npcRuntimeIds ? ownership.owners.get(id)?.entity : undefined)
              if (!entity) throw Error('unknown actual finite object')
              return entity.base.type
            },
            pcLeader() {
              return null
            },
            weaponAmmoType() {
              throw Error('No weapon Source in finite Ammo fixture')
            },
            weaponAmmoConsumption() {
              throw Error('No weapon Source in finite Ammo fixture')
            },
            containerAmmo() {
              throw Error('No container-selection path in finite Ammo fixture')
            },
            multiplayerClient() {
              return false
            },
            invokeInsert() {
              throw Error('No destination Insert21 in debit-to-null fixture')
            },
            inventoryChanged(id: string | null, draft: any) {
              let applied = false
              draft.enlist({
                apply() {
                  fanout.push(id)
                  applied = true
                },
                rollback() {
                  if (applied) {
                    assert.equal(fanout.pop(), id)
                    applied = false
                  }
                },
              })
            },
          },
        }),
  })
  cell.current!.ammo = ammo
  itemBirths?.bindAmmoOwner(ammo)
  let quantityAtFault: number | null = null
  const invocation = { scriptId: 'finite-ammo:mutation', playerId: '0', triggererId: '0' },
    save = () =>
      jsonCopy({
        ammo: ammo.snapshot(),
        ownership: ownership.checkpointStates(),
        scripts: engine.snapshot(),
        references: references.snapshot(),
        ...(itemBirths ? { births: itemBirths.checkpoint() } : {}),
        ...(options.savedWeight ? { gold: gold.checkpoint() } : {}),
      }),
    prepare = (action: (draft: any) => void, fault?: Error) =>
      engine.prepareDraft((draft: any) => {
        action(draft)
        if (fault)
          draft.enlist({
            apply() {
              quantityAtFault = item.ammo.quantity
              throw fault
            },
            rollback() {},
          })
      })
  assert.equal(item.ammo.quantity, 20)
  assert.equal(item.ammo.type, 0)
  assert.equal(host.weight(item), normal ? Math.trunc((normal.catalog.templates[0].weight.base * 20) / 4) : 20)
  assert.equal(ownership.items.get(selected.sourceId).entity === item, true)
  return {
    manager,
    map,
    actor,
    ownership,
    transactions,
    lifecycle,
    engine,
    initial,
    references,
    ammoSource,
    host,
    ammo,
    item,
    id: selected.sourceId,
    raw: selected.raw,
    holder: content.stockId,
    control,
    hooks,
    fanout,
    invocation,
    save,
    prepare,
    attach,
    generator,
    entities,
    gold,
    maps,
    scope,
    normal,
    itemBirths,
    prototypeReceipt,
    startup,
    goldId,
    clothingId,
    get lastNormalFinal() {
      return lastNormalFinal
    },
    get quantityAtFault() {
      return quantityAtFault
    },
  }
}

test('genuine finite Ammo owner reads authored Source and stages partial debit weight with exact commit undo and fresh retry', async t => {
  const f = await fixture(t),
    before = f.save(),
    registry = f.manager.entities,
    records = f.ownership.items,
    token = f.ammo.sourceProjection(f.item)
  const tx = f.prepare(draft => {
    assert.equal(f.ammo.readObject('0', 0, draft, f.invocation), f.id)
    assert.equal(f.ammo.readQuantity('0', 0, draft, f.invocation), 20)
    assert.equal(f.ammo.transfer(f.holder, null, 3, 0, draft, f.invocation, f.id), true)
    assert.equal(f.ammo.quantity(f.id, draft), 17)
    assert.equal(f.host.weight(f.item, undefined, draft), 17)
    assert.equal(f.item.ammo.quantity, 20)
    assert.equal(f.ammo.readSourceProjection(token, f.item).source.raw.Ammo.quantity, 20)
  })
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.fanout, [])
  tx.commit()
  assert.equal(f.item.ammo.quantity, 17)
  assert.equal(f.ammo.quantity(f.id), 17)
  assert.equal(f.host.weight(f.item), 17)
  assert.equal(f.manager.entities === registry, true)
  assert.deepEqual([...f.ownership.items.keys()], [...records.keys()])
  for (const [id, record] of records)
    assert.equal(f.ownership.items.get(id) === record, true, 'quantity commit preserves each exact ItemRecord')
  assert.deepEqual(f.fanout, [f.holder, null])
  assert.throws(() => f.ammo.readSourceProjection(token, f.item), /expired|foreign|superseded/)
  tx.preflightRollback()
  tx.rollback()
  assert.equal(f.ownership.items === records, true)
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.fanout, [])
  assert.throws(
    () => f.ammo.readSourceProjection(token, f.item),
    /expired|foreign|superseded/,
    'logical undo must not revive an old capability',
  )
  const retry = f.prepare(draft => assert.equal(f.ammo.transfer(f.holder, null, 3, 0, draft, f.invocation, f.id), true))
  retry.commit()
  assert.equal(f.ammo.quantity(f.id), 17)
  retry.flushEffects()
  f.ammo.validateCurrent()
})

test('genuine finite Ammo insufficient debit refuses and Destroy2 veto retains the positive pile and physical ownership', async t => {
  const f = await fixture(t),
    before = f.save(),
    parent = f.ownership.itemView(f.id).parent
  const insufficient = f.prepare(draft =>
    assert.equal(f.ammo.transfer(f.holder, null, 21, 0, draft, f.invocation, f.id), false),
  )
  insufficient.commit()
  insufficient.flushEffects()
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.fanout, [])
  assert.deepEqual(f.hooks, [])
  f.control.veto = true
  const veto = f.prepare(draft => {
    assert.equal(f.ammo.transfer(f.holder, null, 20, 0, draft, f.invocation, f.id), true)
    assert.equal(f.ammo.quantity(f.id, draft), 20)
    assert.equal(f.lifecycle.isDestroyed(f.id, draft), false)
  })
  veto.commit()
  assert.deepEqual(f.hooks, [2])
  assert.equal(f.ammo.quantity(f.id), 20)
  assert.equal(f.item.ammo.quantity, 20)
  assert.equal(f.ownership.itemView(f.id).parent, parent)
  assert.equal(f.lifecycle.isDestroyed(f.id), false)
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.fanout, [f.holder, null])
  veto.rollback()
  assert.deepEqual(f.fanout, [])
  assert.deepEqual(f.save(), before)
})

test('genuine finite Ammo late participant failure undoes the real owner ledger fanout and Script RNG before retry', async t => {
  const f = await fixture(t),
    before = f.save(),
    registry = f.manager.entities,
    records = f.ownership.items,
    fault = new Error('last finite Ammo apply fault')
  const action = (draft: any) => {
    assert.equal(f.ammo.transfer(f.holder, null, 3, 0, draft, f.invocation, f.id), true)
    draft.invoke({ scriptId: 'finite-ammo:rng' })
  }
  const failed = f.prepare(action, fault)
  assert.throws(
    () => failed.commit(),
    error => error === fault,
  )
  assert.equal(f.quantityAtFault, 17, 'the later fault must observe the real Ammo metadata already applied')
  assert.equal(f.manager.entities === registry, true)
  assert.equal(f.ownership.items === records, true)
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.fanout, [])
  assert.equal(f.ammo.quantity(f.id), 20)
  const retry = f.prepare(action)
  assert.deepEqual(retry.candidate, failed.candidate)
  retry.commit()
  assert.equal(f.ammo.quantity(f.id), 17)
  assert.deepEqual(f.fanout, [f.holder, null])
  retry.rollback()
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.fanout, [])
})

test('genuine finite Ammo cached foreign-holder alias faults after actual Manager free and replacement instead of retargeting', async t => {
  const f = await fixture(t),
    old = f.item,
    lease = f.manager.captureEntityAllocation(old)
  assert.equal(f.ammo.cachedAmmo('0', 0), f.id)
  assert.equal(
    f.ownership.itemView(f.id).parent,
    f.holder,
    'cache actor and physical holder are deliberately different',
  )
  f.manager.removeEntity(old)
  assert.equal(lease.isCurrent(), false)
  assert.throws(() => f.ammo.cachedAmmo('0', 0), /incarnation|expired|changed|freed|reused|allocation/i)
  const replacement = f.attach(await f.manager.newEntity(f.id, structuredClone(f.raw)), f.id)
  assert.equal(f.manager.entities.get(f.id) === replacement, true)
  assert.equal(replacement.ammo.quantity, 20)
  assert.equal(f.actor.critter.arrowsId, f.id)
  assert.equal(lease.isCurrent(), false)
  assert.throws(() => f.ammo.quantity(f.id), /incarnation|expired|changed|freed|reused|allocation/i)
  assert.throws(() => f.ammo.cachedAmmo('0', 0), /incarnation|expired|changed|freed|reused|allocation/i)
  // The broken/replaced Reference world is intentional. No Source/checkpoint
  // approval is requested from it; actual allocation leases must refuse first.
})

test('explicit initial seed Source enrolls the original arrows without Dynamic and reads same-draft incoming weight', async t => {
  const f = await fixture(t, true),
    row = f.generator.copySource.children.find((row: any) => row.raw.Ammo),
    entity = f.entities.get(row.sourceId),
    npcId = f.generator.copySource.npc.sourceId,
    initial = row.raw.Ammo.quantity,
    before = f.save()
  assert.equal(f.host.nativeInventorySource(entity).type, 'Ammo')
  assert.equal(entity.base.flags.has('Dynamic'), row.raw.Base.flags.includes('Dynamic'))
  assert.equal(f.ammo.cachedAmmo(npcId, 0), row.sourceId)
  const prepared = f.prepare(draft => {
    assert.equal(f.ammo.transfer(npcId, null, 3, 0, draft, f.invocation, row.sourceId), true)
    assert.equal(f.ammo.quantity(row.sourceId, draft), initial - 3)
    assert.equal(f.host.nativeInventorySource(entity).prototypeId, 7058)
    assert.equal(f.ammo.transfer(f.holder, null, 3, 0, draft, f.invocation, f.id), true)
    const insertion = f.host.nativeItemInsertionHost(f.id, PC, draft)
    assert.equal(insertion.readIncomingWeight(), 17, 'room checks must use the same draft quantity')
  })
  prepared.commit()
  assert.equal(entity.ammo.quantity, initial - 3)
  assert.equal(f.host.nativeInventorySource(entity).prototypeId, 7058)
  prepared.rollback()
  assert.deepEqual(f.save(), before)
})

test('genuine normal Ammo joins the actual Owner Source and Reference world after create37 and same-draft debit', {
  skip: !normalAmmoEnabled,
}, async t => {
  const f = await fixture(t, false, { normalBirths: true }),
    before = f.save(),
    registry = f.manager.entities,
    records = f.ownership.items,
    used = () =>
      Object.fromEntries(Object.entries(f.manager.poolStats()).map(([name, v]: [string, any]) => [name, v.used])),
    pools = used()
  let born: any,
    id = '',
    reading: any
  const action = (draft: any) => {
    id = f.itemBirths.createAmmo(7038, 37, 'Owned', f.normal.point, draft)
    f.control.normalExpectedId = id
    born = f.itemBirths.pendingAmmoBirth(id, draft)
    reading = api.readPendingOriginalAmmoItemBirthMember(born.member, f.itemBirths, f.ownership, born.entity, draft)
    assert.equal(reading.constructionQuantity, 37)
    assert.equal(reading.sourceRaw.Ammo.quantity, 37)
    assert.equal(reading.template.sourceRaw.Ammo.quantity, 10)
    assert.equal(f.ownership.itemView(id, draft).entity === born.entity, true)
    assert.equal(f.manager.entities.has(id), false)
    assert.equal(f.ammo.transfer(id, null, 3, 0, draft, f.invocation, id), true)
    assert.equal(f.ammo.quantity(id, draft), 34)
    assert.equal(born.entity.ammo.quantity, 37)
    assert.equal(api.readAuthorityAmmoItemProjection(f.ammo, born.entity, draft).quantity, 34)
    assert.equal(
      f.host.weight(born.entity, undefined, draft),
      Math.trunc((f.normal.catalog.templates[0].weight.base * 34) / 4),
    )
  }
  const prepared = f.prepare(action)
  assert.deepEqual(f.save(), before)
  assert.equal(f.lastNormalFinal.registration.entityRegistry.has(id), true)
  prepared.commit()
  assert.equal(f.control.normalQuantityAtFinal, 34, 'genuine Reference finalizer must observe installed Owner quantity')
  assert.equal(f.manager.entities.get(id) === born.entity, true)
  assert.equal(f.ammo.quantity(id), 34)
  assert.equal(f.host.nativeInventorySource(born.entity).type, 'Ammo')
  assert.equal(f.ownership.itemView(id).map === f.map, true)
  assert.deepEqual(f.ownership.itemView(id).location, f.normal.point)
  assert.equal(f.ownership.itemView(id).parent, null)
  assert.equal(born.entity.base.flags.has('Dynamic'), true)
  assert.equal(f.references.allocationFor(born.entity).row.originKind, 'item-birth')
  const source = f.ammo.readSourceProjection(f.ammo.sourceProjection(born.entity), born.entity)
  assert.equal(source.source.initialQuantity, 37)
  assert.equal(source.quantity, 34)
  assert.equal(f.itemBirths.checkpoint().births[0].ammoQuantity, 37)
  f.prototypeReceipt.assertCurrent()
  assert.equal(f.normal.catalog.templates[0].sourceRaw.Ammo.quantity, 10)
  prepared.preflightRollback()
  prepared.rollback()
  assert.equal(f.manager.entities === registry, true)
  assert.equal(f.ownership.items === records, true)
  assert.deepEqual(f.save(), before)
  assert.deepEqual(used(), pools)
  assert.throws(() => f.ammo.quantity(id), /partition|expired|changed|unavailable|allocation/i)
  assert.throws(
    () => api.readPendingOriginalAmmoItemBirthMember(born.member, f.itemBirths, f.ownership, born.entity, {}),
    /pending|expired|unreviewed|revoked|scope|draft/i,
  )
  const retry = f.prepare(action)
  retry.commit()
  assert.equal(f.ammo.quantity(id), 34)
  retry.flushEffects()
  f.ammo.validateCurrent()
  f.prototypeReceipt.assertCurrent()
})

test('genuine normal Ammo late Reference-world failure restores allocation Source ledgers RNG and retries construction37', {
  skip: !normalAmmoEnabled,
}, async t => {
  const f = await fixture(t, false, { normalBirths: true }),
    before = f.save(),
    registry = f.manager.entities,
    records = f.ownership.items,
    pools = () =>
      Object.fromEntries(Object.entries(f.manager.poolStats()).map(([name, v]: [string, any]) => [name, v.used])),
    initialPools = pools(),
    fault = new Error('normal Ammo after actual Reference activation fault')
  let id = '',
    rejected: any
  const action = (draft: any) => {
    id = f.itemBirths.createAmmo(7038, 37, 'Owned', f.normal.point, draft)
    rejected = f.itemBirths.pendingAmmoBirth(id, draft)
    f.control.normalExpectedId = id
    assert.equal(f.ammo.transfer(id, null, 3, 0, draft, f.invocation, id), true)
    draft.invoke({ scriptId: 'finite-ammo:rng' })
  }
  f.control.normalFinalFault = fault
  const failed = f.prepare(action)
  assert.throws(
    () => failed.commit(),
    error => error === fault,
  )
  assert.equal(f.control.normalQuantityAtFinal, 34)
  assert.equal(f.manager.entities === registry, true)
  assert.equal(f.ownership.items === records, true)
  assert.deepEqual(f.save(), before)
  assert.deepEqual(pools(), initialPools)
  assert.deepEqual(f.fanout, [])
  assert.equal(f.itemBirths.reviewItem(rejected.entity), false)
  f.control.normalFinalFault = null
  const retry = f.prepare(action)
  assert.deepEqual(retry.candidate, failed.candidate)
  retry.commit()
  assert.equal(id, 'authority:item:1')
  assert.equal(f.ammo.quantity(id), 34)
  assert.equal(f.itemBirths.checkpoint().births[0].ammoQuantity, 37)
  assert.equal(f.references.allocationFor(rejected.entity).row.originKind, 'item-birth')
  retry.flushEffects()
  f.ammo.validateCurrent()
  f.prototypeReceipt.assertCurrent()
})

test('managed planning Ammo reads same-draft quantity and committed quantity through the defining owner', async t => {
  const f = await fixture(t),
    before = f.save()
  Object.defineProperty(f.ownership, 'nativePlanningAmmo', {
    configurable: true,
    value() {
      throw Error('public planning shadow dispatched')
    },
  })
  let retained: any
  try {
    const tx = f.prepare(draft => {
      retained = draft
      assert.deepEqual(api.readInventoryNativePlanningAmmo(f.ownership, f.item, draft), { quantity: 20, type: 0 })
      assert.equal(f.ammo.transfer(f.holder, null, 3, 0, draft, f.invocation, f.id), true)
      assert.deepEqual(api.readInventoryNativePlanningAmmo(f.ownership, f.item, draft), { quantity: 17, type: 0 })
      assert.deepEqual(api.readInventoryNativePlanningAmmo(f.ownership, f.item), { quantity: 20, type: 0 })
      assert.equal(f.item.ammo.quantity, 20)
    })
    tx.commit()
    assert.deepEqual(api.readInventoryNativePlanningAmmo(f.ownership, f.item), { quantity: 17, type: 0 })
    tx.preflightRollback()
    tx.rollback()
    assert.deepEqual(api.readInventoryNativePlanningAmmo(f.ownership, f.item), { quantity: 20, type: 0 })
    assert.throws(
      () => api.readInventoryNativePlanningAmmo(f.ownership, f.item, retained),
      /draft|transaction|active|expired|retired/i,
    )
    assert.deepEqual(f.save(), before)
  } finally {
    delete f.ownership.nativePlanningAmmo
  }
})

test('managed planning Ammo refuses forged owners and physical tampering without adopting unmanaged piles', async t => {
  const f = await fixture(t),
    source = f.generator.copySource.children.find((row: any) => row.raw.Ammo),
    unmanaged = f.entities.get(source.sourceId)
  assert.equal(api.readInventoryNativePlanningAmmo(f.ownership, unmanaged), null)
  let touches = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        touches++
        throw Error('foreign entity dispatched')
      },
    },
  )
  assert.throws(() => api.readInventoryNativePlanningAmmo(Object.create(f.ownership), supplier))
  assert.equal(touches, 0)
  try {
    f.item.ammo.quantity = 19
    assert.throws(
      () => api.readInventoryNativePlanningAmmo(f.ownership, f.item),
      /quantity|metadata|physical|changed|differ/i,
    )
  } finally {
    f.item.ammo.quantity = 20
  }
  f.ammo.validateCurrent()
})

test('declared inventory Ammo rejects uncaptured content before reading its public suppliers', async t => {
  const f = await fixture(t),
    options = Object.getOwnPropertyDescriptor(f.ammoSource, 'options')!.value
  let touches = 0
  const content = new Proxy(
    {},
    {
      get() {
        touches++
        throw Error('uncaptured equipment content dispatched')
      },
    },
  )
  const source = new api.AmmoSource({ ...options, sourceInventories: [content] })
  try {
    assert.throws(() => source.capture(f.item), /captured|content|equipment/i)
    assert.equal(touches, 0)
  } finally {
    source.dispose()
  }
  f.ammo.validateCurrent()
})

test('admitted NPC ammo caches resolve runtime and Source identities through debit and rollback', async t => {
  const f = await fixture(t, true, { npcRuntimeIds: true }),
    sourceId = f.generator.copySource.npc.sourceId,
    actor = f.ownership.owners.get(sourceId)!.entity,
    itemSource = f.generator.copySource.children.find((row: any) => row.raw.Ammo),
    quantity = itemSource.raw.Ammo.quantity,
    before = f.save()
  assert.notEqual(actor.id, sourceId)
  const tx = f.prepare(draft => {
    assert.equal(f.ammo.amount(actor.id, 0, draft), quantity)
    assert.equal(f.ammo.amount(sourceId, 0, draft), quantity)
    assert.equal(f.ammo.transfer(sourceId, null, 3, 0, draft, f.invocation, itemSource.sourceId), true)
    assert.equal(f.ammo.amount(actor.id, 0, draft), quantity - 3)
    assert.equal(f.ammo.amount(sourceId, 0, draft), quantity - 3)
  })
  tx.commit()
  assert.equal(f.ammo.quantity(itemSource.sourceId), quantity - 3)
  tx.preflightRollback()
  tx.rollback()
  assert.deepEqual(f.save(), before)
})

test('genuine Ammo Source supplier rejects replacement options and accessor substitution without dispatch', async t => {
  const f = await fixture(t),
    descriptor = Object.getOwnPropertyDescriptor(f.ammoSource, 'options')
  assert.ok(descriptor)
  assert.ok(Object.hasOwn(descriptor, 'value'))
  let reads = 0
  try {
    Object.defineProperty(f.ammoSource, 'options', { ...descriptor, value: Object.freeze({ ...descriptor.value }) })
    assert.throws(() => f.ammoSource.assertMetadataAlive(), /options|supplier|replaced/i)
    Object.defineProperty(f.ammoSource, 'options', {
      configurable: true,
      enumerable: descriptor.enumerable,
      get() {
        reads++
        return descriptor.value
      },
    })
    assert.throws(() => f.ammoSource.assertMetadataAlive(), /options|supplier|replaced/i)
    assert.equal(reads, 0, 'private producer admission must not invoke the replacement accessor')
  } finally {
    Object.defineProperty(f.ammoSource, 'options', descriptor)
  }
  f.ammoSource.assertMetadataAlive()
  f.ammo.validateCurrent()
})

test('genuine Ammo physical role retains immutable Source parent pose offsets and flags after direct-write repair', async t => {
  const f = await fixture(t),
    before = f.save(),
    projection = f.ownership.nativeItemSourceProjection(f.item),
    x = f.item.base.location.x
  assert.ok(projection, 'the genuine quantity owner must also enroll the native physical record before mutations')
  assert.equal(projection.parent, f.raw.Item.parent)
  assert.equal(projection.inventoryLocation, f.raw.Item.invLocation)
  assert.deepEqual(projection.location, f.raw.Base.location)
  assert.deepEqual(projection.offset, f.raw.Base.offset)
  assert.deepEqual(projection.flags, f.raw.Base.flags)
  assert.ok(
    Object.isFrozen(projection) &&
      Object.isFrozen(projection.location) &&
      Object.isFrozen(projection.offset) &&
      Object.isFrozen(projection.flags),
  )
  try {
    f.item.base.location.x = x + 1
    assert.throws(() => f.ownership.validateCurrent(), /pose|location|Source|ownership|content|registration|item/i)
  } finally {
    f.item.base.location.x = x
  }
  assert.deepEqual(f.save(), before)
  f.ammo.validateCurrent()
})

/** Declared owned held-state setup through actual Source/grid/Ownership writes.
 * Permission, native pickup and carry-tier side effects are not test claims. */
function createHeldNormalAmmo(f: any, basic: number, quantity: number, debit = 0): { id: string; entity: any } {
  let id = '',
    entity: any
  const prepared = f.prepare((draft: any) => {
    id = f.itemBirths.createAmmo(basic, quantity, 'Owned', f.normal.point, draft)
    entity = f.itemBirths.pendingAmmoBirth(id, draft).entity
    if (debit) assert.equal(f.ammo.transfer(id, null, debit, basic - 7038, draft, f.invocation, id), true)
    const host = f.host.nativeItemInsertionHost(id, PC, draft),
      grid = api.buildOriginalInventoryOccupancy(host.holderType, host.readEntries()),
      location = api.findOriginalInventoryLocation(grid, host.readIncomingFootprint())
    assert.ok(
      typeof location === 'number' && Number.isInteger(location) && location >= 0,
      'genuine Source icon fits the declared PC grid',
    )
    f.ownership.stageItemPickup(id, PC, draft)
    f.ownership.stageItemInsertion(id, PC, location, draft)
    assert.equal(f.ownership.itemView(id, draft).parent, PC)
  })
  prepared.commit()
  prepared.flushEffects()
  f.ammo.validateCurrent()
  return { id, entity }
}
function carryingWeight(f: any): number {
  const inventory = f.ownership.actorInventory()
  assert.equal(inventory.code, undefined)
  assert.equal(inventory.carrying.supported, true)
  return inventory.carrying.weight
}
/** An independent scalar oracle for the real initial generator pair. These
 * objects deliberately remain outside the mutable Ammo owner partition. */
function unmanagedSeedInvariant(f: any): () => void {
  const npcSource = f.generator.copySource.npc,
    source = f.generator.copySource.children.find((row: any) => row.raw.Ammo),
    item = f.entities.get(source.sourceId),
    actor = f.entities.get(npcSource.sourceId),
    record = f.ownership.items.get(source.sourceId),
    holder = f.ownership.owners.get(npcSource.sourceId),
    itemLease = f.manager.captureEntityAllocation(item),
    actorLease = f.manager.captureEntityAllocation(actor),
    slots = ['arrowsId', 'bulletsId', 'powerCellsId', 'fuelId'] as const
  assert.ok(item && actor && record && holder)
  assert.equal(record.mutableAmmo === true, false)
  assert.equal(item.ammo.quantity, source.raw.Ammo.quantity)
  assert.equal(item.item.parent, npcSource.sourceId)
  assert.equal(actor.critter.arrowsId, source.sourceId)
  const reference = (entity: any) => {
    const selected = f.references.allocationFor(entity),
      row = selected.row
    assert.equal(selected.actor === entity, true)
    assert.equal(row.active, true)
    assert.ok(
      ['initial-source', 'initial-modern', 'controlled'].includes(row.originKind),
      'unmanaged pair has genuine initial Reference origin',
    )
    return {
      key: row.key,
      originKind: row.originKind,
      originKey: row.originKey,
      incarnation: row.incarnation,
      handle: { low: row.handle.low, high: row.handle.high },
    }
  }
  const image = () => ({
    quantity: item.ammo.quantity,
    type: item.ammo.type,
    parent: item.item.parent,
    inventory: actor.critter.inventory.map((row: any) => ({ id: row.id, slot: row.slot })),
    inventoryIndex: actor.critter.inventoryIndex,
    caches: slots.map(slot => ({
      slot,
      present: Object.hasOwn(actor.critter, slot),
      available: actor.critter[slot] !== undefined,
      value: actor.critter[slot],
    })),
  })
  const initial = image(),
    itemReference = reference(item),
    actorReference = reference(actor)
  const check = () => {
    assert.equal(f.manager.entities.get(item.id) === item, true)
    assert.equal(f.manager.entities.get(actor.id) === actor, true)
    assert.equal(itemLease.isCurrent(), true)
    assert.equal(actorLease.isCurrent(), true)
    assert.equal(f.ownership.items.get(source.sourceId) === record, true)
    assert.equal(f.ownership.owners.get(npcSource.sourceId) === holder, true)
    assert.equal(api.readInventoryUnmanagedInitialAmmo(f.ownership, record), true)
    assert.equal(api.readInventoryUnmanagedInitialAmmoActor(f.ownership, holder), true)
    assert.equal(
      api.matchesOriginalGeneratorDocument(item, source.raw),
      true,
      'initial Ammo still matches its genuine native Source document',
    )
    assert.equal(
      api.matchesOriginalGeneratorDocument(actor, npcSource.raw),
      true,
      'initial NPC still matches its genuine native Source document',
    )
    assert.deepEqual(
      image(),
      initial,
      'unmanaged initial quantity parent dense inventory and literal cache facts survive restore',
    )
    assert.deepEqual(reference(item), itemReference)
    assert.deepEqual(reference(actor), actorReference)
    const snapshot = f.ammo.snapshot()
    assert.equal(
      snapshot.quantities.some((row: any) => row.id === source.sourceId),
      false,
      'restore must not adopt unmanaged initial quantity',
    )
    assert.equal(
      snapshot.caches.some((row: any) => row.id === npcSource.sourceId),
      false,
      'restore must not adopt unmanaged initial cache actor',
    )
    assert.throws(() => f.ammo.quantity(source.sourceId), /partition|enrolled|unavailable|allocation/i)
    assert.throws(() => f.ammo.cachedAmmo(npcSource.sourceId, 0), /actor|partition|enrolled|unavailable|cache/i)
  }
  check()
  return check
}

/** This is a real service restore, not a Script draft or a Source-role DTO. */
function prepareNormalAmmoRestore(f: any, saved: any) {
  const assertUnmanaged = unmanagedSeedInvariant(f)
  const hint = api.prepareAuthorityAmmoSavedChange(f.ammo, saved.ammo),
    changed = api.readAuthorityAmmoSavedChange(f.ammo, hint),
    sectors = new api.AuthoritySectorPlacement()
  assert.equal(changed, true, 'coarse v1 explicitly invalidates every declared Ammo image')
  let itemResources: any,
    goldResources: any,
    registration: any,
    item: any,
    currency: any,
    referenceUniverse: any,
    references: any,
    ammo: any,
    scripts: any,
    sector: any
  let applied = 0,
    published = false,
    closed = false
  const participants: any[] = []
  const discard = () => {
    if (closed || published) return
    if (applied) throw Error('restore participants must roll back before disposal')
    ammo?.discard()
    if (registration) f.ammo.discardPreparingWorld(registration)
    references?.discard()
    if (!references) referenceUniverse?.dispose()
    scripts?.rollback()
    itemResources?.discard()
    goldResources?.discard()
    closed = true
  }
  const rollback = () => {
    while (applied) participants[--applied].rollback()
    assertUnmanaged()
  }
  try {
    itemResources = f.itemBirths.stageRestore(saved.births, saved.ownership)
    goldResources = f.gold.stageRestore(saved.gold, saved.ownership)
    registration = f.transactions.prepareRegistration([...itemResources.allocations, ...goldResources.allocations])
    item = itemResources.prepare(registration, sectors)
    currency = goldResources.prepare(sectors, item.universe, registration, undefined, undefined, changed)
    referenceUniverse = api.captureAuthorityReferenceUniverse({
      initial: f.initial,
      itemBirths: f.itemBirths,
      gold: f.gold,
      registration,
      ownershipUniverse: currency.universe,
      goldOwnershipUniverse: currency.universe,
    })
    references = f.references.prepareRestore(
      saved.references,
      registration.entityRegistry,
      referenceUniverse,
      registration,
    )
    assert.ok(currency.ownership.terrainFlags, 'actual physical Ownership proof is required')
    ammo = f.ammo.prepareRestore(saved.ammo, {
      registration,
      registry: registration.entityRegistry,
      ownership: currency.ownership.terrainFlags,
      references: references.allocations,
      universe: currency.universe,
      itemBirths: item,
      savedChange: hint,
    })
    assert.ok(ammo.weightView, 'only a successful actual saved restore mints its prepared weight view')
    const context = Object.freeze({ owner: f.ammo, view: ammo.weightView })
    f.ownership.validateCheckpointWeight(
      saved.ownership,
      f.startup.carryCapacity,
      currency.universe,
      undefined,
      context,
    )
    sector = sectors.prepare()
    scripts = f.engine.prepareRestore(saved.scripts, (id: string) => {
      const born = item.getObject(id)
      if (born !== undefined) return born
      const gold = currency.getObject(id)
      return gold === undefined ? f.engine.host.getObject(id) : gold
    })
    assertUnmanaged()
    const referenceJoin = {
      apply() {
        let installed = false
        try {
          references.apply()
          installed = true
          api.activateAuthorityAmmoReferences(f.ammo)
          f.ammo.validateCurrent()
          f.itemBirths.validateCurrent()
          f.gold.validateCurrent()
        } catch (error) {
          if (installed) {
            references.preflightRollback()
            references.rollback()
          }
          throw error
        }
      },
      rollback() {
        references.preflightRollback()
        references.rollback()
      },
    }
    participants.push(
      registration,
      currency.ownership,
      sector,
      item.metadata,
      currency.currency,
      ammo,
      {
        apply() {
          scripts.commit()
        },
        rollback() {
          scripts.rollback()
        },
      },
      referenceJoin,
    )
    return {
      registration,
      item,
      currency,
      references,
      ammo,
      hint,
      context,
      get published() {
        return published
      },
      read(entity: any) {
        return api.readAuthorityAmmoRestoreWeightQuantity(f.ammo, ammo.weightView, entity, currency.universe)
      },
      apply(afterReferences?: () => void) {
        if (closed || published || applied) throw Error('restore apply requires its fresh prepared participant')
        try {
          references.preflightApply()
          for (const participant of participants) {
            participant.apply()
            applied++
          }
          assertUnmanaged()
          afterReferences?.()
        } catch (error) {
          rollback()
          throw error
        }
      },
      rollback,
      publish() {
        if (applied !== participants.length || closed || published)
          throw Error('only applied normal restore may publish')
        registration.publish()
        ammo.publish()
        references.publish()
        references.discard()
        scripts.flushEffects()
        published = true
        assertUnmanaged()
      },
      discard,
    }
  } catch (error) {
    rollback()
    discard()
    throw error
  }
}

test('genuine retained normal Ammo restores saved34 rather than construction37 at source carrying capacity4000', {
  skip: !normalAmmoEnabled,
}, async t => {
  const f = await fixture(t, false, { normalBirths: true, savedWeight: true })
  assert.equal(f.startup.carryCapacity, 4000)
  assert.equal(f.gold.checkpoint().quantities.length, 2)
  const filler = createHeldNormalAmmo(f, 7039, 15808),
    beforeTarget = f.save(),
    target = createHeldNormalAmmo(f, 7038, 37, 3),
    saved = f.save(),
    declaration = saved.births.births.find((row: any) => row.id === target.id),
    allocation = f.manager.captureEntityAllocation(target.entity)
  assert.equal(f.ammo.quantity(filler.id), 15808)
  assert.equal(f.host.weight(filler.entity), 3952)
  assert.equal(declaration.ammoQuantity, 37)
  assert.equal(f.ammo.quantity(target.id), 34)
  assert.equal(carryingWeight(f), 4000)
  assert.deepEqual(saved.gold, beforeTarget.gold, 'both sorted real Gold rows must remain unchanged')
  const rewind = prepareNormalAmmoRestore(f, beforeTarget)
  rewind.apply()
  rewind.publish()
  assert.equal(f.manager.entities.get(target.id) === target.entity, true)
  assert.equal(allocation.isCurrent(), true)
  assert.equal(f.itemBirths.isActive(target.id), false)
  assert.equal(
    f.ammo.snapshot().quantities.some((row: any) => row.id === target.id),
    false,
  )
  assert.equal(
    target.entity.ammo.quantity,
    37,
    'retained inactive allocation restores its genuine construction quantity',
  )
  const before = f.save(),
    restore = prepareNormalAmmoRestore(f, saved)
  try {
    assert.deepEqual(f.save(), before, 'preparing saved weight must not install its quantities or physical ownership')
    assert.equal(target.entity.ammo.quantity, 37)
    assert.equal(restore.read(target.entity).quantity, 34)
    assert.equal(f.host.weight(target.entity, restore.currency.universe, undefined, restore.context), 8)
    assert.equal(
      3952 + 40 + Math.trunc(target.entity.ammo.quantity / 4),
      4001,
      'the live/construction substitute would wrongly fail',
    )
    restore.apply()
    assert.equal(f.ammo.quantity(target.id), 34)
    assert.equal(f.ownership.itemView(target.id).parent, PC)
    assert.equal(carryingWeight(f), 4000)
    assert.equal(f.manager.entities.get(target.id) === target.entity, true)
    assert.equal(allocation.isCurrent(), true)
    assert.deepEqual(f.save(), saved)
    assert.equal(f.itemBirths.checkpoint().births.find((row: any) => row.id === target.id).ammoQuantity, 37)
    restore.publish()
    assert.throws(() => restore.read(target.entity), /foreign|closed|superseded|prepared|expired/i)
  } finally {
    if (!restore.published) restore.rollback()
    restore.discard()
  }
})

test('genuine fresh normal Ammo restore authenticates constructor37 and saved34 through real Source References and weight', {
  skip: !normalAmmoEnabled,
}, async t => {
  const old = await fixture(t, false, { normalBirths: true, savedWeight: true })
  createHeldNormalAmmo(old, 7039, 15808)
  const target = createHeldNormalAmmo(old, 7038, 37, 3),
    saved = old.save(),
    fresh = await fixture(t, false, { normalBirths: true, savedWeight: true }),
    before = fresh.save(),
    restore = prepareNormalAmmoRestore(fresh, saved),
    entity = restore.registration.entityRegistry.get(target.id)
  assert.ok(entity)
  assert.equal(fresh.manager.entities.has(target.id), false)
  assert.equal(entity === target.entity, false)
  try {
    assert.deepEqual(fresh.save(), before)
    assert.equal(entity.ammo.quantity, 37)
    assert.equal(restore.read(entity).quantity, 34)
    assert.equal(fresh.host.weight(entity, restore.currency.universe, undefined, restore.context), 8)
    const member = restore.item.ammoBirthMembers().find((row: any) => row.entity === entity),
      facts = api.readOriginalAmmoItemBirthMember(
        member.member,
        fresh.itemBirths,
        fresh.ownership,
        entity,
        restore.registration,
      )
    assert.equal(facts.constructionQuantity, 37)
    assert.equal(facts.sourceRaw.Ammo.quantity, 37)
    assert.throws(
      () => api.assertAuthorityAmmoRestoreWeight(old.ammo, restore.ammo.weightView, restore.currency.universe),
      /foreign|closed|superseded|actual|owner/i,
    )
    assert.throws(
      () => api.assertAuthorityAmmoRestoreWeight(fresh.ammo, { ...restore.ammo.weightView }, restore.currency.universe),
      /foreign|closed|superseded|actual|owner/i,
    )
    assert.throws(
      () => api.assertAuthorityAmmoRestoreWeight(fresh.ammo, restore.ammo.weightView, { ...restore.currency.universe }),
      /foreign|closed|superseded|actual|universe/i,
    )
    restore.apply()
    assert.equal(fresh.ammo.quantity(target.id), 34)
    assert.equal(fresh.ownership.itemView(target.id).parent, PC)
    assert.equal(carryingWeight(fresh), 4000)
    assert.equal(fresh.references.allocationFor(entity).row.originKind, 'item-birth')
    assert.deepEqual(fresh.save(), saved)
    fresh.prototypeReceipt.assertCurrent()
    restore.publish()
    assert.equal(fresh.host.nativeInventorySource(entity).type, 'Ammo')
    assert.throws(() => restore.read(entity), /foreign|closed|superseded|prepared|expired/i)
  } finally {
    if (!restore.published) restore.rollback()
    restore.discard()
  }
})

test('genuine Ammo saved-change hints conservatively dirty identical and changed images without state writes', async t => {
  const f = await fixture(t),
    before = f.save(),
    registry = f.manager.entities,
    records = f.ownership.items,
    source = f.ammo.sourceProjection(f.item),
    snapshot = f.ammo.snapshot(),
    image = jsonCopy(snapshot),
    changed = jsonCopy(snapshot)
  changed.quantities.find((row: any) => row.id === f.id).quantity = 17
  const sameHint = api.prepareAuthorityAmmoSavedChange(f.ammo, snapshot),
    changedHint = api.prepareAuthorityAmmoSavedChange(f.ammo, changed)
  assert.ok(Object.isFrozen(sameHint))
  assert.deepEqual(Object.keys(sameHint).sort(), ['profile', 'version'])
  assert.equal(sameHint.profile, 'authority-ammo-saved-change-v1')
  assert.equal(sameHint.version, 1)
  assert.equal(
    api.readAuthorityAmmoSavedChange(f.ammo, sameHint),
    true,
    'v1 remains conservatively dirty even for the same active image',
  )
  assert.equal(api.readAuthorityAmmoSavedChange(f.ammo, changedHint), true)
  assert.deepEqual(snapshot, image, 'hint acquisition must not rewrite the supplied snapshot')
  assert.equal(f.manager.entities === registry, true)
  assert.equal(f.ownership.items === records, true)
  assert.equal(f.item.ammo.quantity, 20)
  assert.equal(f.ammo.readSourceProjection(source, f.item).quantity, 20)
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.hooks, [])
  assert.deepEqual(f.fanout, [])
})

test('genuine Ammo saved-change rejects cloned foreign and proxy hints before its real Source Host supplier', async t => {
  const f = await fixture(t),
    other = await fixture(t),
    before = f.save(),
    otherBefore = other.save(),
    hint = api.prepareAuthorityAmmoSavedChange(f.ammo, f.ammo.snapshot()),
    foreign = api.prepareAuthorityAmmoSavedChange(other.ammo, other.ammo.snapshot()),
    descriptor = Object.getOwnPropertyDescriptor(f.host, 'options'),
    supplierFault = new Error('saved hint reached actual Host supplier')
  assert.ok(descriptor && Object.hasOwn(descriptor, 'value'))
  assert.equal(api.readAuthorityAmmoSavedChange(other.ammo, foreign), true)
  let reads = 0,
    traps = 0
  const proxy = new Proxy(hint, {
    get() {
      traps++
      throw Error('unminted hint get')
    },
    getPrototypeOf() {
      traps++
      throw Error('unminted hint prototype')
    },
    ownKeys() {
      traps++
      throw Error('unminted hint keys')
    },
  })
  try {
    Object.defineProperty(f.host, 'options', {
      configurable: true,
      enumerable: descriptor.enumerable,
      get() {
        reads++
        throw supplierFault
      },
    })
    for (const invalid of [{ ...hint }, foreign, proxy])
      assert.throws(() => api.readAuthorityAmmoSavedChange(f.ammo, invalid), /foreign|stale|saved.*hint/i)
    assert.equal(reads, 0, 'unminted/foreign admission must precede the actual captured Source-to-Host call')
    assert.equal(traps, 0, 'hint admission must not inspect a Proxy')
    assert.throws(
      () => api.readAuthorityAmmoSavedChange(f.ammo, hint),
      (error: any) => error === supplierFault,
    )
    assert.ok(
      reads > 0,
      'the same genuine hint must reach that real supplier, proving the negative control was not inert',
    )
  } finally {
    Object.defineProperty(f.host, 'options', descriptor)
  }
  assert.equal(api.readAuthorityAmmoSavedChange(f.ammo, hint), true)
  assert.deepEqual(f.save(), before)
  assert.deepEqual(other.save(), otherBefore)
})

test('genuine Ammo saved-change hints refuse active execution and never revive after real commit and logical rollback', async t => {
  const f = await fixture(t),
    before = f.save(),
    hint = api.prepareAuthorityAmmoSavedChange(f.ammo, before.ammo)
  let active = 0
  const script = f.prepare((draft: any) => {
    const phase = Object.getOwnPropertyDescriptor(f.engine, 'phase')
    assert.ok(phase && Object.hasOwn(phase, 'value'))
    assert.notEqual(phase.value, 'idle', 'this is actual engine activity, not a forged metadata field')
    assert.throws(() => api.readAuthorityAmmoSavedChange(f.ammo, hint), /idle|engine/i)
    assert.throws(() => api.prepareAuthorityAmmoSavedChange(f.ammo, before.ammo), /idle|engine|draft|busy|operation/i)
    active++
    draft.invoke({ scriptId: 'finite-ammo:rng' })
  })
  assert.equal(active, 1)
  assert.deepEqual(f.save(), before)
  script.commit()
  assert.equal(f.ammo.quantity(f.id), 20, 'engine-only commit leaves the Ammo state unchanged')
  assert.throws(() => api.readAuthorityAmmoSavedChange(f.ammo, hint), /superseded|stale|engine|changed/i)
  script.preflightRollback()
  script.rollback()
  assert.deepEqual(f.save(), before)
  assert.throws(
    () => api.readAuthorityAmmoSavedChange(f.ammo, hint),
    /superseded|stale|engine|changed/i,
    'logical Script rewind must not revive an old hint',
  )
  const quantityHint = api.prepareAuthorityAmmoSavedChange(f.ammo, f.ammo.snapshot())
  const quantity = f.prepare((draft: any) => {
    assert.equal(f.ammo.transfer(f.holder, null, 3, 0, draft, f.invocation, f.id), true)
  })
  assert.throws(() => api.readAuthorityAmmoSavedChange(f.ammo, quantityHint), /foreign|stale|operation|engine|changed/i)
  quantity.commit()
  assert.equal(f.ammo.quantity(f.id), 17)
  assert.throws(
    () => api.readAuthorityAmmoSavedChange(f.ammo, quantityHint),
    /foreign|stale|superseded|engine|changed/i,
  )
  quantity.preflightRollback()
  quantity.rollback()
  assert.deepEqual(f.save(), before)
  assert.throws(
    () => api.readAuthorityAmmoSavedChange(f.ammo, quantityHint),
    /foreign|stale|superseded|engine|changed/i,
    'physical quantity undo must not revive an old hint',
  )
  const fresh = api.prepareAuthorityAmmoSavedChange(f.ammo, f.ammo.snapshot())
  assert.equal(api.readAuthorityAmmoSavedChange(f.ammo, fresh), true)
  f.ammo.validateCurrent()
})

test('genuine Ammo saved-change snapshot parsing requires bounded own DATA without invoking accessors or Proxy traps', async t => {
  const f = await fixture(t),
    before = f.save(),
    snapshot = f.ammo.snapshot(),
    bad: any[] = []
  const change = (edit: (image: any) => void) => {
    const image = jsonCopy(snapshot)
    edit(image)
    bad.push(image)
  }
  change(image => {
    image.version = 2
  })
  change(image => {
    image.extra = true
  })
  change(image => {
    image.quantities.push({ ...image.quantities[0] })
  })
  change(image => {
    image.quantities[0].quantity = -1
  })
  change(image => {
    image.quantities[0].quantity = 0x80000000
  })
  change(image => {
    image.quantities[0].quantity = 1.5
  })
  change(image => {
    image.quantities[0].type = 4
  })
  change(image => {
    delete image.quantities[0]
  })
  change(image => {
    image.caches[0].fields.pop()
  })
  change(image => {
    image.caches[0].fields[0].slot = 'invented'
  })
  change(image => {
    image.caches[0].fields[0].available = false
    image.caches[0].fields[0].value = f.id
  })
  for (const image of bad)
    assert.throws(() => api.prepareAuthorityAmmoSavedChange(f.ammo, image), /saved Ammo|Ammo checkpoint/i)
  let getters = 0,
    traps = 0
  const root = jsonCopy(snapshot),
    row = jsonCopy(snapshot)
  Object.defineProperty(root, 'quantities', {
    enumerable: true,
    configurable: true,
    get() {
      getters++
      return snapshot.quantities
    },
  })
  Object.defineProperty(row.quantities[0], 'quantity', {
    enumerable: true,
    configurable: true,
    get() {
      getters++
      return 20
    },
  })
  const proxy = new Proxy(snapshot, {
    get() {
      traps++
      throw Error('snapshot get')
    },
    getPrototypeOf() {
      traps++
      throw Error('snapshot prototype')
    },
    ownKeys() {
      traps++
      throw Error('snapshot keys')
    },
  })
  for (const image of [root, row, proxy])
    assert.throws(() => api.prepareAuthorityAmmoSavedChange(f.ammo, image), /saved Ammo|Ammo checkpoint/i)
  assert.equal(getters, 0)
  assert.equal(traps, 0)
  assert.deepEqual(f.save(), before)
  assert.deepEqual(snapshot, before.ammo)
  assert.equal(api.readAuthorityAmmoSavedChange(f.ammo, api.prepareAuthorityAmmoSavedChange(f.ammo, snapshot)), true)
})

test('genuine unmanaged initial Ammo and cache actor retain their actual constructor records and Reference origin', async t => {
  const f = await fixture(t),
    source = f.generator.copySource.children.find((row: any) => row.raw.Ammo),
    item = f.entities.get(source.sourceId),
    actor = f.entities.get(f.generator.copySource.npc.sourceId),
    record = f.ownership.items.get(source.sourceId),
    holder = f.ownership.owners.get(actor.sourcePath),
    before = f.save()
  assert.ok(item && actor && record && holder)
  assert.equal(record.entity === item, true)
  assert.equal(holder.entity === actor, true)
  assert.equal(item.ammo.quantity, source.raw.Ammo.quantity)
  assert.equal(actor.critter.arrowsId, source.sourceId)
  assert.equal(api.readInventoryUnmanagedInitialAmmo(f.ownership, record), true)
  assert.equal(api.readInventoryUnmanagedInitialAmmoActor(f.ownership, holder), true)
  for (const entity of [item, actor]) {
    const reference = f.references.allocationFor(entity)
    assert.equal(reference.actor === entity, true)
    assert.equal(reference.row.active, true)
    assert.ok(
      ['initial-source', 'initial-modern', 'controlled'].includes(reference.row.originKind),
      'the fixture independently has a genuine selected initial-origin allocation',
    )
  }
  assert.throws(
    () => f.ammo.quantity(source.sourceId),
    /partition|enrolled|unavailable|allocation/i,
    'an unmanaged role must not grant quantity execution',
  )
  assert.throws(
    () => f.ammo.cachedAmmo(actor.sourcePath, 0),
    /actor|partition|enrolled|unavailable|cache/i,
    'an unmanaged role must not grant cache execution',
  )
  assert.deepEqual(f.save(), before)
})

test('genuine unmanaged initial readers reject cloned foreign accessor and Proxy records without dispatch', async t => {
  const f = await fixture(t),
    other = await fixture(t),
    source = f.generator.copySource.children.find((row: any) => row.raw.Ammo),
    otherSource = other.generator.copySource.children.find((row: any) => row.raw.Ammo),
    item = f.ownership.items.get(source.sourceId),
    actor = f.ownership.owners.get(f.generator.copySource.npc.sourceId),
    foreignItem = other.ownership.items.get(otherSource.sourceId),
    foreignActor = other.ownership.owners.get(other.generator.copySource.npc.sourceId),
    before = f.save(),
    otherBefore = other.save()
  assert.equal(api.readInventoryUnmanagedInitialAmmo(f.ownership, item), true)
  assert.equal(api.readInventoryUnmanagedInitialAmmoActor(f.ownership, actor), true)
  assert.equal(api.readInventoryUnmanagedInitialAmmo(other.ownership, foreignItem), true)
  assert.equal(api.readInventoryUnmanagedInitialAmmoActor(other.ownership, foreignActor), true)
  let getters = 0,
    traps = 0
  const itemGetter = { ...item },
    actorGetter = { ...actor }
  for (const value of [itemGetter, actorGetter])
    Object.defineProperty(value, 'entity', {
      enumerable: true,
      configurable: true,
      get() {
        getters++
        throw Error('unknown initial record entity getter')
      },
    })
  const proxy = (value: any) =>
    new Proxy(value, {
      get() {
        traps++
        throw Error('unknown record get')
      },
      getPrototypeOf() {
        traps++
        throw Error('unknown record prototype')
      },
      ownKeys() {
        traps++
        throw Error('unknown record keys')
      },
    })
  for (const value of [{ ...item }, foreignItem, itemGetter, proxy(item)])
    assert.equal(api.readInventoryUnmanagedInitialAmmo(f.ownership, value), false)
  for (const value of [{ ...actor }, foreignActor, actorGetter, proxy(actor)])
    assert.equal(api.readInventoryUnmanagedInitialAmmoActor(f.ownership, value), false)
  assert.equal(getters, 0)
  assert.equal(traps, 0)
  assert.deepEqual(f.save(), before)
  assert.deepEqual(other.save(), otherBefore)
})

test('genuine unmanaged initial readers refuse changed seed quantity and literal cache before cleanup repair', async t => {
  const f = await fixture(t),
    source = f.generator.copySource.children.find((row: any) => row.raw.Ammo),
    item = f.entities.get(source.sourceId),
    actor = f.entities.get(f.generator.copySource.npc.sourceId),
    record = f.ownership.items.get(source.sourceId),
    holder = f.ownership.owners.get(actor.sourcePath),
    quantity = item.ammo.quantity,
    cache = actor.critter.arrowsId,
    before = f.save()
  assert.equal(api.readInventoryUnmanagedInitialAmmo(f.ownership, record), true)
  assert.equal(api.readInventoryUnmanagedInitialAmmoActor(f.ownership, holder), true)
  assert.equal(quantity, source.raw.Ammo.quantity)
  assert.ok(quantity > 0)
  assert.notEqual(cache, f.id)
  try {
    item.ammo.quantity = quantity - 1
    actor.critter.arrowsId = f.id
    assert.equal(item.ammo.quantity, quantity - 1)
    assert.equal(actor.critter.arrowsId, f.id)
    assert.throws(
      () => api.readInventoryUnmanagedInitialAmmo(f.ownership, record),
      /immutable|quantity|subtype|initial/i,
    )
    assert.throws(() => api.readInventoryUnmanagedInitialAmmoActor(f.ownership, holder), /immutable|cache|initial/i)
    // Both refusals are observed while the actual malformed fields remain.
    assert.equal(item.ammo.quantity, quantity - 1)
    assert.equal(actor.critter.arrowsId, f.id)
  } finally {
    item.ammo.quantity = quantity
    actor.critter.arrowsId = cache
  }
  assert.deepEqual(f.save(), before)
})

test('genuine managed stock Ammo and controlled PC cannot be skipped as unmanaged initial rows', async t => {
  const f = await fixture(t),
    record = f.ownership.items.get(f.id),
    actor = f.ownership.owners.get(PC),
    before = f.save()
  assert.equal(record.entity === f.item, true)
  assert.equal(record.mutableAmmo, true)
  assert.equal(f.ammo.quantity(f.id), 20)
  assert.equal(f.ammo.cachedAmmo('0', 0), f.id)
  assert.equal(actor.entity === f.actor, true)
  assert.equal(api.readInventoryUnmanagedInitialAmmo(f.ownership, record), false)
  assert.equal(api.readInventoryUnmanagedInitialAmmoActor(f.ownership, actor), false)
  assert.deepEqual(f.save(), before)
})

test('genuine quantity-only Ammo restore late Reference fault undoes one inventory revision and retries saved34', {
  skip: !normalAmmoEnabled,
}, async t => {
  const f = await fixture(t, false, { normalBirths: true, savedWeight: true })
  createHeldNormalAmmo(f, 7039, 15808)
  const target = createHeldNormalAmmo(f, 7038, 37, 3),
    saved = f.save(),
    fault = new Error('saved Ammo fault after real Reference activation')
  const later = f.prepare((draft: any) => {
    assert.equal(f.ammo.transfer(target.id, null, 3, 0, draft, f.invocation, target.id), true)
    draft.invoke({ scriptId: 'finite-ammo:rng' })
  })
  later.commit()
  later.flushEffects()
  const before = f.save(),
    registry = f.manager.entities,
    records = f.ownership.items,
    revision = f.ownership.lifecycleRevision,
    pools = () =>
      Object.fromEntries(
        Object.entries(f.manager.poolStats()).map(([name, value]: [string, any]) => [name, value.used]),
      ),
    beforePools = pools(),
    lease = f.manager.captureEntityAllocation(target.entity),
    restore = prepareNormalAmmoRestore(f, saved)
  assert.equal(f.ammo.quantity(target.id), 31)
  assert.equal(carryingWeight(f), 3999)
  assert.notEqual(before.scripts.rng, saved.scripts.rng, 'the real restore must also rewind an observed RNG change')
  assert.deepEqual(
    before.ownership,
    saved.ownership,
    'physical inventory shape is unchanged: only Ammo quantity and Script state differ',
  )
  assert.deepEqual(before.gold, saved.gold)
  assert.deepEqual(before.births, saved.births)
  assert.equal(restore.read(target.entity).quantity, 34)
  assert.equal(target.entity.ammo.quantity, 31)
  let reached = false
  try {
    assert.throws(
      () =>
        restore.apply(() => {
          reached = true
          assert.equal(
            target.entity.ammo.quantity,
            34,
            'saved quantity is physically installed before the injected fault',
          )
          assert.equal(f.ammo.quantity(target.id), 34)
          assert.equal(carryingWeight(f), 4000)
          const reference = f.references.allocationFor(target.entity)
          assert.equal(reference.actor === target.entity, true)
          assert.equal(reference.row.active, true)
          assert.equal(reference.row.originKind, 'item-birth')
          assert.equal(f.engine.snapshot().rng, saved.scripts.rng)
          assert.equal(
            f.ownership.lifecycleRevision,
            revision + 1,
            'one genuine coarse Ammo hint joins the single Gold/Ownership revision',
          )
          assert.deepEqual(f.save(), saved)
          assert.throws(
            () => restore.read(target.entity),
            /foreign|closed|superseded|prepared|expired/i,
            'apply expires the prepared weight view',
          )
          throw fault
        }),
      (error: any) => error === fault,
    )
    assert.equal(reached, true, 'the failure must occur after actual Reference activation and Source closes')
  } finally {
    restore.rollback()
    restore.discard()
  }
  assert.equal(f.manager.entities === registry, true)
  assert.equal(f.ownership.items === records, true)
  assert.equal(lease.isCurrent(), true)
  assert.deepEqual(pools(), beforePools)
  assert.equal(f.ownership.lifecycleRevision, revision, 'full undo restores the exact previous inventory revision')
  assert.equal(f.ammo.quantity(target.id), 31)
  assert.deepEqual(f.save(), before)
  assert.throws(
    () => restore.read(target.entity),
    /foreign|closed|superseded|prepared|expired/i,
    'undo/discard cannot revive the expired view',
  )
  const retry = prepareNormalAmmoRestore(f, saved)
  try {
    assert.equal(retry.read(target.entity).quantity, 34)
    retry.apply(() => assert.equal(f.ownership.lifecycleRevision, revision + 1))
    assert.equal(f.ammo.quantity(target.id), 34)
    assert.equal(carryingWeight(f), 4000)
    assert.deepEqual(f.save(), saved)
    retry.publish()
  } finally {
    if (!retry.published) retry.rollback()
    retry.discard()
  }
  assert.equal(f.ownership.lifecycleRevision, revision + 1)
  assert.equal(lease.isCurrent(), true)
  assert.equal(f.itemBirths.checkpoint().births.find((row: any) => row.id === target.id).ammoQuantity, 37)
})

test('genuine retained Ammo retirement permits only scoped Source metadata and undoes its late Reference fault', {
  skip: !normalAmmoEnabled,
}, async t => {
  const f = await fixture(t, false, { normalBirths: true, savedWeight: true })
  createHeldNormalAmmo(f, 7039, 15808)
  const beforeTarget = f.save(),
    target = createHeldNormalAmmo(f, 7038, 37, 3),
    before = f.save(),
    registry = f.manager.entities,
    records = f.ownership.items,
    revision = f.ownership.lifecycleRevision,
    lease = f.manager.captureEntityAllocation(target.entity),
    fault = new Error('retired Ammo fault after actual Reference join'),
    pools = () =>
      Object.fromEntries(
        Object.entries(f.manager.poolStats()).map(([name, value]: [string, any]) => [name, value.used]),
      ),
    beforePools = pools()
  assert.equal(f.ammo.quantity(target.id), 34)
  assert.equal(carryingWeight(f), 4000)
  assert.equal(
    before.births.births.find((row: any) => row.id === target.id).ammoQuantity,
    37,
    'the real producer retains immutable construction37',
  )
  let entries = 0,
    bodies = 0,
    reached = false
  const observeMetadata = (restore: any) => {
    const participant = restore.item.metadata,
      apply = participant.apply
    let called = false
    participant.apply = function () {
      assert.equal(called, false, 'this real metadata apply body must run once')
      called = true
      entries++
      // The real preceding physical Ownership participant has finished. This
      // is the intentional before-Ammo metadata window, not a synthetic role.
      assert.equal(f.manager.entities.get(target.id) === target.entity, true)
      assert.equal(lease.isCurrent(), true)
      assert.equal(f.ownership.items.has(target.id), false)
      assert.equal(target.entity.ammo.quantity, 34, 'Ammo has not installed its inactive constructor quantity yet')
      assert.equal(f.itemBirths.isActive(target.id), true, 'the actual ItemBirths metadata body has not run yet')
      const source = api.readAuthorityAmmoItemProjection(f.ammo, target.entity)
      assert.equal(source.quantity, 34)
      assert.equal(source.type, 0)
      assert.equal(
        f.ammo.reviewAmmo(target.entity),
        true,
        'Ownership census may read the same exact idle retirement metadata scope',
      )
      assert.throws(
        () => f.ammo.quantity(target.id),
        /incarnation|component|subtype|membership|allocation/i,
        'native quantity retains the strict active Ownership guard',
      )
      assert.throws(
        () => api.readAuthorityAmmoItemProjection(f.ammo, target.entity, {}),
        /active|draft|invocation|scope/i,
        'a copied draft never acquires the no-draft metadata role',
      )
      assert.equal(target.entity.ammo.quantity, 34)
      assert.equal(f.ownership.items.has(target.id), false)
      Reflect.apply(apply, participant, [])
      bodies++
    }
  }
  const restore = prepareNormalAmmoRestore(f, beforeTarget)
  observeMetadata(restore)
  try {
    assert.throws(
      () =>
        restore.apply(() => {
          reached = true
          assert.equal(entries, 1)
          assert.equal(bodies, 1)
          assert.equal(target.entity.ammo.quantity, 37)
          assert.equal(f.itemBirths.isActive(target.id), false)
          assert.equal(f.ownership.items.has(target.id), false)
          assert.equal(f.manager.entities.get(target.id) === target.entity, true)
          const reference = f.references.allocationFor(target.entity)
          assert.equal(reference.actor === target.entity, true)
          assert.equal(reference.row.active, false)
          assert.equal(reference.row.originKind, 'item-birth')
          assert.equal(
            f.ammo.snapshot().quantities.some((row: any) => row.id === target.id),
            false,
          )
          assert.equal(f.ownership.lifecycleRevision, revision + 1)
          assert.throws(() => restore.read(target.entity), /foreign|closed|superseded|prepared|expired/i)
          throw fault
        }),
      (error: any) => error === fault,
    )
    assert.equal(reached, true, 'the marker must occur after actual retirement, References and Source closes')
  } finally {
    restore.rollback()
    restore.discard()
  }
  assert.equal(entries, 1)
  assert.equal(bodies, 1)
  assert.equal(f.manager.entities === registry, true)
  assert.equal(f.ownership.items === records, true)
  assert.equal(lease.isCurrent(), true)
  assert.deepEqual(pools(), beforePools)
  assert.equal(f.ownership.lifecycleRevision, revision)
  assert.equal(f.ammo.quantity(target.id), 34)
  assert.equal(f.itemBirths.isActive(target.id), true)
  assert.deepEqual(f.save(), before)
  assert.throws(
    () => restore.read(target.entity),
    /foreign|closed|superseded|prepared|expired/i,
    'logical undo/discard cannot revive the old weight view',
  )
  const retry = prepareNormalAmmoRestore(f, beforeTarget)
  observeMetadata(retry)
  try {
    retry.apply()
    assert.equal(entries, 2)
    assert.equal(bodies, 2)
    assert.equal(target.entity.ammo.quantity, 37)
    assert.equal(f.itemBirths.isActive(target.id), false)
    assert.equal(
      f.ammo.snapshot().quantities.some((row: any) => row.id === target.id),
      false,
    )
    assert.equal(f.ownership.lifecycleRevision, revision + 1)
    retry.publish()
  } finally {
    if (!retry.published) retry.rollback()
    retry.discard()
  }
  assert.equal(f.manager.entities.get(target.id) === target.entity, true)
  assert.equal(lease.isCurrent(), true)
  assert.equal(target.entity.ammo.quantity, 37)
  assert.equal(f.itemBirths.isActive(target.id), false)
})

test('genuine saved Ammo quantity37 exceeds capacity4000 while saved34 retries and discarded view expires', {
  skip: !normalAmmoEnabled,
}, async t => {
  const f = await fixture(t, false, { normalBirths: true, savedWeight: true })
  const filler = createHeldNormalAmmo(f, 7039, 15808),
    target = createHeldNormalAmmo(f, 7038, 37, 3),
    saved = f.save(),
    overweight = jsonCopy(saved),
    registry = f.manager.entities,
    records = f.ownership.items,
    revision = f.ownership.lifecycleRevision,
    pools = () =>
      Object.fromEntries(
        Object.entries(f.manager.poolStats()).map(([name, value]: [string, any]) => [name, value.used]),
      ),
    beforePools = pools()
  const row = overweight.ammo.quantities.find((value: any) => value.id === target.id)
  assert.ok(row)
  assert.equal(row.quantity, 34)
  row.quantity = 37
  const inverse = jsonCopy(overweight)
  inverse.ammo.quantities.find((value: any) => value.id === target.id).quantity = 34
  assert.deepEqual(inverse, saved, 'the negative image changes exactly the selected saved quantity')
  assert.equal(f.host.weight(filler.entity), 3952)
  assert.equal(f.host.weight(target.entity), 8)
  assert.equal(carryingWeight(f), 4000)
  assert.equal(f.startup.carryCapacity, 4000)
  assert.equal(saved.births.births.find((value: any) => value.id === target.id).ammoQuantity, 37)
  assert.equal(
    3952 + 40 + Math.trunc(37 / 4),
    4001,
    'valid construction37 is overweight when selected as saved quantity',
  )
  assert.throws(() => prepareNormalAmmoRestore(f, overweight), /Saved actor inventory exceeds saved carrying capacity/)
  assert.equal(f.itemBirths.checkpoint().births.find((value: any) => value.id === target.id).ammoQuantity, 37)
  assert.equal(f.ammo.quantity(target.id), 34)
  assert.equal(target.entity.ammo.quantity, 34)
  assert.equal(f.manager.entities === registry, true)
  assert.equal(f.ownership.items === records, true)
  assert.deepEqual(pools(), beforePools)
  assert.deepEqual(f.save(), saved)
  assert.equal(f.ownership.lifecycleRevision, revision)
  const discarded = prepareNormalAmmoRestore(f, saved)
  assert.equal(discarded.read(target.entity).quantity, 34)
  discarded.discard()
  assert.throws(() => discarded.read(target.entity), /foreign|closed|superseded|prepared|expired/i)
  assert.deepEqual(f.save(), saved)
  assert.deepEqual(pools(), beforePools)
  assert.equal(f.ownership.lifecycleRevision, revision, 'discarded preparation cannot install its dirty revision')
  const retry = prepareNormalAmmoRestore(f, saved)
  try {
    assert.equal(retry.read(target.entity).quantity, 34)
    assert.throws(
      () => discarded.read(target.entity),
      /foreign|closed|superseded|prepared|expired/i,
      'fresh preparation cannot revive a discarded view',
    )
    retry.apply()
    assert.equal(f.ammo.quantity(target.id), 34)
    assert.equal(carryingWeight(f), 4000)
    assert.deepEqual(f.save(), saved)
    retry.publish()
  } finally {
    if (!retry.published) retry.rollback()
    retry.discard()
  }
  assert.deepEqual(f.save(), saved)
  assert.equal(f.ammo.quantity(target.id), 34)
})

test('genuine Ammo owner without native execution retains Source quantity but refuses all native script operations', async t => {
  const f = await fixture(t, false, { withoutNative: true }),
    before = f.save(),
    registry = f.manager.entities,
    records = f.ownership.items,
    revision = f.ownership.lifecycleRevision,
    lease = f.manager.captureEntityAllocation(f.item)
  assert.equal(f.ammo.quantity(f.id), 20)
  assert.equal(f.host.weight(f.item), 20)
  assert.equal(api.readAuthorityAmmoItemProjection(f.ammo, f.item).quantity, 20)
  for (const operation of [
    (draft: any) => f.ammo.amount(f.id, 0, draft),
    (draft: any) => f.ammo.consume(null, '0', 1, false, draft, f.invocation),
    (draft: any) => f.ammo.transfer(f.id, null, 3, 0, draft, f.invocation, f.id),
  ]) {
    assert.throws(() => f.prepare(operation), /native execution capability is not bound/)
    assert.deepEqual(f.save(), before)
    assert.equal(f.item.ammo.quantity, 20)
    assert.equal(f.ownership.lifecycleRevision, revision)
    assert.equal(lease.isCurrent(), true)
    assert.equal(f.manager.entities === registry, true)
    assert.equal(f.ownership.items === records, true)
    assert.deepEqual(f.hooks, [])
    assert.deepEqual(f.fanout, [])
  }
  const empty = f.prepare(() => {})
  empty.commit()
  empty.flushEffects()
  assert.deepEqual(empty.publicationErrors, [])
  assert.deepEqual(f.save(), before)
  f.ammo.validateCurrent()
})

test('genuine MT-AI cache owns forty empty rows and preserves duplicate recipient invalidations through undo', async t => {
  const f = await fixture(t),
    cache = new api.MtAiCache({
      manager: f.manager,
      ownership: f.ownership,
      engine: f.engine,
      references: f.references,
      initial: 'fresh-empty-mt-ai-40-v1',
    }),
    before = f.save()
  t.after(() => cache.dispose())
  const action = (draft: any) => {
    assert.deepEqual(cache.actions(PC, 0, draft), [])
    cache.invalidate(PC, draft)
    cache.invalidate(PC, draft)
  }
  const tx = f.prepare(action)
  assert.deepEqual(f.save(), before)
  assert.deepEqual(cache.diagnostics(), {
    profile: 'fresh-empty-mt-ai-40-v1',
    capacity: 40,
    activeRows: 0,
    allocatedLists: 0,
    consumerReads: 1,
    invalidationCalls: 2,
    scannedRows: 80,
    disposed: false,
  })
  tx.commit()
  assert.deepEqual(f.save(), before)
  tx.preflightRollback()
  tx.rollback()
  assert.deepEqual(f.save(), before)
  const retry = f.prepare(action)
  retry.commit()
  retry.flushEffects()
  assert.deepEqual(f.save(), before)
  assert.equal(cache.diagnostics().scannedRows, 160)
  assert.throws(() => cache.invalidate(PC, {}), /active draft|invocation|draft/i)
})

test('genuine MT-AI cache private world binding and late fault leave no retained planner allocation', async t => {
  const f = await fixture(t),
    other = await fixture(t),
    cache = new api.MtAiCache({
      manager: f.manager,
      ownership: f.ownership,
      engine: f.engine,
      references: f.references,
      initial: 'fresh-empty-mt-ai-40-v1',
    }),
    before = f.save(),
    marker = new Error('after actual MT-AI invalidation')
  t.after(() => cache.dispose())
  api.assertMtAiCache(cache, f.ownership, f.engine, f.references)
  assert.throws(() => api.assertMtAiCache({ ...cache }, f.ownership, f.engine, f.references), /private|owner|world/)
  assert.throws(() => api.assertMtAiCache(cache, other.ownership, other.engine, other.references), /world/)
  const tx = f.prepare((draft: any) => cache.invalidate(PC, draft), marker)
  assert.throws(
    () => tx.commit(),
    (error: any) => error === marker,
  )
  assert.deepEqual(f.save(), before)
  assert.equal(cache.diagnostics().activeRows, 0)
  assert.equal(cache.diagnostics().allocatedLists, 0)
  const retry = f.prepare((draft: any) => cache.invalidate(PC, draft))
  retry.commit()
  retry.flushEffects()
  assert.deepEqual(f.save(), before)
})

test('genuine inventory UI journal preserves duplicate605D0 and601F0 stages and emits only after commit publication', async t => {
  const f = await fixture(t),
    cache = new api.MtAiCache({
      manager: f.manager,
      ownership: f.ownership,
      engine: f.engine,
      references: f.references,
      initial: 'fresh-empty-mt-ai-40-v1',
    }),
    ui = new api.InventoryPresentation({
      manager: f.manager,
      ownership: f.ownership,
      engine: f.engine,
      references: f.references,
      ammo: f.ammo,
      cache,
    }),
    before = f.save(),
    events: any[] = []
  t.after(() => {
    ui.dispose()
    cache.dispose()
  })
  const action = (draft: any) => {
    ui.stageAfterSpeedRecalculation(PC, draft)
    ui.stageAfterSpeedRecalculation(PC, draft)
  }
  const tx = f.prepare(action)
  assert.throws(() => ui.drain((event: any) => events.push(event)), /publication|commit/)
  assert.deepEqual(events, [])
  tx.commit()
  assert.throws(() => ui.drain((event: any) => events.push(event)), /publication|commit/)
  tx.preflightRollback()
  tx.rollback()
  assert.deepEqual(f.save(), before)
  ui.drain(() => assert.fail('undone stages must not deliver'))
  const retry = f.prepare(action)
  retry.commit()
  retry.flushEffects()
  ui.drain((event: any) => {
    events.push(event)
  })
  assert.deepEqual(
    events.map(e => e.stage),
    [
      { kind: 'pc-inventory-refresh' },
      { kind: 'inventory-refresh', actorId: PC },
      { kind: 'pc-inventory-refresh' },
      { kind: 'inventory-refresh', actorId: PC },
    ],
  )
  assert.deepEqual(
    events.map(e => e.sequence),
    [1, 2, 3, 4],
  )
  assert.deepEqual(f.save(), before)
  assert.equal(ui.diagnostics().pending, 0, 'consumer handled each committed stage once')
})

test('genuine Ammo append tail scans its owned cache before committed button4 and inserted-item stages', {
  skip: !normalAmmoEnabled,
}, async t => {
  const f = await fixture(t, false, { normalBirths: true, savedWeight: true }),
    target = createHeldNormalAmmo(f, 7038, 37),
    cache = new api.MtAiCache({
      manager: f.manager,
      ownership: f.ownership,
      engine: f.engine,
      references: f.references,
      initial: 'fresh-empty-mt-ai-40-v1',
    }),
    ui = new api.InventoryPresentation({
      manager: f.manager,
      ownership: f.ownership,
      engine: f.engine,
      references: f.references,
      ammo: f.ammo,
      cache,
    }),
    before = f.save(),
    events: any[] = [],
    location = f.ownership.itemView(target.id).invLocation
  t.after(() => {
    ui.dispose()
    cache.dispose()
  })
  const prepared = f.prepare((draft: any) => ui.finishAmmoAppend(target.id, PC, location, draft))
  assert.equal(cache.diagnostics().invalidationCalls, 1)
  assert.equal(cache.diagnostics().scannedRows, 40)
  assert.deepEqual(events, [])
  prepared.commit()
  prepared.flushEffects()
  ui.drain((event: any) => {
    events.push(event)
  })
  assert.deepEqual(
    events.map(e => e.stage),
    [
      { kind: 'primary-button', button: 4, enabled: true },
      { kind: 'item-inserted', itemId: target.id, removed: false, inventoryLocation: location },
    ],
  )
  assert.deepEqual(f.save(), before)
  const marker = { kind: 'actual UI delivery failure' },
    tx = f.prepare((draft: any) => ui.stageAfterSpeedRecalculation(PC, draft))
  tx.commit()
  tx.flushEffects()
  assert.throws(
    () =>
      ui.drain(() => {
        throw marker
      }),
    (error: any) => error === marker,
  )
  assert.throws(
    () => ui.drain(() => assert.fail('failed delivery must not replay')),
    (error: any) => error === marker,
  )
})

test('genuine inventory UI Source identity failure poisons a caught same-draft operation after an earlier real debit', async t => {
  const f = await fixture(t),
    cache = new api.MtAiCache({
      manager: f.manager,
      ownership: f.ownership,
      engine: f.engine,
      references: f.references,
      initial: 'fresh-empty-mt-ai-40-v1',
    }),
    ui = new api.InventoryPresentation({
      manager: f.manager,
      ownership: f.ownership,
      engine: f.engine,
      references: f.references,
      ammo: f.ammo,
      cache,
    }),
    before = f.save(),
    field = Object.getOwnPropertyDescriptor(f.ammoSource, 'options')!
  t.after(() => {
    ui.dispose()
    cache.dispose()
  })
  let caught = false
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        assert.equal(f.ammo.transfer(f.holder, null, 3, 0, draft, f.invocation, f.id), true)
        Object.defineProperty(f.ammoSource, 'options', { ...field, value: Object.freeze({ ...field.value }) })
        try {
          ui.stageAfterSpeedRecalculation(PC, draft)
        } catch {
          caught = true
        } finally {
          Object.defineProperty(f.ammoSource, 'options', field)
        }
      }),
    /options|supplier|failed|Source|draft/i,
  )
  assert.equal(caught, true)
  assert.deepEqual(f.save(), before)
  assert.equal(f.ammo.quantity(f.id), 20)
  assert.deepEqual(f.fanout, [])
  ui.drain(() => assert.fail('poisoned UI stage cannot publish'))
})

test('genuine inventory UI events stamp final Ownership lifecycle after a later enlisted quantity change', async t => {
  const f = await fixture(t),
    cache = new api.MtAiCache({
      manager: f.manager,
      ownership: f.ownership,
      engine: f.engine,
      references: f.references,
      initial: 'fresh-empty-mt-ai-40-v1',
    }),
    ui = new api.InventoryPresentation({
      manager: f.manager,
      ownership: f.ownership,
      engine: f.engine,
      references: f.references,
      ammo: f.ammo,
      cache,
    }),
    events: any[] = [],
    revision = f.ownership.lifecycleRevision
  t.after(() => {
    ui.dispose()
    cache.dispose()
  })
  const tx = f.prepare((draft: any) => {
    ui.stageAfterSpeedRecalculation(PC, draft)
    assert.equal(f.ammo.transfer(f.holder, null, 3, 0, draft, f.invocation, f.id), true)
  })
  tx.commit()
  assert.equal(f.ownership.lifecycleRevision, revision + 1)
  tx.flushEffects()
  ui.drain((event: any) => {
    events.push(event)
  })
  assert.equal(events.length, 2)
  for (const event of events)
    assert.equal(
      event.revision,
      f.ownership.lifecycleRevision,
      'this is Ownership lifecycleRevision, not the network snapshot revision',
    )
})

test('genuine Ammo birth joins the AI registry only through its exact Source world capability', {
  skip: !normalAmmoEnabled,
}, async t => {
  const f = await fixture(t, false, { normalBirths: true, savedWeight: true }),
    target = createHeldNormalAmmo(f, 7038, 37, 3),
    before = f.save(),
    restore = prepareNormalAmmoRestore(f, before)
  try {
    const proof = api.reviewItemAiRegistry(restore.registration.entityRegistry, f.itemBirths, restore.currency.universe)
    assert.equal(proof.entityRegistry === restore.registration.entityRegistry, true)
    assert.deepEqual(Object.keys(proof), ['entityRegistry'], 'registry membership grants no NPC brain or inventory API')
    assert.equal(Object.isFrozen(proof), true)
    assert.deepEqual(f.save(), before)
    assert.throws(
      () =>
        api.reviewItemAiRegistry(new Map(restore.registration.entityRegistry), f.itemBirths, restore.currency.universe),
      /registry|source|capability|scope/i,
    )
    assert.throws(() =>
      api.reviewItemAiRegistry(
        restore.registration.entityRegistry,
        Object.create(api.ItemBirths.prototype),
        restore.currency.universe,
      ),
    )
    assert.throws(
      () =>
        api.reviewItemAiRegistry(restore.registration.entityRegistry, f.itemBirths, {
          ...restore.currency.universe,
          nativeItems: { ...restore.currency.universe.nativeItems },
        }),
      /registry|source|capability|scope|universe/i,
    )
    const type = target.entity.base.type
    try {
      target.entity.base.type = 'Npc'
      assert.throws(
        () => api.reviewItemAiRegistry(restore.registration.entityRegistry, f.itemBirths, restore.currency.universe),
        /identity|type|Source|source|fields|allocation/i,
      )
    } finally {
      target.entity.base.type = type
    }
    assert.deepEqual(f.save(), before)
    restore.apply()
    assert.equal(f.ammo.quantity(target.id), 34)
    assert.equal(f.itemBirths.checkpoint().births.find((row: any) => row.id === target.id).ammoQuantity, 37)
    restore.publish()
    assert.deepEqual(f.save(), before)
  } finally {
    if (!restore.published) restore.rollback()
    restore.discard()
  }
})

test('genuine saved Ammo weight reuses exact physical selection and refuses forged inputs before Source then expires on apply and undo', {
  skip: !normalAmmoEnabled,
}, async t => {
  const f = await fixture(t, false, { normalBirths: true, savedWeight: true }),
    other = await fixture(t)
  createHeldNormalAmmo(f, 7039, 15808)
  const target = createHeldNormalAmmo(f, 7038, 37, 3),
    saved = f.save(),
    restore = prepareNormalAmmoRestore(f, saved),
    universe = restore.currency.universe,
    physical = api.readAuthorityAmmoRestoreWeightOwnership(f.ammo, restore.ammo.weightView, universe),
    descriptor = Object.getOwnPropertyDescriptor(f.host, 'options'),
    marker = new Error('genuine selected weight reached Source Host')
  try {
    assert.ok(descriptor && Object.hasOwn(descriptor, 'value'))
    assert.equal(physical === restore.currency.ownership.terrainFlags, true)
    let reads = 0
    try {
      Object.defineProperty(f.host, 'options', {
        configurable: true,
        enumerable: descriptor.enumerable,
        get() {
          reads++
          throw marker
        },
      })
      assert.equal(
        api.readAuthorityAmmoRestoreWeightOwnership(f.ammo, restore.ammo.weightView, universe) === physical,
        true,
        'private header read must not invoke a Source supplier',
      )
      assert.throws(
        () => api.readAuthorityAmmoRestoreWeightOwnership(f.ammo, { ...restore.ammo.weightView }, universe),
        /foreign|closed|superseded/i,
      )
      assert.throws(
        () => api.readAuthorityAmmoRestoreWeightOwnership(other.ammo, restore.ammo.weightView, universe),
        /foreign|closed|superseded/i,
      )
      assert.throws(
        () => api.readInventoryOwnershipRestoreWeightSelection({ ...physical }, f.ownership, saved.ownership, universe),
        /foreign|closed|stale/i,
      )
      assert.throws(
        () => api.readInventoryOwnershipRestoreWeightSelection(physical, other.ownership, saved.ownership, universe),
        /foreign|closed|stale/i,
      )
      assert.throws(
        () =>
          api.readInventoryOwnershipRestoreWeightSelection(physical, f.ownership, jsonCopy(saved.ownership), universe),
        /input|foreign|paired/i,
      )
      assert.throws(
        () => api.readInventoryOwnershipRestoreWeightSelection(physical, f.ownership, saved.ownership, { ...universe }),
        /universe|foreign|paired/i,
      )
      assert.equal(reads, 0, 'forged or mismatched roles must fail before the real Source Host')
      assert.throws(
        () => api.readInventoryOwnershipRestoreWeightSelection(physical, f.ownership, saved.ownership, universe),
        (error: any) => error === marker,
      )
      assert.ok(reads > 0, 'the genuine selection must actually close Source; the negative checks cannot be inert')
    } finally {
      Object.defineProperty(f.host, 'options', descriptor)
    }
    const selection = api.readInventoryOwnershipRestoreWeightSelection(
        physical,
        f.ownership,
        saved.ownership,
        universe,
      ),
      pc = saved.ownership.owners.find((row: any) => row.id === f.actor.sourcePath),
      pose = saved.ownership.items.find((row: any) => row.id === target.id).nativePose,
      offset = pose.offset[0]
    assert.ok(Object.isFrozen(selection) && Object.isFrozen(selection.entries))
    assert.equal(
      selection.entries.every((row: any) => Object.isFrozen(row)),
      true,
    )
    assert.deepEqual(
      selection.entries,
      pc.items,
      'selection must be the actual validated PC list, never a fresh caller projection',
    )
    try {
      pose.offset[0] = offset + 1
      assert.throws(
        () => selection.close(),
        /changed|DATA|planning/i,
        'whole-image fencing includes non-weight native pose fields',
      )
    } finally {
      pose.offset[0] = offset
    }
    selection.close()
    assert.equal(restore.read(target.entity).quantity, 34)
    try {
      restore.apply()
      assert.equal(f.ammo.quantity(target.id), 34)
      assert.throws(() => selection.close(), /closed|stale|foreign/i)
      assert.throws(
        () => api.readAuthorityAmmoRestoreWeightOwnership(f.ammo, restore.ammo.weightView, universe),
        /closed|superseded|foreign/i,
      )
      restore.rollback()
      assert.deepEqual(f.save(), saved)
      assert.throws(
        () => selection.close(),
        /closed|stale|foreign/i,
        'physical logical undo cannot revive the old selection',
      )
    } finally {
      restore.rollback()
      restore.discard()
    }
    const failed = prepareNormalAmmoRestore(f, saved),
      failedToken = api.readAuthorityAmmoRestoreWeightOwnership(
        f.ammo,
        failed.ammo.weightView,
        failed.currency.universe,
      ),
      failedSelection = api.readInventoryOwnershipRestoreWeightSelection(
        failedToken,
        f.ownership,
        saved.ownership,
        failed.currency.universe,
      ),
      revision = f.ownership.lifecycleRevision
    try {
      try {
        f.ownership.lifecycleRevision = revision + 1
        assert.throws(
          () => failed.currency.ownership.apply(),
          /changed|superseded|registry|registration|Source/i,
          'the actual physical apply must reject a superseded before-image',
        )
      } finally {
        f.ownership.lifecycleRevision = revision
      }
      assert.throws(
        () => failedSelection.close(),
        /closed|stale|foreign/i,
        'a failed physical apply attempt also expires the private selection',
      )
      assert.deepEqual(f.save(), saved)
    } finally {
      failed.rollback()
      failed.discard()
    }
  } finally {
    restore.rollback()
    restore.discard()
  }
})

test('saved Ammo weight preserves a reached provider fault and independently detects its mutation of the paired ownership image', {
  skip: !normalAmmoEnabled,
}, async t => {
  const f = await fixture(t, false, { normalBirths: true, savedWeight: true })
  createHeldNormalAmmo(f, 7039, 15808)
  const target = createHeldNormalAmmo(f, 7038, 37, 3),
    saved = f.save(),
    restore = prepareNormalAmmoRestore(f, saved),
    universe = restore.currency.universe,
    original = f.ownership.weightOf,
    descriptor = Object.getOwnPropertyDescriptor(f.ownership, 'weightOf'),
    pose = saved.ownership.items.find((row: any) => row.id === target.id).nativePose,
    offset = pose.offset[0],
    marker = new Error('selected weight provider fault'),
    revision = f.ownership.lifecycleRevision
  let reached = 0,
    fault: any
  try {
    f.ownership.weightOf = function (id: string, ...args: any[]) {
      const value = Reflect.apply(original, this, [id, ...args])
      if (id === target.id) {
        reached++
        pose.offset[0] = offset + 1
        throw marker
      }
      return value
    }
    try {
      f.ownership.validateCheckpointWeight(saved.ownership, 4000, universe, undefined, restore.context)
    } catch (error) {
      fault = error
    }
    assert.equal(reached, 1)
    assert.ok(
      fault instanceof AggregateError,
      'the original provider fault must retain its independent image-close fault',
    )
    const errors: any[] = []
    const visit = (error: any) => {
      errors.push(error)
      if (error instanceof AggregateError) for (const nested of error.errors) visit(nested)
    }
    visit(fault)
    assert.equal(errors.includes(marker), true)
    assert.equal(
      errors.some(error => error !== marker && /changed|DATA|planning/i.test(String(error?.message))),
      true,
    )
  } finally {
    pose.offset[0] = offset
    if (descriptor) Object.defineProperty(f.ownership, 'weightOf', descriptor)
    else delete f.ownership.weightOf
    restore.rollback()
    restore.discard()
  }
  assert.deepEqual(f.save(), saved)
  assert.equal(f.ammo.quantity(target.id), 34)
  assert.equal(f.ownership.lifecycleRevision, revision)
  const retry = prepareNormalAmmoRestore(f, saved)
  try {
    assert.equal(retry.read(target.entity).quantity, 34)
    retry.apply()
    assert.equal(carryingWeight(f), 4000)
    retry.publish()
  } finally {
    if (!retry.published) retry.rollback()
    retry.discard()
  }
})

function sourceWeapon(f: any) {
  const row = f.generator.copySource.children.find((value: any) => value.raw.Weapon)
  assert.ok(row)
  const entity = f.entities.get(row.sourceId)
  assert.ok(entity)
  return { row, entity }
}
function weaponRead(f: any, entity: any) {
  return api.readOriginalSourceWeaponAttack(f.host, f.ownership, f.references, entity)
}

test('genuine Source weapon facet reads original native records without granting wield attack or mutation', async t => {
  const f = await fixture(t, true, { weaponRuntimeIds: true }),
    { row, entity } = sourceWeapon(f),
    before = f.save(),
    lease = f.manager.captureEntityAllocation(entity),
    handle = f.references.handleFor(entity),
    value = weaponRead(f, entity)
  assert.ok(value)
  assert.equal(value.profile, 'original-source-weapon-attack-fields-v1')
  assert.equal(value.sourceId, row.sourceId)
  assert.equal(value.objectId, entity.sourcePath)
  assert.equal(value.allocationId, entity.id)
  assert.notEqual(
    entity.id,
    entity.sourcePath,
    'real Manager uses the source GUID runtime name separately from its full SourcePath',
  )
  assert.equal(value.prototypeId, 6117)
  assert.equal(value.sourceSha256, row.sourceSha256)
  assert.equal(value.integers.WEAPON_AMMO_TYPE, entity.weapon.ammoType)
  assert.equal(value.integers.WEAPON_AMMO_CONSUMPTION, entity.weapon.ammoConsumption)
  assert.equal(
    Object.isFrozen(value) &&
      Object.isFrozen(value.integers) &&
      Object.isFrozen(value.damageLower) &&
      Object.isFrozen(value.damageLower.nativeValues),
    true,
  )
  assert.deepEqual(value.damageLower.nativeValues, [0, 0, 0, 0, 0])
  assert.equal(value.damageLower.raw, null, 'authored native fixture has actual null arrays, not invented damage')
  assert.equal(value.magicDamageAdjustment.raw, null)
  assert.equal(weaponRead(f, f.item), null, 'a genuine non-Weapon returns null')
  assert.equal(lease.isCurrent(), true)
  assert.equal(f.references.handleFor(entity).low, handle.low)
  assert.equal(f.references.handleFor(entity).high, handle.high)
  assert.deepEqual(f.save(), before)
  assert.equal(entity.item.parent, row.raw.Item.parent)
  assert.equal(entity.item.invLocation, row.raw.Item.invLocation)
  assert.equal(Object.hasOwn(value, 'attack'), false)
  assert.equal(Object.hasOwn(value, 'validate'), false)
  assert.equal(Object.hasOwn(value, 'grant'), false)
})

test('retained retail6117 Source arrays preserve raw presence separately from native signed getter results', {
  skip: process.env.OPENARCANUM_TEST_RETAIL_WEAPON_SOURCE !== '1',
}, () => {
  const root = path.resolve(__dirname, '../../..'),
    file = path.join(
      root,
      'local-data/workshops/source-ammunition-attempt1/data/rules/generators/source/proto/006117 - Weapon.pro',
    ),
    bytes = fs.readFileSync(file),
    record = formats.parseOriginalPrototype(bytes, 'proto/006117 - Weapon.pro')
  assert.equal(
    createHash('sha256').update(bytes).digest('hex'),
    '0f1bed9b100838933c02b88e630c5a2e15d1ead64a8a39646c964893ae1ee9fb',
  )
  const value = api.__testReadWeaponAttackFields(record.fields)
  assert.deepEqual(value.damageLower.nativeValues, [1, 0, 0, 0, 1])
  assert.deepEqual(value.damageUpper.nativeValues, [8, 0, 0, 0, 3])
  assert.deepEqual(value.magicDamageAdjustment.nativeValues, [0, 0, 0, 0, 0])
  assert.deepEqual(
    value.damageLower.raw.entries.map((entry: any) => entry.slot),
    [0, 4],
  )
  assert.equal(value.magicDamageAdjustment.raw, null)
  assert.equal(value.integers.WEAPON_MISSILE_AID, 1073741824)
  assert.equal(value.integers.WEAPON_PAPER_DOLL_AID, 1611145728)
  assert.equal(value.integers.WEAPON_RANGE, 10)
  assert.equal(value.integers.WEAPON_SPEED_FACTOR, 12)
  assert.equal(value.integers.WEAPON_VISUAL_EFFECT_AID, -1)
  assert.equal(value.integers.WEAPON_VISUAL_EFFECT_AID >>> 0, 0xffffffff)
  const fields: Record<string, any> = structuredClone(record.fields)
  fields.WEAPON_DAMAGE_LOWER_IDX.entries[0].bytes = '00000000'
  fields.WEAPON_DAMAGE_LOWER_IDX.entries[0].value = '00000000'
  const explicit = api.__testReadWeaponAttackFields(fields)
  assert.equal(explicit.damageLower.nativeValues[0], 0)
  assert.equal(explicit.damageLower.raw.entries[0].slot, 0, 'explicit zero remains present')
  fields.WEAPON_DAMAGE_LOWER_IDX.entries[0].bytes = 'ffffffff'
  fields.WEAPON_DAMAGE_LOWER_IDX.entries[0].value = 'ffffffff'
  assert.equal(api.__testReadWeaponAttackFields(fields).damageLower.nativeValues[0], -1)
  const missing: Record<string, any> = structuredClone(record.fields)
  delete missing.WEAPON_MISSILE_AID
  assert.throws(
    () => api.__testReadWeaponAttackFields(missing),
    /signed|field|DATA/,
    'a missing scalar is never a projected zero',
  )
  fields.WEAPON_DAMAGE_LOWER_IDX.mask[0] = 0
  assert.throws(() => api.__testReadWeaponAttackFields(fields), /sparse|mask|entry/)
  assert.throws(
    () => api.__testReadWeaponAttackFields({}),
    /signed|field|DATA/,
    'missing native fields do not become projected defaults',
  )
})

test('Source weapon facet rejects forged copied foreign and Proxy owners before actual weapon Source suppliers', async t => {
  const f = await fixture(t, true),
    foreign = await fixture(t, true),
    { entity } = sourceWeapon(f),
    entries = Object.entries,
    hasOwn = Object.hasOwn
  let calls = 0,
    proxyGets = 0
  Object.entries = function (value: any) {
    if (value && hasOwn(value, 'Weapon')) calls++
    return entries(value)
  } as typeof Object.entries
  try {
    for (const tuple of [
      [{}, f.ownership, f.references, entity],
      [Object.assign(Object.create(Object.getPrototypeOf(f.host)), f.host), f.ownership, f.references, entity],
      [f.host, {}, f.references, entity],
      [f.host, foreign.ownership, f.references, entity],
      [f.host, f.ownership, {}, entity],
      [foreign.host, f.ownership, f.references, entity],
      [
        new Proxy(f.host, {
          get() {
            proxyGets++
            throw Error('Proxy Host getter dispatched')
          },
        }),
        f.ownership,
        f.references,
        entity,
      ],
      [
        f.host,
        new Proxy(f.ownership, {
          get() {
            proxyGets++
            throw Error('Proxy Ownership getter dispatched')
          },
        }),
        f.references,
        entity,
      ],
      [
        f.host,
        f.ownership,
        new Proxy(f.references, {
          get() {
            proxyGets++
            throw Error('Proxy Reference getter dispatched')
          },
        }),
        entity,
      ],
      [f.host, f.ownership, f.references, Object.assign(Object.create(Object.getPrototypeOf(entity)), entity)],
      [
        f.host,
        f.ownership,
        f.references,
        new Proxy(entity, {
          get() {
            proxyGets++
            throw Error('Proxy getter dispatched')
          },
        }),
      ],
    ])
      assert.throws(() => api.readOriginalSourceWeaponAttack(...tuple), /Source|owner|actual|Reference|private|DATA/)
    assert.equal(calls, 0)
    assert.equal(proxyGets, 0)
    assert.ok(weaponRead(f, entity))
    assert.ok(calls > 0, 'genuine positive control reaches actual full Source')
  } finally {
    Object.entries = entries
  }
  assert.throws(
    () => api.readOriginalSourceWeaponAttack(f.host, f.ownership, foreign.references, entity),
    /Reference|allocation|actual|current/,
    'genuine foreign Reference owner cannot authorize this allocation',
  )
})

test('Source weapon facet refuses real field and component drift instead of adopting projected weapon defaults', async t => {
  const f = await fixture(t, true),
    { entity } = sourceWeapon(f),
    before = f.save(),
    old = entity.weapon,
    amount = entity.weapon.ammoConsumption
  try {
    entity.weapon.ammoConsumption = amount + 1
    assert.throws(() => weaponRead(f, entity), /Source|field|component|changed|seed/)
  } finally {
    entity.weapon.ammoConsumption = amount
  }
  try {
    entity.weapon = { ...old }
    assert.throws(() => weaponRead(f, entity), /Source|field|component|changed|seed/)
  } finally {
    entity.weapon = old
  }
  let proxyGets = 0
  try {
    entity.weapon = new Proxy(old, {
      get() {
        proxyGets++
        throw Error('unbranded physical component Proxy get dispatched')
      },
    })
    assert.throws(() => weaponRead(f, entity), /Source|field|component|changed|seed|proxy|Proxy|RAW|Raw/)
  } finally {
    entity.weapon = old
  }
  assert.equal(proxyGets, 0, 'defining Raw component admission refuses a caller Proxy without executing its get trap')
  assert.ok(weaponRead(f, entity))
  assert.deepEqual(f.save(), before)
})

test('late genuine Source provider replacement faults poison prior quantity and RNG work without permission fallback', async t => {
  const f = await fixture(t, true),
    { entity } = sourceWeapon(f),
    before = f.save(),
    entries = Object.entries,
    hasOwn = Object.hasOwn,
    old = entity.weapon
  let armed = false,
    hits = 0
  Object.entries = function (value: any) {
    if (armed && value && hasOwn(value, 'Weapon')) {
      armed = false
      hits++
      entity.weapon = { ...old }
    }
    return entries(value)
  } as typeof Object.entries
  try {
    assert.throws(
      () =>
        f.prepare((draft: any) => {
          assert.equal(f.ammo.transfer(f.holder, null, 3, 0, draft, f.invocation, f.id), true)
          draft.invoke({ scriptId: 'finite-ammo:rng' })
          armed = true
          try {
            draft.guard(() => weaponRead(f, entity))
          } catch {}
        }),
      /Source|component|seed|changed|fault|poison|RAW|Raw/,
    )
  } finally {
    Object.entries = entries
    entity.weapon = old
  }
  assert.equal(hits, 1)
  assert.deepEqual(f.save(), before)
  assert.equal(f.item.ammo.quantity, 20)
  assert.deepEqual(f.fanout, [])
  const retry = f.prepare((draft: any) => {
    assert.ok(draft.guard(() => weaponRead(f, entity)))
  })
  retry.rollback()
  assert.deepEqual(f.save(), before)
})

test('Source weapon facet refuses a genuinely freed and reused allocation despite a matching source path', async t => {
  const f = await fixture(t, true),
    { row, entity } = sourceWeapon(f),
    lease = f.manager.captureEntityAllocation(entity)
  assert.ok(weaponRead(f, entity))
  f.manager.removeEntity(entity)
  assert.equal(lease.isCurrent(), false)
  assert.throws(() => weaponRead(f, entity), /Source|allocation|registry|Reference|freed|changed|current|incarnation/)
  const replacement = f.attach(await f.manager.newEntity(row.sourceId, structuredClone(row.raw)), row.sourceId)
  assert.equal(f.manager.entities.get(replacement.id) === replacement, true)
  assert.equal(lease.isCurrent(), false)
  assert.throws(
    () => weaponRead(f, replacement),
    /Source|allocation|registry|Reference|freed|changed|current|incarnation/,
  )
})
