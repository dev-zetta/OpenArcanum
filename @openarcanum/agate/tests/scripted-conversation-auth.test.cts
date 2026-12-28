// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const { AUTHORITY_PROTOCOL_VERSION: version } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
let createAuthorityServer: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const built = await build({
    stdin: {
      contents: "export {createAuthorityServer} from './server/authority/AuthorityServer'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'scripted-conversation-auth.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const mod = new Module(__filename + '.bundle.cjs', module) as any
  mod.filename = __filename
  mod.paths = module.paths
  mod._compile(built.outputFiles[0].text, __filename)
  createAuthorityServer = mod.exports.createAuthorityServer
})
async function fixture(t: import('node:test').TestContext) {
  const server = createAuthorityServer({
    dataPath: path.resolve(__dirname, '../../../examples/inventory-workshop/data'),
    mapId: 'Inventory workshop',
    port: 0,
    tickMs: 1000,
  })
  const session = await server.start(),
    sockets: ReturnType<typeof io>[] = []
  t.after(async () => {
    for (const socket of sockets) socket.disconnect()
    await server.stop()
  })
  const connect = async (token: string, extra = {}) => {
    const socket = io(session.url, {
      auth: { version, token, ...extra },
      transports: ['websocket'],
      autoConnect: false,
      reconnection: false,
    })
    sockets.push(socket)
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', resolve)
      socket.once('connect_error', reject)
      socket.connect()
    })
    return socket
  }
  return { server, session, connect }
}
test('private conversation enrollment requires an authenticated owner and rotates on rejoin', async t => {
  const f = await fixture(t),
    owner = await f.connect(f.session.ownerToken),
    observer = await f.connect(f.session.observerToken, { role: 'owner' })
  const join = (socket: any, extra = {}) => socket.timeout(3000).emitWithAck('authority:join', { version, ...extra })
  const first = await join(owner)
  assert.equal(first.role, 'owner')
  assert.match(first.conversationConnectionId, /^[a-f0-9]{32}$/)
  assert.equal(JSON.stringify(first.snapshot).includes(first.conversationConnectionId), false)
  const watching = await join(observer, { role: 'owner', conversationConnectionId: first.conversationConnectionId })
  assert.equal(watching.role, 'observer')
  assert.equal(watching.conversationConnectionId, undefined)
  assert.equal(JSON.stringify(watching.snapshot).includes(first.conversationConnectionId), false)
  const again = await join(owner)
  assert.notEqual(again.conversationConnectionId, first.conversationConnectionId)
  const other = await join(await f.connect(f.session.ownerToken))
  assert.notEqual(other.conversationConnectionId, again.conversationConnectionId)
})
test('a client-supplied owner role cannot replace the session token', async t => {
  const f = await fixture(t)
  await assert.rejects(f.connect('invalid-token', { role: 'owner' }), /Invalid local session token/)
})
