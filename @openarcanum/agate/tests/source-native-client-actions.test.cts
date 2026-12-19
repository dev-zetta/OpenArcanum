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
  const result = await build({
    stdin: {
      contents: `export {default as ClientEngine} from './client/ClientEngine';export {default as AuthorityClient} from './client/network/AuthorityClient';export {AUTHORITY_PROTOCOL_VERSION as VERSION} from './shared/AuthorityProtocol';`,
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
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
// Controlled transport/presentation ports verify client decisions; they never
// stand in for a real Source World or native execution in gameplay evidence.
function transport(reply: (payload: any) => unknown) {
  const authority = new api.AuthorityClient(
      { url: 'http://127.0.0.1:1', token: 'owned', protocolVersion: api.VERSION },
      { onSnapshot() {}, onError() {} },
    ),
    calls: any[] = []
  authority.snapshot = { mapId: 'A', mapEpoch: 2, scriptEpoch: 3, revision: 4, mutationRevision: 4 }
  authority.socket = {
    connected: true,
    timeout() {
      return this
    },
    emitWithAck(_event: string, payload: any) {
      calls.push(payload)
      return Promise.resolve().then(() => reply(payload))
    },
  }
  return { authority, calls }
}
const stale = (p: any) => ({
  ok: false,
  version: api.VERSION,
  id: p.id,
  code: 'STALE_REVISION',
  message: 'Refresh inventory',
  reason: 'Refresh inventory',
  revision: 5,
  mapId: 'A',
  mapEpoch: 2,
})
test('Source combat intentions carry the approved world lifetime; owned commands keep their revision contract', async () => {
  for (const source of [false, true]) {
    const f = transport(p => ({
      ok: true,
      version: api.VERSION,
      id: p.id,
      revision: 5,
      status: 'completed',
      mapId: 'A',
      mapEpoch: 2,
    }))
    f.authority.snapshot.actors = [
      { id: '0', ...(source ? { sourcePose: { screenOffset: [0, 0], direction: 3, animation: null } } : {}) },
    ]
    await f.authority.combatMode('0', true, 4)
    await f.authority.attack('0', 'target', 4)
    await f.authority.cancelAttack('0', 4)
    assert.equal(f.calls.length, 3)
    for (const p of f.calls) {
      assert.equal(p.expectedRevision, 4)
      assert.equal(Object.hasOwn(p, 'scriptEpoch'), source)
      if (source) assert.equal(p.scriptEpoch, 3)
    }
    f.authority.snapshot.scriptEpoch = 4
    await f.authority.combatMode('0', false, 5)
    assert.equal(f.calls.at(-1).scriptEpoch, source ? 4 : undefined)
  }
})
test('stance never automatically retries a stale refusal or an uncertain acknowledgement', async () => {
  for (const mode of ['stale', 'uncertain', 'committed']) {
    const f = transport(p => {
      if (mode === 'uncertain') throw Object.assign(Error('timeout'), { code: 'STALE_REVISION' })
      return { ...stale(p), code: mode === 'committed' ? 'COMBAT_MODE_COMMITTED' : 'STALE_REVISION' }
    })
    f.authority.snapshot.actors = [{ id: '0', sourcePose: { screenOffset: [0, 0], direction: 3, animation: null } }]
    const c = Object.create(api.ClientEngine.prototype)
    c.changeEquipment = (_action: string, _item: unknown, _slot: unknown, enabled: boolean) =>
      f.authority.combatMode('0', enabled, 4)
    await assert.rejects(c.setCombatMode(true))
    assert.equal(f.calls.length, 1)
  }
})
function checkpointClient() {
  const c = Object.create(api.ClientEngine.prototype),
    camera: any[] = [],
    location = { x: 84163, y: 90219 }
  let release!: () => void
  const graphics = new Promise<void>(resolve => {
      release = resolve
    }),
    actor = {
      id: '0',
      sourcePose: { screenOffset: [0, 0], direction: 3, animation: null },
      lastCommand: { id: 1, type: 'load', status: 'completed', result: { kind: 'load', savedAt: 'owned' } },
    }
  Object.assign(c, {
    ready: true,
    stopped: false,
    player: { id: '0', base: { location } },
    authorityState: { actors: [actor] },
    gameEngine: { events: new EventEmitter() },
    scene: {
      setCameraLocation(p: any) {
        camera.push(p === location)
      },
    },
    authorityVisualReady: graphics,
    authority: {
      async load() {
        return { id: 1, status: 'completed', result: { kind: 'load', savedAt: 'owned' } }
      },
    },
    assertAuthorityCommandReady() {},
    invalidateConversation() {},
    clearContainerInspection() {},
    getCombatSession() {
      return { async fetch() {} }
    },
  })
  return { c, camera, release }
}
test('Source checkpoint Load centers the viewport after committed artwork, using actual restored placement', async () => {
  const f = checkpointClient(),
    pending = f.c.loadCheckpoint()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(f.camera.length, 0)
  f.release()
  await pending
  assert.deepEqual(f.camera, [true])
  assert.equal(f.c.checkpointState.status, 'completed')
})
test('rejected checkpoint Load never changes the viewport', async () => {
  const f = checkpointClient()
  f.c.authority.load = async () => {
    throw Error('Rejected Load')
  }
  f.release()
  await assert.rejects(f.c.loadCheckpoint(), /Rejected Load/)
  assert.equal(f.camera.length, 0)
})
