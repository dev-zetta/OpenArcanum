// SPDX-License-Identifier: GPL-3.0-or-later
// Actual event8 remains due at80000. Authored damage at78000 must leave a
// running FallDown62 for the original recovery GetUp request to interrupt.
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
test('original fatigue recovery retains actual FallDown or prone provenance', {
  skip: process.env.OPENARCANUM_PC_EARLY_RECOVERY !== '1',
  timeout: 270000,
}, async t => {
  const report: any = { completed: false, diagnostics: [], frames: [] }
  let server: any, client: any
  try {
    const wall = performance.now()
    t.mock.method(performance, 'now', () => wall)
    const error = console.error.bind(console)
    t.mock.method(console, 'error', (...args: unknown[]) => {
      report.diagnostics.push(args.map(String).join(' '))
      error(...args)
    })
    const api = require(path.resolve(process.env.OPENARCANUM_PC_EARLY_RECOVERY_API!))
    server = api.createAuthorityServer({
      dataPath: path.resolve('local-data/worlds/arcanum-native-timed-fx-2026-11-14-v7'),
      scriptManifestPath: path.resolve(process.env.OPENARCANUM_PC_EARLY_RECOVERY_MANIFEST!),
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
      resource = () => api.readAuthorityResourceActor(server.resources, player),
      current = () => server.createCheckpoint(),
      pose = () => [player.base.location.x, player.base.location.y],
      due = () =>
        engine
          .snapshot()
          .scheduled.filter((row: any) => row.event?.kind === 'original-fatigue' && row.event.holderId === '0'),
      invoke = (entryLine: number) => {
        const tx = engine.prepare({
          scriptId: 'owned:early-recovery',
          entryLine,
          attachmentPoint: 1,
          triggererId: '0',
          attacheeId: null,
          extraId: null,
          playerId: '0',
        })
        try {
          tx.commit()
        } catch (e) {
          tx.rollback()
          throw e
        }
        tx.flushEffects()
        assert.deepEqual(tx.publicationErrors, [])
      },
      advance = async () => {
        await server.advanceSimulationAsync(server.scriptTickAt + 250)
        await job()
        server.assertHealthyWorld()
      }
    invoke(0)
    assert.equal(resource().fatiguePoints, 29)
    assert.equal(due().length, 1)
    assert.equal(due()[0].dueMs, 80000)
    const timer = structuredClone(due()[0]),
      start = pose(),
      prone = process.env.OPENARCANUM_PC_EARLY_RECOVERY_PRONE === '1',
      damageAt = prone ? 40000 : 78000
    await client.resume('0')
    for (let n = 0; n < damageAt / 2000; n++) {
      await advance()
      assert.deepEqual(pose(), start)
      assert.equal(resource().fatiguePoints, 29)
      assert.deepEqual(due()[0], timer)
      if (n % 8 === 0) console.info('PC_EARLY_FRAME ' + JSON.stringify({ n, clockMs: engine.snapshot().clockMs }))
      report.frames.push(engine.snapshot().clockMs)
    }
    assert.equal(engine.snapshot().clockMs, damageAt)
    await client.pause('0')
    await job()
    invoke(1)
    assert.equal(resource().life, 'unconscious')
    assert.equal(resource().fatiguePoints, 0)
    assert.deepEqual(due()[0], timer)
    report.recoveryTimerUnchanged = true
    await client.resume('0')
    // The new constructor's first event is due after the old native clock.
    // Use a real50ms production frame, still before the existing recovery timer.
    await server.advanceSimulationAsync(server.scriptTickAt + 50)
    await job()
    server.assertHealthyWorld()
    assert.equal(engine.snapshot().clockMs, damageAt + 400)
    assert.deepEqual(due()[0], timer)
    assert.equal(server.pcMotionOwner.sourcePose().knockdown?.frame, 0)
    if (prone)
      for (let n = 0; n < 19; n++) {
        await advance()
        assert.equal(resource().life, 'unconscious')
        assert.deepEqual(due()[0], timer)
        assert.deepEqual(pose(), start)
      }
    await client.pause('0')
    await job()
    const body = server.pcMotionOwner.sourcePose()
    assert.equal(body.knockdown?.animation, 'FallDown')
    if (!prone) assert.equal(body.knockdown.frame, 0)
    assert.deepEqual(body.screenOffset, [0, 0])
    assert.deepEqual(pose(), start)
    const saved = current(),
      native = saved.originalNativeCombat.image,
      row = native.pcAttacks.find((row: any) => row.cell.lane === 'knockdown')
    assert.equal(native.pcAid.prone, prone)
    if (!prone) {
      assert.equal(row.initialData.goalType, 62)
      assert.equal(row.state.frames[0].goal, 62)
      assert.ok(row.state.flags & 0x10)
    } else {
      assert.equal(native.pcAttacks.length, 0)
      assert.equal(body.knockdown.frame, 10)
    }
    assert.equal(saved.scripts.engine.clockMs, 78400)
    const hashes = sections(saved)
    assert.equal(Object.keys(hashes).length, 55)
    await advance()
    assert.deepEqual(sections(current()), hashes)
    report.pauseSections = 55
    fs.writeFileSync(process.env.OPENARCANUM_PC_EARLY_RECOVERY_NEXT!, JSON.stringify(saved) + '\n', { flag: 'wx' })
    report.outputSha256 = crypto
      .createHash('sha256')
      .update(fs.readFileSync(process.env.OPENARCANUM_PC_EARLY_RECOVERY_NEXT!))
      .digest('hex')
    report.clockMs = 78400
    report.pose = start
    report.prone = prone
    report.fallDown = {
      cell: prone ? native.pcAid.knockdown : row.cell,
      flags: row?.state.flags ?? null,
      frame: body.knockdown.frame,
    }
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
      if (process.env.OPENARCANUM_PC_EARLY_RECOVERY_REPORT)
        fs.writeFileSync(process.env.OPENARCANUM_PC_EARLY_RECOVERY_REPORT, JSON.stringify(report, null, 2) + '\n', {
          flag: 'wx',
        })
    }
  }
})
