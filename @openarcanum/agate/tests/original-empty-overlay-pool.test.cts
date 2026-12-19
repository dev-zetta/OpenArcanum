// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored native bytes and genuine loader/Manager allocations.
// INITIAL source emptiness is not a mutable word ledger or cleanup grant.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createSpellEyeCandyFixture } =
  require('./fixtures/original-spell-eye-candy.cts') as import('./fixtures/original-spell-eye-candy.cts').SpellEyeCandyFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as Pool} from './server/authority/AuthorityEyeCandyPool';
    export {default as Manager} from './shared/entity/Manager'; export {default as Engine} from './shared/scripting/ScriptEngine';
    export * from './server/authority/OriginalObjectLightContent'; export * from './server/authority/OriginalSpellEyeCandyContent';
    export * from './server/authority/OriginalGroundSources'; export * as formats from '@openarcanum/original-formats';
    export {parseOriginalMapList} from '@openarcanum/original-formats/maps/OriginalMap';
    export {originalMobileAggregateBasename} from '@openarcanum/original-formats/maps/OriginalMobileAggregate';
    export * as writer from '../../asset-converter/lib/src/maps/OriginalRegionWriter.cts';
    export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope';
    export * as objects from '@openarcanum/original-formats/maps/OriginalObject';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'original-empty-overlay-pool.ts',
      loader: 'ts',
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
})
const MAP = 'AuthoredSource',
  GUID = '66666666-7777-4888-8999-AAAAAAAAAAAA',
  NPC_PATH = `${MAP}/Sector/0/0/Npc/${GUID}.json`
const hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex')
function objectId(tag: number, value: number | string) {
  const bytes = Buffer.alloc(24)
  bytes.writeInt16LE(tag)
  if (typeof value === 'number') bytes.writeUInt32LE(value, 8)
  else {
    const [a, b, c, d, e] = value.split('-')
    bytes.writeUInt32LE(parseInt(a!, 16), 8)
    bytes.writeUInt16LE(parseInt(b!, 16), 12)
    bytes.writeUInt16LE(parseInt(c!, 16), 14)
    Buffer.from(d! + e!, 'hex').copy(bytes, 16)
  }
  return api.objects.decodeOriginalObjectId(bytes)
}
function words(values: readonly number[], holes: readonly number[] = []) {
  const mask = [0, 0],
    entries = values.flatMap((value, slot) => {
      if (holes.includes(slot)) return []
      mask[slot >>> 5] = (mask[slot >>> 5]! | (2 ** (slot & 31))) >>> 0
      const bytes = Buffer.alloc(4)
      bytes.writeUInt32LE(value >>> 0)
      return [{ slot, bytes: bytes.toString('hex'), value: bytes.toString('hex') }]
    })
  return { kind: 'sparse-array', elementSize: 4, serializedBitsetId: 29, mask, entries }
}
const empties = () => ({
  OVERLAY_FORE: words(Array(7).fill(0xffffffff)),
  OVERLAY_BACK: words(Array(7).fill(0xffffffff)),
  UNDERLAY: words(Array(4).fill(0xffffffff)),
})
function raw(typeId: 15 | 16, storage: 'prototype' | 'mobile', fields: Record<string, unknown>) {
  const schema = api.objects.ORIGINAL_OBJECT_SCHEMAS[typeId],
    prototype = typeId === 15 ? 16086 : 17190,
    values: any = {}
  if (storage === 'prototype')
    for (const section of schema.sections)
      for (const field of section.fields) values[field.name] = field.storage === 'i' ? 0 : null
  Object.assign(values, fields)
  const sections = schema.sections.map((section: any) => {
    const mask = Array(Math.ceil(section.fields.length / 32)).fill(0)
    section.fields.forEach((field: any, bit: number) => {
      if (Object.hasOwn(values, field.name)) mask[bit >>> 5] = (mask[bit >>> 5]! | (2 ** (bit & 31))) >>> 0
    })
    return { name: section.name, mask, source: { offset: 0, length: 0 } }
  })
  const sourceEntry = `authored/${prototype}.${storage === 'prototype' ? 'pro' : 'mob'}`,
    record = {
      format: 'openarcanum-original-object',
      storage,
      version: 119,
      sourceEntry,
      sourceSha256: '',
      source: { offset: 0, length: 0 },
      prototype,
      type: schema.name,
      typeId,
      prototypeId: objectId(storage === 'prototype' ? -1 : 1, prototype),
      serializedId: objectId(storage === 'prototype' ? 1 : 2, storage === 'prototype' ? prototype : GUID),
      fieldCount: storage === 'prototype' ? null : Object.keys(values).length,
      sections,
      fields: values,
      fieldSpans: {},
    },
    bytes = api.objects.encodeOriginalObject(record),
    parsed = api.objects.parseOriginalObject(bytes, { storage, sourceEntry })
  return { bytes, record: parsed }
}
interface FixtureOptions {
  pc?: Record<string, unknown>
  npc?: Record<string, unknown>
  npcOwn?: Record<string, unknown>
  omitNpc?: boolean
  pcTemplate?: boolean
  npcLocation?: readonly [number, number]
}
async function fixture(t: import('node:test').TestContext, options: FixtureOptions = {}) {
  const pc = raw(15, 'prototype', { LIGHT_AID: -1, ...empties(), ...options.pc }),
    npcPro = raw(16, 'prototype', { LIGHT_AID: -1, ...empties(), ...options.npc }),
    mob = raw(16, 'mobile', {
      LOCATION: { kind: 'int64', low: options.npcLocation?.[1] ?? 5, high: options.npcLocation?.[0] ?? 4 },
      ...options.npcOwn,
    }),
    files = new Map<string, Buffer>(),
    put = (name: string, value: unknown) => {
      const bytes = value instanceof Uint8Array ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
      files.set(name, bytes)
      return { path: name, sha256: hash(bytes) }
    },
    pcDoc = {
      Base: { type: 'Pc', prototype: 16086, location: [3, 5], offset: [0, 0], flags: [] },
      Critter: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0 },
    },
    npcDoc = {
      Base: {
        type: 'Npc',
        prototype: 17190,
        location: [...(options.npcLocation ?? [4, 5])],
        offset: [0, 0],
        flags: [],
      },
      Critter: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0 },
      Npc: { flags: [] },
    },
    pcRef = put('Prototypes/Pc/16086.json', pcDoc),
    npcRef = put('Prototypes/Npc/17190.json', npcDoc),
    instance = { Base: { prototype: 16086 } },
    pcInstance = put('16086.json', instance),
    npcInstance = put(NPC_PATH, npcDoc),
    descriptor: any = {
      format: 'openarcanum-original-object-lights',
      version: 1,
      profile: 'native-object-light-fields-v1',
      sectors: [],
      art: null,
      prototypes: [
        { source: { ...put('source/16086.pro', pc.bytes), sourceEntry: pc.record.sourceEntry }, converted: pcRef },
        {
          source: { ...put('source/17190.pro', npcPro.bytes), sourceEntry: npcPro.record.sourceEntry },
          converted: npcRef,
        },
      ],
      owners: [
        {
          mapId: MAP,
          sourcePath: '16086.json',
          kind: options.pcTemplate ? 'template' : 'controlled-prototype',
          source: { kind: 'prototype', prototypeId: 16086 },
          converted: pcInstance,
        },
        ...(options.omitNpc
          ? []
          : [
              {
                mapId: MAP,
                sourcePath: NPC_PATH,
                kind: 'source',
                source: {
                  kind: 'mobile',
                  file: { ...put('source/17190.mob', mob.bytes), sourceEntry: mob.record.sourceEntry },
                },
                converted: npcInstance,
              },
            ]),
      ],
    },
    content = await api.loadOriginalObjectLightContent(descriptor, {
      readBytes: async (name: string) => files.get(name),
    }),
    events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(name: string) {
          const value = files.get(name)
          return value && JSON.parse(value.toString())
        },
      },
    })
  await manager.loadPrototype('16086', pcRef.path)
  await manager.loadPrototype('17190', npcRef.path)
  const map: any = {
      id: MAP,
      width: 2,
      height: 2,
      entityManager: manager,
      world: { events },
      getTile: () => ({ type: 'Grass' }),
    },
    player = await manager.newEntity('0', instance),
    npc = await manager.newEntity('source-npc', npcDoc)
  player.sourcePath = '16086.json'
  npc.sourcePath = NPC_PATH
  player.map = map
  npc.map = map
  const maps = new Map([[MAP, map]])
  api.bindAuthorityWorld(maps, map)
  let epoch = 1
  const ef = createSpellEyeCandyFixture({ castingEntries: true }),
    spell = await api.loadOriginalSpellEyeCandyContent(ef.document, ef.reader),
    engine = new api.Engine({
      resolver: { contentIdentity: 'authored-empty-overlay', resolve: () => undefined },
      host: {
        getObject(id: string) {
          const e = id === '0' ? player : id === NPC_PATH ? npc : null
          return e
            ? {
                id,
                type: e.base.type,
                prototype: e.base.prototype,
                mapId: MAP,
                location: [e.base.location.x, e.base.location.y],
              }
            : null
        },
        isOff: () => false,
        prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
        emitPresentation() {},
      },
    }),
    pools: any[] = [],
    create = (source: any = content, seeded = true) => {
      const pool = new api.Pool({
        map,
        actors: [
          { id: '0', entity: player },
          { id: NPC_PATH, entity: npc },
        ],
        spell,
        epoch: () => epoch,
        assertDraft: (draft: any) => engine.assertDraft(draft),
        ...(seeded ? { originalEmptyOverlays: source } : {}),
      })
      pools.push(pool)
      return pool
    }
  t.after(() => {
    for (const pool of pools) pool.clear()
    engine.dispose()
    spell.dispose()
    // Tests restore map/registry overrides before this genuine owner teardown.
    for (const actor of [...manager.entities.values()]) manager.removeEntity(actor)
    for (const prototype of [...manager.prototypes.values()]) manager.removeAllComponentsFromEntity(prototype)
    manager.prototypes.clear()
    files.clear()
    ef.files.clear()
  })
  return {
    pc,
    npcPro,
    mob,
    content,
    files,
    manager,
    map,
    maps,
    player,
    npc,
    npcDoc,
    engine,
    spell,
    create,
    setEpoch(value: number) {
      epoch = value
    },
  }
}
test('source-empty opt-in authenticates explicit native PRO/MOB 7/7/4 initial words through real Manager loader joins', async t => {
  const f = await fixture(t)
  assert.equal(f.player.prototype === undefined, true, 'genuine Manager default PC alias is absent')
  assert.equal(f.npc.prototype === undefined, true, 'genuine Manager default NPC alias is absent')
  const pool = f.create(),
    pc = f.content.owner('16086.json'),
    npc = f.content.owner(NPC_PATH)
  assert.equal(pc.kind, 'controlled-prototype')
  assert.equal(pc.overlays.envelope.record.storage, 'prototype', 'PC proof is its declared PRO, not an instance MOB')
  assert.equal(npc.kind, 'source')
  assert.equal(npc.overlays.envelope.record.storage, 'mobile')
  assert.deepEqual(
    [pc, npc].map(owner => [
      owner.overlays.words.fore.length,
      owner.overlays.words.back.length,
      owner.overlays.words.underlay.length,
    ]),
    [
      [7, 7, 4],
      [7, 7, 4],
    ],
  )
  assert.equal(
    [pc, npc].every(owner =>
      Object.values(owner.overlays.words)
        .flat()
        .every(word => word === 0xffffffff),
    ),
    true,
  )
  pool.assertOriginalEmptyOverlays(f.content)
  assert.equal(pool.state('spell', MAP).actors.length, 2)
  const tx = f.engine.prepareDraft((draft: any) => {
    pool.playSpellComponent('0', 150, 2, draft)
  })
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
  assert.equal(pool.drain({ epoch: 1, revision: 1, mapId: MAP })[0].event.overlaySlots.fore, 0)
  pool.assertOriginalEmptyOverlays(f.content)
  assert.equal(
    pc.overlays.words.fore[0],
    0xffffffff,
    'retained INITIAL source evidence does not pretend to track transient allocation',
  )
  assert.deepEqual(api.objects.encodeOriginalObject(f.mob.record), f.mob.bytes)
  assert.deepEqual(api.objects.encodeOriginalObject(f.pc.record), f.pc.bytes)
})
test('optional exact canonical aliases admit while foreign or later changed aliases refuse', async t => {
  const f = await fixture(t),
    other = await fixture(t)
  // This optional representation is tested separately; the normal fixture
  // remains the genuine Manager default with no entity.prototype alias.
  f.player.prototype = f.manager.prototypes.get('16086')
  f.npc.prototype = f.manager.prototypes.get('17190')
  const pool = f.create()
  pool.assertOriginalEmptyOverlays(f.content)
  for (const actor of [f.player, f.npc]) {
    const canonical = actor.prototype
    actor.prototype = undefined
    try {
      assert.throws(() => pool.assertOriginalEmptyOverlays(f.content), /retired/)
    } finally {
      actor.prototype = canonical
    }
    actor.prototype = other.manager.prototypes.get(String(actor.base.prototype))
    try {
      assert.throws(() => f.create(), /source overlay owner/)
      assert.throws(() => pool.assertOriginalEmptyOverlays(f.content), /retired/)
    } finally {
      actor.prototype = canonical
    }
  }
  pool.assertOriginalEmptyOverlays(f.content)
})
test('selected null, sparse hole, literal zero and occupied source words refuse instead of inventing empty slots', async t => {
  for (const npcOwn of [
    { OVERLAY_FORE: null },
    { OVERLAY_BACK: words(Array(7).fill(0xffffffff), [3]) },
    { UNDERLAY: words([0xffffffff, 0, 0xffffffff, 0xffffffff]) },
    { UNDERLAY: words([0xffffffff, 0xffffffff, 42, 0xffffffff]) },
  ]) {
    const f = await fixture(t, { npcOwn })
    assert.throws(() => f.create(), /not explicitly empty/)
  }
  const f = await fixture(t, { pc: { OVERLAY_FORE: null } })
  assert.throws(() => f.create(), /not explicitly empty/)
})
test('raw overlay evidence participates in content identity including extra sparse provenance beyond scanned words', async t => {
  const a = await fixture(t),
    b = await fixture(t, { npcOwn: { OVERLAY_FORE: words([...Array(7).fill(0xffffffff), 9]) } })
  assert.equal(a.content.identity === b.content.identity, false)
  assert.deepEqual(a.content.owner(NPC_PATH).overlays.words, b.content.owner(NPC_PATH).overlays.words)
  b.create().assertOriginalEmptyOverlays(b.content)
  assert.equal(b.content.owner(NPC_PATH).overlays.envelope.fields.OVERLAY_FORE.own.value.entries.length, 8)
})
test('cloned content, missing owners, templates and foreign loader bytes cannot mint source-empty admission', async t => {
  const f = await fixture(t)
  assert.throws(() => f.create({ ...f.content }), /unminted/)
  const missing = await fixture(t, { omitNpc: true })
  assert.throws(() => missing.create(), /source overlay owner/)
  const template = await fixture(t, { pcTemplate: true })
  assert.throws(() => template.create(), /source overlay owner/)
  const foreign = await fixture(t, { npcLocation: [4, 6] })
  assert.throws(() => f.create(foreign.content), /loader source differs/)
  const pool = f.create()
  assert.throws(() => pool.assertOriginalEmptyOverlays(foreign.content), /another policy/)
})
test('same-map Manager, registry, world and source-path replacement revoke initial source bindings', async t => {
  const f = await fixture(t),
    other = await fixture(t),
    pool = f.create(),
    check = () => pool.assertOriginalEmptyOverlays(f.content),
    lease = f.manager.captureEntityAllocation(f.npc)
  f.map.entityManager = other.manager
  try {
    assert.equal(lease.isCurrent(), true)
    assert.throws(check, /retired/)
  } finally {
    f.map.entityManager = f.manager
  }
  const registry = f.manager.entities
  f.manager.entities = new Map(registry)
  try {
    assert.equal(lease.isCurrent(), true)
    assert.throws(check, /retired/)
  } finally {
    f.manager.entities = registry
  }
  const scope = f.map.authorityWorld
  Object.defineProperty(f.map, 'authorityWorld', {
    value: { maps: new Map([[MAP, f.map]]), activeMap: f.map },
    configurable: true,
  })
  try {
    assert.throws(check, /retired/)
  } finally {
    Object.defineProperty(f.map, 'authorityWorld', { value: scope, configurable: true })
  }
  f.npc.sourcePath = 'foreign/source.json'
  try {
    assert.throws(check, /retired/)
  } finally {
    f.npc.sourcePath = NPC_PATH
  }
  check()
})
test('canonical or component replacement and same-ID genuine reallocation cannot revive the captured actor seed', async t => {
  const f = await fixture(t),
    other = await fixture(t),
    pool = f.create(),
    check = () => pool.assertOriginalEmptyOverlays(f.content),
    old = f.manager.prototypes.get('17190')
  f.manager.prototypes.set('17190', other.manager.prototypes.get('17190'))
  try {
    assert.throws(() => f.create(), /canonical converted source PRO/)
    assert.throws(check, /retired/)
  } finally {
    f.manager.prototypes.set('17190', old)
  }
  const component = f.npc.critter
  f.npc.critter = other.npc.critter
  try {
    assert.throws(check, /retired/)
  } finally {
    f.npc.critter = component
  }
  const oldLease = f.manager.captureEntityAllocation(f.npc),
    runtimeId = f.npc.id
  f.manager.removeEntity(f.npc)
  const replacement = await f.manager.newEntity(runtimeId, f.npcDoc)
  replacement.sourcePath = NPC_PATH
  replacement.map = f.map
  assert.equal(oldLease.isCurrent(), false)
  assert.throws(check, /retired/)
})
test('default transient policy, epoch reset and explicit kind8 refusal are unchanged; teardown revokes source pairing', async t => {
  const f = await fixture(t, { npcOwn: { OVERLAY_FORE: null } }),
    legacy = f.create(undefined, false)
  assert.equal(legacy.state('spell', MAP).actors.length, 2)
  assert.throws(() => legacy.assertOriginalEmptyOverlays(f.content), /another policy/)
  assert.throws(
    () =>
      f.engine.prepareDraft((draft: any) => {
        legacy.stageRemoveOverlay('0', 8, 0, draft)
      }),
    /underlay fields are not admitted/,
  )
  const g = await fixture(t),
    pool = g.create()
  g.setEpoch(2)
  assert.equal(pool.state('spell', MAP).animationMs, 0)
  pool.assertOriginalEmptyOverlays(g.content)
  pool.clear()
  assert.throws(() => pool.assertOriginalEmptyOverlays(g.content), /retired/)
  assert.throws(() => pool.state('spell', MAP), /retired/)
})

test('captured GroundSources NPC plus declared controlled PRO authenticate initial empty pool and revoked-draft publication', async t => {
  const f = await fixture(t, { omitNpc: true }),
    nativePro = raw(16, 'prototype', { ...f.npcPro.record.fields, CURRENT_AID: 0x28002000, AID: 0x28002000 }),
    props = Buffer.alloc(24),
    dwords = (rows: readonly number[]) => {
      const b = Buffer.alloc(rows.length * 4)
      rows.forEach((v, i) => b.writeUInt32LE(v >>> 0, i * 4))
      return b
    }
  props.writeBigInt64LE(64n, 8)
  props.writeBigInt64LE(64n, 16)
  const tileAid = api.formats.encodeOriginalGroundArtId({
      type: 0,
      base: 0,
      transition: 0,
      points: 15,
      random: 0,
      outdoor: 1,
      flippableBase: 1,
      flippableTransition: 1,
      palette: 0,
      opaque: 0,
      flip: 0,
    }),
    sector = {
      sourceEntry: `authored/maps/${MAP}/0.sec`,
      bytes: Buffer.concat([dwords([0]), dwords(Array(4096).fill(tileAid)), dwords([1, 0xaa0000]), dwords([0])]),
    },
    aggregate = {
      sourceEntry: `authored/maps/${api.originalMobileAggregateBasename(MAP)}`,
      bytes: Buffer.concat([Buffer.alloc(16), f.mob.bytes]),
    },
    output = api.writer.prepareOriginalNativeAggregateRegion({
      sourceProfile: 'authored-empty-overlay-source',
      mapName: MAP,
      registry: api.parseOriginalMapList(`{5000}{${MAP},2,1,Type:START_MAP}`, 'authored/rules/MapList.mes'),
      propertiesSource: { sourceEntry: `authored/maps/${MAP}/map.prp`, bytes: props },
      sectorSources: [sector],
      aggregateSource: aggregate,
      prototypes: new Map([[17190, nativePro.record]]),
      loadedSectorRegion: { x: 0, y: 0, width: 1, height: 1 },
      startLocation: [3, 5],
      tileNames: api.formats.parseOriginalTileNames('{0}{aaa/n 0}'),
      facadeNames: api.formats.parseOriginalFacadeNames('{0}{AuthoredFacade}'),
      resolveArt: (aid: number) =>
        api.formats.resolveOriginalVisualArt(aid, { mes: new Map(), missingArt: Buffer.alloc(332) }),
    })
  // Replace only this separate test's pre-source dummy with the real writer's
  // independently derived source document before GroundSources/Pool capture.
  f.manager.removeEntity(f.npc)
  const oldPrototype = f.manager.prototypes.get('17190')
  f.manager.prototypes.delete('17190')
  f.manager.removeAllComponentsFromEntity(oldPrototype)
  for (const [name, bytes] of output.files) f.files.set(name, Buffer.from(bytes))
  const pro = output.entities.prototypes.find((row: any) => row.document.Base.prototype === 17190),
    row = output.entities.entities.find((row: any) => row.id === GUID)
  assert.equal(!!pro && !!row, true, 'actual native region selected the source NPC')
  await f.manager.loadPrototype('17190', pro.relativePath)
  const npc = await f.manager.newEntity('captured-source-npc', JSON.parse(f.files.get(row.relativePath)!.toString()))
  npc.sourcePath = row.relativePath
  npc.map = f.map
  assert.equal(npc.sourcePath, NPC_PATH)
  const put = (name: string, value: unknown) => {
      const b = value instanceof Uint8Array ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
      f.files.set(name, b)
      return { path: name, sha256: hash(b) }
    },
    inputs = [sector, aggregate, { sourceEntry: nativePro.record.sourceEntry, bytes: nativePro.bytes }],
    descriptor = {
      format: 'openarcanum-original-ground-sources',
      version: 2,
      maps: [
        {
          mapId: MAP,
          census: put(`${MAP}/OriginalGroundCensus.json`, output.groundCensus),
          sources: inputs.map((input, index) => ({
            ...put(`source/ground/${index}.bin`, input.bytes),
            sourceEntry: input.sourceEntry,
          })),
        },
      ],
    },
    sources = await api.loadOriginalGroundSources(descriptor, {
      world: () => [{ entity: npc, role: 'source' }],
      region: (id: string) => (id === MAP ? output.groundCensus.loadedSectorRegion : null),
      readBytes: async (name: string) => f.files.get(name),
      readJson: async (name: string) => {
        const b = f.files.get(name)
        return b && JSON.parse(b.toString())
      },
    }),
    content = api.captureOriginalObjectLightContent(sources, f.content),
    owner = content.owner(NPC_PATH),
    pool = new api.Pool({
      map: f.map,
      actors: [
        { id: '0', entity: f.player },
        { id: NPC_PATH, entity: npc },
      ],
      spell: f.spell,
      epoch: () => 1,
      assertDraft: (draft: any) => f.engine.assertDraft(draft),
      originalEmptyOverlays: content,
    })
  t.after(() => pool.clear())
  assert.equal(owner.join, 'verified-ground-source')
  assert.equal(content.owner('16086.json').kind, 'controlled-prototype')
  api.assertOriginalObjectLightOwnerSource(owner, npc, f.manager)
  pool.assertOriginalEmptyOverlays(content)
  const tx = f.engine.prepareDraft((draft: any) => {
    pool.playSpellComponent('0', 150, 2, draft)
  })
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
  assert.equal(pool.drain({ epoch: 1, revision: 1, mapId: MAP })[0].event.overlaySlots.fore, 0)
  assert.equal(
    owner.overlays.words.fore.every((word: number) => word === 0xffffffff),
    true,
    'captured initial evidence stays immutable',
  )
  const manager = f.map.entityManager
  f.map.entityManager = { entities: manager.entities }
  try {
    assert.throws(() => pool.assertOriginalEmptyOverlays(content), /retired/)
  } finally {
    f.map.entityManager = manager
  }
})
export type {}
