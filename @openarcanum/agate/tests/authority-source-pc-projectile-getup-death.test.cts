// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in original-data replay: the real NPC bow release interrupts an actual running GetUp with combat mode enabled.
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
const hash = (v: any) =>
  crypto
    .createHash('sha256')
    .update(JSON.stringify(canonical(v)))
    .digest('hex')
const sections = (v: any) =>
  Object.fromEntries(
    Object.keys(v)
      .filter(k => k !== 'savedAt')
      .sort()
      .map(k => [k, hash(v[k])]),
  )
const detail = (e: any, depth = 0): any => ({
  message: String(e?.message),
  code: e?.code,
  stack: String(e?.stack),
  causes: depth < 8 ? (e?.errors ?? (e?.cause ? [e.cause] : [])).slice(0, 3).map((c: any) => detail(c, depth + 1)) : [],
})
const option = (name: string) => process.env['OPENARCANUM_PC_PROJECTILE_GETUP_DEATH_' + name]
test('actual NPC projectile death runs GetUp cleanup and combat exit atomically while a veto preserves independent recovery', {
  skip: process.env.OPENARCANUM_PC_PROJECTILE_GETUP_DEATH !== '1',
  timeout: 270000,
}, async t => {
  const report: any = { completed: false, diagnostics: [], trace: [] }
  let server: any, pending: any
  try {
    const wall = performance.now()
    t.mock.method(performance, 'now', () => wall)
    const error = console.error.bind(console)
    t.mock.method(console, 'error', (...a: unknown[]) => {
      report.diagnostics.push(a.map(String).join(' '))
      error(...a)
    })
    const api = require(path.resolve(option('API')!)),
      veto = option('VETO') === '1'
    server = api.createAuthorityServer({
      dataPath: path.resolve(option('DATA_PATH') ?? 'local-data/worlds/arcanum-native-timed-fx-2026-11-14-v7'),
      scriptManifestPath: path.resolve(option('MANIFEST')!),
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
    await server.loadWorld()
    await server.setPausedAsync({ id: 1, type: 'pause' })
    await job()
    const engine = server.scripts.engine,
      world = server.sourceSpellWorld,
      player = server.player,
      native = api.readAuthorityServerNativeCombatOwners(server, world).native,
      resource = () => api.readAuthorityResourceActor(server.resources, player),
      image = () => world.nativeCombatCheckpoint(native, server.projectileBirths),
      commit = (tx: any) => {
        pending = tx
        tx.commit()
        pending = null
        tx.flushEffects()
        assert.deepEqual(tx.publicationErrors, [])
      },
      invoke = async (entryLine: number) => {
        commit(
          engine.prepare({
            scriptId: 'owned:projectile-death',
            entryLine,
            attachmentPoint: 1,
            triggererId: '0',
            attacheeId: null,
            extraId: null,
            playerId: '0',
          }),
        )
        await job()
      },
      advance = async (ms = 250) => {
        await server.advanceSimulationAsync(server.scriptTickAt + ms)
        await job()
        server.assertHealthyWorld()
      },
      pause = async () => {
        await server.setPausedAsync({ id: 2, type: 'pause' })
        await job()
      },
      resume = () => server.setPausedAsync({ id: 3, type: 'resume' }),
      timers = (kind = 'original-fatigue') =>
        engine.snapshot().scheduled.filter((r: any) => r.event?.kind === kind && r.event.holderId === '0'),
      audit = () =>
        hash({
          native: image(),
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
      write = (file: string) => {
        fs.writeFileSync(file, JSON.stringify(server.createCheckpoint()) + '\n', { flag: 'wx' })
        return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
      }
    if (option('INPUT')) {
      const file = option('INPUT')!,
        saved = JSON.parse(fs.readFileSync(file, 'utf8'))
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), sections(saved))
      report.freshRestoreSections = 55
      report.inputSha256 = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
    } else {
      if (option('NONCOMBAT') !== '1') {
        commit(
          engine.prepareHostDraft((d: any) => {
            assert.equal(api.setAuthorityOriginalPcCombatMode(world, player, true, d), true)
          }),
        )
        await job()
      }
      await invoke(0)
      await resume()
      await advance(50)
      await pause()
      if (option('INPLACE') === '1') {
        const origin = image().pcAttacks.find((r: any) => r.cell.lane === 'knockdown').cell
        await invoke(4)
        assert.equal(resource().fatiguePoints, 30)
        await resume()
        for (
          let n = 0;
          n < 16 && image().pcAttacks.find((r: any) => r.cell.lane === 'knockdown').state.frames[0].goal === 62;
          n++
        )
          await advance()
        await pause()
        const row = image().pcAttacks.find((r: any) => r.cell.lane === 'knockdown')
        assert.equal(row.initialData.goalType, 62)
        assert.equal(row.state.frames[0].goal, 63)
        assert.deepEqual(
          [row.cell.slot, row.cell.generation, row.cell.allocationSerial],
          [origin.slot, origin.generation, origin.allocationSerial],
        )
        report.inPlaceReplacement = true
      } else await invoke(3)
      await invoke(1)
      assert.equal(resource().hitPoints, 1)
      assert.equal(resource().fatiguePoints, 30)
      assert.equal(resource().life, 'conscious')
      await resume()
      await advance(option('INPLACE') === '1' ? 250 : 50)
      await pause()
      assert.equal(server.pcMotionOwner.sourcePose().knockdown.animation, 'GetUp')
      if (veto) await invoke(2)
      report.startedProne = image().pcAid.prone
      report.startedCombat = image().combat.pcCritterFlags
      if (option('NONCOMBAT') === '1') assert.equal(report.startedCombat & 0x40000, 0)
      commit(
        engine.prepareDraft((d: any) => {
          d.seedOriginalRandom(1)
          assert.equal(api.requestAuthorityOriginalSourceAttack(world, native, player, 0, d), 1)
        }),
      )
      await job()
      let damaged = false
      for (let n = 0; n < 240; n++) {
        const view = world.sourceAttackExecutionView(native).scheduler
        if (
          view.phase === 'pumping' &&
          view.inFlight === null &&
          (!view.main[0] || view.main[0].dueNative > view.clockNative)
        ) {
          world.drainAnimationScheduler()
          await job()
          continue
        }
        const elapsed = view.main[0]
          ? Math.min(250, Math.max(5, Math.ceil((view.main[0].dueNative - view.clockNative) / 8)))
          : 5
        let result: any,
          proposed: any,
          proposedCombat = 0
        const prepare = () =>
          engine.prepareHostDraft((d: any) => {
            if (view.phase === 'idle') api.stageAuthorityOriginalAnimationClock(world, elapsed, false, d)
            result = api.stepAuthorityOriginalAnimationEvent(world, d)
            const release = native.releaseReading(world, d)
            if (release) report.release = release
            proposed = api.readAuthorityResourceActor(server.resources, player, d)
            proposedCombat = world.sourceCombatState(d).pcCritterFlags
          })
        report.lastBody = server.pcMotionOwner.sourcePose().knockdown
        pending = prepare()
        if (proposed.life === 'dead') {
          // End the read-only preparation probe before observing installed owners.
          // Ordinary flight steps need no repeated full-world checkpoint graph.
          pending.rollback()
          pending = null
          await job()
          const before = audit()
          report.before = {
            hp: resource().hitPoints,
            ft: resource().fatiguePoints,
            aid: image().pcAid.currentAid,
            pose: server.pcMotionOwner.sourcePose(),
            combat: image().combat.pcCritterFlags,
          }
          assert.equal(report.before.combat & 0x40000, 0x40000)
          assert.equal(report.before.aid & 1, 1)
          assert.equal(report.before.pose.knockdown.animation, 'GetUp')
          const recovering = image().pcAttacks.find((r: any) => r.cell.lane === 'knockdown')
          assert.equal(recovering.initialData.goalType, option('INPLACE') === '1' ? 62 : 63)
          report.before.initialGoal = recovering.initialData.goalType
          assert.equal(recovering.state.frames.at(-1).goal, 63)
          report.before.goal = 63
          pending = prepare()
          report.impact = result
          report.proposedHp = proposed.hitPoints
          assert.equal(proposed.life, 'dead')
          pending.commit()
          pending.preflightRollback()
          pending.rollback()
          pending = null
          await job()
          assert.equal(audit(), before)
          report.undoOwners = 7
          const original = engine.host.prepareFinalizedWorld
          let injected = false
          engine.host.prepareFinalizedWorld = function (this: any, ...args: any[]) {
            const work = Reflect.apply(original, this, args) as any
            assert.ok(work)
            return Object.freeze({
              rollbackBarrier: true,
              preflightApply: () => work.preflightApply(),
              apply() {
                work.apply()
                assert.equal(resource().life, 'dead')
                injected = true
                throw Error('owned lethal projectile apply fault')
              },
              preflightRollback: () => work.preflightRollback(),
              rollback: () => work.rollback(),
              publish: () => work.publish(),
              discard: () => work.discard(),
            })
          }
          try {
            pending = prepare()
          } finally {
            engine.host.prepareFinalizedWorld = original
          }
          assert.throws(() => pending.commit(), /owned lethal projectile apply fault/)
          assert.equal(injected, true)
          pending.rollback()
          pending = null
          await job()
          assert.equal(audit(), before)
          report.faultOwners = 7
          pending = prepare()
          commit(pending)
          await job()
          damaged = true
          break
        }
        if (option('NONCOMBAT') === '1' && !report.entryRollback && (proposedCombat & 0x40000) !== 0) {
          pending.rollback()
          pending = null
          await job()
          const before = audit(),
            word = image().pcAid.currentAid
          assert.equal(world.sourceCombatState().pcCritterFlags & 0x40000, 0)
          pending = prepare()
          pending.commit()
          pending.preflightRollback()
          pending.rollback()
          pending = null
          await job()
          assert.equal(audit(), before)
          pending = prepare()
          commit(pending)
          await job()
          assert.equal(image().pcAid.currentAid, (word | 1) >>> 0)
          assert.equal(server.pcMotionOwner.sourcePose().knockdown.animation, 'GetUp')
          report.entryRollback = 7
        } else commit(pending)
        await job()
        report.trace.push({ n, subject: result?.subject, operation: result?.result?.operation })
        server.assertHealthyWorld()
      }
      assert.equal(damaged, true)
      if (option('NONCOMBAT') === '1') assert.equal(report.entryRollback, 7)
      assert.ok(report.release)
      assert.equal(report.release.context.targetId, player.sourcePath)
      assert.equal(image().pcAid.currentAid, veto ? report.before.aid : (report.before.aid & ~0x7c7c1) >>> 0)
      assert.equal(resource().fatiguePoints, 27)
    }
    assert.equal(resource().life, 'dead')
    report.after = {
      hp: resource().hitPoints,
      ft: resource().fatiguePoints,
      pose: server.pcMotionOwner.sourcePose(),
      aid: image().pcAid.currentAid,
      combat: image().combat.pcCritterFlags,
    }
    assert.equal(report.after.combat & 0x40000, veto ? 0x40000 : 0)
    assert.equal(report.after.aid & 1, veto ? 1 : 0)
    report.death = image().pcDeath
    assert.equal(report.death.lowFatigue, false)
    assert.equal(report.death.result.outcome, veto ? 'vetoed' : 'completed')
    assert.equal(resource().hitPoints, veto ? 0 : -31970)
    if (veto) {
      assert.equal(report.death.goal, null)
      assert.equal(report.death.fallOrigin, null)
      assert.equal(timers('original-corpse-decay').length, 0)
      assert.equal(engine.binding('16086.json#12').counters[0], 1)
    } else {
      assert.equal(report.death.aidBound, false)
      assert.equal(report.death.fallOrigin, null)
      assert.equal(report.death.goal.state.frameAid, 0xffffffff)
      assert.equal(image().pcAttacks.length, 0)
      assert.equal(timers('original-corpse-decay').length, 1)
    }
    {
      const saved = server.createCheckpoint(),
        before = sections(saved)
      assert.equal(Object.keys(before).length, 55)
      for (const kind of ['fatigue-provenance', 'body-provenance', 'unwritten-fatigue']) {
        const bad = structuredClone(saved),
          d = bad.originalNativeCombat.image
        if (kind === 'fatigue-provenance') d.pcDeath.lowFatigue = true
        if (kind === 'body-provenance') {
          if (veto) {
            d.pcAid.knockdown = null
            d.pcAid.prone = false
            d.pcAttacks = []
          } else d.pcDeath.goal.cell.subject = 'another-actor'
        }
        if (kind === 'unwritten-fatigue') bad.resources.actors.find((r: any) => r.id === '0').healthSequence = 0
        assert.throws(() => server.applyCheckpoint(server.validateCheckpoint(bad)))
        assert.deepEqual(sections(server.createCheckpoint()), before)
        await job()
      }
      report.invalidLoadsRejected = 3
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), before)
      report.deathRestoreSections = 54
      await advance()
      assert.deepEqual(sections(server.createCheckpoint()), before)
      report.pauseSections = 55
    }
    if (option('NEXT')) report.outputSha256 = write(option('NEXT')!)
    for (let n = 0; n < 32 && world.sourceAttackExecutionView(native).scheduler.inFlight !== null; n++) {
      commit(
        engine.prepareHostDraft((d: any) => {
          api.stepAuthorityOriginalAnimationEvent(world, d)
        }),
      )
      await job()
    }
    assert.equal(world.sourceAttackExecutionView(native).scheduler.inFlight, null)
    commit(engine.prepareDraft((d: any) => world.cancelSourceAttack(native, d)))
    await job()
    await invoke(3)
    assert.equal(resource().life, 'dead')
    assert.equal(resource().fatiguePoints, 27)
    report.deadHealingNoop = true
    await resume()
    for (let n = 0; n < 24; n++) await advance()
    await pause()
    assert.equal(player.base.flags.has('Flat'), !veto)
    assert.equal(player.base.flags.has('NoBlock'), !veto)
    assert.equal(image().pcAttacks.length, 0)
    assert.equal(image().pcAid.prone, false)
    report.final = {
      hp: resource().hitPoints,
      ft: resource().fatiguePoints,
      pose: server.pcMotionOwner.sourcePose(),
      flat: player.base.flags.has('Flat'),
      noBlock: player.base.flags.has('NoBlock'),
    }
    assert.equal(image().pcAid.knockdown, null)
    if (!veto) {
      assert.equal(image().pcDeath.corpseApplied, true)
      assert.equal(image().pcDeath.goal.cell, null)
      assert.notEqual(image().pcDeath.goal.state.frameAid, 0xffffffff)
    } else {
      assert.equal(report.final.pose.knockdown, undefined)
      assert.equal((image().pcAid.currentAid >>> 6) & 31, 0)
      assert.equal(image().pcAid.currentAid & 1, 1)
    }
    if (option('EXPIRY') === '1') {
      let dispatched = 0
      const original = engine.host.dispatchHostEvent
      engine.host.dispatchHostEvent = function (this: any, event: any, draft: any) {
        if (event?.kind === 'original-fatigue' && event.holderId === '0') dispatched++
        return Reflect.apply(original, this, [event, draft])
      }
      try {
        await resume()
        for (let n = 0; n < 50 && timers().length; n++) await advance()
        await pause()
      } finally {
        engine.host.dispatchHostEvent = original
      }
      assert.equal(dispatched, 1)
      assert.deepEqual(timers(), [])
      assert.equal(resource().life, 'dead')
      assert.equal(resource().fatiguePoints, 27)
      report.deadRecoveryEventExpired = true
    }
    {
      const saved = server.createCheckpoint(),
        before = sections(saved)
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), before)
      report.finishedRestoreSections = 54
    }
    if (option('FINAL')) report.finalOutputSha256 = write(option('FINAL')!)
    assert.deepEqual(report.diagnostics, [])
    report.completed = true
  } catch (e) {
    report.error = detail(e)
    throw e
  } finally {
    try {
      pending?.rollback()
    } catch (e) {
      report.rollbackError = detail(e)
    }
    try {
      if (server) {
        await server.stop()
        assert.equal(server.world.entityManager.entities.size, 0)
        assert.equal(server.assetLoader.archives.length, 0)
        assert.equal(server.timer, null)
      }
      report.teardown = true
    } finally {
      if (option('REPORT')) fs.writeFileSync(option('REPORT')!, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
    }
  }
})
