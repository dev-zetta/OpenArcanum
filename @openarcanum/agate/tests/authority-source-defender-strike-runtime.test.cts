// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in original-data strike. The fixture supplies a module PC spawn and
// uses the original NPC bytes. The Dodge replay seeds only the normal RNG.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
type AuthorityPresentation = import('../src/shared/written/WrittenPresentationEvent').AuthorityPresentation
type AuthorityMessagePresentation = Extract<AuthorityPresentation, { type: 'message' }>
const option = (key: string) => process.env['OPENARCANUM_DEFENDER_STRIKE_' + key]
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
test('original player strike uses independent defender reads through damage, cancellation and restore', {
  skip: option('ENABLED') !== '1',
  timeout: 270000,
}, async t => {
  const dodgeReplay = option('COUNTERATTACK_DODGE') === '1'
  const report: any = { completed: false, diagnostics: [], trace: [] }
  let server: any, socket: any, observer: any, pending: any
  try {
    const api = require(path.resolve(option('API')!)),
      error = console.error.bind(console)
    let now = performance.now(),
      id = 0
    t.mock.method(performance, 'now', () => now)
    t.mock.method(console, 'error', (...args: any[]) => {
      report.diagnostics.push(args.map(String).join(' '))
      error(...args)
    })
    server = api.createAuthorityServer({
      dataPath: path.resolve(option('DATA')!),
      checkpointPath: path.resolve(option('INPUT') ?? option('SAVE')!),
      mapId: 'Arcanum1-024-fixed',
      port: 0,
      tickMs: 1000,
      allowPause: true,
      soundDirectory: path.resolve('local-data/sound-schemes-v2'),
      pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
      nativeCombat: {
        profile: 'declared-source-native-combat-v1',
        actorId: 'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json',
      },
    })
    const connection = await server.start()
    clearInterval(server.timer)
    server.timer = null
    await server.setPausedAsync({ id: 1, type: 'pause' })
    await job()
    const world = server.sourceSpellWorld,
      pc = server.player,
      engine = server.scripts.engine,
      target = [...server.world.entityManager.entities.values()].find(
        (e: any) =>
          e.sourcePath === 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json',
      ) as any,
      vitals = () => api.readAuthorityResourceActor(server.resources, target),
      rows = () => api.readAuthorityOriginalSourcePcAttackRequest(world, pc),
      advance = async (ms = 250) => {
        now = Math.max(now, server.scriptTickAt) + ms
        await server.advanceSimulationAsync(now)
        await job()
        server.assertHealthyWorld()
      },
      commit = (tx: any) => {
        pending = tx
        tx.commit()
        pending = null
        tx.flushEffects()
        assert.deepEqual(tx.publicationErrors, [])
      }
    assert.ok(target)
    if (option('INITIAL_INPUT')) {
      const saved = JSON.parse(fs.readFileSync(option('INITIAL_INPUT')!, 'utf8'))
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), sections(saved))
      report.initialRestored = true
    }
    if (option('INITIAL_SAVE'))
      fs.writeFileSync(option('INITIAL_SAVE')!, JSON.stringify(server.createCheckpoint()) + '\n')
    report.initial = {
      player: [pc.base.location.x, pc.base.location.y],
      target: [target.base.location.x, target.base.location.y],
      vitals: vitals(),
      xp: server.progression.checkpointState().experiencePoints,
      fate: world.sourcePcFateState(pc),
    }
    assert.equal(
      Math.max(
        Math.abs(pc.base.location.x - target.base.location.x),
        Math.abs(pc.base.location.y - target.base.location.y),
      ),
      2,
    )
    if (!option('INPUT')) {
      commit(
        engine.prepare({
          scriptId: 'owned:defender-strike-reward',
          entryLine: 0,
          attachmentPoint: 1,
          triggererId: '0',
          attacheeId: null,
          extraId: null,
          playerId: '0',
        }),
      )
      await job()
      commit(
        engine.prepareDraft(
          (draft: any) => {
            const result = api.performAuthorityOriginalSourceFateCommand(world, pc, 2, 'select', draft)
            assert.equal(result.nativeReturn, 1)
          },
          { scriptId: 'engine:owned-fate-selection', line: 0 },
        ),
      )
      await job()
    }
    socket = io(connection.url, {
      auth: { version: api.AUTHORITY_PROTOCOL_VERSION, token: connection.ownerToken },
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
    const checkKnockdown = (saved: any) => {
      const row = saved.originalNativeCombat?.image.npcKnockdown
      report.npcKnockdownSaved = !!row
      if (option('EXPECT_KNOCKDOWN') === '1') {
        assert.ok(row)
        assert.equal(row.state.actorId, target.sourcePath)
        assert.equal(row.cell.subject, target.sourcePath)
        assert.equal(row.cell.lane, 'knockdown')
        assert.ok(
          saved.originalNativeCombat.image.scheduler.cells.some(
            (c: any) =>
              c.slot === row.cell.slot &&
              c.generation === row.cell.generation &&
              c.allocationSerial === row.cell.allocationSerial &&
              c.subject === target.sourcePath &&
              c.lane === 'knockdown',
          ),
        )
        for (const [key, value] of [
          ['subject', pc.sourcePath],
          ['generation', row.cell.generation + 1],
          ['allocationSerial', row.cell.allocationSerial + 1],
        ] as const) {
          const before = row.cell[key]
          try {
            row.cell[key] = value
            assert.throws(() => server.validateCheckpoint(saved))
          } finally {
            row.cell[key] = before
          }
        }
        report.foreignKnockdownCellsRejected = 3
      }
    }
    const command = async (type: string, fields: any = {}) => {
        const result = await socket.timeout(120000).emitWithAck('authority:command', {
          version: api.AUTHORITY_PROTOCOL_VERSION,
          id: id++,
          actorId: '0',
          type,
          mapEpoch: server.mapEpoch,
          ...fields,
        })
        assert.equal(result.ok, true, JSON.stringify({ result, checkpointFailure: server.checkpointFailure }))
        await job()
        return result
      },
      action = (type: string, fields: any = {}) =>
        command(type, { ...fields, expectedRevision: server.revision, scriptEpoch: server.scriptEpoch }),
      combat = async () => (await command('combat')).result
    if (dodgeReplay) {
      assert.ok(option('INPUT'), 'Dodge uses an original checkpoint with a queued counterattack')
      const ownerDodge: { packet: AuthorityMessagePresentation; snapshotRevision: number }[] = [],
        observerDodge: AuthorityMessagePresentation[] = []
      const isDodge = (packet: AuthorityPresentation): packet is AuthorityMessagePresentation =>
        packet.type === 'message' && packet.text.startsWith('You dodged an attack from ')
      let snapshotRevision = joined.snapshot.revision
      socket.on('authority:snapshot', (snapshot: { revision: number }) => {
        snapshotRevision = snapshot.revision
      })
      socket.on('authority:presentation', (packet: AuthorityPresentation) => {
        if (isDodge(packet)) ownerDodge.push({ packet, snapshotRevision })
      })
      observer = io(connection.url, {
        auth: { version: api.AUTHORITY_PROTOCOL_VERSION, token: connection.observerToken },
        autoConnect: false,
        reconnection: false,
        transports: ['websocket'],
        timeout: 5000,
      })
      observer.on('authority:presentation', (packet: AuthorityPresentation) => {
        if (isDodge(packet)) observerDodge.push(packet)
      })
      observer.connect()
      const observerJoined = await observer
        .timeout(12000)
        .emitWithAck('authority:join', { version: api.AUTHORITY_PROTOCOL_VERSION })
      assert.equal(observerJoined.role, 'observer')
      await command('load')
      await command('resume')
      await command('buy-attribute', { statId: 'dexterity', expectedRevision: server.revision })
      await command('buy-skill', { skillId: 'dodge', expectedRevision: server.revision })
      const purchase = await command('buy-skill', { skillId: 'dodge', expectedRevision: server.revision })
      const dodge = purchase.result.character.skills.rows.find((row: any) => row.id === 'dodge')
      assert.deepEqual({ points: dodge.points, value: dodge.value }, { points: 2, value: 8 })
      const native = api.readAuthorityServerNativeCombatOwners(server, world).native
      const counterattack = () =>
        world.sourceAttackExecutionView(native).npcAttacks.find((row: any) => row.cell.subject === target.sourcePath)
      const pcVitals = () => api.readAuthorityResourceActor(server.resources, pc)
      const before = pcVitals()
      assert.ok(counterattack(), 'the checkpoint retains the NPC counterattack that its AI registered')
      let seeded = false,
        finished = false
      report.counterattackFrames = []
      for (let n = 0; n < 180; n++) {
        const row = counterattack()
        if (!row) {
          finished = true
          break
        }
        const word = world.peekActorAnimationAid(target) >>> 0
        const frame = (word >>> 14) & 31,
          animation = (word >>> 6) & 31
        const state = { animation, frame, goal: row.state.frames.at(-1)?.goal, row: row.state.currentState }
        if (JSON.stringify(report.counterattackFrames.at(-1)) !== JSON.stringify(state))
          report.counterattackFrames.push(state)
        if (!seeded && [20, 21].includes(animation) && frame === 5) {
          commit(
            engine.prepareDraft(
              (draft: import('../src/shared/scripting/ScriptApi').ScriptTransactionDraft) =>
                draft.seedOriginalRandom(399814),
              { scriptId: 'engine:counterattack-dodge-replay', line: 0 },
            ),
          )
          seeded = true
        }
        await advance(15)
      }
      assert.equal(seeded, true, 'seed applied after the counterattack wind-up')
      assert.equal(finished, true, 'counterattack retired normally')
      assert.deepEqual(pcVitals(), before)
      // A same-connection acknowledgement drains all earlier presentation events.
      await combat()
      await observer.timeout(12000).emitWithAck('authority:join', { version: api.AUTHORITY_PROTOCOL_VERSION })
      assert.equal(ownerDodge.length, 1)
      const { packet, snapshotRevision: committedRevision } = ownerDodge[0]!
      assert.equal(packet.targetId, pc.id)
      assert.equal(packet.epoch, server.scriptEpoch)
      assert.equal(packet.revision, committedRevision)
      assert.deepEqual(observerDodge, [])
      report.counterattackDodge = { before, after: pcVitals(), owner: ownerDodge, observer: observerDodge, finished }
      await command('pause')
      const after = server.createCheckpoint()
      server.applyCheckpoint(server.validateCheckpoint(after))
      server.publish()
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), sections(after))
      await combat()
      await observer.timeout(12000).emitWithAck('authority:join', { version: api.AUTHORITY_PROTOCOL_VERSION })
      assert.equal(ownerDodge.length, 1)
      assert.deepEqual(observerDodge, [])
      report.restored = true
      server.assertHealthyWorld()
      assert.deepEqual(report.diagnostics, [])
      report.completed = true
      return
    }
    if (option('INPUT')) {
      const saved = JSON.parse(fs.readFileSync(option('INPUT')!, 'utf8'))
      checkKnockdown(saved)
      await command('load')
      assert.deepEqual(sections(server.createCheckpoint()), sections(saved))
      report.checkpointSections = Object.keys(sections(saved)).length
      report.freshRestored = true
      report.after = {
        vitals: vitals(),
        xp: server.progression.checkpointState().experiencePoints,
        fate: world.sourcePcFateState(pc),
      }
      await command('resume')
      await advance()
      await command('pause')
      server.assertHealthyWorld()
      assert.deepEqual(report.diagnostics, [])
      report.continued = true
      report.completed = true
      return
    }
    await command('resume')
    await action('combat-mode', { enabled: true })
    await action('attack', { targetId: target.id })
    for (let n = 0; n < 120; n++) {
      if (option('QUEUE_TURN_BEFORE_RELEASE') === '1' && !report.queuedTurnBeforeRelease) {
        const current = api.readAuthorityOriginalCurrentAid(world.sourceAttackCurrentAidOwner(), pc),
          animation = (current >>> 6) & 31,
          frame = (current >>> 14) & 31
        if ([20, 21].includes(animation) && frame >= 4 && frame < 6) {
          const direction = (((world.peekActorAnimationAid(target) >>> 11) & 7) + 4) & 7
          commit(
            engine.prepareDraft(
              (draft: any) => {
                const result = world.requestActorAnimationTurn(target.sourcePath, direction, draft)
                assert.equal(result.registered, true)
                assert.equal(result.scheduled, true)
              },
              { scriptId: 'engine:owned-pre-impact-turn', line: 0 },
            ),
          )
          await job()
          report.queuedTurnBeforeRelease = true
        }
      }
      await advance()
      const word = api.readAuthorityOriginalCurrentAid(world.sourceAttackCurrentAidOwner(), pc),
        goals = rows()[0]?.state.frames.map((f: any) => f.goal) ?? [],
        pose = world.pcMotion.sourcePose()
      const row = {
        n,
        player: [pc.base.location.x, pc.base.location.y],
        word,
        goals,
        hp: vitals().hitPoints,
        ft: vitals().fatiguePoints,
      }
      report.trace.push(row)
      if (goals.includes(61)) report.approached = true
      if (goals.includes(19)) report.reachedStrike = true
      if ([20, 21].includes((word >>> 6) & 31)) report.animatedStrike = true
      if (vitals().hitPoints < report.initial.vitals.hitPoints) {
        report.hit = true
        break
      }
    }
    assert.equal(report.reachedStrike, true)
    assert.equal(report.animatedStrike, true)
    assert.equal(report.hit, true)
    for (let n = 0; n < 60 && rows().length; n++) {
      const view = await combat()
      if (view.canCancel) {
        await action('cancel-attack')
        break
      }
      await advance()
    }
    assert.equal(rows().length, 0)
    await command('pause')
    assert.deepEqual(world.pcMotion.sourcePose().screenOffset, [0, 0])
    await command('save')
    const saved = JSON.parse(fs.readFileSync(option('SAVE')!, 'utf8')),
      before = sections(saved)
    checkKnockdown(saved)
    report.after = {
      vitals: vitals(),
      xp: server.progression.checkpointState().experiencePoints,
      fate: world.sourcePcFateState(pc),
    }
    assert.ok(report.after.xp > report.initial.xp)
    assert.ok(report.after.vitals.hitPoints < report.initial.vitals.hitPoints)
    await command('load')
    assert.deepEqual(sections(server.createCheckpoint()), before)
    report.checkpointSections = Object.keys(before).length
    report.restored = true
    report.checkpointSha256 = crypto
      .createHash('sha256')
      .update(fs.readFileSync(option('SAVE')!))
      .digest('hex')
    server.assertHealthyWorld()
    assert.deepEqual(report.diagnostics, [])
    report.completed = true
  } catch (failure) {
    const describe = (e: any, depth = 0): any =>
      depth > 6
        ? { truncated: true }
        : {
            message: String(e?.message ?? e),
            stack: typeof e?.stack === 'string' ? e.stack.slice(0, 6000) : null,
            ...(e?.cause ? { cause: describe(e.cause, depth + 1) } : {}),
            ...(Array.isArray(e?.errors)
              ? { errors: e.errors.slice(0, 8).map((v: any) => describe(v, depth + 1)) }
              : {}),
          }
    report.failure = describe(failure)
    if (server?.worldFault) report.worldFault = describe(server.worldFault)
    throw failure
  } finally {
    try {
      pending?.rollback()
      socket?.disconnect()
      observer?.disconnect()
      if (server) {
        await server.stop()
        assert.equal(server.world.entityManager.entities.size, 0)
        assert.equal(server.assetLoader.archives.length, 0)
        report.stopped = true
      }
    } catch (failure) {
      report.shutdownFailure = String(failure)
      if (!report.failure) throw failure
    } finally {
      if (option('REPORT')) fs.writeFileSync(option('REPORT')!, JSON.stringify(report, null, 2) + '\n')
    }
  }
})
