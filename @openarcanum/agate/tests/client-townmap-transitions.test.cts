// SPDX-License-Identifier: GPL-3.0-or-later
// Actual ClientEngine transition methods with owned wire views and bounded
// structural world/render delegates. No renderer or native bootstrap claim.
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const output = await build({
    stdin: {
      contents: `export {default as ClientEngine} from './client/ClientEngine';
    export {default as Location} from './shared/Location';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-townmap-transitions.ts',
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
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(output.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function deferred<T = unknown>() {
  let resolve!: (value: T) => void, reject!: (error: unknown) => void
  const promise = new Promise<T>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}
const tick = () => new Promise<void>(resolve => setImmediate(resolve))
const savedAt = '2026-10-18T12:00:00.000Z'
const view = () => ({
  kind: 'townmap',
  supported: true,
  identity: 'a'.repeat(64),
  knownMaps: [{ id: 3, label: 'Owned place' }],
  selected: {
    id: 3,
    label: 'Owned place',
    geometry: { width: 4000, height: 2000, columns: 4, rows: 2, tileWidth: 250, tileHeight: 250 },
    cells: [{ index: 1, assetPath: 'asset://townmap/owned/owned000001.bmp' }],
    notes: [],
    currentCell: 1,
  },
})
function fixture() {
  const client: any = Object.create(api.ClientEngine.prototype),
    events = new EventEmitter()
  const requests: { actorId: string; id?: number; frame: any; ready: boolean; gate: ReturnType<typeof deferred> }[] = []
  const load = deferred<any>(),
    save = deferred<any>(),
    commands: string[] = []
  Object.assign(client, {
    gameEngine: { events },
    ready: true,
    stopped: false,
    mapLoading: false,
    mapActivationPending: false,
    mapGeneration: 0,
    activeMapEpoch: 1,
    mapPresentationQueue: [],
    townmapState: null,
    player: { id: '0', base: { location: new api.Location([4, 5]) } },
    map: { id: 'Owned map', objectGroup: {} },
    authorityState: {
      revision: 5,
      mutationRevision: 5,
      mapId: 'Owned map',
      mapEpoch: 1,
      scriptEpoch: 2,
      actors: [{ id: '0', location: [4, 5], movement: null, lastCommand: null }],
      checkpoint: { busy: false },
    },
    conversationSession: { invalidate() {}, resetTargets() {}, async fetchJournal() {} },
    authorityVisualReady: Promise.resolve(),
    groundVisualReady: Promise.resolve(),
    npcVisualReady: Promise.resolve(),
    scriptVisualReady: Promise.resolve(),
    nativeItemVisualReady: Promise.resolve(),
    nativeContainerVisualReady: Promise.resolve(),
  })
  client.player.map = client.map
  client.authority = {
    townmap(actorId: string, id?: number) {
      const gate = deferred()
      requests.push({ actorId, id, frame: { ...client.authorityState }, ready: client.townmapReadReady(), gate })
      return gate.promise
    },
    async combat(actorId: string) {
      assert.equal(actorId, '0')
      return {
        status: 'completed',
        revision: client.authorityState.revision,
        result: { kind: 'combat', supported: false },
      }
    },
    load(actorId: string) {
      assert.equal(actorId, '0')
      commands.push('load')
      return load.promise
    },
    save(actorId: string) {
      assert.equal(actorId, '0')
      commands.push('save')
      return save.promise
    },
  }
  const reply = (index: number, result: unknown = view()) => {
    const row = requests[index]!
    row.gate.resolve({
      ok: true,
      version: AUTHORITY_PROTOCOL_VERSION,
      id: index + 1,
      actorId: row.actorId,
      status: 'completed',
      revision: row.frame.revision,
      mapId: row.frame.mapId,
      mapEpoch: row.frame.mapEpoch,
      scriptEpoch: row.frame.scriptEpoch,
      result,
    })
  }
  const completion = (action: 'save' | 'load', id: number, epoch = client.authorityState.scriptEpoch) => {
    client.authorityState = {
      ...client.authorityState,
      revision: client.authorityState.revision + 1,
      scriptEpoch: epoch,
      actors: [
        {
          id: '0',
          location: [4, 5],
          movement: null,
          lastCommand: { id, type: action, status: 'completed', result: { kind: action, savedAt } },
        },
      ],
    }
    return { id, status: 'completed', result: { kind: action, savedAt } }
  }
  return { client, requests, load, save, commands, reply, completion }
}
async function open(f: ReturnType<typeof fixture>) {
  const pending = f.client.setTownmapOpen(true)
  f.reply(0)
  await pending
}

test('real checkpoint load expires old cells and ACK before waiting for completion and refetches only after all load guards clear', async () => {
  const f = fixture()
  await open(f)
  const old = f.client.refreshTownmap(),
    oldRejected = assert.rejects(old, /superseded/)
  assert.equal(f.client.townmapState.view.selected.cells.length, 1)
  const visual = deferred()
  f.client.authorityVisualReady = visual.promise
  const loading = f.client.requestCheckpoint('load')
  assert.equal(f.client.townmapState.view, null)
  assert.equal(f.requests.length, 2)
  assert.equal(f.client.townmapReadReady(), false)
  assert.deepEqual(f.commands, ['load'])
  f.reply(1)
  await oldRejected
  f.load.resolve(f.completion('load', 41, 3))
  await tick()
  assert.equal(f.client.checkpointPending.finishing, true)
  assert.equal(f.requests.length, 2, 'waiting for renderer readiness cannot refetch')
  visual.resolve(undefined)
  assert.deepEqual(await loading, { commandId: 41, kind: 'load', savedAt })
  assert.equal(f.client.checkpointRequest, null)
  assert.equal(f.client.checkpointPending, null)
  assert.equal(f.requests.length, 3, 'completion itself resumes the private pane without a Scene step')
  assert.equal(f.requests[2]!.ready, true)
  assert.equal(f.requests[2]!.frame.scriptEpoch, 3)
  const restored = view()
  restored.selected.cells = []
  delete (restored.selected as { currentCell?: number }).currentCell
  f.reply(2, restored)
  await tick()
  assert.equal(f.client.townmapState.view.selected.cells.length, 0, 'only fresh restored knowledge returns')
})

test('a failed admitted load refetches the still-current world instead of leaving the pane empty', async () => {
  const f = fixture()
  await open(f)
  const loading = f.client.requestCheckpoint('load'),
    rejected = assert.rejects(loading, { code: 'CHECKPOINT_NOT_FOUND' })
  assert.equal(f.client.townmapState.view, null)
  assert.equal(f.requests.length, 1)
  f.load.reject(Object.assign(new Error('No owned checkpoint'), { code: 'CHECKPOINT_NOT_FOUND' }))
  await rejected
  assert.equal(f.client.checkpointState.status, 'rejected')
  assert.equal(f.requests.length, 2)
  assert.equal(f.requests[1]!.frame.scriptEpoch, 2)
  assert.equal(f.requests[1]!.ready, true)
  f.reply(1)
  await tick()
  assert.equal(f.client.townmapState.status, 'ready')
})

test('save leaves approved images and an existing same-world read alive without adding a refetch', async () => {
  const f = fixture()
  await open(f)
  const cells = f.client.townmapState.view.selected.cells,
    pending = f.client.refreshTownmap()
  const saving = f.client.requestCheckpoint('save')
  assert.equal(f.client.townmapState.view.selected.cells === cells, true, 'save does not revoke knowledge')
  f.reply(1)
  await pending
  f.save.resolve(f.completion('save', 42))
  await saving
  assert.equal(f.requests.length, 2)
  assert.equal(f.client.townmapState.view.selected.cells.length, 1)
})

test('rejected load admission preserves a pending townmap read and never sends the checkpoint command', async () => {
  const f = fixture()
  await open(f)
  const cells = f.client.townmapState.view.selected.cells,
    pending = f.client.refreshTownmap()
  f.client.mapLoading = true
  await assert.rejects(f.client.requestCheckpoint('load'), { code: 'BUSY' })
  assert.deepEqual(f.commands, [])
  assert.equal(f.client.townmapState.view.selected.cells === cells, true)
  f.client.mapLoading = false
  f.reply(1)
  await pending
  assert.equal(f.client.townmapState.status, 'ready')
})

test('stopping during a failed load cannot resume a private townmap read', async () => {
  const f = fixture()
  await open(f)
  const loading = f.client.requestCheckpoint('load'),
    rejected = assert.rejects(loading, /stopped fixture/)
  f.client.stopped = true
  f.load.reject(new Error('stopped fixture'))
  await rejected
  assert.equal(f.requests.length, 1)
  assert.equal(f.client.townmapState.view, null)
})

function activation(f: ReturnType<typeof fixture>) {
  const { client } = f,
    gate = deferred(),
    destination = { id: 'Owned destination', objectGroup: {} },
    stages: string[] = []
  for (const key of [
    'npcPoses',
    'npcEntities',
    'npcDirections',
    'npcSpriteLoads',
    'scriptSpriteLoads',
    'scriptObjects',
  ])
    client[key] = new Map()
  client.world = {
    async loadMap(id: string) {
      assert.equal(id, destination.id)
      stages.push('load')
      await gate.promise
      return destination
    },
    placeEntity(entity: any, map: any, location: any) {
      entity.map = map
      entity.base.location.set([location.x, location.y])
      stages.push('place')
    },
  }
  client.scene = {
    retireMap() {
      stages.push('retire')
    },
    async addMap() {
      stages.push('map')
    },
    async addEntity() {
      stages.push('player')
    },
    sortGroup() {},
    setCameraLocation() {},
  }
  // Isolate the transition from NPC/ART intake: that separate pipeline is not
  // under test. The real activation method owns load/reset/busy/completion.
  client.applyCurrentAuthoritySnapshot = (frame: any) => {
    client.authorityState = frame
    stages.push('snapshot')
  }
  client.refreshInventory = async () => {
    assert.equal(client.mapActivationPending, true)
  }
  client.getCompanionSession = () => ({ async fetch() {} })
  client.authorityState = {
    ...client.authorityState,
    revision: 8,
    mapId: destination.id,
    mapEpoch: 2,
    scriptEpoch: 3,
    actors: [{ id: '0', location: [8, 9], movement: null, lastCommand: null }],
  }
  client.pendingMapSnapshot = client.authorityState
  return { gate, destination, stages }
}

test('real cached-map activation clears the previous pane and resumes new-context knowledge without a frame loop', async () => {
  const f = fixture()
  await open(f)
  const old = f.client.refreshTownmap(),
    oldRejected = assert.rejects(old, /superseded/)
  const a = activation(f)
  Reflect.get(f.client, 'activateAuthorityMap').call(f.client)
  assert.equal(f.client.mapLoading, true)
  assert.equal(f.client.mapActivationPending, true)
  assert.equal(f.client.townmapState.view, null)
  assert.equal(f.requests.length, 2)
  f.reply(1)
  await oldRejected
  assert.equal(f.requests.length, 2)
  a.gate.resolve(undefined)
  await f.client.mapVisualReady
  assert.equal(f.client.map === a.destination, true, 'cached destination allocation is retained')
  assert.equal(f.client.mapLoading, false)
  assert.equal(f.client.mapActivationPending, false)
  assert.deepEqual(a.stages, ['retire', 'load', 'place', 'map', 'player', 'snapshot'])
  assert.equal(f.requests.length, 3)
  assert.equal(f.requests[2]!.ready, true)
  assert.equal(f.requests[2]!.frame.mapId, 'Owned destination')
  assert.equal(f.requests[2]!.frame.mapEpoch, 2)
  f.reply(2)
  await tick()
  assert.equal(f.client.townmapState.status, 'ready')
})

test('a retired map activation cannot resume townmap reads after client stop', async () => {
  const f = fixture()
  await open(f)
  const a = activation(f)
  Reflect.get(f.client, 'activateAuthorityMap').call(f.client)
  f.client.stopped = true
  f.client.mapGeneration++
  a.gate.resolve(undefined)
  await f.client.mapVisualReady
  assert.equal(f.requests.length, 1)
  assert.equal(f.client.townmapState.view, null)
  assert.deepEqual(a.stages, ['retire', 'load'])
})
