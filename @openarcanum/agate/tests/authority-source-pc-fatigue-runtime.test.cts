// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in original-data replay. Owned scripts use the public script SDK;
// no actor fields, saved resources, animation counters or clocks are edited.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const option = (key: string) => process.env['OPENARCANUM_SOURCE_PC_FATIGUE_' + key]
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
test('standalone Source PC fatigue owns exhaustion and recovery without a Native combat recipient', {
  skip: option('ENABLED') !== '1',
  timeout: 270000,
}, async t => {
  const report: any = { completed: false, diagnostics: [], frames: [], excludedCompatibilityHeartbeats: [1330, 1338] }
  let server: any, socket: any, pending: any
  try {
    const api = require(path.resolve(option('API')!))
    let now = performance.now(),
      id = 100
    t.mock.method(performance, 'now', () => now)
    const error = console.error.bind(console)
    t.mock.method(console, 'error', (...args: any[]) => {
      report.diagnostics.push(args.map(String).join(' '))
      error(...args)
    })
    server = api.createAuthorityServer({
      dataPath: path.resolve(option('DATA')!),
      mapId: 'Arcanum1-024-fixed',
      port: 0,
      tickMs: 1000,
      allowPause: true,
      soundDirectory: path.resolve('local-data/sound-schemes-v2'),
      pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
    })
    const connection = await server.start()
    clearInterval(server.timer)
    server.timer = null
    await server.setPausedAsync({ id: 1, type: 'pause' })
    await job()
    const pc = server.player,
      world = server.sourceSpellWorld,
      engine = server.scripts.engine,
      resource = (d?: any) => api.readAuthorityResourceActor(server.resources, pc, d),
      moves = () => api.readAuthorityOriginalSourcePcMoveStatus(world, pc),
      cells = () => world.animationSchedulerView().cells.filter((c: any) => c.subject === pc.sourcePath),
      audit = () => sections(server.createCheckpoint()),
      publish = (tx: any) => {
        tx.commit()
        tx.flushEffects()
        assert.deepEqual(tx.publicationErrors, [])
      },
      invoke = (name: string) =>
        engine.prepare({
          scriptId: 'owned:pc-fatigue-' + name,
          entryLine: 0,
          attachmentPoint: 1,
          triggererId: '0',
          attacheeId: null,
          extraId: null,
          playerId: '0',
        })
    assert.equal(server.options.nativeCombat, undefined)
    assert.equal(server.createCheckpoint().originalNativeCombat, null)
    socket = io(connection.url, {
      auth: { token: connection.ownerToken, version: api.AUTHORITY_PROTOCOL_VERSION },
      autoConnect: false,
      reconnection: false,
      forceNew: true,
      transports: ['websocket'],
      timeout: 5000,
    })
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', resolve)
      socket.once('connect_error', reject)
      socket.connect()
    })
    const joined = await socket
      .timeout(12000)
      .emitWithAck('authority:join', { version: api.AUTHORITY_PROTOCOL_VERSION })
    assert.equal(joined.ok, true)
    id = joined.nextCommandId ?? 1
    const command = async (type: string, fields: any = {}) => {
        const reply = await socket.timeout(12000).emitWithAck('authority:command', {
          version: api.AUTHORITY_PROTOCOL_VERSION,
          id: id++,
          actorId: '0',
          type,
          ...fields,
          ...(server.travel ? { mapEpoch: server.mapEpoch } : {}),
        })
        assert.equal(reply.ok, true, JSON.stringify(reply))
        await job()
        return reply
      },
      advance = async (ms = 25) => {
        now = Math.max(now, server.scriptTickAt + ms)
        await server.advanceSimulationAsync(now)
        await job()
        server.assertHealthyWorld()
        assert.equal(api.readAuthorityServerPcPlanningServiceCount(server), 0)
      }
    await command('resume')
    await command('combat-mode', { enabled: true, expectedRevision: server.revision, scriptEpoch: server.scriptEpoch })
    await command('pause')
    const initial = resource().fatiguePoints
    if (option('MODE') !== 'run') {
      const before = audit()
      pending = invoke('exhaust')
      pending.commit()
      assert.equal(resource().life, 'unconscious')
      pending.preflightRollback()
      pending.rollback()
      pending = null
      await job()
      assert.deepEqual(audit(), before)
      report.exhaustionUndo = Object.keys(before).length
      pending = engine.prepareHostDraft((d: any) => {
        d.invoke({
          scriptId: 'owned:pc-fatigue-exhaust',
          entryLine: 0,
          attachmentPoint: 1,
          triggererId: '0',
          attacheeId: null,
          extraId: null,
          playerId: '0',
        })
        d.enlist({
          apply() {
            throw Error('owned standalone fatigue late fault')
          },
          rollback() {},
        })
      })
      assert.throws(() => pending.commit(), /owned standalone fatigue late fault/)
      pending.rollback()
      pending = null
      await job()
      assert.deepEqual(audit(), before)
      report.exhaustionFault = Object.keys(before).length
    }
    if (option('MODE') === 'run') {
      publish(invoke('near-exhaust'))
      assert.equal(resource().fatiguePoints, 1)
      //430FC0 increments at LOCATION normalization, not on every animation
      //update. Normal flags require five crossings before the first debit.
      //A five-crossing location is enough; the actual Source planner owns the
      //route. The legacy grid is only a hint and grants no collision answers.
      const origin = [pc.base.location.x, pc.base.location.y],
        directions = [
          [0, -1],
          [1, 0],
          [-1, 0],
          [0, 1],
          [1, 1],
          [-1, 1],
          [1, -1],
          [-1, -1],
        ],
        direction = directions.find(([dx, dy]) =>
          Array.from({ length: 5 }, (_, i) => [origin[0] + dx! * (i + 1), origin[1] + dy! * (i + 1)]).every(
            ([x, y]) => !server.map.isTileBlocked(x!, y!),
          ),
        ) ?? [0, -1],
        target = [origin[0] + direction[0]! * 5, origin[1] + direction[1]! * 5]
      report.runTarget = target
      console.info('Source fatigue target', JSON.stringify(target))
      await command('resume')
      const ack = await command('move', { target, runRequested: true })
      assert.equal(ack.status, 'accepted')
      assert.equal(moves()[0].data.goalType, 4)
      report.publicRun = true
      for (let i = 0; i < 120 && resource().life === 'conscious' && moves().length; i++) {
        await advance(250)
        const move = moves()[0],
          motion = server.pcMotionOwner.snapshot()
        if (motion.nativeMotion) {
          assert.equal(motion.nativeMotion.word & 1, 1)
          if (((motion.nativeMotion.word >>> 6) & 31) === 6) report.observedRunArt = true
        }
        const frame = {
          frame: i,
          fatigue: resource().fatiguePoints,
          location: [pc.base.location.x, pc.base.location.y],
          flags: move?.state.flags ?? null,
          goals: move?.state.frames.map((f: any) => f.goal) ?? [],
          counters: move?.state.frames.map((f: any) => f.word) ?? [],
        }
        report.frames.push(frame)
        console.info('Source fatigue frame', JSON.stringify(frame))
      }
      assert.equal(report.observedRunArt, true)
      assert.equal(resource().life, 'unconscious', 'actual running counter must exhaust the final point')
      report.runningDebit = true
    } else {
      publish(invoke('exhaust'))
      await command('resume')
    }
    assert.equal(resource().life, 'unconscious')
    assert.equal(resource().fatiguePoints, 0)
    assert.ok(cells().some((c: any) => c.lane === 'knockdown'))
    report.unconscious = true
    const fall = cells().find((c: any) => c.lane === 'knockdown'),
      registry = server.world.entityManager.entities
    for (let i = 0; i < 80 && cells().some((c: any) => c.lane === 'knockdown'); i++) {
      await advance(50)
      const current = cells().find((c: any) => c.lane === 'knockdown')
      if (current)
        assert.deepEqual(
          [current.slot, current.generation, current.allocationSerial],
          [fall.slot, fall.generation, fall.allocationSerial],
        )
    }
    report.registryRenewed = registry !== server.world.entityManager.entities
    assert.equal(
      cells().some((c: any) => c.lane === 'knockdown'),
      false,
    )
    const ground = server.sourceGroundOrder.read(server.liveReferences.handleFor(pc)),
      word = ground.facts.currentArtId
    assert.equal((word >>> 6) & 31, 7)
    assert.equal(api.readAuthorityOriginalPcCombatMode(world, pc).enabled, true)
    assert.equal(moves().length, 0)
    report.fallen = true
    await command('pause')
    const frozen = JSON.stringify(server.pcMotionOwner.sourcePose()),
      clock = engine.snapshot().clockMs
    now += 250
    await server.advanceSimulationAsync(now)
    await job()
    assert.equal(JSON.stringify(server.pcMotionOwner.sourcePose()), frozen)
    assert.equal(engine.snapshot().clockMs, clock)
    report.pause = true
    assert.throws(() => server.createCheckpoint(), /quiescent|standing|checkpoint|knockdown/i)
    server.assertHealthyWorld()
    report.activeSaveRefused = true
    if (option('MODE') === 'timer') {
      const due = engine
        .snapshot()
        .scheduled.find((row: any) => row.event?.kind === 'original-fatigue' && row.event.holderId === '0')
      assert.ok(due)
      report.recoveryDue = due.dueMs
      await command('resume')
      for (let i = 0; i < 400 && resource().life === 'unconscious'; i++) {
        await advance(250)
        if (i % 40 === 0) console.info('Source fatigue recovery clock', engine.snapshot().clockMs)
      }
      assert.equal(resource().life, 'conscious')
      assert.ok(engine.snapshot().clockMs >= due.dueMs)
      report.timerWake = true
    } else {
      publish(invoke('heal'))
      assert.equal(resource().life, 'conscious')
      report.healingWake = true
    }
    assert.ok(resource().fatiguePoints > 0)
    assert.ok(cells().some((c: any) => c.lane === 'knockdown'))
    await command('resume')
    for (let i = 0; i < 80 && cells().some((c: any) => c.lane === 'knockdown'); i++) await advance(50)
    assert.equal(
      cells().some((c: any) => c.lane === 'knockdown'),
      false,
    )
    assert.ok(cells().some((c: any) => c.lane === 'fidget'))
    assert.equal((server.sourceGroundOrder.read(server.liveReferences.handleFor(pc)).facts.currentArtId >>> 6) & 31, 0)
    report.getUp = true
    await command('pause')
    const saved = server.createCheckpoint()
    assert.equal(saved.originalNativeCombat, null)
    if (option('SAVE')) {
      fs.writeFileSync(option('SAVE')!, JSON.stringify(saved) + '\n', { flag: 'wx' })
      report.savedSha256 = crypto
        .createHash('sha256')
        .update(fs.readFileSync(option('SAVE')!))
        .digest('hex')
    }
    server.applyCheckpoint(server.validateCheckpoint(saved))
    await job()
    assert.deepEqual(audit(), sections(saved))
    report.restored = Object.keys(sections(saved)).length
    assert.equal(initial > 1, true)
    assert.deepEqual(report.diagnostics, [])
    report.completed = true
  } catch (e: any) {
    const err = (v: any, depth = 0): any =>
      v && depth < 6
        ? {
            message: String(v.message),
            stack: String(v.stack).slice(0, 1800),
            cause: err(v.cause, depth + 1),
            errors: v.errors?.slice(0, 6).map((x: any) => err(x, depth + 1)),
          }
        : undefined
    report.error = err(e)
    report.worldFault = err(server?.worldFault)
    throw e
  } finally {
    try {
      pending?.rollback()
      socket?.disconnect()
      if (server) {
        await server.stop()
        assert.equal(server.world.entityManager.entities.size, 0)
      }
      report.teardown = true
    } finally {
      if (option('REPORT')) fs.writeFileSync(option('REPORT')!, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
    }
  }
})
