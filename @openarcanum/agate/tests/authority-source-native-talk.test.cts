// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in private retail data and an unmodified, genuinely walked checkpoint.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module')
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const actorId = 'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json'
const targetId = 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
const job = () => new Promise<void>(resolve => setImmediate(resolve))
function canonical(value: any): any {
  return Array.isArray(value)
    ? value.map(canonical)
    : value && typeof value === 'object'
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map(key => [key, canonical(value[key])]),
        )
      : value
}
function sections(image: any) {
  return Object.fromEntries(
    Object.keys(image)
      .filter(key => key !== 'savedAt')
      .sort()
      .map(key => [
        key,
        createHash('sha256')
          .update(JSON.stringify(canonical(image[key])))
          .digest('hex'),
      ]),
  )
}
async function bounded<T>(operation: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Error('Private native Talk timed out')), 10000)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}
test('native Talk uses its requesting socket after a genuine Source walk and retains its private page through production frames', {
  skip: process.env.OPENARCANUM_SOURCE_NATIVE_TALK !== '1',
  timeout: 240000,
}, async t => {
  const root = path.resolve(__dirname, '../../..')
  const data = process.env.OPENARCANUM_SOURCE_DIALOGUE_DATA
  const scripts = process.env.OPENARCANUM_SOURCE_DIALOGUE_SCRIPTS
  const checkpoint = process.env.OPENARCANUM_SOURCE_NATIVE_TALK_CHECKPOINT
  assert.ok(
    data && scripts && checkpoint,
    'Provide private Native data, scripts and the genuine stationary approach checkpoint',
  )
  const { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents:
        "export {createAuthorityServer,readAuthorityServerNativeCombatOwners} from './server/authority/AuthorityServer';export {default as AuthorityClient} from './client/network/AuthorityClient';export {default as ConversationSession} from './client/ConversationSession';export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'source-native-talk-tests.ts',
    },
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const mod = new Module(__filename + '.bundle.cjs', module) as any
  mod.filename = __filename + '.bundle.cjs'
  mod.paths = module.paths
  mod._compile(built.outputFiles[0].text, mod.filename)
  const api = mod.exports as any
  const server = api.createAuthorityServer({
    dataPath: path.resolve(data),
    mapId: 'Arcanum1-024-fixed',
    port: 0,
    tickMs: 1000,
    scriptManifestPath: path.resolve(scripts),
    soundDirectory: path.join(root, 'local-data/sound-schemes-v2'),
    pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
    nativeCombat: { profile: 'declared-source-native-combat-v1', actorId },
  })
  const clients: any[] = [],
    diagnostics: string[] = [],
    oldError = console.error
  const report: any = {
    completed: false,
    scope:
      'Normal Use/Talk after genuine Source walking and a 50-section restore; original1329 with real sockets, ConversationSession and awaited production frames. Not original1330, wall-clock, Wine or desktop acceptance.',
  }
  console.error = (...args: any[]) => {
    diagnostics.push(args.map(String).join(' '))
    oldError(...args)
  }
  try {
    const session = await server.start()
    clearInterval(server.timer)
    server.timer = null
    const automaticPages: any[] = [],
      publicImages: any[] = []
    let ui: any = null,
      dialogue: any = null
    const connect = async () => {
      const client = new api.AuthorityClient(
        { url: session.url, token: session.ownerToken, protocolVersion: api.AUTHORITY_PROTOCOL_VERSION },
        {
          onSnapshot(snapshot: any) {
            if (ui?.authority === client) {
              ui.authorityState = snapshot
              dialogue.observe(
                snapshot,
                snapshot.actors.find((actor: any) => actor.id === '0'),
              )
            }
          },
          onScriptedConversation(event: any) {
            automaticPages.push(event)
          },
          onError(error: any) {
            diagnostics.push(String(error))
          },
        },
      )
      clients.push(client)
      return { client, joined: await client.start() }
    }
    // Join another genuine owner first: Talk must bind the requesting second
    // socket, rather than selecting the first authenticated presentation owner.
    const other = await connect()
    assert.equal((await other.client.pause('0')).ok, true)
    const owner = await connect()
    assert.notEqual(owner.joined.conversationConnectionId, other.joined.conversationConnectionId)
    const observer = io(session.url, {
      auth: { version: api.AUTHORITY_PROTOCOL_VERSION, token: session.observerToken },
      transports: ['websocket'],
      autoConnect: false,
      reconnection: false,
    })
    clients.push(observer)
    observer.on('authority:snapshot', image => publicImages.push(image))
    observer.on('authority:scripted-conversation', event => automaticPages.push(event))
    await bounded(
      new Promise<void>((resolve, reject) => {
        observer.once('connect', resolve)
        observer.once('connect_error', reject)
        observer.connect()
      }),
    )
    assert.equal(
      (await observer.timeout(3000).emitWithAck('authority:join', { version: api.AUTHORITY_PROTOCOL_VERSION })).role,
      'observer',
    )
    const image = JSON.parse(fs.readFileSync(checkpoint, 'utf8'))
    server.applyCheckpoint(server.validateCheckpoint(image))
    await job()
    assert.deepEqual(sections(server.createCheckpoint()), sections(image))
    report.restoredSections = 50
    report.checkpoint = checkpoint
    const pc = server.player
    const speaker = [...server.world.entityManager.entities.values()].find(
      (entity: any) => entity.sourcePath === targetId,
    ) as any
    assert.ok(speaker)
    report.positions = {
      pc: [pc.base.location.x, pc.base.location.y],
      npc: [speaker.base.location.x, speaker.base.location.y],
    }
    assert.deepEqual(report.positions, { pc: [84160, 90220], npc: [84164, 90219] })
    ui = {
      stopped: false,
      ready: true,
      player: { id: pc.id },
      authority: owner.client,
      authorityState: owner.client.snapshot,
      conversationState: null,
      characterState: null,
      journalState: null,
      conversationRequest: null,
      characterRequest: null,
      journalRequest: null,
      events: { emit() {} },
      clearContainerInspection() {},
      invalidateConversation() {
        dialogue.invalidate()
      },
      async useTarget(id: string) {
        const ack = await owner.client.use(pc.id, id)
        assert.equal(ack.ok, true)
        assert.equal(ack.status, 'completed')
        report.realNearUseCompleted = true
      },
      getCharacterSession: () => ({ apply: () => null }),
      assertAuthorityCommandReady() {
        if (ui.stopped || !ui.ready || ui.conversationRequest) throw Error('Source presentation adapter unavailable')
      },
    }
    dialogue = new api.ConversationSession(ui)
    dialogue.observe(
      ui.authorityState,
      ui.authorityState.actors.find((actor: any) => actor.id === pc.id),
    )
    assert.equal((await owner.client.resume('0')).ok, true)
    await job()
    const opened = await dialogue.begin(targetId)
    assert.equal(opened.status, 'ready')
    assert.equal(opened.nodeId, '1')
    assert.equal(opened.speaker, 'William Radcliffe')
    assert.deepEqual(
      opened.options.map((option: any) => option.id),
      ['2', '3', '4'],
    )
    assert.equal(
      server.originalConversations.active.socket === server.io.sockets.sockets.get(owner.client.socket.id),
      true,
    )
    assert.equal(automaticPages.length, 0)
    assert.equal(JSON.stringify(publicImages).includes(opened.text), false)
    report.requestingSecondOwnerAccepted = true
    report.noAutomaticPublication = true
    report.openedNode = opened.nodeId
    const firstRevision = opened.revision
    const owners = api.readAuthorityServerNativeCombatOwners(server, server.sourceSpellWorld)
    const turns = server.sourceSpellWorld
      .sourceAttackExecutionView(owners.native)
      .scheduler.cells.filter((cell: any) => cell.lane === 'turn' && cell.subject === targetId)
    assert.equal(turns.length, 1)
    report.queuedSpeakerTurn = true
    for (let i = 0; i < 4; i++) {
      await server.advanceSimulationAsync(server.scriptTickAt + 50)
      await job()
      await new Promise(resolve => setTimeout(resolve, 10))
      server.assertHealthyWorld()
      assert.equal(ui.conversationState.status, 'ready')
    }
    assert.equal(ui.conversationState.revision, owner.client.snapshot.revision)
    await assert.rejects(owner.client.reply(pc.id, targetId, opened.conversationId, '2', firstRevision), {
      code: 'STALE_REVISION',
    })
    report.framesWhileOpen = 4
    report.staleCommandRejected = true
    const replied = await dialogue.reply('2')
    assert.equal(replied.status, 'ready')
    assert.equal(replied.nodeId, '13')
    report.replyNode = replied.nodeId
    await dialogue.close()
    assert.equal(ui.conversationState.status, 'closed')
    assert.equal(server.originalConversations.active, null)
    await server.advanceSimulationAsync(server.scriptTickAt + 50)
    await job()
    server.assertHealthyWorld()
    assert.equal(automaticPages.length, 0)
    assert.equal(JSON.stringify(publicImages).includes(opened.text), false)
    assert.equal(diagnostics.length, 0)
    report.closed = true
    report.completed = true
  } catch (error) {
    report.error =
      error instanceof Error ? { name: error.name, message: error.message, stack: error.stack } : String(error)
    throw error
  } finally {
    try {
      for (const client of clients) client.close()
      await server.stop()
    } finally {
      console.error = oldError
    }
    assert.equal(server.world.entityManager.entities.size, 0)
    assert.equal(server.assetLoader.archives.length, 0)
    assert.equal(server.timer, null)
    report.cleanTeardown = true
    report.diagnostics = diagnostics
    t.diagnostic(JSON.stringify(report))
    if (process.env.OPENARCANUM_SOURCE_NATIVE_TALK_REPORT)
      fs.writeFileSync(process.env.OPENARCANUM_SOURCE_NATIVE_TALK_REPORT, JSON.stringify(report, null, 2) + '\n', {
        flag: 'wx',
      })
  }
})
