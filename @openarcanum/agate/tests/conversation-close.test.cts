const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
// SPDX-License-Identifier: GPL-3.0-or-later
import type ConversationSession from '../dist-types/client/ConversationSession'
import type AuthorityClient from '../dist-types/client/network/AuthorityClient'
import type ConversationInteractions from '../dist-types/server/authority/ConversationInteractions'
import type { SessionClient, SessionActor } from '../dist-types/client/SessionTypes'
import type { AuthorityMap, AuthorityEntity } from '../dist-types/server/authority/AuthorityTypes'
import type InventoryOwnership from '../dist-types/server/authority/InventoryOwnership'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Session: typeof ConversationSession, Client: typeof AuthorityClient, Interactions: typeof ConversationInteractions
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export {default as Session} from './client/ConversationSession'; export {default as Client} from './client/network/AuthorityClient'; export {default as Interactions} from './server/authority/ConversationInteractions';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'conversation-close.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  Session = compiled.exports.Session
  Client = compiled.exports.Client
  Interactions = compiled.exports.Interactions
})
const TARGET = 'Owned/guide.json'
function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (reason: unknown) => void
  const promise = new Promise<T>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}
function fixture() {
  const events: Array<{ name: string; value: unknown }> = []
  let session: ConversationSession
  const client: SessionClient = {
    stopped: false,
    ready: true,
    player: { id: '0' },
    characterState: null,
    conversationState: null,
    journalState: null,
    characterRequest: null,
    conversationRequest: null,
    journalRequest: null,
    authorityState: {
      revision: 1,
      mutationRevision: 1,
      conversationTargets: [{ id: TARGET, kind: 'conversation', label: 'Owned speaker', location: [1, 1] }],
    },
    events: {
      emit: (name, value) => {
        events.push({ name, value })
      },
    },
    authority: {
      nextId: 1,
      character: async () => null,
      buyAttribute: async () => null,
      buySkill: async () => assert.fail('Conversation fixture does not purchase skills'),
      talk: async () => {
        client.authority.nextId++
        return response()
      },
      reply: async () => {
        client.authority.nextId++
        return response()
      },
      closeConversation: async () => {
        client.authority.nextId++
        return response({ closed: true })
      },
      journal: async () => ({
        status: 'completed',
        revision: client.authorityState.revision,
        result: { kind: 'journal', entries: [], character: { kind: 'character', supported: false } },
      }),
    },
    assertAuthorityCommandReady() {
      if (client.stopped || !client.ready) throw new Error('not ready')
      if (client.conversationRequest) throw Object.assign(new Error('busy'), { code: 'BUSY' })
    },
    invalidateConversation: () => session.invalidate(),
    clearContainerInspection() {},
    useTarget: async () => undefined,
    getCharacterSession: () => ({ apply: () => null }),
  }
  function response(changes: Record<string, unknown> = {}) {
    return {
      status: 'completed',
      revision: client.authorityState.revision,
      result: {
        kind: 'conversation',
        targetId: TARGET,
        closed: false,
        conversationId: 'owned-cap-1',
        nodeId: 'owned-line',
        speaker: 'Owned speaker',
        text: 'Owned text',
        options: [{ id: 'owned-reply', text: 'Owned answer' }],
        journal: { entries: [] },
        character: { kind: 'character', supported: false },
        ...changes,
      },
    }
  }
  session = new Session(client)
  function observe(revision: number, command: SessionActor['lastCommand']) {
    client.authorityState = { ...client.authorityState, revision, mutationRevision: revision }
    session.observe(client.authorityState, { lastCommand: command })
  }
  return { client, session, response, observe, events }
}

test('a scripted page supplies the normal reply and close capability without issuing Talk', async () => {
  const f = fixture(),
    next = f.client.authority.nextId
  f.session.receiveScripted(f.response().result as any, 1)
  assert.equal(f.client.conversationState!.status, 'ready')
  assert.equal(f.client.authority.nextId, next)
  await f.session.reply('owned-reply')
  assert.equal(f.client.authority.nextId, next + 1)
  await f.session.close()
  assert.equal(f.client.authority.nextId, next + 2)
  assert.equal(f.client.conversationState!.status, 'closed')
})
test('an explicit source policy retains a displayed page across simulation snapshots and sends a fresh revision', async () => {
  const f = fixture()
  f.session.receiveScripted(f.response({ sourceReplyRevalidation: true }).result as any, 1)
  f.observe(2, undefined)
  f.observe(3, undefined)
  assert.equal(f.client.conversationState!.status, 'ready')
  assert.equal(f.client.conversationState!.revision, 3)
  let expected: number | undefined
  f.client.authority.reply = async (_actor, _target, _conversation, _option, revision) => {
    expected = revision
    f.client.authority.nextId++
    return f.response({ closed: true })
  }
  await f.session.reply('owned-reply')
  assert.equal(expected, 3)
  assert.equal(f.client.conversationState!.status, 'closed')
})
test('a page without the server source policy still becomes stale after a simulation mutation', () => {
  const f = fixture()
  f.session.receiveScripted(f.response().result as any, 1)
  f.observe(2, undefined)
  assert.equal(f.client.conversationState!.status, 'stale')
})
test('rejoining the same authority object revokes its earlier source page', async () => {
  const f = fixture()
  let ownerIdentity = 'first'
  f.client.authority.conversationOwnerIdentity = () => ownerIdentity
  f.session.receiveScripted(f.response({ sourceReplyRevalidation: true }).result as any, 1)
  ownerIdentity = 'second'
  f.observe(2, undefined)
  assert.equal(f.client.conversationState!.status, 'stale')
  await assert.rejects(f.session.reply('owned-reply'), { code: 'STALE_CONVERSATION' })
})
test('source policy does not survive player authority world epoch pause checkpoint or explicit command changes', async () => {
  for (const change of [
    'player',
    'authority',
    'map',
    'mapEpoch',
    'scriptEpoch',
    'pause',
    'checkpoint',
    'creation',
    'command',
  ] as const) {
    const f = fixture()
    f.client.authorityState = { ...f.client.authorityState, mapId: 'Owned', mapEpoch: 1, scriptEpoch: 1 }
    f.session.receiveScripted(f.response({ sourceReplyRevalidation: true }).result as any, 1)
    if (change === 'player') f.client.player = { id: '0' }
    if (change === 'authority') f.client.authority = { ...f.client.authority }
    if (change === 'map') f.client.authorityState.mapId = 'Other'
    if (change === 'mapEpoch') f.client.authorityState.mapEpoch = 2
    if (change === 'scriptEpoch') f.client.authorityState.scriptEpoch = 2
    const snapshot = {
      ...f.client.authorityState,
      revision: 2,
      mutationRevision: 2,
      ...(change === 'pause' ? { pause: { paused: true } } : {}),
      ...(change === 'checkpoint' ? { checkpoint: { busy: true } } : {}),
      ...(change === 'creation' ? { creationRequired: true } : {}),
    }
    f.client.authorityState = snapshot
    f.session.observe(snapshot, {
      lastCommand: change === 'command' ? { id: 2, type: 'use', status: 'completed' } : undefined,
    })
    assert.equal(f.client.conversationState!.status, 'stale', change)
    await assert.rejects(f.session.reply('owned-reply'), { code: 'STALE_CONVERSATION' })
  }
})
test('source reply waits for its private acknowledgement across intervening frames without retrying', async () => {
  const f = fixture(),
    ack = deferred<unknown>()
  f.session.receiveScripted(f.response({ sourceReplyRevalidation: true }).result as any, 1)
  f.observe(2, undefined)
  let submissions = 0
  f.client.authority.reply = () => {
    submissions++
    f.client.authority.nextId++
    return ack.promise
  }
  const replying = f.session.reply('owned-reply')
  f.observe(3, undefined)
  assert.equal(f.client.conversationState!.status, 'pending')
  ack.resolve(f.response({ closed: true }))
  await replying
  assert.equal(submissions, 1)
  assert.equal(f.client.conversationState!.status, 'closed')
})
test('invalid source policy values never grant a private reply capability', () => {
  for (const value of [false, 'true', 1, null]) {
    const f = fixture()
    assert.throws(
      () => f.session.receiveScripted(f.response({ sourceReplyRevalidation: value }).result as any, 1),
      /revalidation policy/,
    )
  }
  const f = fixture()
  assert.throws(
    () => f.session.receiveScripted(f.response({ sourceReplyRevalidation: true, closed: true }).result as any, 1),
    /revalidation policy/,
  )
})
test('scripted dialogue validates private page contents and does not require an idle command UI', () => {
  const f = fixture()
  let commandChecks = 0
  f.client.assertAuthorityCommandReady = () => {
    commandChecks++
    throw Error('owned busy UI')
  }
  f.session.receiveScripted(f.response().result as any, 1)
  assert.equal(f.client.conversationState!.status, 'ready')
  assert.equal(commandChecks, 0)
  assert.throws(
    () => f.session.receiveScripted({ ...f.response().result, options: [] } as any, 1),
    /invalid conversation/,
  )
  f.client.stopped = true
  assert.throws(() => f.session.receiveScripted(f.response().result as any, 1), /not ready/)
})
test('an older pending journal cannot replace the journal delivered with a scripted page', async () => {
  const f = fixture(),
    pending = f.session.fetchJournal(),
    rejected = assert.rejects(pending, /superseded/)
  f.session.receiveScripted(f.response().result as any, 1)
  assert.equal(f.client.journalRequest, null)
  await rejected
  assert.equal(f.client.journalState!.status, 'ready')
  assert.equal(f.client.conversationState!.status, 'ready')
})

test('close transport submits the exact owner capability intention, without a reply revision or option', async () => {
  const client = new Client({ protocolVersion: AUTHORITY_PROTOCOL_VERSION } as any, { onSnapshot() {}, onError() {} })
  const sent: unknown[] = []
  client.socket = {
    connected: true,
    timeout: () => ({
      emitWithAck: async (name: string, intention: Record<string, unknown>) => {
        sent.push({ name, intention })
        return { ok: true, version: AUTHORITY_PROTOCOL_VERSION, id: intention.id, status: 'completed' }
      },
    }),
  } as any
  await client.closeConversation('0', TARGET, 'owned-cap-1')
  assert.deepEqual(sent, [
    {
      name: 'authority:command',
      intention: {
        version: AUTHORITY_PROTOCOL_VERSION,
        id: 1,
        actorId: '0',
        type: 'close-conversation',
        targetId: TARGET,
        conversationId: 'owned-cap-1',
      },
    },
  ])
})

test('own Talk mutation before its private ACK does not supersede entry effects or invent a page', async () => {
  const f = fixture(),
    ack = deferred<unknown>(),
    submitted = deferred<void>()
  f.client.authority.talk = () => {
    f.client.authority.nextId++
    submitted.resolve()
    return ack.promise
  }
  const talking = f.session.begin(TARGET)
  await submitted.promise
  const epoch = f.session.epoch
  f.observe(2, { id: 1, type: 'talk', status: 'completed' })
  assert.equal(f.session.epoch, epoch)
  assert.equal(f.client.conversationState!.status, 'pending')
  assert.equal(f.client.journalState, null)
  ack.resolve(f.response())
  const accepted = await talking
  assert.equal(accepted!.status, 'ready')
  assert.equal(accepted!.conversationId, 'owned-cap-1')
})

test('a fresh Talk ACK after an intervening command-phase mutation supplies the current private page without replay', async () => {
  const f = fixture(),
    ack = deferred<unknown>(),
    submitted = deferred<void>()
  let submissions = 0
  f.client.authority.nextId = 11
  f.client.authority.talk = () => {
    submissions++
    f.client.authority.nextId++
    submitted.resolve()
    return ack.promise
  }
  const talking = f.session.begin(TARGET)
  await submitted.promise
  assert.equal(f.client.conversationRequest!.phase, 'command')
  assert.equal(f.client.conversationRequest!.commandId, 11)
  f.observe(2, { id: 10, type: 'use', status: 'completed' })
  assert.equal(
    f.client.conversationState!.status === 'ready',
    false,
    'an unrelated public mutation cannot invent the private Talk page',
  )
  f.observe(3, { id: 11, type: 'talk', status: 'completed' })
  assert.equal(
    f.client.conversationState!.status === 'ready',
    false,
    'even the matching public completion carries no private replies',
  )
  ack.resolve(f.response())
  const accepted = await talking
  assert.equal(accepted!.status, 'ready')
  assert.equal(accepted!.revision, 3)
  assert.equal(accepted!.conversationId, 'owned-cap-1')
  assert.equal(accepted!.options!.length, 1)
  assert.equal(accepted!.options![0]!.id, 'owned-reply')
  assert.equal(submissions, 1, 'a current response needs no automatic Talk retry')
  assert.equal(f.client.conversationRequest === null, true)
})

test('a Talk ACK older than an intervening mutation cannot restore private replies despite a matching completion', async () => {
  const f = fixture(),
    ack = deferred<unknown>(),
    submitted = deferred<void>()
  let submissions = 0
  f.client.authority.nextId = 11
  f.client.authority.talk = () => {
    submissions++
    f.client.authority.nextId++
    submitted.resolve()
    return ack.promise
  }
  const talking = f.session.begin(TARGET)
  await submitted.promise
  f.observe(2, { id: 10, type: 'use', status: 'completed' })
  f.observe(3, { id: 11, type: 'talk', status: 'completed' })
  ack.resolve({ ...f.response(), revision: 2 })
  await assert.rejects(talking, { code: 'CONVERSATION_SUPERSEDED' })
  assert.equal(f.client.conversationState!.status === 'ready', false)
  assert.equal(f.client.conversationState!.options!.length, 0)
  assert.equal(submissions, 1)
  assert.equal(f.client.conversationRequest === null, true)
})

test('different command identity or type still supersedes a pending Talk ACK', async () => {
  for (const lastCommand of [
    { id: 12, type: 'talk', status: 'completed' },
    { id: 11, type: 'reply', status: 'completed' },
  ]) {
    const f = fixture(),
      ack = deferred<unknown>(),
      submitted = deferred<void>()
    f.client.authority.nextId = 11
    f.client.authority.talk = () => {
      f.client.authority.nextId++
      submitted.resolve()
      return ack.promise
    }
    const talking = f.session.begin(TARGET)
    await submitted.promise
    f.observe(2, lastCommand)
    ack.resolve(f.response())
    await assert.rejects(talking, { code: 'CONVERSATION_SUPERSEDED' })
    assert.notEqual(f.client.conversationState!.status, 'ready')
  }
})

test('an older public command cannot preserve a pending Talk across actor, world or explicit session replacement', async () => {
  for (const change of ['actor', 'map', 'mapEpoch', 'scriptEpoch', 'sessionEpoch']) {
    const f = fixture(),
      ack = deferred<unknown>(),
      submitted = deferred<void>()
    let submissions = 0
    f.client.authorityState = { ...f.client.authorityState, mapId: 'Owned map', mapEpoch: 1, scriptEpoch: 1 }
    f.client.authority.nextId = 11
    f.client.authority.talk = () => {
      submissions++
      f.client.authority.nextId++
      submitted.resolve()
      return ack.promise
    }
    const talking = f.session.begin(TARGET)
    await submitted.promise
    if (change === 'actor') f.client.player.id = '1'
    else if (change === 'map') f.client.authorityState.mapId = 'Other map'
    else if (change === 'mapEpoch') f.client.authorityState.mapEpoch = 2
    else if (change === 'scriptEpoch') f.client.authorityState.scriptEpoch = 2
    else f.session.invalidate('The conversation was explicitly replaced.')
    f.observe(2, { id: 10, type: 'use', status: 'completed' })
    ack.resolve(f.response())
    await assert.rejects(talking, { code: 'CONVERSATION_SUPERSEDED' })
    assert.equal(f.client.conversationState!.status === 'ready', false, change)
    assert.equal(f.client.conversationState!.options.length, 0, change)
    assert.equal(f.client.characterState === null, true, change)
    assert.equal(f.client.journalState === null, true, change)
    assert.equal(submissions, 1, change)
    assert.equal(f.client.conversationRequest === null, true, change)
  }
})

test('Close waits for a matching closed private ACK and tolerates its own meeting-memory mutation', async () => {
  const f = fixture()
  await f.session.begin(TARGET)
  const ack = deferred<unknown>(),
    requests: unknown[][] = [],
    commandId = f.client.authority.nextId
  f.client.authority.closeConversation = (...args) => {
    requests.push(args)
    f.client.authority.nextId++
    return ack.promise
  }
  const closing = f.session.close()
  assert.equal(f.client.conversationState!.status, 'pending')
  assert.deepEqual(f.client.conversationState!.options, [])
  assert.deepEqual(requests, [['0', TARGET, 'owned-cap-1']])
  assert.throws(() => f.session.close(), { code: 'BUSY' })
  f.observe(2, { id: commandId, type: 'close-conversation', status: 'completed' })
  assert.equal(f.client.conversationState!.status, 'pending')
  ack.resolve(f.response({ closed: true }))
  await closing
  assert.equal(f.client.conversationState!.status, 'closed')
  assert.equal(f.client.conversationRequest, null)
  assert.equal(requests.length, 1)
})

test('stale replies retain their exact private close capability without requiring the old world revision', async () => {
  const f = fixture()
  await f.session.begin(TARGET)
  f.observe(2, { id: 99, type: 'save', status: 'completed' })
  assert.equal(f.client.conversationState!.status, 'stale')
  let calls = 0
  f.client.authority.closeConversation = async (...args) => {
    calls++
    assert.deepEqual(args, ['0', TARGET, 'owned-cap-1'])
    return f.response({ closed: true })
  }
  await f.session.close()
  assert.equal(calls, 1)
  assert.equal(f.client.conversationState!.status, 'closed')
})

test('repeated pose snapshots do not supersede a close of an already stale private turn', async () => {
  const f = fixture()
  await f.session.begin(TARGET)
  f.observe(2, { id: 99, type: 'save', status: 'completed' })
  const ack = deferred<unknown>()
  f.client.authority.closeConversation = () => ack.promise
  const closing = f.session.close()
  f.observe(2, { id: 99, type: 'save', status: 'completed' })
  ack.resolve(f.response({ closed: true }))
  await closing
  assert.equal(f.client.conversationState!.status, 'closed')
})

test('authoritative expiry after save or use dismisses its stale panel without inventing private updates or replaying close', async () => {
  for (const type of ['save', 'use']) {
    const f = fixture()
    await f.session.begin(TARGET)
    f.observe(2, { id: 99, type, status: 'completed' })
    assert.equal(f.client.conversationState!.status, 'stale')
    const journal = f.client.journalState,
      character = f.client.characterState,
      eventCount = f.events.length
    f.client.getCharacterSession = () => ({ apply: () => assert.fail('Expiry supplies no character data') })
    f.client.authority.journal = async () => assert.fail('Expiry must not invent a journal refresh')
    let calls = 0
    f.client.authority.closeConversation = async (...args) => {
      calls++
      assert.deepEqual(args, ['0', TARGET, 'owned-cap-1'])
      throw Object.assign(new Error('This conversation turn is no longer active'), { code: 'CONVERSATION_EXPIRED' })
    }
    const closed = await f.session.close()
    assert.equal(closed!.status, 'closed')
    assert.equal(f.client.conversationRequest, null)
    assert.equal(calls, 1)
    assert.strictEqual(f.client.journalState, journal)
    assert.strictEqual(f.client.characterState, character)
    assert.ok(f.events.slice(eventCount).every(event => event.name === 'Player:ConversationUpdated'))
    await f.session.close()
    assert.equal(calls, 1)
  }
})

test('uncertain close is not replayed or shown as completed and never restores usable reply options', async () => {
  const f = fixture()
  await f.session.begin(TARGET)
  let calls = 0
  f.client.authority.closeConversation = async () => {
    calls++
    throw new Error('Close ACK timed out')
  }
  await assert.rejects(f.session.close(), /timed out/)
  assert.equal(calls, 1)
  assert.equal(f.client.conversationState!.status, 'rejected')
  assert.deepEqual(f.client.conversationState!.options, [])
  assert.match(f.client.conversationState!.message, /not confirmed/)
  assert.equal(f.client.conversationRequest, null)
})

test('a manual close after a lost acknowledgement accepts authoritative expiry and never retries either intention', async () => {
  const f = fixture()
  await f.session.begin(TARGET)
  const journal = f.client.journalState,
    character = f.client.characterState
  let calls = 0
  f.client.authority.closeConversation = async (...args) => {
    calls++
    assert.deepEqual(args, ['0', TARGET, 'owned-cap-1'])
    if (calls === 1) throw new Error('Close ACK timed out')
    throw Object.assign(new Error('This conversation turn is no longer active'), { code: 'CONVERSATION_EXPIRED' })
  }
  await assert.rejects(f.session.close(), /timed out/)
  await Promise.resolve()
  assert.equal(calls, 1)
  assert.equal(f.client.conversationState!.status, 'rejected')
  const closed = await f.session.close()
  assert.equal(closed!.status, 'closed')
  assert.equal(calls, 2)
  assert.equal(f.client.conversationRequest, null)
  assert.strictEqual(f.client.journalState, journal)
  assert.strictEqual(f.client.characterState, character)
  await f.session.close()
  assert.equal(calls, 2)
})

test('late expiry cannot dismiss a newer private capability', async () => {
  const f = fixture()
  await f.session.begin(TARGET)
  const ack = deferred<unknown>()
  f.client.authority.closeConversation = () => ack.promise
  const closing = f.session.close()
  f.session.accept(f.response({ conversationId: 'owned-cap-2' }), TARGET, 1)
  ack.reject(Object.assign(new Error('This conversation turn is no longer active'), { code: 'CONVERSATION_EXPIRED' }))
  await assert.rejects(closing, { code: 'CONVERSATION_EXPIRED' })
  // The replaced capability must still require a separate authoritative close.
  const calls: unknown[][] = []
  f.client.authority.closeConversation = async (...args) => {
    calls.push(args)
    return f.response({ closed: true })
  }
  await f.session.close()
  assert.deepEqual(calls, [['0', TARGET, 'owned-cap-2']])
})

test('close rejects a mismatched/open/malformed ACK instead of accepting a replacement private page', async () => {
  for (const changes of [
    { closed: false },
    { closed: true, targetId: 'other' },
    { closed: true, journal: {} },
    { closed: true, character: { kind: 'character', supported: true } },
  ]) {
    const f = fixture()
    await f.session.begin(TARGET)
    f.client.authority.closeConversation = async () => f.response(changes)
    await assert.rejects(f.session.close())
    assert.equal(f.client.conversationState!.status, 'rejected')
    assert.deepEqual(f.client.conversationState!.options, [])
  }
})

test('late close ACK after stop cannot revive dialogue, character or journal state', async () => {
  const f = fixture()
  await f.session.begin(TARGET)
  const ack = deferred<unknown>()
  f.client.authority.closeConversation = () => ack.promise
  const closing = f.session.close(),
    response = f.response({ closed: true })
  f.client.stopped = true
  f.client.ready = false
  f.client.conversationState = null
  f.client.characterState = null
  f.client.journalState = null
  ack.resolve(response)
  await assert.rejects(closing, /stopped/i)
  assert.equal(f.client.conversationState, null)
  assert.equal(f.client.journalState, null)
  assert.equal(f.client.characterState, null)
})

test('closing an already closed local panel sends no capability or transport action', async () => {
  const f = fixture()
  f.client.authority.closeConversation = () => assert.fail('No private session exists')
  const closed = f.session.close()
  assert.equal(f.client.conversationState!.status, 'closed')
  await closed
})

function ownedFixture() {
  const entities = new Map<string, AuthorityEntity>(),
    map = { entityManager: { entities } } as unknown as AuthorityMap
  const npc = {
    id: 'owned-npc',
    sourcePath: TARGET,
    map,
    base: { type: 'Npc', prototype: 1, location: { x: 1, y: 1 }, flags: { hasAny: () => false } },
    npc: { conversationSupported: true, conversationId: 'owned' },
    critter: {},
  } as unknown as AuthorityEntity
  const actor = {
    id: '0',
    sourcePath: 'owned-pc',
    map,
    base: { type: 'Pc', location: { x: 1, y: 2 } },
  } as unknown as AuthorityEntity
  entities.set(npc.id, npc)
  entities.set(actor.id, actor)
  const ownership = {
    items: new Map([['owned-token', { type: 'Generic', movable: true }]]),
    validateCurrent() {},
    actorInventory: () => ({ items: [] }),
  } as unknown as InventoryOwnership
  const document = {
    version: 1,
    quests: [{ id: 'owned-quest', title: 'Owned title', activeText: 'Owned active', completedText: 'Owned complete' }],
    conversations: [
      {
        id: 'owned',
        targetId: TARGET,
        label: 'Owned speaker',
        questId: 'owned-quest',
        nodes: [
          {
            id: 'offer',
            text: 'Owned offer',
            options: [
              { id: 'start', text: 'Start', effect: 'start' },
              { id: 'close', text: 'Close', effect: 'close' },
            ],
          },
          {
            id: 'active',
            text: 'Owned active',
            options: [
              {
                id: 'complete',
                text: 'Complete',
                effect: 'complete',
                condition: { kind: 'held-item', itemId: 'owned-token' },
              },
              { id: 'close', text: 'Close', effect: 'close' },
            ],
          },
          { id: 'completed', text: 'Owned complete', options: [{ id: 'close', text: 'Close', effect: 'close' }] },
        ],
      },
    ],
  }
  return { conversations: new Interactions(map, ownership, document), actor, npc, owner: {} }
}

test('owned close checks target, token, socket and exact actor identity before consuming the turn', () => {
  const f = ownedFixture(),
    offered = f.conversations.talk(TARGET, f.owner, f.actor)
  assert.ok('result' in offered)
  const capability = { targetId: TARGET, conversationId: offered.result.conversationId! },
    active = f.conversations.active,
    before = f.conversations.checkpointStates()
  for (const [intent, socket, actor] of [
    [{ ...capability, targetId: 'wrong' }, f.owner, f.actor],
    [{ ...capability, conversationId: 'wrong' }, f.owner, f.actor],
    [capability, {}, f.actor],
    [capability, f.owner, { ...f.actor }],
  ] as const) {
    assert.equal(f.conversations.closeConversation(intent, socket, actor).code, 'CONVERSATION_EXPIRED')
    assert.strictEqual(f.conversations.active, active)
    assert.deepEqual(f.conversations.checkpointStates(), before)
  }
  f.npc.base.location.x = 40
  const closed = f.conversations.closeConversation(capability, f.owner, f.actor)
  assert.ok('result' in closed)
  assert.equal(closed.changed, false)
  assert.equal(closed.result.closed, true)
  assert.equal(f.conversations.active, null)
  assert.deepEqual(f.conversations.checkpointStates(), before)
  assert.equal(f.conversations.closeConversation(capability, f.owner, f.actor).code, 'CONVERSATION_EXPIRED')
})

test('an old owned close cannot end a later turn, including a new capability for the same speaker', () => {
  const f = ownedFixture(),
    old = f.conversations.talk(TARGET, f.owner, f.actor)
  assert.ok('result' in old)
  const current = f.conversations.talk(TARGET, f.owner, f.actor)
  assert.ok('result' in current)
  assert.notEqual(old.result.conversationId, current.result.conversationId)
  const active = f.conversations.active
  assert.equal(
    f.conversations.closeConversation(
      { targetId: TARGET, conversationId: old.result.conversationId! },
      f.owner,
      f.actor,
    ).code,
    'CONVERSATION_EXPIRED',
  )
  assert.strictEqual(f.conversations.active, active)
  const closed = f.conversations.closeConversation(
    { targetId: TARGET, conversationId: current.result.conversationId! },
    f.owner,
    f.actor,
  )
  assert.ok('result' in closed)
  assert.equal(closed.result.closed, true)
})

test('pending Close accepts exact confirmation across earlier healing mutations without applying superseded private views', async () => {
  for (const laterMutation of [false, true]) {
    const f = fixture()
    await f.session.begin(TARGET)
    await f.session.reply('owned-reply')
    const ack = deferred<unknown>(),
      commandId = f.client.authority.nextId,
      precedingReplyId = commandId - 1
    let calls = 0,
      characterApplies = 0
    f.client.authority.closeConversation = (...args) => {
      calls++
      assert.deepEqual(args, ['0', TARGET, 'owned-cap-1'])
      f.client.authority.nextId++
      return ack.promise
    }
    f.client.getCharacterSession = () => ({
      apply: () => {
        characterApplies++
        return null
      },
    })
    const closing = f.session.close(),
      epoch = f.session.epoch
    // A queued healing callback can publish a mutation before Close is handled;
    // lastCommand still names the genuine preceding Reply at that boundary.
    f.observe(2, { id: precedingReplyId, type: 'reply', status: 'completed' })
    assert.equal(f.session.epoch, epoch)
    assert.equal(f.client.conversationState!.status, 'pending')
    assert.equal(characterApplies, 0)
    assert.equal(calls, 1)
    // Server publishes its meeting-memory close mutation before returning ACK.
    f.observe(3, { id: commandId, type: 'close-conversation', status: 'completed' })
    const confirmed = f.response({ closed: true })
    if (laterMutation) f.observe(4, { id: commandId, type: 'close-conversation', status: 'completed' })
    const journal = f.client.journalState,
      eventCount = f.events.length
    ack.resolve(confirmed)
    await closing
    assert.equal(f.client.conversationState!.status, 'closed')
    assert.equal(f.client.conversationState!.options!.length, 0)
    assert.equal(f.client.conversationRequest === null, true)
    assert.equal(calls, 1)
    if (laterMutation) {
      assert.equal(characterApplies, 0, 'an older closed ACK supplies no current character projection')
      assert.equal(f.client.journalState === journal, true, 'an older closed ACK cannot replace the current journal')
      assert.equal(
        f.events.slice(eventCount).every(event => event.name === 'Player:ConversationUpdated'),
        true,
      )
    } else {
      assert.equal(characterApplies, 1)
      assert.equal(f.client.journalState!.status, 'ready')
      assert.equal(f.client.journalState!.revision, 3)
    }
    await f.session.close()
    assert.equal(calls, 1, 'consumed capabilities never replay Close')
  }
})

test('pending Close still rejects player world session and private capability replacement', async () => {
  for (const change of ['actor', 'map', 'mapEpoch', 'scriptEpoch', 'sessionEpoch', 'capability']) {
    const f = fixture(),
      ack = deferred<unknown>()
    f.client.authorityState = { ...f.client.authorityState, mapId: 'Owned map', mapEpoch: 1, scriptEpoch: 1 }
    await f.session.begin(TARGET)
    let calls = 0
    f.client.authority.closeConversation = () => {
      calls++
      f.client.authority.nextId++
      return ack.promise
    }
    const closing = f.session.close()
    if (change === 'actor') f.client.player.id = '1'
    else if (change === 'map') f.client.authorityState.mapId = 'Other map'
    else if (change === 'mapEpoch') f.client.authorityState.mapEpoch = 2
    else if (change === 'scriptEpoch') f.client.authorityState.scriptEpoch = 2
    else if (change === 'sessionEpoch') f.session.invalidate('Conversation explicitly replaced.')
    else f.session.accept(f.response({ conversationId: 'owned-cap-2' }), TARGET, 1)
    const replacement = f.client.conversationState,
      journal = f.client.journalState
    f.client.getCharacterSession = () => ({ apply: () => assert.fail('Replaced Close cannot apply character data') })
    ack.resolve(f.response({ closed: true }))
    await assert.rejects(closing, { code: 'CONVERSATION_SUPERSEDED' })
    assert.equal(f.client.conversationRequest === null, true)
    assert.equal(calls, 1)
    assert.equal(f.client.conversationState!.status === 'closed', false, change)
    assert.equal(f.client.journalState === journal, true, change)
    if (change === 'capability') {
      assert.equal(f.client.conversationState === replacement, true)
      const ids: string[] = []
      let freshCharacterApplies = 0
      f.client.getCharacterSession = () => ({
        apply: () => {
          freshCharacterApplies++
          return null
        },
      })
      f.client.authority.closeConversation = async (_actor, _target, conversationId) => {
        ids.push(conversationId)
        return f.response({ closed: true })
      }
      await f.session.close()
      assert.deepEqual(ids, ['owned-cap-2'])
      assert.equal(freshCharacterApplies, 1)
    }
  }
})

test('closed confirmation cannot predate Close submission and late expiry cannot cross a replaced world', async () => {
  const f = fixture()
  await f.session.begin(TARGET)
  f.observe(2, { id: 1, type: 'reply', status: 'completed' })
  f.client.getCharacterSession = () => ({ apply: () => assert.fail('Old Close cannot apply character data') })
  f.client.authority.closeConversation = async () => ({ ...f.response({ closed: true }), revision: 1 })
  await assert.rejects(f.session.close(), { code: 'CONVERSATION_SUPERSEDED' })
  assert.equal(f.client.conversationState!.status, 'rejected')
  for (const outcome of ['closed', 'expired']) {
    const g = fixture(),
      ack = deferred<unknown>()
    g.client.authorityState = { ...g.client.authorityState, mapId: 'Owned map', mapEpoch: 1, scriptEpoch: 1 }
    await g.session.begin(TARGET)
    g.client.authority.closeConversation = () => ack.promise
    const closing = g.session.close(),
      journal = g.client.journalState
    g.client.authorityState.scriptEpoch = 2
    g.client.getCharacterSession = () => ({
      apply: () => assert.fail('Replaced world cannot receive closed projections'),
    })
    if (outcome === 'expired')
      ack.reject(Object.assign(new Error('Turn already consumed'), { code: 'CONVERSATION_EXPIRED' }))
    else ack.resolve(g.response({ closed: true }))
    await assert.rejects(closing, { code: 'CONVERSATION_SUPERSEDED' })
    assert.equal(g.client.conversationState!.status === 'closed', false)
    assert.equal(g.client.journalState === journal, true)
    assert.equal(g.client.conversationRequest === null, true)
  }
})
