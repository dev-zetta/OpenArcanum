// SPDX-License-Identifier: GPL-3.0-or-later
// Actual AuthorityServer population lifecycle over independently authored raw
// PRO/MOB/SEC and converted inputs. No GPU/native-rendering acceptance claim.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { buildOriginalObjectLightModuleFiles } =
  require('./fixtures/original-object-light-module.cts') as import('./fixtures/original-object-light-module.cts').OwnedOriginalObjectLightModuleFixtures
const { native, sparse } =
  require('./fixtures/original-generators.cts') as import('./fixtures/original-generators.cts').OwnedOriginalGeneratorsFixtures
const { originalContainerBirthSourceFixture } =
  require('./fixtures/authority-container-births.cts') as import('./fixtures/authority-container-births.cts').OwnedAuthorityContainerBirthFixtures
const { originalItemBirthTerrainFixture } =
  require('./fixtures/original-item-birth-terrain.cts') as import('./fixtures/original-item-birth-terrain.cts').OwnedOriginalItemBirthTerrainFixtures
const root = path.resolve(__dirname, '../../..'),
  SCRIPT = 'owned-light:population',
  GENERIC_PROTO = 903014,
  GENERIC_GUID = '7C500014-1234-4567-89AB-123456789ABC',
  POINTS: [number, number][] = [
    [6, 8],
    [7, 8],
  ]
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: `export {createAuthorityServer, PROTOCOL_VERSION} from './server/authority/AuthorityServer';
    export {loadOriginalContainerBirthContent} from './server/authority/OriginalContainerBirthContent';
    export {captureOriginalItemBirthTerrain} from './server/authority/OriginalItemBirthTerrain';
    export {readLightProjection} from './shared/render/LightProjection';`,
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-light-population-server.ts',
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
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
const hash = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex')
const wordArray = (values: readonly number[]) =>
  sparse(
    4,
    values.map((value, slot) => {
      const bytes = Buffer.alloc(4)
      bytes.writeUInt32LE(value >>> 0)
      return { slot, bytes }
    }),
  )
const state = (server: any) => server.objectLights.snapshot()
const owner = (server: any, sourcePath: string) =>
  state(server).owners.find((row: any) => row.sourcePath === sourcePath)
const position = (entity: any) => [entity.base.location.x, entity.base.location.y]
const offset = (entity: any) => [entity.base.offset.x, entity.base.offset.y]
const liveNodes = (row: any) => row.state.nodes.filter((node: any) => node !== null)
function sourceEntity(server: any, sourcePath: string): any {
  const rows = [...server.world.entityManager.entities.values()].filter((actor: any) => actor.sourcePath === sourcePath)
  assert.equal(rows.length, 1, 'fixture sourcePath identifies one real allocation')
  return rows[0]
}
const checkpoint = (server: any) => {
  const { savedAt: _savedAt, ...value } = server.createCheckpoint()
  return value
}
const poolUse = (server: any): Record<string, number> =>
  Object.fromEntries(
    Object.entries(server.world.entityManager.poolStats()).map(([name, value]: [string, any]) => [name, value.used]),
  )
const samePoolUse = (a: Record<string, number>, b: Record<string, number>) =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].every(key => (a[key] ?? 0) === (b[key] ?? 0))

async function buildFiles() {
  const built = buildOriginalObjectLightModuleFiles(),
    files = built.files,
    mapId = built.mapIds[0],
    descriptor = JSON.parse(files.get('rules/OriginalObjectLights.json')!.toString())
  const put = (name: string, value: unknown) => {
    const bytes =
      value instanceof Uint8Array
        ? Buffer.from(value)
        : Buffer.from(typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n')
    files.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  // One actual source-backed mundane Generic is separately admitted to the
  // existing explicit modern pickup/drop policy. Its light fields remain raw.
  const generic = native('Generic', GENERIC_PROTO, `owned/proto/${GENERIC_PROTO}.pro`, 'prototype', {
      FLAGS: 0x404,
      CURRENT_AID: 0x60000000,
      AID: 0x60000000,
      LIGHT_AID: 0x90000000 | 0,
      LIGHT_FLAGS: 0,
      LIGHT_COLOR: 0xd0a050,
      OVERLAY_LIGHT_AID: wordArray(Array(4).fill(0xffffffff)),
      OVERLAY_LIGHT_FLAGS: wordArray([0, 0, 0, 0]),
      OVERLAY_LIGHT_COLOR: wordArray([0, 0, 0, 0]),
      ITEM_FLAGS: 0,
      ITEM_PARENT: null,
      ITEM_INV_LOCATION: 0,
      ITEM_WEIGHT: 1,
      ITEM_MAGIC_WEIGHT_ADJ: 0,
      ITEM_MAGIC_TECH_COMPLEXITY: 0,
    }),
    visual = {
      type: 'Item',
      category: 'Generic',
      subcat: 'Base',
      number: 7,
      display: 'Ground',
      stage: 'North',
      frame: 0,
      artIdentityVersion: 1,
      rawId: 0x60000000,
      resourcePath: 'Original/item/owned_population_lamp',
    },
    genericDocument = {
      Base: { type: 'Generic', prototype: GENERIC_PROTO, location: [0, 0], offset: [0, 0], flags: ['Flat', 'NoBlock'] },
      Item: {
        parent: null,
        invLocation: 0,
        groundTransferSupported: true,
        weight: 1,
        magicWeightAdj: 0,
        magicTechComplexity: 0,
        flags: [],
      },
      Generic: { flags: [] },
      Spell: { flags: [] },
      Visual: {
        classes: { current: visual },
        render: { flags: [], alpha: 255, scale: generic.record.fields.BLIT_SCALE, color: 0xffffff },
      },
    },
    genericConverted = put(`Prototypes/Generic/${GENERIC_PROTO}.json`, genericDocument)
  descriptor.prototypes.push({
    source: { ...put('source/population/generic.pro', generic.bytes), sourceEntry: generic.record.sourceEntry },
    converted: genericConverted,
  })
  const sourceEntry = `owned/maps/${mapId}/${GENERIC_GUID}.mob`,
    mobile = native(
      'Generic',
      GENERIC_PROTO,
      sourceEntry,
      'mobile',
      { LOCATION: { kind: 'int64', low: 5, high: 4 }, OFFSET_X: 7, OFFSET_Y: -3 },
      GENERIC_GUID,
    ),
    genericId = `${mapId}/Sector/0/0/Generic/${GENERIC_GUID}.json`,
    converted = put(genericId, {
      Base: { prototype: GENERIC_PROTO, location: [4, 5], offset: [7, -3] },
      Item: { parent: null },
    })
  descriptor.owners.push({
    mapId,
    sourcePath: genericId,
    kind: 'source',
    source: { kind: 'mobile', file: { ...put('source/population/generic.mob', mobile.bytes), sourceEntry } },
    converted,
  })

  // The exact narrow Container source profile requires inactive base light.
  // Supply all four inactive overlay AIDs too: absent slots are literal0 and
  // are not silently rewritten merely to avoid the separate Tile0 profile.
  const container = originalContainerBirthSourceFixture(api),
    original = native('Container', 3043, container.source.record.sourceEntry, 'prototype', {
      ...container.source.record.fields,
      OVERLAY_LIGHT_AID: wordArray(Array(4).fill(0xffffffff)),
    })
  container.files.set(container.descriptor.prototype.source.path, original.bytes)
  container.descriptor.prototype.source.sha256 = hash(original.bytes)
  const facts = Buffer.from(JSON.stringify(original.record))
  container.files.set(container.descriptor.prototype.facts.path, facts)
  container.descriptor.prototype.facts.sha256 = hash(facts)
  const catalog = await container.load()
  for (const [name, bytes] of container.files) put(name, bytes)
  put('rules/OriginalContainerBirths.json', container.descriptor)
  const containerConverted = put('templates/population-container.json', catalog.template.sourceRaw)
  descriptor.prototypes.push({
    source: { ...container.descriptor.prototype.source, sourceEntry: original.record.sourceEntry },
    converted: containerConverted,
  })
  descriptor.owners.push({
    mapId,
    sourcePath: containerConverted.path,
    kind: 'template',
    source: { kind: 'prototype', prototypeId: 3043 },
    converted: containerConverted,
  })
  put('rules/OriginalObjectLights.json', descriptor)
  const terrain = originalItemBirthTerrainFixture(api, 2)
  put('rules/OriginalItemBirthTerrain.json', terrain.descriptor(mapId, POINTS))
  for (const [name, bytes] of terrain.files) put(name, bytes)
  const script = `module.exports={id:${JSON.stringify(SCRIPT)},name:'Owned complete light population',realm:'server',entryPoints:{
    0(ctx){ctx.shared.variable(71).value++;ctx.game.createContainer(3023,${JSON.stringify(mapId)},[6,8]);ctx.game.createContainer(3023,${JSON.stringify(mapId)},[7,8]);return {kind:'run-default'};},
    1(ctx){ctx.game.createContainer(3023,${JSON.stringify(mapId)},[6,8]);return {kind:'run-default'};},
    2(ctx){ctx.game.toggleOff({id:${JSON.stringify(built.npcId)}},true);return {kind:'run-default'};},
    3(ctx){ctx.game.toggleOff({id:${JSON.stringify(built.npcId)}},false);return {kind:'run-default'};}
  }};\n`
  put('scripts/source/owned-light-population.ts', script)
  put('scripts/modules/owned-light-population.cjs', script)
  const manifest = JSON.parse(files.get('scripts/manifest.json')!.toString())
  manifest.scripts.push({
    id: SCRIPT,
    realm: 'server',
    source: 'source/owned-light-population.ts',
    compiled: 'modules/owned-light-population.cjs',
    sourceSha256: hash(script),
    sha256: hash(script),
  })
  put('scripts/manifest.json', manifest)
  container.files.clear()
  terrain.files.clear()
  return { ...built, genericId, scriptId: SCRIPT }
}

function cleanup(resources: { server: any; directory: string | null }) {
  return async () => {
    const server = resources.server,
      directory = resources.directory
    resources.server = null
    resources.directory = null
    try {
      if (server) {
        server.io = undefined
        await server.stop()
      }
    } finally {
      if (directory) await fs.rm(directory, { recursive: true, force: true })
    }
  }
}
async function fixture(t: import('node:test').TestContext) {
  const base = path.join(root, 'local-tmp/tests')
  await fs.mkdir(base, { recursive: true })
  const directory = await fs.mkdtemp(path.join(base, 'light-population-server-')),
    resources = { server: null as any, directory: directory as string | null }
  t.after(cleanup(resources))
  const built = await buildFiles(),
    pins: [string, string][] = []
  for (const [name, bytes] of built.files) {
    const filename = path.join(directory, name)
    await fs.mkdir(path.dirname(filename), { recursive: true })
    await fs.writeFile(filename, bytes, { flag: 'wx' })
    if (name.startsWith('source/')) pins.push([name, hash(bytes)])
  }
  built.files.clear()
  const checkpointPath = path.join(directory, 'saves/population.json')
  return {
    directory,
    mapIds: built.mapIds,
    genericId: built.genericId,
    npcId: built.npcId,
    controlledSourcePath: built.controlledSourcePath,
    async start() {
      if (resources.server) throw Error('Stop the previous authority before starting a new one')
      const server = api.createAuthorityServer({
        dataPath: directory,
        mapId: built.mapIds[0],
        checkpointPath,
        tickMs: 1000,
      })
      resources.server = server
      await server.loadWorld()
      server.io = {
        sockets: { sockets: new Map() },
        to() {
          return { emit() {} }
        },
      }
      return server
    },
    async stop() {
      const server = resources.server
      resources.server = null
      if (server) {
        server.io = undefined
        await server.stop()
      }
    },
    command(type: string, fields: object = {}) {
      const server = resources.server
      return server.command(
        { data: { joined: true, role: 'owner' } },
        {
          version: api.PROTOCOL_VERSION,
          id: server.lastCommandId + 1,
          actorId: '0',
          mapEpoch: server.mapEpoch,
          type,
          ...fields,
        },
      )
    },
    prepare(entryLine = 0, fail = false) {
      return resources.server.scripts.engine.prepareDraft((draft: any) => {
        draft.invoke({ scriptId: SCRIPT, entryLine, playerId: '0', triggererId: '0' })
        if (fail)
          draft.enlist({
            apply() {
              throw Error('Owned light population late fault')
            },
            rollback() {},
          })
      })
    },
    async assertSources() {
      for (const [name, expected] of pins)
        assert.equal(hash(await fs.readFile(path.join(directory, name))), expected, name)
    },
  }
}
function commit(transaction: any) {
  transaction.commit()
  transaction.flushEffects()
}
function validateCheckpoint(t: import('node:test').TestContext, server: any, input: unknown): any {
  try {
    return server.validateCheckpoint(input)
  } catch (error) {
    const pending: unknown[] = [error],
      seen = new Set<object>(),
      rows: { code: string | null; message: string }[] = []
    const bounded = (value: string) => value.replace(/[\x00-\x1f\x7f]/g, ' ').slice(0, 512)
    while (pending.length && rows.length < 6) {
      const value = pending.shift()
      if (!value || typeof value !== 'object') {
        rows.push({ code: null, message: bounded(typeof value === 'string' ? value : '<non-object error>') })
        continue
      }
      if (seen.has(value)) continue
      seen.add(value)
      const own = (key: string): unknown => {
          const d = Object.getOwnPropertyDescriptor(value, key)
          return d && Object.hasOwn(d, 'value') ? d.value : undefined
        },
        code = own('code'),
        message = own('message'),
        cause = own('cause'),
        errors = own('errors')
      rows.push({
        code: typeof code === 'string' ? bounded(code) : null,
        message: typeof message === 'string' ? bounded(message) : '<unmessaged error>',
      })
      if (cause !== undefined) pending.push(cause)
      if (Array.isArray(errors))
        for (let index = 0; index < errors.length && index < 6; index++) {
          const d = Object.getOwnPropertyDescriptor(errors, String(index))
          if (d && Object.hasOwn(d, 'value')) pending.push(d.value)
        }
    }
    t.diagnostic('Bounded checkpoint validation error chain: ' + JSON.stringify(rows))
    throw error
  }
}

test('actual server admits complete raw initial light owners and born Containers share genuine reference/render bindings', async t => {
  const f = await fixture(t),
    s = await f.start(),
    manager = s.world.entityManager,
    lamp = sourceEntity(s, f.genericId),
    initial = state(s)
  assert.equal(initial.owners.length, 5)
  assert.equal(initial.statics.length, 2)
  assert.equal(initial.version, 3)
  assert.equal(initial.storageVersion, 2)
  assert.equal(s.sourceGroundOrder, null, 'this fixture declares no source-history chronology')
  assert.equal(liveNodes(owner(s, f.genericId)).length, 1)
  assert.equal(s.getSnapshot().objectLights.emitters.length, 8)
  const registry = manager.entities,
    tx = f.prepare()
  assert.equal(manager.entities === registry, true)
  assert.equal(state(s).owners.length, 5)
  commit(tx)
  assert.equal(state(s).owners.length, 7)
  assert.equal(s.containerBirths.checkpoint().births.length, 2)
  for (const id of ['authority:container:1', 'authority:container:2']) {
    const actor = manager.entities.get(id),
      light = owner(s, id),
      handle = s.liveReferences.handleFor(actor)
    assert.equal(!!handle, true)
    assert.equal(s.liveReferences.resolve(handle).entity === actor, true)
    assert.equal(light.referenceKey, s.liveReferences.allocationRow(handle).row.key)
    assert.equal(
      light.state.fields.every((slot: any) => slot.aid === 0xffffffff),
      true,
    )
    assert.equal(liveNodes(light).length, 0)
    assert.equal(s.objectLights.renderState.has(actor), true)
    assert.equal(s.objectLights.renderState.read(actor), light.state.renderFlags)
    assert.equal(actor.base.flags.has('Dynamic') && actor.base.flags.has('Wading'), true)
  }
  assert.equal(sourceEntity(s, f.genericId) === lamp, true)
  assert.equal(s.getSnapshot().nativeContainers.objects.length, 2)
  await f.assertSources()
})

test('ordinary direct pickup removes actual lamp nodes and drop synchronizes them at the retained native offset then zero-offset ground pose', async t => {
  const f = await fixture(t),
    s = await f.start(),
    lamp = sourceEntity(s, f.genericId),
    handle = s.liveReferences.handleFor(lamp)
  assert.deepEqual(position(lamp), [4, 5])
  assert.deepEqual(offset(lamp), [7, -3])
  assert.deepEqual(owner(s, f.genericId).state.nodes[0].offset, [7, -3])
  const pickup = await f.command('pickup', { targetId: f.genericId, expectedRevision: s.revision })
  assert.equal(pickup.ok, true)
  assert.equal(liveNodes(owner(s, f.genericId)).length, 0)
  assert.equal(s.objectLights.renderState.read(lamp) >>> 31, 0)
  assert.equal(lamp.item.parent, f.controlledSourcePath)
  assert.deepEqual(position(lamp), [4, 5])
  assert.deepEqual(offset(lamp), [7, -3])
  assert.equal(
    s.liveReferences.resolve(handle).entity === lamp,
    true,
    'pickup retires lights, not the actual object allocation',
  )
  const drop = await f.command('drop', { itemId: f.genericId, expectedRevision: s.revision })
  assert.equal(drop.ok, true)
  const light = owner(s, f.genericId).state.nodes[0]
  assert.equal(!!light, true)
  assert.equal(s.objectLights.renderState.read(lamp) >>> 31, 1)
  assert.deepEqual(light.location, [3, 5])
  assert.deepEqual(light.offset, [0, 0])
  assert.deepEqual(position(lamp), [3, 5])
  assert.deepEqual(offset(lamp), [0, 0])
  assert.equal(lamp.item.parent, null)
  assert.equal(s.liveReferences.resolve(handle).entity === lamp, true)
  await f.assertSources()
})

test('a late real script fault rolls Container population, canonical render, references, ownership and allocations back together', async t => {
  const f = await fixture(t),
    s = await f.start(),
    manager = s.world.entityManager,
    registry = manager.entities,
    before = JSON.stringify(checkpoint(s)),
    pools = poolUse(s),
    refs = JSON.stringify(s.liveReferences.snapshot()),
    render = JSON.stringify(s.objectLights.renderState.snapshot()),
    tx = f.prepare(0, true)
  assert.throws(() => tx.commit(), /Owned light population late fault/)
  assert.equal(manager.entities === registry, true)
  assert.equal(manager.entities.has('authority:container:1'), false)
  assert.equal(JSON.stringify(checkpoint(s)), before)
  assert.equal(JSON.stringify(s.liveReferences.snapshot()), refs)
  assert.equal(JSON.stringify(s.objectLights.renderState.snapshot()), render)
  assert.equal(samePoolUse(poolUse(s), pools), true)
  assert.equal(state(s).owners.length, 5)
  assert.equal(s.containerBirths.checkpoint().births.length, 0)
  commit(f.prepare())
  assert.equal(state(s).owners.length, 7)
  assert.equal(s.stopped, false)
  await f.assertSources()
})

test('same and fresh server checkpoint restore preserve a held lamp pose and exact born-Container/light population', async t => {
  const f = await fixture(t)
  let s = await f.start()
  commit(f.prepare())
  assert.equal((await f.command('pickup', { targetId: f.genericId, expectedRevision: s.revision })).ok, true)
  const saved = structuredClone(checkpoint(s)),
    lamp = sourceEntity(s, f.genericId),
    oldContainer = s.world.entityManager.entities.get('authority:container:1')
  assert.equal((await f.command('save')).ok, true)
  assert.equal((await f.command('drop', { itemId: f.genericId, expectedRevision: s.revision })).ok, true)
  assert.equal((await f.command('load')).ok, true)
  assert.equal(sourceEntity(s, f.genericId) === lamp, true)
  assert.deepEqual(position(lamp), [4, 5])
  assert.deepEqual(offset(lamp), [7, -3])
  assert.equal(lamp.item.parent, f.controlledSourcePath)
  assert.deepEqual(state(s), saved.objectLights)
  const old = new WeakRef(oldContainer)
  s = null
  await f.stop()
  await new Promise<void>(resolve => setImmediate(resolve))
  s = await f.start()
  assert.equal((await f.command('load')).ok, true)
  const freshLamp = sourceEntity(s, f.genericId),
    freshContainer = s.world.entityManager.entities.get('authority:container:1')
  assert.equal(freshContainer !== old.deref(), true)
  assert.equal(s.liveReferences.resolve(s.liveReferences.handleFor(freshContainer)).entity === freshContainer, true)
  assert.deepEqual(position(freshLamp), [4, 5])
  assert.deepEqual(offset(freshLamp), [7, -3])
  assert.equal(freshLamp.item.parent, f.controlledSourcePath)
  assert.deepEqual(state(s), saved.objectLights)
  assert.equal(s.containerBirths.checkpoint().births.length, 2)
  await f.assertSources()
})

test('prebirth rewind retires light bindings and matching replay admits the same retained Container in a new reference epoch', async t => {
  const f = await fixture(t),
    s = await f.start(),
    before = structuredClone(s.createCheckpoint())
  commit(f.prepare(1))
  const actor = s.world.entityManager.entities.get('authority:container:1'),
    first = owner(s, actor.sourcePath)
  s.applyCheckpoint(validateCheckpoint(t, s, before))
  s.publish()
  assert.equal(s.world.entityManager.entities.get(actor.id) === actor, true)
  assert.equal(s.liveReferences.handleFor(actor), null)
  assert.equal(owner(s, actor.sourcePath), undefined)
  assert.equal(s.objectLights.renderState.has(actor), false)
  commit(f.prepare(1))
  const renewed = owner(s, actor.sourcePath)
  assert.equal(s.world.entityManager.entities.get(actor.id) === actor, true)
  assert.equal(renewed.seedIdentity, first.seedIdentity)
  assert.ok(renewed.referenceIncarnation > first.referenceIncarnation)
  assert.equal(s.objectLights.renderState.has(actor), true)
  assert.equal(!!s.liveReferences.handleFor(actor), true)
  await f.assertSources()
})

test('idle native timers animate the actual lamp and an existing NPC Off script updates the complete population without retiring its allocation', async t => {
  let now = 10000
  t.mock.method(performance, 'now', () => now)
  const f = await fixture(t),
    s = await f.start(),
    npc = sourceEntity(s, f.npcId),
    handle = s.liveReferences.handleFor(npc)
  s.advanceSimulation(now)
  const aid = owner(s, f.genericId).state.nodes[0].aid
  now += 20
  s.advanceSimulation(now)
  assert.notEqual(owner(s, f.genericId).state.nodes[0].aid, aid)
  commit(f.prepare(2))
  assert.equal(owner(s, f.npcId).state.nodes[0].flags & 1, 1)
  assert.equal(s.liveReferences.resolve(handle).entity === npc, true)
  assert.equal(state(s).owners.length, 5)
  commit(f.prepare(3))
  assert.equal(owner(s, f.npcId).state.nodes[0].flags & 1, 0)
  assert.equal(s.stopped, false)
  await f.assertSources()
})

/** Existing fake transport over the ACTUAL Server/world. Only snapshot DTOs
 * cross this harness; source/render producers below stay genuine. */
function lightAudience(server: any, after?: (snapshot: any) => void) {
  const rows: any[] = [],
    audience = {
      data: { joined: true },
      emit(event: string, value: any) {
        if (event === 'authority:snapshot') {
          rows.push(value)
          after?.(value)
        }
      },
    }
  server.io.sockets.sockets.set(String(server.io.sockets.sockets.size + 1), audience)
  return { audience, rows }
}
function countLightProjection(
  t: import('node:test').TestContext,
  server: any,
  after?: (frame: any, count: number) => void,
) {
  const lights = server.objectLights,
    original = lights.projection
  let calls = 0
  lights.projection = function (this: any, ...args: any[]) {
    const frame = Reflect.apply(original, this, args)
    calls++
    after?.(frame, calls)
    return frame
  }
  t.after(() => {
    lights.projection = original
  })
  return () => calls
}
function assertPublicLightFrame(frame: any) {
  assert.deepEqual(api.readLightProjection(frame), frame)
  assert.equal(Object.isFrozen(frame), true)
  assert.equal(Object.isFrozen(frame.resources), true)
  assert.equal(Object.isFrozen(frame.emitters), true)
  assert.equal(frame.resources.length > 0 && frame.emitters.length > 0, true)
  for (const row of frame.resources) {
    assert.equal(Object.isFrozen(row), true)
    assert.equal(Object.isFrozen(row.descriptor), true)
  }
  for (const row of frame.emitters) {
    assert.equal(Object.isFrozen(row), true)
    for (const key of ['location', 'offset', 'rgb']) assert.equal(Object.isFrozen(row[key]), true)
  }
  assert.equal(Reflect.set(frame, 'revision', -1), false)
  assert.equal(Reflect.set(frame.emitters[0].rgb, '0', 999), false)
}

test('public light publish shares one immutable frame while actual Container audience histories remain independent', async t => {
  const f = await fixture(t),
    s = await f.start(),
    saved = s.createCheckpoint(),
    established = { data: { joined: true } }
  commit(f.prepare())
  const announced = s.getSnapshot(established) // Genuine born Containers were announced ONLY here.
  // This lamp has an explicit modern pickup policy, not native item admission.
  assert.equal(
    announced.nativeItems.objects.some((row: any) => row.id === f.genericId),
    false,
  )
  s.applyCheckpoint(validateCheckpoint(t, s, saved))
  assert.equal((await f.command('pickup', { targetId: f.genericId, expectedRevision: s.revision })).ok, true)
  const a = lightAudience(s),
    b = lightAudience(s)
  s.io.sockets.sockets.set('1', established)
  const firstRows: any[] = []
  Object.assign(established, {
    emit(event: string, row: any) {
      if (event === 'authority:snapshot') firstRows.push(row)
    },
  })
  const calls = countLightProjection(t, s)
  s.publish(false)
  assert.equal(calls(), 1)
  assert.equal(firstRows.length, 1)
  assert.equal(b.rows.length, 1)
  assert.equal(a.rows.length, 0)
  const first = firstRows[0],
    second = b.rows[0]
  assert.equal(first.objectLights === second.objectLights, true, 'only immutable public light DTO is shared')
  assert.equal(first.serverTime, second.serverTime)
  assert.equal(first.revision, second.revision)
  assertPublicLightFrame(first.objectLights)
  assert.equal(Object.hasOwn(first.objectLights, 'ambient'), false, 'unchanged default frame shape')
  assert.equal(first.nativeContainers.objects.length, 2)
  assert.equal(
    first.nativeContainers.objects.every((row: any) => row.state === 'inactive'),
    true,
  )
  assert.equal(
    second.nativeContainers.objects.length,
    0,
    'new audience must not learn never-visible inactive birth IDs',
  )
  assert.equal(
    first.nativeItems.objects.some((row: any) => row.id === f.genericId),
    false,
    'modern lamp remains outside native item publication after pickup',
  )
  assert.equal(
    second.nativeItems.objects.some((row: any) => row.id === f.genericId),
    false,
    'a new audience has the same native producer availability',
  )
  assert.equal(s.liveReferences.resolve(s.liveReferences.handleFor(s.player)).entity === s.player, true)
  await f.assertSources()
})

test('public light publish rebuilds after a genuine light-only Off transaction between recipients without Server revision change', async t => {
  const f = await fixture(t),
    s = await f.start()
  let armed = true
  const before = state(s),
    disabled = liveNodes(before.owners.find((row: any) => row.sourcePath === f.npcId)).filter(
      (node: any) => (node.flags & 1) === 0,
    ).length
  assert.equal(disabled > 0, true)
  const a = lightAudience(s, () => {
      if (armed) {
        armed = false
        commit(f.prepare(2))
      }
    }),
    b = lightAudience(s),
    calls = countLightProjection(t, s),
    old = s.revision
  s.publish(false)
  assert.equal(calls(), 2)
  assert.equal(s.revision, old + 1)
  assert.equal(a.rows[0].revision, b.rows[0].revision)
  assert.equal(a.rows[0].objectLights === b.rows[0].objectLights, false)
  assert.equal(
    a.rows[0].objectLights.emitters.filter((row: any) => row.enabled).length -
      b.rows[0].objectLights.emitters.filter((row: any) => row.enabled).length,
    disabled,
  )
  assertPublicLightFrame(a.rows[0].objectLights)
  assertPublicLightFrame(b.rows[0].objectLights)
  assert.equal(owner(s, f.npcId).state.nodes[0].flags & 1, 1)
  await f.assertSources()
})

test('public light readers stay lazy with no joined audience and never cache across direct snapshots or later publish invocations', async t => {
  const f = await fixture(t),
    s = await f.start(),
    calls = countLightProjection(t, s)
  s.publish(false)
  assert.equal(calls(), 0)
  s.io.sockets.sockets.set('unjoined', {
    data: { joined: false },
    emit() {
      throw Error('unjoined audience received snapshot')
    },
  })
  s.publish(false)
  assert.equal(calls(), 0)
  const a = lightAudience(s),
    b = lightAudience(s)
  s.publish(false)
  assert.equal(calls(), 1)
  assert.equal(a.rows[0].objectLights === b.rows[0].objectLights, true)
  const first = s.getSnapshot(),
    second = s.getSnapshot()
  assert.equal(calls(), 3)
  assert.equal(first.objectLights === second.objectLights, false)
  assert.deepEqual(first.objectLights, second.objectLights)
  commit(f.prepare(2))
  s.publish(false)
  assert.equal(calls(), 4)
  assert.equal(a.rows[1].objectLights === b.rows[1].objectLights, true)
  assert.equal(a.rows[1].objectLights === a.rows[0].objectLights, false)
  assert.equal(a.rows[1].objectLights.revision > a.rows[0].objectLights.revision, true)
  await f.assertSources()
})

test('public light projection refuses a real context transition during production then a fresh publish reads the committed current state', async t => {
  const f = await fixture(t),
    s = await f.start()
  let armed = true
  const a = lightAudience(s),
    b = lightAudience(s),
    calls = countLightProjection(t, s, () => {
      if (armed) {
        armed = false
        commit(f.prepare(2))
      }
    })
  assert.throws(() => s.publish(false), { code: 'STALE_PUBLIC_LIGHT_FRAME' })
  assert.equal(calls(), 1)
  assert.equal(a.rows.length + b.rows.length, 0)
  s.publish(false)
  assert.equal(calls(), 2)
  assert.equal(a.rows.length, 1)
  assert.equal(b.rows.length, 1)
  assert.equal(a.rows[0].objectLights === b.rows[0].objectLights, true)
  assertPublicLightFrame(a.rows[0].objectLights)
  assert.equal(owner(s, f.npcId).state.nodes[0].flags & 1, 1)
  await f.assertSources()
})

test('public light publish propagates a fresh genuine producer refusal instead of serving the previous recipient frame', async t => {
  const f = await fixture(t),
    s = await f.start()
  let armed = true,
    refuse = true
  const a = lightAudience(s, () => {
      if (armed) {
        armed = false
        commit(f.prepare(2))
      }
    }),
    b = lightAudience(s),
    calls = countLightProjection(t, s, (_frame, count) => {
      if (count === 2 && refuse) throw Error('bounded public light producer refusal')
    })
  assert.throws(() => s.publish(false), /bounded public light producer refusal/)
  assert.equal(calls(), 2)
  assert.equal(a.rows.length, 1)
  assert.equal(b.rows.length, 0)
  refuse = false
  s.publish(false)
  assert.equal(calls(), 3)
  assert.equal(a.rows.length, 2)
  assert.equal(b.rows.length, 1)
  assert.equal(a.rows[1].objectLights === b.rows[0].objectLights, true)
  await f.assertSources()
})

test('public light publish rebuilds its epoch context after a genuine checkpoint restore between recipients', async t => {
  const f = await fixture(t),
    s = await f.start(),
    saved = s.createCheckpoint(),
    epoch = s.scriptEpoch
  let armed = true
  const a = lightAudience(s, () => {
      if (armed) {
        armed = false
        s.applyCheckpoint(validateCheckpoint(t, s, saved))
      }
    }),
    b = lightAudience(s),
    calls = countLightProjection(t, s)
  s.publish(false)
  assert.equal(calls(), 2)
  assert.equal(s.scriptEpoch, epoch + 1)
  assert.equal(a.rows[0].revision, b.rows[0].revision)
  assert.equal(a.rows[0].objectLights.epoch, epoch)
  assert.equal(b.rows[0].objectLights.epoch, epoch + 1)
  assert.equal(a.rows[0].objectLights === b.rows[0].objectLights, false)
  assert.equal(b.rows[0].scriptEpoch, b.rows[0].objectLights.epoch)
  assertPublicLightFrame(b.rows[0].objectLights)
  await f.assertSources()
})

test('actual Server paused future frames resume with zero animation catchup and never rewind object lighting', async t => {
  let wallNow = 10000
  t.mock.method(performance, 'now', () => wallNow)
  const f = await fixture(t),
    s = await f.start(),
    errors: string[] = []
  t.mock.method(console, 'error', (...values: unknown[]) => {
    errors.push(
      values
        .map(value => String(value))
        .join(' ')
        .slice(0, 1024),
    )
  })
  const healthy = () => {
      assert.equal(s.stopped, false)
      assert.equal(s.scripts.fault, null)
      assert.deepEqual(errors, [])
    },
    clocks = () => {
      const value = s.createCheckpoint()
      return {
        scriptClock: s.scripts.clockMs,
        lights: value.objectLights,
        ownedSpellLights: value.ownedSpellLights,
        calendar: value.originalCalendar,
        casting: value.originalSpellCasting,
        overlays: value.originalOverlayWords,
      }
    }
  s.advanceSimulation(wallNow)
  wallNow += 20
  s.advanceSimulation(wallNow)
  healthy()
  assert.equal((await f.command('pause')).ok, true)
  assert.equal(s.paused, true)
  const frozen = clocks(),
    pausedIngress = s.scriptTickAt
  s.advanceSimulation(s.scriptTickAt + 10000)
  healthy()
  s.advanceSimulation(s.scriptTickAt + 10000)
  healthy()
  assert.equal(s.scriptTickAt, pausedIngress + 20000, 'manual paused frames are accepted absolute ingress samples')
  assert.deepEqual(clocks(), frozen, 'each admitted clock and existing light animation stays frozen while paused')
  assert.equal(wallNow < s.scriptTickAt, true, 'real command time deliberately trails the accepted manual timestamp')
  assert.equal((await f.command('resume')).ok, true)
  healthy()
  assert.equal(s.paused, false)
  assert.equal(s.scriptTickAt >= pausedIngress + 20000, true, 'resume retains the accepted monotonic ingress')
  const resumed = clocks()
  assert.deepEqual(resumed, frozen, 'resume excludes the paused hold instead of charging game time')
  s.advanceSimulation(s.scriptTickAt)
  healthy()
  assert.deepEqual(clocks(), resumed, 'zero elapsed after resume neither advances clocks nor catches up light frames')
  const accepted = s.scriptTickAt
  s.advanceSimulation(accepted - 5000)
  healthy()
  assert.equal(s.scriptTickAt, accepted, 'an older callback cannot rewind the shared accepted timestamp')
  assert.deepEqual(clocks(), resumed, 'an older callback cannot advance game or lighting clocks')
  s.advanceSimulation(s.scriptTickAt + 50)
  healthy()
  const progressed = clocks(),
    lightDelta = progressed.lights.clockMs - resumed.lights.clockMs
  assert.equal(
    progressed.scriptClock - resumed.scriptClock,
    400,
    'a genuine subsequent50ms advances the existing Script8x clock once',
  )
  assert.equal(
    lightDelta > 0 && lightDelta <= 54 * 8,
    true,
    'native Light threshold may retain up to4ms, but cannot charge the paused20s',
  )
  await f.assertSources()
})

test('actual Server resume refuses a lighting boundary failure before unpausing or acknowledging success', async t => {
  let wallNow = 20000
  t.mock.method(performance, 'now', () => wallNow)
  const f = await fixture(t),
    s = await f.start(),
    errors: string[] = []
  t.mock.method(console, 'error', (...values: unknown[]) => {
    errors.push(
      values
        .map(value => String(value))
        .join(' ')
        .slice(0, 1024),
    )
  })
  s.advanceSimulation(wallNow)
  wallNow += 20
  s.advanceSimulation(wallNow)
  assert.equal(s.stopped, false)
  assert.equal((await f.command('pause')).ok, true)
  assert.equal(s.paused, true)
  s.advanceSimulation(s.scriptTickAt + 10000)
  assert.equal(s.stopped, false)
  const lights = s.objectLights,
    oldAdvance = Object.getOwnPropertyDescriptor(lights, 'advanceServerClock'),
    pausedAt = s.pausedAt,
    scriptClock = s.scripts.clockMs,
    ingress = s.scriptTickAt,
    seen: { timestamp: number; optionPaused: unknown; serverPaused: boolean; scriptClock: number }[] = []
  // The fixture's inert publication-only transport has no close method. Retire
  // that harness before the negative path invokes the ACTUAL Server.stop.
  // command() still uses its normal owned public intention/ACK implementation.
  s.io = undefined
  try {
    Object.defineProperty(lights, 'advanceServerClock', {
      configurable: true,
      writable: true,
      value(timestamp: number, options: { paused?: boolean }) {
        seen.push({ timestamp, optionPaused: options?.paused, serverPaused: s.paused, scriptClock: s.scripts.clockMs })
        throw Error('owned resume boundary light rejection')
      },
    })
    const ack = await f.command('resume')
    assert.equal(ack.ok, false, 'a caught frame failure must not become a successful resume ACK')
    assert.equal(ack.code, 'SERVER_STOPPED')
    assert.equal(ack.status === 'completed', false)
    assert.equal(s.stopped, true)
    assert.equal(s.paused, true, 'the failed boundary must leave the accepted pause in place')
    assert.equal(s.pausedAt, pausedAt, 'resume must not clear pause bookkeeping after a failed flush')
    assert.equal(seen.length, 1, 'resume reached the actual light boundary once')
    assert.equal(seen[0]!.optionPaused, true)
    assert.equal(seen[0]!.serverPaused, true)
    assert.equal(seen[0]!.timestamp >= ingress, true)
    assert.equal(seen[0]!.scriptClock, scriptClock)
    assert.equal(errors.length, 1)
    assert.match(errors[0]!, /Authoritative original object lighting halted:.*owned resume boundary light rejection/)
  } finally {
    if (oldAdvance) Object.defineProperty(lights, 'advanceServerClock', oldAdvance)
    else Reflect.deleteProperty(lights, 'advanceServerClock')
    await f.stop()
  }
  await f.assertSources()
})

module.exports = {}
