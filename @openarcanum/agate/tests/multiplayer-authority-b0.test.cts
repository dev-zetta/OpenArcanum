// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { spawn } = require('node:child_process') as typeof import('node:child_process')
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
const travelData = path.join(root, 'examples/travel-workshop/data')
const { MAP_ID, GROUND_ITEM_ID } = require('../../../examples/inventory-workshop/generate.cts')
const { CAMP_MAP, EXPEDITION_MAP, CAMP_EXIT_ID } = require('../../../examples/travel-workshop/generate.cts')

let PROTOCOL: number
let createAuthorityServer: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer

before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
        export { AUTHORITY_PROTOCOL_VERSION as PROTOCOL } from './shared/AuthorityProtocol';
        export { createAuthorityServer } from './server/authority/AuthorityServer.ts';
      `,
      resolveDir: source,
      sourcefile: 'multiplayer-authority-b0-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(path.join(__dirname, 'multiplayer-authority-b0-bundle.cjs'), module)
  compiled.filename = path.join(__dirname, 'multiplayer-authority-b0-bundle.cjs')
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  PROTOCOL = compiled.exports.PROTOCOL
  createAuthorityServer = compiled.exports.createAuthorityServer
})

interface TestClient {
  socket: ReturnType<typeof io>
  snapshots: Record<string, unknown>[]
  chats: {
    version: number
    message: { id: number; senderId: string; senderName: string; channel: string; text: string }
  }[]
  kicked: { reason: string }[]
}

async function connectSocket(url: string, auth: Record<string, unknown>): Promise<TestClient> {
  const socket = io(url, { transports: ['websocket'], reconnection: false, auth })
  const snapshots: Record<string, unknown>[] = []
  const chats: TestClient['chats'] = []
  const kicked: TestClient['kicked'] = []
  socket.on('authority:snapshot', (snap: Record<string, unknown>) => snapshots.push(snap))
  socket.on('authority:chat', (msg: TestClient['chats'][number]) => chats.push(msg))
  socket.on('authority:kicked', (ev: { reason: string }) => kicked.push(ev))
  await new Promise<void>((resolve, reject) => {
    socket.once('connect', () => resolve())
    socket.once('connect_error', err => reject(err))
  })
  return { socket, snapshots, chats, kicked }
}

async function expectConnectError(url: string, auth: Record<string, unknown>, expectedCode: string): Promise<void> {
  const socket = io(url, { transports: ['websocket'], reconnection: false, auth })
  try {
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', () => reject(new Error(`Expected connect_error ${expectedCode} but connected`)))
      socket.once('connect_error', (err: Error & { data?: { code?: string } }) => {
        try {
          assert.equal(err.data?.code, expectedCode)
          resolve()
        } catch (assertionError) {
          reject(assertionError)
        }
      })
    })
  } finally {
    socket.disconnect()
  }
}

function emitAck<T = Record<string, unknown>>(
  socket: ReturnType<typeof io>,
  event: string,
  payload: Record<string, unknown>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event} ack`)), 6000)
    socket.emit(event, payload, (reply: T) => {
      clearTimeout(timer)
      resolve(reply)
    })
  })
}

test('multiplayer handshake enforces manifestHash, password, observer policy, capacity, chat, racing pickup, reconnect and kick/ban', {
  timeout: 25000,
}, async t => {
  const dataPath = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-b0-coop-'))
  await fs.cp(workshopData, dataPath, { recursive: true })
  const savesDir = path.join(dataPath, 'multi-saves')
  const manifestHash = 'b'.repeat(64)
  const server = createAuthorityServer({
    dataPath,
    mapId: MAP_ID,
    tickMs: 25,
    savesDir,
    dedicated: {
      bindHost: '127.0.0.1',
      maxPlayers: 2,
      serverName: 'Shrouded Hills B0 Test',
      password: 'arcanum-beta-secret',
      manifestHash,
      allowObservers: true,
      saveOnShutdown: true,
    },
  })
  const sockets: ReturnType<typeof io>[] = []
  t.after(async () => {
    for (const s of sockets) s.disconnect()
    await server.stop()
    await fs.rm(dataPath, { recursive: true, force: true })
  })

  const ready = await server.start()
  assert.equal(ready.maxPlayers, 2)
  assert.equal(ready.passwordProtected, true)
  assert.equal(ready.manifestHash, manifestHash)

  // Handshake rejections: manifest mismatch and wrong password.
  await expectConnectError(
    ready.url,
    { version: PROTOCOL, role: 'player', password: 'arcanum-beta-secret', manifestHash: 'c'.repeat(64) },
    'MANIFEST_MISMATCH',
  )
  await expectConnectError(
    ready.url,
    { version: PROTOCOL, role: 'player', password: 'wrong', manifestHash },
    'INVALID_PASSWORD',
  )

  // Owner, guest, and observer connect cleanly.
  const owner = await connectSocket(ready.url, {
    version: PROTOCOL,
    token: ready.ownerToken,
    manifestHash,
    displayName: 'HostOne',
  })
  const guest = await connectSocket(ready.url, {
    version: PROTOCOL,
    role: 'player',
    password: 'arcanum-beta-secret',
    manifestHash,
    displayName: 'Virgil',
  })
  const observer = await connectSocket(ready.url, { version: PROTOCOL, token: ready.observerToken, manifestHash })
  sockets.push(owner.socket, guest.socket, observer.socket)

  const ownerJoin = await emitAck<{
    ok: boolean
    actorId: string
    snapshot: { players: unknown[]; interestRegions: unknown[] }
  }>(owner.socket, 'authority:join', { version: PROTOCOL, manifestHash })
  assert.equal(ownerJoin.ok, true)
  assert.equal(ownerJoin.actorId, '0')

  const guestJoin = await emitAck<{
    ok: boolean
    role: string
    playerId: string
    actorId: string
    resumeToken: string
    resumed: boolean
    snapshot: { actors: { id: string }[]; interestRegions: unknown[] }
  }>(guest.socket, 'authority:join', { version: PROTOCOL, manifestHash })
  assert.equal(guestJoin.ok, true)
  assert.equal(guestJoin.role, 'player')
  assert.equal(guestJoin.actorId, 'pc-2')
  assert.equal(guestJoin.resumed, false)
  assert.ok(guestJoin.resumeToken.length >= 64)
  assert.ok(guestJoin.snapshot.actors.some(a => a.id === '0'))
  assert.ok(guestJoin.snapshot.actors.some(a => a.id === 'pc-2'))
  assert.ok(guestJoin.snapshot.interestRegions.length >= 1)

  const observerJoin = await emitAck<{ ok: boolean; role: string }>(observer.socket, 'authority:join', {
    version: PROTOCOL,
    manifestHash,
  })
  assert.equal(observerJoin.ok, true)
  assert.equal(observerJoin.role, 'observer')

  // Third player rejected with SERVER_FULL (maxPlayers = 2: owner + 1 guest).
  const third = await connectSocket(ready.url, {
    version: PROTOCOL,
    role: 'player',
    password: 'arcanum-beta-secret',
    manifestHash,
    displayName: 'Extra',
  })
  sockets.push(third.socket)
  const thirdJoin = await emitAck<{ ok: boolean; code: string }>(third.socket, 'authority:join', {
    version: PROTOCOL,
    manifestHash,
  })
  assert.equal(thirdJoin.ok, false)
  assert.equal(thirdJoin.code, 'SERVER_FULL')
  third.socket.disconnect()

  // Observer cannot send commands.
  const obsMove = await emitAck<{ ok: boolean; code: string }>(observer.socket, 'authority:command', {
    version: PROTOCOL,
    id: 1,
    actorId: '0',
    type: 'move',
    target: [5, 4],
  })
  assert.equal(obsMove.ok, false)
  assert.equal(obsMove.code, 'FORBIDDEN')

  // Guest cannot control owner's actorId.
  const wrongActor = await emitAck<{ ok: boolean; code: string }>(guest.socket, 'authority:command', {
    version: PROTOCOL,
    id: 1,
    actorId: '0',
    type: 'move',
    target: [5, 4],
  })
  assert.equal(wrongActor.ok, false)
  assert.equal(wrongActor.code, 'FORBIDDEN')

  // Guest moves on a valid tile and is rejected on a blocked tile.
  const guestMove = await emitAck<{ ok: boolean; status: string; revision: number }>(
    guest.socket,
    'authority:command',
    { version: PROTOCOL, id: 1, actorId: guestJoin.actorId, type: 'move', target: [5, 5] },
  )
  assert.equal(guestMove.ok, true)
  const guestBlocked = await emitAck<{ ok: boolean; code: string }>(guest.socket, 'authority:command', {
    version: PROTOCOL,
    id: 2,
    actorId: guestJoin.actorId,
    type: 'move',
    target: [999, 999],
  })
  assert.equal(guestBlocked.ok, false)
  assert.equal(guestBlocked.code, 'BLOCKED')

  // Server-relayed chat between owner and guest, received by observer too.
  const chat1 = await emitAck<{ ok: boolean; result: { kind: string; message: { text: string; senderName: string } } }>(
    owner.socket,
    'authority:command',
    { version: PROTOCOL, id: 1, actorId: '0', type: 'chat', channel: 'party', text: 'Meet at the bridge!' },
  )
  assert.equal(chat1.ok, true)
  assert.equal(chat1.result.message.text, 'Meet at the bridge!')
  const chat2 = await emitAck<{ ok: boolean }>(guest.socket, 'authority:command', {
    version: PROTOCOL,
    id: 3,
    actorId: guestJoin.actorId,
    type: 'chat',
    channel: 'global',
    text: 'On my way.',
  })
  assert.equal(chat2.ok, true)
  await new Promise(resolve => setTimeout(resolve, 60))
  assert.ok(observer.chats.some(entry => entry.message.text === 'Meet at the bridge!'))
  assert.ok(owner.chats.some(entry => entry.message.text === 'On my way.'))

  // Atomic race for the ground pebble: owner and guest submit on the exact same revision.
  const currentRev = server.revision
  const [raceOwner, raceGuest] = await Promise.all([
    emitAck<{ ok: boolean; code?: string }>(owner.socket, 'authority:command', {
      version: PROTOCOL,
      id: 2,
      actorId: '0',
      type: 'pickup',
      targetId: GROUND_ITEM_ID,
      expectedRevision: currentRev,
    }),
    emitAck<{ ok: boolean; code?: string }>(guest.socket, 'authority:command', {
      version: PROTOCOL,
      id: 4,
      actorId: guestJoin.actorId,
      type: 'pickup',
      targetId: GROUND_ITEM_ID,
      expectedRevision: currentRev,
    }),
  ])
  const winners = [raceOwner, raceGuest].filter(r => r.ok)
  const losers = [raceOwner, raceGuest].filter(r => !r.ok)
  assert.equal(winners.length, 1, 'Exactly one racing client may claim the ground item')
  assert.equal(losers.length, 1)
  assert.ok(['STALE_REVISION', 'UNKNOWN_ITEM', 'OUT_OF_RANGE'].includes(losers[0]!.code ?? ''))

  // Disconnect guest and reconnect with resumeToken: preserves exact position & nextCommandId.
  guest.socket.disconnect()
  await new Promise(resolve => setTimeout(resolve, 60))
  const guestReconnected = await connectSocket(ready.url, {
    version: PROTOCOL,
    role: 'player',
    password: 'arcanum-beta-secret',
    manifestHash,
    resumeToken: guestJoin.resumeToken,
  })
  sockets.push(guestReconnected.socket)
  const resumeJoin = await emitAck<{
    ok: boolean
    resumed: boolean
    actorId: string
    nextCommandId: number
    chatHistory: unknown[]
    snapshot: { actors: { id: string; location: number[] }[] }
  }>(guestReconnected.socket, 'authority:join', { version: PROTOCOL, manifestHash, resumeToken: guestJoin.resumeToken })
  assert.equal(resumeJoin.ok, true)
  assert.equal(resumeJoin.resumed, true)
  assert.equal(resumeJoin.actorId, guestJoin.actorId)
  assert.equal(resumeJoin.nextCommandId, 5)
  assert.ok(resumeJoin.chatHistory.length >= 2)
  const restoredActor = resumeJoin.snapshot.actors.find(a => a.id === guestJoin.actorId)!
  assert.deepEqual(restoredActor.location, [5, 5])

  // Multi-slot save, list, delete, and named-slot restore of both players.
  const saveNamed = await emitAck<{ ok: boolean; result: { slot: string } }>(owner.socket, 'authority:command', {
    version: PROTOCOL,
    id: 3,
    actorId: '0',
    type: 'save',
    slot: 'co-op-checkpoint',
  })
  assert.equal(saveNamed.ok, true)
  assert.equal(saveNamed.result.slot, 'co-op-checkpoint')

  const saveQuick = await emitAck<{ ok: boolean }>(owner.socket, 'authority:command', {
    version: PROTOCOL,
    id: 4,
    actorId: '0',
    type: 'save',
    slot: 'quicksave',
  })
  assert.equal(saveQuick.ok, true)

  const listed = await emitAck<{ ok: boolean; result: { slots: { slot: string }[] } }>(
    owner.socket,
    'authority:command',
    { version: PROTOCOL, id: 5, actorId: '0', type: 'list-saves' },
  )
  assert.equal(listed.ok, true)
  assert.ok(listed.result.slots.some(s => s.slot === 'co-op-checkpoint'))
  assert.ok(listed.result.slots.some(s => s.slot === 'quicksave'))

  const deleted = await emitAck<{ ok: boolean }>(owner.socket, 'authority:command', {
    version: PROTOCOL,
    id: 6,
    actorId: '0',
    type: 'delete-save',
    slot: 'quicksave',
  })
  assert.equal(deleted.ok, true)

  // Move guest away (including optional boolean runRequested sent on pcMotion worlds), then load named slot to restore [5, 5].
  assert.equal(
    (
      await emitAck<{ ok: boolean }>(guestReconnected.socket, 'authority:command', {
        version: PROTOCOL,
        id: 5,
        actorId: guestJoin.actorId,
        type: 'move',
        target: [6, 5],
        runRequested: true,
      })
    ).ok,
    true,
  )
  assert.equal(
    (
      await emitAck<{ ok: boolean; code?: string }>(guestReconnected.socket, 'authority:command', {
        version: PROTOCOL,
        id: 6,
        actorId: guestJoin.actorId,
        type: 'move',
        target: [6, 5],
        runRequested: 'fast',
      })
    ).code,
    'INVALID_COMMAND',
  )
  assert.equal(
    (
      await emitAck<{ ok: boolean }>(owner.socket, 'authority:command', {
        version: PROTOCOL,
        id: 7,
        actorId: '0',
        type: 'load',
        slot: 'co-op-checkpoint',
      })
    ).ok,
    true,
  )
  assert.deepEqual(server.sessions.getByActorId(guestJoin.actorId)?.location, [5, 5])

  // Host kicks then bans guest.
  const kickRes = await emitAck<{ ok: boolean }>(owner.socket, 'authority:command', {
    version: PROTOCOL,
    id: 8,
    actorId: '0',
    type: 'kick-player',
    playerId: guestJoin.playerId,
  })
  assert.equal(kickRes.ok, true)
  await new Promise(resolve => setTimeout(resolve, 60))
  assert.equal(guestReconnected.socket.connected, false)

  const banRes = await emitAck<{ ok: boolean }>(owner.socket, 'authority:command', {
    version: PROTOCOL,
    id: 9,
    actorId: '0',
    type: 'ban-player',
    playerId: guestJoin.playerId,
  })
  assert.equal(banRes.ok, true)
  await expectConnectError(
    ready.url,
    {
      version: PROTOCOL,
      role: 'player',
      password: 'arcanum-beta-secret',
      manifestHash,
      resumeToken: guestJoin.resumeToken,
    },
    'BANNED',
  )

  // Graceful shutdown autosave creates autosave.json and restores cleanly in a fresh server.
  owner.socket.disconnect()
  observer.socket.disconnect()
  await server.stop()
  const autosaveStat = await fs.stat(path.join(savesDir, 'autosave.json'))
  assert.ok(autosaveStat.size > 100)

  const restarted = createAuthorityServer({
    dataPath,
    mapId: MAP_ID,
    tickMs: 25,
    savesDir,
    dedicated: { maxPlayers: 2, serverName: 'Restarted Server' },
  })
  t.after(() => restarted.stop())
  const restartedReady = await restarted.start()
  const owner2 = await connectSocket(restartedReady.url, { version: PROTOCOL, token: restartedReady.ownerToken })
  sockets.push(owner2.socket)
  assert.equal((await emitAck<{ ok: boolean }>(owner2.socket, 'authority:join', { version: PROTOCOL })).ok, true)
  const loadAuto = await emitAck<{ ok: boolean; result: { slot: string } }>(owner2.socket, 'authority:command', {
    version: PROTOCOL,
    id: 1,
    actorId: '0',
    type: 'load',
    slot: 'autosave',
  })
  assert.equal(loadAuto.ok, true)
  assert.equal(loadAuto.result.slot, 'autosave')
})

test('multi-map concurrency lets players occupy different maps with scoped snapshots and interest regions', {
  timeout: 20000,
}, async t => {
  const dataPath = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-b0-multimap-'))
  await fs.cp(travelData, dataPath, { recursive: true })
  const server = createAuthorityServer({
    dataPath,
    mapId: CAMP_MAP,
    tickMs: 25,
    dedicated: { maxPlayers: 3, serverName: 'Multi-Map Test' },
  })
  const sockets: ReturnType<typeof io>[] = []
  t.after(async () => {
    for (const s of sockets) s.disconnect()
    await server.stop()
    await fs.rm(dataPath, { recursive: true, force: true })
  })

  const ready = await server.start()
  const owner = await connectSocket(ready.url, { version: PROTOCOL, token: ready.ownerToken })
  const guest = await connectSocket(ready.url, { version: PROTOCOL, role: 'player', displayName: 'Scout' })
  sockets.push(owner.socket, guest.socket)

  assert.equal((await emitAck<{ ok: boolean }>(owner.socket, 'authority:join', { version: PROTOCOL })).ok, true)
  const guestJoin = await emitAck<{ ok: boolean; actorId: string }>(guest.socket, 'authority:join', {
    version: PROTOCOL,
  })
  assert.equal(guestJoin.ok, true)

  const travelRes = await emitAck<{ ok: boolean; result: { mapId: string } }>(guest.socket, 'authority:command', {
    version: PROTOCOL,
    id: 1,
    actorId: guestJoin.actorId,
    mapEpoch: 1,
    type: 'travel',
    targetId: CAMP_EXIT_ID,
    expectedRevision: server.revision,
  })
  assert.equal(travelRes.ok, true)
  assert.equal(travelRes.result.mapId, EXPEDITION_MAP)

  await new Promise(resolve => setTimeout(resolve, 60))
  const latestOwner = owner.snapshots.at(-1) as {
    mapId: string
    actors: { id: string }[]
    players: { actorId: string; mapId: string }[]
    interestRegions: unknown[]
  }
  const latestGuest = guest.snapshots.at(-1) as {
    mapId: string
    actors: { id: string }[]
    players: { actorId: string; mapId: string }[]
    interestRegions: unknown[]
  }
  assert.equal(latestOwner.mapId, CAMP_MAP)
  assert.equal(latestGuest.mapId, EXPEDITION_MAP)
  assert.equal(
    latestOwner.actors.some(a => a.id === guestJoin.actorId),
    false,
    'Guest on Expedition map should not appear in Camp actor list',
  )
  assert.equal(
    latestGuest.actors.some(a => a.id === guestJoin.actorId),
    true,
  )
  assert.equal(latestOwner.players.find(p => p.actorId === guestJoin.actorId)?.mapId, EXPEDITION_MAP)
  assert.equal(latestGuest.interestRegions.length, 1)
})

test('display-free dedicated server CLI boots without Electron, serves co-op clients and writes shutdown autosave', {
  timeout: 25000,
}, async t => {
  const work = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-b0-dedicated-cli-'))
  const dataPath = path.join(work, 'data')
  const savesDir = path.join(work, 'saves')
  const sessionFile = path.join(work, 'session.json')
  await fs.cp(workshopData, dataPath, { recursive: true })
  const authorityEntry = path.join(root, '@openarcanum/agate/dist/authority.cjs')

  const child = spawn(
    process.execPath,
    [
      '--max-old-space-size=512',
      '--max-semi-space-size=8',
      authorityEntry,
      '--data-path',
      dataPath,
      '--map-id',
      MAP_ID,
      '--host',
      '127.0.0.1',
      '--port',
      '0',
      '--max-players',
      '4',
      '--server-name',
      'Headless Dedicated CLI',
      '--saves-dir',
      savesDir,
      '--save-on-shutdown',
      '--session-file',
      sessionFile,
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  )

  let output = ''
  child.stdout.on('data', chunk => {
    output += chunk.toString()
  })
  child.stderr.on('data', chunk => {
    output += chunk.toString()
  })

  t.after(async () => {
    if (child.exitCode === null) child.kill('SIGKILL')
    await fs.rm(work, { recursive: true, force: true })
  })

  // Wait for private session file to appear.
  let session: { url: string; maxPlayers: number; serverName: string } | undefined
  for (let i = 0; i < 80; i++) {
    try {
      const raw = await fs.readFile(sessionFile, 'utf8')
      session = JSON.parse(raw)
      break
    } catch {
      if (child.exitCode !== null) throw new Error(`Dedicated server exited early (${child.exitCode}):\n${output}`)
      await new Promise(resolve => setTimeout(resolve, 100))
    }
  }
  assert.ok(session, `Dedicated server did not write session file:\n${output}`)
  assert.equal(session.maxPlayers, 4)
  assert.equal(session.serverName, 'Headless Dedicated CLI')
  assert.equal((await fs.stat(sessionFile)).mode & 0o777, 0o600)

  // Connect a co-op guest client and send a chat message.
  const guest = await connectSocket(session.url, { version: PROTOCOL, role: 'player', displayName: 'DedicatedGuest' })
  try {
    const joined = await emitAck<{ ok: boolean; actorId: string }>(guest.socket, 'authority:join', {
      version: PROTOCOL,
    })
    assert.equal(joined.ok, true)
    const chat = await emitAck<{ ok: boolean }>(guest.socket, 'authority:command', {
      version: PROTOCOL,
      id: 1,
      actorId: joined.actorId,
      type: 'chat',
      channel: 'global',
      text: 'Hello dedicated server!',
    })
    assert.equal(chat.ok, true)
  } finally {
    guest.socket.disconnect()
  }

  // Graceful SIGTERM writes autosave.json and exits cleanly.
  const exited = new Promise<[number | null, NodeJS.Signals | null]>(resolve =>
    child.once('exit', (code, signal) => resolve([code, signal])),
  )
  child.kill('SIGTERM')
  const [code] = await exited
  assert.equal(code, 0, `Dedicated server did not exit cleanly:\n${output}`)
  const auto = JSON.parse(await fs.readFile(path.join(savesDir, 'autosave.json'), 'utf8'))
  assert.equal(auto.mapId, MAP_ID)
})
