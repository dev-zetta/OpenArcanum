// SPDX-License-Identifier: GPL-3.0-or-later
// Actual original SCR1041 entry15 slice, independent of public Talk admission.
// The old dialogue-only stage lacks the Native input pair now required by Talk.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto'),
  { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client'),
  { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index'),
  io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const job = () => new Promise<void>(resolve => setImmediate(resolve))
test('original Lukan Float400 still executes through its real Script host and dedicated channel', {
  skip: process.env.OPENARCANUM_SOURCE_LUKAN_FLOAT_KERNEL !== '1',
  timeout: 90000,
}, async t => {
  const report: any = { completed: false, publicTalkClaim: false, diagnostics: [] }
  let server: any, socket: any, pending: any
  try {
    const api = require(path.resolve(process.env.OPENARCANUM_SOURCE_LUKAN_FLOAT_API!)),
      data = path.resolve('local-data/workshops/source-lukan-talk-attempt4/data'),
      id = 'Arcanum1-024-fixed/Sector/1315/1407/Npc/326EEB5C-FFE5-11D3-8F1D-00E02920220C.json'
    let now = performance.now()
    t.mock.method(performance, 'now', () => now)
    const original = console.error.bind(console)
    t.mock.method(console, 'error', (...values: any[]) => {
      report.diagnostics.push(values.map(String).join(' '))
      original(...values)
    })
    server = api.createAuthorityServer({
      dataPath: data,
      mapId: 'Arcanum1-024-fixed',
      port: 0,
      tickMs: 1000,
      allowPause: true,
      pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
    })
    const connection = await server.start()
    clearInterval(server.timer)
    server.timer = null
    await server.setPausedAsync({ id: 1, type: 'pause' })
    await job()
    const actor = [...server.world.entityManager.entities.values()].find((e: any) => e.sourcePath === id) as any
    assert.ok(actor)
    assert.equal(actor.base.prototype, 17106)
    const imported = actor.visual.getCurrent().rawId,
      events: any[] = [],
      snapshots: any[] = []
    socket = io(connection.url, {
      auth: { version: api.AUTHORITY_PROTOCOL_VERSION, token: connection.ownerToken },
      autoConnect: false,
      reconnection: false,
      forceNew: true,
      transports: ['websocket'],
      timeout: 5000,
    })
    socket.on('authority:original-floating-speech', (event: any) => events.push(event))
    socket.on('authority:snapshot', (snapshot: any) => snapshots.push(snapshot))
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', resolve)
      socket.once('connect_error', reject)
      socket.connect()
    })
    const joined = await socket
      .timeout(12000)
      .emitWithAck('authority:join', { version: api.AUTHORITY_PROTOCOL_VERSION })
    assert.equal(joined.ok, true)
    const before = server.sourceGroundOrder.read(server.liveReferences.handleFor(actor)).facts.currentArtId
    pending = server.scripts.engine.prepareHostDraft((draft: any): void => {
      const binding = draft.attachmentBinding(id + '#9')
      assert.equal(binding?.scriptId, 'arcanum:1041')
      assert.equal(
        draft.invoke({
          scriptId: binding.scriptId,
          attachmentId: binding.id,
          attachmentPoint: 9,
          entryLine: 15,
          attacheeId: id,
          triggererId: server.player.id,
          playerId: server.player.id,
        }),
        false,
      )
    })
    pending.commit()
    const tx = pending
    pending = null
    tx.flushEffects()
    assert.deepEqual(tx.publicationErrors, [])
    server.publish()
    for (let n = 0; n < 1000 && events.length === 0; n++) await job()
    assert.equal(events.length, 1)
    const event = api.readOriginalFloatingSpeechEnvelope(events[0]),
      line = event.lines[0],
      document = JSON.parse(fs.readFileSync(path.join(data, 'rules/dialogues/01041.json'), 'utf8')),
      row = document.records.find((r: any) => r.id === 400)
    assert.equal(line.actor.id, id)
    assert.equal(line.actor.prototypeId, 17106)
    assert.equal(line.speechId, -1)
    assert.equal(line.text === row.text || line.text === row.femaleText, true)
    assert.equal(
      snapshots.some(s => s.revision === event.revision && s.originalFloatingSpeech?.sessionId === event.sessionId),
      true,
    )
    assert.equal(
      server.sourceGroundOrder.read(server.liveReferences.handleFor(actor)).facts.currentArtId,
      before,
      'registration does not rotate early',
    )
    await server.setPausedAsync({ id: 2, type: 'resume' })
    for (let n = 0; n < 32; n++) {
      now = Math.max(now, server.scriptTickAt + 25)
      await server.advanceSimulationAsync(now)
      await job()
      server.assertHealthyWorld()
    }
    assert.equal(events.length, 1)
    assert.equal(actor.visual.getCurrent().rawId, imported)
    await server.setPausedAsync({ id: 3, type: 'pause' })
    const saved = server.createCheckpoint()
    server.applyCheckpoint(server.validateCheckpoint(saved))
    await job()
    assert.equal(events.length, 1)
    report.textSha256 = createHash('sha256').update(line.text).digest('hex')
    report.recordId = 400
    report.actualOriginalEntry = 15
    report.sameRestore = true
    assert.deepEqual(report.diagnostics, [])
    report.completed = true
  } catch (error: any) {
    report.error = { message: String(error?.message), stack: String(error?.stack) }
    throw error
  } finally {
    try {
      pending?.rollback()
      socket?.disconnect()
      if (server) {
        await server.stop()
        assert.equal(server.world.entityManager.entities.size, 0)
        assert.equal(server.timer, null)
      }
      report.teardown = true
    } finally {
      if (process.env.OPENARCANUM_SOURCE_LUKAN_FLOAT_REPORT)
        fs.writeFileSync(process.env.OPENARCANUM_SOURCE_LUKAN_FLOAT_REPORT, JSON.stringify(report, null, 2) + '\n', {
          flag: 'wx',
        })
    }
  }
})
