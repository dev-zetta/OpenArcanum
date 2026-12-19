// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine Source runtime/resources/FX/type5 expiry. Admission is a trusted
// retained-run producer; native item-use Goals and public Use remain separate.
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
test('Source189 Begin, NoStack and expiry retain genuine forward/reverse FX through restoration', {
  skip: process.env.OPENARCANUM_SOURCE_INVIGORATOR_EXPIRY !== '1',
  timeout: 270000,
}, async t => {
  const report: any = {
      completed: false,
      scope:
        'Actual original-data birth/public pickup; trusted retained-run admission followed by real189 Begin, NoStack and native type5 mode1 End. Genuine Source overlay words/public client projection use the existing normalized overlay clock. No native item-use Goal/public Use, pixels, Wine or native wall-time parity claim.',
    },
    diagnostics: string[] = []
  let server: any, client: any, latest: any
  try {
    const wall = performance.now()
    t.mock.method(performance, 'now', () => wall)
    const api = require(path.resolve(process.env.OPENARCANUM_SOURCE_INVIGORATOR_EXPIRY_API!))
    server = api.createAuthorityServer({
      dataPath: path.resolve(process.env.OPENARCANUM_SOURCE_INVIGORATOR_EXPIRY_DATA!),
      scriptManifestPath: path.resolve(process.env.OPENARCANUM_SOURCE_INVIGORATOR_EXPIRY_SCRIPTS!),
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
        onSnapshot(s: any) {
          latest = s
        },
        onError(e: unknown) {
          diagnostics.push(String(e))
        },
      },
    )
    await client.start()
    assert.equal((await client.pause('0')).ok, true)
    await job()
    const engine = server.scripts.engine,
      runs = server.originalSpellRuns,
      pool = server.eyeCandyPool,
      current = () => server.createCheckpoint(),
      target = [...server.world.entityManager.entities.values()].find(
        (e: any) =>
          e.sourcePath === 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json',
      ),
      read = () => api.readAuthorityResourceActor(server.resources, target),
      count = () => server.resources.readOriginalEffects(target).filter((r: any) => r.id === 318).length,
      lanes = () =>
        pool
          .currentWordLanes()
          .filter((r: any) => r.actorId === target.sourcePath && r.nativeSpell?.definitionId === 1136),
      publish = (tx: any) => {
        tx.commit()
        tx.flushEffects()
        assert.deepEqual(tx.publicationErrors, [])
        server.publish()
      },
      frame = async () => {
        await server.advanceSimulationAsync(server.scriptTickAt + 125)
        await job()
      },
      save = (name: string) => {
        const output = process.env[name]
        if (output) fs.writeFileSync(output, JSON.stringify(current()) + '\n', { flag: 'wx' })
      }
    assert.ok(target)
    const base = read()
    assert.equal(count(), 0)
    assert.deepEqual(
      server.spellEyeCandyContent.projection().definitions.map((r: any) => r.id),
      [902, 1136],
    )
    assert.equal(pool.currentWordSnapshot().version, 3)
    const input = process.env.OPENARCANUM_SOURCE_INVIGORATOR_EXPIRY_INPUT,
      reverseOnly = process.env.OPENARCANUM_SOURCE_INVIGORATOR_EXPIRY_PHASE === 'reverse'
    if (input) {
      const saved = JSON.parse(fs.readFileSync(input, 'utf8'))
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(sections(current()), sections(saved))
      await job()
      report.freshRestoreSections = 54
      server.publish()
      await client.pause('0')
      await job()
      if (reverseOnly) {
        assert.equal(count(), 0)
        assert.equal(lanes().length, 2)
        assert.equal(
          lanes().every((r: any) => r.nativeSpell.playFlags === 1),
          true,
        )
      } else {
        assert.equal(count(), 25)
        assert.equal(lanes().length, 2)
        assert.equal(
          lanes().every((r: any) => r.nativeSpell.playFlags === 0),
          true,
        )
      }
    } else {
      const ids: string[] = []
      publish(
        engine.prepareDraft((draft: any) => {
          for (let i = 0; i < 2; i++)
            ids.push(
              server.itemBirths.create(
                10114,
                'Arcanum1-024-fixed',
                [server.player.base.location.x, server.player.base.location.y],
                draft,
              ),
            )
        }),
      )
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
      const before = sections(current()),
        consume = (id: string, draft: any) => {
          const item = server.world.entityManager.entities.get(id),
            [invocation] = runs.captureUiItemUsed(item, target, draft),
            token = runs.stageAdmittedRun(invocation, draft)
          runs.stageConsumed(item, draft)
          server.items.destroy(id, draft, {
            scriptId: 'engine:owned-invigorator-expiry-admission',
            attacheeId: id,
            triggererId: '0',
            playerId: '0',
          })
          return token
        },
        begin = (late = false) =>
          engine.prepareDraft((draft: any) => {
            const token = consume(ids[0]!, draft)
            assert.deepEqual(api.beginAuthorityOriginalRetainedTimedRun(server.originalSpellCasting, token, draft), {
              status: 'waiting-duration',
              components: 4,
              effectMutations: 25,
            })
            if (late)
              draft.enlist({
                apply() {
                  throw Error('owned complete Begin apply fault')
                },
                rollback() {},
              })
          })
      {
        const undo = begin()
        undo.commit()
        assert.equal(count(), 25)
        assert.equal(lanes().length, 2)
        undo.preflightRollback()
        undo.rollback()
      }
      await job()
      assert.deepEqual(sections(current()), before)
      await job()
      report.beginCommittedUndoSections = 54
      {
        const failed = begin(true)
        assert.throws(() => failed.commit(), /owned complete Begin apply fault/)
        failed.rollback()
      }
      await job()
      assert.deepEqual(sections(current()), before)
      await job()
      report.beginLateFaultSections = 54
      publish(begin())
      await job()
      assert.equal(count(), 25)
      assert.equal(read().hitPoints, base.hitPoints + 25)
      assert.equal(read().fatiguePoints, base.fatiguePoints + 25)
      assert.deepEqual(
        lanes().map((r: any) => [r.frame, r.nativeSpell.playFlags]),
        [
          [0, 0],
          [0, 0],
        ],
      )
      publish(
        engine.prepareDraft((draft: any) => {
          const token = consume(ids[1]!, draft)
          assert.deepEqual(api.beginAuthorityOriginalRetainedTimedRun(server.originalSpellCasting, token, draft), {
            status: 'waiting-interrupt',
            components: 0,
            effectMutations: 0,
          })
        }),
      )
      await job()
      assert.equal(count(), 25)
      assert.equal(lanes().length, 2)
      const paused = sections(current())
      await job()
      await frame()
      assert.deepEqual(sections(current()), paused)
      await job()
      report.pausePreserved = true
      await client.resume('0')
      await frame()
      await client.pause('0')
      await job()
      assert.equal(current().originalSpellRuns.runs.length, 1)
      assert.equal(count(), 25)
      assert.equal(
        lanes().every((r: any) => r.frame === 1),
        true,
      )
      report.appliedBuffNoStackPreserved = true
      const active = current(),
        hashes = sections(active)
      await job()
      server.applyCheckpoint(server.validateCheckpoint(active))
      await job()
      assert.deepEqual(sections(current()), hashes)
      await job()
      report.sameServerRestoreSections = 54
      save('OPENARCANUM_SOURCE_INVIGORATOR_EXPIRY_ACTIVE')
    }
    if (!reverseOnly) {
      await client.pause('0')
      await job()
      assert.deepEqual(
        latest.originalOverlays.lanes.filter((r: any) => r.definitionId === 1136).map((r: any) => r.playFlags),
        [0, 0],
      )
      report.forwardDirectionDelivered = true
      const queued = current().originalSpellRuns.runs[0].lifetime.timers[0]
      assert.equal(queued.mode, 1)
      await client.resume('0')
      let frames = 0
      while (engine.snapshot().clockMs < queued.dueMs - 1000) {
        assert.ok(frames++ < 480, 'bounded original duration')
        await frame()
      }
      await client.pause('0')
      await job()
      assert.equal(count(), 25)
      assert.equal(lanes().length, 0)
      report.forwardFinished = true
      report.productionFramesBeforeEnd = frames
      const beforeEnd = sections(current())
      await job()
      {
        const undo = engine.prepareGameTimePassage(1000)
        undo.commit()
        assert.equal(count(), 0)
        assert.equal(lanes().length, 2)
        undo.preflightRollback()
        undo.rollback()
      }
      await job()
      assert.deepEqual(sections(current()), beforeEnd)
      await job()
      report.endCommittedUndoSections = 54
      {
        const failed = engine.prepareGameTimePassage(1000, (draft: any) =>
          draft.enlist({
            apply() {
              throw Error('owned original expiry apply fault')
            },
            rollback() {},
          }),
        )
        assert.throws(() => failed.commit(), /owned original expiry apply fault/)
        failed.rollback()
      }
      await job()
      assert.deepEqual(sections(current()), beforeEnd)
      await job()
      report.endLateFaultSections = 54
      await client.resume('0')
      await frame()
      await client.pause('0')
      await job()
      assert.equal(engine.snapshot().clockMs, queued.dueMs)
      assert.equal(count(), 0)
      assert.equal(current().originalSpellRuns.runs.length, 0)
      assert.equal(read().maxHitPoints, base.maxHitPoints)
      assert.equal(read().maxFatigue, base.maxFatigue)
      assert.equal(lanes().length, 2)
      assert.equal(
        lanes().every((r: any) => r.nativeSpell.playFlags === 1 && r.frame < 13),
        true,
      )
      assert.deepEqual(
        latest.originalOverlays.lanes.filter((r: any) => r.definitionId === 1136).map((r: any) => r.playFlags),
        [1, 1],
      )
      report.reverseDirectionDelivered = true
      const saved = current(),
        hashes = sections(saved)
      await job()
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(sections(current()), hashes)
      await job()
      report.reverseSameServerRestoreSections = 54
      save('OPENARCANUM_SOURCE_INVIGORATOR_EXPIRY_REVERSE')
      report.normalExpiry = true
    }
    const reverseFrame = lanes()[0].frame
    await client.resume('0')
    await frame()
    await client.pause('0')
    await job()
    assert.equal(lanes().length, 2)
    assert.ok(lanes()[0].frame < reverseFrame)
    report.reverseDecrementObserved = true
    await client.resume('0')
    for (let i = 0; i < 10 && lanes().length; i++) await frame()
    await client.pause('0')
    await job()
    assert.equal(lanes().length, 0)
    assert.equal(count(), 0)
    assert.equal(current().originalSpellRuns.runs.length, 0)
    server.publish()
    await job()
    assert.equal(latest.originalOverlays.version, 3)
    assert.equal(
      latest.originalOverlays.lanes.some((r: any) => r.definitionId === 1136),
      false,
    )
    server.assertHealthyWorld()
    assert.deepEqual(diagnostics, [])
    report.completed = true
    report.reverseFinished = true
    report.publicProjectionVersion = 3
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
      if (process.env.OPENARCANUM_SOURCE_INVIGORATOR_EXPIRY_REPORT)
        fs.writeFileSync(
          process.env.OPENARCANUM_SOURCE_INVIGORATOR_EXPIRY_REPORT,
          JSON.stringify(report, null, 2) + '\n',
          { flag: 'wx' },
        )
    }
  }
})
