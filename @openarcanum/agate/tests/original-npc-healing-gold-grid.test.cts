// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored native119 NPC17102/PC/held-item bytes. These are
// ART/grid/Gold owner tests, not retail H/queue/animation acceptance.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const native =
  require('../../asset-converter/lib/__tests__/fixtures/original-native-ground-census.cts') as import('../../asset-converter/lib/__tests__/fixtures/original-native-ground-census.cts').OwnedOriginalNativeGroundCensusFixtures
const { originalMerchantFixture } = require('./fixtures/original-merchant.cts') as {
  originalMerchantFixture: import('./fixtures/original-merchant.cts').OwnedOriginalMerchantFixture
}
const startupFixture =
  require('./fixtures/original-startup.cts') as import('./fixtures/original-startup.cts').OwnedOriginalStartupFixtures
const { originalItemBirthTerrainFixture } =
  require('./fixtures/original-item-birth-terrain.cts') as import('./fixtures/original-item-birth-terrain.cts').OwnedOriginalItemBirthTerrainFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export * from './server/authority/OriginalNpcHealingInputs'",
        "export * from './server/authority/OriginalNpcHealingInventoryArt'",
        "export * from './server/authority/OriginalNpcHealingGoldGrid'",
        "export * from './server/authority/OriginalStartingInventoryEcs'",
        "export {loadOriginalStartup} from './server/authority/OriginalStartup'",
        "export {originalStartupGoldGrid} from './server/authority/OriginalStartupGoldGrid'",
        "export {default as Starting} from './server/authority/OriginalStartingInventory'",
        "export {default as Gold} from './server/authority/AuthorityGold'",
        "export {default as Lifecycle} from './server/authority/AuthorityItemLifecycle'",
        "export {default as Social} from './server/authority/OriginalConversationState'",
        "export {default as Progression} from './server/authority/CharacterProgression'",
        "export {captureOriginalItemBirthTerrain} from './server/authority/OriginalItemBirthTerrain'",
        "export {checkOriginalInventoryInsertion} from './server/trade/OriginalInventoryGrid'",
        "export * from './server/authority/OriginalNpcEquipmentContent'",
        "export * from './server/authority/OriginalGroundSources'",
        "export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope'",
        "export {default as GameWorld} from './shared/GameWorld'",
        "export {default as GameMap} from './shared/map/GameMap'",
        "export {default as GameEvents} from './shared/misc/EventEmitter'",
        "export {default as ScriptEngine} from './shared/scripting/ScriptEngine'",
        "export {default as Ownership} from './server/authority/InventoryOwnership'",
        "export * as objects from '../../asset-converter/lib/src/maps/OriginalObject.cts'",
        "export * as converter from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
        "export * as writer from '../../asset-converter/lib/src/maps/OriginalRegionWriter.cts'",
        "export * as runtime from './server/dialogue/OriginalSocialCatalog'",
        "export * as formats from '@openarcanum/original-formats/maps/OriginalEntityProjection'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-source-healing-gold-grid-tests.ts',
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
type Settings = {
  ownedRegistry?: boolean
  firstUses?: number
  firstLocation?: number
  kitFlags?: number
  firstOff?: boolean
  packed?: number
  intelligence?: number
}
async function fixture(t: import('node:test').TestContext, settings: Settings = {}) {
  const logger = Object.getOwnPropertyDescriptor(globalThis, 'lll')
  Object.defineProperty(globalThis, 'lll', { value: () => {}, configurable: true, writable: true })
  t.after(() => {
    if (logger) Object.defineProperty(globalThis, 'lll', logger)
    else Reflect.deleteProperty(globalThis, 'lll')
  })
  const h = originalMerchantFixture(api),
    base = native.createOriginalNativeGroundCensusFixture(),
    MAP = native.MAP,
    NPC = '11111111-0000-4000-8000-000000000100',
    ids = Array.from({ length: 7 }, (_, index) => `11111111-0000-4000-8000-${String(index + 101).padStart(12, '0')}`),
    hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
  function record(
    typeId: number,
    prototype: number,
    storage: 'prototype' | 'mobile',
    fields: Record<string, unknown>,
    guid = NPC,
  ) {
    const schema = api.objects.ORIGINAL_OBJECT_SCHEMAS[typeId],
      all: any = {}
    if (storage === 'prototype')
      for (const section of schema.sections)
        for (const field of section.fields) all[field.name] = field.storage === 'i' ? 0 : null
    Object.assign(all, fields)
    const sections = schema.sections.map((section: any) => {
        const mask = Array(Math.ceil(section.fields.length / 32)).fill(0)
        section.fields.forEach((field: any, bit: number) => {
          if (Object.hasOwn(all, field.name)) mask[bit >>> 5] = (mask[bit >>> 5] | (2 ** (bit & 31))) >>> 0
        })
        return { name: section.name, mask, source: { offset: 0, length: 0 } }
      }),
      sourceEntry = storage === 'prototype' ? `Owned/proto/${prototype}.pro` : `${native.PREFIX}${guid}.mob`,
      input = {
        format: 'openarcanum-original-object',
        version: 119,
        storage,
        sourceEntry,
        sourceSha256: '',
        source: { offset: 0, length: 0 },
        prototype,
        type: schema.name,
        typeId,
        prototypeId: h.id(storage === 'prototype' ? 'blocked' : 'prototype', prototype),
        serializedId: h.id(storage === 'prototype' ? 'prototype' : 'guid', storage === 'prototype' ? prototype : guid),
        fieldCount: storage === 'prototype' ? null : Object.keys(all).length,
        sections,
        fields: all,
        fieldSpans: {},
      },
      bytes = api.objects.encodeOriginalObject(input)
    return { sourceEntry, bytes, record: api.objects.parseOriginalObject(bytes, { storage, sourceEntry }) }
  }
  const stats = [
      8,
      12,
      10,
      8,
      settings.intelligence ?? 19,
      18,
      8,
      8,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      30,
      0,
      0,
      0,
      5,
      0,
      0,
      0,
      20,
      1,
      0,
    ],
    skills = Array(12).fill(0)
  skills[10] = settings.packed ?? 0xc5
  const npcPro = record(16, 17102, 'prototype', {
      CURRENT_AID: 0x28002000,
      CRITTER_STAT_BASE_IDX: h.integers(stats),
      CRITTER_BASIC_SKILL_IDX: h.integers(skills),
      NPC_FLAGS: 66,
      NPC_AI_DATA: 0,
      NPC_REACTION_BASE: 50,
      NPC_SOCIAL_CLASS: 5,
      NPC_WAIT: 2,
      NAME: 6560,
      DESCRIPTION: 31065,
      CRITTER_TECH_SKILL_IDX: h.integers(Array(4).fill(0)),
      CRITTER_EFFECTS_IDX: h.integers([82, 158, 64]),
      CRITTER_EFFECT_CAUSE_IDX: h.integers([2, 5, 0]),
    }),
    npcMob = record(16, 17102, 'mobile', {
      LOCATION: { kind: 'int64', low: 258, high: 131 },
      CRITTER_INVENTORY_NUM: 7,
      CRITTER_INVENTORY_LIST_IDX: h.sparse(
        24,
        ids.map((value, slot) => ({ slot, value: h.id('guid', value) })),
      ),
    }),
    types = [6, 5, 5, 5, 14, 14, 14],
    prototypes = [7059, 6051, 6053, 6062, 15199, 15199, 15199],
    locations = [0, 2, 4, 7, settings.firstLocation ?? 8, 9, 10],
    itemPros = [...new Set(prototypes)].map(prototype => {
      const index = prototypes.indexOf(prototype),
        type = types[index]
      return record(type, prototype, 'prototype', {
        CURRENT_AID: 0x60000000,
        ITEM_INV_AID: 0x60000000 + prototype,
        HP_PTS: 5,
        ITEM_WEIGHT: prototype === 7059 ? 1 : prototype === 6051 ? 120 : prototype === 15199 ? 10 : 80,
        ITEM_MAGIC_WEIGHT_ADJ: 0,
        ...(type === 6 ? { AMMO_QUANTITY: 40 } : {}),
        ...(type === 14
          ? { GENERIC_FLAGS: settings.kitFlags ?? 8, GENERIC_USAGE_BONUS: 0, GENERIC_USAGE_COUNT_REMAINING: 10 }
          : {}),
      })
    }),
    itemMobs = ids.map((guid, index) =>
      record(
        types[index],
        prototypes[index],
        'mobile',
        {
          LOCATION: { kind: 'int64', low: 258, high: 131 },
          FLAGS: 0x1000 | (index === 4 && settings.firstOff ? 2 : 0),
          ITEM_PARENT: h.id('guid', NPC),
          ITEM_INV_LOCATION: locations[index],
          ...(index === 4 && settings.firstUses !== undefined
            ? { GENERIC_USAGE_COUNT_REMAINING: settings.firstUses }
            : {}),
        },
        guid,
      ),
    ),
    proSources = [...base.bundle.prototypeSources, npcPro, ...itemPros],
    mobileSources = [npcMob, ...itemMobs],
    prototypeMap = new Map(
      proSources.map(row => {
        const parsed = api.objects.parseOriginalPrototype(row.bytes, row.sourceEntry)
        return [parsed.prototype, parsed]
      }),
    ),
    resolveArt = (raw: number) =>
      raw === 0x28002000
        ? {
            sourceEntry: 'art/owned/healer.ART',
            resourcePath: 'Original/owned/healer',
            visual: {
              type: 'Critter',
              race: 'Human',
              gender: 'Male',
              armor: 'Underwear',
              weapon: 'Unarmed',
              shield: 'None',
              animation: 'Stand',
              stage: 'South',
              frame: 0,
            },
            provenance: { owned: true },
          }
        : base.options.resolveArt(raw),
    output = api.writer.prepareOriginalRegion({
      ...base.editor.options,
      sourceProfile: 'owned-source-healing-inputs-v1',
      prototypes: prototypeMap,
      mobileSources,
      expectedMobileEntries: mobileSources.map(row => row.sourceEntry),
      includeGroundCensus: true,
      resolveArt,
    }),
    files = new Map<string, Buffer>([...output.files].map(([name, bytes]: any) => [name, Buffer.from(bytes)])),
    put = (name: string, value: any) => {
      const bytes = value instanceof Uint8Array ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
      files.set(name, bytes)
      return { path: name, sha256: hash(bytes) }
    }
  const playerRaw = h.object(15, 'prototype', {
      FLAGS: 16432,
      CURRENT_AID: 0x28002000,
      CRITTER_STAT_BASE_IDX: h.integers([
        8, 8, 8, 8, 8, 8, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 5, 0, 0, 0, 20, 1, 0,
      ]),
      CRITTER_BASIC_SKILL_IDX: h.integers(Array(12).fill(0)),
      CRITTER_TECH_SKILL_IDX: h.integers(Array(4).fill(0)),
      CRITTER_EFFECTS_IDX: h.integers([64]),
      CRITTER_EFFECT_CAUSE_IDX: h.integers([0]),
    }),
    playerDoc = api.formats.projectOriginalEntity(playerRaw, playerRaw, {
      mapName: MAP,
      prototype: true,
      resolveArt: (raw: number) => resolveArt(raw).visual,
    }).document,
    playerRef = put('Prototypes/Pc/16086.json', playerDoc),
    events = new api.GameEvents(),
    gameEngine = {
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(name: string) {
          const bytes = files.get(name)
          return bytes && JSON.parse(bytes.toString())
        },
        async findDirs(prefix: string) {
          return [
            ...new Set(
              [...files.keys()]
                .filter(name => name.startsWith(prefix))
                .map(name => name.slice(prefix.length).split('/')[0])
                .filter(Boolean),
            ),
          ].map(name => prefix + name)
        },
        async findFiles(directory: string, extension: string) {
          const prefix = directory + '/'
          return [...files.keys()].filter(
            name => name.startsWith(prefix) && !name.slice(prefix.length).includes('/') && name.endsWith(extension),
          )
        },
      },
    },
    world = new api.GameWorld(gameEngine, { id: 'owned-source-healing-inputs' }),
    manager = world.entityManager
  for (const row of output.entities.prototypes)
    await manager.loadPrototype(String(row.document.Base.prototype), row.relativePath)
  await manager.loadPrototype('16086', playerRef.path)
  // Load the actual converted SEC tiles and every source entity through the
  // defining GameMap/Sector readers. Their addEntity writer owns tile buckets.
  const map = new api.GameMap(world, MAP),
    maps = world.maps
  map.path = MAP
  map.width = 6
  map.height = 6
  map.loadedSectorRegion = output.groundCensus.loadedSectorRegion
  maps.set(MAP, map)
  const sector = await map.loadSector(2, 4),
    entries = [...manager.entities.values()].map(entity => ({ entity, role: 'source' }))
  const player = await manager.newEntity('0', {
    Base: { prototype: 16086, location: [132, 258] },
    Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null, progressionSupported: true },
  })
  player.sourcePath = '16086.json'
  player.map = map
  sector.addEntity(player)
  api.bindAuthorityWorld(maps, map)
  if (settings.ownedRegistry) manager.enableAuthorityRegistry()
  const requiredPrototypes = new Set(output.groundCensus.prototypes.map((row: any) => row.sourceEntry)),
    rawInputs = [
      ...base.editor.bundle.sectorSources,
      ...mobileSources,
      ...proSources.filter(row => requiredPrototypes.has(row.sourceEntry)),
    ],
    descriptor = {
      format: 'openarcanum-original-ground-sources',
      version: 1,
      maps: [
        {
          mapId: MAP,
          sourceDirectory: 'source/editor/mobs',
          census: put(`${MAP}/OriginalGroundCensus.json`, output.groundCensus),
          sources: rawInputs.map((row, index) => ({
            ...put(
              row.sourceEntry.endsWith('.mob')
                ? 'source/editor/mobs/' + row.sourceEntry.split('/').at(-1)
                : `source/ground/${index}.bin`,
              row.bytes,
            ),
            sourceEntry: row.sourceEntry,
          })),
        },
      ],
    },
    sources = await api.loadOriginalGroundSources(descriptor, {
      world: () => entries,
      region: (id: string) => (id === MAP ? output.groundCensus.loadedSectorRegion : null),
      listFiles: async () => mobileSources.map(row => 'source/editor/mobs/' + row.sourceEntry.split('/').at(-1)),
      readBytes: async (name: string) => files.get(name),
      readJson: async (name: string) => {
        const bytes = files.get(name)
        return bytes && JSON.parse(bytes.toString())
      },
    }),
    actor = entries.find(row => row.entity.base.type === 'Npc').entity,
    items = ids.map(guid => entries.find(row => row.entity.sourcePath.endsWith('/' + guid + '.json')).entity),
    registry = [
      {
        sourcePath: '16086.json',
        mapId: MAP,
        type: 'Pc',
        prototype: 16086,
        role: 'controlled-prototype',
        originalId: playerRaw.serializedId,
      },
      ...sources.maps[0].proof.objects.map((row: any) => ({
        sourcePath: row.census.relativePath,
        mapId: MAP,
        type: row.census.type,
        prototype: row.census.prototypeId,
        role: 'source',
        originalId: row.record.serializedId,
      })),
    ],
    prepared = api.converter.prepareOriginalSocialCatalog({
      sourceProfile: 'owned-source-healing-inputs-v1',
      registry,
      actors: [
        { sourcePath: '16086.json', mapId: MAP, record: playerRaw, prototype: playerRaw },
        { sourcePath: actor.sourcePath, mapId: MAP, record: npcMob.record, prototype: npcPro.record },
      ],
      aiPackets: {
        sourceEntry: 'owned/ai.mes',
        bytes: Buffer.from('{0}{0 1000 1000 20 6 15 2001 2001 2 0 0 2001 2001 0 20 1 1}\n'),
      },
      effectRules: {
        sourceEntry: 'owned/effect.mes',
        bytes: Buffer.from('{64}{}\n{82}{st +1, in -1}\n{158}{speed -2}\n'),
      },
    }),
    catalog = api.runtime.readOriginalSocialCatalog(
      prepared.bytes,
      prepared.descriptor,
      registry.map(({ originalId, ...row }: any) => row),
    ),
    metadata = api.captureOriginalNpcEquipmentContent({ sources, manager, map, actor })
  const sf = startupFixture.originalStartupFixture({ ...api, social: api.converter })
  sf.files.set('rules/social.json', Buffer.from(prepared.bytes))
  sf.rewrite(sf.descriptor.socialModule, (module: any) => {
    module.sha256 = hash(prepared.bytes)
  })
  sf.reader.world = registry.map(({ originalId, ...row }: any) => row)
  const startup = await sf.load()
  assert.ok(startup)
  for (const [name, row] of Object.entries(sf.descriptor.templates) as [string, any][]) {
    const raw = JSON.parse(sf.files.get(row.runtime.path)!.toString()),
      filename = 'bootstrap/' + row.runtime.path
    files.set(filename, Buffer.from(JSON.stringify(raw)))
    await manager.loadPrototype(String(row.prototypeId), filename)
  }
  const starting = new api.Starting(startup.content).prepare(
    api.createOriginalStartingInventoryEcsHost({
      actor: player,
      manager,
      content: startup.content,
      templates: startup.templates,
      carryCapacity: 4000,
    }),
  )
  starting.apply()
  starting.publish()
  const ownership = new api.Ownership(map, player, {
      equipmentItems: [starting.marker.clothingId],
      getCarryCapacity: () => 4000,
    }),
    engine = new api.ScriptEngine({
      seed: 1,
      resolver: { contentIdentity: 'owned-source-healing-inputs-v1', resolve: () => undefined },
      host: {
        getObject(id: string, draft: any) {
          const item = ownership.itemView(id, draft)
          if (item)
            return {
              id,
              type: item.entity.base.type,
              prototype: item.entity.base.prototype,
              mapId: item.map.id,
              location: [...item.location],
            }
          const entity = [...manager.entities.values()].find(
            (value: any) => value.id === id || value.sourcePath === id,
          ) as any
          return entity
            ? {
                id,
                type: entity.base.type,
                prototype: entity.base.prototype,
                mapId: entity.map.id,
                location: [entity.base.location.x, entity.base.location.y],
              }
            : null
        },
        isOff: () => false,
        prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
        emitPresentation() {},
        finalizeDraft(draft: any) {
          ownership.finalizeDraft(draft)
        },
      },
    }),
    bindings = { sources, manager, map, actor, player, scripts: engine, ownership, catalog, metadata },
    capture = () => api.captureOriginalNpcHealingInputs(bindings)
  const inputs: any[] = [],
    cleanups: (() => void)[] = []
  t.after(() => {
    for (const cleanup of cleanups.reverse()) cleanup()
    for (const input of inputs) api.disposeOriginalNpcHealingInputs(input)
    metadata.dispose()
    engine.dispose()
    ownership.clear()
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
    events.removeAllListeners()
    events._queue = {}
    maps.clear()
  })
  return {
    manager,
    map,
    player,
    actor,
    items,
    sources,
    catalog,
    metadata,
    ownership,
    engine,
    bindings,
    startup,
    starting,
    addCleanup(fn: () => void) {
      cleanups.push(fn)
    },
    capture() {
      const input = capture()
      inputs.push(input)
      return input
    },
  }
}
const image = (f: any) => ({
  scripts: f.engine.snapshot(),
  ownership: f.ownership.checkpointStates(),
  inventory: f.actor.critter.inventory.map((row: any) => ({ id: row.id, slot: row.slot })),
  count: f.actor.critter.inventoryIndex,
})
const readKit = (f: any, input: any) => {
  let result: any
  const tx = f.engine.prepareDraft((draft: any) => {
    result = api.readOriginalNpcHealingKit(input, draft)
  })
  tx.rollback()
  return result
}
function restore(object: object, key: PropertyKey, value: PropertyDescriptor | undefined) {
  if (value) Object.defineProperty(object, key, value)
  else Reflect.deleteProperty(object, key)
}

function artSource(f: any) {
  const widths = new Map([
      [7059, 64],
      [6051, 64],
      [6053, 96],
      [6062, 32],
      [15199, 32],
    ]),
    seen = new Set<number>(),
    files = new Map<string, Buffer>(),
    items: any[] = []
  for (const item of f.metadata.items) {
    if (seen.has(item.prototypeId)) continue
    seen.add(item.prototypeId)
    const width = widths.get(item.prototypeId)!,
      height = 32,
      path = `owned/inventory/${item.prototypeId}.ART`,
      bytes = startupFixture.artwork([{ width, height }])
    files.set(path, bytes)
    items.push({
      prototypeId: item.prototypeId,
      rawId: item.nativeInventoryAid,
      path,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      rotation: 0,
      frame: 0,
      width,
      height,
    })
  }
  return {
    document: {
      format: 'openarcanum-original-npc-healing-inventory-art',
      version: 1,
      actorId: f.actor.sourcePath,
      items,
    },
    files,
    reader: {
      async readBytes(path: string) {
        return files.get(path)
      },
    },
  }
}
const earlyBindings = (f: any) => ({
  sources: f.sources,
  manager: f.manager,
  map: f.map,
  actor: f.actor,
  player: f.player,
  catalog: f.catalog,
  metadata: f.metadata,
  ownership: f.ownership,
})
const attributes = () => ({
  strength: 8,
  dexterity: 8,
  constitution: 8,
  beauty: 8,
  intelligence: 8,
  perception: 8,
  willpower: 8,
  charisma: 8,
})
async function goldFixture(t: import('node:test').TestContext) {
  const f = await fixture(t),
    progression = new api.Progression(f.player, {
      version: 2,
      actorId: '16086.json',
      profile: 'neutral-human',
      baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes: attributes() },
    })
  progression.bindQuests(new Map())
  progression.bindEncounters({}, () => [])
  const social = new api.Social({
    map: f.map,
    player: f.player,
    catalog: f.catalog,
    progression,
    targetIds: [f.actor.sourcePath],
    clockMs: () => f.engine.clockMs,
    areaId: () => 0,
    npcName: () => 'Owned fixed NPC17102',
    inventoryNames: () => [],
    prepareFollowers: () => [],
  })
  social.bindScriptEngine(f.engine)
  const art = artSource(f),
    content = await api.loadOriginalNpcHealingInventoryArt(art.document, earlyBindings(f), art.reader)
  let gold: any, lifecycle: any
  const base = api.originalStartupGoldGrid(
      f.startup,
      f.ownership,
      () => progression.carryCapacity(),
      () => gold,
    ),
    grid = api.originalNpcHealingGoldGrid({
      bindings: earlyBindings(f),
      inventoryArt: content,
      startup: f.startup,
      base,
      social,
      gold: () => gold,
    }),
    terrain = originalItemBirthTerrainFixture(api)
  gold = new api.Gold({
    ownership: f.ownership,
    factory: f.manager,
    template: { basicPrototypeId: 9056, prototypeId: 9076, raw: f.startup.templates.gold.raw },
    existingIds: [f.starting.marker.goldId],
    recipientIds: [f.player.sourcePath, f.actor.sourcePath],
    cacheOwnerIds: [f.player.sourcePath, f.actor.sourcePath],
    insertionProfile: 'original-grid-v1',
    originalGrid: grid,
    terrainAt: terrain.terrainAt,
    lifecycle: () => lifecycle,
    invokeHook: () => true,
  })
  lifecycle = new api.Lifecycle({
    ownership: f.ownership,
    reviewItem: (entity: any) => gold.reviewGold(entity) || grid.reviewedNativeKit(entity),
    invokeHook: () => true,
    stageNpcCheckWield(id: string, draft: any) {
      social.stageNpcCheckWield(id, draft)
    },
  })
  f.ownership.bindNativeItemProfile(
    (entity: any) => grid.reviewedNativeKit(entity),
    (entity: any) => grid.nativeKitWeight(entity),
  )
  f.engine.host.finalizeDraft = (draft: any) => {
    gold.finalizeDraft(draft)
    social.finalizeDraft(draft)
    f.ownership.finalizeDraft(draft)
    progression.finalizeDraft(draft)
  }
  f.addCleanup(() => {
    gold.clear()
    progression.clear()
  })
  return { ...f, progression, social, art, content, grid, gold, lifecycle }
}
const invocation = { scriptId: 'owned:fixed-healer-gold', playerId: '0', triggererId: '0' }
const publish = (tx: any) => {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}
const goldImage = (f: any) => ({
  ...image(f),
  gold: f.gold.checkpoint(),
  social: f.social.snapshot(),
  pcGold: f.gold.amount(f.player.sourcePath),
  npcGold: f.gold.amount(f.actor.sourcePath),
})

test('healer inventory ART loads real authored frames for all five genuine Source prototypes and rejects copied geometry', async t => {
  const f = await fixture(t),
    art = artSource(f),
    b = earlyBindings(f),
    content = await api.loadOriginalNpcHealingInventoryArt(art.document, b, art.reader)
  assert.equal(Object.isFrozen(content), true)
  assert.deepEqual(
    f.metadata.items.map((item: any) => api.readOriginalNpcHealingInventoryFootprint(content, f.metadata, item)),
    [
      { columns: 2, rows: 1 },
      { columns: 2, rows: 1 },
      { columns: 3, rows: 1 },
      { columns: 1, rows: 1 },
      { columns: 1, rows: 1 },
      { columns: 1, rows: 1 },
      { columns: 1, rows: 1 },
    ],
  )
  assert.throws(
    () => api.readOriginalNpcHealingInventoryFootprint({ ...content }, f.metadata, f.metadata.items[0]),
    /uncaptured|foreign/,
  )
  assert.throws(
    () => api.readOriginalNpcHealingInventoryFootprint(content, f.metadata, { ...f.metadata.items[0] }),
    /uncaptured|foreign/,
  )
  for (const mode of ['hash', 'width', 'aid', 'omitted', 'duplicate'] as const) {
    const bad = structuredClone(art.document)
    if (mode === 'hash') bad.items[0].sha256 = '0'.repeat(64)
    if (mode === 'width') bad.items[0].width++
    if (mode === 'aid') bad.items[0].rawId++
    if (mode === 'omitted') bad.items.pop()
    if (mode === 'duplicate') bad.items[4] = bad.items[0]
    await assert.rejects(
      () => api.loadOriginalNpcHealingInventoryArt(bad, b, art.reader),
      /hash|dimensions|Source|prototype|row/,
    )
  }
  let gets = 0
  const getter = { ...art.document }
  Object.defineProperty(getter, 'items', {
    get() {
      gets++
      return art.document.items
    },
  })
  await assert.rejects(() => api.loadOriginalNpcHealingInventoryArt(getter, b, art.reader), /DATA/)
  assert.equal(gets, 0)
  assert.equal(await api.loadOriginalNpcHealingInventoryArt(null, b, art.reader), null)
})

test('actual fixed Source NPC Gold payment uses native footprints carry weight cache and Social maintenance without generated enrollment', async t => {
  const f = await goldFixture(t),
    before = goldImage(f),
    pcPile = f.starting.marker.goldId
  assert.equal(before.pcGold, 400)
  assert.equal(before.npcGold, 0)
  let scriptReads = 0
  const bindings = earlyBindings(f)
  Object.defineProperty(bindings, 'scripts', {
    get() {
      scriptReads++
      throw Error('pre-Script grid must not read this')
    },
  })
  const preScriptGrid = api.originalNpcHealingGoldGrid({
    bindings,
    inventoryArt: f.content,
    startup: f.startup,
    base: api.originalStartupGoldGrid(
      f.startup,
      f.ownership,
      () => 4000,
      () => f.gold,
    ),
    social: f.social,
    gold: () => f.gold,
  })
  assert.equal(scriptReads, 0)
  assert.equal(preScriptGrid.reviewedNativeKit(f.items[4]), true)
  assert.equal(preScriptGrid.nativeKitWeight(f.items[4]), 10)
  assert.equal(preScriptGrid.reviewedNativeKit(f.items[0]), false)
  const payment = f.engine.prepareDraft((draft: any) => {
    const host = f.grid.insertionHost(pcPile, f.actor.sourcePath, draft)
    assert.deepEqual(
      [host.holderType, host.readCurrentWeight(), host.readIncomingWeight(), host.readCarryCapacity()],
      ['Npc', 320, 0, 4500],
    )
    assert.deepEqual(api.checkOriginalInventoryInsertion(host), { code: 0, inventoryLocation: 11 })
    f.gold.scriptTransfer(f.player.id, f.actor.sourcePath, 25, draft, invocation)
    assert.equal(f.gold.amount(f.player.sourcePath, draft), 375)
    assert.equal(f.gold.amount(f.actor.sourcePath, draft), 25)
    assert.equal(f.social.readFlags(f.actor.sourcePath, draft).npcFlags & 0x40, 0x40)
  })
  publish(payment)
  assert.deepEqual(
    [f.gold.amount(f.player.sourcePath), f.gold.amount(f.actor.sourcePath), f.actor.critter.inventoryIndex],
    [375, 25, 8],
  )
  const pile = f.ownership.itemView(f.actor.critter.goldId)
  assert.equal(pile.parent, f.actor.sourcePath)
  assert.equal(pile.invLocation, 11)
  assert.equal(pile.entity.base.prototype, 9076)
  assert.deepEqual(
    f.actor.critter.inventory.slice(0, 7).map((row: any) => row.id),
    f.items.map((item: any) => item.sourcePath),
  )
  assert.deepEqual(
    f.items.slice(4).map((item: any) => item.generic.usageCountRemaining),
    [10, 10, 10],
  )
})

test('fixed NPC grid validates saved candidate locations rather than substituting live source slots', async t => {
  const f = await goldFixture(t),
    saved = f.ownership.checkpointStates(),
    before = goldImage(f)
  f.grid.validateOwnership(saved, f.ownership.items, f.ownership.owners)
  const overlap = structuredClone(saved),
    item = overlap.items.find((row: any) => row.id === f.items[4].sourcePath)
  item.inventoryLocation = 7
  assert.throws(() => f.grid.validateOwnership(overlap, f.ownership.items, f.ownership.owners), /overlap/)
  assert.equal(f.items[4].item.invLocation, 8)
  assert.deepEqual(goldImage(f), before)
  const mismatched = structuredClone(saved)
  mismatched.items.find((row: any) => row.id === f.items[4].sourcePath).parent = null
  assert.throws(() => f.grid.validateOwnership(mismatched, f.ownership.items, f.ownership.owners), /reciprocal/)
})

test('late actual Gold payment failure restores fixed cache inventory Social and Script state before a fresh retry', async t => {
  const f = await goldFixture(t),
    before = goldImage(f),
    prepare = (fault: boolean) =>
      f.engine.prepareDraft((draft: any) => {
        f.gold.scriptTransfer(f.player.id, f.actor.sourcePath, 25, draft, invocation)
        if (fault)
          draft.enlist({
            apply() {
              throw undefined
            },
            rollback() {},
          })
      })
  const failed = prepare(true)
  let caught = false,
    observed: unknown = 1
  try {
    failed.commit()
  } catch (error) {
    caught = true
    observed = error
  }
  assert.equal(caught, true)
  assert.equal(observed, undefined)
  assert.deepEqual(goldImage(f), before)
  publish(prepare(false))
  assert.equal(f.gold.amount(f.actor.sourcePath), 25)
  assert.equal(f.actor.critter.inventoryIndex, 8)
  assert.equal(f.actor.critter.inventory[7].id, f.actor.critter.goldId)
})
