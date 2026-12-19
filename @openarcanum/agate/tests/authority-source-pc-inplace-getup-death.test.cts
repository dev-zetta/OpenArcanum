// SPDX-License-Identifier: GPL-3.0-or-later
// Original-data in-place62 to63 lifecycle. Owned TS uses public damage APIs;
// retail actors, flags and native timers are never edited to create the case.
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
const hashes = (v: any) =>
  Object.fromEntries(
    Object.keys(v)
      .sort()
      .map(k => [
        k,
        crypto
          .createHash('sha256')
          .update(JSON.stringify(canonical(v[k])))
          .digest('hex'),
      ]),
  )
const sections = (v: any) => hashes(Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'savedAt')))
const detail = (e: any, depth = 0): any => ({
  message: String(e?.message),
  code: e?.code,
  ...(depth === 0 ? { stack: String(e?.stack) } : {}),
  causes: depth < 8 ? (e?.errors ?? (e?.cause ? [e.cause] : [])).slice(0, 3).map((c: any) => detail(c, depth + 1)) : [],
})
const option = (name: string) => process.env['OPENARCANUM_PC_INPLACE_GETUP_DEATH_' + name]
test('actual Source PC death uses the current in-place GetUp frame rather than its initialized FallDown data', {
  skip: process.env.OPENARCANUM_PC_INPLACE_GETUP_DEATH !== '1',
  timeout: 270000,
}, async t => {
  const report: any = { completed: false, diagnostics: [] }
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
      timers = (kind = 'original-fatigue') =>
        engine.snapshot().scheduled.filter((r: any) => r.event?.kind === kind && r.event.holderId === '0'),
      prepare = (entryLine: number) =>
        engine.prepare({
          scriptId: 'owned:inplace-getup-death',
          entryLine,
          attachmentPoint: 1,
          triggererId: '0',
          attacheeId: null,
          extraId: null,
          playerId: '0',
        }),
      invoke = async (entryLine: number) => {
        pending = prepare(entryLine)
        pending.commit()
        pending.flushEffects()
        assert.deepEqual(pending.publicationErrors, [])
        pending = null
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
      audit = () =>
        hashes({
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
      writeCheckpoint = (file: string) => {
        const saved = server.createCheckpoint()
        fs.writeFileSync(file, JSON.stringify(saved) + '\n', { flag: 'wx' })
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
      await invoke(0)
      assert.equal(resource().fatiguePoints, -5)
      await resume()
      await advance(50)
      await pause()
      await invoke(4)
      assert.equal(resource().fatiguePoints, 1)
      assert.equal(resource().life, 'conscious')
      const origin = structuredClone(image().pcAttacks.find((r: any) => r.cell.lane === 'knockdown').cell)
      await resume()
      for (
        let n = 0;
        n < 16 && image().pcAttacks.find((r: any) => r.cell.lane === 'knockdown').state.frames[0].goal === 62;
        n++
      )
        await advance()
      await pause()
      if (option('PENDING') !== '1') {
        await resume()
        await advance()
        await pause()
      }
      const row = image().pcAttacks.find((r: any) => r.cell.lane === 'knockdown')
      assert.equal(row.initialData.goalType, 62)
      assert.equal(row.state.frames[0].goal, 63)
      assert.deepEqual(
        [row.cell.slot, row.cell.generation, row.cell.allocationSerial],
        [origin.slot, origin.generation, origin.allocationSerial],
      )
      report.inPlaceReplacement = true
      report.before = {
        hp: resource().hitPoints,
        ft: resource().fatiguePoints,
        pose: server.pcMotionOwner.sourcePose(),
        prone: image().pcAid.prone,
        cell: row.cell,
        flags: row.state.flags,
      }
      assert.equal(report.before.prone, false)
      assert.equal(report.before.pose.knockdown.animation, option('PENDING') === '1' ? 'FallDown' : 'GetUp')
      assert.equal(!!(row.state.flags & 0x10), option('PENDING') !== '1')
      if (veto) await invoke(2)
      // Native, actor pose, overlays, lights, script queue/RNG/attachments,
      // Resources and motion must all roll back together, including body handoff.
      const before = audit(),
        tx = prepare(1)
      tx.commit()
      assert.equal(resource().life, 'dead')
      tx.preflightRollback()
      tx.rollback()
      assert.deepEqual(audit(), before)
      await job()
      report.undoOwners = 7
      const original = engine.host.prepareFinalizedWorld
      let injected = false,
        failed: any
      engine.host.prepareFinalizedWorld = function (this: any, ...args: any[]) {
        const work = Reflect.apply(original, this, args) as any
        if (!work && !veto) return work
        return Object.freeze({
          rollbackBarrier: true,
          preflightApply: () => work?.preflightApply(),
          apply() {
            work?.apply()
            if (resource().life === 'dead') {
              injected = true
              throw Error('owned unconscious death apply fault')
            }
          },
          preflightRollback: () => work?.preflightRollback(),
          rollback: () => work?.rollback(),
          publish: () => work?.publish(),
          discard: () => work?.discard(),
        })
      }
      try {
        failed = prepare(1)
      } finally {
        engine.host.prepareFinalizedWorld = original
      }
      assert.throws(() => failed.commit(), /owned unconscious death apply fault/)
      assert.equal(injected, true)
      failed.rollback()
      assert.deepEqual(audit(), before)
      await job()
      report.faultOwners = 7
      report.faultAt = veto ? 'late host participant' : 'World.apply'
      await invoke(1)
    }
    assert.equal(resource().life, 'dead')
    assert.equal(resource().fatiguePoints, 1)
    assert.equal(api.hasAuthorityResourceOriginalPcUnconscious(server.resources, player), false)
    report.after = { hp: resource().hitPoints, ft: resource().fatiguePoints, pose: server.pcMotionOwner.sourcePose() }
    report.death = image().pcDeath
    assert.equal(report.death.lowFatigue, false)
    assert.equal(report.death.result.outcome, veto ? 'vetoed' : 'completed')
    assert.equal(report.after.hp, veto ? -1 : -31970)
    if (veto) {
      assert.equal(report.death.goal, null)
      const retained = image().pcAttacks.find((r: any) => r.cell.lane === 'knockdown')
      assert.equal(retained.initialData.goalType, 62)
      assert.equal(retained.state.frames[0].goal, 63)
      assert.equal(report.death.fallOrigin, null)
      assert.equal(engine.binding('16086.json#12').counters[0], 1)
      assert.equal(timers('original-corpse-decay').length, 0)
    } else {
      assert.equal(report.death.goal.state.frameAid, 0xffffffff)
      assert.equal(report.death.fallOrigin, null)
      assert.equal(report.death.aidBound, false)
      assert.equal(timers('original-corpse-decay').length, 1)
      assert.equal(image().pcAttacks.length, 0)
      assert.equal(image().pcAid.knockdown, null)
      assert.equal((image().pcAid.currentAid >>> 6) & 31, 0)
    }
    if (!option('INPUT')) assert.equal(timers()[0].dueMs, 80000)
    {
      const saved = server.createCheckpoint(),
        before = sections(saved)
      assert.equal(Object.keys(before).length, 55)
      for (const kind of ['fatigue-provenance', 'body-provenance', 'unwritten-fatigue']) {
        const invalid = structuredClone(saved),
          d = invalid.originalNativeCombat.image
        if (kind === 'fatigue-provenance') d.pcDeath.lowFatigue = true
        if (kind === 'body-provenance') {
          if (veto) {
            d.pcAid.knockdown = null
            d.pcAid.prone = false
            d.pcAttacks = []
          } else d.pcDeath.goal.cell.subject = 'another-actor'
        }
        if (kind === 'unwritten-fatigue') invalid.resources.actors.find((r: any) => r.id === '0').healthSequence = 0
        assert.throws(() => server.applyCheckpoint(server.validateCheckpoint(invalid)))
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
    if (option('NEXT')) report.outputSha256 = writeCheckpoint(option('NEXT')!)
    await invoke(3)
    assert.equal(resource().fatiguePoints, 1)
    assert.equal(resource().life, 'dead')
    assert.equal(resource().hitPoints, veto ? -1 : -31970)
    report.deadHealingNoop = true
    await resume()
    for (let n = 0; n < 24; n++) await advance()
    await pause()
    report.final = {
      hp: resource().hitPoints,
      ft: resource().fatiguePoints,
      pose: server.pcMotionOwner.sourcePose(),
      flat: player.base.flags.has('Flat'),
      noBlock: player.base.flags.has('NoBlock'),
    }
    assert.equal(resource().life, 'dead')
    assert.equal(resource().fatiguePoints, 1)
    assert.equal(report.final.flat, !veto)
    assert.equal(report.final.noBlock, !veto)
    assert.equal(image().pcAid.prone, false)
    assert.equal(image().pcAid.knockdown, null)
    assert.equal(image().pcAttacks.length, 0)
    if (veto) {
      assert.equal(report.final.pose.knockdown, undefined)
      assert.equal(report.final.pose.death, undefined)
      assert.equal((image().pcAid.currentAid >>> 6) & 31, 0)
    } else {
      assert.ok([17, 18, 19].includes((image().pcAid.currentAid >>> 6) & 31))
      assert.ok(report.final.pose.death.frame > 0)
    }
    if (!veto) {
      assert.equal(image().pcDeath.corpseApplied, true)
      assert.equal(image().pcDeath.goal.cell, null)
      assert.notEqual(image().pcDeath.goal.state.frameAid, 0xffffffff)
    }
    if (option('EXPIRY') === '1') {
      let dispatched = 0
      const original = engine.host.dispatchHostEvent
      engine.host.dispatchHostEvent = function (this: any, event: any, draft: any) {
        if (event?.kind === 'original-fatigue' && event.holderId === '0') {
          assert.equal(api.readAuthorityResourceActor(server.resources, player, draft).fatiguePoints, 1)
          dispatched++
        }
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
      assert.equal(resource().fatiguePoints, 1)
      assert.equal(server.pcMotionOwner.sourcePose().knockdown?.animation === 'GetUp', false)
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
    if (option('FINAL')) report.finalOutputSha256 = writeCheckpoint(option('FINAL')!)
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
      if (option('REPORT')) fs.writeFileSync(option('REPORT')!, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
    }
  }
})
