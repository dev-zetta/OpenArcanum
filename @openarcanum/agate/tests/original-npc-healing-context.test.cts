// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored native119 NPC17102/PC/held-item bytes. These are
// defining-owner context tests, not a retail scene, H menu or goal21 run.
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
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export * from './server/authority/OriginalNpcHealingInputs'",
        "export {default as HealingContext} from './server/authority/AuthorityOriginalNpcHealingContext'",
        "export {default as Resources,readAuthorityResourceActor} from './server/authority/AuthorityResources'",
        "export {default as Progression} from './server/authority/CharacterProgression'",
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
      sourcefile: 'owned-source-healing-input-tests.ts',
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
  weaponLocation?: number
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
      8,
      8,
      8,
      settings.intelligence ?? 19,
      8,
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
      NPC_FLAGS: 0x42,
      NPC_WAIT: 2,
      CRITTER_STAT_BASE_IDX: h.integers(stats),
      CRITTER_BASIC_SKILL_IDX: h.integers(skills),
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
    locations = [0, settings.weaponLocation ?? 2, 4, 7, settings.firstLocation ?? 8, 9, 10],
    itemPros = [...new Set(prototypes)].map(prototype => {
      const index = prototypes.indexOf(prototype),
        type = types[index]
      return record(type, prototype, 'prototype', {
        CURRENT_AID: 0x60000000,
        ITEM_INV_AID: 0x60000000,
        HP_PTS: 5,
        ...(type === 6 ? { AMMO_QUANTITY: 1 } : {}),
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
    playerRef = put('Prototypes/Pc/16086.json', {
      ...playerDoc,
      Critter: { ...playerDoc.Critter, progressionSupported: true },
    }),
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
    Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0 },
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
    ownership = new api.Ownership(map, player),
    engine = new api.ScriptEngine({
      seed: 1,
      resolver: { contentIdentity: 'owned-source-healing-inputs-v1', resolve: () => undefined },
      host: {
        getObject(id: string) {
          const entity = [...manager.entities.values()].find(
            (value: any) => value.id === id || value.sourcePath === id,
          ) as any
          return entity
            ? {
                id: entity.id,
                type: entity.base.type,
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
    metadata = api.captureOriginalNpcEquipmentContent({ sources, manager, map, actor }),
    bindings = { sources, manager, map, actor, player, scripts: engine, ownership, catalog, metadata },
    capture = () => api.captureOriginalNpcHealingInputs(bindings)
  const inputs: any[] = []
  t.after(() => {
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
    capture() {
      const input = capture()
      inputs.push(input)
      return input
    },
  }
}
const attributes = () =>
  Object.fromEntries(
    ['strength', 'dexterity', 'constitution', 'beauty', 'intelligence', 'perception', 'willpower', 'charisma'].map(
      id => [id, 8],
    ),
  )
async function contextFixture(t: import('node:test').TestContext, settings: Settings = {}) {
  const f = await fixture(t, settings),
    quests = new Map(),
    progression = new api.Progression(f.player, {
      version: 2,
      actorId: '16086.json',
      profile: 'neutral-human',
      baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes: attributes() },
    })
  progression.bindQuests(quests)
  let onResourceDraft: (() => void) | undefined
  const resources = new api.Resources({
      map: f.map,
      player: f.player,
      progression,
      ownedRules: null,
      retail: { catalog: f.catalog, actorIds: ['0'], realtime: true },
      assertDraft: (draft: any) => {
        f.engine.assertDraft(draft)
        onResourceDraft?.()
      },
      publishVitals() {},
    }),
    context = new api.HealingContext({ ...f.bindings, resources }),
    finalize = f.engine.host.finalizeDraft
  f.engine.host.finalizeDraft = (draft: any) => {
    finalize(draft)
    resources.finalizeDraft(draft)
    progression.finalizeDraft(draft)
  }
  t.after(() => {
    context.dispose()
    resources.clear()
  })
  return {
    ...f,
    quests,
    progression,
    resources,
    context,
    setResourceDraftCallback(callback: (() => void) | undefined) {
      onResourceDraft = callback
    },
  }
}
const image = (f: any) => ({
  engine: f.engine.snapshot(),
  ownership: f.ownership.checkpointStates(),
  resources: f.resources.snapshot(),
})
const publish = (tx: any) => {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}

test('Source NPC17102 initialization authenticates native NULL weapon and zero Backstab with actual SourcePC64 target and sole Ownership draft', async t => {
  const f = await contextFixture(t, { ownedRegistry: true }),
    before = image(f)
  let dto: any
  const tx = f.engine.prepareDraft((draft: any) => {
    dto = f.context.prepare(draft)
  })
  assert.deepEqual(dto, { flags: 0, weapon: null, skill: 2, range: 1, targetLocation: { low: 258, high: 132 } })
  assert.equal(Object.isFrozen(dto), true)
  assert.equal(Object.isFrozen(dto.targetLocation), true)
  publish(tx)
  assert.deepEqual(image(f), before)
  assert.equal(api.readAuthorityResourceActor(f.resources, f.player).profile, 'original-pc64')
  const failed = f.engine.prepareDraft((draft: any) => {
    f.context.prepare(draft)
    draft.enlist({
      apply() {
        throw undefined
      },
      rollback() {},
    })
  })
  let threw = false,
    value: unknown
  try {
    failed.commit()
  } catch (error) {
    threw = true
    value = error
  }
  assert.equal(threw, true)
  assert.equal(value === undefined, true)
  assert.deepEqual(image(f), before)
  publish(
    f.engine.prepareDraft((draft: any) => {
      f.context.prepare(draft)
    }),
  )
  assert.deepEqual(image(f), before)
})

test('Source NPC healing initialization refuses a genuinely authored current1004 weapon without changing pending CheckWield or selecting a kit as weapon', async t => {
  const f = await contextFixture(t, { weaponLocation: 1004 }),
    before = image(f)
  assert.equal(f.actor.npc.flags.has('CheckWield'), true)
  assert.deepEqual(
    f.metadata.items.map((row: any) => row.sourceInvLocation),
    [0, 1004, 4, 7, 8, 9, 10],
  )
  assert.throws(
    () =>
      f.engine.prepareDraft((draft: any) => {
        f.context.prepare(draft)
      }),
    /equipped weapon.*native/,
  )
  assert.deepEqual(image(f), before)
  assert.equal(f.items[1].base.type, 'Weapon')
  assert.equal(f.items[4].base.type, 'Generic')
  assert.equal(f.actor.npc.flags.has('CheckWield'), true)
})

test('Source NPC initialization refuses foreign and expired drafts, disposed owners and a genuine Resource draft boundary ending its context', async t => {
  const f = await contextFixture(t),
    foreign = await contextFixture(t)
  let escaped: any
  assert.throws(
    () =>
      foreign.engine.prepareDraft((draft: any) => {
        f.context.prepare(draft)
      }),
    /active draft|engine|draft/,
  )
  const tx = f.engine.prepareDraft((draft: any) => {
    escaped = draft
    f.context.prepare(draft)
  })
  tx.rollback()
  assert.throws(() => f.context.prepare(escaped), /active draft|draft/)
  let called = false
  f.setResourceDraftCallback(() => {
    f.setResourceDraftCallback(undefined)
    called = true
    f.context.dispose()
  })
  assert.throws(
    () =>
      f.engine.prepareDraft((draft: any) => {
        f.context.prepare(draft)
      }),
    /disposed|source inputs|world owner/,
  )
  assert.equal(called, true)
  assert.throws(
    () =>
      f.engine.prepareDraft((draft: any) => {
        f.context.prepare(draft)
      }),
    /disposed/,
  )
  foreign.context.dispose()
  assert.throws(
    () =>
      foreign.engine.prepareDraft((draft: any) => {
        foreign.context.prepare(draft)
      }),
    /disposed/,
  )
  const between = await contextFixture(t)
  let laterApplied = false
  const invalidated = between.engine.prepareDraft((draft: any) => {
    between.context.prepare(draft)
    draft.enlist({
      preflightApply() {
        between.resources.clear()
      },
      apply() {
        laterApplied = true
      },
      rollback() {},
    })
  })
  assert.throws(() => invalidated.commit(), /disposed|resource|Source/i)
  assert.equal(laterApplied, false, 'context apply closes after all participant preflights')
})
