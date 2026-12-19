// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in original-data replay. An authored script sets FT to1; the native
// running counter must cause exhaustion. No saved flags or timers are edited.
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
test('native running exhaustion interrupts the actual movement and recovers through FallDown and GetUp', {
  skip: process.env.OPENARCANUM_PC_EXHAUSTION !== '1',
  timeout: 270000,
}, async t => {
  const report: any = { completed: false, diagnostics: [], frames: [], recoveries: [], phases: [] }
  let server: any, client: any
  // TestContext.mock retains arguments/results. Prepared transactions own
  // large World graphs; observe them without recording that call history.
  const replace = (object: any, key: string, value: any) => {
    const old = Object.getOwnPropertyDescriptor(object, key)
    Object.defineProperty(object, key, {
      configurable: true,
      writable: true,
      enumerable: old?.enumerable ?? false,
      value,
    })
    t.after(() => {
      if (old) Object.defineProperty(object, key, old)
      else delete object[key]
    })
  }
  const mark = (phase: string) => {
    const value = { phase, heapMiB: Math.round(process.memoryUsage().heapUsed / 1048576) }
    report.phases.push(value)
    console.info('PC_EXHAUSTION_PHASE ' + JSON.stringify(value))
  }
  try {
    const wall = performance.now()
    t.mock.method(performance, 'now', () => wall)
    const error = console.error.bind(console)
    t.mock.method(console, 'error', (...args: unknown[]) => {
      report.diagnostics.push(args.map(String).join(' '))
      error(...args)
    })
    const api = require(path.resolve(process.env.OPENARCANUM_PC_EXHAUSTION_API!))
    server = api.createAuthorityServer({
      dataPath: path.resolve('local-data/worlds/arcanum-native-timed-fx-2026-11-14-v7'),
      scriptManifestPath: path.resolve(process.env.OPENARCANUM_PC_EXHAUSTION_MANIFEST!),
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
      a = [84132, 90220],
      b = [84144, 90232],
      rows = () => api.readAuthorityOriginalSourcePcMoveStatus(world, player),
      resource = () => api.readAuthorityResourceActor(server.resources, player),
      current = () => server.createCheckpoint(),
      firstElapsed = Number(process.env.OPENARCANUM_PC_EXHAUSTION_FIRST_ELAPSED ?? 250)
    assert.ok(Number.isInteger(firstElapsed) && firstElapsed > 0 && firstElapsed <= 250)
    let firstFrame = true
    const advance = async () => {
      const elapsed = firstFrame ? firstElapsed : 250
      firstFrame = false
      await server.advanceSimulationAsync(server.scriptTickAt + elapsed)
      await job()
      server.assertHealthyWorld()
    }
    const input = process.env.OPENARCANUM_PC_EXHAUSTION_INPUT,
      limit = Number(process.env.OPENARCANUM_PC_EXHAUSTION_FRAMES ?? 12)
    assert.ok(Number.isInteger(limit) && limit > 0 && limit <= 24)
    if (input) {
      mark('before-cold-restore')
      const saved = JSON.parse(fs.readFileSync(input, 'utf8'))
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(sections(current()), sections(saved))
      report.freshRestoreSections = 55
      report.inputSha256 = crypto.createHash('sha256').update(fs.readFileSync(input)).digest('hex')
      mark('cold-restored')
    } else {
      const prepared = engine.prepare({
        scriptId: 'owned:exhaustion-setup',
        entryLine: 0,
        attachmentPoint: 1,
        triggererId: '0',
        attacheeId: null,
        extraId: null,
        playerId: '0',
      })
      prepared.commit()
      prepared.flushEffects()
      assert.deepEqual(prepared.publicationErrors, [])
      assert.equal(resource().fatiguePoints, 1)
      report.authoredPrime = true
      await client.resume('0')
      assert.equal((await client.combatMode('0', true, server.revision)).ok, true)
      assert.equal((await client.move('0', b, true)).ok, true)
      await client.pause('0')
      await job()
    }
    await job()
    report.startClockMs = engine.snapshot().clockMs
    report.initialFatigue = resource().fatiguePoints
    if (api.performAuthoritySourcePcFatigueOperation) {
      const owners = api.readAuthorityServerNativeCombatOwners(server, world),
        owner = api.readAuthoritySourcePcCombatDamageCoordinator(server, world, owners.actor),
        before = sections(current())
      assert.throws(
        () =>
          engine.prepareDraft((draft: any) =>
            api.performAuthoritySourcePcFatigueOperation(owner, server.resources, player, 30, 29, 'spells', draft),
          ),
        /actual damage operation/,
      )
      assert.deepEqual(sections(current()), before)
      report.expiredSetterRejected = true
    }
    let down = resource().life === 'unconscious',
      fall = !!server.pcMotionOwner.sourcePose().knockdown,
      getUp = false,
      stoppedAt: unknown = null,
      recovered = false
    report.beganUnconscious = down
    let interruptedFall: any = null
    const sameCell = (a: any, b: any) =>
      a.slot === b.slot && a.generation === b.generation && a.allocationSerial === b.allocationSerial
    if (process.env.OPENARCANUM_PC_EXHAUSTION_EXPECT_INTERRUPTED_FALL === '1') {
      const image = current().originalNativeCombat.image,
        row = image.pcAttacks.find((row: any) => row.cell.lane === 'knockdown')
      assert.equal(image.pcAid.prone, false)
      assert.equal(row.initialData.goalType, 62)
      assert.equal(row.state.frames[0].goal, 62)
      assert.ok(row.state.flags & 0x10)
      interruptedFall = { cell: structuredClone(row.cell), word: image.pcAid.currentAid }
      await job()
    }
    await client.resume('0')
    if (process.env.OPENARCANUM_PC_EXHAUSTION_EXPECT_UP_FINISH === '1')
      assert.equal(server.pcMotionOwner.sourcePose().knockdown?.animation, 'GetUp')
    const originalDispatch = engine.host.dispatchHostEvent
    replace(engine.host, 'dispatchHostEvent', function (this: any, event: any, draft: any) {
      const observe = event?.kind === 'original-fatigue' && event.holderId === '0',
        before = observe ? api.readAuthorityResourceActor(server.resources, player, draft).fatiguePoints : null,
        result = Reflect.apply(originalDispatch, this, [event, draft])
      if (observe)
        report.recoveries.push({
          clockMs: draft.gameClockMs(),
          before,
          after: api.readAuthorityResourceActor(server.resources, player, draft).fatiguePoints,
        })
      return result
    })
    if (process.env.OPENARCANUM_PC_EXHAUSTION_RECOVERY_REHEARSE === '1') {
      const native = api.readAuthorityServerNativeCombatOwners(server, world).native,
        originalAdvance = engine.prepareAdvance,
        originalWorld = engine.host.prepareFinalizedWorld,
        audit = () =>
          sections({
            native: world.nativeCombatCheckpoint(native, server.projectileBirths),
            actors: world.actorAnimationSnapshot(),
            overlays: api.snapshotAuthorityOriginalOverlayWords(server.eyeCandyPool),
            lights: server.objectLights.snapshot(),
            scripts: engine.snapshot(),
            resources: {
              state: server.resources.snapshot(),
              unconscious: api.hasAuthorityResourceOriginalPcUnconscious(server.resources, player),
            },
            pose: server.pcMotionOwner.sourcePose(),
          })
      let inject = false,
        applied = false,
        completed = false
      replace(engine.host, 'prepareFinalizedWorld', function (this: any, ...args: any[]) {
        const work = Reflect.apply(originalWorld, this, args) as any
        if (!inject) return work
        assert.ok(work)
        return Object.freeze({
          rollbackBarrier: true,
          preflightApply: () => work.preflightApply(),
          apply() {
            work.apply()
            assert.equal(resource().life, 'conscious')
            assert.equal(api.hasAuthorityResourceOriginalPcUnconscious(server.resources, player), false)
            applied = true
            throw Error('owned unconscious recovery apply fault')
          },
          preflightRollback: () => work.preflightRollback(),
          rollback: () => work.rollback(),
          publish: () => work.publish(),
          discard: () => work.discard(),
        })
      })
      replace(engine, 'prepareAdvance', function (this: any, ...args: any[]) {
        const oldDue = engine
            .snapshot()
            .scheduled.find((row: any) => row.event?.kind === 'original-fatigue' && row.event.holderId === '0')?.dueMs,
          before = !completed && resource().life === 'unconscious' ? audit() : null,
          transaction = Reflect.apply(originalAdvance, this, args) as any
        if (!before || oldDue === undefined || transaction.candidate.clockMs < oldDue) return transaction
        transaction.commit()
        assert.equal(resource().life, 'conscious')
        transaction.preflightRollback()
        transaction.rollback()
        assert.deepEqual(audit(), before)
        report.recoveryUndoOwners = 7
        report.recoveryRehearsalAttempts = [{ kind: 'undo', ...report.recoveries.pop() }]
        let failed: any
        inject = true
        try {
          failed = Reflect.apply(originalAdvance, this, args)
        } finally {
          inject = false
        }
        assert.throws(() => failed.commit(), /owned unconscious recovery apply fault/)
        assert.equal(applied, true)
        failed.rollback()
        assert.deepEqual(audit(), before)
        report.recoveryFaultOwners = 7
        report.recoveryRehearsalAttempts.push({ kind: 'fault', ...report.recoveries.pop() })
        completed = true
        return Reflect.apply(originalAdvance, this, args)
      })
    }
    if (down && process.env.OPENARCANUM_PC_EXHAUSTION_VERIFY_DOWN === '1') {
      await client.pause('0')
      await job()
      const before = sections(current()),
        raw = server.resources.snapshot()
      assert.throws(() => server.resources.prepareRestore(raw, raw.clockMs), /source PC damage snapshot/)
      for (const kind of ['missing-timer', 'missing-knockdown', 'unwritten-fatigue', 'unfinished-prone']) {
        mark('invalid-' + kind)
        const invalid = structuredClone(current())
        if (kind === 'missing-timer')
          invalid.scripts.engine.scheduled = invalid.scripts.engine.scheduled.filter(
            (row: any) => row.event?.kind !== 'original-fatigue',
          )
        if (kind === 'missing-knockdown') {
          invalid.originalNativeCombat.image.pcAttacks = []
          invalid.originalNativeCombat.image.pcAid.knockdown = null
          invalid.originalNativeCombat.image.pcAid.prone = false
        }
        if (kind === 'unwritten-fatigue')
          invalid.resources.actors.find((row: any) => row.id === '0').fatigueSequence = 0
        if (kind === 'unfinished-prone') invalid.originalNativeCombat.image.pcAid.currentAid &= ~0x7c000
        assert.throws(() => server.applyCheckpoint(server.validateCheckpoint(invalid)))
        assert.deepEqual(sections(current()), before)
        assert.equal(api.hasAuthorityResourceOriginalPcUnconscious(server.resources, player), true)
        await job()
      }
      mark('before-warm-restore')
      server.applyCheckpoint(server.validateCheckpoint(current()))
      await job()
      assert.deepEqual(sections(current()), before)
      report.unconsciousRewindSections = 54
      report.invalidDownLoadsRejected = 4
      mark('warm-restored')
      await client.resume('0')
      const at = pose()
      await assert.rejects(client.move('0', [at[0] + 1, at[1] + 1], true), { code: 'COMBAT_BUSY' })
      assert.equal(rows().length, 0)
      assert.deepEqual(pose(), at)
      report.downMoveRejected = true
    }
    if (process.env.OPENARCANUM_PC_EXHAUSTION_REHEARSE === '1') {
      const native = api.readAuthorityServerNativeCombatOwners(server, world).native,
        audit = () =>
          sections({
            native: world.nativeCombatCheckpoint(native, server.projectileBirths),
            actors: world.actorAnimationSnapshot(),
            overlays: api.snapshotAuthorityOriginalOverlayWords(server.eyeCandyPool),
            lights: server.objectLights.snapshot(),
            scripts: engine.snapshot(),
            resources: {
              state: server.resources.snapshot(),
              unconscious: api.hasAuthorityResourceOriginalPcUnconscious(server.resources, player),
            },
            pose: server.pcMotionOwner.sourcePose(),
          }),
        originalPrepare = engine.host.prepareFinalizedWorld
      let inject = false,
        applied = false,
        rehearsed = false
      replace(engine.host, 'prepareFinalizedWorld', function (this: any, ...args: any[]) {
        const work = Reflect.apply(originalPrepare, this, args) as any
        if (!inject) return work
        assert.ok(work)
        return Object.freeze({
          rollbackBarrier: true,
          preflightApply: () => work.preflightApply(),
          apply() {
            work.apply()
            assert.equal(resource().life, 'unconscious')
            applied = true
            throw Error('owned exhaustion apply fault')
          },
          preflightRollback: () => work.preflightRollback(),
          rollback: () => work.rollback(),
          publish: () => work.publish(),
          discard: () => work.discard(),
        })
      })
      for (let clock = 0; clock < 64 && !rehearsed; clock++) {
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
              row &&
              next.slot === row.cell.slot &&
              next.generation === row.cell.generation &&
              next.allocationSerial === row.cell.allocationSerial &&
              row.state.frames.find((f: any) => f.goal === 5)?.word === 4,
            before = candidate ? audit() : null,
            beforeFt = resource().fatiguePoints,
            prepare = () =>
              engine.prepareHostDraft(
                (draft: any) => {
                  assert.ok(world.stepAnimationSchedulerEvent(draft))
                },
                { scriptId: 'engine:original-animation', line: 0 },
              ),
            transaction = prepare()
          try {
            transaction.commit()
          } catch (error) {
            transaction.rollback()
            throw error
          }
          if (resource().fatiguePoints === beforeFt) {
            transaction.flushEffects()
            assert.deepEqual(transaction.publicationErrors, [])
            await job()
            continue
          }
          try {
            assert.ok(before)
            assert.equal(beforeFt, 1)
            assert.equal(resource().life, 'unconscious')
            assert.equal(resource().fatiguePoints, 0)
          } catch (error) {
            transaction.rollback()
            throw error
          }
          transaction.preflightRollback()
          transaction.rollback()
          assert.deepEqual(audit(), before)
          server.assertHealthyWorld()
          report.exhaustionUndoOwners = 7
          let failed: any
          inject = true
          try {
            failed = prepare()
          } finally {
            inject = false
          }
          assert.throws(() => failed.commit(), /owned exhaustion apply fault/)
          assert.equal(applied, true)
          failed.rollback()
          assert.deepEqual(audit(), before)
          server.assertHealthyWorld()
          report.exhaustionFaultOwners = 7
          const actual = prepare()
          try {
            actual.commit()
          } catch (error) {
            actual.rollback()
            throw error
          }
          actual.flushEffects()
          assert.deepEqual(actual.publicationErrors, [])
          assert.equal(resource().fatiguePoints, 0)
          rehearsed = true
          await job()
          world.drainAnimationScheduler()
          break
        }
        console.info(
          'PC_EXHAUSTION_REHEARSAL ' +
            JSON.stringify({ clock, clockMs: engine.snapshot().clockMs, fatigue: resource().fatiguePoints, rehearsed }),
        )
      }
      assert.equal(rehearsed, true)
      report.rehearsed = true
      down = true
    }
    for (let n = 0; n < limit; n++) {
      const row = rows()[0]
      if (row && !down) {
        const target = [row.state.frames[0].targetTile.high, row.state.frames[0].targetTile.low]
        if (Math.max(Math.abs(pose()[0] - target[0]), Math.abs(pose()[1] - target[1])) <= 1) {
          const next = target[0] === a[0] && target[1] === a[1] ? b : a
          assert.equal((await client.move('0', next, true)).ok, true)
        }
      }
      await advance()
      const r = resource(),
        body = server.pcMotionOwner.sourcePose(),
        move = rows()[0]
      if (n === 0 && interruptedFall) {
        const native = api.readAuthorityServerNativeCombatOwners(server, world).native,
          image = world.nativeCombatCheckpoint(native, server.projectileBirths),
          row = image.pcAttacks.find((row: any) => row.cell.lane === 'knockdown')
        assert.equal(r.life, 'conscious')
        assert.equal(image.pcAid.prone, false)
        assert.equal(row.initialData.goalType, 63)
        assert.equal(row.state.frames[0].goal, 63)
        assert.equal((row.initialData.knownWords[18] >>> 6) & 31, 8)
        assert.equal(sameCell(row.cell, interruptedFall.cell), false)
        assert.deepEqual(image.pcAid.knockdown, row.cell)
        assert.equal(image.pcAid.currentAid, interruptedFall.word)
        assert.equal(
          image.scheduler.cells.some((cell: any) => sameCell(cell, interruptedFall.cell)),
          false,
        )
        assert.equal(
          [
            ...image.scheduler.main,
            ...image.scheduler.pending,
            ...(image.scheduler.inFlight ? [image.scheduler.inFlight] : []),
          ].some((event: any) => sameCell(event, interruptedFall.cell)),
          false,
        )
        report.interruptedFallDown = {
          before: interruptedFall.cell,
          after: row.cell,
          word: image.pcAid.currentAid,
          queuedOldEvents: 0,
          clockMs: engine.snapshot().clockMs,
        }
        await job()
      }
      if (r.life === 'unconscious') {
        down = true
        assert.ok(r.fatiguePoints <= 0)
        if (!move) {
          if (stoppedAt === null) stoppedAt = pose()
          else assert.deepEqual(pose(), stoppedAt)
          assert.deepEqual(body.screenOffset, [0, 0])
        }
        if (body.knockdown) fall = true
      }
      if (down && r.life === 'conscious') recovered = true
      if (recovered && body.knockdown?.animation === 'GetUp') getUp = true
      const frame = {
        n,
        clockMs: engine.snapshot().clockMs,
        fatigue: r.fatiguePoints,
        life: r.life,
        pose: pose(),
        offset: body.screenOffset,
        moving: !!move,
        knockdown: body.knockdown ?? null,
      }
      report.frames.push(frame)
      if (n % 4 === 0 || r.life === 'unconscious') console.info('PC_EXHAUSTION_FRAME ' + JSON.stringify(frame))
      if (
        process.env.OPENARCANUM_PC_EXHAUSTION_STOP_DOWN === '1' &&
        r.life === 'unconscious' &&
        !move &&
        body.knockdown
      ) {
        report.stoppedDown = true
        break
      }
    }
    report.down = down
    report.fall = fall
    report.getUp = getUp
    report.recovered = recovered
    report.privateUnconscious = api.hasAuthorityResourceOriginalPcUnconscious
      ? api.hasAuthorityResourceOriginalPcUnconscious(server.resources, player)
      : null
    if (process.env.OPENARCANUM_PC_EXHAUSTION_EXPECT_UNCONSCIOUS === '1') {
      assert.equal(resource().life, 'unconscious')
      assert.equal(report.privateUnconscious, true)
      assert.deepEqual(report.recoveries, [])
    }
    if (process.env.OPENARCANUM_PC_EXHAUSTION_EXPECT_RECOVERING === '1') {
      assert.equal(down, true)
      assert.equal(fall, true)
      assert.equal(recovered, true)
      assert.equal(getUp, true)
      assert.equal(resource().life, 'conscious')
      assert.equal(server.pcMotionOwner.sourcePose().knockdown?.animation, 'GetUp')
      report.savedDuringGetUp = true
      if (process.env.OPENARCANUM_PC_EXHAUSTION_RECOVERY_REHEARSE === '1') {
        assert.equal(report.recoveryUndoOwners, 7)
        assert.equal(report.recoveryFaultOwners, 7)
      }
    }
    if (
      process.env.OPENARCANUM_PC_EXHAUSTION_EXPECT_DOWN === '1' ||
      process.env.OPENARCANUM_PC_EXHAUSTION_EXPECT_UP_FINISH === '1'
    ) {
      if (process.env.OPENARCANUM_PC_EXHAUSTION_EXPECT_DOWN === '1') {
        assert.equal(down, true)
        assert.equal(fall, true)
        assert.equal(recovered, true)
        assert.equal(getUp, true)
      }
      assert.equal(rows().length, 0)
      assert.equal(server.pcMotionOwner.sourcePose().knockdown, undefined)
      assert.deepEqual(server.pcMotionOwner.sourcePose().screenOffset, [0, 0])
      report.completedRecovery = true
      assert.equal((await client.combatMode('0', false, server.revision)).ok, true)
      report.publicCombatExit = true
      if (process.env.OPENARCANUM_PC_EXHAUSTION_RECOVERY_REHEARSE === '1') {
        assert.equal(report.recoveryUndoOwners, 7)
        assert.equal(report.recoveryFaultOwners, 7)
      }
    }
    await client.pause('0')
    await job()
    const saved = current(),
      hashes = sections(saved)
    report.savedProne = saved.originalNativeCombat.image.pcAid.prone
    if (process.env.OPENARCANUM_PC_EXHAUSTION_EXPECT_PRONE === '1') {
      assert.equal(report.savedProne, true)
      assert.equal(saved.originalNativeCombat.image.pcAttacks.length, 0)
    }
    assert.equal(Object.keys(hashes).length, 55)
    await advance()
    assert.deepEqual(sections(current()), hashes)
    report.pauseSections = 55
    if (process.env.OPENARCANUM_PC_EXHAUSTION_NEXT) {
      fs.writeFileSync(process.env.OPENARCANUM_PC_EXHAUSTION_NEXT, JSON.stringify(saved) + '\n', { flag: 'wx' })
      report.outputSha256 = crypto
        .createHash('sha256')
        .update(fs.readFileSync(process.env.OPENARCANUM_PC_EXHAUSTION_NEXT))
        .digest('hex')
    }
    report.finalFatigue = resource().fatiguePoints
    report.endClockMs = engine.snapshot().clockMs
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
      if (process.env.OPENARCANUM_PC_EXHAUSTION_REPORT)
        fs.writeFileSync(process.env.OPENARCANUM_PC_EXHAUSTION_REPORT, JSON.stringify(report, null, 2) + '\n', {
          flag: 'wx',
        })
    }
  }
})
