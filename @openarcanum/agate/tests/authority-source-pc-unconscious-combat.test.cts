// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in original-data replay. The real Native NPC release computes damage.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const job = () => new Promise<void>(resolve => setImmediate(resolve))
const hash = (v: any) => crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex')
const detail = (e: any, depth = 0): any => ({
  message: String(e?.message),
  code: e?.code,
  ...(depth === 0 ? { stack: String(e?.stack) } : {}),
  causes: depth < 8 ? (e?.errors ?? (e?.cause ? [e.cause] : [])).slice(0, 3).map((c: any) => detail(c, depth + 1)) : [],
})
test('actual Native NPC projectile damages an unconscious Source PC without replacing its body', {
  skip: process.env.OPENARCANUM_PC_UNCONSCIOUS_COMBAT !== '1',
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
    const api = require(path.resolve(process.env.OPENARCANUM_PC_UNCONSCIOUS_COMBAT_API!))
    server = api.createAuthorityServer({
      dataPath: path.resolve('local-data/worlds/arcanum-native-timed-fx-2026-11-14-v7'),
      scriptManifestPath: path.resolve(process.env.OPENARCANUM_PC_UNCONSCIOUS_COMBAT_MANIFEST!),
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
      commit = (tx: any) => {
        pending = tx
        tx.commit()
        tx.flushEffects()
        assert.deepEqual(tx.publicationErrors, [])
        pending = null
      },
      image = () => world.nativeCombatCheckpoint(native, server.projectileBirths),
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
        })
    commit(
      engine.prepare({
        scriptId: 'owned:unconscious-care',
        entryLine: 0,
        attachmentPoint: 1,
        triggererId: '0',
        attacheeId: null,
        extraId: null,
        playerId: '0',
      }),
    )
    await job()
    await server.setPausedAsync({ id: 2, type: 'resume' })
    await server.advanceSimulationAsync(server.scriptTickAt + 50)
    await job()
    if (process.env.OPENARCANUM_PC_UNCONSCIOUS_COMBAT_PRONE === '1')
      for (let n = 0; n < 14; n++) {
        await server.advanceSimulationAsync(server.scriptTickAt + 250)
        await job()
      }
    await server.setPausedAsync({ id: 3, type: 'pause' })
    await job()
    assert.equal(resource().life, 'unconscious')
    report.startedProne = image().pcAid.prone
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
          : 5,
        before = audit(),
        beforeHp = resource().hitPoints
      let result: any, proposed: any
      const prepare = () =>
        engine.prepareHostDraft((d: any) => {
          if (view.phase === 'idle') api.stageAuthorityOriginalAnimationClock(world, elapsed, false, d)
          result = api.stepAuthorityOriginalAnimationEvent(world, d)
          const release = native.releaseReading(world, d)
          if (release) report.release = release
          proposed = api.readAuthorityResourceActor(server.resources, player, d)
        })
      pending = prepare()
      if (proposed.hitPoints < beforeHp) {
        report.before = {
          hp: resource().hitPoints,
          ft: resource().fatiguePoints,
          pose: server.pcMotionOwner.sourcePose(),
        }
        report.impact = result
        report.proposedHp = proposed.hitPoints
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
              assert.equal(resource().hitPoints, report.proposedHp)
              injected = true
              throw Error('owned unconscious impact apply fault')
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
        assert.throws(() => pending.commit(), /owned unconscious impact apply fault/)
        assert.equal(injected, true)
        pending.rollback()
        pending = null
        await job()
        assert.equal(audit(), before)
        report.faultOwners = 7
        pending = prepare()
        commit(pending)
        await job()
        report.after = {
          hp: resource().hitPoints,
          ft: resource().fatiguePoints,
          pose: server.pcMotionOwner.sourcePose(),
        }
        assert.equal(resource().hitPoints, report.proposedHp)
        assert.equal(resource().life, 'unconscious')
        assert.equal(api.hasAuthorityResourceOriginalPcUnconscious(server.resources, player), true)
        assert.deepEqual(report.after.pose, report.before.pose)
        damaged = true
        break
      }
      commit(pending)
      await job()
      report.trace.push({ n, subject: result?.subject, operation: result?.result?.operation })
      server.assertHealthyWorld()
    }
    assert.equal(damaged, true)
    assert.ok(report.release)
    assert.equal(report.release.context.targetId, player.sourcePath)
    const canonical = (v: any): any =>
        Array.isArray(v)
          ? v.map(canonical)
          : v && typeof v === 'object'
            ? Object.fromEntries(
                Object.keys(v)
                  .sort()
                  .map(k => [k, canonical(v[k])]),
              )
            : v,
      sections = (v: any) =>
        Object.fromEntries(
          Object.keys(v)
            .filter(k => k !== 'savedAt')
            .sort()
            .map(k => [k, hash(canonical(v[k]))]),
        ),
      saved = server.createCheckpoint(),
      before = sections(saved)
    server.applyCheckpoint(server.validateCheckpoint(saved))
    await job()
    assert.deepEqual(sections(server.createCheckpoint()), before)
    assert.equal(resource().life, 'unconscious')
    report.unconsciousRestoreSections = Object.keys(before).length
    if (process.env.OPENARCANUM_PC_UNCONSCIOUS_COMBAT_REPORT) {
      report.downCheckpoint = process.env.OPENARCANUM_PC_UNCONSCIOUS_COMBAT_REPORT + '.down.checkpoint.json'
      fs.writeFileSync(report.downCheckpoint, JSON.stringify(saved) + '\n', { flag: 'wx' })
    }
    // External cancellation waits for the selected projectile callback to finish.
    for (let n = 0; n < 32; n++) {
      const view = world.sourceAttackExecutionView(native).scheduler
      if (view.inFlight === null) break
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
    assert.equal(resource().fatiguePoints, -3)
    for (const entryLine of [4, 6, 6]) {
      commit(
        engine.prepare({
          scriptId: 'owned:unconscious-care',
          entryLine,
          attachmentPoint: 1,
          triggererId: '0',
          attacheeId: null,
          extraId: null,
          playerId: '0',
        }),
      )
      await job()
    }
    await server.setPausedAsync({ id: 4, type: 'resume' })
    await server.advanceSimulationAsync(server.scriptTickAt + 50)
    await job()
    await server.setPausedAsync({ id: 5, type: 'pause' })
    await job()
    assert.equal(server.pcMotionOwner.sourcePose().knockdown?.animation, 'GetUp')
    assert.equal(resource().fatiguePoints, 1)
    report.healed = true
    const up = server.createCheckpoint()
    report.outputSha256 = hash(up)
    report.endClockMs = engine.snapshot().clockMs
    if (process.env.OPENARCANUM_PC_UNCONSCIOUS_COMBAT_NEXT) {
      fs.writeFileSync(process.env.OPENARCANUM_PC_UNCONSCIOUS_COMBAT_NEXT, JSON.stringify(up) + '\n', { flag: 'wx' })
      report.outputSha256 = crypto
        .createHash('sha256')
        .update(fs.readFileSync(process.env.OPENARCANUM_PC_UNCONSCIOUS_COMBAT_NEXT))
        .digest('hex')
    }
    assert.deepEqual(report.diagnostics, [])
    report.completed = true
  } catch (e) {
    report.error = detail(e)
    throw e
  } finally {
    pending?.rollback()
    try {
      if (server) {
        await server.stop()
        assert.equal(server.world.entityManager.entities.size, 0)
        assert.equal(server.assetLoader.archives.length, 0)
        assert.equal(server.timer, null)
      }
      report.teardown = true
    } finally {
      if (process.env.OPENARCANUM_PC_UNCONSCIOUS_COMBAT_REPORT)
        fs.writeFileSync(process.env.OPENARCANUM_PC_UNCONSCIOUS_COMBAT_REPORT, JSON.stringify(report, null, 2) + '\n', {
          flag: 'wx',
        })
    }
  }
})
