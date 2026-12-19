// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine source/ref/birth services; explicit authored owned-slot declarations.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const source =
  require('./fixtures/authority-source-ground-world.cts') as import('./fixtures/authority-source-ground-world.cts').OwnedAuthoritySourceGroundWorldFixtures
const recipes =
  require('./fixtures/original-inventory-recipes.cts') as import('./fixtures/original-inventory-recipes.cts').OwnedOriginalInventoryRecipesFixtures
const legacy =
  require('./fixtures/original-object-lights.cts') as import('./fixtures/original-object-lights.cts').OwnedOriginalObjectLightsFixtures
const startupSource =
  require('./fixtures/original-startup.cts') as import('./fixtures/original-startup.cts').OwnedOriginalStartupFixtures
const { native } =
  require('./fixtures/original-generators.cts') as import('./fixtures/original-generators.cts').OwnedOriginalGeneratorsFixtures
const NAMES =
  'Wall Portal Container Scenery Projectile Weapon Ammo Armor Gold Food Scroll Key KeyRing Written Generic Pc Npc Trap'.split(
    ' ',
  )
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `
    export {default as Seeds} from './server/authority/AuthorityObjectLightSeeds'; export * from './server/authority/AuthorityObjectLightSeeds';
    export * from './server/authority/OriginalObjectLightContent'; export * from './server/authority/OriginalObjectLightWorld';
    export {default as References} from './server/authority/AuthorityRuntimeReferences'; export * from './server/authority/AuthorityRuntimeReferences';
    export * from './server/authority/AuthorityReferenceUniverse'; export * from './server/authority/AuthorityWorldScope';
    export * from './server/authority/OriginalSourceHistory'; export * from './server/authority/OriginalRuntimeReferences';
    export * from './server/authority/OriginalGroundReferences'; export * from './server/authority/OriginalGroundSources';
    export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths';
    export {default as AuthorityItemTransactions,readAuthorityItemFinalCandidate} from './server/authority/AuthorityItemTransactions';
    export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';
    export {default as Gold} from './server/authority/AuthorityGold'; export * from './server/authority/AuthorityGold';
    export * from './server/authority/OriginalStartingInventoryEcs'; export {default as Startup} from './server/authority/OriginalStartingInventory';
    export * from './server/authority/OriginalInventoryRecipeContent'; export * from './server/authority/OriginalItemBirthTerrain';
    export {default as Manager} from './shared/entity/Manager';`,
      loader: 'ts',
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-object-light-seeds.ts',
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
    _compile(text: string, name: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
afterEach(async () => {
  await new Promise<void>(resolve => setImmediate(resolve))
})
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
function cleanup(cell: { current: any }) {
  return () => {
    const f = cell.current
    cell.current = null
    if (!f) return
    try {
      for (const service of (f.seedServices ?? []).reverse()) service.dispose?.()
      f.seedGold?.clear()
    } finally {
      f.close()
    }
  }
}
const slots = () => [-1, 0, 1, 2, 3].map(slot => ({ slot, aid: 0xffffffff, flags: 0, color: 0 }))
function authored(rows: any[]) {
  // This is actual authored JSON input, independent of Visual.light omissions.
  return api.loadOwnedObjectLightSeeds(
    JSON.parse(JSON.stringify({ format: 'openarcanum-owned-object-light-seeds', version: 1, declarations: rows })),
  )
}
function declarations(f: any) {
  return f.modern.map((actor: any) => ({
    kind: 'initial',
    sourcePath: actor.sourcePath,
    templateIdentity: api.ownedInitialObjectLightTemplateIdentity(actor, f.manager),
    slots: slots(),
  }))
}
async function fixture(t: import('node:test').TestContext, settings: any = {}, types: string[] = []) {
  const f = await source.createAuthoritySourceGroundWorld(api, settings, types)
  t.after(cleanup({ current: f }))
  f.seedServices = []
  f.content = api.captureOriginalObjectLightContent(f.sources)
  f.owned = authored(declarations(f))
  f.seedFactory = (options: any = {}) => {
    const service = new api.Seeds({
      content: f.content,
      manager: f.manager,
      maps: f.maps,
      references: f.references,
      sourceRows: f.initialRows,
      owned: f.owned,
      ...(f.births ? { itemBirths: f.births } : {}),
      ...options,
    })
    f.seedServices.push(service)
    return service
  }
  return f
}
function read(f: any, cap: any, actor: any, context: any = {}, phase: 'before' | 'installed' = 'before') {
  return api.readAuthorityObjectLightSeed(cap, {
    actor,
    manager: f.manager,
    references: f.references,
    registry: context.registry ?? f.manager.entities,
    allocations: context.allocations,
    registration: context.registration,
    phase,
  })
}
const ERROR = (error: unknown) =>
  !!error && typeof error === 'object' && Reflect.get(error, 'code') === 'UNSUPPORTED_AUTHORITY_OBJECT_LIGHT_SEED'

test('owned rules require all five explicit ordered words and preserve literal zero separately from inactive', () => {
  const rows = slots()
  rows[1] = { slot: 0, aid: 0, flags: 0x24, color: 0x123456 }
  const rule = { kind: 'gold', templateIdentity: 'a'.repeat(64), slots: rows },
    content = authored([rule])
  rows[1].aid = 0xffffffff
  assert.equal(content.declarations[0].slots[1].aid, 0)
  assert.equal(content.declarations[0].slots[0].aid, 0xffffffff)
  assert.equal(Object.isFrozen(content.declarations[0].slots[1]), true)
  for (const change of [
    (r: any) => r.slots.pop(),
    (r: any) => delete r.slots[0].aid,
    (r: any) => (r.slots[1].slot = 3),
    (r: any) => (r.slots[0].flags = -1),
    (r: any) => (r.templateIdentity = 'not-a-hash'),
  ]) {
    const bad = structuredClone(rule)
    change(bad)
    assert.throws(() => authored([bad]), ERROR)
  }
  assert.throws(() => authored([rule, rule]), ERROR)
})

test('all eighteen initial families require genuine allocations and explicitly authored template-bound fields', async t => {
  const f = await fixture(t, {}, NAMES),
    seeds = f.seedFactory(),
    seen: string[] = []
  for (const actor of f.modern) {
    const cap = seeds.capture(actor),
      facts = read(f, cap, actor)
    seen.push(facts.seed.type)
    assert.equal(facts.seed.provenance, 'owned-five-slots')
    assert.deepEqual(
      facts.seed.slots.map((slot: any) => slot.aid),
      Array(5).fill(0xffffffff),
    )
    assert.equal(facts.identity, cap.identity)
    assert.equal(facts.seed.prototypeId, actor.base.prototype)
    assert.equal(Object.isFrozen(facts) && Object.isFrozen(facts.seed.slots), true)
  }
  assert.deepEqual([...seen].sort(), [...NAMES].sort())
  assert.equal(
    f.modern.every((actor: any) => actor.light == null),
    true,
    'seed binding does not synchronize or manufacture nodes',
  )
})

test('runtime shadow methods cannot replace the private seed mint or its reviewer', async t => {
  const f = await fixture(t),
    seeds = f.seedFactory(),
    actual = read(f, seeds.capture(f.player), f.player)
  for (const method of ['live', 'row', 'facts', 'authored', 'original', 'review'])
    seeds[method] = () => ({ identity: 'f'.repeat(64), seed: { slots: slots() } })
  const cap = seeds.capture(f.player),
    result = read(f, cap, f.player)
  assert.equal(cap.identity, actual.identity)
  assert.equal(result.seed.type, 'Pc')
  assert.throws(() => api.Seeds.prototype.capture.call(Object.create(api.Seeds.prototype), f.player), TypeError)
})

test('raw initial owners join their exact branded source row, retaining literal source fields', async t => {
  const f = await fixture(t),
    actor = f.entities.find((actor: any) => actor.base.type === 'Scenery'),
    seeds = f.seedFactory(),
    cap = seeds.capture(actor),
    result = read(f, cap, actor),
    original = f.content.owner(actor.sourcePath)
  assert.equal(result.seed.provenance, 'original-fields')
  assert.deepEqual(result.seed.slots, original.slots)
  assert.equal(result.seed.slots[1].aid, 0, 'null source overlay array yields literal zero, not inactive')
  assert.throws(
    () =>
      api.readAuthorityObjectLightSeed(
        { ...cap },
        { actor, manager: f.manager, references: f.references, registry: f.manager.entities, phase: 'before' },
      ),
    ERROR,
  )
  assert.throws(() => f.seedFactory({ sourceRows: { ...f.initialRows } }).capture(actor), /unminted|disposed/)
})

test('missing owned declarations and copied catalogs never stand in for a seed', async t => {
  const f = await fixture(t),
    empty = f.seedFactory({ owned: authored([]) })
  assert.throws(() => empty.capture(f.player), /authored five-slot declaration/)
  assert.throws(() => f.seedFactory({ owned: { ...f.owned } }), /unminted owned/)
  assert.throws(() => f.seedFactory({ content: { ...f.content } }), /unminted/)
  const wrong = declarations(f)
  wrong[0].templateIdentity = 'b'.repeat(64)
  assert.throws(() => f.seedFactory({ owned: authored(wrong) }).capture(f.player), /authored five-slot declaration/)
})

async function legacyWorld(
  t: import('node:test').TestContext,
  change?: (filename: string, document: any, source: any) => void,
) {
  const source = legacy.createOriginalObjectLightsFixture(),
    content = await api.loadOriginalObjectLightContent(source.descriptor, source.reader),
    events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(filename: string) {
          const document = JSON.parse(source.dataFiles.get(filename)!.toString())
          change?.(filename, document, source)
          return document
        },
      },
    }),
    map: any = { id: source.mapIds[0], entityManager: manager, world: { events } },
    maps = new Map([[map.id, map]])
  const cell = { current: null as any }
  t.after(cleanup(cell))
  const f: any = {
    source,
    content,
    manager,
    maps,
    map,
    seedServices: [],
    close() {
      f.references?.dispose()
      f.initial?.dispose()
      for (const actor of [...manager.entities.values()]) manager.removeEntity(actor)
      source.dataFiles.clear()
      for (const key of Object.keys(f)) delete f[key]
    },
  }
  cell.current = f
  for (const row of source.descriptor.prototypes) {
    const document = JSON.parse(source.dataFiles.get(row.converted.path)!.toString())
    await manager.loadPrototype(String(document.Base.prototype), row.converted.path)
  }
  const actors: any[] = []
  for (const row of source.descriptor.owners) {
    const actor = await manager.newEntity(
      row.kind === 'controlled-prototype' ? '0' : row.sourcePath,
      await manager.assetLoader.loadJsonFile(row.converted.path),
    )
    actor.sourcePath = row.sourcePath
    actor.map = map
    actors.push(actor)
    if (row.kind === 'controlled-prototype') f.player = actor
  }
  api.bindAuthorityWorld(maps, map)
  f.initial = api.captureAuthorityReferenceInitialWorld({
    manager,
    maps,
    player: f.player,
    modernInitial: actors.filter(actor => actor !== f.player),
    contentIdentity: 'c'.repeat(64),
  })
  f.references = new api.References({
    manager,
    maps,
    universe: api.captureAuthorityReferenceUniverse({ initial: f.initial }),
    contentIdentity: 'c'.repeat(64),
    namespace: '8'.repeat(32),
    currentMap: () => ({ mapId: map.id, nativeMapId: 1 }),
  })
  f.seeds = new api.Seeds({ content, manager, maps, references: f.references })
  f.seedServices.push(f.seeds)
  return f
}
test('legacy initial raw owners bind exact loader inputs before defaults and later gameplay mutations', async t => {
  const f = await legacyWorld(t),
    npc = f.manager.entities.get(f.source.npcId),
    cap = f.seeds.capture(npc)
  assert.equal(read(f, cap, npc).seed.provenance, 'original-fields')
  npc.base.location.set(10, 9)
  npc.npc.aiData = 9
  assert.equal(read(f, cap, npc).identity, cap.identity, 'mutable fields do not rewrite the captured input document')
  assert.equal(read(f, f.seeds.capture(f.player), f.player).seed.type, 'Pc')
  assert.throws(
    () => api.assertOriginalObjectLightOwnerSource({ ...f.content.owner(npc.sourcePath) }, npc, f.manager),
    /genuine converted/,
  )
})
test('matching path/type/prototype cannot replace an initial owner source document', async t => {
  const f = await legacyWorld(t, (filename, document, source) => {
      if (filename === source.npcId) document.Npc.aiData = 71
    }),
    npc = f.manager.entities.get(f.source.npcId)
  assert.equal(npc.base.type, 'Npc')
  assert.equal(npc.sourcePath, f.source.npcId)
  assert.throws(() => f.seeds.capture(npc), /loader source differs/)
})
test('controlled and initial owner seeds require the exact canonical PRO input, not merely its numeric ID', async t => {
  const f = await legacyWorld(t, (filename, document) => {
      if (filename.startsWith('Prototypes/')) document.Base.ownedSourceMarker = 73
    }),
    npc = f.manager.entities.get(f.source.npcId)
  assert.throws(() => f.seeds.capture(f.player), /PRO loader source differs/)
  assert.throws(() => f.seeds.capture(npc), /loader source differs/)
})

test('a prepared seed is bound to the exact before/installed candidate and expires with rollback', async t => {
  const f = await fixture(t),
    seeds = f.seedFactory(),
    transaction = f.references.prepareUniverse(f.manager.entities, f.universe()),
    context = { allocations: transaction.allocations, registry: f.manager.entities },
    cap = seeds.capture(f.player, context)
  assert.equal(read(f, cap, f.player, context).seed.type, 'Pc')
  assert.throws(() => read(f, cap, f.player, context, 'installed'), /phase|installed|applied/)
  transaction.preflightApply()
  transaction.apply()
  assert.equal(read(f, cap, f.player, context, 'installed').identity, cap.identity)
  assert.throws(() => read(f, cap, f.player, { ...context, registry: new Map(f.manager.entities) }, 'installed'), ERROR)
  transaction.preflightRollback()
  transaction.rollback()
  transaction.discard()
  assert.throws(() => read(f, cap, f.player, context), /expired|unminted|candidate|retired/)
})

test('allocation reuse with the same ID, prototype and sourcePath cannot keep an old seed', async t => {
  const f = await fixture(t, {}, ['Generic']),
    actor = f.modern.find((actor: any) => actor.base.type === 'Generic'),
    seeds = f.seedFactory(),
    cap = seeds.capture(actor),
    id = actor.id,
    sourcePath = actor.sourcePath,
    prototype = actor.base.prototype
  f.manager.removeEntity(actor)
  const replacement = await f.manager.newEntity(id, { Base: { prototype } })
  replacement.sourcePath = sourcePath
  replacement.map = f.map
  assert.equal(replacement === actor, true, 'actual pooled Entity allocation is reused')
  assert.throws(() => read(f, cap, replacement), /allocation|seed|binding|lease/)
})

test('owned initial template identity changes when the canonical PRO source changes, without hashing live poses', async t => {
  const f = await fixture(t),
    seeds = f.seedFactory(),
    cap = seeds.capture(f.player),
    before = api.ownedInitialObjectLightTemplateIdentity(f.player, f.manager)
  f.player.base.location.set(132, 259)
  assert.equal(api.ownedInitialObjectLightTemplateIdentity(f.player, f.manager), before)
  assert.equal(read(f, cap, f.player).identity, cap.identity)
  const prototype = f.manager.prototypes.get(String(f.player.base.prototype)),
    raw = prototype.base._originalData
  raw.ownedLightTemplateMarker = 7
  assert.notEqual(api.ownedInitialObjectLightTemplateIdentity(f.player, f.manager), before)
  assert.throws(() => read(f, cap, f.player), /authored|provenance/)
})

async function withRecipeTemplate(f: any) {
  const fixture = recipes.originalInventoryRecipesFixture(api),
    template = f.catalog.templates.find((row: any) => row.basicPrototypeId === 10057),
    declaration = fixture.descriptor.prototypes.find((row: any) => row.prototypeId === template.prototypeId),
    raw = fixture.files.get(declaration.source.path)!,
    json = Buffer.from(JSON.stringify(template.sourceRaw)),
    files = new Map([
      ['source/seed.pro', raw],
      ['templates/seed.json', json],
    ])
  assert.equal(hash(raw), template.sourceSha256, 'independent deterministic recipe bytes match the real birth source')
  const converted = { path: 'templates/seed.json', sha256: hash(json) },
    additional = await api.loadOriginalObjectLightContent(
      {
        format: 'openarcanum-original-object-lights',
        version: 1,
        profile: 'native-object-light-fields-v1',
        prototypes: [
          { source: { path: 'source/seed.pro', sourceEntry: template.sourceEntry, sha256: hash(raw) }, converted },
        ],
        sectors: [],
        owners: [
          {
            mapId: f.map.id,
            sourcePath: 'templates/seed.json',
            kind: 'template',
            source: { kind: 'prototype', prototypeId: template.prototypeId },
            converted,
          },
        ],
        art: null,
      },
      {
        async readBytes(name: string) {
          return files.get(name)
        },
      },
    )
  fixture.files.clear()
  return api.captureOriginalObjectLightContent(f.sources, additional)
}
test('a real unregistered item birth selects its exact raw template before registration and after installation', async t => {
  const f = await fixture(t, { births: true }),
    content = await withRecipeTemplate(f),
    seeds = f.seedFactory({ content }),
    born = f.createBirth(),
    final = f.lastFinal,
    context = {
      allocations: final.reference.allocations,
      registry: final.context.entityRegistry,
      registration: final.context.registration,
      draft: final.draft,
    },
    cap = seeds.capture(born.entity, context)
  assert.equal(f.manager.entities.has(born.id), false)
  assert.equal(read(f, cap, born.entity, context).seed.provenance, 'original-fields')
  assert.equal(
    read(f, cap, born.entity, context).seed.prototypeId,
    f.catalog.templates.find((row: any) => row.basicPrototypeId === 10057).prototypeId,
  )
  born.tx.commit()
  assert.equal(f.manager.entities.get(born.id) === born.entity, true)
  assert.equal(read(f, cap, born.entity, context, 'installed').identity, cap.identity)
  born.tx.flushEffects()
  assert.throws(
    () => read(f, cap, born.entity, context, 'installed'),
    /expired|unminted|candidate|registration is finished/,
  )
  const published = seeds.capture(born.entity)
  assert.equal(
    read(f, published, born.entity).identity,
    cap.identity,
    'published host is re-queried without retaining a draft',
  )
})

test('an item birth cannot substitute another prototype seed or forge its reference registration', async t => {
  const f = await fixture(t, { births: true }),
    seeds = f.seedFactory(),
    born = f.createBirth(),
    final = f.lastFinal,
    context = {
      allocations: final.reference.allocations,
      registry: final.context.entityRegistry,
      registration: final.context.registration,
      draft: final.draft,
    }
  assert.throws(() => seeds.capture(born.entity, context), /exact raw template/)
  assert.throws(
    () => seeds.capture(born.entity, { ...context, allocations: { ...context.allocations } }),
    /unminted|expired/,
  )
  born.tx.rollback()
})

test('real startup Gold and clothing select the exact raw PRO fields through their minted acquisition lineage', async t => {
  const f = await fixture(t),
    oldPlayer = f.player,
    tiles = new Map<string, any>(),
    sectors = new Map<string, any>()
  f.map.getTile = (x: number, y: number) => {
    const key = `${x},${y}`
    if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
    return tiles.get(key)
  }
  f.map.getSectorFromLocation = (location: any) => {
    const key = `${location.x >> 6},${location.y >> 6}`
    if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
    return sectors.get(key)
  }
  f.references.dispose()
  f.manager.removeEntity(oldPlayer)
  const pc = {
      Base: { type: 'Pc', prototype: 16086, location: [131, 258], offset: [0, 0], flags: [] },
      Critter: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null },
      Spell: { flags: [] },
    },
    pcPath = 'owned/seed-startup/16086.json'
  f.files.set(pcPath, Buffer.from(JSON.stringify(pc)))
  await f.manager.loadPrototype('16086', pcPath)
  const player = await f.manager.newEntity('0', {
    Base: { prototype: 16086 },
    Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null, flags: [] },
  })
  player.sourcePath = '16086.json'
  player.map = f.map
  f.player = player
  f.modern = [player]
  f.map.getTile(131, 258).Pc = { [player.id]: player }
  f.map.getSectorFromLocation(player.base.location).entities.set(player.id, player)
  const initial = api.captureAuthorityReferenceInitialWorld({
    manager: f.manager,
    maps: f.maps,
    player,
    modernInitial: [],
    sourceRows: f.initialRows,
    contentIdentity: 'a'.repeat(64),
  })
  f.seedServices.push(initial)
  const templates: any = {},
    protoRows: any[] = [],
    ownerRows: any[] = []
  for (const [role, prototypeId] of [
    ['gold', 9076],
    ['clothing', 8069],
    ['fallbackClothing', 8130],
  ] as const) {
    const value = startupSource.item(prototypeId),
      sourceEntry = `owned/proto/${prototypeId}.pro`,
      original = native(
        prototypeId === 9076 ? 'Gold' : 'Armor',
        prototypeId,
        sourceEntry,
        'prototype',
        value.facts.fields,
      ),
      sourcePath = `owned/seed-startup/${prototypeId}.pro`,
      convertedPath = `owned/seed-startup/${prototypeId}.json`,
      runtime = structuredClone(value.raw)
    // The shared startup JSON uses a modern100 default, while this actual
    // encoded complete PRO has native0 for its absent integer BLIT_SCALE.
    assert.equal(Object.hasOwn(value.facts.fields, 'BLIT_SCALE'), false)
    assert.equal(value.raw.Visual.render.scale, 100)
    assert.equal(original.record.fields.BLIT_SCALE, 0)
    runtime.Visual.render.scale = original.record.fields.BLIT_SCALE
    const bytes = Buffer.from(JSON.stringify(runtime))
    f.files.set(sourcePath, original.bytes)
    f.files.set(convertedPath, bytes)
    await f.manager.loadPrototype(String(prototypeId), convertedPath)
    templates[role] = {
      prototypeId,
      basicPrototypeId: prototypeId - 20,
      sourceSha256: hash(original.bytes),
      fields: value.facts.fields,
      raw: runtime,
      inventoryArt: {
        rawId: value.facts.fields.ITEM_INV_AID,
        sourceSha256: '4'.repeat(64),
        width: 64,
        height: prototypeId === 9076 ? 32 : 64,
      },
    }
    const converted = { path: convertedPath, sha256: hash(bytes) }
    protoRows.push({ source: { path: sourcePath, sourceEntry, sha256: hash(original.bytes) }, converted })
    ownerRows.push({
      mapId: f.map.id,
      sourcePath: convertedPath,
      kind: 'template',
      source: { kind: 'prototype', prototypeId },
      converted,
    })
  }
  const rawContent = await api.loadOriginalObjectLightContent(
    {
      format: 'openarcanum-original-object-lights',
      version: 1,
      profile: 'native-object-light-fields-v1',
      prototypes: protoRows,
      owners: ownerRows,
      sectors: [],
      art: null,
    },
    {
      async readBytes(name: string) {
        return f.files.get(name)
      },
    },
  )
  for (const row of ownerRows)
    assert.equal(rawContent.owner(row.sourcePath).blitScale, 0, 'admitted template retains its real native BLIT_SCALE')
  const content = api.captureOriginalObjectLightContent(f.sources, rawContent),
    clothing = (row: any) => ({
      format: 'openarcanum-original-starting-clothing',
      version: 1,
      prototypeId: row.prototypeId,
      basicPrototypeId: row.basicPrototypeId,
      sourceSha256: row.sourceSha256,
      fields: row.fields,
    }),
    starter = {
      identity: 'b'.repeat(64),
      sourceProfile: 'owned-seed-startup',
      actorId: '16086.json',
      backgroundId: 0,
      goldQuantity: 400,
      clothing: clothing(templates.clothing),
      fallbackClothing: clothing(templates.fallbackClothing),
      clothingPermission: 0,
    },
    startup = new api.Startup(starter),
    pending = startup.prepare(
      api.createOriginalStartingInventoryEcsHost({
        actor: player,
        manager: f.manager,
        content: starter,
        templates,
        carryCapacity: 4000,
      }),
    )
  pending.apply()
  pending.publish()
  f.references = new api.References({
    manager: f.manager,
    maps: f.maps,
    universe: api.captureAuthorityReferenceUniverse({ initial }),
    initialRows: f.initialRows,
    sourceHistory: f.history,
    contentIdentity: 'a'.repeat(64),
    namespace: '9'.repeat(32),
    currentMap: () => ({ mapId: f.map.id, nativeMapId: 1 }),
  })
  f.seedServices.push(f.references)
  const seeds = f.seedFactory({ content, startupTemplates: templates, owned: authored(declarations(f)) }),
    marker = startup.snapshot()
  for (const id of [marker.goldId, marker.clothingId]) {
    const actor = f.manager.entities.get(id),
      result = read(f, seeds.capture(actor), actor)
    assert.equal(result.seed.provenance, 'original-fields')
    assert.equal(
      result.seed.slots.every((slot: any) => slot.aid === 0),
      true,
      'actual absent PRO light arrays are zero-valued, not inferred inactive',
    )
    assert.throws(
      () => f.seedFactory({ content, owned: authored(declarations(f)) }).capture(actor),
      /captured startup template/,
    )
  }
})

async function goldHost(f: any) {
  const raw = {
      Base: { type: 'Gold', prototype: 9076, location: [131, 258], offset: [0, 0], flags: ['Flat', 'NoBlock'] },
      Item: { parent: null, invLocation: 0, weight: 0, worth: 1, magicWeightAdj: 0, magicTechComplexity: 0, flags: [] },
      Gold: { quantity: 1, flags: [] },
      Spell: { flags: [] },
    },
    filename = 'owned/light-gold-prototype.json'
  f.files.set(filename, Buffer.from(JSON.stringify(raw)))
  await f.manager.loadPrototype('9076', filename)
  f.player.critter.goldId = null
  const ownership = f.ownership ?? new api.InventoryOwnership(f.map, f.player, { getCarryCapacity: () => 1000 })
  const gold = new api.Gold({
    ownership,
    factory: f.manager,
    existingIds: [],
    recipientIds: [f.player.sourcePath],
    cacheOwnerIds: [f.player.sourcePath],
    template: { basicPrototypeId: 9056, prototypeId: 9076, raw: { Base: { prototype: 9076 } } },
    insertionProfile: 'owned-single-cell-v1',
    lifecycle: () => {
      throw Error('No item operation in template identity test')
    },
    invokeHook: () => true,
  })
  f.seedGold = gold
  return gold
}
test('Gold template capability is genuine before any birth and expires after canonical source mutation or clear', async t => {
  const f = await fixture(t, { births: true }),
    gold = await goldHost(f),
    cap = gold.captureLightTemplate(),
    facts = api.readAuthorityGoldLightTemplate(cap, gold, f.manager)
  assert.equal(gold.checkpoint().births.length, 0)
  assert.equal(facts.profile, 'owned-single-cell-v1')
  assert.match(facts.templateIdentity, /^[a-f0-9]{64}$/)
  assert.throws(() => api.readAuthorityGoldLightTemplate({ ...cap }, gold, f.manager), /unminted|expired/)
  gold.referenceTemplate = () => ({ identity: 'f'.repeat(64) })
  gold.reviewLightTemplate = () => {}
  assert.equal(
    gold.captureLightTemplate().templateIdentity,
    cap.templateIdentity,
    'original private-template reader cannot be shadowed',
  )
  assert.equal(api.readAuthorityGoldLightTemplate(cap, gold, f.manager).templateIdentity, cap.templateIdentity)
  const source = f.manager.prototypes.get('9076').gold._originalData
  source.quantity = 9
  assert.throws(() => api.readAuthorityGoldLightTemplate(cap, gold, f.manager), /superseded/)
  const changed = gold.captureLightTemplate()
  assert.notEqual(changed.templateIdentity, cap.templateIdentity)
  gold.clear()
  assert.throws(() => api.readAuthorityGoldLightTemplate(changed, gold, f.manager), /superseded|expired/)
  assert.throws(() => gold.captureLightTemplate(), /closed/)
})

function prepareOwnedGold(f: any, gold: any) {
  const id = 'authority:gold:1',
    saved = gold.checkpoint(),
    ownership = f.ownership.checkpointStates()
  saved.allocator = 2
  saved.births.push({
    id,
    sequence: 1,
    prototypeId: 9076,
    mapId: f.map.id,
    location: [131, 258],
    terrainIdentity: null,
  })
  saved.quantities.push({ id, quantity: 3 })
  const owner = ownership.owners.find((row: any) => row.id === f.player.sourcePath),
    cache = saved.caches.find((row: any) => row.id === f.player.sourcePath)
  owner.items.push({ id, slot: 0 })
  owner.inventoryIndex = 1
  cache.goldId = id
  ownership.items.push({ id, parent: f.player.sourcePath, groundLocation: null })
  const resources = gold.stageRestore(saved, ownership),
    placements = new api.AuthoritySectorPlacement(),
    candidate = resources.prepare(placements),
    registration = candidate.registration,
    registry = registration.entityRegistry,
    entity = registry.get(id),
    sector = placements.prepare()
  return { id, candidate, registration, registry, entity, sector }
}
test('a genuinely staged owned Gold birth uses the authored five slots bound to its private template', async t => {
  const f = await fixture(t, { births: true }),
    gold = await goldHost(f),
    template = gold.captureLightTemplate(),
    fields = slots()
  fields[0] = { slot: -1, aid: 0, flags: 3, color: 0x123456 }
  const owned = authored([
      ...declarations(f),
      { kind: 'gold', templateIdentity: template.templateIdentity, slots: fields },
    ]),
    seeds = f.seedFactory({ gold, owned }),
    { id, candidate, registration, registry, entity, sector } = prepareOwnedGold(f, gold),
    universe = f.universe({
      gold,
      registration,
      ownershipUniverse: candidate.universe,
      goldOwnershipUniverse: candidate.universe,
    }),
    references = f.references.prepareUniverse(registry, universe, registration),
    context = {
      allocations: references.allocations,
      registry,
      registration,
      ownershipUniverse: candidate.universe,
      goldOwnershipUniverse: candidate.universe,
    },
    cap = seeds.capture(entity, context),
    member = api.readAuthorityReferenceUniverse(universe, f.manager, registry).find((row: any) => row.entity === entity)
  assert.equal(f.manager.entities.has(id), false)
  member.assertCurrent()
  const before = read(f, cap, entity, context)
  assert.equal(before.seed.provenance, 'owned-five-slots')
  assert.equal(before.seed.slots[0].aid, 0)
  assert.equal(before.seed.slots[0].flags, 3)
  assert.equal(before.seed.slots[0].color, 0x123456)
  assert.throws(
    () => f.seedFactory({ gold, owned: authored(declarations(f)) }).capture(entity, context),
    /authored five-slot declaration/,
  )
  for (const forged of [
    { ...candidate.universe },
    { records: candidate.universe.records, retained: candidate.universe.retained },
  ]) {
    assert.throws(
      () => f.universe({ gold, registration, ownershipUniverse: candidate.universe, goldOwnershipUniverse: forged }),
      /unreviewed or expired born Gold restore universe/,
    )
    assert.throws(
      () => seeds.capture(entity, { ...context, goldOwnershipUniverse: forged }),
      /unreviewed or expired born Gold restore universe/,
    )
  }
  references.preflightApply()
  registration.apply()
  candidate.ownership.apply()
  sector.apply()
  candidate.currency.apply()
  references.apply()
  assert.equal(read(f, cap, entity, context, 'installed').identity, cap.identity)
  member.assertCurrent()
  registration.publish()
  references.publish()
  candidate.discard()
  member.assertCurrent() // Publication must have released the temporary Gold restore scope.
  assert.equal(read(f, seeds.capture(entity), entity).identity, cap.identity)
  assert.throws(() => read(f, cap, entity, context, 'installed'), /expired|finished|revoked|unminted|candidate/)
})

test('live born Gold seed and reference lineage ignore a generic generated ownership context', async t => {
  const f = await fixture(t, { births: true }),
    gold = await goldHost(f),
    template = gold.captureLightTemplate(),
    owned = authored([
      ...declarations(f),
      { kind: 'gold', templateIdentity: template.templateIdentity, slots: slots() },
    ]),
    seeds = f.seedFactory({ gold, owned }),
    { candidate, registration, registry, entity, sector } = prepareOwnedGold(f, gold),
    universe = f.universe({ gold, registration, goldOwnershipUniverse: candidate.universe }),
    references = f.references.prepareUniverse(registry, universe, registration)
  references.preflightApply()
  registration.apply()
  candidate.ownership.apply()
  sector.apply()
  candidate.currency.apply()
  references.apply()
  registration.publish()
  references.publish()
  candidate.discard()
  const baseline = read(f, seeds.capture(entity), entity),
    generated = f.ownership.prepareGeneratedUniverse([], f.manager.entities),
    current = f.universe({ gold, ownershipUniverse: generated }),
    member = api
      .readAuthorityReferenceUniverse(current, f.manager, f.manager.entities)
      .find((row: any) => row.entity === entity)
  assert.equal(generated.generated !== undefined, true)
  assert.equal(member.lineage.kind, 'gold-birth')
  member.assertCurrent()
  const cap = seeds.capture(entity, { ownershipUniverse: generated })
  assert.equal(read(f, cap, entity).identity, baseline.identity)
  current.publish()
  member.assertCurrent()
  current.dispose()
  assert.throws(() => member.assertCurrent(), /unminted or disposed universe/)
  assert.throws(
    () => f.universe({ gold, goldOwnershipUniverse: generated }),
    /unreviewed or expired born Gold restore universe/,
  )
  assert.throws(
    () => seeds.capture(entity, { goldOwnershipUniverse: generated }),
    /unreviewed or expired born Gold restore universe/,
  )
})

test('discarding the exact Gold restore scope expires its captured seed before reference cleanup', async t => {
  const f = await fixture(t, { births: true }),
    gold = await goldHost(f),
    template = gold.captureLightTemplate(),
    owned = authored([
      ...declarations(f),
      { kind: 'gold', templateIdentity: template.templateIdentity, slots: slots() },
    ]),
    seeds = f.seedFactory({ gold, owned }),
    first = prepareOwnedGold(f, gold),
    initialUniverse = f.universe({
      gold,
      registration: first.registration,
      goldOwnershipUniverse: first.candidate.universe,
    }),
    initialReferences = f.references.prepareUniverse(first.registry, initialUniverse, first.registration)
  initialReferences.preflightApply()
  first.registration.apply()
  first.candidate.ownership.apply()
  first.sector.apply()
  first.candidate.currency.apply()
  initialReferences.apply()
  first.registration.publish()
  initialReferences.publish()
  first.candidate.discard()
  // An unchanged restore keeps the genuine registered Entity alive when its
  // currency scope is discarded, isolating capability expiry from pool reuse.
  const candidate = gold
      .stageRestore(gold.checkpoint(), f.ownership.checkpointStates())
      .prepare(new api.AuthoritySectorPlacement()),
    registry = f.manager.entities,
    entity = registry.get(first.id),
    universe = f.universe({ gold, goldOwnershipUniverse: candidate.universe }),
    references = f.references.prepareUniverse(registry, universe),
    context = { allocations: references.allocations, registry, goldOwnershipUniverse: candidate.universe },
    cap = seeds.capture(entity, context),
    member = api.readAuthorityReferenceUniverse(universe, f.manager, registry).find((row: any) => row.entity === entity)
  member.assertCurrent()
  read(f, cap, entity, context)
  candidate.discard()
  assert.equal(f.manager.entities.get(entity.id) === entity, true)
  assert.throws(() => read(f, cap, entity, context), /unreviewed or expired born Gold restore universe/)
  assert.throws(() => member.assertCurrent(), /unreviewed or expired born Gold restore universe/)
  references.discard()
  assert.throws(() => member.assertCurrent(), /unminted or disposed universe/)
})

test('a disposed facade or foreign exact-world reader cannot retain a seed allocation grant', async t => {
  const f = await fixture(t),
    seeds = f.seedFactory(),
    cap = seeds.capture(f.player)
  assert.throws(
    () =>
      api.readAuthorityObjectLightSeed(cap, {
        actor: f.player,
        manager: { ...f.manager },
        references: f.references,
        registry: f.manager.entities,
        phase: 'before',
      }),
    ERROR,
  )
  const replacement = f.seedFactory()
  seeds.dispose()
  assert.throws(() => read(f, cap, f.player), /expired|disposed/)
  assert.equal(read(f, replacement.capture(f.player), f.player).seed.type, 'Pc')
})

test('selected seed lookup retains full genuine staged-member authority for an unleased Gold allocation', async t => {
  const f = await fixture(t, { births: true }),
    gold = await goldHost(f),
    template = gold.captureLightTemplate(),
    owned = authored([
      ...declarations(f),
      { kind: 'gold', templateIdentity: template.templateIdentity, slots: slots() },
    ]),
    seeds = f.seedFactory({ gold, owned }),
    { candidate, registration, registry, entity, sector } = prepareOwnedGold(f, gold),
    universe = f.universe({
      gold,
      registration,
      ownershipUniverse: candidate.universe,
      goldOwnershipUniverse: candidate.universe,
    }),
    references = f.references.prepareUniverse(registry, universe, registration),
    context = {
      allocations: references.allocations,
      registry,
      registration,
      ownershipUniverse: candidate.universe,
      goldOwnershipUniverse: candidate.universe,
    },
    own = Object.getOwnPropertyDescriptor(f.manager, 'assertStagedEntityRegistration'),
    actual = api.Manager.prototype.assertStagedEntityRegistration
  let checks = 0,
    cap: any
  f.manager.assertStagedEntityRegistration = function (actor: any, receipt: any) {
    checks++
    return actual.call(this, actor, receipt)
  }
  try {
    cap = seeds.capture(entity, context)
    assert.equal(read(f, cap, entity, context).seed.provenance, 'owned-five-slots')
    assert.equal(checks > 0, true, 'unleased selected rows still invoke the complete genuine staged-member proof')
    const unrelated = f.manager.prepareUnchangedEntityRegistration()
    assert.throws(() => seeds.capture(entity, { ...context, registration: unrelated }), /registration differs/)
    unrelated.rollback()
  } finally {
    if (own) Object.defineProperty(f.manager, 'assertStagedEntityRegistration', own)
    else delete f.manager.assertStagedEntityRegistration
  }
  references.preflightApply()
  registration.apply()
  candidate.ownership.apply()
  sector.apply()
  candidate.currency.apply()
  references.apply()
  assert.equal(read(f, cap, entity, context, 'installed').identity, cap.identity)
  registration.publish()
  references.publish()
  candidate.discard()
  assert.throws(() => read(f, cap, entity, context, 'installed'), /expired|finished|revoked|unminted|candidate/)
  assert.equal(read(f, seeds.capture(entity), entity).identity, cap.identity)
})
