// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored native119 NPC17102/PC/held-item bytes. These are
// real Heal10 backend/Gold/Resource/Generic owner tests, not retail H/queue acceptance.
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
        "export {default as HealBackend} from './server/authority/AuthorityOriginalNpcHealSkill'",
        "export {default as Scripts} from './server/authority/AuthorityScripts'",
        "export {default as SourceDamage} from './server/authority/AuthoritySourcePcScriptDamage'",
        "export {default as Calendar,loadOriginalCalendar,readOriginalCalendarDateTimeAtElapsed} from './server/authority/OriginalCalendar'",
        "export {originalItemDecayGameSeconds} from './server/authority/AuthorityOriginalItemDecay'",
        "export {originalRandomBetween} from './shared/scripting/OriginalRandom'",
        "export {default as HealingContext} from './server/authority/AuthorityOriginalNpcHealingContext'",
        "export {default as Resources,readAuthorityResourceActor,readAuthorityResourceFinalizingActor} from './server/authority/AuthorityResources'",
        "export {ORIGINAL_FATIGUE_RECOVERY_DELAY_MS,validateOriginalFatigueQueue} from './server/combat/OriginalFatigue'",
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
        "export {default as ScriptEngine,assertScriptFinalizingDraft,readScriptFinalizingFatigueEvents} from './shared/scripting/ScriptEngine'",
        "export {default as Ownership} from './server/authority/InventoryOwnership'",
        "export * as objects from '../../asset-converter/lib/src/maps/OriginalObject.cts'",
        "export * as converter from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
        "export * as writer from '../../asset-converter/lib/src/maps/OriginalRegionWriter.cts'",
        "export * as runtime from './server/dialogue/OriginalSocialCatalog'",
        "export * as formats from '@openarcanum/original-formats/maps/OriginalEntityProjection'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-source-heal-backend-tests.ts',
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
  deferGold?: boolean
  ownedRegistry?: boolean
  firstUses?: number
  firstLocation?: number
  kitFlags?: number
  firstOff?: boolean
  packed?: number
  intelligence?: number
  seed?: number
  randomProfile?: 'original-lcg15-v1' | 'xorshift32-v1'
  vetoDestroy?: boolean
  deferNativeProfile?: boolean
  goldObserver?: () => void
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
      HP_DAMAGE: 0,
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
    scripts = await api.Scripts.load({
      map,
      player,
      dataPath: path.resolve(__dirname),
      bindings: null,
      descriptor: null,
      randomProfile: settings.randomProfile ?? 'original-lcg15-v1',
      effects() {},
      itemObject(id: string, draft: any) {
        const item = ownership.itemView(id, draft)
        return item
          ? {
              id,
              type: item.entity.base.type,
              prototype: item.entity.base.prototype,
              mapId: item.map.id,
              location: [...item.location],
            }
          : null
      },
      finalizeDraft(draft: any) {
        ownership.finalizeDraft(draft)
      },
    }),
    engine = scripts.engine,
    bindings = { sources, manager, map, actor, player, scripts: engine, ownership, catalog, metadata },
    capture = () => api.captureOriginalNpcHealingInputs(bindings)
  const inputs: any[] = [],
    cleanups: (() => void)[] = []
  t.after(() => {
    for (const cleanup of cleanups.reverse()) cleanup()
    for (const input of inputs) api.disposeOriginalNpcHealingInputs(input)
    metadata.dispose()
    scripts.dispose()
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
    scripts,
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
async function goldFixture(t: import('node:test').TestContext, settings: Settings = {}) {
  const f = await fixture(t, settings),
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
  const hookCalls: any[] = []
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
      gold: () => {
        settings.goldObserver?.()
        return gold
      },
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
    invokeHook: (point: number, id: string, triggerer: string) => {
      hookCalls.push({ point, id, triggerer })
      return (point === 2 && !settings.vetoDestroy) || point === 28
    },
    stageNpcCheckWield(id: string, draft: any) {
      social.stageNpcCheckWield(id, draft)
    },
  })
  if (!settings.deferNativeProfile)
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
  return { ...f, progression, social, art, content, grid, gold, lifecycle, hookCalls }
}
const invocation = Object.freeze({
  scriptId: 'owned:fixed-healer-effect',
  playerId: '0',
  triggererId: '0',
  attachmentPoint: 9,
  attacheeId: '0',
  extraId: null,
})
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

// The immutable native Source remains healthy0 for Social admission. A real
// SourcePcScriptDamage operation creates the canonical wound in its actual
// ScriptDraft, including its Resting request and zero FT/Poison notifications.
async function backendFixture(t: import('node:test').TestContext, settings: Settings = {}) {
  const f = await goldFixture(t, { ...settings, ownedRegistry: true, deferNativeProfile: true }),
    vitals: any[] = [],
    calendarBytes = Buffer.from('{4}{1885}{5}{15}\n'),
    calendarContent = await api.loadOriginalCalendar(
      {
        format: 'openarcanum-original-calendar',
        version: 1,
        profile: 'source-arcanum-calendar-v1',
        sourceEntry: 'rules/gameinit.mes',
        source: { path: 'owned/calendar.mes', sha256: createHash('sha256').update(calendarBytes).digest('hex') },
      },
      { readBytes: async () => calendarBytes },
    ),
    calendar = new api.Calendar(calendarContent)
  const gameSeconds = (draft: any) => {
    f.engine.assertDraft(draft)
    return api.originalItemDecayGameSeconds(calendar.dateTimeAt(draft.gameClockMs()))
  }
  let resources: any
  const assertRecoveryActor = (actor: any, draft: any) => {
    f.engine.assertDraft(draft)
    assert.equal(actor, f.player, 'actual controlled Source actor')
    assert.equal(api.readAuthorityResourceActor(resources, actor, draft).profile, 'original-pc64')
  }
  resources = new api.Resources({
    map: f.map,
    player: f.player,
    progression: f.progression,
    ownedRules: null,
    retail: { catalog: f.catalog, actorIds: ['0'], realtime: true },
    assertDraft: (draft: any) => f.engine.assertDraft(draft),
    assertFinalizingDraft: (draft: any) => api.assertScriptFinalizingDraft(f.engine, draft),
    requestOriginalResting(actor: any, draft: any) {
      assertRecoveryActor(actor, draft)
      draft.enqueueHostEvent(
        { kind: 'original-resting', nativeType: 7, holderId: '0', scheduledAtSeconds: gameSeconds(draft) },
        3600000,
      )
    },
    requestOriginalFatigueRecovery(actor: any, draft: any) {
      assertRecoveryActor(actor, draft)
      draft.enqueueHostEvent(
        { kind: 'original-fatigue', nativeType: 8, holderId: '0', subtype: 0, scheduledAtSeconds: gameSeconds(draft) },
        api.ORIGINAL_FATIGUE_RECOVERY_DELAY_MS,
      )
    },
    publishVitals(changes: any) {
      vitals.push(...structuredClone(changes))
    },
  })
  const damage = new api.SourceDamage({
      manager: f.manager,
      map: f.map,
      actor: f.player,
      scripts: f.scripts,
      resources,
      ownership: f.ownership,
      gameSeconds,
    }),
    backend = new api.HealBackend({ ...f.bindings, resources, lifecycle: f.lifecycle, gold: f.gold }),
    finalize = f.engine.host.finalizeDraft
  f.ownership.bindNativeItemProfile(
    (entity: any) => backend.reviewKnownKit(entity),
    (entity: any) => backend.weight(entity),
  )
  f.engine.host.finalizeDraft = (draft: any) => {
    const rows = api.readScriptFinalizingFatigueEvents(f.engine, draft),
      state = api.readAuthorityResourceFinalizingActor(resources, f.player, draft)
    api.validateOriginalFatigueQueue(
      rows,
      state.fatiguePoints < state.maxFatigue && (state.life !== 'dead' || rows.length !== 0),
      (clockMs: number) =>
        api.originalItemDecayGameSeconds(api.readOriginalCalendarDateTimeAtElapsed(calendar, clockMs)),
    )
    finalize(draft)
    resources.finalizeDraft(draft)
  }
  f.addCleanup(() => {
    backend.dispose()
    damage.dispose()
    resources.clear()
    calendar.dispose()
  })
  if (!settings.deferGold) {
    publish(
      f.engine.prepareDraft((draft: any) => {
        assert.equal(f.gold.scriptTransfer(f.player.id, f.actor.sourcePath, 25, draft, invocation), true)
      }),
    )
    assert.deepEqual(
      [f.gold.amount(f.player.sourcePath), f.gold.amount(f.actor.sourcePath), f.actor.critter.inventoryIndex],
      [375, 25, 8],
    )
  } else
    assert.deepEqual(
      [f.gold.amount(f.player.sourcePath), f.gold.amount(f.actor.sourcePath), f.actor.critter.inventoryIndex],
      [400, 0, 7],
    )
  assert.equal(api.readAuthorityResourceActor(resources, f.player).hitPoints, 30)
  assert.equal(f.player.base.health.damage, 0)
  publish(
    f.engine.prepareDraft((draft: any) => {
      damage.damage('0', 10, 3, draft, invocation)
    }),
  )
  assert.deepEqual(
    [api.readAuthorityResourceActor(resources, f.player).hitPoints, resources.snapshot().sequence, vitals.length],
    [20, 3, 3],
  )
  assert.equal(f.player.base.health.damage, 0)
  assert.equal(f.engine.snapshot().scheduled.length, 1)
  // This is the real trusted native004CEED0 draft API, not a private snapshot
  // patch. Injury consumes no RNG; seed setup precedes the measured effect.
  if (f.engine.randomProfile === 'original-lcg15-v1')
    publish(
      f.engine.prepareDraft((draft: any) => {
        draft.seedOriginalRandom(settings.seed ?? 1)
      }),
    )
  return {
    ...f,
    resources,
    backend,
    vitals,
    calendar,
    damage,
    setupVitals: vitals.length,
    setupHealthSequence: api.readAuthorityResourceActor(resources, f.player).healthSequence,
  }
}
const backendImage = (f: any) => ({
  ...goldImage(f),
  resources: f.resources.snapshot(),
  uses: f.backend.uses.snapshot(),
})
function selectedKit(f: any) {
  let value: any
  const tx = f.engine.prepareDraft((draft: any) => {
    value = f.backend.readSelectedKit(draft)
  })
  tx.rollback()
  return value
}
function twoDraws(seed: number) {
  const main = api.originalRandomBetween(seed, 1, 100),
    secondary = api.originalRandomBetween(main.seed, 1, 100)
  return { main: main.value, secondary: secondary.value, seed: secondary.seed }
}
function seedFor(success: boolean) {
  for (let seed = 0; seed < 4096; seed++) if (twoDraws(seed).main <= 95 === success) return seed
  throw new Error('owned seed search failed')
}
function effect(f: any, path = selectedKit(f).sourcePath, flags = 0) {
  let result: any
  const tx = f.engine.prepareDraft((draft: any) => {
    result = f.backend.perform(path, flags, draft, invocation)
  })
  return { tx, result }
}

test('real NPC Heal10 backend joins paid Gold-tail context, native RNG, Source PC HP and retained canonical kit count in one draft', async t => {
  const seed = seedFor(true),
    f = await backendFixture(t, { seed }),
    kit = selectedKit(f),
    before = backendImage(f),
    draws = twoDraws(seed)
  const menu = f.engine.prepareDraft((draft: any) => {
    assert.equal(f.backend.readCollege(draft), 0)
    assert.equal(f.backend.readSkill(draft).effectiveLevel, 20)
    assert.equal(f.backend.servicePermission(kit, draft), 0)
    assert.equal(f.backend.servicePermission(null, draft), 1)
  })
  publish(menu)
  assert.deepEqual(backendImage(f), before, 'menu queries do not consume RNG, uses or HP')
  const { tx, result } = effect(f, kit.sourcePath)
  assert.equal(api.readAuthorityResourceActor(f.resources, f.player).hitPoints, 20)
  assert.deepEqual(backendImage(f), before, 'preparation has not published any canonical owner')
  assert.deepEqual(result, {
    processed: true,
    success: true,
    secondary: draws.secondary <= 47,
    flags: 1 | (draws.secondary <= 47 ? 16 : 0),
    targetLocation: { x: 132, y: 258 },
    healingAmount: 30,
    removedCauseSeven: false,
    kit: { kind: 'uses-written', before: 10, after: 9 },
  })
  publish(tx)
  const reading = api.readAuthorityResourceActor(f.resources, f.player)
  assert.deepEqual(
    [reading.profile, reading.hitPoints, reading.maxHitPoints, reading.healthSequence, f.vitals.length],
    ['original-pc64', 30, 30, f.setupHealthSequence + 1, f.setupVitals + 1],
  )
  assert.deepEqual(f.backend.uses.snapshot(), {
    version: 1,
    kits: [{ sourcePath: kit.sourcePath, usageCountRemaining: 9 }],
  })
  assert.equal(f.engine.snapshot().randomProfile, 'original-lcg15-v1')
  assert.equal(f.engine.snapshot().rng, draws.seed)
  assert.equal(f.player.base.health.damage, 0, 'immutable healthy Source seed is not the canonical HP writer')
  assert.equal(
    f.items[4].generic.usageCountRemaining,
    10,
    'immutable Source Generic seed is not the canonical use writer',
  )
  assert.deepEqual(
    [f.gold.amount(f.player.sourcePath), f.gold.amount(f.actor.sourcePath), f.actor.critter.inventoryIndex],
    [375, 25, 8],
  )
  assert.deepEqual(f.hookCalls, [])
  assert.deepEqual(
    f.engine.snapshot().scheduled,
    before.scripts.scheduled,
    'full healing preserves the injury Resting request',
  )
})

test('master Heal10 failure still initializes the genuine context, consumes one retained use and both native draws without HP effects', async t => {
  const seed = seedFor(false),
    f = await backendFixture(t, { seed }),
    kit = selectedKit(f),
    draws = twoDraws(seed),
    { tx, result } = effect(f, kit.sourcePath, 2)
  assert.deepEqual(result, {
    processed: true,
    success: false,
    secondary: false,
    flags: 2,
    targetLocation: { x: 132, y: 258 },
    healingAmount: null,
    removedCauseSeven: null,
    kit: { kind: 'uses-written', before: 10, after: 9 },
  })
  publish(tx)
  assert.deepEqual(
    [
      api.readAuthorityResourceActor(f.resources, f.player).hitPoints,
      f.resources.snapshot().actors[0].healthSequence,
      f.vitals.length,
    ],
    [20, f.setupHealthSequence, f.setupVitals],
  )
  assert.equal(f.engine.snapshot().rng, draws.seed)
  assert.equal(selectedKit(f).usageCountRemaining, 9)
  assert.deepEqual([f.actor.critter.inventoryIndex, f.gold.amount(f.actor.sourcePath), f.hookCalls.length], [8, 25, 0])
})

test('backend exhaustion delegates real Destroy2 and Remove28, compacts the counted Gold-tail list and selects a fresh next kit independently', async t => {
  const f = await backendFixture(t, { seed: seedFor(true) }),
    first = selectedKit(f),
    secondPath = f.items[5].sourcePath
  for (let index = 0; index < 9; index++) {
    const { tx, result } = effect(f, first.sourcePath)
    assert.deepEqual(result.kit, { kind: 'uses-written', before: 10 - index, after: 9 - index })
    publish(tx)
  }
  const last = effect(f, first.sourcePath)
  assert.deepEqual(last.result.kit, { kind: 'destroyed', before: 1 })
  publish(last.tx)
  assert.equal(f.ownership.itemView(first.sourcePath).destroyed, true)
  assert.equal(f.actor.critter.inventoryIndex, 7)
  assert.deepEqual(
    f.hookCalls.map((call: any) => [call.point, call.id]),
    [
      [2, first.sourcePath],
      [28, first.sourcePath],
    ],
  )
  assert.deepEqual(
    f.backend.uses.snapshot().kits,
    [{ sourcePath: first.sourcePath, usageCountRemaining: 1 }],
    'exhaustion never writes zero before destruction',
  )
  const next = selectedKit(f)
  assert.equal(next.sourcePath, secondPath)
  assert.equal(next.usageCountRemaining, 10)
  const after = effect(f, next.sourcePath)
  publish(after.tx)
  assert.equal(selectedKit(f).usageCountRemaining, 9)
  assert.deepEqual([f.gold.amount(f.player.sourcePath), f.gold.amount(f.actor.sourcePath)], [375, 25])
  assert.equal(f.items[4].generic.usageCountRemaining, 10)
})

test('actual late common failure undoes HP, RNG and Generic count together and a fresh backend effect can retry', async t => {
  const f = await backendFixture(t, { seed: seedFor(true) }),
    path = selectedKit(f).sourcePath,
    before = backendImage(f)
  const failed = f.engine.prepareDraft((draft: any) => {
    f.backend.perform(path, 0, draft, invocation)
    draft.enlist({
      apply() {
        throw undefined
      },
      rollback() {},
    })
  })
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
  assert.deepEqual(backendImage(f), before)
  assert.equal(f.vitals.length, f.setupVitals)
  const retry = effect(f, path)
  publish(retry.tx)
  assert.equal(api.readAuthorityResourceActor(f.resources, f.player).hitPoints, 30)
  assert.equal(selectedKit(f).usageCountRemaining, 9)
  const after = backendImage(f)
  let firstFault: unknown
  assert.throws(
    () =>
      f.engine.prepareDraft((draft: any) => {
        try {
          f.backend.perform('foreign-kit', 0, draft, invocation)
        } catch (error) {
          firstFault = error
        }
        assert.throws(
          () => draft.sharedFlag('owned-heal-backend', 0),
          (error: unknown) => error === firstFault,
        )
      }),
    { code: 'SCRIPT_FAILED' },
  )
  assert.ok(firstFault)
  assert.deepEqual(backendImage(f), after)
})

test('backend refuses foreign or expired drafts and nonnative RNG, while real Destroy2 veto retains the same old kit count', async t => {
  const f = await backendFixture(t, { seed: seedFor(true), vetoDestroy: true }),
    path = selectedKit(f).sourcePath
  for (let index = 0; index < 9; index++) publish(effect(f, path).tx)
  const retained = effect(f, path)
  assert.deepEqual(retained.result.kit, { kind: 'retained', before: 1 })
  publish(retained.tx)
  assert.equal(f.ownership.itemView(path).destroyed, false)
  assert.equal(selectedKit(f).sourcePath, path)
  assert.equal(selectedKit(f).usageCountRemaining, 1)
  assert.deepEqual(
    f.hookCalls.map((call: any) => call.point),
    [2],
  )
  assert.equal(f.actor.critter.inventoryIndex, 8)
  const other = await backendFixture(t, { seed: seedFor(true) }),
    before = backendImage(f)
  assert.throws(
    () =>
      other.engine.prepareDraft((draft: any) => {
        f.backend.perform(path, 0, draft, invocation)
      }),
    { code: 'INVALID_INVOCATION', message: /this engine's active draft/ },
  )
  assert.deepEqual(backendImage(f), before)
  let expired: any
  const captured = f.engine.prepareDraft((draft: any) => {
    expired = draft
  })
  captured.rollback()
  assert.throws(() => f.backend.perform(path, 0, expired, invocation))
  assert.deepEqual(backendImage(f), before)
  const legacy = await backendFixture(t, { randomProfile: 'xorshift32-v1', seed: 1 }),
    legacyBefore = backendImage(legacy),
    legacyPath = selectedKit(legacy).sourcePath
  assert.throws(
    () =>
      legacy.engine.prepareDraft((draft: any) => {
        legacy.backend.perform(legacyPath, 0, draft, invocation)
      }),
    /actual original LCG profile required/,
  )
  assert.deepEqual(backendImage(legacy), legacyBefore)
  f.backend.dispose()
  assert.throws(() => f.backend.uses, /disposed world/)
})

test('native healing request queries read genuine Source fatigue92 and current carrying320 without RNG or owner effects', async t => {
  const f = await backendFixture(t, { seed: seedFor(true) }),
    before = backendImage(f)
  let escaped: any
  const query = f.engine.prepareDraft((draft: any) => {
    escaped = draft
    assert.equal(f.backend.readFatigue(draft), 92)
    const carrying = f.grid.readEncumbrance(draft)
    assert.deepEqual(carrying, { weight: 320, capacity: 4500, encumbrance: 0 })
    assert.equal(Object.isFrozen(carrying), true)
  })
  publish(query)
  assert.deepEqual(backendImage(f), before)
  assert.equal(f.vitals.length, f.setupVitals)
  assert.throws(() => f.backend.readFatigue(escaped), { code: 'INVALID_INVOCATION', message: /active draft/ })
  assert.throws(() => f.grid.readEncumbrance(escaped), /draft|transaction|expired/i)
  const first = selectedKit(f),
    destroy = f.engine.prepareDraft((draft: any) => {
      assert.deepEqual(f.grid.readEncumbrance(draft), { weight: 320, capacity: 4500, encumbrance: 0 })
      f.backend.uses.writeKitUses(first.sourcePath, 10, 5, draft)
      for (let count = 5; count > 1; count--) f.backend.uses.writeKitUses(first.sourcePath, count, count - 1, draft)
      assert.equal(f.backend.uses.destroyKit(first.sourcePath, 1, draft, invocation), 'destroyed')
      assert.deepEqual(f.grid.readEncumbrance(draft), { weight: 310, capacity: 4500, encumbrance: 0 })
      assert.equal(f.backend.readFatigue(draft), 92)
    })
  publish(destroy)
  assert.deepEqual(
    f.hookCalls.map((call: any) => call.point),
    [2, 28],
  )
  assert.equal(f.actor.critter.inventoryIndex, 7)
  const after = backendImage(f),
    again = f.engine.prepareDraft((draft: any) => {
      assert.deepEqual(f.grid.readEncumbrance(draft), { weight: 310, capacity: 4500, encumbrance: 0 })
      assert.equal(f.backend.readFatigue(draft), 92)
    })
  publish(again)
  assert.deepEqual(backendImage(f), after)
})

test('encumbrance reads a real pending native Gold tail as zero weight and refuses malformed counted ownership', async t => {
  const f = await goldFixture(t, { ownedRegistry: true }),
    before = goldImage(f)
  const transfer = f.engine.prepareDraft((draft: any) => {
    assert.deepEqual(f.grid.readEncumbrance(draft), { weight: 320, capacity: 4500, encumbrance: 0 })
    assert.equal(f.gold.scriptTransfer(f.player.id, f.actor.sourcePath, 25, draft, invocation), true)
    assert.equal(f.ownership.inventoryOwnerView(f.actor.sourcePath, draft).inventoryIndex, 8)
    assert.deepEqual(f.grid.readEncumbrance(draft), { weight: 320, capacity: 4500, encumbrance: 0 })
  })
  transfer.rollback()
  assert.deepEqual(goldImage(f), before)
  const count = f.actor.critter.inventoryIndex,
    countDescriptor = Object.getOwnPropertyDescriptor(f.actor.critter, 'inventoryIndex')
  Object.defineProperty(f.actor.critter, 'inventoryIndex', {
    value: count + 1,
    enumerable: true,
    writable: true,
    configurable: true,
  })
  try {
    assert.throws(
      () =>
        f.engine.prepareDraft((draft: any) => {
          f.grid.readEncumbrance(draft)
        }),
      /inventory|count|ownership/i,
    )
  } finally {
    restore(f.actor.critter, 'inventoryIndex', countDescriptor)
  }
  const retry = f.engine.prepareDraft((draft: any) => {
    assert.deepEqual(f.grid.readEncumbrance(draft), { weight: 320, capacity: 4500, encumbrance: 0 })
  })
  retry.rollback()
  assert.deepEqual(goldImage(f), before)
})

test('fatigue and carrying queries refuse changed current Source inputs and disposed owners without promoting raw seeds', async t => {
  const f = await backendFixture(t, { seed: seedFor(true) }),
    before = backendImage(f),
    fatigue = f.actor.critter.fatigue,
    stats = f.actor.critter.stats
  for (const [object, key, bad] of [
    [fatigue, 'damage', 1],
    [stats, 'constitution', 11],
    [stats, 'willpower', 9],
    [stats, 'level', 31],
    [f.actor, 'sourcePath', 'foreign-healer'],
  ] as const) {
    const descriptor = Object.getOwnPropertyDescriptor(object, key)
    Object.defineProperty(object, key, { value: bad, enumerable: true, writable: true, configurable: true })
    try {
      assert.throws(
        () =>
          f.engine.prepareDraft((draft: any) => {
            f.backend.readFatigue(draft)
          }),
        /Source|source|fatigue|allocation|DATA|actor/,
      )
    } finally {
      restore(object, key, descriptor)
    }
  }
  const quantity = f.items[0].ammo.quantity,
    quantityDescriptor = Object.getOwnPropertyDescriptor(f.items[0].ammo, 'quantity')
  Object.defineProperty(f.items[0].ammo, 'quantity', {
    value: quantity + 1,
    enumerable: true,
    writable: true,
    configurable: true,
  })
  try {
    assert.throws(
      () =>
        f.engine.prepareDraft((draft: any) => {
          f.grid.readEncumbrance(draft)
        }),
      (error: any) => error?.code === 'SCRIPT_FAILED' && error?.message === 'Item content changed (engine:draft:0)',
    )
  } finally {
    restore(f.items[0].ammo, 'quantity', quantityDescriptor)
  }
  const retry = f.engine.prepareDraft((draft: any) => {
    assert.equal(f.backend.readFatigue(draft), 92)
    assert.deepEqual(f.grid.readEncumbrance(draft), { weight: 320, capacity: 4500, encumbrance: 0 })
  })
  retry.rollback()
  assert.deepEqual(backendImage(f), before)
  f.backend.dispose()
  assert.throws(
    () =>
      f.engine.prepareDraft((draft: any) => {
        f.backend.readFatigue(draft)
      }),
    /disposed world/,
  )
  f.ownership.clear()
  assert.throws(
    () =>
      f.engine.prepareDraft((draft: any) => {
        f.grid.readEncumbrance(draft)
      }),
    /inventory|ownership|disposed|current|binding/i,
  )
})

test('current carrying closes earlier Source weight before a later real Gold provider can repair it', async t => {
  let f: any,
    armed = false,
    calls = 0
  f = await backendFixture(t, {
    seed: seedFor(true),
    goldObserver: () => {
      if (!armed) return
      calls++
      Object.defineProperty(f.items[0].ammo, 'quantity', {
        value: calls === 1 ? 41 : 40,
        enumerable: true,
        writable: true,
        configurable: true,
      })
    },
  })
  const before = backendImage(f),
    quantityDescriptor = Object.getOwnPropertyDescriptor(f.items[0].ammo, 'quantity')
  armed = true
  try {
    assert.throws(
      () =>
        f.engine.prepareDraft((draft: any) => {
          f.grid.readEncumbrance(draft)
        }),
      (error: any) =>
        error?.code === 'SCRIPT_FAILED' && error?.message === 'Ownership validation inputs changed (engine:draft:0)',
    )
    assert.equal(calls, 1, 'an independent close must refuse before the later Gold provider can repair the old weight')
  } finally {
    armed = false
    restore(f.items[0].ammo, 'quantity', quantityDescriptor)
  }
  const retry = f.engine.prepareDraft((draft: any) => {
    assert.deepEqual(f.grid.readEncumbrance(draft), { weight: 320, capacity: 4500, encumbrance: 0 })
  })
  retry.rollback()
  assert.deepEqual(backendImage(f), before)
})

function exhaustCurrentSourceKits(f: any, draft: any) {
  for (const item of f.items.slice(4)) {
    const path = item.sourcePath,
      current = f.backend.uses.readKit(path, draft).usageCountRemaining
    for (let count = current; count > 1; count--) f.backend.uses.writeKitUses(path, count, count - 1, draft)
    assert.equal(f.backend.uses.destroyKit(path, 1, draft, invocation), 'destroyed')
  }
}
test('nullable supplementary menu query preserves canonical first-kit counts and returns genuine null only after real exhaustion with a native Gold tail', async t => {
  const f = await backendFixture(t),
    first = selectedKit(f),
    before = backendImage(f)
  const initial = f.engine.prepareDraft((draft: any) => {
    const kit = f.backend.readSupplementary(draft)
    assert.equal(kit !== null, true)
    assert.deepEqual([kit.sourcePath, kit.listSlot, kit.usageCountRemaining], [first.sourcePath, 4, 10])
  })
  publish(initial)
  assert.deepEqual(backendImage(f), before)
  const change = f.engine.prepareDraft((draft: any) => {
    f.backend.uses.writeKitUses(first.sourcePath, 10, 9, draft)
    assert.equal(f.backend.readSupplementary(draft).usageCountRemaining, 9)
  })
  publish(change)
  assert.equal(f.items[4].generic.usageCountRemaining, 10)
  const exhausted = f.engine.prepareDraft((draft: any) => {
    exhaustCurrentSourceKits(f, draft)
    assert.equal(f.backend.readSupplementary(draft), null)
  })
  publish(exhausted)
  assert.equal(f.actor.critter.inventoryIndex, 5)
  assert.deepEqual(
    f.items.slice(4).map((item: any) => f.ownership.itemView(item.sourcePath).destroyed),
    [true, true, true],
  )
  assert.deepEqual(
    f.hookCalls.map((call: any) => call.point),
    [2, 28, 2, 28, 2, 28],
  )
  const after = backendImage(f),
    query = f.engine.prepareDraft((draft: any) => {
      assert.equal(f.backend.readSupplementary(draft), null)
      assert.equal(f.backend.readSkill(draft).effectiveLevel, 20)
    })
  publish(query)
  assert.deepEqual(backendImage(f), after)
  assert.throws(
    () =>
      f.engine.prepareDraft((draft: any) => {
        f.backend.readSelectedKit(draft)
      }),
    (error: any) => error?.code === 'SCRIPT_FAILED' && /Original NPC Healing inputs:/.test(error.message),
  )
  assert.deepEqual(backendImage(f), after)
  const npc = f.actor.npc,
    previous = Object.getOwnPropertyDescriptor(npc, 'substituteInventoryId')
  Object.defineProperty(npc, 'substituteInventoryId', {
    configurable: true,
    enumerable: true,
    writable: true,
    value: 'foreign-substitute',
  })
  try {
    assert.throws(
      () =>
        f.engine.prepareDraft((draft: any) => {
          f.backend.readSupplementary(draft)
        }),
      (error: any) => error?.code === 'SCRIPT_FAILED',
    )
  } finally {
    restore(npc, 'substituteInventoryId', previous)
  }
  const retry = f.engine.prepareDraft((draft: any) => {
    assert.equal(f.backend.readSupplementary(draft), null)
  })
  retry.rollback()
  assert.deepEqual(backendImage(f), after)
})

test('nullable supplementary menu query authenticates a real pending Gold tail and preserves strict owner and draft refusal with rollback retry', async t => {
  const f = await backendFixture(t, { deferGold: true }),
    before = backendImage(f)
  const pending = f.engine.prepareDraft((draft: any) => {
    exhaustCurrentSourceKits(f, draft)
    assert.equal(f.backend.readSupplementary(draft), null)
    assert.equal(f.gold.scriptTransfer(f.player.id, f.actor.sourcePath, 25, draft, invocation), true)
    const owner = f.ownership.inventoryOwnerView(f.actor.sourcePath, draft),
      entry = owner.entries.at(-1),
      view = f.ownership.itemView(entry.id, draft)
    assert.equal(view.entity.base.type, 'Gold')
    assert.equal(f.manager.entities.has(view.entity.id), false, 'real birth is not registered until common apply')
    assert.equal(owner.inventoryIndex, 5)
    assert.equal(f.backend.readSupplementary(draft), null)
  })
  pending.rollback()
  assert.deepEqual(backendImage(f), before)
  const retry = f.engine.prepareDraft((draft: any) => {
    assert.equal(f.backend.readSupplementary(draft).usageCountRemaining, 10)
  })
  retry.rollback()
  const committed = f.engine.prepareDraft((draft: any) => {
    exhaustCurrentSourceKits(f, draft)
    assert.equal(f.gold.scriptTransfer(f.player.id, f.actor.sourcePath, 25, draft, invocation), true)
    assert.equal(f.backend.readSupplementary(draft), null)
  })
  publish(committed)
  const after = backendImage(f)
  let forgedCalls = 0
  const forged = {
    ownership: f.ownership,
    get sourceMember() {
      forgedCalls++
      return f.gold.sourceMember
    },
  }
  assert.throws(
    () =>
      f.engine.prepareDraft((draft: any) => {
        f.backend.uses.readSupplementary(draft, forged)
      }),
    (error: any) => error?.code === 'SCRIPT_FAILED',
  )
  assert.equal(forgedCalls, 0, 'a copied Gold owner is rejected before any source callback')
  assert.deepEqual(backendImage(f), after)
  // The unchanged ordinary Ownership opening first reviews the actual PC
  // grid. StartupGoldGrid.shape calls its Gold owner for each PC footprint,
  // including clothing. Those earlier reviews precede the NPC query's guard.
  const expectedPcReviews = f.ownership.inventoryOwnerView(f.player.sourcePath).entries.map((entry: any) => entry.id),
    calls: string[] = [],
    descriptor = Object.getOwnPropertyDescriptor(f.gold, 'sourceMember'),
    actual = f.gold.sourceMember
  Object.defineProperty(f.gold, 'sourceMember', {
    configurable: true,
    value: function (entity: any) {
      calls.push(entity.sourcePath)
      return actual.call(this, entity)
    },
  })
  try {
    assert.throws(
      () =>
        f.engine.prepareDraft((draft: any) => {
          f.backend.readSupplementary(draft)
        }),
      (error: any) =>
        error?.code === 'SCRIPT_FAILED' &&
        error?.message.startsWith('Original NPC Healing inputs: Gold source dispatch differs'),
    )
    assert.deepEqual(
      calls,
      expectedPcReviews,
      'only the original PC footprint reviews run before the NPC query rejects shadow currency dispatch',
    )
  } finally {
    restore(f.gold, 'sourceMember', descriptor)
  }
  const count = f.actor.critter.inventoryIndex,
    countDescriptor = Object.getOwnPropertyDescriptor(f.actor.critter, 'inventoryIndex')
  Object.defineProperty(f.actor.critter, 'inventoryIndex', {
    configurable: true,
    enumerable: true,
    writable: true,
    value: count + 1,
  })
  try {
    assert.throws(
      () =>
        f.engine.prepareDraft((draft: any) => {
          f.backend.readSupplementary(draft)
        }),
      (error: any) => error?.code === 'SCRIPT_FAILED',
    )
  } finally {
    restore(f.actor.critter, 'inventoryIndex', countDescriptor)
  }
  let expired: any
  const final = f.engine.prepareDraft((draft: any) => {
    expired = draft
    assert.equal(f.backend.readSupplementary(draft), null)
  })
  final.rollback()
  assert.throws(() => f.backend.readSupplementary(expired), { code: 'INVALID_INVOCATION', message: /active draft/ })
  assert.deepEqual(backendImage(f), after)
  f.backend.dispose()
  assert.throws(
    () =>
      f.engine.prepareDraft((draft: any) => {
        f.backend.readSupplementary(draft)
      }),
    /disposed world/,
  )
})
