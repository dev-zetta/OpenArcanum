// SPDX-License-Identifier: GPL-3.0-or-later
// Owned binary suppliers, real Manager leases and source-pinned ART atlases.
// These cases do not grant original pool, VFS, event-pointer or pixel parity.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const formats = require('@openarcanum/original-formats') as typeof import('@openarcanum/original-formats')
const { buildArtAtlases } =
  require('../../asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../asset-converter/lib/src/art/ArtAtlas.cjs')
const MAP = 'Owned light world',
  OTHER = 'Other light world',
  AID = 0x90000000
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as Lights} from './server/authority/AuthorityObjectLights';
    export * from './server/authority/OriginalObjectLightContent';
    export {default as Manager} from './shared/entity/Manager';
    export {default as RenderState} from './server/authority/AuthorityRenderState';
    export {executeOriginalPositionRefresh} from './server/authority/OriginalPositionRefresh';
    export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope';
    export {readLightProjection} from './shared/render/LightProjection';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-authority-object-lights.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename
  compiled.paths = module.paths
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})

test('full refresh light synchronization and final ENTRY overwrite share one current147 owner, including the next light operation', async t => {
  const f = await world(t),
    canonical = f.service.renderState,
    handle = { low: 10, high: 0 },
    zero = { low: 0, high: 0 },
    seen: number[] = []
  canonical.write(f.entity, 0x06000011)
  const host: any = {
    assertCurrent() {
      canonical.read(f.entity)
    },
    readFlags: () => 0,
    readRenderFlags: () => canonical.read(f.entity),
    readLocation: () => ({ low: f.entity.base.location.y, high: f.entity.base.location.x }),
    readTypeId: () => 14,
    mode0RenderWriteSuppressed: () => false,
    editor: () => false,
    sinkable: () => false,
    setWading() {},
    clearWading() {},
    writeFlags() {},
    isLocalPc: () => false,
    townmap() {},
    roof() {},
    wall() {},
    camera() {},
    jump() {},
    tileUse() {},
    selected: () => zero,
    localPc: () => zero,
    selectedRefresh() {},
    sectorNotification() {},
    synchronizeLights() {
      const tx = f.service.prepareRefresh(f.entity)
      tx.apply()
      tx.publish()
      tx.discard()
      seen.push(canonical.read(f.entity))
    },
    writeRenderFlags(_h: any, word: number) {
      canonical.write(f.entity, word)
    },
    invalidate() {
      seen.push(canonical.read(f.entity))
    },
  }
  api.executeOriginalPositionRefresh(handle, 2, host)
  assert.deepEqual(seen, [0x86000011, 0x11])
  assert.equal(
    f.service.snapshot().owners[0].state.renderFlags,
    0x11,
    'checkpoint derives current word after final overwrite',
  )
  const next = f.service.prepareRefresh(f.entity)
  next.apply()
  assert.equal(
    canonical.read(f.entity),
    0x80000011,
    'next synchronization starts from canonical word, not stale reducer capture',
  )
  assert.equal(f.service.snapshot().owners[0].state.renderFlags, 0x80000011)
  next.rollback()
  next.discard()
  assert.equal(canonical.read(f.entity), 0x11)
})

test('light checkpoint restore and rollback include the canonical word rather than a stale reducer copy', async t => {
  const f = await world(t),
    canonical = f.service.renderState
  canonical.write(f.entity, 0x12345678)
  const saved = f.service.snapshot()
  canonical.write(f.entity, 0xabcdef01)
  const restore = f.service.prepareRestore(saved)
  restore.preflight()
  restore.apply()
  assert.equal(canonical.read(f.entity), 0x12345678)
  assert.equal(f.service.snapshot().owners[0].state.renderFlags, 0x12345678)
  restore.preflightRollback()
  restore.rollback()
  restore.discard()
  assert.equal(canonical.read(f.entity), 0xabcdef01)
  assert.equal(f.service.snapshot().owners[0].state.renderFlags, 0xabcdef01)
})

test('a shared canonical restore uses one minted word participant and enforces installation before light state', async t => {
  const f = await world(t),
    canonical = f.service.renderState
  canonical.write(f.entity, 0x10203040)
  const lightSave = f.service.snapshot(),
    wordSave = canonical.snapshot()
  canonical.write(f.entity, 0x50607080)
  const words = canonical.prepareRestore(wordSave, [{ actor: f.entity, key: canonical.key(f.entity), initialWord: 0 }])
  assert.throws(() => f.service.prepareRestore(lightSave, { renderState: { ...words } }), /unminted|superseded/)
  const lights = f.service.prepareRestore(lightSave, { renderState: words })
  words.preflight()
  lights.preflight()
  assert.throws(() => lights.apply(), /canonical render restore must install/)
  words.apply()
  lights.apply()
  assert.equal(canonical.read(f.entity), 0x10203040)
  lights.preflightRollback()
  words.preflightRollback()
  lights.rollback()
  words.rollback()
  lights.discard()
  words.discard()
  assert.equal(canonical.read(f.entity), 0x50607080)
  assert.equal(f.service.snapshot().owners[0].state.renderFlags, 0x50607080)
})

test('a later independent canonical write rejects a stale light participant without overwriting that committed word', async t => {
  const f = await world(t),
    canonical = f.service.renderState
  canonical.write(f.entity, 0x11)
  const before = f.service.snapshot(),
    pending = f.service.prepareRefresh(f.entity)
  pending.preflight()
  canonical.write(f.entity, 0x45)
  assert.throws(() => pending.apply(), /expired|superseded/)
  pending.rollback()
  pending.discard()
  assert.equal(canonical.read(f.entity), 0x45)
  assert.equal(f.service.snapshot().owners[0].state.renderFlags, 0x45)
  assert.equal(f.service.snapshot().owners[0].state.nextGeneration, before.owners[0].state.nextGeneration)
})
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
function id(tag: number, identity = 0) {
  const bytes = Buffer.alloc(24)
  bytes.writeInt16LE(tag)
  bytes.writeUInt32LE(identity, 8)
  return formats.decodeOriginalObjectId(bytes)
}
function dense(values: readonly number[]) {
  return {
    kind: 'sparse-array',
    elementSize: 4,
    serializedBitsetId: 7,
    mask: [15],
    entries: values.map((value, slot) => {
      const bytes = Buffer.alloc(4)
      bytes.writeUInt32LE(value >>> 0)
      return { slot, bytes: bytes.toString('hex'), value: bytes.toString('hex') }
    }),
  }
}
function raw(type: string, prototype: number, fields: Record<string, unknown>, storage: 'prototype' | 'mobile') {
  const schema = formats.ORIGINAL_OBJECT_SCHEMAS.find(row => row.name === type)!,
    values: Record<string, unknown> = {},
    sections: any[] = []
  for (const section of schema.sections) {
    const mask = Array(Math.ceil(section.fields.length / 32)).fill(0)
    for (const [bit, field] of section.fields.entries())
      if (storage === 'prototype' || Object.hasOwn(fields, field.name)) {
        values[field.name] = Object.hasOwn(fields, field.name) ? fields[field.name] : field.storage === 'i' ? 0 : null
        mask[bit >>> 5] = (mask[bit >>> 5] | (1 << (bit & 31))) >>> 0
      }
    sections.push({ name: section.name, mask, source: { offset: 0, length: 0 } })
  }
  const document: any = {
    format: 'openarcanum-original-object',
    version: 119,
    storage,
    sourceEntry: `owned/${prototype}.${storage === 'prototype' ? 'pro' : 'mob'}`,
    sourceSha256: '',
    source: { offset: 0, length: 0 },
    prototype,
    type,
    typeId: schema.typeId,
    prototypeId: storage === 'prototype' ? id(-1) : id(1, prototype),
    serializedId: storage === 'prototype' ? id(1, prototype) : id(2, prototype),
    fieldCount: storage === 'prototype' ? null : Object.keys(values).length,
    sections,
    fields: values,
    fieldSpans: {},
  }
  const bytes = formats.encodeOriginalObject(document),
    record = formats.parseOriginalObject(bytes, { storage, sourceEntry: document.sourceEntry })
  return { bytes, record }
}
function sourceFixture(
  settings: {
    flags?: number
    color?: number
    aid?: number
    staticFlags?: number
    fps?: number
    overlay?: boolean
    nullOverlay?: boolean
    blockEmpty?: boolean
  } = {},
) {
  const files = new Map<string, Buffer>()
  const put = (name: string, value: unknown) => {
    const bytes = value instanceof Uint8Array ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    files.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const slots = {
    LIGHT_AID: (settings.aid ?? AID) | 0,
    LIGHT_FLAGS: settings.flags ?? 0,
    LIGHT_COLOR: settings.color ?? 0x112233,
    OVERLAY_LIGHT_AID: settings.nullOverlay
      ? null
      : dense([settings.overlay ? AID : 0xffffffff, 0xffffffff, 0xffffffff, 0xffffffff]),
    OVERLAY_LIGHT_FLAGS: dense([
      settings.overlay ? 2 : settings.blockEmpty ? 0x20 : 0,
      ...(settings.blockEmpty ? [0x20, 0x20, 0x20] : [0, 0, 0]),
    ]),
    OVERLAY_LIGHT_COLOR: dense([settings.overlay ? 0x332211 : 0, 0, 0, 0]),
  }
  const pro = raw('Generic', 15095, slots, 'prototype'),
    mob = raw('Generic', 15095, { LOCATION: { kind: 'int64', low: 13, high: 7 } }, 'mobile')
  const template = raw('Generic', 15096, slots, 'prototype'),
    serialized = mob.record.serializedId
  if (serialized.kind !== 'guid') throw new Error('Owned fixture requires a GUID')
  const sourcePath = 'Owned/Sector/0/0/Generic/' + serialized.id + '.json'
  const current = { type: 'Item', stage: 'NorthEast', resource: 'owned.ART' }
  const prototype = (prototype: number, type = 'Generic') => ({
    Base: { prototype, type, flags: [], location: [0, 0], offset: [0, 0] },
    ...(type === 'Pc' ? { Critter: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0 } } : {}),
    Visual: { classes: { current } },
  })
  const converted = { Base: { prototype: 15095, location: [7, 13], offset: [0, 0] }, Visual: { classes: { current } } }
  const proJson = prototype(15095),
    templateJson = prototype(15096),
    pcJson = prototype(900001, 'Pc')
  const descriptor: any = {
    format: 'openarcanum-original-object-lights',
    version: 1,
    profile: 'native-object-light-fields-v1',
    prototypes: [
      {
        source: { ...put('source/15095.pro', pro.bytes), sourceEntry: pro.record.sourceEntry },
        converted: put('Prototypes/Generic/15095.json', proJson),
      },
      {
        source: { ...put('source/15096.pro', template.bytes), sourceEntry: template.record.sourceEntry },
        converted: put('Prototypes/Generic/15096.json', templateJson),
      },
    ],
    sectors: [],
    owners: [
      {
        mapId: MAP,
        sourcePath,
        kind: 'source',
        source: {
          kind: 'mobile',
          file: { ...put('source/owner.mob', mob.bytes), sourceEntry: mob.record.sourceEntry },
        },
        converted: put(sourcePath, converted),
      },
      {
        mapId: MAP,
        sourcePath: 'Templates/light-item.json',
        kind: 'template',
        source: { kind: 'prototype', prototypeId: 15096 },
        converted: put('Templates/light-item.json', templateJson),
      },
    ],
    art: null,
  }
  const art = Buffer.alloc(132 + 1024 + 56 + 4)
  art.writeUInt32LE(1, 0)
  art.writeInt32LE(settings.fps ?? 10, 4)
  art.writeUInt32LE(8, 8)
  art.writeUInt32LE(1, 12)
  art.writeInt32LE(2, 32)
  art.writeUInt32LE(0xffffff, 136)
  for (let frame = 0; frame < 2; frame++) {
    const at = 132 + 1024 + frame * 28
    art.writeUInt32LE(2, at)
    art.writeUInt32LE(1, at + 4)
    art.writeUInt32LE(2, at + 8)
    art.writeInt32LE(1, at + 12)
    art.writeInt32LE(0, at + 16)
    art.writeInt32LE(frame ? 3 : 1, at + 20)
    art.writeInt32LE(frame ? -2 : -1, at + 24)
  }
  art.set([1, 0, 1, 0], art.length - 4)
  const sourceEntry = 'art/light/owned-light.art',
    resourcePath = 'Original/light/owned-light',
    built = buildArtAtlases(art, sourceEntry, resourcePath),
    sheet = built.sheets[0]!,
    prefix = 'Gfx/2D/' + resourcePath
  descriptor.art = {
    lightNames: { ...put('source/light.mes', Buffer.from('{0}{owned-light}\r\n')), sourceEntry: 'art/light/light.mes' },
    records: [
      {
        source: { ...put('source/owned-light.art', art), sourceEntry },
        resourcePath,
        meta: put(prefix + '/Meta.json', built.meta),
        stages: [
          {
            rotation: 0,
            stage: put(prefix + '/0/North/Stage.json', sheet.stage),
            texture: put(prefix + '/0/North/Sprite.png', sheet.png),
          },
        ],
      },
    ],
  }
  if (settings.staticFlags !== undefined) {
    const light = Buffer.alloc(48)
    light.writeUInt32LE(20, 8)
    light.writeUInt32LE(10, 12)
    light.writeUInt32LE(settings.staticFlags, 24)
    light.writeUInt32LE(AID, 28)
    light[32] = 0x44
    light[33] = 0x66
    light[34] = 0x55
    const count = Buffer.alloc(4)
    count.writeUInt32LE(1)
    const tail = Buffer.alloc(12)
    tail.writeUInt32LE(1)
    tail.writeUInt32LE(0xaa0000, 4)
    const bytes = Buffer.concat([count, light, Buffer.alloc(16384), tail])
    descriptor.sectors.push({ mapId: MAP, source: { ...put('source/0.sec', bytes), sourceEntry: 'maps/Owned/0.sec' } })
  }
  return {
    files,
    put,
    descriptor,
    sourcePath,
    converted,
    proJson,
    templateJson,
    pcJson,
    reader: {
      async readBytes(name: string) {
        const bytes = files.get(name)
        return bytes && Buffer.from(bytes)
      },
    },
  }
}
async function world(t: import('node:test').TestContext, settings: Parameters<typeof sourceFixture>[0] = {}) {
  const source = sourceFixture(settings),
    content = await api.loadOriginalObjectLightContent(source.descriptor, source.reader)
  const documents = new Map([
    ['pc.json', source.pcJson],
    ['pro.json', source.proJson],
    ['template.json', source.templateJson],
  ])
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(name: string) {
          return documents.get(name)
        },
      },
    })
  await manager.loadPrototype('900001', 'pc.json')
  await manager.loadPrototype('15095', 'pro.json')
  await manager.loadPrototype('15096', 'template.json')
  const map: any = { id: MAP, width: 2, height: 2, entityManager: manager, engine: { events }, world: { events } },
    other: any = { id: OTHER, width: 2, height: 2, entityManager: manager, engine: { events }, world: { events } }
  const maps = new Map([
    [MAP, map],
    [OTHER, other],
  ])
  api.bindAuthorityWorld(maps, map)
  const player = await manager.newEntity('pc', { Base: { prototype: 900001, location: [0, 0] } })
  player.sourcePath = 'player.json'
  player.map = map
  const entity = await manager.newEntity('source-owner', source.converted)
  entity.sourcePath = source.sourcePath
  entity.map = map
  let service: any
  t.after(() => {
    service?.dispose()
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
  })
  service = new api.Lights({ content, manager, maps, player })
  const frame = () => service.projection(MAP, { epoch: 1, revision: 1 })
  return {
    source,
    content,
    documents,
    events,
    manager,
    map,
    other,
    maps,
    player,
    entity,
    service,
    frame,
    move(
      actor: any,
      location: readonly [number, number],
      destination = map,
      offset: readonly [number, number] = [0, 0],
    ) {
      actor.base.location.set([...location])
      actor.base.offset.set([...offset])
      actor.map = destination
    },
  }
}
function first(state: any) {
  return state.owners[0].state.nodes[0]
}

test('source-bound initialization preserves baseline fields and publishes opaque, hash-bound ordered emitters', async t => {
  const f = await world(t, { overlay: true, staticFlags: 2 }),
    snapshot = f.service.snapshot(),
    frame = f.frame()
  assert.equal(snapshot.owners.length, 1)
  assert.equal(snapshot.statics.length, 1)
  assert.equal(frame.emitters.length, 3)
  api.readLightProjection(frame)
  assert.equal(
    frame.emitters.every((row: any) => /^light-[0-9a-z]+$/.test(row.id)),
    true,
  )
  assert.equal(JSON.stringify(frame).includes(f.source.sourcePath), false)
  assert.equal(JSON.stringify(frame).includes('source-owner'), false)
  assert.deepEqual(
    frame.emitters.map((row: any) => row.dark),
    [true, true, false],
  )
  assert.deepEqual(frame.emitters[0].rgb, [0x44, 0x55, 0x66])
  assert.deepEqual(frame.emitters[0].location, [10, 20])
  assert.equal(
    frame.resources.every((row: any) =>
      ['sourceHash', 'metaHash', 'stageHash', 'atlasHash'].every(key => /^[0-9a-f]{64}$/.test(row[key])),
    ),
    true,
  )
  assert.equal(Object.isFrozen(snapshot.aliases[0]), true)
  assert.equal(Object.isFrozen(first(snapshot).offset), true)
  assert.deepEqual([...f.entity.base.flags], [])
  assert.equal(f.entity.base.location.x, 7)
  assert.equal(f.entity.visual.getCurrent().type, 'Item')
  assert.equal(snapshot.timers.length, 3)
})
test('clock2 animation uses source new-frame motion, independent poses, capped elapsed and pause rebasing', async t => {
  const f = await world(t),
    original = f.service.snapshot(),
    originalBytes = Buffer.from(f.source.files.get('source/owned-light.art')!)
  assert.equal(f.service.advanceServerClock(0), false)
  f.service.advanceServerClock(10)
  assert.equal(first(f.service.snapshot()).aid, AID)
  assert.equal(f.service.snapshot().clockMs, 80)
  f.service.advanceServerClock(20)
  assert.equal(first(f.service.snapshot()).aid, AID + 0x1000)
  assert.deepEqual(first(f.service.snapshot()).offset, [3, -2])
  assert.deepEqual([f.entity.base.location.x, f.entity.base.location.y], [7, 13])
  assert.deepEqual([f.entity.base.offset.x, f.entity.base.offset.y], [0, 0])
  f.service.advance(40)
  assert.equal(first(f.service.snapshot()).aid, AID)
  assert.deepEqual(first(f.service.snapshot()).offset, [4, -3])
  f.service.advance(400, { paused: true })
  assert.equal(f.service.snapshot().clockMs, 320)
  f.service.advance(410)
  assert.equal(f.service.snapshot().clockMs, 400)
  f.service.advance(10000)
  assert.equal(f.service.snapshot().clockMs, 2400)
  assert.deepEqual(f.source.files.get('source/owned-light.art'), originalBytes)
  assert.equal(first(original).aid, AID)
  assert.equal(f.service.snapshot().owners[0].state.fields[0].aid, first(f.service.snapshot()).aid)
})
test('Off gates presentation without stopping timers and clearing Animating alone does not cancel native19', async t => {
  const f = await world(t),
    off = f.service.prepareOwnerFlags(f.entity, 1, true)
  off.preflight()
  off.apply()
  assert.equal(f.frame().emitters[0].enabled, false)
  assert.equal(f.service.snapshot().timers.length, 1)
  f.service.advance(0)
  f.service.advance(20)
  assert.equal(first(f.service.snapshot()).aid, AID + 0x1000)
  const clear = f.service.prepareOwnerFlags(f.entity, 4, false)
  clear.apply()
  assert.equal(first(f.service.snapshot()).flags & 4, 0)
  assert.equal(f.service.snapshot().timers.length, 1)
  f.service.advance(40)
  assert.equal(first(f.service.snapshot()).aid, AID)
  const on = f.service.prepareOwnerFlags(f.entity, 1, false)
  on.apply()
  assert.equal(f.frame().emitters[0].enabled, true)
})
test('one atomic party batch supports flags and two placements, preserves independent node pose and reverses exactly', async t => {
  const f = await world(t),
    born = await f.manager.newEntity('published-template', { Base: { prototype: 15096, location: [8, 13] } })
  born.sourcePath = 'birth/published.json'
  born.map = f.map
  const bind = f.service.prepareBind(born, 'Templates/light-item.json')
  bind.apply()
  const before = f.service.snapshot(),
    move = f.service.prepareChanges({
      flags: [{ actor: f.entity, flags: 1, set: true }],
      moves: [
        { actor: f.entity, mapId: MAP, location: [67, 13] },
        { actor: born, mapId: MAP, location: [68, 13] },
      ],
    })
  move.preflight()
  assert.throws(() => move.apply(), /physical owner placement/)
  f.move(f.entity, [67, 13])
  f.move(born, [68, 13])
  move.apply()
  assert.deepEqual(
    f.service.snapshot().owners.map((row: any) => row.state.nodes[0].location),
    [
      [67, 13],
      [68, 13],
    ],
  )
  assert.equal(first(f.service.snapshot()).flags & 1, 1)
  move.preflightRollback()
  move.rollback()
  assert.equal(f.service.snapshot() === before, true, 'exact logical baseline restored')
  f.move(f.entity, [7, 13])
  f.move(born, [8, 13])
  assert.equal(f.frame().emitters.length, 2)
})
test('same-sector unlink and prepend order survives flag changes without inferring removal', async t => {
  const f = await world(t, { overlay: true }),
    before = f.frame().emitters.map((row: any) => row.id)
  const flags = f.service.prepareOwnerFlags(f.entity, 1, true)
  flags.apply()
  assert.deepEqual(
    f.frame().emitters.map((row: any) => row.id),
    before,
  )
  const move = f.service.prepareMove(f.entity, MAP, [8, 13])
  move.preflight()
  f.move(f.entity, [8, 13])
  move.apply()
  assert.deepEqual(
    f.frame().emitters.map((row: any) => row.id),
    before,
  )
  assert.equal(
    f.frame().emitters.every((row: any) => row.enabled === false),
    true,
  )
  assert.equal(f.service.snapshot().lists[0].nodes.length, 2)
})
test('ambient follower colors cache the latest RGB and clear retains it without rewriting source envelopes', async t => {
  const f = await world(t, { flags: 8 }),
    original = JSON.stringify(f.content.owner(f.source.sourcePath).envelope)
  const change = f.service.prepareAmbient({ indoor: 0x123456, outdoor: 0x654321 })
  change.apply()
  assert.equal(first(f.service.snapshot()).color, 0x123456)
  const clear = f.service.prepareOwnerFlags(f.entity, 8, false)
  clear.apply()
  const next = f.service.prepareAmbient({ indoor: 0xabcdef, outdoor: 0xfedcba })
  next.apply()
  assert.equal(first(f.service.snapshot()).color, 0x123456)
  assert.equal(JSON.stringify(f.content.owner(f.source.sourcePath).envelope), original)
})
test('literal zero overlay nodes are retained and only zero contribution may omit their unresolved ART', async t => {
  await assert.rejects(world(t, { nullOverlay: true }), /unresolved/)
  const f = await world(t, { nullOverlay: true, blockEmpty: true }),
    snapshot = f.service.snapshot()
  assert.deepEqual(
    snapshot.owners[0].state.nodes.slice(1).map((row: any) => row.aid),
    [0, 0, 0, 0],
  )
  assert.equal(f.frame().emitters.length, 1)
  assert.throws(() => f.service.prepareOwnerFlags(f.entity, 8, true), /unresolved|ART|material/)
  assert.equal(f.service.snapshot() === snapshot, true, 'unresolved contribution never commits')
  assert.equal(snapshot.timers.length, 1, 'blocked zero ART has no animation side effects')
})
test('release removes timers and registrations, preserves physical writeback, then uses fresh opaque generations', async t => {
  const f = await world(t),
    before = f.service.snapshot(),
    publicId = f.frame().emitters[0].id
  const release = f.service.prepareRelease(f.entity)
  release.apply()
  assert.equal(f.service.snapshot().timers.length, 0)
  assert.equal(f.frame().emitters.length, 0)
  const refresh = f.service.prepareRefresh(f.entity)
  refresh.apply()
  assert.equal(f.frame().emitters[0].id === publicId, false, 'recreated emitter has a fresh incarnation')
  refresh.rollback()
  assert.throws(
    () => release.preflightRollback(),
    /expired|superseded/,
    'older participant cannot revive after a newer mutation epoch',
  )
  refresh.discard()
  release.discard()
  assert.equal(f.frame().emitters.length, 0)
  const recreate = f.service.prepareRefresh(f.entity)
  recreate.apply()
  recreate.publish()
  recreate.discard()
  const baseline = f.service.snapshot(),
    newPublicId = f.frame().emitters[0].id
  assert.equal(newPublicId === publicId, false)
  assert.equal(first(baseline).aid, first(before).aid)
  const independentRelease = f.service.prepareRelease(f.entity)
  independentRelease.apply()
  assert.equal(f.frame().emitters.length, 0)
  independentRelease.preflightRollback()
  independentRelease.rollback()
  independentRelease.discard()
  assert.equal(f.service.snapshot() === baseline, true)
  assert.equal(f.frame().emitters[0].id, newPublicId)
})
test('same and fresh world restores preserve exact timer/list/alias state and reject tampered suppliers', async t => {
  const f = await world(t, { overlay: true, staticFlags: 2 })
  f.service.advance(0)
  f.service.advance(20)
  const saved = f.service.snapshot(),
    savedText = JSON.stringify(saved),
    restore = f.service.prepareRestore(structuredClone(saved))
  restore.preflight()
  restore.apply()
  assert.equal(JSON.stringify(f.service.snapshot()), savedText)
  assert.equal(f.service.advance(100000), false, 'restored clock establishes a new real timestamp baseline')
  restore.rollback()
  assert.equal(f.service.snapshot() === saved, true)
  const fresh = await world(t, { overlay: true, staticFlags: 2 }),
    freshRestore = fresh.service.prepareRestore(structuredClone(saved))
  freshRestore.apply()
  assert.equal(JSON.stringify(fresh.service.snapshot()), savedText)
  for (const mutate of [
    (value: any) => {
      value.identity = '0'.repeat(64)
    },
    (value: any) => {
      value.owners.pop()
    },
    (value: any) => {
      value.statics[0].sourceEntry = 'forged'
    },
    (value: any) => {
      value.aliases[0].alias = value.aliases[1].alias
    },
    (value: any) => {
      value.timers[0].intervalMs++
    },
    (value: any) => {
      value.lists[0].nodes.push(value.lists[0].nodes[0])
    },
  ]) {
    const bad = structuredClone(saved)
    mutate(bad)
    assert.throws(() => f.service.prepareRestore(bad), /checkpoint/)
  }
})
test('a staged birth binds only after its exact Manager registry installs and rollback releases the light capability', async t => {
  const f = await world(t),
    allocation = f.manager.stageEntity('pending-template', { Base: { prototype: 15096, location: [9, 13] } })
  const born = allocation.entity
  born.sourcePath = 'birth/pending.json'
  const registration = f.manager.prepareStagedEntities([allocation]),
    binding = f.service.prepareBirth(born, 'Templates/light-item.json', registration, { mapId: MAP, location: [9, 13] })
  binding.preflight()
  assert.throws(() => binding.apply(), /registration must install/)
  registration.apply()
  born.map = f.map
  binding.apply()
  assert.equal(f.frame().emitters.length, 2)
  assert.equal(
    f.service.snapshot().owners.some((row: any) => row.sourcePath === born.sourcePath),
    true,
  )
  binding.preflightRollback()
  binding.rollback()
  registration.rollback()
  assert.equal(f.frame().emitters.length, 1)
  allocation.dispose()
})
test('checkpoint placements bind exact actors and final maps while preserving independently animated light offsets', async t => {
  const f = await world(t),
    original = f.service.snapshot(),
    move = f.service.prepareMove(f.entity, OTHER, [12, 14])
  move.preflight()
  f.move(f.entity, [12, 14], f.other)
  move.apply()
  f.service.advance(0)
  f.service.advance(20)
  const saved = f.service.snapshot(),
    savedOffset = [...first(saved).offset]
  const rewind = f.service.prepareRestore(original, {
    placements: [{ actor: f.entity, mapId: MAP, location: [7, 13] }],
  })
  rewind.preflight()
  assert.throws(() => rewind.apply(), /physical owner/)
  f.move(f.entity, [7, 13])
  rewind.apply()
  const rewound = f.service.snapshot()
  assert.throws(() => f.service.prepareRestore(saved), /source binding/)
  assert.throws(() => f.service.prepareRestore(saved, { placements: [] }), /exact bound owner/)
  const restore = f.service.prepareRestore(saved, {
    placements: [{ actor: f.entity, mapId: OTHER, location: [12, 14] }],
  })
  restore.preflight()
  f.move(f.entity, [12, 14], f.other)
  restore.apply()
  assert.deepEqual(first(f.service.snapshot()).offset, savedOffset)
  assert.deepEqual([f.entity.base.offset.x, f.entity.base.offset.y], [0, 0])
  restore.preflightRollback()
  restore.rollback()
  f.move(f.entity, [7, 13])
  assert.equal(f.service.snapshot() === rewound, true, 'restore rollback returns to exact prior light baseline')
})
test('pending changes reject retired pooled allocations, canonical prototype replacement and foreign worlds', async t => {
  const f = await world(t),
    tx = f.service.prepareOwnerFlags(f.entity, 1, true),
    originalPrototype = f.manager.prototypes.get('15095')
  f.manager.prototypes.set('15095', f.manager.prototypes.get('15096'))
  assert.throws(() => tx.apply(), /superseded/)
  f.manager.prototypes.set('15095', originalPrototype)
  const foreign = await world(t)
  assert.throws(() => f.service.prepareMove(foreign.entity, MAP, [8, 13]), /binding|allocation/)
  const old = f.entity,
    oldId = old.id,
    oldPath = old.sourcePath
  f.manager.removeEntity(old)
  const replacement = await f.manager.newEntity(oldId, f.source.converted)
  replacement.sourcePath = oldPath
  replacement.map = f.map
  assert.equal(replacement === old, true, 'fixture witnesses actual pool reuse')
  assert.throws(() => tx.apply(), /superseded/)
  assert.throws(() => f.service.snapshot(), /superseded/)
})
test('world teardown revokes retained service and participant handles without disposing shared source content', async t => {
  const f = await world(t),
    tx = f.service.prepareOwnerFlags(f.entity, 1, true),
    content = f.content
  f.service.dispose()
  f.service.dispose()
  assert.throws(() => tx.apply(), /disposed/)
  assert.throws(() => f.service.snapshot(), /disposed/)
  assert.equal(content.art(AID).numFrames, 2)
  assert.equal(f.manager.entities.get(f.entity.id) === f.entity, true)
})

test('participant retirement clears privately retained candidates after publication supersession and teardown', async t => {
  const f = await world(t),
    published = f.service.prepareOwnerFlags(f.entity, 1, true)
  assert.equal(f.service.diagnostics().pendingParticipants, 1)
  published.apply()
  published.publish()
  assert.equal(f.service.diagnostics().pendingParticipants, 0)
  published.discard()
  assert.throws(() => published.rollback(), /expired/)
  const old = f.service.prepareOwnerFlags(f.entity, 1, false)
  old.apply()
  const next = f.service.prepareOwnerFlags(f.entity, 2, true)
  next.apply()
  assert.equal(f.service.diagnostics().pendingParticipants, 1, 'superseded applied candidate is released')
  assert.throws(() => old.preflightRollback(), /expired/)
  old.discard()
  const pending = f.service.prepareAmbient({ indoor: 0x112233, outdoor: 0x445566 })
  assert.equal(f.service.diagnostics().pendingParticipants, 2)
  f.service.dispose()
  assert.deepEqual(f.service.diagnostics(), { disposed: true, pendingParticipants: 0 })
  assert.throws(() => pending.apply(), /disposed|superseded/)
  pending.discard()
  next.discard()
})

test('ambient metadata is immutable and current through genuine color and cross-map apply rollback publication animation and disposal', async t => {
  const f = await world(t),
    initial = f.service.readAmbient(),
    origin = [f.entity.base.location.x, f.entity.base.location.y] as const,
    offset = [f.entity.base.offset.x, f.entity.base.offset.y] as const,
    initialRevision = f.service.readProjectionRevision()
  assert.equal(Object.isFrozen(initial), true)
  assert.deepEqual(initial, { indoor: 0xffffff, outdoor: 0xffffff })
  assert.equal(Reflect.set(initial, 'indoor', 0), false)
  assert.equal(initial.indoor, 0xffffff)
  const colors = f.service.prepareAmbient({ indoor: 0x123456, outdoor: 0x654321 })
  assert.equal(f.service.readAmbient() === initial, true)
  assert.equal(f.service.readProjectionRevision(), initialRevision)
  colors.preflight()
  colors.apply()
  const installed = f.service.readAmbient(),
    installedRevision = f.service.readProjectionRevision()
  assert.deepEqual(installed, { indoor: 0x123456, outdoor: 0x654321 })
  assert.equal(Object.isFrozen(installed), true)
  assert.equal(installedRevision > initialRevision, true)
  assert.deepEqual(initial, { indoor: 0xffffff, outdoor: 0xffffff })
  colors.preflightRollback()
  colors.rollback()
  colors.discard()
  assert.equal(f.service.readAmbient() === initial, true)
  assert.equal(
    f.service.readProjectionRevision() > installedRevision,
    true,
    'rewind invalidates an earlier projection context',
  )
  const next = f.service.prepareAmbient({ indoor: 0xabcdef, outdoor: 0xfedcba })
  next.preflight()
  next.apply()
  next.publish()
  next.discard()
  const committed = f.service.readAmbient(),
    committedRevision = f.service.readProjectionRevision()
  assert.deepEqual(committed, { indoor: 0xabcdef, outdoor: 0xfedcba })
  const move = f.service.prepareMove(f.entity, OTHER, [12, 14])
  move.preflight()
  f.move(f.entity, [12, 14], f.other)
  move.apply()
  assert.equal(
    f.service.readAmbient() === committed,
    true,
    'a committed node-map change must not choose or cache another ambient pair',
  )
  const movedRevision = f.service.readProjectionRevision()
  assert.equal(movedRevision > committedRevision, true)
  move.preflightRollback()
  move.rollback()
  f.move(f.entity, origin, f.map, offset)
  move.discard()
  const rewoundRevision = f.service.readProjectionRevision()
  assert.equal(rewoundRevision > movedRevision, true)
  assert.equal(f.service.readAmbient() === committed, true)
  f.service.advance(0)
  assert.equal(f.service.readProjectionRevision(), rewoundRevision)
  f.service.advance(20)
  assert.equal(
    f.service.readProjectionRevision() > rewoundRevision,
    true,
    'actual clock/frame installation invalidates projection context',
  )
  assert.equal(f.service.readAmbient() === committed, true)
  f.maps.set(MAP, f.other)
  try {
    assert.throws(() => f.service.readAmbient(), /world|map registry/)
    assert.throws(() => f.service.readProjectionRevision(), /world|map registry/)
  } finally {
    f.maps.set(MAP, f.map)
  }
  f.service.dispose()
  assert.throws(() => f.service.readAmbient(), /disposed/)
  assert.throws(() => f.service.readProjectionRevision(), /disposed/)
  assert.deepEqual(
    committed,
    { indoor: 0xabcdef, outdoor: 0xfedcba },
    'retained pair remains detached immutable data after owner disposal',
  )
})

test('native point light samples actual source masks tint and color keys without changing light state', async t => {
  const f = await world(t),
    g = { mode: 'isometric', origin: { x: 0n, y: 0n }, limits: { x: 128n, y: 128n }, zoom: 0 },
    ambient = f.service.prepareAmbient({ indoor: 0x102030, outdoor: 0 })
  ambient.apply()
  const before = f.service.diagnosticStateFingerprint(),
    read = () => f.service.readPointLight(MAP, { low: 13, high: 7 }, [-1, 0], g, 1),
    first = read()
  assert.equal(first.rgb, 0x112233)
  assert.equal(first.sampled, 1)
  assert.equal(first.sectors, 1)
  const transparent = f.service.readPointLight(MAP, { low: 13, high: 7 }, [0, 0], g, 1)
  assert.equal(transparent.rgb, 0)
  assert.equal(transparent.sampled, 0)
  assert.equal(f.service.readPointLight(MAP, { low: 13, high: 7 }, [-1, 0], g, 0).rgb, 0x214263)
  assert.equal(f.service.diagnosticStateFingerprint(), before)
  assert.deepEqual(read(), first)
})
test('native point light uses ordered Dark saturation and refuses foreign draft fake owner and disposed service', async t => {
  const f = await world(t, { flags: 2 }),
    g = { mode: 'isometric', origin: { x: 0n, y: 0n }, limits: { x: 128n, y: 128n }, zoom: 0 },
    a = f.service.prepareAmbient({ indoor: 0x101010, outdoor: 0x101010 })
  a.apply()
  const args = [MAP, { low: 13, high: 7 }, [-1, 0], g, 1]
  assert.equal(f.service.readPointLight(...args).rgb, 0)
  let calls = 0
  const fake = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('foreign getter')
      },
      getOwnPropertyDescriptor() {
        calls++
        throw Error('foreign descriptor')
      },
    },
  )
  assert.throws(() => Reflect.apply(api.Lights.prototype.readPointLight, fake, args))
  assert.equal(calls, 0)
  assert.throws(() => f.service.readPointLight(...args, {}), /script|world|draft|bound/i)
  assert.throws(() => f.service.readPointLight('foreign', ...args.slice(1)), /map/)
  f.service.dispose()
  assert.throws(() => f.service.readPointLight(...args), /disposed/)
})
