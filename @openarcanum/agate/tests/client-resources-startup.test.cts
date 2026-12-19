// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as ClientEngine} from './client/ClientEngine';
    export {default as World} from './client/World'; export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol';`,
      loader: 'ts',
      sourcefile: 'client-resources-startup.ts',
      resolveDir: path.join(root, '@openarcanum/agate/src'),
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
const npcId = 'A/Npc/owned-resource-reader.json'
function reading(id: string) {
  return {
    id,
    hitPoints: 30,
    maxHitPoints: 30,
    fatiguePoints: 30,
    maxFatigue: 30,
    life: 'conscious',
    profile: 'owned-combat',
    healthSequence: 0,
    fatigueSequence: 0,
  }
}
function packet(): any {
  return {
    version: api.AUTHORITY_PROTOCOL_VERSION,
    revision: 1,
    mutationRevision: 1,
    mapId: 'A',
    mapEpoch: 1,
    scriptEpoch: 1,
    actors: [{ id: '0', location: [3, 4] }],
    npcs: [],
    managedNpcs: { version: 1, objects: [{ id: npcId, mapId: 'A', location: [4, 4] }] },
    generatedNpcs: { version: 1, templates: [], objects: [] },
    nativeItems: { version: 1, templates: [], objects: [] },
    nativeContainers: { version: 1, templates: [], objects: [] },
    itemLifecycle: { version: 1, objects: [] },
    critterTerrain: {
      version: 1,
      objects: [
        { id: '0', wading: false },
        { id: npcId, wading: false },
      ],
    },
    resources: { epoch: 1, clockMs: 0, sequence: 0, actors: [reading('0'), reading(npcId)] },
  }
}
/** Run actual startOffline, World construction, addPlayer, Manager loaders,
 * initial projection validation/commit and the final readiness gate. Only
 * filesystem world loading and unrelated rendering participants are controlled. */
function fixture(t: import('node:test').TestContext) {
  const events = new EventEmitter(),
    trace: string[] = [],
    documents: Record<string, unknown> = {
      pc: { Base: { type: 'Pc', prototype: 990001, flags: [], location: [3, 4], offset: [0, 0] }, Critter: {} },
      npc: { Base: { type: 'Npc', prototype: 990002, flags: [], location: [4, 4], offset: [0, 0] }, Critter: {} },
    }
  const game: any = {
    options: { headless: true, standaloneMode: true },
    events,
    assetLoader: {
      async loadFile() {
        return null
      },
      async loadJsonFile(name: string) {
        return structuredClone(documents[name])
      },
    },
  }
  const client = Object.create(api.ClientEngine.prototype)
  Object.assign(client, {
    gameEngine: game,
    authority: { actorId: '0' },
    authorityState: packet(),
    player: null,
    ready: false,
    stopped: false,
    wallOcclusionGeneration: 0,
    positionPresentation: null,
    scene: {
      wallOcclusion: null,
      configurePositionPresentation() {},
      disposeRoofOcclusion() {},
      configureObjectLights() {},
      configureWallOcclusion() {},
      configureRoofOcclusion() {},
      async addMap() {
        trace.push('scene-map')
      },
      async addEntity() {
        trace.push('scene-player')
      },
      sortGroup() {},
      setCameraLocation() {},
    },
    async initializeGeneratedNpcTemplates() {},
    async initializeNativeItemTemplates() {},
    async initializeNativeContainerTemplates() {},
    reconcileManagedNpcSprites() {},
    reconcileNativeItemSprites() {},
    reconcileNativeContainerSprites() {},
    reconcileItemLifecycleSprites() {},
    queueNativeItemVisuals() {},
    queueNativeContainerVisuals() {},
    completePositionRendererContext() {},
    async start() {
      trace.push('client-start')
    },
  })
  let map: any,
    npc: any,
    beforeInitial = () => {},
    duringWorldStart = async () => {}
  const overrides: Record<string, unknown> = {
    async init(this: any) {
      await this.entityManager.loadPrototype('990001', 'pc')
      await this.entityManager.loadPrototype('990002', 'npc')
    },
    async loadMap(this: any) {
      if (map) return map
      const sector = {
        entities: new Map(),
        addEntity(entity: any) {
          this.entities.set(entity.id, entity)
        },
      }
      map = {
        id: 'A',
        world: this,
        entityManager: this.entityManager,
        objectGroup: {},
        getTile() {
          return {}
        },
        getSectorFromLocation() {
          return sector
        },
      }
      this.maps.set('A', map)
      npc = await this.entityManager.newEntity('owned-npc', { Base: { prototype: 990002 } })
      npc.sourcePath = npcId
      npc.map = map
      return map
    },
    async loadPlayer() {
      trace.push('allocate-player')
      return { Base: { prototype: 990001 } }
    },
    async start() {
      trace.push('world-start')
      assert.equal(client.ready, false)
      await duringWorldStart()
    },
  }
  const previous = Object.entries(overrides).map(([key, value]) => {
    const descriptor = Object.getOwnPropertyDescriptor(api.World.prototype, key)
    Object.defineProperty(api.World.prototype, key, { value, writable: true, configurable: true })
    return { key, descriptor }
  })
  client.prepareNpcWorld = () => {
    trace.push('initial-before-player')
    assert.equal(client.player === null, true)
    assert.equal(client.ready, false)
    beforeInitial()
    const participant = () => ({
      roster: new Map(),
      legacyRoster: new Map(),
      relocated: new Set(),
      changed: new Set(),
      apply() {
        trace.push('projection-apply')
      },
      publish() {},
      discard() {
        trace.push('projection-discard')
      },
      preflightRollback() {},
      rollback() {},
    })
    return {
      managed: participant(),
      generated: participant(),
      native: participant(),
      containers: participant(),
      blood: participant(),
      lifecycle: participant(),
      terrain: participant(),
      entityRegistry: client.world.entityManager.entities,
      maps: new Map(),
      objects: [],
    }
  }
  events.on('Player:Joined', () => trace.push('joined'))
  t.after(() => {
    for (const { key, descriptor } of previous) {
      if (descriptor) Object.defineProperty(api.World.prototype, key, descriptor)
      else Reflect.deleteProperty(api.World.prototype, key)
    }
    for (const entity of [...(client.world?.entityManager.entities.values() ?? [])])
      client.world.entityManager.removeEntity(entity)
    events.removeAllListeners()
  })
  return {
    client,
    trace,
    get map() {
      return map
    },
    get npc() {
      return npc
    },
    beforeInitial(callback: () => void) {
      beforeInitial = callback
    },
    atWorldStart(callback: () => Promise<void> | void) {
      duringWorldStart = async () => {
        await callback()
      }
    },
    run: () => client.startOffline('A', [3, 4]),
  }
}
test('actual startup defers only the joined PC, then requires its genuine allocation before readiness', async t => {
  const f = fixture(t)
  f.beforeInitial(() => {
    assert.equal(f.client.world.entityManager.entities.has('0'), false)
    assert.throws(
      () =>
        f.client.validateResourceAllocations(
          f.client.authorityState,
          f.map,
          f.client.world.entityManager.entities,
          new Map(),
        ),
      /resource actor/,
    )
  })
  await f.run()
  assert.equal(f.client.ready, true)
  assert.equal(f.client.player.base.type, 'Pc')
  assert.equal(f.client.player.id, '0')
  assert.equal(f.client.world.entityManager.entities.get('0') === f.client.player, true)
  assert.equal(f.client.world.entityManager.captureEntityAllocation(f.client.player).isCurrent(), true)
  assert.equal(f.client.player.map === f.map, true)
  assert.equal(f.trace.filter(row => row === 'joined').length, 1)
  assert.equal(f.trace.indexOf('initial-before-player') < f.trace.indexOf('allocate-player'), true)
  assert.equal(f.trace.indexOf('world-start') < f.trace.indexOf('client-start'), true)
})
test('an additional public actor resource row cannot borrow the joined PC startup deferral', async t => {
  const f = fixture(t)
  f.client.authorityState.actors.push({ id: 'other', location: [3, 4] })
  f.client.authorityState.resources.actors.push(reading('other'))
  await assert.rejects(f.run(), /resource actor/)
  assert.equal(f.client.ready, false)
  assert.equal(f.client.player === null, true)
  assert.equal(f.trace.includes('projection-apply'), false)
  assert.equal(f.trace.includes('allocate-player'), false)
})
test('an absent NPC allocation rejects the initial resource projection before any participant writes', async t => {
  const f = fixture(t)
  f.beforeInitial(() => {
    f.client.world.entityManager.entities.delete(f.npc.id)
  })
  await assert.rejects(f.run(), /resource actor/)
  assert.equal(f.client.ready, false)
  assert.equal(f.trace.includes('projection-apply'), false)
  // Restore the registered instance solely so generic fixture teardown can release it.
  f.client.world.entityManager.entities.set(f.npc.id, f.npc)
})
test('the final gate reads a newer snapshot delivered during world startup instead of the earlier packet', async t => {
  const f = fixture(t)
  f.atWorldStart(() => {
    f.client.authorityState = {
      ...packet(),
      revision: 2,
      resources: { ...packet().resources, actors: [reading('0'), reading('missing-current-npc')] },
    }
  })
  await assert.rejects(f.run(), /resource actor/)
  assert.equal(f.client.world.entityManager.entities.get('0') === f.client.player, true)
  assert.equal(f.client.ready, false)
  assert.equal(f.trace.includes('client-start'), false)
  assert.equal(f.trace.includes('joined'), false)
})
for (const mode of ['missing', 'wrong-id', 'wrong-type', 'wrong-map', 'unregistered'] as const) {
  test(`the final startup gate rejects a ${mode} controlled allocation before ready or Joined`, async t => {
    const f = fixture(t)
    f.atWorldStart(async () => {
      if (mode === 'missing') f.client.player = null
      if (mode === 'wrong-id') {
        const other = await f.client.world.entityManager.newEntity('other', { Base: { prototype: 990001 } })
        other.map = f.map
        f.client.player = other
      }
      if (mode === 'wrong-type') f.client.player.base.type = 'Npc'
      if (mode === 'wrong-map') f.client.player.map = { id: 'B' }
      if (mode === 'unregistered') f.client.world.entityManager.entities.delete('0')
    })
    await assert.rejects(f.run(), /controlled actor|allocation/)
    assert.equal(f.client.ready, false)
    assert.equal(f.trace.includes('client-start'), false)
    assert.equal(f.trace.includes('joined'), false)
    if (mode === 'unregistered') f.client.world.entityManager.entities.set('0', f.client.player)
  })
}
