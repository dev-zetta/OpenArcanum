// SPDX-License-Identifier: GPL-3.0-or-later
// Actual Source birth/ownership/References/Resources/Calendar/run/queue owner.
// Trusted producer calls are intentional: no native admission, Goal, components,
// public Invigorator Use or presentation acceptance is manufactured here.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const job = () => new Promise<void>(resolve => setImmediate(resolve))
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
test('Source retained189 producer owns its consumed source timer and checkpoint lifetime', {
  skip: process.env.OPENARCANUM_SOURCE_LIFETIME !== '1',
  timeout: 270000,
}, async t => {
  const report: any = {
      completed: false,
      scope:
        'Actual Source item birth/public pickup, trusted admitted-run producer, consumption, fresh duration stats, owned type5 enrollment and checkpoint join. No native admission/Goal,189 components, expiry, Use or Wine acceptance.',
    },
    diagnostics: string[] = []
  let server: any, client: any
  try {
    const wall = performance.now()
    t.mock.method(performance, 'now', () => wall)
    const api = require(path.resolve(process.env.OPENARCANUM_SOURCE_LIFETIME_API!))
    server = api.createAuthorityServer({
      dataPath: path.resolve(process.env.OPENARCANUM_SOURCE_LIFETIME_DATA!),
      scriptManifestPath: path.resolve(process.env.OPENARCANUM_SOURCE_LIFETIME_SCRIPTS!),
      mapId: 'Arcanum1-024-fixed',
      port: 0,
      tickMs: 1000,
      soundDirectory: path.resolve('local-data/sound-schemes-v2'),
      pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
      nativeCombat: {
        profile: 'declared-source-native-combat-v1',
        actorId: 'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json',
      },
    })
    const session = await server.start()
    clearInterval(server.timer)
    server.timer = null
    client = new api.AuthorityClient(
      { url: session.url, token: session.ownerToken, protocolVersion: api.AUTHORITY_PROTOCOL_VERSION },
      {
        onSnapshot() {},
        onError(e: unknown) {
          diagnostics.push(String(e))
        },
      },
    )
    await client.start()
    assert.equal((await client.pause('0')).ok, true)
    await job()
    const current = () => server.createCheckpoint(),
      commit = (body: any) => {
        const tx = server.scripts.engine.prepareDraft(body)
        tx.commit()
        tx.flushEffects()
        assert.deepEqual(tx.publicationErrors, [])
        server.publish()
      },
      input = process.env.OPENARCANUM_SOURCE_LIFETIME_INPUT
    if (input) {
      const saved = JSON.parse(fs.readFileSync(input, 'utf8'))
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(sections(current()), sections(saved))
      await job()
      const row = current().originalSpellRuns.runs[0]
      assert.equal(row.consumed, true)
      assert.equal(row.lifetime.timers.length, 1)
      assert.equal(server.originalSpellRuns.pending().length, 1)
      report.freshRestoreSections = 54
    } else {
      let id = ''
      const at = [server.player.base.location.x, server.player.base.location.y]
      commit((draft: any) => {
        id = server.itemBirths.create(10114, 'Arcanum1-024-fixed', at, draft)
      })
      await job()
      await client.resume('0')
      try {
        const picked = await client.pickup('0', id, server.revision)
        assert.equal(picked.ok, true)
      } finally {
        await client.pause('0')
        await job()
      }
      const item = server.world.entityManager.entities.get(id)
      assert.ok(item)
      const history = api.readOriginalItemBirthHistory(server.itemBirths.sourceHistory(id), server.ownership)
      assert.equal(history.contentIdentity, history.declaration.contentIdentity)
      assert.notEqual(history.contentIdentity, history.template.contentIdentity)
      let token: any
      commit((draft: any) => {
        const [invocation] = server.originalSpellRuns.captureUiItemUsed(item, server.player, draft)
        assert.equal(server.originalSpellRuns.readInvocation(invocation, draft).definition.id, 189)
        token = server.originalSpellRuns.stageAdmittedRun(invocation, draft)
        server.originalSpellRuns.stageConsumed(item, draft)
        server.items.destroy(id, draft, {
          scriptId: 'engine:owned-lifetime-producer',
          attacheeId: id,
          triggererId: '0',
          playerId: '0',
        })
        server.originalSpellRuns.stageBegin(token, draft)
        assert.equal(server.originalSpellRuns.stageDuration(token, draft), true)
      })
      await job()
      const saved = current(),
        row = saved.originalSpellRuns.runs[0],
        cell = saved.originalSpellRuns.pool.cells[row.slot],
        timer = row.lifetime.timers[0]
      assert.equal(saved.version, 85)
      assert.equal(saved.originalSpellRuns.version, 2)
      assert.equal(row.consumed, true)
      assert.deepEqual([cell.definitionId, cell.action, cell.flags, cell.sourceType], [189, 2, 0x15, -1])
      assert.equal(timer.dueMs, row.lifetime.startedAtGameMs + 480000)
      assert.equal(timer.mode, 1)
      assert.deepEqual(
        saved.scripts.engine.scheduled.find((r: any) => r.id === timer.id),
        {
          id: timer.id,
          dueMs: timer.dueMs,
          event: { kind: 'original-spell', nativeType: 5, holderId: null, runId: row.slot, mode: 1 },
        },
      )
      assert.equal(server.ownership.isDestroyed(id), true)
      assert.equal(server.originalSpellRuns.readForGoal(token).source, null)
      const stable = sections(saved)
      await job()
      for (const kind of ['missing-timer', 'deadline', 'phase']) {
        const forged = JSON.parse(JSON.stringify(saved)),
          owned = forged.originalSpellRuns.runs[0]
        if (kind === 'missing-timer')
          forged.scripts.engine.scheduled = forged.scripts.engine.scheduled.filter((r: any) => r.id !== timer.id)
        else if (kind === 'deadline') owned.lifetime.deadline.milliseconds++
        else forged.originalSpellRuns.pool.cells[owned.slot].flags = 5
        assert.throws(
          () => server.validateCheckpoint(forged),
          (e: any) => e.code === 'CHECKPOINT_INVALID' && !!e.cause,
        )
        await job()
        assert.deepEqual(sections(current()), stable)
        await job()
      }
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(sections(current()), stable)
      await job()
      fs.writeFileSync(process.env.OPENARCANUM_SOURCE_LIFETIME_CHECKPOINT!, JSON.stringify(current()) + '\n', {
        flag: 'wx',
      })
      report.sameServerRestoreSections = 54
      report.rejectedMalformedCheckpoints = 3
      report.durationGameMilliseconds = 480000
      report.prototypeBasic = 10114
      report.compoundBirthIdentityVerified = true
    }
    assert.deepEqual(diagnostics, [])
    server.assertHealthyWorld()
    report.completed = true
    report.rules = api.CHECKPOINT_RULES_VERSION
  } catch (e) {
    report.error = e instanceof Error ? { message: e.message, stack: e.stack, cause: String(e.cause) } : String(e)
    throw e
  } finally {
    client?.close()
    try {
      if (server) {
        await server.stop()
        assert.equal(server.world.entityManager.entities.size, 0)
        assert.equal(server.assetLoader.archives.length, 0)
        assert.equal(server.timer, null)
      }
      report.cleanTeardown = true
    } finally {
      report.diagnostics = diagnostics
      t.diagnostic(JSON.stringify(report))
      if (process.env.OPENARCANUM_SOURCE_LIFETIME_REPORT)
        fs.writeFileSync(process.env.OPENARCANUM_SOURCE_LIFETIME_REPORT, JSON.stringify(report, null, 2) + '\n', {
          flag: 'wx',
        })
    }
  }
})
