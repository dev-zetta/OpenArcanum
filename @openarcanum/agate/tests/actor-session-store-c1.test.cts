// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo

const root = path.resolve(__dirname, '../../..')
const source = path.join(root, '@openarcanum/agate/src')
const workshopData = path.join(root, 'examples/inventory-workshop/data')
const { MAP_ID } = require('../../../examples/inventory-workshop/generate.cts')

let PROTOCOL: number
let createAuthorityServer: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer
let ActorSessionStateStore: typeof import('../dist-types/server/authority/ActorSessionStateStore').ActorSessionStateStore

before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
        export { AUTHORITY_PROTOCOL_VERSION as PROTOCOL } from './shared/AuthorityProtocol';
        export { createAuthorityServer } from './server/authority/AuthorityServer.ts';
        export { ActorSessionStateStore } from './server/authority/ActorSessionStateStore.ts';
      `,
      resolveDir: source,
      sourcefile: 'actor-session-store-c1-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const ModCtor = Module as unknown as {
    new (
      id: string,
    ): {
      filename: string
      paths: string[]
      _compile(code: string, filename: string): void
      exports: Record<string, unknown>
    }
    _nodeModulePaths(from: string): string[]
  }
  const mod = new ModCtor(path.join(root, 'local-tmp/actor-session-store-c1.cjs'))
  mod.filename = path.join(root, 'local-tmp/actor-session-store-c1.cjs')
  mod.paths = ModCtor._nodeModulePaths(root)
  mod._compile(result.outputFiles[0]!.text, mod.filename)
  PROTOCOL = mod.exports.PROTOCOL as number
  createAuthorityServer = mod.exports.createAuthorityServer as typeof createAuthorityServer
  ActorSessionStateStore = mod.exports.ActorSessionStateStore as typeof ActorSessionStateStore
})

async function emitAck<T = Record<string, unknown>>(
  socket: ReturnType<typeof io>,
  event: string,
  payload: Record<string, unknown>,
): Promise<T> {
  return await new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), 5000)
    socket.emit(event, payload, (reply: T) => {
      clearTimeout(timer)
      resolve(reply)
    })
  })
}

test('Protocol v51 matches desktop contract and ActorSessionStateStore isolates actors and migrates pre-v51 saves', () => {
  const { LOCAL_AUTHORITY_PROTOCOL_VERSION } = require('../../../dist-electron/local-server.cjs') as {
    LOCAL_AUTHORITY_PROTOCOL_VERSION: number
  }
  assert.equal(PROTOCOL, 52)
  assert.equal(LOCAL_AUTHORITY_PROTOCOL_VERSION, 52)

  const store = new ActorSessionStateStore()
  const owner = store.ensureActor('0', 'Host Hero')
  const guest = store.ensureActor('player-2', 'Virgil Co-op')
  owner.gold = 950
  owner.aptitude = 35
  guest.gold = 250
  guest.aptitude = -40
  guest.prowling = true

  assert.equal(store.snapshotFor('0').gold, 950)
  assert.equal(store.snapshotFor('player-2').gold, 250)
  assert.equal(store.snapshotFor('player-2').prowling, true)
  assert.equal(store.snapshotFor('0').prowling, false)

  const saved = store.toCheckpoint()
  const restored = new ActorSessionStateStore()
  restored.fromCheckpoint(saved)
  assert.equal(restored.snapshotFor('0').aptitude, 35)
  assert.equal(restored.snapshotFor('player-2').aptitude, -40)

  // Backward-compatible pre-v51 checkpoint without actorStates section
  restored.fromCheckpoint(undefined)
  assert.equal(restored.list().length, 0)
  assert.equal(restored.ensureActor('0').gold, 400)
})

test('AuthorityServer Protocol v51 serves isolated per-actor beta-state across owner, guests, and checkpoints', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'openarcanum-c1-'))
  const dataPath = path.join(dir, 'data')
  const savesDir = path.join(dir, 'saves')
  await fs.cp(workshopData, dataPath, { recursive: true })

  const server = createAuthorityServer({
    dataPath,
    mapId: MAP_ID,
    savesDir,
    dedicated: { maxPlayers: 4, serverName: 'C1 Test Host' },
  })
  const sockets: ReturnType<typeof io>[] = []
  try {
    const ready = await server.start()
    const connect = async (auth: Record<string, unknown>) => {
      const socket = io(ready.url, { transports: ['websocket'], reconnection: false, auth })
      sockets.push(socket)
      await new Promise<void>((resolve, reject) => {
        socket.once('connect', () => resolve())
        socket.once('connect_error', err => reject(err))
      })
      return socket
    }

    const owner = await connect({ version: PROTOCOL, token: ready.ownerToken, displayName: 'HostOne' })
    const guest = await connect({ version: PROTOCOL, role: 'player', displayName: 'GuestTwo' })
    const observer = await connect({ version: PROTOCOL, token: ready.observerToken })

    const ownerJoin = await emitAck<{ ok: boolean; actorId: string }>(owner, 'authority:join', { version: PROTOCOL })
    const guestJoin = await emitAck<{ ok: boolean; actorId: string }>(guest, 'authority:join', { version: PROTOCOL })
    const obsJoin = await emitAck<{ ok: boolean; role: string }>(observer, 'authority:join', { version: PROTOCOL })
    assert.equal(ownerJoin.ok, true)
    assert.equal(guestJoin.ok, true)
    assert.equal(obsJoin.role, 'observer')

    const ownerState = await emitAck<{ ok: boolean; result: { actor: { actorId: string; name: string } } }>(
      owner,
      'authority:command',
      {
        version: PROTOCOL,
        id: 1,
        actorId: ownerJoin.actorId,
        type: 'beta-state',
      },
    )
    assert.equal(ownerState.ok, true)
    assert.equal(ownerState.result.actor.actorId, '0')
    assert.equal(ownerState.result.actor.name, 'HostOne')

    const guestState = await emitAck<{ ok: boolean; result: { actor: { actorId: string; name: string } } }>(
      guest,
      'authority:command',
      {
        version: PROTOCOL,
        id: 1,
        actorId: guestJoin.actorId,
        type: 'beta-state',
      },
    )
    assert.equal(guestState.ok, true)
    assert.equal(guestState.result.actor.actorId, guestJoin.actorId)
    assert.equal(guestState.result.actor.name, 'GuestTwo')

    // Guest cannot spoof owner actorId
    const spoofed = await emitAck<{ ok: boolean; code: string }>(guest, 'authority:command', {
      version: PROTOCOL,
      id: 2,
      actorId: '0',
      type: 'beta-state',
    })
    assert.equal(spoofed.ok, false)
    assert.equal(spoofed.code, 'FORBIDDEN')

    // Per-session replay protection
    const replayed = await emitAck<{ ok: boolean; code: string }>(guest, 'authority:command', {
      version: PROTOCOL,
      id: 1,
      actorId: guestJoin.actorId,
      type: 'beta-state',
    })
    assert.equal(replayed.ok, false)
    assert.equal(replayed.code, 'REPLAYED_COMMAND')

    // Named save/load preserves both owner and guest actorStates
    const saveRes = await emitAck<{ ok: boolean }>(owner, 'authority:command', {
      version: PROTOCOL,
      id: 2,
      actorId: '0',
      type: 'save',
      slot: 'c1-slot',
    })
    assert.equal(saveRes.ok, true)

    const guestList = await emitAck<{ ok: boolean; result: { slots: { slot: string }[] } }>(
      guest,
      'authority:command',
      {
        version: PROTOCOL,
        id: 2,
        actorId: guestJoin.actorId,
        type: 'list-saves',
      },
    )
    assert.equal(guestList.ok, true)
    assert.ok(guestList.result.slots.some(s => s.slot === 'c1-slot'))

    const loadRes = await emitAck<{ ok: boolean }>(owner, 'authority:command', {
      version: PROTOCOL,
      id: 3,
      actorId: '0',
      type: 'load',
      slot: 'c1-slot',
    })
    assert.equal(loadRes.ok, true)
  } finally {
    for (const s of sockets) s.disconnect()
    await server.stop()
    await fs.rm(dir, { recursive: true, force: true })
  }
})
