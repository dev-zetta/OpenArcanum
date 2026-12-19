// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored MOB/PRO, MES and ART bytes; no retail source payloads.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const formats = require('@openarcanum/original-formats') as typeof import('@openarcanum/original-formats')
const { native, oid, ids } =
  require('./fixtures/original-generators.cts') as import('./fixtures/original-generators.cts').OwnedOriginalGeneratorsFixtures
const { artwork } =
  require('./fixtures/original-startup.cts') as import('./fixtures/original-startup.cts').OwnedOriginalStartupFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalKeyLifecycleContent'; export * from './server/authority/OriginalKeyContent';
    export {default as Manager} from './shared/entity/Manager'; export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine'; export {defineScript} from './shared/scripting/ScriptApi';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-key-lifecycle.ts',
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
const hash = (v: Uint8Array) => createHash('sha256').update(v).digest('hex')
async function fixture(options: { count?: number; fields?: Record<string, unknown> } = {}) {
  const files = new Map<string, Buffer>(),
    world: any[] = [],
    entities = new Map<string, any>(),
    raws: any[] = []
  const put = (name: string, value: unknown) => {
    const bytes = Buffer.isBuffer(value) ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    files.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const keyDocument: any = {
    format: 'openarcanum-original-keys',
    version: 1,
    profile: 'fixed-source-keys-v1',
    sourceProfile: 'archive-editor-mob-v1',
    prototypes: [],
    items: [],
  }
  const visualSources: any = {
    itemGround: put('source/item_ground.mes', Buffer.from('{0}{owned-key-ground.ART}')),
    itemInventory: put('source/item_inven.mes', Buffer.from('{0}{owned-key-inventory.ART}')),
    arts: [],
  }
  const artOptions = {
    mes: new Map([
      ['art/item/item_ground.mes', new Map([[0, 'owned-key-ground.ART']])],
      ['art/item/item_inven.mes', new Map([[0, 'owned-key-inventory.ART']])],
    ]),
  }
  const visuals = new Map<number, any>()
  for (const [aid, width, height] of [
    [0x60000000, 5, 9],
    [0x60001000, 33, 32],
  ]) {
    const resolved = formats.resolveOriginalVisualArt(aid, artOptions),
      bytes = artwork([{ width, height }])
    const parsed = formats.parseArt(bytes, resolved.sourceEntry),
      presented = formats.applyOriginalVisualArtPresentation(resolved, {
        sourceFlags: parsed.header.flags,
        storedRotations: parsed.storedRotations,
        framesPerRotation: parsed.header.framesPerRotation,
        paletteSlots: parsed.palettes.map(p => p.slot),
        sourceSha256: parsed.sha256,
      })
    visuals.set(aid, presented.visual)
    visualSources.arts.push({ rawId: aid, sourceEntry: resolved.sourceEntry, file: put(`art/${aid}.ART`, bytes) })
  }
  const resolveArt = (id: number) => visuals.get(id >>> 0)
  const prototype = native('Key', 12080, 'owned/key.pro', 'prototype', {
    CURRENT_AID: 0x60000000,
    AID: 0x60000000,
    ITEM_INV_AID: 0x60001000,
    DESTROYED_AID: -1,
    LIGHT_AID: -1,
    ITEM_PARENT: oid(0),
    ITEM_FLAGS: 0,
    ITEM_WEIGHT: 1,
    ITEM_MAGIC_WEIGHT_ADJ: 0,
    ITEM_WORTH: 0,
    SCRIPTS_IDX: null,
    SPELL_FLAGS: 0,
    ITEM_SPELL_1: 10000,
    ITEM_SPELL_2: 10000,
    ITEM_SPELL_3: 10000,
    ITEM_SPELL_4: 10000,
    ITEM_SPELL_5: 10000,
    HP_PTS: 200,
    BLIT_SCALE: 100,
    BLIT_ALPHA: 255,
    BLIT_COLOR: 16777215,
    ...options.fields,
  })
  keyDocument.prototypes.push({
    prototypeId: 12080,
    source: put('source/key.pro', prototype.bytes),
    facts: put('facts/key-pro.json', prototype.record),
  })
  const ownerId = `Owned/Sector/0/0/Npc/${ids[8]}.json`
  world.push(
    { sourcePath: ownerId, mapId: 'Owned', type: 'Npc', prototype: 17000, role: 'source' },
    { sourcePath: '16086.json', mapId: 'Owned', type: 'Pc', prototype: 16086, role: 'controlled-prototype' },
  )
  for (let index = 0; index < (options.count ?? 2); index++) {
    const source = native(
      'Key',
      12080,
      `owned/${ids[index]}.mob`,
      'mobile',
      {
        LOCATION: { kind: 'int64', high: 3 + index * 2, low: 4 + index * 2 },
        FLAGS: 0x1004,
        OFFSET_X: index === 0 ? 38 : -4,
        OFFSET_Y: index === 0 ? -1 : -8,
        ITEM_PARENT: oid(2, ids[8]!),
        ITEM_INV_LOCATION: index * 2,
        ITEM_FLAGS: index === 0 ? 0x22000 : 2,
        KEY_KEY_ID: index + 7,
      },
      ids[index]!,
    )
    const projected = formats.projectOriginalEntity(source.record, prototype.record, { mapName: 'Owned', resolveArt }),
      sourceId = projected.relativePath
    projected.document.Item!.parent = ownerId
    raws.push(projected.document)
    const facts = {
      format: 'openarcanum-original-key-object-facts',
      version: 1,
      sourcePath: sourceId,
      type: 'Key',
      prototypeId: 12080,
      mobile: source.record,
      prototype: prototype.record,
      effectiveFields: formats.resolveOriginalEntityFields(source.record, prototype.record),
    }
    keyDocument.items.push({
      sourceId,
      source: put(`source/${ids[index]}.mob`, source.bytes),
      facts: put(`facts/${ids[index]}.json`, facts),
    })
    world.push({ sourcePath: sourceId, mapId: 'Owned', type: 'Key', prototype: 12080, role: 'source' })
  }
  const descriptor: any = {
    format: 'openarcanum-original-key-lifecycle',
    version: 1,
    profile: 'fixed-source-key-lifecycle-v1',
    sourceProfile: 'archive-editor-mob-v1',
    keys: put('rules/OriginalKeys.json', keyDocument),
    visualSources,
  }
  const documents = new Map<string, any>([
    [
      '12080',
      formats.projectOriginalEntity(prototype.record, prototype.record, {
        mapName: 'Owned',
        prototype: true,
        resolveArt,
      }).document,
    ],
    [
      '16086',
      {
        Base: { type: 'Pc', prototype: 16086, location: [20, 20], offset: [0, 0], flags: [] },
        Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] },
      },
    ],
    [
      '17000',
      {
        Base: { type: 'Npc', prototype: 17000, location: [10, 10], offset: [0, 0], flags: [] },
        Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] },
        Npc: { flags: [] },
      },
    ],
  ])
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
    width: 4,
    height: 4,
    entityManager: manager,
    world: { events },
    engine: { events },
    getTile(x: number, y: number) {
      if (x < 0 || y < 0 || x >= 256 || y >= 256) return undefined
      const key = `${x},${y}`
      if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
      return tiles.get(key)
    },
    getSectorFromLocation(location: any) {
      const key = `${location.x >> 6},${location.y >> 6}`
      if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
      return sectors.get(key)
    },
    isTileBlocked() {
      return false
    },
  }
  const register = (entity: any, id: string) => {
    entity.sourcePath = id
    entity.map = map
    entities.set(id, entity)
    const tile = map.getTile(entity.base.location.x, entity.base.location.y)
    ;(tile[entity.base.type] ||= {})[entity.id] = entity
    map.getSectorFromLocation(entity.base.location).entities.set(entity.id, entity)
    return entity
  }
  const player = register(
    await manager.newEntity('0', {
      Base: { prototype: 16086 },
      Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0 },
    }),
    '16086.json',
  )
  const owner = register(
    await manager.newEntity('owner', {
      Base: { prototype: 17000 },
      Critter: {
        inventory: keyDocument.items.map((row: any, slot: number) => ({ id: row.sourceId, slot })),
        inventoryIndex: keyDocument.items.length,
        inventorySource: 0,
      },
    }),
    ownerId,
  )
  for (const [index, raw] of raws.entries())
    register(await manager.newEntity(`owned:key:${index}`, structuredClone(raw)), keyDocument.items[index].sourceId)
  const ownership = new api.InventoryOwnership(map, player)
  const reader: any = {
    world,
    async readBytes(name: string) {
      return files.get(name)
    },
    async readJson(name: string) {
      return JSON.parse(files.get(name)!.toString())
    },
  }
  const keys = await api.loadOriginalKeyContent(keyDocument, reader)
  reader.keys = keys
  const rewrite = (ref: any, change: (value: any) => void) => {
    const value = JSON.parse(files.get(ref.path)!.toString())
    change(value)
    ref.sha256 = put(ref.path, value).sha256
  }
  const load = () => api.loadOriginalKeyLifecycleContent(descriptor, reader)
  const capture = async () => api.captureOriginalKeyLifecycle(await load(), { keys, entities, ownership })
  const enroll = (captured: any) => {
    ownership.bindIdentificationProfile((entity: any) => captured.source(entity)?.sourceFlags ?? null)
    ownership.bindOriginalItemGrid(
      (entity: any) => captured.source(entity)?.inventoryLocation ?? null,
      (snapshot: any, records: Map<string, any>) => {
        for (const holder of snapshot.owners) {
          const occupied = new Set<number>()
          for (const entry of holder.items) {
            const row = snapshot.items.find((item: any) => item.id === entry.id),
              source = captured.source(records.get(entry.id).entity),
              max = holder.id === '16086.json' ? 120 : 120
            assert.ok(
              source && row.inventoryLocation >= 0 && row.inventoryLocation + source.footprint.columns <= max,
              'reviewed Key grid position is bounded',
            )
            for (let dx = 0; dx < source.footprint.columns; dx++) {
              const cell = row.inventoryLocation + dx
              assert.ok(!occupied.has(cell), 'reviewed Key grid cells do not overlap')
              occupied.add(cell)
            }
          }
        }
      },
    )
    ownership.bindNativeItemProfile((entity: any) => captured.source(entity) !== null)
  }
  return {
    files,
    world,
    entities,
    raws,
    prototype,
    keyDocument,
    descriptor,
    reader,
    keys,
    ownership,
    map,
    manager,
    owner,
    ownerId,
    player,
    load,
    capture,
    enroll,
    put,
    rewrite,
  }
}

test('optional lifecycle descriptor performs no source reads', async () => {
  assert.equal(await api.loadOriginalKeyLifecycleContent(null, undefined), null)
  assert.equal(await api.loadOriginalKeyLifecycleContent(undefined, undefined), null)
})
test('full byte-backed fixed census retains source flags, held pose and actual inventory frame footprint', async () => {
  const f = await fixture(),
    content = await f.load(),
    captured = api.captureOriginalKeyLifecycle(content, f),
    first = f.entities.get(f.keyDocument.items[0].sourceId)
  const source = captured.source(first)
  assert.equal(content.items.length, 2)
  assert.equal(source.type, 'Key')
  assert.equal(source.prototypeId, 12080)
  assert.deepEqual(source.sourceFlags, ['Persistent', 'NoDecay'])
  assert.deepEqual(source.sourceRaw.Base.location, [3, 4])
  assert.deepEqual(source.sourceRaw.Base.offset, [38, -1])
  assert.equal(source.ownerId, f.ownerId)
  assert.equal(source.inventoryLocation, 0)
  assert.deepEqual(source.weight, { base: 1, magicAdjustment: 0 })
  assert.deepEqual(source.footprint, { columns: 2, rows: 1 })
  assert.equal(source.groundArt.width, 5)
  assert.equal(source.inventoryArt.width, 33)
  assert.equal(source.inventoryArt.height, 32)
  assert.equal(source.inventoryArt.palette, 0)
  assert.deepEqual(source.slots, {})
  assert.equal(Object.isFrozen(source.sourceRaw.Item), true)
  assert.equal(Object.isFrozen(source.fields), true)
  assert.equal(captured.source({ sourcePath: 'born:key', base: { type: 'Key', prototype: 12080 } }), null)
})
test('lifecycle proof is independently branded and bound to the exact complete KeyContent', async () => {
  const f = await fixture(),
    content = await f.load(),
    other = await api.loadOriginalKeyContent(f.keyDocument, f.reader)
  assert.throws(() => api.assertOriginalKeyLifecycleContent(structuredClone(content)), /uncaptured/)
  assert.throws(() => api.captureOriginalKeyLifecycle(content, { ...f, keys: other }), /different fixed key/)
  assert.throws(
    () => api.captureOriginalKeyLifecycle(content, { ...f, ownership: { ...f.ownership } }),
    /real source registry and ownership/,
  )
  const foreign = await fixture()
  assert.throws(() => api.captureOriginalKeyLifecycle(content, { ...f, ownership: foreign.ownership }), /source Key/)
})
test('hashed key descriptor, complete fields and original source identity cannot be substituted', async () => {
  for (const kind of ['descriptor-hash', 'descriptor-census', 'effective-fields', 'source-hash', 'world'] as const) {
    const f = await fixture()
    if (kind === 'descriptor-hash') f.descriptor.keys.sha256 = '0'.repeat(64)
    if (kind === 'descriptor-census') f.rewrite(f.descriptor.keys, v => v.items.pop())
    if (kind === 'effective-fields') {
      f.rewrite(f.keyDocument.items[0].facts, v => (v.effectiveFields.ITEM_WEIGHT = 99))
      f.descriptor.keys = f.put('rules/OriginalKeys.json', f.keyDocument)
    }
    if (kind === 'source-hash') f.files.get(f.keyDocument.items[0].source.path)![0] ^= 1
    if (kind === 'world') f.world[2].mapId = 'Foreign'
    await assert.rejects(f.load(), /changed|census|fields|source world|native|declaration/, kind)
  }
})
test('ART bytes, source MES selection and complete used frame declarations are required', async () => {
  for (const kind of ['hash', 'mes', 'duplicate', 'omitted', 'unused', 'truncated'] as const) {
    const f = await fixture(),
      arts = f.descriptor.visualSources.arts
    if (kind === 'hash') arts[1].file.sha256 = '0'.repeat(64)
    if (kind === 'mes')
      f.descriptor.visualSources.itemInventory = f.put('source/item_inven.mes', Buffer.from('{0}{different.ART}'))
    if (kind === 'duplicate') arts.push(arts[0])
    if (kind === 'omitted') arts.pop()
    if (kind === 'unused') arts.push({ ...arts[0], rawId: 0x60000001 })
    if (kind === 'truncated') arts[1].file = f.put('art/broken.ART', Buffer.alloc(12))
    await assert.rejects(f.load(), /ART|art|changed|selector|frame|header|bytes|unexpected|end/i, kind)
  }
})
test('nonempty source effects and unsupported inventory art selectors cannot gain lifecycle authority', async () => {
  for (const fields of [
    { ITEM_SPELL_1: 3 },
    { SPELL_FLAGS: 1 },
    { ITEM_MAGIC_TECH_COMPLEXITY: 1 },
    { ITEM_MANA_STORE: 1 },
    { ITEM_INV_AID: 0x60000000 },
  ]) {
    const f = await fixture({ fields })
    await assert.rejects(f.load(), /unreviewed Key source|selectors/)
  }
})
test('a complete byte-backed KeyRing census is outside this fixed-Key lifecycle profile', async () => {
  const f = await fixture(),
    prototype = native('KeyRing', 13080, 'owned/ring.pro', 'prototype', { KEY_RING_FLAGS: 0, KEY_RING_LIST_IDX: null })
  const source = native(
    'KeyRing',
    13080,
    'owned/ring.mob',
    'mobile',
    { LOCATION: { kind: 'int64', high: 9, low: 9 } },
    ids[7]!,
  )
  const sourceId = `Owned/Sector/0/0/KeyRing/${ids[7]}.json`
  f.world.push({ sourcePath: sourceId, mapId: 'Owned', type: 'KeyRing', prototype: 13080, role: 'source' })
  f.keyDocument.prototypes.push({
    prototypeId: 13080,
    source: f.put('source/ring.pro', prototype.bytes),
    facts: f.put('facts/ring-pro.json', prototype.record),
  })
  f.keyDocument.items.push({
    sourceId,
    source: f.put('source/ring.mob', source.bytes),
    facts: f.put('facts/ring.json', {
      format: 'openarcanum-original-key-object-facts',
      version: 1,
      sourcePath: sourceId,
      type: 'KeyRing',
      prototypeId: 13080,
      mobile: source.record,
      prototype: prototype.record,
      effectiveFields: formats.resolveOriginalEntityFields(source.record, prototype.record),
    }),
  })
  f.descriptor.keys = f.put('rules/OriginalKeys.json', f.keyDocument)
  f.reader.keys = await api.loadOriginalKeyContent(f.keyDocument, f.reader)
  await assert.rejects(f.load(), /without KeyRings/)
})
test('descriptor getters and excessive ART arrays reject without executing getters or enumeration', async () => {
  const f = await fixture()
  let observed = 0
  Object.defineProperty(f.descriptor.visualSources.arts[0], 'rawId', {
    enumerable: true,
    get() {
      observed++
      return 0x60000000
    },
  })
  await assert.rejects(f.load(), /invalid descriptor/)
  assert.equal(observed, 0)
  const g = await fixture()
  g.descriptor.visualSources.arts = new Proxy(Array(129), {
    ownKeys() {
      observed++
      throw Error('unreachable enumeration')
    },
  })
  await assert.rejects(g.load(), /invalid descriptor/)
  assert.equal(observed, 0)
})
test('initial full source proof rejects mutable Item, Spell, Visual, pose and component extras', async () => {
  for (const kind of [
    'weight',
    'flags',
    'spell',
    'visual',
    'parent',
    'pose',
    'offset',
    'extra',
    'inherited-extra',
  ] as const) {
    const f = await fixture(),
      content = await f.load(),
      entity = f.entities.get(f.keyDocument.items[0].sourceId)
    if (kind === 'weight') entity.item.weight++
    if (kind === 'flags') entity.item.flags.add('Identified')
    if (kind === 'spell') entity.spell.flags.add('Jilted')
    if (kind === 'visual') entity.visual.render.alpha = 254
    if (kind === 'parent') entity.item.parent = '16086.json'
    if (kind === 'pose') entity.base.location.x++
    if (kind === 'offset') entity.base.offset.x++
    if (kind === 'extra') entity.item.unreviewedField = 1
    if (kind === 'inherited-extra') Reflect.get(entity.item, '_prototype')._originalData.unreviewedField = 1
    assert.throws(() => api.captureOriginalKeyLifecycle(content, f), /Key|source/, kind)
  }
})
test('lifetime guard rejects same-value components, serialized rows, registry aliases and late prototype changes', async () => {
  for (const kind of ['item', 'visual', 'serialized', 'registry', 'prototype', 'prototype-registry', 'key'] as const) {
    const f = await fixture(),
      captured = await f.capture(),
      id = f.keyDocument.items[0].sourceId,
      entity = f.entities.get(id)
    if (kind === 'item') entity.item = { ...entity.item }
    if (kind === 'visual') entity.visual = { ...entity.visual }
    if (kind === 'serialized')
      Reflect.get(entity.item, '_originalData').flags = [...Reflect.get(entity.item, '_originalData').flags]
    if (kind === 'registry') f.entities.set(id, { ...entity })
    if (kind === 'prototype') Reflect.get(entity.item, '_prototype').weight = 3
    if (kind === 'prototype-registry') f.manager.prototypes.set('12080', { ...f.manager.prototypes.get('12080') })
    if (kind === 'key') entity.key.keyId = 9
    assert.throws(
      () => captured.assertCurrent(id),
      kind === 'prototype'
        ? {
            code: 'UNSUPPORTED_ORIGINAL_KEY_LIFECYCLE',
            message: 'Original key lifecycle: loaded Key prototype fields differ from native source',
          }
        : /changed|differs/,
      kind,
    )
  }
})
test('a foreign map facade sharing the Manager cannot replace this authority world', async () => {
  const f = await fixture(),
    captured = await f.capture(),
    id = f.keyDocument.items[0].sourceId,
    entity = f.entities.get(id)
  entity.map = { ...f.map }
  assert.ok(entity.map.entityManager === f.manager, 'the forged map deliberately shares the actual Manager')
  assert.throws(() => captured.assertCurrent(id), /allocation\/component identity changed/)
  entity.map = f.map
  captured.assertCurrent(id)
})
function engineFor(f: any) {
  const definition = api.defineScript({
    id: 'key:lifecycle',
    name: 'owned Key source transaction',
    realm: 'server',
    entryPoints: {
      0(ctx: any) {
        ctx.shared.variable(7).value = 9
        ctx.game.random(1, 10)
      },
    },
  })
  return new api.ScriptEngine({
    seed: 19,
    resolver: {
      contentIdentity: f.keys.identity,
      resolve(id: string) {
        return id === definition.id ? definition : undefined
      },
    },
    host: {
      getObject(id: string) {
        const entity = f.entities.get(id)
        return entity ? { id, type: entity.base.type } : null
      },
      isOff(id: string) {
        return f.entities.get(id)?.base.flags.has('Off') ?? false
      },
      prepareObjectWrites(writes: readonly unknown[]) {
        assert.equal(writes.length, 0)
        return { apply() {}, rollback() {} }
      },
      finalizeDraft(draft: any) {
        f.ownership.finalizeDraft(draft)
      },
    },
  })
}
test('real ownership transfer preserves held native pose and source flags through commit and rewind', async () => {
  const f = await fixture(),
    captured = await f.capture()
  f.enroll(captured)
  const id = f.keyDocument.items[0].sourceId,
    entity = f.entities.get(id),
    engine = engineFor(f),
    before = f.ownership.checkpointStates(),
    initialEngine = engine.snapshot()
  const tx = engine.prepareDraft((draft: any) => {
    draft.invoke({ scriptId: 'key:lifecycle' })
    draft.enlist(captured.review(id))
    const removal = f.ownership.stageForcedRemoval(id, f.ownerId, draft)
    f.ownership.stageItemInsertion(id, '16086.json', 7, draft, removal)
    f.ownership.identifyItems([id], draft)
  })
  tx.commit()
  captured.assertCurrent(id)
  assert.ok(f.ownership.itemView(id).entity === entity, 'gift preserves the exact fixed allocation')
  assert.equal(entity.item.parent, '16086.json')
  assert.equal(entity.item.invLocation, 7)
  assert.deepEqual([entity.base.location.x, entity.base.location.y], [3, 4])
  assert.deepEqual([entity.base.offset.x, entity.base.offset.y], [38, -1])
  assert.deepEqual([...entity.item.flags], ['Persistent', 'NoDecay', 'Identified'])
  assert.deepEqual(captured.source(entity).sourceFlags, ['Persistent', 'NoDecay'])
  tx.rollback()
  captured.assertCurrent(id)
  assert.deepEqual(f.ownership.checkpointStates(), before)
  assert.deepEqual(engine.snapshot(), initialEngine)
})
test('private lifecycle projection rejects physical forged parent, grid, pose and flags after enrollment', async () => {
  for (const kind of ['parent', 'grid', 'pose', 'offset', 'base-flags', 'item-flags'] as const) {
    const f = await fixture(),
      captured = await f.capture()
    f.enroll(captured)
    const id = f.keyDocument.items[0].sourceId,
      entity = f.entities.get(id)
    if (kind === 'parent') entity.item.parent = '16086.json'
    if (kind === 'grid') entity.item.invLocation = 8
    if (kind === 'pose') entity.base.location.x++
    if (kind === 'offset') entity.base.offset.x++
    if (kind === 'base-flags') entity.base.flags.remove('Inventory')
    if (kind === 'item-flags') entity.item.flags.add('Identified')
    assert.throws(() => captured.assertCurrent(id), /Key|grid|flags|projection/, kind)
  }
})
test('late source fault rejects actual engine publication and restores earlier ownership/RNG effects', async () => {
  const f = await fixture(),
    captured = await f.capture()
  f.enroll(captured)
  const id = f.keyDocument.items[0].sourceId,
    engine = engineFor(f),
    before = f.ownership.checkpointStates(),
    saved = engine.snapshot()
  let published = 0
  const tx = engine.prepareDraft((draft: any) => {
    draft.invoke({ scriptId: 'key:lifecycle' })
    draft.enlist(captured.review(id))
    const removal = f.ownership.stageForcedRemoval(id, f.ownerId, draft)
    f.ownership.stageItemInsertion(id, '16086.json', 7, draft, removal)
    draft.enlist({
      apply() {
        throw Error('late Key source fault')
      },
      rollback() {},
      publish() {
        published++
      },
    })
  })
  assert.throws(() => tx.commit(), /late Key source fault/)
  assert.equal(published, 0)
  captured.assertCurrent(id)
  assert.deepEqual(f.ownership.checkpointStates(), before)
  assert.deepEqual(engine.snapshot(), saved)
})
