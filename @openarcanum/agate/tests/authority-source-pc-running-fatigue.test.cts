// SPDX-License-Identifier: GPL-3.0-or-later
// Original-data loopback replay. No retail flags, counters or clocks are edited.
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
test('public native combat Run debits player fatigue through the original counter and recovery owner', {
  skip: process.env.OPENARCANUM_PC_RUNNING_FATIGUE !== '1',
  timeout: 270000,
}, async t => {
  const report: any = { completed: false, diagnostics: [], frames: [], recoveries: [] }
  let server: any, client: any
  try {
    const wall = performance.now()
    t.mock.method(performance, 'now', () => wall)
    const error = console.error.bind(console)
    t.mock.method(console, 'error', (...args: unknown[]) => {
      report.diagnostics.push(args.map(String).join(' '))
      error(...args)
    })
    const api = require(path.resolve(process.env.OPENARCANUM_PC_RUNNING_FATIGUE_API!))
    server = api.createAuthorityServer({
      dataPath: path.resolve('local-data/worlds/arcanum-native-timed-fx-2026-11-14-v7'),
      scriptManifestPath: path.resolve('local-data/scripts/arcanum/dist/manifest.json'),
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
          report.diagnostics.push(String(e))
        },
      },
    )
    await client.start()
    await client.pause('0')
    await job()
    const player = server.player,
      world = server.sourceSpellWorld,
      engine = server.scripts.engine,
      pose = () => [player.base.location.x, player.base.location.y],
      a = pose(),
      b = [a[0] + 12, a[1] + 12],
      rows = () => api.readAuthorityOriginalSourcePcMoveStatus(world, player),
      resource = (draft?: any) => api.readAuthorityResourceActor(server.resources, player, draft),
      current = () => server.createCheckpoint(),
      advance = async () => {
        await server.advanceSimulationAsync(server.scriptTickAt + 250)
        await job()
        server.assertHealthyWorld()
      }
    const input = process.env.OPENARCANUM_PC_RUNNING_FATIGUE_INPUT,
      limit = Number(process.env.OPENARCANUM_PC_RUNNING_FATIGUE_FRAMES ?? 12)
    assert.ok(Number.isInteger(limit) && limit > 0 && limit <= 16, 'bounded original-data segment')
    if (input) {
      const saved = JSON.parse(fs.readFileSync(input, 'utf8'))
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      const hashes = sections(current())
      assert.equal(Object.keys(hashes).length, 55)
      assert.deepEqual(hashes, sections(saved))
      report.freshRestoreSections = 55
      report.inputSha256 = crypto.createHash('sha256').update(fs.readFileSync(input)).digest('hex')
    } else {
      await client.resume('0')
      const combat = await client.combatMode('0', true, server.revision)
      assert.equal(combat.ok, true)
      assert.equal((await client.move('0', b, true)).ok, true)
      assert.equal(server.movement, null)
      await client.pause('0')
      await job()
      report.publicCombatRun = true
    }
    if (input && process.env.OPENARCANUM_PC_RUNNING_FATIGUE_RETARGET === '1') {
      await client.resume('0')
      assert.equal((await client.move('0', b, true)).ok, true)
      await client.pause('0')
      await job()
      report.publicRetargetAfterRestore = true
    }
    const finish = process.env.OPENARCANUM_PC_RUNNING_FATIGUE_FINISH === '1',
      finishTarget = pose()
    if (finish) {
      await client.resume('0')
      assert.equal((await client.move('0', finishTarget, true)).ok, true)
      await client.pause('0')
      await job()
      report.finishTarget = finishTarget
    }
    const initial = current()
    assert.equal(initial.version, 91)
    assert.equal(initial.originalNativeCombat.image.version, 25)
    assert.ok(initial.originalNativeCombat.image.combat.pcCritterFlags & 0x40000)
    const originalDispatch = engine.host.dispatchHostEvent
    t.mock.method(engine.host, 'dispatchHostEvent', function (this: any, event: any, draft: any) {
      const observe = event?.kind === 'original-fatigue' && event.holderId === '0',
        before = observe ? resource(draft).fatiguePoints : null,
        result = Reflect.apply(originalDispatch, this, [event, draft])
      if (observe)
        report.recoveries.push({
          gameMs: draft.gameClockMs(),
          nativeType: event.nativeType,
          subtype: event.subtype,
          scheduledAtSeconds: event.scheduledAtSeconds,
          before,
          after: resource(draft).fatiguePoints,
        })
      return result
    })
    if (process.env.OPENARCANUM_PC_RUNNING_FATIGUE_FX === '1') {
      const before = sections(current()),
        prepare = () =>
          engine.prepareDraft((draft: any) => {
            server.eyeCandyPool.playSpellComponent('0', 189, 2, draft, 0)
            server.eyeCandyPool.playSpellComponent('0', 189, 2, draft, 1)
          })
      const undo = prepare()
      undo.commit()
      undo.preflightRollback()
      undo.rollback()
      assert.deepEqual(sections(current()), before)
      report.combatFxUndoSections = 54
      const actual = prepare()
      actual.commit()
      actual.flushEffects()
      assert.deepEqual(actual.publicationErrors, [])
      const lanes = server.eyeCandyPool
        .currentWordLanes()
        .filter((r: any) => r.actorId === '0' && r.nativeSpell?.definitionId === 1136)
      assert.equal(lanes.length, 4)
      assert.deepEqual(lanes.map((r: any) => r.nativeSpell.playFlags).sort(), [0, 0, 1, 1])
      report.combatForwardReverseFx = true
    }
    const first = rows()[0],
      key = first.cell.key
    assert.equal(first.data.goalType, 4)
    report.common = {
      slot: first.cell.slot,
      generation: first.cell.generation,
      allocationSerial: first.cell.allocationSerial,
    }
    report.startClockMs = engine.snapshot().clockMs
    report.initialFatigue = resource().fatiguePoints
    report.maxFatigue = resource().maxFatigue
    report.beforeScheduled = engine
      .snapshot()
      .scheduled.filter((r: any) => r.event?.kind === 'original-fatigue' && r.event.holderId === '0')
    let debits = 0,
      retargets = 0
    await client.resume('0')
    if (process.env.OPENARCANUM_PC_RUNNING_FATIGUE_REHEARSE === '1') {
      const native = api.readAuthorityServerNativeCombatOwners(server, world).native,
        audit = () =>
          sections({
            native: world.nativeCombatCheckpoint(native, server.projectileBirths),
            actors: world.actorAnimationSnapshot(),
            overlays: api.snapshotAuthorityOriginalOverlayWords(server.eyeCandyPool),
            lights: server.objectLights.snapshot(),
            scripts: engine.snapshot(),
            resources: server.resources.snapshot(),
            pose: server.pcMotionOwner.sourcePose(),
          }),
        originalWorldPrepare = engine.host.prepareFinalizedWorld
      let injectFault = false,
        appliedFault = false,
        rehearsed = false
      t.mock.method(engine.host, 'prepareFinalizedWorld', function (this: any, ...args: any[]) {
        const work = Reflect.apply(originalWorldPrepare, this, args) as any
        if (!injectFault) return work
        assert.ok(work, 'actual native world receipt required')
        return Object.freeze({
          rollbackBarrier: true,
          preflightApply: () => work.preflightApply(),
          apply() {
            work.apply()
            assert.equal(resource().fatiguePoints, report.initialFatigue - 1)
            appliedFault = true
            throw Error('owned player running-fatigue apply fault')
          },
          preflightRollback: () => work.preflightRollback(),
          rollback: () => work.rollback(),
          publish: () => work.publish(),
          discard: () => work.discard(),
        })
      })
      // The same production tick accepts the Script/Calendar/common clock. Step
      // its actual queue head through finite host transactions, without choosing
      // a cell, changing a counter or yielding inside a transaction.
      for (let clock = 0; clock < 48 && !rehearsed; clock++) {
        server.scripts.tick(
          50,
          player,
          (draft: any) => {
            server.assertSourceAnimationDraft(draft)
            draft.enlist(server.calendar.prepareAdvance(draft.gameClockMs()))
            server.eyeCandyPool.stageAdvance(50, false, draft)
          },
          (draft: any) => {
            server.assertSourceAnimationDraft(draft)
            api.stageAuthorityOriginalAnimationClock(world, 50, false, draft)
          },
        )
        server.assertHealthyWorld()
        await job()
        for (let event = 0; event < 64; event++) {
          const view = world.animationSchedulerView(),
            next = view.inFlight ?? (view.main[0]?.dueNative <= view.clockNative ? view.main[0] : null)
          if (!next) {
            world.drainAnimationScheduler()
            break
          }
          const row = rows()[0],
            candidate =
              next.slot === row.cell.slot &&
              next.generation === row.cell.generation &&
              next.allocationSerial === row.cell.allocationSerial &&
              row.state.frames.find((f: any) => f.goal === 5)?.word === 4,
            before = candidate ? audit() : null,
            beforeFatigue = resource().fatiguePoints,
            prepare = () =>
              engine.prepareHostDraft(
                (draft: any) => {
                  assert.ok(world.stepAnimationSchedulerEvent(draft), 'actual due common event required')
                },
                { scriptId: 'engine:original-animation', line: 0 },
              ),
            transaction = prepare()
          try {
            transaction.commit()
          } catch (error) {
            try {
              transaction.rollback()
            } catch (rollback) {
              throw new AggregateError([error, rollback], 'player debit and rollback failed')
            }
            throw error
          }
          if (resource().fatiguePoints === beforeFatigue) {
            transaction.flushEffects()
            assert.deepEqual(transaction.publicationErrors, [])
            await job()
            continue
          }
          try {
            assert.ok(before, 'the actual threshold must be observed before the debit')
            assert.equal(resource().fatiguePoints, beforeFatigue - 1)
          } catch (error) {
            transaction.rollback()
            throw error
          }
          transaction.preflightRollback()
          transaction.rollback()
          assert.deepEqual(audit(), before)
          server.assertHealthyWorld()
          report.debitUndoOwners = 7
          let failed: any
          injectFault = true
          try {
            failed = prepare()
          } finally {
            injectFault = false
          }
          assert.throws(() => failed.commit(), /owned player running-fatigue apply fault/)
          assert.equal(appliedFault, true)
          failed.rollback()
          assert.deepEqual(audit(), before)
          server.assertHealthyWorld()
          report.debitFaultOwners = 7
          report.faultAfterWorldAndFatigueApplied = true
          const actual = prepare()
          try {
            actual.commit()
          } catch (error) {
            actual.rollback()
            throw error
          }
          actual.flushEffects()
          assert.deepEqual(actual.publicationErrors, [])
          assert.equal(resource().fatiguePoints, beforeFatigue - 1)
          debits++
          rehearsed = true
          await job()
          world.drainAnimationScheduler()
          break
        }
        console.info(
          'PC_RUNNING_FATIGUE_REHEARSAL ' +
            JSON.stringify({ clock, gameMs: engine.snapshot().clockMs, fatigue: resource().fatiguePoints, rehearsed }),
        )
      }
      assert.ok(rehearsed, 'bounded genuine counter replay must reach a fatigue debit')
      report.runningDebitRehearsed = true
    }
    for (let n = 0; n < limit; n++) {
      const before = rows()[0]
      assert.ok(before, 'native combat movement must remain active')
      const target = [before.state.frames[0].targetTile.high, before.state.frames[0].targetTile.low]
      if (!finish && Math.max(Math.abs(pose()[0] - target[0]), Math.abs(pose()[1] - target[1])) <= 1) {
        const next = target[0] === a[0] && target[1] === a[1] ? b : a
        assert.equal((await client.move('0', next, true)).ok, true)
        retargets++
      }
      const fatigueBefore = resource().fatiguePoints,
        recoveriesBefore = report.recoveries.length
      await advance()
      const after = rows()[0],
        life = resource(),
        body = server.pcMotionOwner.sourcePose()
      if (finish && !after) {
        assert.deepEqual(pose(), finishTarget)
        assert.deepEqual(body.screenOffset, [0, 0])
        assert.equal(body.animation, null)
        report.combatRunCompleted = true
        break
      }
      assert.ok(after, 'native combat movement must not silently retire')
      assert.equal(after.cell.key === key, true)
      assert.equal(life.life, 'conscious')
      assert.ok(life.fatiguePoints >= fatigueBefore - 1 && life.fatiguePoints <= life.maxFatigue)
      if (life.fatiguePoints > fatigueBefore)
        assert.ok(
          report.recoveries.length > recoveriesBefore,
          'fatigue gain must come from the actual native recovery event',
        )
      if (life.fatiguePoints === fatigueBefore - 1) {
        debits++
        assert.equal(after.state.frames.find((f: any) => f.goal === 5)?.word ?? 0, 0)
      }
      report.frames.push({
        n,
        clockMs: engine.snapshot().clockMs,
        pose: pose(),
        offset: body.screenOffset,
        mode: body.animation?.mode ?? null,
        fatigue: life.fatiguePoints,
        goals: after.state.frames.map((f: any) => ({ goal: f.goal, counter: f.word })),
      })
      if (n % 4 === 0) console.info('PC_RUNNING_FATIGUE_FRAME ' + JSON.stringify(report.frames.at(-1)))
    }
    if (finish) {
      assert.equal(report.combatRunCompleted, true)
      assert.equal((await client.combatMode('0', false, server.revision)).ok, true)
      report.publicCombatExit = true
    }
    await client.pause('0')
    await job()
    const saved = current(),
      hashes = sections(saved)
    assert.equal(Object.keys(hashes).length, 55)
    await advance()
    assert.deepEqual(sections(current()), hashes)
    await job()
    report.pauseSections = 55
    const timers = engine
      .snapshot()
      .scheduled.filter((r: any) => r.event?.kind === 'original-fatigue' && r.event.holderId === '0')
    if (debits && resource().fatiguePoints < resource().maxFatigue) {
      assert.equal(timers.length, 1)
      assert.equal(timers[0].event.nativeType, 8)
      assert.equal(timers[0].event.subtype, 0)
      report.originalRecoveryScheduled = true
    }
    if (process.env.OPENARCANUM_PC_RUNNING_FATIGUE_FX === '1') {
      assert.equal(
        server.eyeCandyPool
          .currentWordLanes()
          .filter((r: any) => r.actorId === '0' && r.nativeSpell?.definitionId === 1136).length,
        0,
      )
      report.combatForwardReverseFxCleaned = true
    }
    report.debits = debits
    report.retargets = retargets
    report.finalFatigue = resource().fatiguePoints
    report.endClockMs = engine.snapshot().clockMs
    report.scheduled = timers
    if (process.env.OPENARCANUM_PC_RUNNING_FATIGUE_NEXT) {
      fs.writeFileSync(process.env.OPENARCANUM_PC_RUNNING_FATIGUE_NEXT, JSON.stringify(saved) + '\n', { flag: 'wx' })
      report.outputSha256 = crypto
        .createHash('sha256')
        .update(fs.readFileSync(process.env.OPENARCANUM_PC_RUNNING_FATIGUE_NEXT))
        .digest('hex')
    }
    assert.deepEqual(report.diagnostics, [])
    report.completed = true
  } catch (e) {
    const describe = (v: any, depth = 0): any =>
      depth > 7 || !(v instanceof Error)
        ? String(v)
        : {
            message: v.message,
            stack: v.stack,
            cause: v.cause ? describe(v.cause, depth + 1) : null,
            ...(v instanceof AggregateError
              ? { errors: v.errors.slice(0, 5).map((e: unknown) => describe(e, depth + 1)) }
              : {}),
          }
    report.error = describe(e)
    report.worldFault = describe(server?.worldFault)
    report.tickFault = describe(server?.scripts?.tickFailure)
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
      report.teardown = true
    } catch (e) {
      report.teardown = false
      report.teardownError = String(e)
      if (!report.error) throw e
    } finally {
      if (process.env.OPENARCANUM_PC_RUNNING_FATIGUE_REPORT)
        fs.writeFileSync(process.env.OPENARCANUM_PC_RUNNING_FATIGUE_REPORT, JSON.stringify(report, null, 2) + '\n', {
          flag: 'wx',
        })
    }
  }
})
