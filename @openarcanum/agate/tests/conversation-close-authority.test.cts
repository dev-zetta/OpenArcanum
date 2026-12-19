// SPDX-License-Identifier: GPL-3.0-or-later
// Owned world integration: server dispatcher, private close capability and saves.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const { generate, MAP_ID, NPC_ID } = require('../../../examples/inventory-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..')
let create: typeof import('../dist-types/server/authority/AuthorityServer')['createAuthorityServer']
let checkpointSchemaVersion: number
before(async () => {
  const { build } = await import('esbuild')
  const bundle = await build({
    stdin: {
      contents:
        "export {createAuthorityServer, CHECKPOINT_SCHEMA_VERSION} from './server/authority/AuthorityServer.ts';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'conversation-close-authority.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as import('node:module') & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = (Module as typeof Module & { _nodeModulePaths(root: string): string[] })._nodeModulePaths(root)
  compiled._compile(bundle.outputFiles[0].text, compiled.filename)
  create = compiled.exports.createAuthorityServer
  checkpointSchemaVersion = compiled.exports.CHECKPOINT_SCHEMA_VERSION
})
async function fixture(t: import('node:test').TestContext) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-close-authority-'))
  await generate(directory)
  const server = create({
    dataPath: path.join(directory, 'data'),
    mapId: MAP_ID,
    checkpointPath: path.join(directory, 'save.json'),
  })
  t.after(async () => {
    await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  await server.loadWorld()
  const owner = { data: { joined: true, role: 'owner' } },
    otherOwner = { data: { joined: true, role: 'owner' } },
    observer = { data: { joined: true, role: 'observer' } }
  const command = (type: string, extra: Record<string, unknown> = {}, socket = owner) =>
    server.command(socket, {
      version: AUTHORITY_PROTOCOL_VERSION,
      id: server.lastCommandId + 1,
      actorId: '0',
      type,
      ...extra,
    })
  const approach = await command('use', { targetId: NPC_ID })
  assert.equal(approach.ok, true)
  if ('status' in approach && approach.status === 'accepted') server.advanceMovement(performance.now() + 120000)
  const opened = await command('talk', { targetId: NPC_ID })
  assert.equal(opened.ok, true)
  assert.ok('result' in opened && opened.result && 'conversationId' in opened.result)
  const page = opened.result as { conversationId: string; text: string; options: { id: string; text: string }[] }
  const close = (extra: Record<string, unknown> = {}, socket = owner) =>
    command('close-conversation', { targetId: NPC_ID, conversationId: page.conversationId, ...extra }, socket)
  return { server, owner, otherOwner, observer, command, page, close }
}
const checkpointState = (server: ReturnType<typeof create>) => {
  const value = server.createCheckpoint()
  return { ...value, savedAt: undefined }
}

test('server close accepts only exact capability fields and malformed intentions preserve the issued owned page', async t => {
  const f = await fixture(t),
    active = f.server.conversations.active,
    revision = f.server.revision,
    consumed = f.server.lastCommandId
  for (const extra of [
    { expectedRevision: revision },
    { optionId: 'close' },
    { conversationId: '' },
    { conversationId: 'x'.repeat(129) },
    { targetId: '' },
  ]) {
    const rejected = await f.close(extra)
    assert.equal(rejected.ok, false)
    assert.equal('code' in rejected && rejected.code, 'INVALID_COMMAND')
    assert.strictEqual(f.server.conversations.active, active)
    assert.equal(f.server.revision, revision)
    assert.equal(f.server.lastCommandId, consumed)
  }
  const accepted = await f.close()
  assert.equal(accepted.ok, true)
  assert.ok('result' in accepted && accepted.result && 'closed' in accepted.result && accepted.result.closed)
  assert.equal(f.server.conversations.active, null)
})

test('knowing a private turn ID does not let observers or another owner session close it', async t => {
  const f = await fixture(t),
    active = f.server.conversations.active,
    state = checkpointState(f.server)
  const observer = await f.close({}, f.observer)
  assert.equal('code' in observer && observer.code, 'FORBIDDEN')
  const foreign = await f.close({}, f.otherOwner)
  assert.equal('code' in foreign && foreign.code, 'CONVERSATION_EXPIRED')
  assert.strictEqual(f.server.conversations.active, active)
  assert.deepEqual(checkpointState(f.server), state)
  const closed = await f.close()
  assert.equal(closed.ok, true)
  assert.equal(f.server.conversations.active, null)
  const snapshot = JSON.stringify(f.server.getSnapshot())
  assert.equal(snapshot.includes(f.page.conversationId), false)
  assert.equal(snapshot.includes(f.page.text), false)
  for (const row of f.page.options) assert.equal(snapshot.includes(row.text), false)
})

test('a close capability is consumed once; command replay and fresh-ID reuse cannot run it again', async t => {
  const f = await fixture(t),
    closed = await f.close()
  assert.equal(closed.ok, true)
  const replay = await f.command('close-conversation', {
    id: f.server.lastCommandId,
    targetId: NPC_ID,
    conversationId: f.page.conversationId,
  })
  assert.equal('code' in replay && replay.code, 'REPLAYED_COMMAND')
  const again = await f.close()
  assert.equal('code' in again && again.code, 'CONVERSATION_EXPIRED')
  assert.equal(f.server.conversations.active, null)
  assert.ok(
    'result' in closed &&
      closed.result &&
      !Object.hasOwn(closed.result, 'options') &&
      !Object.hasOwn(closed.result, 'conversationId'),
  )
})

test('schema24 requires originalSocial and rejects unexpected social data without mutating an owned world', async t => {
  const f = await fixture(t),
    saved = f.server.createCheckpoint(),
    before = checkpointState(f.server)
  assert.equal(saved.version, checkpointSchemaVersion)
  assert.equal(saved.originalSocial, null)
  const missing = { ...saved } as Partial<typeof saved>
  delete missing.originalSocial
  for (const candidate of [
    missing,
    { ...saved, originalSocial: {} },
    { ...saved, originalSocial: { version: 1, party: {}, reaction: {}, flags: [] } },
  ]) {
    assert.throws(() => f.server.validateCheckpoint(candidate), { code: 'CHECKPOINT_INVALID' })
    assert.deepEqual(checkpointState(f.server), before)
  }
  assert.throws(() => f.server.validateCheckpoint({ ...saved, version: 15 }), { code: 'CHECKPOINT_INCOMPATIBLE' })
  assert.doesNotThrow(() => f.server.validateCheckpoint(saved))
  assert.deepEqual(checkpointState(f.server), before)
})

test('a rejected original Talk keeps the previously issued owned conversation usable', async t => {
  const f = await fixture(t),
    active = f.server.conversations.active,
    sourceId = 'Owned/OriginalSpeaker.json'
  let throwFault = false
  // This owned adapter boundary simulates an original SCR/host fault without
  // importing retail programs, actors or source catalogs into the fixture.
  f.server.originalConversations = {
    targets: new Map([[sourceId, {}]]),
    active: null,
    talk: () => {
      if (throwFault) throw new Error('Owned source host exception')
      return { code: 'ORIGINAL_DIALOGUE_FAULT', message: 'Owned source hook rejection' }
    },
    invalidate: () => false,
    dispose() {},
  } as unknown as NonNullable<typeof f.server.originalConversations>
  const rejected = await f.command('talk', { targetId: sourceId })
  assert.equal('code' in rejected && rejected.code, 'ORIGINAL_DIALOGUE_FAULT')
  assert.equal(
    f.server.conversations.active === active,
    true,
    'Rejected original Talk must retain the owned capability',
  )
  throwFault = true
  const exception = await f.command('talk', { targetId: sourceId })
  assert.equal('code' in exception && exception.code, 'QUEST_UNAVAILABLE')
  assert.equal(
    f.server.conversations.active === active,
    true,
    'A source exception must not revoke an unrelated owned capability',
  )
  assert.equal((await f.close()).ok, true)
})

test('a source conversation owned by another socket prevents opening a parallel owned page', async t => {
  const f = await fixture(t)
  f.server.conversations.invalidate()
  const foreign = { socket: f.otherOwner, targetId: 'Owned/OriginalSpeaker.json' }
  let invalidations = 0
  f.server.originalConversations = {
    targets: new Map(),
    active: foreign,
    invalidate: () => {
      invalidations++
      return false
    },
    dispose() {},
  } as unknown as NonNullable<typeof f.server.originalConversations>
  const rejected = await f.command('talk', { targetId: NPC_ID })
  assert.equal('code' in rejected && rejected.code, 'CONVERSATION_BUSY')
  assert.equal(f.server.originalConversations.active === foreign, true)
  assert.equal(f.server.conversations.active, null)
  assert.equal(invalidations, 0)
})

test('an owned conversation prevents a foreign socket from starting source Talk or running its effects', async t => {
  const f = await fixture(t),
    active = f.server.conversations.active,
    sourceId = 'Owned/OriginalSpeaker.json'
  const revision = f.server.revision
  let talks = 0
  f.server.originalConversations = {
    targets: new Map([[sourceId, {}]]),
    active: null,
    talk: () => {
      talks++
      throw new Error('Foreign Talk must not run source hooks')
    },
    dispose() {},
  } as unknown as NonNullable<typeof f.server.originalConversations>
  const rejected = await f.command('talk', { targetId: sourceId }, f.otherOwner)
  assert.equal('code' in rejected && rejected.code, 'CONVERSATION_BUSY')
  assert.strictEqual(f.server.conversations.active, active)
  assert.equal(talks, 0)
  assert.equal(f.server.originalConversations.active, null)
  assert.equal(f.server.revision, revision)
  assert.equal((await f.close()).ok, true)
})

test('saved NPC scheduling keeps an issued reply usable while world mutations still reject stale replies', async t => {
  for (const worldMutation of [false, true]) {
    const f = await fixture(t),
      active = f.server.conversations.active,
      revision = f.server.revision
    const floor = f.server.mutationRevision,
      clock = f.server.scripts.clockMs
    let callbacks = 0
    // The coordinator tests exercise the real source-reviewed far callback.
    // This owned adapter tests its mutation result at the server/interaction
    // boundary without importing retail actors or bypassing the revision guard.
    Reflect.set(f.server, 'npcBirths', {
      tick() {
        callbacks++
        return worldMutation
      },
      projection() {
        return { version: 1, templates: [], objects: [] }
      },
      dispose() {},
    })
    Reflect.set(f.server, 'generatorContext', () => ({}))
    f.server.advanceSimulation(f.server.scriptTickAt + 250)
    assert.equal(callbacks, 1)
    assert.ok(f.server.scripts.clockMs > clock, 'the authoritative clock continues during dialogue')
    assert.strictEqual(f.server.conversations.active, active)
    assert.equal(f.server.mutationRevision, worldMutation ? f.server.revision : floor)
    if (worldMutation) assert.ok(f.server.mutationRevision > floor)
    const reply = await f.command('reply', {
      targetId: NPC_ID,
      conversationId: f.page.conversationId,
      optionId: 'accept',
      expectedRevision: revision,
    })
    if (worldMutation) {
      assert.equal('code' in reply && reply.code, 'STALE_REVISION')
    } else {
      assert.equal(reply.ok, true, 'timer bookkeeping must not expire a valid private page')
    }
  }
})
