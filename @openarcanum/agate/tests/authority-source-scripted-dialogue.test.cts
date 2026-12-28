// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in private retail content; no dialogue text or assets are redistributed.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto'),
  Module = require('node:module') as typeof import('node:module')
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const actorId = 'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json',
  targetId = 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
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
        timer = setTimeout(() => reject(Error('Private dialogue delivery timed out')), 10000)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}
test('original William dialogue remains usable through production frames with private UI, exact undo and expired-owner rollback', {
  skip: process.env.OPENARCANUM_SOURCE_DIALOGUE_SESSION !== '1',
  timeout: 240000,
}, async t => {
  const root = path.resolve(__dirname, '../../..'),
    data = process.env.OPENARCANUM_SOURCE_DIALOGUE_DATA,
    scripts = process.env.OPENARCANUM_SOURCE_DIALOGUE_SCRIPTS
  assert.ok(data && scripts, 'Provide the private declared Native data and script manifest')
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export {createAuthorityServer,readAuthorityServerNativeCombatOwners} from './server/authority/AuthorityServer';export {default as AuthorityClient} from './client/network/AuthorityClient';export {default as ConversationSession} from './client/ConversationSession';export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'source-scripted-dialogue-tests.ts',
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
  const api = mod.exports as any,
    server = api.createAuthorityServer({
      dataPath: path.resolve(data),
      mapId: 'Arcanum1-024-fixed',
      port: 0,
      tickMs: 1000,
      scriptManifestPath: path.resolve(scripts),
      soundDirectory: path.join(root, 'local-data/sound-schemes-v2'),
      pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
      nativeCombat: { profile: 'declared-source-native-combat-v1', actorId },
    }),
    pending = new Set<any>(),
    clients: any[] = [],
    diagnostics: string[] = [],
    oldError = console.error,
    report: any = {
      completed: false,
      scope:
        'Actual original1329 at unchanged far positions; real ConversationSession with a presentation adapter, real socket and awaited production frames. Optional owned idle timer; not original1330, wall-clock performance, Wine or desktop acceptance.',
    }
  console.error = (...args: any[]) => {
    diagnostics.push(args.map(String).join(' '))
    oldError(...args)
  }
  try {
    const session = await server.start()
    // Own the test clock explicitly, without editing Source state or poses.
    // Await the real production frame method below instead of racing an interval.
    clearInterval(server.timer)
    server.timer = null
    const pages: any[] = [],
      observerPages: any[] = [],
      publicImages: any[] = []
    let receive: ((page: any) => void) | undefined,
      retiredClient: any = null,
      expectedDisconnects = 0,
      ui: any = null,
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
            pages.push(event)
            if (ui?.authority === client) dialogue.receiveScripted(event.result, event.revision)
            receive?.(event)
          },
          onError(error: any) {
            if (
              client === retiredClient &&
              String(error) === 'Error: Local server disconnected: io server disconnect'
            ) {
              expectedDisconnects++
              return
            }
            diagnostics.push(String(error))
          },
        },
      )
      clients.push(client)
      const joined = await client.start()
      return { client, joined }
    }
    let owner = await connect()
    assert.match(owner.joined.conversationConnectionId, /^[a-f0-9]{32}$/)
    assert.equal((await owner.client.pause('0')).ok, true)
    await job()
    const observer = io(session.url, {
      auth: { version: api.AUTHORITY_PROTOCOL_VERSION, token: session.observerToken },
      transports: ['websocket'],
      autoConnect: false,
      reconnection: false,
    })
    clients.push(observer)
    observer.on('authority:snapshot', image => publicImages.push(image))
    observer.on('authority:scripted-conversation', event => observerPages.push(event))
    await bounded(
      new Promise<void>((resolve, reject) => {
        observer.once('connect', resolve)
        observer.once('connect_error', reject)
        observer.connect()
      }),
    )
    const watching = await observer
      .timeout(3000)
      .emitWithAck('authority:join', { version: api.AUTHORITY_PROTOCOL_VERSION })
    assert.equal(watching.role, 'observer')
    const engine = server.scripts.engine,
      world = server.sourceSpellWorld,
      owners = api.readAuthorityServerNativeCombatOwners(server, world),
      speaker = [...server.world.entityManager.entities.values()].find(
        (entity: any) => entity.sourcePath === targetId,
      ) as any
    assert.ok(speaker)
    const pc = server.player
    assert.deepEqual([pc.base.location.x, pc.base.location.y], [84132, 90220])
    assert.deepEqual([speaker.base.location.x, speaker.base.location.y], [84164, 90219])
    const prepare = () =>
        engine.prepare({
          scriptId: 'arcanum:1329',
          attachmentId: targetId + '#9',
          attachmentPoint: 9,
          entryLine: 0,
          triggererId: pc.id,
          attacheeId: targetId,
          playerId: pc.id,
        }),
      digest = () => sections(server.createCheckpoint()),
      before = digest(),
      sectionCount = Object.keys(before).length
    assert.equal(sectionCount, 54)
    const undo = prepare()
    pending.add(undo)
    undo.commit()
    assert.ok(server.originalConversations.active)
    assert.equal(pages.length, 0)
    undo.rollback()
    pending.delete(undo)
    await job()
    assert.deepEqual(digest(), before)
    assert.equal(server.originalConversations.active, null)
    report.appliedUndoSections = sectionCount
    const expired = prepare()
    pending.add(expired)
    const connection = server.io.sockets.sockets.get(owner.client.socket.id)
    assert.ok(connection)
    // Retire the genuine server socket synchronously. A new join publishes a
    // snapshot, so it must wait until this prepared native transaction unwinds.
    retiredClient = owner.client
    connection.disconnect(true)
    assert.throws(() => expired.commit(), /owner expired/)
    pending.delete(expired)
    await job()
    assert.deepEqual(digest(), before)
    assert.equal(server.originalConversations.active, null)
    assert.equal(pages.length, 0)
    report.expiredOwnerRollbackSections = sectionCount
    owner = await connect()
    await job()
    assert.equal(expectedDisconnects, 1)
    report.expectedOwnerDisconnects = expectedDisconnects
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
      useTarget: async () => assert.fail('No synthetic Talk approach'),
      getCharacterSession: () => ({ apply: () => null }),
      assertAuthorityCommandReady() {
        if (ui.stopped || !ui.ready || ui.conversationRequest) throw Error('Source presentation adapter is unavailable')
      },
    }
    dialogue = new api.ConversationSession(ui)
    dialogue.observe(
      ui.authorityState,
      ui.authorityState.actors.find((actor: any) => actor.id === pc.id),
    )
    // Resume before opening: pause/resume intentionally closes current sessions.
    assert.equal((await owner.client.resume('0')).ok, true)
    const tx = prepare()
    pending.add(tx)
    tx.commit()
    tx.flushEffects()
    pending.delete(tx)
    assert.equal(tx.publicationErrors.length, 0)
    assert.equal(pages.length, 0)
    const delivered = new Promise<any>(resolve => {
      receive = resolve
    })
    server.publish()
    const event = await bounded(delivered)
    receive = undefined
    await job()
    assert.equal(pages.length, 1)
    assert.equal(event.connectionId, owner.joined.conversationConnectionId)
    assert.equal(event.result.targetId, targetId)
    assert.equal(event.result.nodeId, '1')
    assert.equal(event.result.speaker, 'William Radcliffe')
    assert.equal(event.result.closed, false)
    assert.deepEqual(
      event.result.options.map((option: any) => option.id),
      ['2', '3', '4'],
    )
    assert.equal(observerPages.length, 0)
    assert.equal(JSON.stringify(publicImages).includes(event.result.text), false)
    assert.equal(event.result.sourceReplyRevalidation, true)
    assert.equal(ui.conversationState.status, 'ready')
    report.ownerOnlyPage = true
    report.openedNode = '1'
    const turns = world
      .sourceAttackExecutionView(owners.native)
      .scheduler.cells.filter((cell: any) => cell.lane === 'turn' && cell.subject === targetId)
    assert.equal(turns.length, 1)
    report.queuedSpeakerTurn = true
    await server.advanceSimulationAsync(server.scriptTickAt + 50)
    await job()
    await new Promise(resolve => setTimeout(resolve, 10))
    server.assertHealthyWorld()
    assert.equal(ui.conversationState.status, 'ready')
    assert.equal(ui.conversationState.revision, owner.client.snapshot.revision)
    assert.ok(server.originalConversations.active.revision < server.mutationRevision)
    report.frameBeforeReply = true
    await assert.rejects(owner.client.reply(pc.id, targetId, event.result.conversationId, '2', event.revision), {
      code: 'STALE_REVISION',
    })
    report.staleCommandRejected = true
    const reply = await dialogue.reply('2')
    assert.equal(reply.status, 'ready')
    assert.equal(reply.nodeId, '13')
    report.replyNode = '13'
    report.realConversationSession = true
    await dialogue.close()
    assert.equal(ui.conversationState.status, 'closed')
    assert.equal(server.originalConversations.active, null)
    assert.equal(observerPages.length, 0)
    report.closed = true
    await server.advanceSimulationAsync(server.scriptTickAt + 50)
    await job()
    server.assertHealthyWorld()
    report.productionFrameAfterClose = true
    const timerScript = process.env.OPENARCANUM_SOURCE_DIALOGUE_TIMER_SCRIPT
    if (timerScript) {
      const scheduled = engine.prepare({
        scriptId: timerScript,
        attachmentPoint: 19,
        triggererId: pc.id,
        attacheeId: targetId,
        playerId: pc.id,
      })
      pending.add(scheduled)
      scheduled.commit()
      scheduled.flushEffects()
      pending.delete(scheduled)
      assert.equal(scheduled.publicationErrors.length, 0)
      const timers = engine.snapshot().scheduled.filter((row: any) => row.invocation?.scriptId === 'arcanum:1329')
      assert.equal(timers.length, 1)
      assert.equal(timers[0].invocation.attachmentPoint, 19)
      for (let i = 0; i < 4 && pages.length < 2; i++) {
        await server.advanceSimulationAsync(server.scriptTickAt + 50)
        await job()
        await new Promise(resolve => setTimeout(resolve, 10))
        server.assertHealthyWorld()
      }
      assert.equal(pages.length, 2)
      assert.equal(ui.conversationState.status, 'ready')
      assert.equal(ui.conversationState.nodeId, '1')
      report.idleTimerDelivered = true
      for (let i = 0; i < 4; i++) {
        await server.advanceSimulationAsync(server.scriptTickAt + 50)
        await job()
        await new Promise(resolve => setTimeout(resolve, 10))
        server.assertHealthyWorld()
        assert.equal(ui.conversationState.status, 'ready')
      }
      assert.equal(ui.conversationState.revision, owner.client.snapshot.revision)
      await assert.rejects(
        owner.client.reply(pc.id, targetId, pages[1].result.conversationId, '2', pages[1].revision),
        { code: 'STALE_REVISION' },
      )
      const timerReply = await dialogue.reply('2')
      assert.equal(timerReply.status, 'ready')
      assert.equal(timerReply.nodeId, '13')
      report.timerReplyNode = '13'
      report.framesWhileTimerPageOpen = 4
      await dialogue.close()
      assert.equal(ui.conversationState.status, 'closed')
      assert.equal(server.originalConversations.active, null)
      assert.equal(observerPages.length, 0)
    }
    assert.equal(diagnostics.length, 0)
    report.completed = true
  } finally {
    try {
      for (const tx of pending) tx.rollback()
    } finally {
      for (const client of clients) client.close()
      try {
        await server.stop()
      } finally {
        console.error = oldError
      }
    }
    assert.equal(server.world.entityManager.entities.size, 0)
    assert.equal(server.assetLoader.archives.length, 0)
    assert.equal(server.timer, null)
    report.cleanTeardown = true
    report.diagnostics = diagnostics
    t.diagnostic(JSON.stringify(report))
    if (process.env.OPENARCANUM_SOURCE_DIALOGUE_SESSION_REPORT)
      fs.writeFileSync(process.env.OPENARCANUM_SOURCE_DIALOGUE_SESSION_REPORT, JSON.stringify(report, null, 2) + '\n', {
        flag: 'wx',
      })
  }
})
