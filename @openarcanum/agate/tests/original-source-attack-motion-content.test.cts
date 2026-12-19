// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored PRO/MOB, ART palettes/pixels and real filesystem capture.
// No retail payload, fake Source owner or Native mutation grant.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { crc32 } = require('node:zlib') as typeof import('node:zlib')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { installOwnedNpcAttackMotionAssets } =
  require('./fixtures/original-npc-attack-motion-art.cts') as import('./fixtures/original-npc-attack-motion-art.cts').OwnedNpcAttackMotionArtFixtures
let api: any
const fixtureGates: { gate: unknown; prior: unknown; active: boolean }[] = []
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: [
          "export * from './server/authority/OriginalSourceAttackMotionContent'",
          "export {AuthorityServer as Server,readAuthorityOriginalSourceAttackInitialMotionContent} from './server/authority/AuthorityServer'",
          "export {default as AssetLoader} from './shared/assets/AssetLoader'",
          "export {default as Manager} from './shared/entity/Manager'",
          "export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope'",
          "export {captureContentIdentity} from './server/authority/ContentIdentity'",
          "export * from './server/authority/OriginalNpcEquipmentContent'",
          "export * from './server/authority/OriginalGroundSources'",
          "export * as formats from '@openarcanum/original-formats'",
          "export {parseOriginalMapList} from '@openarcanum/original-formats/maps/OriginalMap'",
          "export * as objects from '../../asset-converter/lib/src/maps/OriginalObject.cts'",
          "export * as writer from '../../asset-converter/lib/src/maps/OriginalRegionWriter.cts'",
        ].join('\n'),
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-source-attack-motion-tests.ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const hash = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex'),
  AID = 0x2a102020,
  MAP = 'Arcanum1-024-fixed',
  GUID = '11111111-2222-4333-8444-555555555555'
function sourceObject(storage: 'prototype' | 'mobile', prototypeId = 17208, aid = AID) {
  const id = (kind: number, prototype = 0) => {
      const value = Buffer.alloc(24)
      value.writeInt16LE(kind)
      if (kind === 1) value.writeUInt32LE(prototype, 8)
      if (kind === 2) {
        value.writeUInt32LE(0x11111111, 8)
        value.writeUInt16LE(0x2222, 12)
        value.writeUInt16LE(0x4333, 14)
        Buffer.from('8444555555555555', 'hex').copy(value, 16)
      }
      return api.objects.decodeOriginalObjectId(value)
    },
    schema = api.objects.ORIGINAL_OBJECT_SCHEMAS[16],
    fields: any = {}
  if (storage === 'prototype')
    for (const section of schema.sections)
      for (const field of section.fields) fields[field.name] = field.storage === 'i' ? 0 : null
  Object.assign(
    fields,
    storage === 'prototype'
      ? { FLAGS: 0x4030, CURRENT_AID: aid, AID: aid, BLIT_SCALE: 100, NPC_FLAGS: 66 }
      : { LOCATION: { kind: 'int64', low: 90219, high: 84167 } },
  )
  const record = {
    format: 'openarcanum-original-object',
    storage,
    version: 119,
    sourceEntry: 'owned/' + prototypeId + '.' + (storage === 'prototype' ? 'pro' : 'mob'),
    sourceSha256: '',
    source: { offset: 0, length: 0 },
    prototype: prototypeId,
    type: 'Npc',
    typeId: 16,
    prototypeId: storage === 'prototype' ? id(-1) : id(1, prototypeId),
    serializedId: storage === 'prototype' ? id(1, prototypeId) : id(2),
    fieldCount: storage === 'prototype' ? null : Object.keys(fields).length,
    sections: schema.sections.map((section: any) => {
      const mask = Array(Math.ceil(section.fields.length / 32)).fill(0)
      section.fields.forEach((field: any, index: number) => {
        if (Object.hasOwn(fields, field.name)) mask[index >>> 5] = (mask[index >>> 5] | (2 ** (index & 31))) >>> 0
      })
      return { name: section.name, mask, source: { offset: 0, length: 0 } }
    }),
    fields,
    fieldSpans: {},
  }
  return api.objects.parseOriginalObject(api.objects.encodeOriginalObject(record), {
    storage,
    sourceEntry: record.sourceEntry,
  })
}
async function fixture(
  t: import('node:test').TestContext,
  variant = 0,
  combatStand = false,
  family: 17208 | 17092 = 17208,
  initialAid?: number,
  melee = false,
) {
  const aid = initialAid ?? (family === 17092 ? 0x28501820 : AID)
  const prototype = sourceObject('prototype', family, aid),
    mobile = sourceObject('mobile', family, aid),
    missing = Buffer.alloc(332),
    mes = new Map(),
    resolveArt = (aid: number) => api.formats.resolveOriginalVisualArt(aid, { mes, missingArt: missing }),
    props = Buffer.alloc(24)
  props.writeBigInt64LE(90240n, 8)
  props.writeBigInt64LE(84224n, 16)
  const words = (values: number[]) => {
      const b = Buffer.alloc(values.length * 4)
      values.forEach((v, i) => b.writeUInt32LE(v >>> 0, i * 4))
      return b
    },
    tileAid = api.formats.encodeOriginalGroundArtId({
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
      sourceEntry: `owned/maps/${MAP}/${1409n + (1315n << 26n)}.sec`,
      bytes: Buffer.concat([words([0]), words(Array(4096).fill(tileAid)), words([1, 0xaa0000]), words([0])]),
    },
    mob = { sourceEntry: `owned/maps/${MAP}/${GUID}.mob`, bytes: api.objects.encodeOriginalObject(mobile) },
    output = api.writer.prepareOriginalRegion({
      sourceProfile: 'owned-source-attack-motion',
      mapName: MAP,
      registry: api.parseOriginalMapList(`{5000}{${MAP},2,1,Type:START_MAP}`, 'owned/MapList.mes'),
      propertiesSource: { sourceEntry: `owned/maps/${MAP}/map.prp`, bytes: props },
      sectorSources: [sector],
      mobileSources: [mob],
      expectedMobileEntries: [mob.sourceEntry],
      includeGroundCensus: true,
      prototypes: new Map([[family, prototype]]),
      loadedSectorRegion: { x: 1315, y: 1409, width: 1, height: 1 },
      startLocation: [84163, 90219],
      tileNames: api.formats.parseOriginalTileNames('{0}{aaa/n 0}'),
      facadeNames: api.formats.parseOriginalFacadeNames('{0}{FixtureFacade}'),
      resolveArt,
    }),
    files = new Map<string, Buffer>([...output.files].map(([name, value]: any) => [name, Buffer.from(value)])),
    put = (name: string, value: Uint8Array | string) => {
      const b = Buffer.from(value)
      files.set(name, b)
      return { path: name, bytes: b.length, sha256: hash(b) }
    },
    events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(name: string) {
          const b = files.get(name)
          return b && JSON.parse(b.toString('utf8'))
        },
      },
    })
  for (const row of output.entities.prototypes)
    await manager.loadPrototype(String(row.document.Base.prototype), row.relativePath)
  const map: any = {
      id: MAP,
      entityManager: manager,
      loadedSectorRegion: output.groundCensus.loadedSectorRegion,
      world: { events },
      engine: { events },
    },
    entry = output.entities.entities[0],
    actor = await manager.newEntity('owned-archer', JSON.parse(files.get(entry.relativePath)!.toString('utf8')))
  actor.sourcePath = entry.relativePath
  actor.map = map
  const groundPin = (name: string, value: Uint8Array | string) => {
      const { bytes, ...ref } = put(name, value)
      return ref
    },
    entries = [{ entity: actor, role: 'source' }],
    sourceFiles = [
      sector,
      mob,
      { sourceEntry: prototype.sourceEntry, bytes: api.objects.encodeOriginalObject(prototype) },
    ],
    descriptor = {
      format: 'openarcanum-original-ground-sources',
      version: 1,
      maps: [
        {
          mapId: MAP,
          sourceDirectory: 'source/editor/mobs',
          census: groundPin(`${MAP}/OriginalGroundCensus.json`, JSON.stringify(output.groundCensus)),
          sources: sourceFiles.map((row, index) => ({
            ...groundPin(row === mob ? 'source/editor/mobs/' + GUID + '.mob' : `source/ground/${index}.bin`, row.bytes),
            sourceEntry: row.sourceEntry,
          })),
        },
      ],
    },
    sources = await api.loadOriginalGroundSources(descriptor, {
      world: () => entries,
      region: () => output.groundCensus.loadedSectorRegion,
      listFiles: async () => ['source/editor/mobs/' + GUID + '.mob'],
      readBytes: async (name: string) => files.get(name),
      readJson: async (name: string) => {
        const b = files.get(name)
        return b && JSON.parse(b.toString('utf8'))
      },
    }),
    metadata = api.captureOriginalNpcEquipmentContent({ sources, manager, map, actor }),
    root = path.resolve(__dirname, '../../..'),
    parent = path.join(root, 'local-tmp/tests')
  await fs.mkdir(parent, { recursive: true })
  const directory = await fs.mkdtemp(path.join(parent, 'source-attack-motion-')),
    prior = Reflect.get(globalThis, 'AGate'),
    gate = { getAppPath: (name = '') => (path.isAbsolute(name) ? name : path.join(directory, name)) },
    gateState = { gate, prior, active: true }
  fixtureGates.push(gateState)
  Reflect.set(globalThis, 'AGate', gate)
  const loader = new api.AssetLoader()
  manager.gameEngine.assetLoader = loader
  const { rule, rulePath } = installOwnedNpcAttackMotionAssets(files, {
      actorPath: entry.relativePath,
      family,
      initialAid: aid,
      variant,
      combatStand,
      melee,
      missingArt: missing,
    }),
    write = async () => {
      put(rulePath, JSON.stringify(rule))
      for (const [name, raw] of files) {
        const file = path.join(directory, name)
        await fs.mkdir(path.dirname(file), { recursive: true })
        await fs.writeFile(file, raw)
      }
    },
    tokens: any[] = []
  await write()
  const capture = api.captureContentIdentity(loader, { dataPath: directory }),
    reader = api.captureOriginalSourceAttackMotionContentReader(capture, loader),
    load = async (overrides: Record<string, unknown> = {}) => {
      const owner = await api.loadOriginalSourceAttackMotionContent({
        reader,
        manager,
        map,
        actor,
        sources,
        metadata,
        ...overrides,
      })
      tokens.push(owner)
      return owner
    }
  let finished = false
  const finish = () => {
    if (!finished) {
      capture.finish(MAP)
      finished = true
    }
  }
  t.after(async () => {
    for (const token of tokens) token.dispose()
    reader.dispose()
    finish()
    metadata.dispose()
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
    await fs.rm(directory, { recursive: true, force: true })
    gateState.active = false
    let restored: unknown = Reflect.get(globalThis, 'AGate')
    while (fixtureGates.length && !fixtureGates[fixtureGates.length - 1]!.active) restored = fixtureGates.pop()!.prior
    if (restored === undefined) Reflect.deleteProperty(globalThis, 'AGate')
    else Reflect.set(globalThis, 'AGate', restored)
  })
  return {
    manager,
    map,
    actor,
    sources,
    metadata,
    loader,
    capture,
    reader,
    finish,
    load,
    files,
    rule,
    put,
    write,
    directory,
    read: (owner: any, requestedAid = aid) => api.readOriginalSourceAttackMotionClip(owner, requestedAid),
  }
}
test('owned Source motion content seals five real ART suppliers six roles all palettes and native deltas', async t => {
  const f = await fixture(t),
    before = f.manager.poolStats(),
    owner = await f.load()
  assert.equal(owner.initialCurrentAid, AID)
  assert.equal(owner.sourcePath, f.actor.sourcePath)
  for (const role of f.rule.roles) {
    const clip = f.read(owner, role.requestedRawId)
    assert.equal(clip.requestedAid, role.requestedRawId)
    assert.equal(clip.motions.length, 8)
    assert.equal(clip.rawFps, role.role.endsWith('Run') ? 20 : role.role.endsWith('Walk') ? 17 : 6)
    assert.equal(Object.isFrozen(clip) && Object.isFrozen(clip.motions) && Object.isFrozen(clip.motions[0]), true)
  }
  const bow = f.read(owner, f.rule.roles[5].requestedRawId),
    run = f.read(owner, f.rule.roles[2].requestedRawId)
  assert.equal(bow.requestedFields.weapon, 8)
  assert.equal(bow.sourceEntry, run.sourceEntry)
  assert.equal(bow.resolvedResourcePath, run.resolvedResourcePath)
  assert.deepEqual(bow.motions[7][2], [9, -2])
  f.finish()
  f.reader.dispose()
  assert.equal(f.read(owner).rawFps, 6, 'sealed immutable content outlives its finished reader')
  assert.deepEqual(f.manager.poolStats(), before)
})
test('Source17092 seals its Human robe movement and default attack clips with explicit nonlooping action frames', async t => {
  const f = await fixture(t, 0, true, 17092),
    owner = await f.load()
  assert.equal(owner.profile, 'source17092-attack-motion-art-v1')
  assert.equal(owner.initialCurrentAid, 0x28501820)
  assert.equal(f.rule.version, 4)
  assert.equal(f.rule.assets.length, 7)
  assert.equal(f.rule.roles.length, 7)
  for (const role of f.rule.roles) {
    const clip = f.read(owner, role.requestedRawId)
    assert.deepEqual(
      [
        clip.requestedFields.body,
        clip.requestedFields.gender,
        clip.requestedFields.armor,
        clip.requestedFields.palette,
      ],
      [0, 1, 5, 2],
    )
    assert.equal(clip.sourceFlags, role.role.endsWith('Walk') || role.role.endsWith('Run') ? 2 : 0)
    assert.equal(clip.motions.length, 8)
    assert.equal(clip.actionFrame, clip.framesPerRotation - 1)
  }
  const initial = owner.initialCurrentAid
  assert.throws(() => f.read(owner, (initial | 8) >>> 0), /ART family/)
  assert.throws(() => f.read(owner, (initial ^ (1 << 24)) >>> 0), /body\/equipment\/palette/)
  f.finish()
  f.reader.dispose()
  assert.equal(f.read(owner).framesPerRotation, 1)
})
test('Source17092 refuses a legacy family manifest or reordered role evidence before granting clips', async t => {
  const f = await fixture(t, 0, true, 17092)
  f.rule.version = 2
  await f.write()
  await assert.rejects(f.load(), /asset rule differs/)
  const g = await fixture(t, 0, true, 17092)
  ;[g.rule.roles[0], g.rule.roles[1]] = [g.rule.roles[1], g.rule.roles[0]]
  await g.write()
  await assert.rejects(g.load(), /role\/alias differs/)
})
test('Source17092 prototype identity does not admit another byte-backed body family', async t => {
  const f = await fixture(t, 0, true, 17092, 0x29501820)
  await f.loader.loadJsonFile(f.actor.sourcePath)
  await assert.rejects(f.load(), /reviewed Human male robe family/)
  api.assertOriginalNpcEquipmentContent(f.metadata, {
    sources: f.sources,
    manager: f.manager,
    map: f.map,
    actor: f.actor,
  })
})
test('owned Source motion content rejects independently rehashed wrong PNG palette and preserves Source state', async t => {
  const f = await fixture(t),
    ref = f.rule.assets[0].files.find((row: any) => row.path.endsWith('Sprite.png')),
    raw = Buffer.from(f.files.get(ref.path)!)
  let cursor = 8,
    changed = false
  while (cursor < raw.length) {
    const length = raw.readUInt32BE(cursor),
      kind = raw.toString('ascii', cursor + 4, cursor + 8)
    if (kind === 'PLTE') {
      raw[cursor + 8 + 17 * 3] ^= 1
      raw.writeUInt32BE(crc32(raw.subarray(cursor + 4, cursor + 8 + length)), cursor + 8 + length)
      changed = true
      break
    }
    cursor += length + 12
  }
  assert.equal(changed, true)
  Object.assign(ref, f.put(ref.path, raw))
  await f.write()
  const before = f.manager.poolStats()
  await assert.rejects(f.load(), /palette\/index0 transparency differs/)
  assert.deepEqual(f.manager.poolStats(), before)
  api.assertOriginalNpcEquipmentContent(f.metadata, {
    sources: f.sources,
    manager: f.manager,
    map: f.map,
    actor: f.actor,
  })
})
test('owned Source motion content rejects rehashed atlas deltas and actor JSON that differ from their native sources', async t => {
  const f = await fixture(t),
    ref = f.rule.assets[1].files.find((row: any) => row.path.endsWith('Stage.json')),
    stage = JSON.parse(f.files.get(ref.path)!.toString('utf8')),
    first = Object.keys(stage.frames)[0]!
  stage.frames[first].delta.x++
  Object.assign(ref, f.put(ref.path, JSON.stringify(stage)))
  await f.write()
  await assert.rejects(f.load(), /geometry\/delta differs/)
  const g = await fixture(t),
    document = JSON.parse(g.files.get(g.actor.sourcePath)!.toString('utf8'))
  document.Base.location[0]++
  Object.assign(g.rule.actor, g.put(g.actor.sourcePath, JSON.stringify(document)))
  await g.write()
  await assert.rejects(g.load(), /actor bytes differ/)
})
test('owned Source motion content keeps native body palette frame and animation families bounded and immutable', async t => {
  const f = await fixture(t),
    owner = await f.load()
  for (const aid of [
    (AID & ~0x30) >>> 0,
    (AID ^ (1 << 24)) >>> 0,
    (AID | (31 << 14)) >>> 0,
    ((AID & ~(31 << 6)) | (20 << 6)) >>> 0,
  ])
    assert.throws(() => f.read(owner, aid), /body\/equipment\/palette|frame exceeds|ART family/)
  const clip = f.read(owner, f.rule.roles[1].requestedRawId)
  assert.equal(Reflect.set(clip.motions[0][0], 0, 123), false)
  assert.deepEqual(f.read(owner, f.rule.roles[1].requestedRawId).motions[0][0], [0, 0])
})
test('owned Source motion content refuses forged readers owners world inputs and retired captures without supplied getters', async t => {
  const f = await fixture(t)
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const owner of [{}, supplier]) {
    assert.throws(() => f.read(owner), /unminted/)
    assert.throws(() => api.bindOriginalSourceAttackMotionContent(owner, supplier, supplier), /unminted/)
  }
  await assert.rejects(f.load({ reader: supplier }), { code: 'UNSUPPORTED_ORIGINAL_SOURCE_ATTACK_MOTION_CONTENT' })
  assert.equal(calls, 0)
  const owner = await f.load()
  assert.throws(
    () => api.bindOriginalSourceAttackMotionContent(owner, supplier, supplier),
    /private|brand|member|receiver|Source/i,
  )
  assert.equal(calls, 0)
  f.finish()
  await assert.rejects(f.load(), /finalized|active|reader/)
})
test('owned Source motion content detects current allocation reuse and retires retained clip facades', async t => {
  const f = await fixture(t),
    owner = await f.load(),
    old = f.actor,
    id = old.id,
    document = JSON.parse(f.files.get(old.sourcePath)!.toString('utf8'))
  f.manager.removeEntity(old)
  const reused = await f.manager.newEntity(id, document)
  reused.sourcePath = old.sourcePath
  reused.map = f.map
  assert.throws(
    () => f.read(owner),
    (error: unknown) => {
      const messages: string[] = []
      const visit = (value: unknown, depth = 0) => {
        if (depth > 8 || !value || typeof value !== 'object') return
        const message = Object.getOwnPropertyDescriptor(value, 'message'),
          errors = Object.getOwnPropertyDescriptor(value, 'errors')
        if (message && Object.hasOwn(message, 'value') && typeof message.value === 'string')
          messages.push(message.value.slice(0, 1024))
        if (errors && Object.hasOwn(errors, 'value') && Array.isArray(errors.value))
          for (let i = 0; i < Math.min(errors.value.length, 8); i++) visit(errors.value[i], depth + 1)
      }
      visit(error)
      return messages.some(message => /allocation|registration|Source|reused/i.test(message))
    },
  )
  owner.dispose()
  assert.throws(() => f.read(owner), /unminted|disposed/)
})
test('owned Source motion content identity changes when verified original motion changes', async t => {
  const f = await fixture(t, 0),
    a = await f.load(),
    g = await fixture(t, 1),
    b = await g.load()
  assert.notEqual(a.identity, b.identity)
  assert.deepEqual(f.read(a, f.rule.roles[2].requestedRawId).motions[7][2], [9, -2])
  assert.deepEqual(g.read(b, g.rule.roles[2].requestedRawId).motions[7][2], [10, -2])
})
test('Source motion content factory and initial tuple readers reject forged private owners before suppliers', async t => {
  const f = await fixture(t),
    owner = await f.load()
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const server of [{}, Object.create(api.Server.prototype), supplier])
    assert.throws(
      () => api.readAuthorityOriginalSourceAttackInitialMotionContent(server, supplier, supplier),
      /private|brand|member|receiver/i,
    )
  for (const content of [{}, supplier])
    assert.throws(
      () =>
        api.assertOriginalSourceAttackMotionContentInitialBindings(
          content,
          supplier,
          supplier,
          supplier,
          supplier,
          supplier,
        ),
      /unminted/,
    )
  assert.throws(
    () =>
      api.assertOriginalSourceAttackMotionContentInitialBindings(
        owner,
        supplier,
        supplier,
        supplier,
        supplier,
        supplier,
      ),
    /initial Source owner tuple/,
  )
  assert.equal(calls, 0)
  api.assertOriginalSourceAttackMotionContentInitialBindings(owner, f.manager, f.map, f.actor, f.sources, f.metadata)
})
export type {}

test('Source planning equipment metadata keeps its genuine tuple and refuses clones and disposed content without suppliers', async t => {
  const f = await fixture(t)
  await f.load()
  f.finish()
  const tuple = { sources: f.sources, manager: f.manager, map: f.map, actor: f.actor }
  api.assertOriginalNpcEquipmentContentPlanningMetadata(f.metadata, tuple)
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw new Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw new Error('supplier')
      },
      ownKeys() {
        calls++
        throw new Error('supplier')
      },
    },
  )
  for (const owner of [{}, Object.create(f.metadata), supplier])
    assert.throws(() => api.assertOriginalNpcEquipmentContentPlanningMetadata(owner, supplier), {
      code: 'UNSUPPORTED_ORIGINAL_NPC_EQUIPMENT_CONTENT',
    })
  assert.throws(
    () => api.assertOriginalNpcEquipmentContentPlanningMetadata(f.metadata, { ...tuple, actor: supplier }),
    { code: 'UNSUPPORTED_ORIGINAL_NPC_EQUIPMENT_CONTENT' },
  )
  assert.equal(calls, 0)
  f.metadata.dispose()
  assert.throws(() => api.assertOriginalNpcEquipmentContentPlanningMetadata(f.metadata, tuple), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_EQUIPMENT_CONTENT',
  })
})
test('Source planning equipment metadata rejects real actor allocation reuse', async t => {
  const f = await fixture(t)
  await f.load()
  f.finish()
  const tuple = { sources: f.sources, manager: f.manager, map: f.map, actor: f.actor },
    raw = JSON.parse(JSON.stringify(f.metadata.actorSource.raw))
  api.assertOriginalNpcEquipmentContentPlanningMetadata(f.metadata, tuple)
  f.manager.removeEntity(f.actor)
  const reused = await f.manager.newEntity('reused-owned-archer', raw)
  reused.sourcePath = f.metadata.actorSource.sourcePath
  reused.map = f.map
  assert.equal(reused === f.actor, true, 'the actual Manager pool reuses this actor allocation')
  assert.throws(() => api.assertOriginalNpcEquipmentContentPlanningMetadata(f.metadata, tuple))
})

test('Source motion art existence ignores frame range but keeps sealed file identity and missing-role refusal', async t => {
  const f = await fixture(t),
    owner = await f.load(),
    lastFrame = (AID | (31 << 14)) >>> 0
  assert.equal(api.validateOriginalSourceAttackMotionArt(owner, lastFrame), 0)
  assert.throws(() => f.read(owner, lastFrame), /frame exceeds/)
  assert.throws(
    () => api.validateOriginalSourceAttackMotionArt(owner, ((AID & ~(31 << 6)) | (20 << 6)) >>> 0),
    /ART family/,
  )
  assert.throws(() => api.validateOriginalSourceAttackMotionArt({}, AID), /unminted/)
})

// Default combat idle is a distinct original weapon selector and can contain
// several frames even though its native Stand sourceFlags remain zero.
test('Source motion v2 admits distinct five-frame DefaultStand and preserves every palette direction and frame', async t => {
  const f = await fixture(t, 0, true),
    owner = await f.load(),
    role = f.rule.roles[6],
    clip = f.read(owner, role.requestedRawId),
    unarmed = f.read(owner)
  assert.equal(f.rule.assets.length, 6)
  assert.equal(f.rule.roles.length, 7)
  assert.equal(clip.requestedFields.weapon, 1)
  assert.equal(clip.requestedFields.animation, 0)
  assert.equal(clip.framesPerRotation, 5)
  assert.equal(clip.sourceFlags, 0)
  assert.equal(clip.resolvedResourcePath, 'Critter/Gnome/Male/Villager/None/Default/Stand')
  assert.notEqual(clip.sourceEntry, unarmed.sourceEntry)
  assert.equal(unarmed.framesPerRotation, 1)
  for (let rotation = 0; rotation < 8; rotation++)
    for (let frame = 0; frame < 5; frame++) {
      const aid = ((role.requestedRawId & ~((7 << 11) | (31 << 14))) | (rotation << 11) | (frame << 14)) >>> 0,
        actual = f.read(owner, aid)
      assert.equal(actual.requestedFields.rotation, rotation)
      assert.equal(actual.requestedFields.frame, frame)
      assert.deepEqual(actual.motions[rotation][frame], [0, 0])
    }
  assert.throws(() => f.read(owner, (role.requestedRawId | (5 << 14)) >>> 0), /frame exceeds/)
})
test('Source motion extended Stand rejects an Unarmed alias and requires the complete versioned role set', async t => {
  const f = await fixture(t, 0, true)
  f.rule.roles[6].assetKey = f.rule.roles[0].assetKey
  await f.write()
  await assert.rejects(f.load(), /requested ART role\/alias differs/)
  const g = await fixture(t, 0, true)
  g.rule.version = 1
  await g.write()
  await assert.rejects(g.load(), { code: 'UNSUPPORTED_ORIGINAL_SOURCE_ATTACK_MOTION_CONTENT' })
  const h = await fixture(t, 0, true)
  h.rule.roles.pop()
  await h.write()
  await assert.rejects(h.load(), { code: 'UNSUPPORTED_ORIGINAL_SOURCE_ATTACK_MOTION_CONTENT' })
})
test('adding verified combat Stand changes sealed content identity while retaining unarmed and bow motions', async t => {
  const f = await fixture(t),
    a = await f.load(),
    g = await fixture(t, 0, true),
    b = await g.load()
  assert.notEqual(a.identity, b.identity)
  for (let index = 0; index < 6; index++) {
    const x = f.read(a, f.rule.roles[index].requestedRawId),
      y = g.read(b, g.rule.roles[index].requestedRawId)
    assert.equal(x.sourceEntry, y.sourceEntry)
    assert.equal(x.rawFps, y.rawFps)
    assert.deepEqual(x.motions, y.motions)
  }
})

test('Source motion v5 seals complete Dagger roles with original run and throw aliases', async t => {
  const f = await fixture(t, 0, false, 17208, undefined, true),
    owner = await f.load()
  f.finish()
  assert.equal(f.rule.roles.length, 19)
  for (const row of f.rule.roles) {
    const clip = f.read(owner, row.requestedRawId)
    assert.equal(clip.requestedFields.weapon, row.requestedFields.weapon)
    assert.equal(clip.requestedFields.animation, row.requestedFields.animation)
    assert.equal(clip.sourceEntry.toLowerCase(), row.assetKey)
    assert.equal(clip.sourceFlags, [0, 14, 20, 21].includes(row.requestedFields.animation) ? 0 : 2)
  }
  const byName = (name: string) => f.rule.roles.find((row: any) => row.role === name)
  assert.equal(byName('DaggerRun').assetKey, byName('UnarmedRun').assetKey)
  assert.equal(byName('DaggerThrow').assetKey, byName('DefaultThrow').assetKey)
  assert.match(f.read(owner, byName('DaggerAttack').requestedRawId).resolvedResourcePath, /Dagger\/Attack$/)
  assert.throws(() => f.read(owner, ((AID & ~15) | 3) >>> 0), /ART family/)
})
test('Source motion v5 refuses missing or misleading Dagger role evidence', async t => {
  const f = await fixture(t, 0, false, 17208, undefined, true)
  f.rule.roles[17].assetKey = f.rule.roles[8].assetKey
  await f.write()
  await assert.rejects(f.load(), /requested ART role\/alias differs/)
  const g = await fixture(t, 0, false, 17208, undefined, true)
  g.rule.roles.pop()
  await g.write()
  await assert.rejects(g.load(), { code: 'UNSUPPORTED_ORIGINAL_SOURCE_ATTACK_MOTION_CONTENT' })
})
