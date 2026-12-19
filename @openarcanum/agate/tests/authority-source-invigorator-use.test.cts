// SPDX-License-Identifier: GPL-3.0-or-later
// Public Use, actual49/1B goals and189 components in a genuine original-data
// world. The derived fixture changes only the authored map spawn near William.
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
const phase = process.env.OPENARCANUM_SOURCE_INVIGORATOR_USE_PHASE ?? 'producer'
test('public Invigorator ' + phase + ' retains genuine casting, effects and checkpoint ownership', {
  skip: process.env.OPENARCANUM_SOURCE_INVIGORATOR_USE !== '1',
  timeout: 270000,
}, async t => {
  const report: any = {
      completed: false,
      segment: phase,
      scope:
        'Public original-data Salve/Invigorator Use, actual49/1B casting, full-health item-specific eligibility, consumed source, NoStack and type5 expiry. Bounded producer/advance/expiry segments join through unmodified54-section checkpoints. Authored fixture spawn is one tile from William. Existing normalized overlay timing; no native Goal46 clock, audio, GPU or Wine parity claim.',
    },
    diagnostics: string[] = []
  let server: any, client: any, latest: any
  const mark = (phase: string) => {
    report.phase = phase
    console.info('INVIGORATOR_USE_PHASE ' + phase)
  }
  try {
    const logError = console.error.bind(console)
    t.mock.method(console, 'error', (...args: unknown[]) => {
      diagnostics.push(args.map(String).join(' '))
      logError(...args)
    })
    assert.ok(['producer', 'advance', 'expiry'].includes(phase), 'explicit bounded segment')
    const wall = performance.now()
    t.mock.method(performance, 'now', () => wall)
    const api = require(path.resolve(process.env.OPENARCANUM_SOURCE_INVIGORATOR_USE_API!))
    server = api.createAuthorityServer({
      dataPath: path.resolve(process.env.OPENARCANUM_SOURCE_INVIGORATOR_USE_DATA!),
      scriptManifestPath: path.resolve(process.env.OPENARCANUM_SOURCE_INVIGORATOR_USE_SCRIPTS!),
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
      current = () => server.createCheckpoint(),
      targetId = 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json',
      target = [...server.world.entityManager.entities.values()].find((e: any) => e.sourcePath === targetId),
      read = () => api.readAuthorityResourceActor(server.resources, target),
      count = () => server.resources.readOriginalEffects(target).filter((r: any) => r.id === 318).length,
      lanes = () =>
        server.eyeCandyPool
          .currentWordLanes()
          .filter((r: any) => r.actorId === targetId && r.nativeSpell?.definitionId === 1136),
      frame = async () => {
        await server.advanceSimulationAsync(server.scriptTickAt + 125)
        await job()
        server.assertHealthyWorld()
      },
      inventory = async () => {
        const ack = await client.inventory('0')
        assert.equal(ack.ok, true, ack.message)
        return ack.result
      },
      use = async (id: string) => {
        await client.resume('0')
        try {
          const ack = await client.useItem('0', id, targetId, server.revision)
          assert.equal(ack.ok, true, ack.message)
          assert.equal(ack.result.defaultAction, 'run')
          return ack
        } finally {
          await client.pause('0')
          await job()
        }
      },
      drainCast = async () => {
        await client.resume('0')
        let n = 0
        while (server.originalSpellCasting.hasPending()) {
          assert.ok(n++ < 8, 'bounded native casting goals')
          await frame()
        }
        await client.pause('0')
        await job()
        return n
      },
      publish = (tx: any) => {
        tx.commit()
        tx.flushEffects()
        assert.deepEqual(tx.publicationErrors, [])
        server.publish()
      },
      save = (key: string) => {
        if (process.env[key]) fs.writeFileSync(process.env[key]!, JSON.stringify(current()) + '\n', { flag: 'wx' })
      }
    assert.ok(target)
    const base = read()
    assert.equal(count(), 0)
    const input = process.env.OPENARCANUM_SOURCE_INVIGORATOR_USE_INPUT,
      activeInput = phase !== 'producer'
    assert.ok(!activeInput || input, 'advance/expiry require a genuine prior checkpoint')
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
      mark(activeInput ? 'fresh-active-restored' : 'fresh-pending-restored')
    } else {
      const ids: string[] = []
      publish(
        engine.prepareDraft((draft: any) => {
          for (const prototype of [10059, 10059, 10114, 10114])
            ids.push(
              server.itemBirths.create(
                prototype,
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
          const ack = await client.pickup('0', id, server.revision)
          assert.equal(ack.ok, true, ack.message)
        } finally {
          await client.pause('0')
          await job()
        }
      }
      await use(ids[0]!)
      assert.equal(server.originalSpellCasting.hasPending(), true)
      await drainCast()
      assert.equal(read().hitPoints, base.maxHitPoints)
      report.publicSalveHealed = true
      mark('salve-healed')
      await client.resume('0')
      for (let n = 0; n < 16; n++) await frame()
      await client.pause('0')
      await job()
      const view = await inventory(),
        salve = view.items.find((r: any) => r.id === ids[1]),
        invigorator = view.items.find((r: any) => r.id === ids[2])
      assert.deepEqual(salve.use.targetIds, [])
      assert.deepEqual(invigorator.use.targetIds, ['0', targetId])
      assert.equal(
        view.useTargets.some((r: any) => r.id === targetId),
        true,
      )
      report.fullHealthProjection = true
      const before = sections(current())
      await job()
      const attempt = (fault: boolean) =>
        engine.prepareDraft((draft: any) => {
          const item = server.world.entityManager.entities.get(ids[2])
          server.sourceSpellWorld.backend.assertUseReady(target, draft, 189)
          assert.deepEqual(server.originalSpellCasting.stageItemUsed(item, target, draft), {
            admitted: 1,
            started: 1,
            refused: 0,
          })
          server.originalSpellRuns.stageConsumed(item, draft)
          server.items.destroy(ids[2], draft, {
            scriptId: 'engine:use-rollback-check',
            attacheeId: ids[2],
            triggererId: '0',
            playerId: '0',
          })
          if (fault)
            draft.enlist({
              apply() {
                throw Error('owned item-use apply fault')
              },
              rollback() {},
            })
        })
      {
        const undo = attempt(false)
        undo.commit()
        assert.equal(server.originalSpellCasting.hasPending(), true)
        undo.preflightRollback()
        undo.rollback()
      }
      await job()
      assert.deepEqual(sections(current()), before)
      await job()
      report.useCommittedUndoSections = 54
      {
        const failed = attempt(true)
        assert.throws(() => failed.commit(), /owned item-use apply fault/)
        failed.rollback()
      }
      await job()
      assert.deepEqual(sections(current()), before)
      await job()
      report.useLateFaultSections = 54
      await use(ids[2]!)
      assert.equal(server.ownership.itemView(ids[2]).destroyed, true)
      assert.equal(server.originalSpellCasting.hasPending(), true)
      assert.equal(count(), 0)
      report.publicInvigoratorConsumed = true
      mark('public-cast-pending')
      const pending = current(),
        hashes = sections(pending)
      assert.equal(pending.originalSpellCasting.goals.slots.length, 1)
      assert.equal(pending.originalSpellRuns.pool.cells.find((r: any) => r?.definitionId === 189).sourceType, -1)
      save('OPENARCANUM_SOURCE_INVIGORATOR_USE_PENDING')
      for (const mutation of [
        (bad: any) => {
          bad.originalSpellCasting.bindings = []
        },
        (bad: any) => {
          bad.originalNativeCombat.image.scheduler.cells.find((r: any) => r.lane === 'spell').subject = targetId
        },
      ]) {
        const bad = structuredClone(pending)
        mutation(bad)
        assert.throws(() => server.validateCheckpoint(bad), /checkpoint/)
        await job()
        assert.deepEqual(sections(current()), hashes)
        await job()
      }
      report.invalidPendingPayloadsRejected = 2
      await job()
      server.applyCheckpoint(server.validateCheckpoint(pending))
      await job()
      assert.deepEqual(sections(current()), hashes)
      await job()
      report.pendingSameServerRestoreSections = 54
      mark('pending-restored')
    }
    if (!activeInput) {
      assert.equal(server.originalSpellCasting.hasPending(), true)
      assert.equal(count(), 0)
      const paused = sections(current())
      await job()
      await frame()
      assert.deepEqual(sections(current()), paused)
      await job()
      report.pendingPausePreserved = true
      report.castingFrames = await drainCast()
      assert.equal(count(), 25)
      assert.equal(read().hitPoints, base.maxHitPoints + 25)
      assert.equal(read().maxHitPoints, base.maxHitPoints + 25)
      assert.equal(read().fatiguePoints, base.maxFatigue + 25)
      assert.equal(lanes().length, 2)
      report.nativeGoalsApplied = true
      report.spellRotation = lanes()[0].rotation
      mark('buff-applied')
      const held = (await inventory()).items.filter((r: any) => r.prototypeId === 10134)
      assert.equal(held.length, 1)
      assert.deepEqual(held[0].use.targetIds, ['0', targetId])
      await use(held[0].id)
      await drainCast()
      assert.equal(count(), 25)
      assert.equal(lanes().length, 2)
      await client.resume('0')
      await frame()
      await client.pause('0')
      await job()
      assert.equal(current().originalSpellRuns.runs.length, 1)
      assert.equal(count(), 25)
      report.publicNoStackPreserved = true
      mark('repeated-use-preserved-buff')
      const active = current(),
        hashes = sections(active)
      await job()
      server.applyCheckpoint(server.validateCheckpoint(active))
      await job()
      assert.deepEqual(sections(current()), hashes)
      await job()
      report.activeSameServerRestoreSections = 54
      save('OPENARCANUM_SOURCE_INVIGORATOR_USE_ACTIVE')
      report.producerClockMs = engine.snapshot().clockMs
      report.durationDueMs = current().originalSpellRuns.runs[0].lifetime.timers[0].dueMs
      report.remainingGameMs = report.durationDueMs - report.producerClockMs
      server.assertHealthyWorld()
      assert.deepEqual(diagnostics, [])
      report.completed = true
      report.rules = api.CHECKPOINT_RULES_VERSION
      mark('producer-complete')
      return
    }
    assert.equal(server.originalSpellCasting.hasPending(), false)
    assert.equal(count(), 25)
    assert.equal(current().originalSpellRuns.runs.length, 1)
    const queued = current().originalSpellRuns.runs[0].lifetime.timers[0]
    assert.equal(queued.mode, 1)
    await client.resume('0')
    let frames = 0
    if (phase === 'advance') {
      for (; frames < 240; frames++) {
        assert.ok(engine.snapshot().clockMs < queued.dueMs - 1000, 'advance stops before expiry')
        await frame()
      }
      await client.pause('0')
      await job()
      assert.equal(count(), 25)
      assert.equal(current().originalSpellRuns.runs.length, 1)
      assert.equal(lanes().length, 0)
      report.advancedFrames = frames
      report.remainingGameMs = queued.dueMs - engine.snapshot().clockMs
      assert.ok(report.remainingGameMs > 0)
      save('OPENARCANUM_SOURCE_INVIGORATOR_USE_MIDPOINT')
      server.assertHealthyWorld()
      assert.deepEqual(diagnostics, [])
      report.completed = true
      report.rules = api.CHECKPOINT_RULES_VERSION
      mark('advance-complete')
      return
    }
    while (engine.snapshot().clockMs < queued.dueMs) {
      assert.ok(frames++ < 481, 'bounded original duration')
      await frame()
      if (frames % 120 === 0) mark('expiry-frame-' + frames)
    }
    await client.pause('0')
    await job()
    assert.equal(count(), 0)
    assert.equal(current().originalSpellRuns.runs.length, 0)
    assert.equal(read().maxHitPoints, base.maxHitPoints)
    assert.equal(lanes().length, 2)
    assert.equal(
      lanes().every((r: any) => r.nativeSpell.playFlags === 1),
      true,
    )
    report.expiryFrames = frames
    report.nativeExpiry = true
    assert.deepEqual(
      latest.originalOverlays.lanes.filter((r: any) => r.definitionId === 1136).map((r: any) => r.playFlags),
      [1, 1],
    )
    report.reverseDirectionDelivered = true
    await client.resume('0')
    for (let n = 0; n < 16 && lanes().length; n++) await frame()
    await client.pause('0')
    await job()
    assert.equal(lanes().length, 0)
    report.reverseCleaned = true
    const finalView = await inventory()
    assert.deepEqual(finalView.items.find((r: any) => r.prototypeId === 10079).use.targetIds, [])
    server.assertHealthyWorld()
    assert.deepEqual(diagnostics, [])
    report.completed = true
    report.rules = api.CHECKPOINT_RULES_VERSION
    mark('complete')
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
      if (process.env.OPENARCANUM_SOURCE_INVIGORATOR_USE_REPORT)
        fs.writeFileSync(
          process.env.OPENARCANUM_SOURCE_INVIGORATOR_USE_REPORT,
          JSON.stringify(report, null, 2) + '\n',
          { flag: 'wx' },
        )
    }
  }
})
