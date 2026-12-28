// Real Server fixture shared by owned ordered-ground integration tests.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../../src/shared/AuthorityProtocol.ts') as typeof import('../../src/shared/AuthorityProtocol')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../../dist/host-services.cjs') as typeof import('../../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const { generate, MAP_ID } = require('../../../../examples/inventory-workshop/generate.cts')

async function ownedGroundOrderFixture(
  createAuthorityServer: (options: any) => any,
  t: import('node:test').TestContext,
  modify?: (dataPath: string) => Promise<void>,
) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-owned-ground-order-'))
  await generate(directory)
  const dataPath = path.join(directory, 'data'),
    checkpointPath = path.join(directory, 'checkpoint.json')
  if (modify) await modify(dataPath)
  const hosts: any[] = [],
    sockets: import('socket.io-client').Socket[] = []
  t.after(async () => {
    for (const socket of sockets) socket.disconnect()
    for (const server of [...hosts].reverse()) await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  async function start(listen = false) {
    // The network case advances movement explicitly, like the core cases.
    // Use the slowest permitted live tick; these cases make no timing claim.
    const server = createAuthorityServer({ dataPath, mapId: MAP_ID, checkpointPath, tickMs: 1000 })
    hosts.push(server)
    const session = listen ? await server.start() : (await server.loadWorld(), undefined)
    const owner = { data: { joined: true, role: 'owner' } }
    let id = 0
    const command = (type, fields = {}) =>
      server.command(owner, { version: AUTHORITY_PROTOCOL_VERSION, id: ++id, actorId: '0', type, ...fields })
    const context = { server, command, finish: () => server.advanceMovement(performance.now() + 120000) }
    async function connect(role: 'owner' | 'observer') {
      assert.ok(session, 'network fixture was started')
      const socket = io(session.url, {
        auth: {
          version: AUTHORITY_PROTOCOL_VERSION,
          token: role === 'owner' ? session.ownerToken : session.observerToken,
        },
        transports: ['websocket'],
        autoConnect: false,
        reconnection: false,
        forceNew: true,
        timeout: 2000,
      })
      sockets.push(socket)
      const snapshots: any[] = []
      socket.on('authority:snapshot', value => snapshots.push(value))
      await new Promise<void>((resolve, reject) => {
        socket.once('connect', resolve)
        socket.once('connect_error', reject)
        socket.connect()
      })
      const joined = await socket.timeout(3000).emitWithAck('authority:join', { version: AUTHORITY_PROTOCOL_VERSION })
      assert.equal(joined.ok, true)
      let next = 0
      const send = (type, fields = {}) =>
        socket.timeout(3000).emitWithAck('authority:command', {
          version: AUTHORITY_PROTOCOL_VERSION,
          id: ++next,
          actorId: '0',
          type,
          ...fields,
        })
      return { socket, snapshots, joined, send }
    }
    return { ...context, connect }
  }
  return { start, dataPath, checkpointPath }
}

module.exports = { ownedGroundOrderFixture }
export type OwnedGroundOrderFixture = typeof ownedGroundOrderFixture
