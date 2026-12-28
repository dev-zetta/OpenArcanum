// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in private retail data. No game text, script or assets are redistributed.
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
        timer = setTimeout(() => reject(Error('Original heartbeat delivery timed out')), 10000)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}
test('original1330 invites the genuinely approaching player, suppresses repeats, and completes original1329 into the departure heartbeat', {
  skip: process.env.OPENARCANUM_SOURCE_AGENT_HEARTBEAT !== '1',
  timeout: 240000,
}, async t => {
  const root = path.resolve(__dirname, '../../..'),
    data = process.env.OPENARCANUM_SOURCE_DIALOGUE_DATA,
    scripts = process.env.OPENARCANUM_SOURCE_DIALOGUE_SCRIPTS,
    checkpoint = process.env.OPENARCANUM_SOURCE_AGENT_HEARTBEAT_CHECKPOINT
  assert.ok(
    data && scripts && checkpoint,
    'Provide private original1330 data/scripts and the genuine eight-tile stationary checkpoint',
  )
  const { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents:
        "export {createAuthorityServer} from './server/authority/AuthorityServer';export {default as AuthorityClient} from './client/network/AuthorityClient';export {default as ConversationSession} from './client/ConversationSession';export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'source-agent-heartbeat.ts',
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
    })
  const clients: any[] = [],
    diagnostics: string[] = [],
    oldError = console.error
  const report: any = {
    completed: false,
    scope:
      'Original1330 from the actual heartbeat clock, genuine final native Move after three restored walking legs, real private ConversationSession and original1329 completion. Only1330 is enabled;1338 execution, live-agent destruction, desktop/Wine and wall-clock acceptance remain separate.',
    walkFrames: [],
  }
  console.error = (...args: any[]) => {
    diagnostics.push(args.map(String).join(' '))
    oldError(...args)
  }
  try {
    const session = await server.start()
    clearInterval(server.timer)
    server.timer = null
    const pages: any[] = [],
      otherPages: any[] = [],
      observerPages: any[] = [],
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
            if (ui?.authority === client) {
              pages.push(event)
              dialogue.receiveScripted(event.result, event.revision)
            } else otherPages.push(event)
          },
          onError(error: any) {
            diagnostics.push(String(error))
          },
        },
      )
      clients.push(client)
      return { client, joined: await client.start() }
    }
    const owner = await connect()
    assert.equal((await owner.client.pause('0')).ok, true)
    const other = await connect()
    assert.notEqual(other.joined.conversationConnectionId, owner.joined.conversationConnectionId)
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
    assert.equal(
      (await observer.timeout(3000).emitWithAck('authority:join', { version: api.AUTHORITY_PROTOCOL_VERSION })).role,
      'observer',
    )
    const image = JSON.parse(fs.readFileSync(checkpoint, 'utf8'))
    server.applyCheckpoint(server.validateCheckpoint(image))
    await job()
    assert.deepEqual(sections(server.createCheckpoint()), sections(image))
    report.restoredSections = 51
    report.restored = checkpoint
    assert.equal(server.originalActorMetadata, null)
    assert.equal(server.originalNearbyActors !== null, true)
    if (process.env.OPENARCANUM_SOURCE_AGENT_DEPARTURE === '1') {
      const beforeRead = sections(server.createCheckpoint())
      const read = server.scripts.engine.prepareHostDraft((draft: any) => {
        report.nativeScrollDistance = server.scripts.engine.host.scrollDistance.read(draft)
      })
      read.commit()
      read.flushEffects()
      assert.equal(report.nativeScrollDistance, 7)
      assert.deepEqual(sections(server.createCheckpoint()), beforeRead)
      report.scrollReadPreservedSections = 51
      report.scope =
        'Original1330 invitation and original1329 completion after genuine native walking; original1338 then executes on the real idle clock near the player. Source control getter7 and exact saved state are checked. No distant1338/live-agent destruction, broad enablement, desktop/Wine or wall-clock acceptance.'
    }
    const pc = server.player,
      speaker = [...server.world.entityManager.entities.values()].find(
        (entity: any) => entity.sourcePath === targetId,
      ) as any
    assert.ok(speaker)
    assert.deepEqual([pc.base.location.x, pc.base.location.y], [84156, 90220])
    assert.deepEqual([speaker.base.location.x, speaker.base.location.y], [84164, 90219])
    assert.equal(server.scripts.engine.peekBinding(targetId + '#19').scriptId, 'arcanum:1330')
    assert.equal(
      server.scripts.engine.snapshot().scheduled.some((call: any) => call.invocation?.scriptId === 'arcanum:1329'),
      false,
    )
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
      useTarget: async () => assert.fail('The original heartbeat must open dialogue without Use or Talk'),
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
    const move = await owner.client.move(pc.id, [84160, 90220])
    assert.equal(move.ok, true)
    assert.equal(move.status, 'accepted')
    for (let i = 0; i < 30 && pages.length === 0; i++) {
      await server.advanceSimulationAsync(server.scriptTickAt + 250)
      await job()
      await new Promise(resolve => setTimeout(resolve, 10))
      server.assertHealthyWorld()
      const frame = { pc: [pc.base.location.x, pc.base.location.y], moving: !!server.movement, pageCount: pages.length }
      report.walkFrames.push(frame)
      console.log(JSON.stringify(frame))
    }
    assert.equal(pages.length, 1)
    assert.equal(otherPages.length, 0)
    assert.equal(observerPages.length, 0)
    assert.equal(pages[0].connectionId, owner.joined.conversationConnectionId)
    assert.equal(pages[0].result.sourceReplyRevalidation, true)
    assert.equal(server.originalConversations.active.origin, 'scripted')
    assert.equal(ui.conversationState.status, 'ready')
    assert.equal(ui.conversationState.nodeId, '1')
    assert.equal(ui.conversationState.speaker, 'William Radcliffe')
    assert.equal(JSON.stringify(publicImages).includes(ui.conversationState.text), false)
    const opened = ui.conversationState,
      beforeClock = server.scripts.engine.clockMs,
      due = server.scripts.snapshot().heartbeats.find((row: any) => row.objectId === targetId).remainingMs
    report.openedNode = opened.nodeId
    report.automaticOriginalHeartbeat = true
    for (let i = 0; i < 4; i++) {
      await server.advanceSimulationAsync(server.scriptTickAt + 250)
      await job()
      await new Promise(resolve => setTimeout(resolve, 10))
      server.assertHealthyWorld()
      assert.equal(ui.conversationState.status, 'ready')
      assert.equal(pages.length, 1)
    }
    report.elapsedWhileOpen = server.scripts.engine.clockMs - beforeClock
    assert.ok(report.elapsedWhileOpen >= due)
    report.heartbeatWhileOpenSuppressed = true
    report.framesWhileOpen = 4
    await assert.rejects(owner.client.reply(pc.id, targetId, opened.conversationId, '2', opened.revision), {
      code: 'STALE_REVISION',
    })
    report.staleCommandRejected = true
    report.dialogueNodes = ['1']
    for (const [option, expected] of [
      ['2', '13'],
      ['14', '17'],
      ['18', '38'],
    ] as const) {
      const next = await dialogue.reply(option)
      assert.equal(next.status, 'ready')
      assert.equal(next.nodeId, expected)
      report.dialogueNodes.push(next.nodeId)
    }
    const closed = await dialogue.reply('39')
    assert.equal(closed.status, 'closed')
    assert.equal(server.originalConversations.active, null)
    assert.equal(server.scripts.engine.snapshot().shared.flags['arcanum:2132'], 1)
    assert.equal((server.scripts.engine.peekBinding(targetId + '#9').flags & 4) !== 0, true)
    for (let i = 0; i < 20 && server.scripts.engine.peekBinding(targetId + '#19').scriptId === 'arcanum:1330'; i++) {
      await server.advanceSimulationAsync(server.scriptTickAt + 50)
      await job()
      server.assertHealthyWorld()
    }
    assert.equal(server.scripts.engine.peekBinding(targetId + '#19').scriptId, 'arcanum:1338')
    report.completedConversationFlag = 2132
    report.departureHeartbeat = 'arcanum:1338'
    report.closedByOriginalReply = '39'
    if (process.env.OPENARCANUM_SOURCE_AGENT_DEPARTURE === '1') {
      for (let i = 0; i < 20 && server.scripts.aiPermissions[targetId]?.scriptId !== 'arcanum:1338'; i++) {
        await server.advanceSimulationAsync(server.scriptTickAt + 50)
        await job()
        server.assertHealthyWorld()
      }
      assert.deepEqual(server.scripts.aiPermissions[targetId], { scriptId: 'arcanum:1338', allowed: true })
      assert.equal(speaker.scriptOff ?? speaker.base.flags.has('Off'), false)
      assert.equal(speaker.base.flags.has('Destroyed'), false)
      report.departureHeartbeatExecutedNearPlayer = true
    }
    assert.equal((await owner.client.pause(pc.id)).ok, true)
    await job()
    server.assertHealthyWorld()
    const reportPath = process.env.OPENARCANUM_SOURCE_AGENT_HEARTBEAT_REPORT
    if (reportPath) {
      report.checkpoint = reportPath.replace(/\.json$/, '.checkpoint.json')
      fs.writeFileSync(report.checkpoint, JSON.stringify(server.createCheckpoint(), null, 2) + '\n', { flag: 'wx' })
    }
    assert.equal(otherPages.length, 0)
    assert.equal(observerPages.length, 0)
    assert.equal(diagnostics.length, 0)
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
    if (process.env.OPENARCANUM_SOURCE_AGENT_HEARTBEAT_REPORT)
      fs.writeFileSync(process.env.OPENARCANUM_SOURCE_AGENT_HEARTBEAT_REPORT, JSON.stringify(report, null, 2) + '\n', {
        flag: 'wx',
      })
  }
})
