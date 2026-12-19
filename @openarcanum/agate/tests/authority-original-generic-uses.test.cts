// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored native119 NPC17102/PC/held-item bytes. These are
// real Generic-use owner tests; no retail scene, H menu or goal21 run.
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
        "export {default as GenericUses} from './server/authority/AuthorityOriginalGenericUses'",
        "export {default as ItemLifecycle} from './server/authority/AuthorityItemLifecycle'",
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
      sourcefile: 'owned-source-generic-uses-tests.ts',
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
    locations = [0, 2, 4, 7, settings.firstLocation ?? 8, 9, 10],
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
        canonicalObjectId(id: string) {
          const entity = [...manager.entities.values()].find(
            (value: any) => value.id === id || value.sourcePath === id,
          ) as any
          return entity ? (entity === player ? '0' : entity.sourcePath) : null
        },
        getObject(id: string) {
          const entity = [...manager.entities.values()].find(
            (value: any) => value.id === id || value.sourcePath === id,
          ) as any
          return entity
            ? {
                id: entity === player ? '0' : entity.sourcePath,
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

// All hooks below are external ItemLifecycle ports; the real lifecycle,
// ScriptEngine, Source metadata and Ownership transactions execute unchanged.
const invocation = Object.freeze({ scriptId: 'owned:generic-uses', triggererId: '0', playerId: '0' })
async function usesFixture(
  t: import('node:test').TestContext,
  hook?: (point: number, id: string, triggerer: string, draft: any, state: any) => boolean,
) {
  const f = await fixture(t, { ownedRegistry: true }),
    input = f.capture(),
    events: any[] = []
  const review = (entity: any) => api.reviewOriginalNpcHealingKnownKit(input, entity)
  f.ownership.bindNativeItemProfile(review, (entity: any) => {
    assert.equal(review(entity), true)
    const source = api.readOriginalNpcEquipmentItem(f.metadata, entity),
      weight = source?.fields.ITEM_WEIGHT,
      magic = source?.fields.ITEM_MAGIC_WEIGHT_ADJ
    assert.equal(Number.isInteger(weight) && weight >= 0 && weight <= 0x7fffffff, true)
    assert.equal(magic, 0)
    assert.equal(entity.item.weight, weight)
    assert.equal(entity.item.magicWeightAdj, 0)
    return weight
  })
  let uses: any, lifecycle: any
  const state = () => ({ ...f, input, uses, lifecycle, events })
  lifecycle = new api.ItemLifecycle({
    ownership: f.ownership,
    reviewItem: review,
    invokeHook(point: number, id: string, triggerer: string, draft: any) {
      events.push({ point, id, triggerer, parent: f.ownership.itemView(id, draft)?.parent ?? null })
      return hook ? hook(point, id, triggerer, draft, state()) : true
    },
    stageNpcCheckWield(id: string) {
      events.push({ maintenance: id })
    },
  })
  uses = new api.GenericUses({ inputs: input, scripts: f.engine, ownership: f.ownership, lifecycle })
  t.after(() => uses.clear())
  return state()
}
const finish = (tx: any) => {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}
const usageImage = (f: any) => ({
  ...image(f),
  uses: f.uses.snapshot(),
  raw: f.items.slice(4).map((item: any) => item.generic.usageCountRemaining),
})
const currentKit = (f: any, path?: string) => {
  let value: any
  const tx = f.engine.prepareDraft((draft: any) => {
    value = path ? f.uses.readKit(path, draft) : f.uses.readSelectedKit(draft)
  })
  tx.rollback()
  return value
}
const setCount = (f: any, path: string, value: number) => {
  const tx = f.engine.prepareDraft((draft: any) => {
    let before = f.uses.readKit(path, draft).usageCountRemaining
    while (before > value) {
      f.uses.writeKitUses(path, before, before - 1, draft)
      before--
    }
  })
  finish(tx)
}
const invalidUses = { code: 'UNSUPPORTED_ORIGINAL_GENERIC_USES' }
const invalidDraftUses = { code: 'SCRIPT_FAILED', message: /^Original Generic uses:/ }

test('canonical Generic uses overlay raw Source seed in a genuine draft and rollback retry and expiry stay exact', async t => {
  const f = await usesFixture(t),
    path = f.items[4].sourcePath,
    before = usageImage(f)
  let expired: any
  const unused = f.engine.prepareDraft((draft: any) => {
    expired = draft
    const kit = f.uses.readSelectedKit(draft)
    assert.equal(kit.sourcePath, path)
    assert.equal(kit.usageCountRemaining, 10)
    f.uses.writeKitUses(path, 10, 9, draft)
    assert.equal(f.uses.readKit(path, draft).usageCountRemaining, 9)
    assert.equal(f.items[4].generic.usageCountRemaining, 10)
    assert.deepEqual(f.uses.snapshot(), { version: 1, kits: [] })
  })
  unused.rollback()
  assert.deepEqual(usageImage(f), before)
  assert.throws(() => f.uses.readKit(path, expired), /draft|expired|active/i)
  const tx = f.engine.prepareDraft((draft: any) => f.uses.writeKitUses(path, 10, 9, draft))
  finish(tx)
  assert.deepEqual(f.uses.snapshot(), { version: 1, kits: [{ sourcePath: path, usageCountRemaining: 9 }] })
  assert.equal(currentKit(f).usageCountRemaining, 9)
  assert.equal(f.items[4].generic.usageCountRemaining, 10)
  const saved = usageImage(f),
    reversible = f.engine.prepareDraft((draft: any) => f.uses.writeKitUses(path, 9, 8, draft))
  reversible.commit()
  assert.equal(currentKit(f).usageCountRemaining, 8)
  reversible.rollback()
  assert.deepEqual(usageImage(f), saved)
  assert.throws(() => f.engine.prepareDraft((draft: any) => f.uses.writeKitUses(path, 9, 10, draft)), invalidDraftUses)
  assert.throws(() => f.engine.prepareDraft((draft: any) => f.uses.writeKitUses(path, 10, 9, draft)), invalidDraftUses)
  assert.deepEqual(usageImage(f), saved)
})

test('real Destroy2 veto and parent-changing veto retain the old count without charging the new first kit', async t => {
  for (const move of [false, true]) {
    const f = await usesFixture(t, (point, id, _triggerer, draft, state) => {
        if (point !== 2) return true
        assert.equal(
          state.uses.readKit(id, draft).usageCountRemaining,
          1,
          'Destroy2 sees the previous count, never zero',
        )
        draft.setSharedFlag('owned-generic-uses', 23, 1)
        if (move) {
          const token = state.lifecycle.forceRemove(id, state.actor.sourcePath, draft, invocation)
          state.ownership.finishDrop(
            id,
            token,
            { mapId: state.map.id, location: [state.player.base.location.x, state.player.base.location.y] },
            draft,
          )
        }
        return false
      }),
      path = f.items[4].sourcePath,
      next = f.items[5].sourcePath
    setCount(f, path, 1)
    f.events.length = 0
    const tx = f.engine.prepareDraft((draft: any) => {
      assert.equal(f.uses.destroyKit(path, 1, draft, invocation), 'retained')
      assert.equal(draft.sharedFlag('owned-generic-uses', 23), 1)
      assert.equal(f.uses.readKit(path, draft).usageCountRemaining, 1)
      assert.equal(f.ownership.isDestroyed(path, draft), false)
      assert.equal(f.uses.readSelectedKit(draft).sourcePath, move ? next : path)
      assert.equal(f.uses.readKit(next, draft).usageCountRemaining, 10)
    })
    finish(tx)
    assert.deepEqual(f.uses.snapshot(), { version: 1, kits: [{ sourcePath: path, usageCountRemaining: 1 }] })
    assert.equal(f.items[4].generic.usageCountRemaining, 10)
    assert.deepEqual(
      f.events.filter((event: any) => event.point).map((event: any) => event.point),
      move ? [2, 28] : [2],
    )
    if (move) {
      assert.equal(f.ownership.itemView(path).parent, null)
      assert.equal(currentKit(f).sourcePath, next)
    }
  }
  // A prior real callback can move a queued effect's retained supplementary
  // kit before its POSITIVE D5 write, without changing which kit is charged.
  const moved = await usesFixture(t),
    old = moved.items[4].sourcePath,
    next = moved.items[5].sourcePath
  setCount(moved, old, 4)
  const charge = moved.engine.prepareDraft((draft: any) => {
    const retained = moved.uses.readSelectedKit(draft)
    assert.equal(retained.sourcePath, old)
    const token = moved.lifecycle.forceRemove(old, moved.actor.sourcePath, draft, invocation)
    moved.ownership.finishDrop(
      old,
      token,
      { mapId: moved.map.id, location: [moved.player.base.location.x, moved.player.base.location.y] },
      draft,
    )
    assert.equal(moved.uses.readSelectedKit(draft).sourcePath, next)
    moved.uses.writeKitUses(retained.sourcePath, 4, 3, draft)
    assert.equal(moved.uses.readKit(next, draft).usageCountRemaining, 10)
  })
  finish(charge)
  assert.equal(currentKit(moved, old).usageCountRemaining, 3)
  assert.equal(currentKit(moved, next).usageCountRemaining, 10)
})

test('real kit exhaustion compacts native Source inventory and the next kit has an independent canonical count', async t => {
  const f = await usesFixture(t),
    path = f.items[4].sourcePath,
    next = f.items[5].sourcePath
  setCount(f, path, 1)
  f.events.length = 0
  const tx = f.engine.prepareDraft((draft: any) => {
    assert.equal(f.uses.destroyKit(path, 1, draft, invocation), 'destroyed')
    assert.equal(f.ownership.isDestroyed(path, draft), true)
    const selected = f.uses.readSelectedKit(draft)
    assert.deepEqual([selected.sourcePath, selected.listSlot, selected.usageCountRemaining], [next, 4, 10])
    f.uses.writeKitUses(next, 10, 9, draft)
    assert.equal(f.uses.readKit(path, draft).usageCountRemaining, 1, 'destroyed old kit retains its old count')
    assert.equal(f.uses.readKit(next, draft).usageCountRemaining, 9)
  })
  finish(tx)
  assert.equal(f.actor.critter.inventoryIndex, 6)
  assert.deepEqual(
    f.actor.critter.inventory.map((row: any) => row.slot),
    [0, 1, 2, 3, 4, 5],
  )
  assert.equal(f.ownership.itemView(path).destroyed, true)
  assert.equal(currentKit(f).sourcePath, next)
  assert.deepEqual(f.uses.snapshot(), {
    version: 1,
    kits: [
      { sourcePath: path, usageCountRemaining: 1 },
      { sourcePath: next, usageCountRemaining: 9 },
    ],
  })
  assert.deepEqual(
    f.events.map((event: any) => event.point ?? 'maintenance'),
    [2, 'maintenance', 28],
  )
  assert.deepEqual(
    f.items.slice(4).map((item: any) => item.generic.usageCountRemaining),
    [10, 10, 10],
  )
})

test('late common failure rolls back actual kit destruction and canonical uses before a fresh exact retry', async t => {
  const f = await usesFixture(t),
    path = f.items[4].sourcePath,
    next = f.items[5].sourcePath
  setCount(f, path, 1)
  const before = usageImage(f)
  const prepare = (fault: boolean) =>
    f.engine.prepareDraft((draft: any) => {
      assert.equal(f.uses.destroyKit(path, 1, draft, invocation), 'destroyed')
      f.uses.writeKitUses(next, 10, 9, draft)
      draft.setSharedFlag('owned-generic-uses', 24, 1)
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
  assert.deepEqual(usageImage(f), before)
  assert.equal(f.ownership.isDestroyed(path), false)
  assert.equal(currentKit(f).sourcePath, path)
  const retry = prepare(false)
  finish(retry)
  assert.equal(f.ownership.isDestroyed(path), true)
  assert.equal(currentKit(f).sourcePath, next)
  assert.equal(currentKit(f, next).usageCountRemaining, 9)
  assert.equal(currentKit(f, path).usageCountRemaining, 1)
})

test('strict Source-keyed uses restore joins a fresh genuine owner and rejects malformed foreign or disposed state', async t => {
  const first = await usesFixture(t),
    path = first.items[4].sourcePath
  setCount(first, path, 9)
  const saved = first.uses.snapshot()
  assert.equal(Object.isFrozen(saved), true)
  assert.equal(Object.isFrozen(saved.kits), true)
  assert.equal(Object.isFrozen(saved.kits[0]), true)
  const f = await usesFixture(t),
    before = usageImage(f)
  let getters = 0
  const accessor = { version: 1, kits: [] }
  Object.defineProperty(accessor, 'kits', {
    get() {
      getters++
      return []
    },
  })
  const bad = [
    null,
    { version: 2, kits: [] },
    { version: 1, kits: [{ sourcePath: 'foreign', usageCountRemaining: 1 }] },
    ...[0, -1, 11, 0x80000000, NaN].map(count => ({
      version: 1,
      kits: [{ sourcePath: path, usageCountRemaining: count }],
    })),
    {
      version: 1,
      kits: [
        { sourcePath: path, usageCountRemaining: 1 },
        { sourcePath: path, usageCountRemaining: 2 },
      ],
    },
    { version: 1, kits: [{ sourcePath: path, usageCountRemaining: 1, extra: 1 }] },
    { version: 1, kits: Array(1) },
    accessor,
  ]
  for (const document of bad) {
    assert.throws(() => f.engine.prepareDraft((draft: any) => f.uses.restore(document, draft)), invalidDraftUses)
    assert.deepEqual(usageImage(f), before)
  }
  assert.equal(getters, 0)
  assert.throws(
    () =>
      new api.GenericUses({ inputs: first.input, scripts: f.engine, ownership: f.ownership, lifecycle: f.lifecycle }),
    /binding|differs|world/i,
  )
  assert.throws(
    () => new api.GenericUses({ inputs: {}, scripts: f.engine, ownership: f.ownership, lifecycle: f.lifecycle }),
    /uncaptured|disposed|source/i,
  )
  const tx = f.engine.prepareDraft((draft: any) => {
    f.uses.restore(saved, draft)
    assert.equal(f.uses.readKit(path, draft).usageCountRemaining, 9)
  })
  finish(tx)
  assert.deepEqual(f.uses.snapshot(), saved)
  assert.equal(currentKit(f).usageCountRemaining, 9)
  assert.equal(f.items[4].generic.usageCountRemaining, 10)
  f.uses.clear()
  assert.throws(() => f.uses.snapshot(), invalidUses)
})

test('standalone uses checkpoint restore reserves the real owner and preserves strict Source bounds across fresh restoration', async t => {
  const f = await usesFixture(t),
    path = f.items[4].sourcePath,
    initial = f.uses.snapshot()
  const pending = f.engine.prepareDraft((draft: any) => f.uses.writeKitUses(path, 10, 9, draft))
  assert.throws(() => f.uses.prepareRestore(initial), invalidUses)
  pending.rollback()
  const mutable = { version: 1, kits: [{ sourcePath: path, usageCountRemaining: 9 }] },
    receipt = f.uses.prepareRestore(mutable)
  mutable.kits[0]!.usageCountRemaining = 8
  assert.equal(receipt.rollbackBarrier, true)
  assert.throws(() => f.uses.snapshot(), invalidUses)
  assert.throws(() => f.uses.prepareRestore(initial), invalidUses)
  assert.throws(
    () =>
      f.engine.prepareDraft((draft: any) => {
        f.uses.readKit(path, draft)
      }),
    invalidDraftUses,
  )
  receipt.preflightApply()
  receipt.apply()
  assert.throws(() => receipt.apply(), invalidUses)
  assert.throws(() => receipt.discard(), invalidUses)
  receipt.preflightRollback()
  receipt.rollback()
  receipt.discard()
  assert.deepEqual(f.uses.snapshot(), initial)
  assert.throws(() => receipt.rollback(), invalidUses)
  const retry = f.uses.prepareRestore({ version: 1, kits: [{ sourcePath: path, usageCountRemaining: 9 }] })
  receipt.discard() // A retired receipt cannot release the new reservation.
  assert.throws(() => f.uses.snapshot(), invalidUses)
  retry.preflightApply()
  retry.apply()
  retry.publish()
  retry.discard()
  const saved = f.uses.snapshot()
  assert.equal(saved.kits[0].usageCountRemaining, 9)
  assert.throws(() => retry.apply(), invalidUses)
  assert.throws(() => retry.publish(), invalidUses)
  assert.equal(f.items[4].generic.usageCountRemaining, 10)
  const fresh = await usesFixture(t),
    before = usageImage(fresh)
  let calls = 0
  const accessor = { version: 1, kits: [] }
  Object.defineProperty(accessor, 'kits', {
    get() {
      calls++
      return []
    },
  })
  for (const document of [
    accessor,
    { version: 1, kits: [{ sourcePath: 'foreign', usageCountRemaining: 1 }] },
    ...[0, 11, 0x80000000].map(count => ({ version: 1, kits: [{ sourcePath: path, usageCountRemaining: count }] })),
    {
      version: 1,
      kits: [
        { sourcePath: path, usageCountRemaining: 1 },
        { sourcePath: path, usageCountRemaining: 2 },
      ],
    },
  ]) {
    assert.throws(() => fresh.uses.prepareRestore(document), invalidUses)
    assert.deepEqual(usageImage(fresh), before)
  }
  assert.equal(calls, 0)
  const restored = fresh.uses.prepareRestore(saved)
  restored.preflightApply()
  restored.apply()
  restored.publish()
  restored.discard()
  assert.deepEqual(fresh.uses.snapshot(), saved)
  assert.equal(currentKit(fresh, path).usageCountRemaining, 9)
  assert.equal(fresh.items[4].generic.usageCountRemaining, 10)
})

test('standalone uses restore rechecks actual bindings and Source at apply undo and publication without late writes', async t => {
  const f = await usesFixture(t),
    path = f.items[4].sourcePath,
    initial = f.uses.snapshot(),
    saved = { version: 1, kits: [{ sourcePath: path, usageCountRemaining: 9 }] },
    binding = Object.getOwnPropertyDescriptor(f.lifecycle, 'ownership')!,
    receipt = f.uses.prepareRestore(saved)
  let getters = 0
  Object.defineProperty(f.lifecycle, 'ownership', {
    configurable: true,
    enumerable: binding.enumerable,
    get() {
      getters++
      return f.ownership
    },
  })
  try {
    assert.throws(() => receipt.preflightApply(), invalidUses)
    assert.throws(() => receipt.apply(), invalidUses)
    assert.equal(getters, 0)
  } finally {
    restore(f.lifecycle, 'ownership', binding)
  }
  receipt.preflightApply()
  receipt.apply()
  // The genuine Source immutable seed can change after application through an
  // external callback. The rollback barrier refuses BEFORE replacing state.
  const generic = f.items[4].generic,
    seed = generic.usageCountRemaining
  generic.usageCountRemaining = seed - 1
  try {
    assert.throws(() => receipt.preflightRollback(), /Source|source|DATA|changed/i)
    assert.throws(() => receipt.rollback(), /Source|source|DATA|changed/i)
    assert.throws(() => receipt.publish(), /Source|source|DATA|changed/i)
  } finally {
    generic.usageCountRemaining = seed
  }
  receipt.preflightRollback()
  receipt.rollback()
  receipt.discard()
  assert.deepEqual(f.uses.snapshot(), initial)
  const foreign = await usesFixture(t),
    badBinding = f.uses.prepareRestore(saved)
  Object.defineProperty(f.lifecycle, 'ownership', { ...binding, value: foreign.ownership })
  try {
    assert.throws(() => badBinding.apply(), invalidUses)
  } finally {
    restore(f.lifecycle, 'ownership', binding)
  }
  badBinding.discard()
  assert.deepEqual(f.uses.snapshot(), initial)
  const expired = f.uses.prepareRestore(saved)
  api.disposeOriginalNpcHealingInputs(f.input)
  assert.throws(() => expired.apply(), /source|Source|disposed/i)
  expired.discard()
  const disposed = await usesFixture(t),
    dead = disposed.uses.prepareRestore(saved)
  disposed.uses.clear()
  assert.throws(() => dead.apply(), invalidUses)
  dead.discard()
  dead.discard()
  assert.equal(disposed.items[4].generic.usageCountRemaining, 10)
  const stopped = await usesFixture(t),
    stale = stopped.uses.prepareRestore(saved)
  stopped.engine.dispose()
  assert.throws(() => stale.apply(), { code: 'SCRIPT_DISPOSED' })
  stale.discard()
  assert.equal(stopped.items[4].generic.usageCountRemaining, 10)
})

test('standalone uses restore joins real Ownership and Script rollback barriers after a late undefined fault and retries fresh', async t => {
  const f = await usesFixture(t),
    path = f.items[4].sourcePath,
    next = f.items[5].sourcePath,
    before = usageImage(f),
    saved = { version: 1, kits: [{ sourcePath: next, usageCountRemaining: 9 }] },
    order: string[] = []
  const prepare = (fault: boolean) => {
    const receipt = f.uses.prepareRestore(saved)
    try {
      return f.engine.prepareDraft((draft: any) => {
        const token = f.lifecycle.forceRemove(path, f.actor.sourcePath, draft, invocation)
        f.ownership.finishDrop(
          path,
          token,
          { mapId: f.map.id, location: [f.player.base.location.x, f.player.base.location.y] },
          draft,
        )
        draft.setSharedFlag('owned-generic-uses', 31, 1)
        draft.enlist({
          ...receipt,
          rollback() {
            receipt.rollback()
            order.push('uses')
            assert.equal(f.ownership.itemView(path).parent, null)
          },
        })
        if (fault)
          draft.enlist({
            apply() {
              throw undefined
            },
            rollback() {
              order.push('late')
            },
          })
      })
    } catch (error) {
      receipt.discard()
      throw error
    }
  }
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
  assert.deepEqual(order, ['late', 'uses'])
  assert.deepEqual(usageImage(f), before)
  assert.equal(f.ownership.itemView(path).parent, f.actor.sourcePath)
  const retry = prepare(false)
  finish(retry)
  assert.deepEqual(f.uses.snapshot(), saved)
  assert.equal(f.ownership.itemView(path).parent, null)
  assert.equal(currentKit(f).sourcePath, next)
  assert.equal(currentKit(f, next).usageCountRemaining, 9)
  assert.equal(f.engine.snapshot().shared.flags['owned-generic-uses:31'], 1)
  assert.deepEqual(
    f.items.slice(4).map((item: any) => item.generic.usageCountRemaining),
    [10, 10, 10],
  )
})
