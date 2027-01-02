// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { constants: fsConstants } = require('node:fs') as typeof import('node:fs')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) =>
  installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo

const root = path.resolve(__dirname, '../../..')
const source = path.join(root, '@openarcanum/agate/src')
const combatData = path.join(root, 'examples/combat-workshop/data')
const { COMBAT_MAP, NPC_ID } = require('../../../examples/combat-workshop/generate.cts') as {
  COMBAT_MAP: string
  NPC_ID: string
}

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
      sourcefile: 'action-interruption-multiplayer-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(path.join(__dirname, 'action-interruption-multiplayer-bundle.cjs'), module)
  compiled.filename = path.join(__dirname, 'action-interruption-multiplayer-bundle.cjs')
  compiled.paths = Module._nodeModulePaths(root)
  const firstOutput = result.outputFiles[0]
  if (!firstOutput) throw new Error('esbuild produced no output bundle')
  compiled._compile(firstOutput.text, compiled.filename)
  PROTOCOL = compiled.exports.PROTOCOL
  createAuthorityServer = compiled.exports.createAuthorityServer
})

interface SnapshotActorRow {
  readonly id: string
  readonly location?: readonly [number, number]
  readonly movement?: { readonly commandId?: number } | null
  readonly lastCommand?: { readonly id?: number; readonly status?: string; readonly type?: string } | null
}

interface SnapshotCombatActorRow {
  readonly id: string
  readonly action?: {
    readonly id: number
    readonly targetId: string
    readonly impactAtMs: number
    readonly resolved: boolean
  } | null
}

interface AuthoritySnapshotWire {
  readonly revision?: number
  readonly actors?: readonly SnapshotActorRow[]
  readonly combat?: {
    readonly clockMs: number
    readonly actors: readonly SnapshotCombatActorRow[]
  }
  readonly resources?: {
    readonly actors?: readonly { readonly id: string; readonly hitPoints: number }[]
  }
}

interface ConnectedPeer {
  readonly socket: ReturnType<typeof io>
  readonly snapshots: AuthoritySnapshotWire[]
}

async function connectPeer(url: string, auth: Record<string, unknown>): Promise<ConnectedPeer> {
  const socket = io(url, { transports: ['websocket'], reconnection: false, auth })
  const snapshots: AuthoritySnapshotWire[] = []
  socket.on('authority:snapshot', (snap: AuthoritySnapshotWire) => snapshots.push(snap))
  await new Promise<void>((resolve, reject) => {
    socket.once('connect', () => resolve())
    socket.once('connect_error', err => reject(err))
  })
  return { socket, snapshots }
}

function emitAck<T = Record<string, unknown>>(
  socket: ReturnType<typeof io>,
  event: string,
  payload: Record<string, unknown>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), 6000)
    socket.emit(event, payload, (reply: T) => {
      clearTimeout(timer)
      resolve(reply)
    })
  })
}

async function waitForSnapshot(
  peer: ConnectedPeer,
  predicate: (snap: AuthoritySnapshotWire) => boolean,
  timeoutMs = 5000,
): Promise<AuthoritySnapshotWire> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    for (let i = peer.snapshots.length - 1; i >= 0; i--) {
      const candidate = peer.snapshots[i]
      if (candidate && predicate(candidate)) return candidate
    }
    await new Promise(resolve => setTimeout(resolve, 15))
  }
  throw new Error('Timed out waiting for matching snapshot')
}

test('multiplayer mid-walk retargeting immediately redirects player route without finishing old path across host, guest, and observer', {
  timeout: 20000,
}, async t => {
  const dataPath = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-interrupt-mp-'))
  await fs.cp(combatData, dataPath, { recursive: true, mode: fsConstants.COPYFILE_FICLONE })
  const server = createAuthorityServer({
    dataPath,
    mapId: COMBAT_MAP,
    tickMs: 25,
    dedicated: { bindHost: '127.0.0.1', maxPlayers: 3, allowObservers: true },
  })
  const peers: ConnectedPeer[] = []
  t.after(async () => {
    for (const p of peers) p.socket.disconnect()
    await server.stop()
    await fs.rm(dataPath, { recursive: true, force: true })
  })

  const ready = await server.start()
  const host = await connectPeer(ready.url, { version: PROTOCOL, token: ready.ownerToken, displayName: 'Host' })
  const guest = await connectPeer(ready.url, { version: PROTOCOL, role: 'player', displayName: 'GuestCoop' })
  const observer = await connectPeer(ready.url, { version: PROTOCOL, token: ready.observerToken })
  peers.push(host, guest, observer)

  const hostJoin = await emitAck<{ ok: boolean; actorId: string }>(host.socket, 'authority:join', { version: PROTOCOL })
  const guestJoin = await emitAck<{ ok: boolean; actorId: string }>(guest.socket, 'authority:join', { version: PROTOCOL })
  const obsJoin = await emitAck<{ ok: boolean }>(observer.socket, 'authority:join', { version: PROTOCOL })
  assert.equal(hostJoin.ok, true)
  assert.equal(guestJoin.ok, true)
  assert.equal(obsJoin.ok, true)

  // 1. Start walking East toward [9, 4] (far destination: 6 steps from [3, 4])
  const move1 = await emitAck<{ ok: boolean; status: string; path: [number, number][] }>(
    host.socket,
    'authority:command',
    { version: PROTOCOL, id: 1, actorId: '0', type: 'move', target: [9, 4] },
  )
  assert.equal(move1.ok, true)
  assert.equal(move1.status, 'accepted')

  // Wait until host is actively mid-walk (commandId === 1)
  await waitForSnapshot(observer, s => s.actors?.find(a => a.id === '0')?.movement?.commandId === 1)

  // 2. Immediately click South-East [4, 7] while still walking toward [9, 4], while co-op guest simultaneously moves!
  const [move2, guestMove1, guestMove2] = await Promise.all([
    emitAck<{ ok: boolean; status: string; path: [number, number][] }>(host.socket, 'authority:command', {
      version: PROTOCOL,
      id: 2,
      actorId: '0',
      type: 'move',
      target: [4, 7],
    }),
    emitAck<{ ok: boolean; status: string }>(guest.socket, 'authority:command', {
      version: PROTOCOL,
      id: 1,
      actorId: guestJoin.actorId,
      type: 'move',
      target: [4, 5],
    }),
    emitAck<{ ok: boolean; status: string }>(guest.socket, 'authority:command', {
      version: PROTOCOL,
      id: 2,
      actorId: guestJoin.actorId,
      type: 'move',
      target: [5, 6],
    }),
  ])
  assert.equal(move2.ok, true, 'mid-walk retarget must succeed immediately instead of rejecting with BUSY')
  assert.equal(move2.status, 'accepted')
  assert.deepEqual(move2.path[move2.path.length - 1], [4, 7])
  assert.equal(guestMove1.ok, true)
  assert.equal(guestMove2.ok, true)

  // Both host, guest, and observer observe command 2 arrive at [4, 7] and NEVER reach cancelled [9, 4]
  const doneObs = await waitForSnapshot(
    observer,
    s => {
      const a = s.actors?.find(row => row.id === '0')
      return a?.lastCommand?.id === 2 && a?.lastCommand?.status === 'completed'
    },
    6000,
  )
  const hostActor = doneObs.actors?.find(row => row.id === '0')
  const guestActor = doneObs.actors?.find(row => row.id === guestJoin.actorId)
  assert.deepEqual(hostActor?.location, [4, 7])
  assert.deepEqual(guestActor?.location, [5, 6])
  for (const snap of observer.snapshots) {
    const a = snap.actors?.find(row => row.id === '0')
    if (a?.location) assert.notDeepEqual(a.location, [9, 4], 'player must never continue to cancelled destination')
  }
})

test('combat approach and pre-impact melee windup are immediately interruptible by movement or target change', {
  timeout: 20000,
}, async t => {
  const dataPath = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-interrupt-combat-'))
  await fs.cp(combatData, dataPath, { recursive: true, mode: fsConstants.COPYFILE_FICLONE })
  const server = createAuthorityServer({
    dataPath,
    mapId: COMBAT_MAP,
    tickMs: 25,
  })
  const peers: ConnectedPeer[] = []
  t.after(async () => {
    for (const p of peers) p.socket.disconnect()
    await server.stop()
    await fs.rm(dataPath, { recursive: true, force: true })
  })

  const ready = await server.start()
  const host = await connectPeer(ready.url, { version: PROTOCOL, token: ready.ownerToken })
  peers.push(host)
  await emitAck(host.socket, 'authority:join', { version: PROTOCOL })

  // 1. Start walking, then interrupt walk mid-route with an attack approach!
  const walkAck = await emitAck<{ ok: boolean; status: string; revision: number }>(host.socket, 'authority:command', {
    version: PROTOCOL,
    id: 1,
    actorId: '0',
    type: 'move',
    target: [3, 7],
  })
  assert.equal(walkAck.ok, true)

  const combatRead1 = await emitAck<{ ok: boolean; revision: number }>(host.socket, 'authority:command', {
    version: PROTOCOL,
    id: 2,
    actorId: '0',
    type: 'combat',
  })
  assert.equal(combatRead1.ok, true)

  const attackApproach = await emitAck<{ ok: boolean; status: string; revision: number; message?: string }>(
    host.socket,
    'authority:command',
    {
      version: PROTOCOL,
      id: 3,
      actorId: '0',
      type: 'attack',
      targetId: NPC_ID,
      expectedRevision: combatRead1.revision,
    },
  )
  assert.equal(attackApproach.ok, true, `attack must interrupt active walk immediately (${attackApproach.message ?? ''})`)
  assert.equal(attackApproach.status, 'accepted')

  // 2. Interrupt the active attack approach by clicking ground [3, 6] to disengage!
  const disengageMove = await emitAck<{ ok: boolean; status: string }>(host.socket, 'authority:command', {
    version: PROTOCOL,
    id: 4,
    actorId: '0',
    type: 'move',
    target: [3, 6],
  })
  assert.equal(disengageMove.ok, true, 'ground move must immediately interrupt active attack approach')
  await waitForSnapshot(host, s => {
    const a = s.actors?.find(row => row.id === '0')
    return a?.lastCommand?.id === 4 && a?.lastCommand?.status === 'completed'
  })
  const settledSnap = host.snapshots[host.snapshots.length - 1]
  assert.deepEqual(settledSnap?.actors?.find(r => r.id === '0')?.location, [3, 6])

  // 3. Walk adjacent to NPC_ID ([6, 4]), start an actual in-range melee windup, and interrupt pre-impact with a move!
  const approachAdjacent = await emitAck<{ ok: boolean; status: string }>(host.socket, 'authority:command', {
    version: PROTOCOL,
    id: 5,
    actorId: '0',
    type: 'move',
    target: [6, 4],
  })
  assert.equal(approachAdjacent.ok, true)
  const adjacentSnap = await waitForSnapshot(host, s => {
    const a = s.actors?.find(row => row.id === '0')
    return a?.lastCommand?.id === 5 && a?.lastCommand?.status === 'completed'
  })
  const npcHpBeforeWindup = adjacentSnap.resources?.actors?.find(r => r.id === NPC_ID)?.hitPoints

  const combatRead2 = await emitAck<{ ok: boolean; revision: number }>(host.socket, 'authority:command', {
    version: PROTOCOL,
    id: 6,
    actorId: '0',
    type: 'combat',
  })
  assert.equal(combatRead2.ok, true)

  const meleeSwing = await emitAck<{ ok: boolean; status: string; message?: string }>(host.socket, 'authority:command', {
    version: PROTOCOL,
    id: 7,
    actorId: '0',
    type: 'attack',
    targetId: NPC_ID,
    expectedRevision: combatRead2.revision,
  })
  assert.equal(meleeSwing.ok, true, `attack must succeed (${meleeSwing.message ?? ''})`)
  assert.ok(meleeSwing.status === 'completed' || meleeSwing.status === 'accepted')

  // Wait until uncommitted pre-impact melee windup is active on snapshot, then immediately interrupt with a move!
  const windupSnap = await waitForSnapshot(
    host,
    s => {
      const own = s.combat?.actors.find(a => a.id === '0')
      return Boolean(own?.action && !own.action.resolved && s.combat && s.combat.clockMs < own.action.impactAtMs)
    },
    6000,
  )
  const windupNpcHp = windupSnap.resources?.actors?.find(r => r.id === NPC_ID)?.hitPoints ?? npcHpBeforeWindup
  const ownCombatBefore = windupSnap.combat?.actors.find(a => a.id === '0')
  assert.ok(ownCombatBefore?.action && !ownCombatBefore.action.resolved, 'expected active uncommitted melee windup')

  const cancelWindupMove = await emitAck<{ ok: boolean; status: string; message?: string }>(
    host.socket,
    'authority:command',
    {
      version: PROTOCOL,
      id: 8,
      actorId: '0',
      type: 'move',
      target: [4, 4],
    },
  )
  assert.equal(
    cancelWindupMove.ok,
    true,
    `move must immediately cancel pre-impact melee windup (${cancelWindupMove.message ?? ''})`,
  )
  const postCancelSnap = await waitForSnapshot(host, s => {
    const a = s.actors?.find(row => row.id === '0')
    return a?.lastCommand?.id === 8 && a?.lastCommand?.status === 'completed'
  })
  assert.equal(postCancelSnap.combat?.actors.find(a => a.id === '0')?.action, null)
  assert.equal(postCancelSnap.resources?.actors?.find(r => r.id === NPC_ID)?.hitPoints, windupNpcHp)
  assert.deepEqual(postCancelSnap.actors?.find(r => r.id === '0')?.location, [4, 4])
})
