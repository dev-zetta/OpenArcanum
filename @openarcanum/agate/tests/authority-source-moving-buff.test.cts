// SPDX-License-Identifier: GPL-3.0-or-later
// Full original type5 duration; long native movement is split only by genuine
// checkpoints. Retail assets, timers and heartbeat order are never rewritten.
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
test('public Invigorator keeps its full type5 lifetime through continuous native movement and fresh restores', {
  skip: process.env.OPENARCANUM_MOVING_BUFF !== '1',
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
    const api = require(path.resolve(process.env.OPENARCANUM_MOVING_BUFF_API!))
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
    const world = server.sourceSpellWorld,
      engine = server.scripts.engine,
      player = server.player,
      pose = () => [player.base.location.x, player.base.location.y],
      a = pose(),
      b = [a[0] + 3, a[1] + 3],
      rows = () => api.readAuthorityOriginalSourcePcMoveStatus(world, player),
      current = () => server.createCheckpoint(),
      effects = () => server.resources.readOriginalEffects(player).filter((r: any) => r.id === 318).length,
      resource = () => api.readAuthorityResourceActor(server.resources, player),
      lanes = () =>
        server.eyeCandyPool
          .currentWordLanes()
          .filter((r: any) => r.actorId === '0' && r.nativeSpell?.definitionId === 1136),
      advance = async (ms: number) => {
        await server.advanceSimulationAsync(server.scriptTickAt + ms)
        await job()
        server.assertHealthyWorld()
      },
      publish = (tx: any) => {
        tx.commit()
        tx.flushEffects()
        assert.deepEqual(tx.publicationErrors, [])
        server.publish()
      }
    const input = process.env.OPENARCANUM_MOVING_BUFF_INPUT,
      limit = Number(process.env.OPENARCANUM_MOVING_BUFF_FRAMES ?? 8),
      step = Number(process.env.OPENARCANUM_MOVING_BUFF_STEP ?? 125)
    assert.ok(Number.isInteger(limit) && limit > 0 && limit <= 32, 'bounded segment')
    assert.ok(Number.isInteger(step) && step > 0 && step <= 250, 'supported frame cadence')
    report.stepMs = step
    report.anchors = [a, b]
    if (input) {
      const saved = JSON.parse(fs.readFileSync(input, 'utf8'))
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(sections(current()), sections(saved))
      await job()
      report.freshRestoreSections = 54
      report.inputSha256 = crypto.createHash('sha256').update(fs.readFileSync(input)).digest('hex')
      assert.equal(rows().length, 1, 'the same native movement must survive the saved segment')
    } else {
      const base = resource()
      report.base = { maxHitPoints: base.maxHitPoints, maxFatigue: base.maxFatigue }
      let itemId = ''
      publish(
        engine.prepareDraft((draft: any) => {
          itemId = server.itemBirths.create(10114, 'Arcanum1-024-fixed', pose(), draft)
        }),
      )
      await job()
      await client.resume('0')
      assert.equal((await client.pickup('0', itemId, server.revision)).ok, true)
      const ack = await client.useItem('0', itemId, '0', server.revision)
      assert.equal(ack.ok, true)
      assert.equal(ack.result.defaultAction, 'run')
      for (let n = 0; server.originalSpellCasting.hasPending(); n++) {
        assert.ok(n < 8)
        await advance(55)
      }
      assert.equal(server.ownership.itemView(itemId).destroyed, true)
      assert.equal(effects(), 25)
      assert.equal(resource().maxHitPoints, base.maxHitPoints + 25)
      report.publicInvigoratorApplied = true
      assert.equal((await client.move('0', b, true)).ok, true)
      assert.equal(server.movement, null)
      await client.pause('0')
      await job()
    }
    const initial = current(),
      run = initial.originalSpellRuns.runs.find(
        (r: any) => initial.originalSpellRuns.pool.cells[r.slot]?.definitionId === 189,
      )
    const facts = process.env.OPENARCANUM_MOVING_BUFF_FACTS
      ? JSON.parse(fs.readFileSync(process.env.OPENARCANUM_MOVING_BUFF_FACTS, 'utf8'))
      : null
    let timer: { dueMs: number }
    if (run) {
      timer = run.lifetime.timers.find((r: any) => r.mode === 1)
      assert.ok(timer, 'actual type5 timer required')
      report.runId = run.slot
      report.startedAtGameMs = run.lifetime.startedAtGameMs
      report.dueMs = timer.dueMs
      assert.equal(timer.dueMs - run.lifetime.startedAtGameMs, 480000)
      assert.equal(effects(), 25)
      if (facts) {
        assert.equal(report.startedAtGameMs, facts.startedAtGameMs)
        assert.equal(report.dueMs, facts.dueMs)
      }
    } else {
      assert.ok(facts?.publicInvigoratorApplied, 'retired continuation needs its original producer facts')
      assert.equal(effects(), 0)
      assert.ok(lanes().length > 0, 'retired continuation must retain its real reverse visuals')
      timer = { dueMs: facts.dueMs }
      report.startedAtGameMs = facts.startedAtGameMs
      report.dueMs = facts.dueMs
      report.expiredBeforeSegment = true
    }
    report.startClockMs = engine.snapshot().clockMs
    report.initialEffects = effects()
    const start = rows()[0],
      key = start.cell.key,
      slot = start.cell.slot,
      generation = start.cell.generation,
      serial = start.cell.allocationSerial
    assert.equal(start.data.goalType, 4)
    report.common = { slot, generation, allocationSerial: serial }
    const distance = (p: number[], q: number[]) => Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]))
    let expired = effects() === 0,
      retargets = 0,
      movingFrames = 0
    await client.resume('0')
    for (let n = 0; n < limit; n++) {
      const before = rows()[0]
      assert.ok(before, 'movement must not silently stop during the buff')
      const target = [before.state.frames[0].targetTile.high, before.state.frames[0].targetTile.low]
      if (distance(pose(), target) <= 1) {
        const next = target[0] === a[0] && target[1] === a[1] ? b : a
        const ack = await client.move('0', next, true)
        assert.equal(ack.ok, true)
        retargets++
      }
      const was = effects()
      await advance(step)
      const after = rows()[0],
        body = server.pcMotionOwner.sourcePose(),
        now = engine.snapshot().clockMs,
        count = effects()
      assert.ok(after, 'native movement must remain active through expiry')
      assert.equal(after.cell.key === key, true)
      assert.equal(after.cell.slot, slot)
      assert.equal(after.cell.generation, generation)
      assert.equal(after.cell.allocationSerial, serial)
      assert.equal(resource().life, 'conscious')
      if (body.animation?.mode === 'run') movingFrames++
      report.frames.push({
        n,
        clockMs: now,
        pose: pose(),
        offset: body.screenOffset,
        mode: body.animation?.mode ?? null,
        effects: count,
        goals: after.state.frames.map((f: any) => f.goal),
        interval: after.state.frameIntervalMs,
      })
      if (was === 25 && count === 0) {
        assert.ok(now >= timer.dueMs)
        assert.equal(body.animation?.mode, 'run', 'expiry must retain the real moving body')
        assert.equal(lanes().length, 2)
        assert.ok(lanes().every((r: any) => r.nativeSpell.playFlags === 1))
        report.expiredWhileMoving = true
        expired = true
      } else assert.equal(count, expired ? 0 : 25)
      if (n % 4 === 0) console.info('MOVING_BUFF_FRAME ' + JSON.stringify(report.frames.at(-1)))
      if (expired && lanes().length === 0) {
        report.reverseCleanedWhileMoving = true
        assert.equal(resource().maxHitPoints, facts?.base.maxHitPoints ?? report.base.maxHitPoints)
        assert.equal(resource().maxFatigue, facts?.base.maxFatigue ?? report.base.maxFatigue)
        break
      }
    }
    await client.pause('0')
    await job()
    const saved = current(),
      hashes = sections(saved)
    await job()
    await advance(125)
    assert.deepEqual(sections(current()), hashes)
    await job()
    report.pauseSections = 54
    assert.equal(rows()[0].cell.key === key, true)
    report.retargets = retargets
    report.movingFrames = movingFrames
    report.endClockMs = engine.snapshot().clockMs
    report.effects = effects()
    report.final = pose()
    report.reverseLanes = lanes().length
    if (process.env.OPENARCANUM_MOVING_BUFF_NEXT) {
      fs.writeFileSync(process.env.OPENARCANUM_MOVING_BUFF_NEXT, JSON.stringify(saved) + '\n', { flag: 'wx' })
      report.outputSha256 = crypto
        .createHash('sha256')
        .update(fs.readFileSync(process.env.OPENARCANUM_MOVING_BUFF_NEXT))
        .digest('hex')
    }
    report.partial = !report.reverseCleanedWhileMoving
    assert.ok(
      report.partial ? process.env.OPENARCANUM_MOVING_BUFF_NEXT : true,
      'continuation requires an actual saved checkpoint',
    )
    assert.deepEqual(report.diagnostics, [])
    report.completed = true
  } catch (e) {
    const describe = (v: any, depth = 0): any =>
      depth > 5 || !(v instanceof Error)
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
    if (server) {
      await server.stop()
      assert.equal(server.world.entityManager.entities.size, 0)
      assert.equal(server.assetLoader.archives.length, 0)
      assert.equal(server.timer, null)
    }
    report.teardown = true
    if (process.env.OPENARCANUM_MOVING_BUFF_REPORT)
      fs.writeFileSync(process.env.OPENARCANUM_MOVING_BUFF_REPORT, JSON.stringify(report, null, 2) + '\n', {
        flag: 'wx',
      })
  }
})
