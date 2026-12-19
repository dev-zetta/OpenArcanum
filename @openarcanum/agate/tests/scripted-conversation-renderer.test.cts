// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const { AUTHORITY_PROTOCOL_VERSION: version } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
let Client: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const built = await build({
    entryPoints: [path.join(root, '@openarcanum/agate/src/client/ClientEngine.ts')],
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
  Client = mod.exports.default
})
function fixture() {
  const client = Object.create(Client.prototype),
    received: any[] = [],
    snapshot = { mapId: 'Owned', scriptEpoch: 1, revision: 5, mutationRevision: 5 }
  Object.assign(client, {
    stopped: false,
    ready: true,
    player: { id: '0' },
    authorityState: snapshot,
    pendingScriptedConversations: [],
    scriptedConversationReady: false,
    getConversationSession: () => ({
      receiveScripted: (result: any, revision: number) => received.push({ result, revision }),
    }),
  })
  const event = {
    version,
    connectionId: 'a'.repeat(32),
    sequence: 1,
    actorId: '0',
    ...snapshot,
    result: { kind: 'conversation', closed: false, targetId: 'Owned/speaker' },
  }
  return { client, received, event }
}
test('a page waits for client startup and map projection before reaching the conversation UI', () => {
  const f = fixture()
  f.client.receiveScriptedConversation(f.event)
  assert.equal(f.received.length, 0)
  f.client.scriptedConversationReady = true
  f.client.mapActivationPending = true
  f.client.flushScriptedConversations()
  assert.equal(f.received.length, 0)
  f.client.mapActivationPending = false
  f.client.flushScriptedConversations()
  assert.equal(f.received.length, 1)
  f.client.flushScriptedConversations()
  assert.equal(f.received.length, 1)
})
test('a delayed renderer page expires after a map load checkpoint or newer mutation', () => {
  for (const change of [
    { mapId: 'Elsewhere' },
    { mapEpoch: 2 },
    { scriptEpoch: 2 },
    { revision: 6, mutationRevision: 6 },
  ]) {
    const f = fixture()
    f.client.receiveScriptedConversation(f.event)
    Object.assign(f.client.authorityState, change)
    f.client.scriptedConversationReady = true
    f.client.flushScriptedConversations()
    assert.equal(f.received.length, 0)
  }
})
test('stopped clients never publish a pending or subsequently arriving page', () => {
  const f = fixture()
  f.client.receiveScriptedConversation(f.event)
  f.client.stopped = true
  f.client.scriptedConversationReady = true
  f.client.flushScriptedConversations()
  f.client.receiveScriptedConversation(f.event)
  assert.equal(f.received.length, 0)
})
