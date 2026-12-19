// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine Source NoStack/callback composition. The first duration is a trusted
// producer fixture without189 effects; no public admission/Goal/Use is claimed.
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
test('Source NoStack rejection reaches its owned empty callback and preserves the old duration', {
  skip: process.env.OPENARCANUM_SOURCE_INTERRUPT !== '1',
  timeout: 270000,
}, async t => {
  const report: any = {
      completed: false,
      scope:
        'Actual Source births/public pickups, trusted first duration producer, genuine189 NoStack Begin refusal and issued mode2 callback through real ScriptEngine/Casting/run owners. No applied189 buff, native admission/Goal, public Use, duration expiry or FX acceptance.',
    },
    diagnostics: string[] = []
  let server: any, client: any
  try {
    const wall = performance.now()
    t.mock.method(performance, 'now', () => wall)
    const api = require(path.resolve(process.env.OPENARCANUM_SOURCE_INTERRUPT_API!))
    server = api.createAuthorityServer({
      dataPath: path.resolve(process.env.OPENARCANUM_SOURCE_INTERRUPT_DATA!),
      scriptManifestPath: path.resolve(process.env.OPENARCANUM_SOURCE_INTERRUPT_SCRIPTS!),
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
      target = [...server.world.entityManager.entities.values()].find(
        (e: any) =>
          e.sourcePath === 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json',
      )
    assert.ok(target)
    const input = process.env.OPENARCANUM_SOURCE_INTERRUPT_INPUT
    if (input) {
      const saved = JSON.parse(fs.readFileSync(input, 'utf8'))
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(sections(current()), sections(saved))
      report.freshRestoreSections = 54
      await job()
    } else {
      const at = [server.player.base.location.x, server.player.base.location.y],
        ids: string[] = []
      commit((draft: any) => {
        for (let i = 0; i < 2; i++) ids.push(server.itemBirths.create(10114, 'Arcanum1-024-fixed', at, draft))
      })
      await job()
      for (const id of ids) {
        await client.resume('0')
        try {
          assert.equal((await client.pickup('0', id, server.revision)).ok, true)
        } finally {
          await client.pause('0')
          await job()
        }
      }
      const consume = (id: string, draft: any) => {
        const item = server.world.entityManager.entities.get(id),
          [invocation] = server.originalSpellRuns.captureUiItemUsed(item, target, draft),
          token = server.originalSpellRuns.stageAdmittedRun(invocation, draft)
        server.originalSpellRuns.stageConsumed(item, draft)
        server.items.destroy(id, draft, {
          scriptId: 'engine:owned-interrupt-producer',
          attacheeId: id,
          triggererId: '0',
          playerId: '0',
        })
        return token
      }
      let older: any, rejected: any
      commit((draft: any) => {
        older = consume(ids[0]!, draft)
        server.originalSpellRuns.stageBegin(older, draft)
        assert.equal(server.originalSpellRuns.stageDuration(older, draft), true)
      })
      await job()
      const oldTimer = current().originalSpellRuns.runs[0].lifetime.timers[0]
      commit((draft: any) => {
        rejected = consume(ids[1]!, draft)
        assert.equal(api.findAuthorityOriginalSpellNoStack(server.originalSpellRuns, rejected, 189, target, draft), 0)
        assert.deepEqual(api.beginAuthorityOriginalRetainedTimedRun(server.originalSpellCasting, rejected, draft), {
          status: 'waiting-interrupt',
          components: 0,
          effectMutations: 0,
        })
        //4571E0 is ordinary enqueue, not duration deduplication.
        server.originalSpellRuns.stageRejectedBegin(rejected, draft)
      })
      await job()
      const saved = current(),
        rows = saved.originalSpellRuns.runs,
        second = rows.find((r: any) => r.slot === 1)
      assert.equal(rows.length, 2)
      assert.equal(second.lifetime.deadline, null)
      assert.equal(second.lifetime.timers.length, 2)
      assert.equal(
        second.lifetime.timers.every((r: any) => r.mode === 2),
        true,
      )
      assert.deepEqual(rows[0].lifetime.timers, [oldTimer])
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(sections(current()), sections(saved))
      await job()
      fs.writeFileSync(process.env.OPENARCANUM_SOURCE_INTERRUPT_CHECKPOINT!, JSON.stringify(current()) + '\n', {
        flag: 'wx',
      })
      report.sameServerRestoreSections = 54
      report.noStackMatchedSlot = 0
      report.duplicateInterruptRequests = 2
    }
    const pending = current(),
      before = sections(pending),
      old = JSON.stringify(pending.originalSpellRuns.runs.find((r: any) => r.slot === 0)),
      oldTimer = pending.originalSpellRuns.runs.find((r: any) => r.slot === 0).lifetime.timers[0]
    // A genuine draft and matching numeric payload still cannot impersonate the
    // exact event currently popped by the actual ScriptEngine.
    let calls = 0
    const proxy = new Proxy(
      {},
      {
        get() {
          calls++
          throw Error('event supplier')
        },
      },
    )
    assert.throws(() =>
      server.scripts.engine.prepareDraft((draft: any) => {
        server.originalSpellRuns.beginTimerDispatch(proxy, draft)
      }),
    )
    assert.equal(calls, 0)
    await job()
    assert.deepEqual(sections(current()), before)
    await job()
    assert.throws(() =>
      server.scripts.engine.prepareDraft((draft: any) => {
        api.dispatchAuthorityOriginalTimedInterrupt(
          server.originalSpellCasting,
          { kind: 'original-spell', nativeType: 5, holderId: null, runId: 1, mode: 2 },
          draft,
        )
      }),
    )
    await job()
    assert.deepEqual(sections(current()), before)
    await job()
    const originalDispatch = server.scripts.engine.host.dispatchHostEvent
    for (const wrong of ['copy-event', 'unfinished', 'unprocessed', 'copy-receipt']) {
      server.scripts.engine.host.dispatchHostEvent = (event: any, draft: any) => {
        if (event.kind !== 'original-spell') return originalDispatch(event, draft)
        if (wrong === 'copy-event') {
          server.originalSpellRuns.beginTimerDispatch({ ...event }, draft)
          return
        }
        const claim = server.originalSpellRuns.beginTimerDispatch(event, draft)
        if (wrong === 'unprocessed') server.originalSpellRuns.finishTimerDispatch(claim, draft)
        if (wrong === 'copy-receipt') server.originalSpellRuns.stageTimerProcessing({ ...claim }, 4, draft)
      }
      try {
        assert.throws(() => server.scripts.engine.prepareGameTimePassage(1000))
      } finally {
        server.scripts.engine.host.dispatchHostEvent = originalDispatch
      }
      await job()
      assert.deepEqual(sections(current()), before)
      await job()
    }
    report.invalidDispatchRejections = 4
    // Roll back a fully committed callback before publication. These bounded
    // owner transactions do not claim a committed production animation tick.
    const undo = server.scripts.engine.prepareGameTimePassage(1000)
    undo.commit()
    undo.preflightRollback()
    undo.rollback()
    await job()
    assert.deepEqual(sections(current()), before)
    await job()
    report.committedUndoSections = 54
    const fault = server.scripts.engine.prepareGameTimePassage(1000, (draft: any) =>
      draft.enlist({
        apply() {
          throw Error('owned timer completion fault')
        },
        rollback() {},
      }),
    )
    assert.throws(() => fault.commit(), /owned timer completion fault/)
    fault.rollback()
    await job()
    assert.deepEqual(sections(current()), before)
    await job()
    report.lateFaultSections = 54
    await server.advanceSimulationAsync(server.scriptTickAt + 125)
    await job()
    assert.deepEqual(sections(current()), before)
    await job()
    report.pausedClockPreserved = true
    await client.resume('0')
    await server.advanceSimulationAsync(server.scriptTickAt + 125)
    await client.pause('0')
    await job()
    const ended = current(),
      rows = ended.originalSpellRuns.runs
    assert.equal(rows.length, 1)
    assert.equal(rows[0].slot, 0)
    assert.equal(JSON.stringify(rows[0]), old)
    assert.equal(ended.originalSpellRuns.pool.cells[1].id, -1)
    assert.equal(ended.originalSpellRuns.pool.cells[1].flags, 0)
    assert.deepEqual(
      ended.scripts.engine.scheduled.filter((r: any) => r.event?.kind === 'original-spell'),
      [
        {
          id: oldTimer.id,
          dueMs: oldTimer.dueMs,
          event: { kind: 'original-spell', nativeType: 5, holderId: null, runId: 0, mode: 1 },
        },
      ],
    )
    assert.equal(ended.scripts.engine.clockMs, pending.scripts.engine.clockMs + 1000)
    assert.deepEqual(diagnostics, [])
    server.assertHealthyWorld()
    report.completed = true
    report.rejectedRunRetired = true
    report.oldDurationPreserved = true
    report.productionTick = true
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
      if (process.env.OPENARCANUM_SOURCE_INTERRUPT_REPORT)
        fs.writeFileSync(process.env.OPENARCANUM_SOURCE_INTERRUPT_REPORT, JSON.stringify(report, null, 2) + '\n', {
          flag: 'wx',
        })
    }
  }
})
