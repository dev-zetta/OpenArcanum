// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in genuine Source scene. Every wound/heal uses an ordinary owned TS
// module and the ScriptEngine; no actor, timer or checkpoint field is edited.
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
test('unconscious Source PC damage and healing retain actual pose and wake ownership', {
  skip: process.env.OPENARCANUM_PC_CARE !== '1',
  timeout: 270000,
}, async t => {
  const report: any = { completed: false, diagnostics: [], steps: [] }
  let server: any, client: any
  try {
    const wall = performance.now()
    t.mock.method(performance, 'now', () => wall)
    const error = console.error.bind(console)
    t.mock.method(console, 'error', (...args: unknown[]) => {
      report.diagnostics.push(args.map(String).join(' '))
      error(...args)
    })
    const api = require(path.resolve(process.env.OPENARCANUM_PC_CARE_API!))
    server = api.createAuthorityServer({
      dataPath: path.resolve('local-data/worlds/arcanum-native-timed-fx-2026-11-14-v7'),
      scriptManifestPath: path.resolve(process.env.OPENARCANUM_PC_CARE_MANIFEST!),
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
      native = api.readAuthorityServerNativeCombatOwners(server, world).native,
      resource = () => api.readAuthorityResourceActor(server.resources, player),
      image = () => world.nativeCombatCheckpoint(native, server.projectileBirths),
      pose = () => [player.base.location.x, player.base.location.y],
      timers = () =>
        engine
          .snapshot()
          .scheduled.filter((r: any) => r.event?.kind === 'original-fatigue' && r.event.holderId === '0'),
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
      prepare = (entryLine: number) =>
        engine.prepare({
          scriptId: 'owned:unconscious-care',
          entryLine,
          attachmentPoint: 1,
          triggererId: '0',
          attacheeId: null,
          extraId: null,
          playerId: '0',
        }),
      commit = (tx: any) => {
        try {
          tx.commit()
        } catch (e) {
          tx.rollback()
          throw e
        }
        tx.flushEffects()
        assert.deepEqual(tx.publicationErrors, [])
      },
      invoke = async (line: number) => {
        commit(prepare(line))
        await job()
        report.steps.push({
          line,
          hp: resource().hitPoints,
          ft: resource().fatiguePoints,
          body: server.pcMotionOwner.sourcePose().knockdown ?? null,
        })
      },
      advance = async (ms = 250) => {
        await server.advanceSimulationAsync(server.scriptTickAt + ms)
        await job()
        server.assertHealthyWorld()
      },
      unchangedBody = () =>
        JSON.stringify({ word: image().pcAid, actions: image().pcAttacks, pose: server.pcMotionOwner.sourcePose() })
    const start = pose()
    await invoke(0)
    assert.equal(resource().fatiguePoints, 0)
    await client.resume('0')
    await advance(50)
    await client.pause('0')
    await job()
    assert.equal(server.pcMotionOwner.sourcePose().knockdown?.animation, 'FallDown')
    if (process.env.OPENARCANUM_PC_CARE_PRONE === '1') {
      await client.resume('0')
      for (let n = 0; n < 14; n++) await advance()
      await client.pause('0')
      await job()
      assert.equal(image().pcAid.prone, true)
    }
    const beforeBody = unchangedBody(),
      timer = structuredClone(timers())
    assert.equal(timer.length, 1)
    assert.equal(timer[0].dueMs, 80000)
    await invoke(1)
    assert.equal(resource().fatiguePoints, -5)
    assert.equal(resource().life, 'unconscious')
    assert.equal(unchangedBody(), beforeBody)
    assert.deepEqual(timers(), timer)
    await invoke(2)
    assert.equal(resource().hitPoints, 27)
    assert.equal(resource().fatiguePoints, -5)
    assert.equal(unchangedBody(), beforeBody)
    await invoke(3)
    assert.equal(resource().hitPoints, 28)
    assert.equal(resource().life, 'unconscious')
    if (process.env.OPENARCANUM_PC_CARE_RESTORE === '1') {
      const saved = server.createCheckpoint(),
        before = sections(saved)
      assert.equal(saved.resources.actors.find((r: any) => r.id === '0').fatigueDamage, 35)
      assert.throws(
        () => server.resources.prepareRestore(saved.resources, saved.resources.clockMs),
        /source PC damage snapshot/,
      )
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), before)
      assert.equal(resource().fatiguePoints, -5)
      assert.equal(api.hasAuthorityResourceOriginalPcUnconscious(server.resources, player), true)
      report.negativeFatigueRestoreSections = 54
      await job()
    }
    await invoke(4)
    assert.equal(resource().fatiguePoints, -3)
    assert.equal(unchangedBody(), beforeBody)
    assert.deepEqual(timers(), timer)
    await invoke(5)
    assert.equal(resource().fatiguePoints, 0)
    assert.equal(resource().life, 'unconscious')
    assert.equal(unchangedBody(), beforeBody)
    await invoke(7)
    assert.equal(resource().fatiguePoints, 0)
    assert.equal(unchangedBody(), beforeBody)
    assert.deepEqual(timers(), timer)
    const before = audit(),
      tx = prepare(6)
    tx.commit()
    assert.equal(resource().fatiguePoints, 1)
    tx.preflightRollback()
    tx.rollback()
    assert.deepEqual(audit(), before)
    await job()
    report.healUndoOwners = 7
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
          assert.equal(resource().life, 'conscious')
          injected = true
          throw Error('owned care apply fault')
        },
        preflightRollback: () => work.preflightRollback(),
        rollback: () => work.rollback(),
        publish: () => work.publish(),
        discard: () => work.discard(),
      })
    }
    let failed: any
    try {
      failed = prepare(6)
    } finally {
      engine.host.prepareFinalizedWorld = original
    }
    assert.throws(() => failed.commit(), /owned care apply fault/)
    assert.equal(injected, true)
    failed.rollback()
    assert.deepEqual(audit(), before)
    await job()
    report.healFaultOwners = 7
    await invoke(6)
    assert.equal(resource().fatiguePoints, 1)
    assert.equal(resource().life, 'conscious')
    assert.equal(api.hasAuthorityResourceOriginalPcUnconscious(server.resources, player), false)
    assert.deepEqual(timers(), timer)
    await client.resume('0')
    await advance(50)
    await client.pause('0')
    await job()
    assert.equal(server.pcMotionOwner.sourcePose().knockdown?.animation, 'GetUp')
    // A second knockout must interrupt GetUp through the original fatigue tail.
    await invoke(8)
    assert.equal(resource().fatiguePoints, 0)
    assert.equal(resource().life, 'unconscious')
    await client.resume('0')
    await advance(50)
    await client.pause('0')
    await job()
    assert.equal(server.pcMotionOwner.sourcePose().knockdown?.animation, 'FallDown')
    await invoke(6)
    assert.equal(resource().fatiguePoints, 1)
    await client.resume('0')
    await advance(50)
    await client.pause('0')
    await job()
    assert.equal(server.pcMotionOwner.sourcePose().knockdown?.animation, 'GetUp')
    assert.deepEqual(timers(), timer)
    assert.deepEqual(pose(), start)
    report.repeatKnockoutHealed = true
    const saved = server.createCheckpoint(),
      snapshot = sections(saved)
    assert.equal(Object.keys(snapshot).length, 55)
    await advance()
    assert.deepEqual(sections(server.createCheckpoint()), snapshot)
    report.pauseSections = 55
    fs.writeFileSync(process.env.OPENARCANUM_PC_CARE_NEXT!, JSON.stringify(saved) + '\n', { flag: 'wx' })
    report.outputSha256 = crypto
      .createHash('sha256')
      .update(fs.readFileSync(process.env.OPENARCANUM_PC_CARE_NEXT!))
      .digest('hex')
    report.endClockMs = engine.snapshot().clockMs
    report.finalHp = resource().hitPoints
    report.finalFatigue = resource().fatiguePoints
    report.completed = true
    assert.deepEqual(report.diagnostics, [])
  } catch (e) {
    report.error = { message: String(e), stack: (e as Error).stack }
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
    } finally {
      if (process.env.OPENARCANUM_PC_CARE_REPORT)
        fs.writeFileSync(process.env.OPENARCANUM_PC_CARE_REPORT, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
    }
  }
})
