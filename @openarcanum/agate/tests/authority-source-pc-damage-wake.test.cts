// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in original-data replay. A negative SCR60 Fatigue channel raises FT;
// the retained62 must follow its native replacement edge instead of434DE0.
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
const option = (name: string) => process.env['OPENARCANUM_PC_DAMAGE_WAKE_' + name]
const sameCell = (a: any, b: any) =>
  a.slot === b.slot && a.generation === b.generation && a.allocationSerial === b.allocationSerial
test('direct Source fatigue damage recovery lets the actual FallDown replace its own frame with GetUp', {
  skip: process.env.OPENARCANUM_PC_DAMAGE_WAKE !== '1',
  timeout: 270000,
}, async t => {
  const report: any = { completed: false, diagnostics: [], frames: [] }
  let server: any, transaction: any
  try {
    const wall = performance.now()
    t.mock.method(performance, 'now', () => wall)
    const error = console.error.bind(console)
    t.mock.method(console, 'error', (...a: unknown[]) => {
      report.diagnostics.push(a.map(String).join(' '))
      error(...a)
    })
    const api = require(path.resolve(option('API')!))
    server = api.createAuthorityServer({
      dataPath: path.resolve('local-data/worlds/arcanum-native-timed-fx-2026-11-14-v7'),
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
      row = () => image().pcAttacks.find((r: any) => r.cell.lane === 'knockdown'),
      timers = () =>
        engine
          .snapshot()
          .scheduled.filter((r: any) => r.event?.kind === 'original-fatigue' && r.event.holderId === '0'),
      prepare = (entryLine: number) =>
        engine.prepare({
          scriptId: 'owned:damage-wake',
          entryLine,
          attachmentPoint: 1,
          triggererId: '0',
          attacheeId: null,
          extraId: null,
          playerId: '0',
        }),
      invoke = async (line: number) => {
        transaction = prepare(line)
        transaction.commit()
        transaction.flushEffects()
        assert.deepEqual(transaction.publicationErrors, [])
        transaction = null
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
      await invoke(0)
      assert.equal(resource().fatiguePoints, -5)
      if (option('PENDING') !== '1') {
        await resume()
        await advance(50)
        await pause()
      }
      if (option('PRONE') === '1') {
        await resume()
        for (let n = 0; n < 14; n++) await advance()
        await pause()
        assert.equal(image().pcAid.prone, true)
      }
      const body = JSON.stringify({
          aid: image().pcAid,
          actions: image().pcAttacks,
          pose: server.pcMotionOwner.sourcePose(),
        }),
        timer = structuredClone(timers())
      await invoke(1)
      assert.equal(resource().fatiguePoints, -2)
      await invoke(2)
      assert.equal(resource().fatiguePoints, 0)
      assert.equal(resource().life, 'unconscious')
      assert.equal(
        JSON.stringify({ aid: image().pcAid, actions: image().pcAttacks, pose: server.pcMotionOwner.sourcePose() }),
        body,
      )
      assert.deepEqual(timers(), timer)
      report.before = {
        ft: resource().fatiguePoints,
        pose: server.pcMotionOwner.sourcePose(),
        cell: row()?.cell ?? null,
        prone: image().pcAid.prone,
      }
      if (api.assertAuthorityOriginalPcDamageWakeBody) {
        const before = audit(),
          owners = api.readAuthorityServerNativeCombatOwners(server, world),
          coordinator = api.readAuthoritySourcePcCombatDamageCoordinator(server, world, owners.actor)
        assert.throws(
          () =>
            engine.prepareDraft((draft: any) =>
              api.assertAuthorityOriginalPcDamageWakeBody(world, native, coordinator, draft),
            ),
          /actual damage operation/,
        )
        assert.deepEqual(audit(), before)
        report.outsideDamageOperationRejected = true
      }
      if (option('PRONE') === '1') {
        const before = audit()
        assert.throws(() => prepare(3), /FallDown|prone|wake/i)
        assert.deepEqual(audit(), before)
        assert.equal(resource().fatiguePoints, 0)
        report.retiredProneWakeRefused = true
        await invoke(4)
        report.explicitHealingUsed = true
      } else {
        const before = audit(),
          undo = prepare(3)
        undo.commit()
        assert.equal(resource().fatiguePoints, 1)
        undo.preflightRollback()
        undo.rollback()
        assert.deepEqual(audit(), before)
        await job()
        report.undoOwners = 7
        const original = engine.host.prepareFinalizedWorld
        let injected = false,
          failed: any
        engine.host.prepareFinalizedWorld = function (this: any, ...args: any[]) {
          const work = Reflect.apply(original, this, args) as any
          return Object.freeze({
            rollbackBarrier: true,
            preflightApply: () => work?.preflightApply(),
            apply() {
              work?.apply()
              assert.equal(resource().life, 'conscious')
              injected = true
              throw Error('owned direct damage wake apply fault')
            },
            preflightRollback: () => work?.preflightRollback(),
            rollback: () => work?.rollback(),
            publish: () => work?.publish(),
            discard: () => work?.discard(),
          })
        }
        try {
          failed = prepare(3)
        } finally {
          engine.host.prepareFinalizedWorld = original
        }
        assert.throws(() => failed.commit(), /owned direct damage wake apply fault/)
        assert.equal(injected, true)
        failed.rollback()
        assert.deepEqual(audit(), before)
        await job()
        report.faultOwners = 7
        await invoke(3)
        assert.equal(
          JSON.stringify({ aid: image().pcAid, actions: image().pcAttacks, pose: server.pcMotionOwner.sourcePose() }),
          body,
        )
        assert.equal(row().initialData.goalType, 62)
        assert.equal(row().state.frames[0].goal, 62)
        assert.equal(sameCell(row().cell, report.before.cell), true)
        report.sameAllocationAfterDamage = true
      }
      assert.deepEqual(timers(), timer)
    }
    assert.equal(resource().fatiguePoints, 1)
    assert.equal(resource().life, 'conscious')
    assert.equal(api.hasAuthorityResourceOriginalPcUnconscious(server.resources, player), false)
    const origin = structuredClone(row().cell)
    report.origin = origin
    report.initialGoal = row().initialData.goalType
    report.initialFrame = row().state.frames[0].goal
    {
      const saved = server.createCheckpoint(),
        before = sections(saved)
      assert.equal(Object.keys(before).length, 55)
      for (const kind of ['missing-body', 'foreign-subject', 'missing-timer']) {
        const bad = structuredClone(saved),
          nativeImage = bad.originalNativeCombat.image
        if (kind === 'missing-body') {
          nativeImage.pcAttacks = []
          nativeImage.pcAid.knockdown = null
          nativeImage.pcAid.prone = false
        }
        if (kind === 'foreign-subject') nativeImage.pcAttacks[0].cell.subject = 'another-actor'
        if (kind === 'missing-timer')
          bad.scripts.engine.scheduled = bad.scripts.engine.scheduled.filter(
            (r: any) => r.event?.kind !== 'original-fatigue',
          )
        assert.throws(() => server.applyCheckpoint(server.validateCheckpoint(bad)))
        assert.deepEqual(sections(server.createCheckpoint()), before)
        await job()
      }
      report.invalidLoadsRejected = 3
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), before)
      report.warmRestoreSections = 54
      await advance()
      assert.deepEqual(sections(server.createCheckpoint()), before)
      report.pauseSections = 55
    }
    if (option('NEXT')) report.outputSha256 = write(option('NEXT')!)
    let sawGetUp = server.pcMotionOwner.sourcePose().knockdown?.animation === 'GetUp',
      savedUp = false
    if (report.initialGoal === 62 && report.initialFrame === 63) report.replacedGoalInSameCell = true
    await resume()
    for (let n = 0; n < 40; n++) {
      await advance()
      const current = row(),
        pose = server.pcMotionOwner.sourcePose()
      if (current) {
        assert.equal(sameCell(current.cell, origin), true)
        assert.equal(current.initialData.goalType, report.initialGoal)
        if (current.state.frames[0]?.goal === 63) report.replacedGoalInSameCell = true
      }
      if (pose.knockdown?.animation === 'GetUp') {
        sawGetUp = true
        if (option('UP') && !savedUp) {
          await pause()
          report.upOutputSha256 = write(option('UP')!)
          savedUp = true
          await resume()
        }
      }
      report.frames.push({
        n,
        clockMs: engine.snapshot().clockMs,
        goal: current?.state.frames[0]?.goal ?? null,
        pose: pose.knockdown ?? null,
      })
      if (!current && !pose.knockdown) break
    }
    await pause()
    assert.equal(sawGetUp, true)
    assert.equal(row(), undefined)
    assert.equal(server.pcMotionOwner.sourcePose().knockdown, undefined)
    assert.equal(image().pcAid.prone, false)
    assert.deepEqual(server.pcMotionOwner.sourcePose().screenOffset, [0, 0])
    assert.equal(resource().life, 'conscious')
    assert.equal(resource().fatiguePoints, 1)
    if (report.initialGoal === 62) assert.equal(report.replacedGoalInSameCell, true)
    report.completedRecovery = true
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
    transaction?.rollback()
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
