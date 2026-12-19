// SPDX-License-Identifier: GPL-3.0-or-later
// Real original body/ART, owned editable TS, and an actual common goal53.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const option = (key: string) => process.env['OPENARCANUM_NPC_BODIES_' + key],
  job = () => new Promise<void>(resolve => setImmediate(resolve))
const canonical = (v: any): any =>
  Array.isArray(v)
    ? v.map(canonical)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map(k => [k, canonical(v[k])]),
        )
      : v
const sections = (v: any) =>
  Object.fromEntries(
    Object.keys(v)
      .filter(k => k !== 'savedAt')
      .sort()
      .map(k => [
        k,
        crypto
          .createHash('sha256')
          .update(JSON.stringify(canonical(v[k])))
          .digest('hex'),
      ]),
  )
test('independent NPC body rotates through SCR133 and retains actual goal53 and word state across restore', {
  skip: option('ENABLED') !== '1',
  timeout: 270000,
}, async t => {
  const report: any = { completed: false, diagnostics: [] }
  let server: any, pending: any
  try {
    const api = require(path.resolve(option('API')!)),
      error = console.error.bind(console)
    let now = performance.now()
    t.mock.method(performance, 'now', () => now)
    t.mock.method(console, 'error', (...a: any[]) => {
      report.diagnostics.push(a.map(String).join(' '))
      error(...a)
    })
    server = api.createAuthorityServer({
      dataPath: path.resolve(option('DATA')!),
      mapId: 'Arcanum1-024-fixed',
      port: 0,
      tickMs: 1000,
      allowPause: true,
      soundDirectory: path.resolve('local-data/sound-schemes-v2'),
      pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
    })
    await server.start()
    clearInterval(server.timer)
    server.timer = null
    await server.setPausedAsync({ id: 1, type: 'pause' })
    await job()
    const world = server.sourceSpellWorld,
      engine = server.scripts.engine,
      actors = [...server.world.entityManager.entities.values()] as any[],
      actor = actors.find(
        a => a.sourcePath === 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json',
      ),
      peer = actors.find(a => a.base.type === 'Npc' && a !== actor),
      follower = actors.find(a => a.base.prototype === 17256),
      word = () => world.peekActorAnimationAid(actor),
      pose = () => world.readActorAnimationPose(actor),
      snapshot = () => sections(server.createCheckpoint()),
      turns = () => world.actorAnimationSnapshot().cells,
      commit = (tx: any) => {
        pending = tx
        tx.commit()
        pending = null
        tx.flushEffects()
        assert.deepEqual(tx.publicationErrors, [])
      },
      prepare = (entryLine: number, target = actor) =>
        engine.prepare({
          scriptId: 'owned:npc-bodies',
          entryLine,
          attachmentPoint: 1,
          triggererId: target.sourcePath,
          attacheeId: null,
          extraId: null,
          playerId: '0',
        })
    assert.ok(actor && peer && follower)
    assert.equal(server.options.nativeCombat, undefined)
    assert.equal(server.options.npcMotion, undefined)
    assert.equal(server.createCheckpoint().originalNativeCombat, null)
    const sourceWord = actor.visual.classes.current.rawId,
      peerWord = peer.visual.classes.current.rawId,
      b = api.readAuthoritySourceNpcBodyOwners(server, world, actor)
    const followerTarget =
      (((world.actorAnimationSnapshot().actors.find((r: any) => r.actorId === follower.sourcePath).currentAid >>> 11) &
        7) +
        1) &
      7
    assert.equal(b.actor === actor, true)
    assert.equal(word(), sourceWord)
    assert.equal(world.peekActorAnimationAid(peer), null)
    assert.throws(() => api.readAuthoritySourceNpcBodyOwners(server, world, peer))
    if (option('INPUT')) {
      const saved = JSON.parse(fs.readFileSync(option('INPUT')!, 'utf8'))
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(snapshot(), sections(saved))
      report.freshRestored = true
    } else {
      // Warm the ordinary SDK module namespace before whole-checkpoint no-ops.
      commit(prepare(0))
      await job()
      assert.equal(word(), api.originalNpcScriptRotation(sourceWord, 2))
      const before = snapshot()
      pending = prepare(1)
      pending.rollback()
      pending = null
      await job()
      assert.deepEqual(snapshot(), before)
      report.rotationRollback = true
      const finalizer = engine.host.prepareFinalizedWorld
      let bodyApplied = false
      engine.host.prepareFinalizedWorld = (...args: any[]) => {
        const participant = finalizer(...args)
        assert.ok(participant)
        return {
          ...participant,
          apply() {
            participant.apply()
            bodyApplied = true
            throw Error('owned failure after actual body apply')
          },
        }
      }
      try {
        pending = prepare(1)
        assert.throws(() => pending.commit(), /owned failure after actual body apply/)
        pending.rollback()
        pending = null
      } finally {
        engine.host.prepareFinalizedWorld = finalizer
      }
      await job()
      assert.equal(bodyApplied, true)
      assert.deepEqual(snapshot(), before)
      report.appliedBodyRollback = true
      assert.throws(() => prepare(3))
      await job()
      assert.deepEqual(snapshot(), before)
      report.faultRollback = true
      assert.throws(() => prepare(0, peer))
      await job()
      assert.deepEqual(snapshot(), before)
      report.foreignActorRejected = true
      commit(prepare(1))
      await job()
      assert.equal(pose().direction, 7)
      commit(prepare(2))
      await job()
      assert.equal(pose().direction, 0)
      report.immediateRotation = true
      const body = world.readActorAnimationBody(actor),
        publicRow = server.getSnapshot().npcs.find((r: any) => r.id === actor.sourcePath)
      assert.ok(body)
      assert.equal(body.currentAid, word())
      assert.equal(publicRow.sourceBody.currentAid, word())
      assert.equal(publicRow.sourceLifecycle.life, 'conscious')
      report.publicBody = true
      assert.deepEqual(turns(), [])
      commit(
        engine.prepareDraft(
          (draft: any) => {
            const result = world.requestActorAnimationTurn(actor.sourcePath, 4, draft)
            assert.equal(result.registered, true)
            assert.equal(result.scheduled, true)
            const second = world.requestActorAnimationTurn(follower.sourcePath, followerTarget, draft)
            assert.equal(second.registered, true)
            assert.equal(second.scheduled, true)
          },
          { scriptId: 'engine:owned-body-turn', line: 0 },
        ),
      )
      await job()
      assert.equal(turns().length, 2)
      const saved = server.createCheckpoint(),
        beforeRestore = snapshot()
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(snapshot(), beforeRestore)
      report.activeTurnRestored = true
      if (option('SAVE')) fs.writeFileSync(option('SAVE')!, JSON.stringify(server.createCheckpoint()) + '\n')
    }
    assert.equal(turns().length, 2)
    await server.setPausedAsync({ id: 2, type: 'resume' })
    let frames = 0
    while (turns().length && frames < 24) {
      now = Math.max(now, server.scriptTickAt + 50)
      await server.advanceSimulationAsync(now)
      await job()
      server.assertHealthyWorld()
      frames++
    }
    await server.setPausedAsync({ id: 3, type: 'pause' })
    await job()
    assert.deepEqual(turns(), [])
    assert.equal(pose().direction, 4)
    assert.equal(
      (world.actorAnimationSnapshot().actors.find((r: any) => r.actorId === follower.sourcePath).currentAid >>> 11) & 7,
      followerTarget,
    )
    report.followerTurnCompleted = true
    report.turnCompleted = true
    report.frames = frames
    assert.equal(actor.visual.classes.current.rawId, sourceWord)
    assert.equal(peer.visual.classes.current.rawId, peerWord)
    assert.equal(world.peekActorAnimationAid(peer), null)
    const saved = server.createCheckpoint(),
      before = snapshot()
    server.applyCheckpoint(server.validateCheckpoint(saved))
    await job()
    assert.deepEqual(snapshot(), before)
    report.checkpointSections = Object.keys(before).length
    report.finalWord = word()
    report.settledRestored = true
    server.assertHealthyWorld()
    assert.deepEqual(report.diagnostics, [])
    report.completed = true
  } finally {
    pending?.rollback()
    if (server) {
      await server.stop()
      assert.equal(server.world.entityManager.entities.size, 0)
      assert.equal(server.assetLoader.archives.length, 0)
      report.stopped = true
    }
    if (option('REPORT')) fs.writeFileSync(option('REPORT')!, JSON.stringify(report, null, 2) + '\n')
  }
})
