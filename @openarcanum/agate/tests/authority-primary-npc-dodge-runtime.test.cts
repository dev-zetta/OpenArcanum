// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in original-data replay through the primary NPC's real bow release.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const fs: typeof import('node:fs') = require('node:fs')
const path: typeof import('node:path') = require('node:path')
type Draft = import('../src/shared/scripting/ScriptApi').ScriptTransactionDraft
type Prepared = import('../src/shared/scripting/ScriptEngine').PreparedScriptTransaction
type Message = import('../src/shared/written/WrittenPresentationEvent').AuthorityMessagePresentation

const setting = (name: string) => process.env['OPENARCANUM_PRIMARY_NPC_DODGE_' + name]
const job = () => new Promise<void>(resolve => setImmediate(resolve))

test('the primary NPC bow releases a dodged shot and publishes only the committed Dodge', {
  skip: !setting('DATA'),
  timeout: 270000,
}, async () => {
  const api = require(path.resolve(setting('API')!))
  const server = api.createAuthorityServer({
    dataPath: path.resolve(setting('DATA')!),
    mapId: 'Arcanum1-024-fixed',
    port: 0,
    tickMs: 1000,
    allowPause: true,
    soundDirectory: path.resolve('local-data/sound-schemes-v2'),
    pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
    nativeCombat: { profile: 'declared-source-native-combat-v1', actorId: setting('ACTOR')! },
  })
  const report: Record<string, unknown> = {}
  const sockets: ReturnType<typeof io>[] = []
  let pending: Prepared | undefined
  try {
    const session = await server.start()
    clearInterval(server.timer)
    server.timer = null
    await server.setPausedAsync({ id: 1, type: 'pause' })
    const world = server.sourceSpellWorld,
      player = server.player,
      engine = server.scripts.engine
    const native = api.readAuthorityServerNativeCombatOwners(server, world).native
    const vitals = () => api.readAuthorityResourceActor(server.resources, player)
    const view = () => world.sourceAttackExecutionView(native)
    const commit = (work: Prepared) => {
      pending = work
      work.commit()
      work.flushEffects()
      assert.deepEqual(work.publicationErrors, [])
      pending = undefined
    }
    const owner = { messages: [] as Message[], revisions: [] as number[] }
    const observer = { messages: [] as Message[], revisions: [] as number[] }
    for (const [role, token, audience] of [
      ['owner', session.ownerToken, owner],
      ['observer', session.observerToken, observer],
    ] as const) {
      const socket = io(session.url, {
        auth: { version: api.AUTHORITY_PROTOCOL_VERSION, token },
        autoConnect: false,
        reconnection: false,
        transports: ['websocket'],
      })
      sockets.push(socket)
      let revision = -1
      socket.on('authority:snapshot', snapshot => {
        revision = snapshot.revision
      })
      socket.on('authority:presentation', (message: Message) => {
        if (message.type === 'message' && message.text.startsWith('You dodged an attack from ')) {
          audience.messages.push(message)
          audience.revisions.push(revision)
        }
      })
      socket.connect()
      const joined = await socket
        .timeout(10000)
        .emitWithAck('authority:join', { version: api.AUTHORITY_PROTOCOL_VERSION })
      assert.equal(joined.role, role)
      revision = joined.snapshot.revision
    }
    const drain = async () => {
      for (const socket of sockets) {
        await socket.timeout(10000).emitWithAck('authority:join', { version: api.AUTHORITY_PROTOCOL_VERSION })
      }
    }
    assert.equal(
      server.buyAttribute({ id: 2, type: 'buy-attribute', statId: 'dexterity', expectedRevision: server.revision }).ok,
      true,
    )
    assert.equal(
      server.buySkill({ id: 3, type: 'buy-skill', skillId: 'dodge', expectedRevision: server.revision }).ok,
      true,
    )
    assert.equal(
      server.buySkill({ id: 4, type: 'buy-skill', skillId: 'dodge', expectedRevision: server.revision }).ok,
      true,
    )
    commit(
      engine.prepareHostDraft((draft: Draft) => {
        assert.equal(api.setAuthorityOriginalPcCombatMode(world, player, true, draft), true)
      }),
    )
    commit(
      engine.prepareDraft(
        (draft: Draft) => {
          assert.equal(api.requestAuthorityOriginalSourceAttack(world, native, player, 0, draft), 1)
        },
        { scriptId: 'engine:primary-npc-dodge-replay', line: 0 },
      ),
    )
    await job()

    const before = vitals()
    let released = false,
      flightFinished = false,
      seeded = false,
      stoppedRepeating = false
    for (let step = 0; step < 220; step++) {
      const { scheduler, attack } = view()
      if (released && !scheduler.cells.some((cell: { lane: string }) => cell.lane === 'projectile')) {
        flightFinished = true
        break
      }
      if (released && !stoppedRepeating && scheduler.inFlight === null && attack.goal) {
        // Retire the archer's repeating attack while the already released arrow flies.
        commit(
          engine.prepareDraft((draft: Draft) => world.cancelSourceAttack(native, draft), {
            scriptId: 'engine:primary-npc-dodge-replay',
            line: 0,
          }),
        )
        stoppedRepeating = true
        await job()
        continue
      }
      if (
        scheduler.phase === 'pumping' &&
        !scheduler.inFlight &&
        (!scheduler.main[0] || scheduler.main[0].dueNative > scheduler.clockNative)
      ) {
        world.drainAnimationScheduler()
        await job()
        continue
      }
      const state = attack.goal?.state
      const atRelease =
        state?.frames.at(-1)?.goal === 19 && state.currentState === 7 && state.process?.phase === 'callback'
      if (atRelease && !seeded) {
        // The native skill draws use the normal RNG and real actor facts.
        commit(
          engine.prepareDraft((draft: Draft) => draft.seedOriginalRandom(17303), {
            scriptId: 'engine:primary-npc-dodge-replay',
            line: 0,
          }),
        )
        seeded = true
      }
      const elapsed = scheduler.main[0]
        ? Math.min(250, Math.max(5, Math.ceil((scheduler.main[0].dueNative - scheduler.clockNative) / 8)))
        : 5
      let release: any
      const prepare = () =>
        engine.prepareHostDraft((draft: Draft) => {
          if (scheduler.phase === 'idle') api.stageAuthorityOriginalAnimationClock(world, elapsed, false, draft)
          api.stepAuthorityOriginalAnimationEvent(world, draft)
          release = native.releaseReading(world, draft)
        })
      pending = prepare()
      if (!release) {
        commit(pending!)
        await job()
        continue
      }

      assert.equal(released, false, 'only one bow shot in this replay')
      report.release = {
        context: release.context,
        skills: release.skillReadings,
        results: release.skillResultReadings,
        rolls: release.skillRandomReadings,
        ammoConsumed: release.ammoConsumed,
      }
      assert.equal(seeded, true)
      assert.equal(release.ammoConsumed, true)
      assert.equal(release.skillResultReadings.find((entry: { skill: number }) => entry.skill === 1)?.flags & 0x11, 1)
      assert.equal(release.context.flags & 6, 0, 'successful Dodge produces a miss without retargeting')
      assert.equal(release.context.targetId, player.sourcePath)
      assert.equal(release.projectileReadings.length > 0, true, 'the missed bow shot still releases its projectile')

      pending!.commit()
      pending!.preflightRollback()
      pending!.rollback()
      pending = undefined
      server.publish()
      await drain()
      assert.deepEqual(owner.messages, [])
      assert.deepEqual(observer.messages, [])
      assert.deepEqual(vitals(), before)

      commit(prepare())
      server.publish()
      await drain()
      assert.equal(owner.messages.length, 1)
      assert.equal(owner.messages[0]!.targetId, player.id)
      assert.equal(owner.messages[0]!.revision, owner.revisions[0])
      assert.deepEqual(observer.messages, [])
      assert.deepEqual(vitals(), before)
      assert.ok(view().scheduler.cells.some((cell: { lane: string }) => cell.lane === 'projectile'))
      report.feedback = { owner, observer }
      released = true
      await job()
    }
    assert.equal(released, true)
    assert.equal(flightFinished, true)
    assert.deepEqual(vitals(), before)
    server.publish()
    await drain()
    assert.equal(owner.messages.length, 1)
    assert.deepEqual(observer.messages, [])
    report.vitals = { before, after: vitals() }
    report.flightFinished = flightFinished
    server.assertHealthyWorld()
    report.completed = true
  } finally {
    try {
      pending?.rollback()
    } finally {
      for (const socket of sockets) socket.disconnect()
      try {
        await server.stop()
      } finally {
        if (setting('REPORT')) fs.writeFileSync(setting('REPORT')!, JSON.stringify(report, null, 2) + '\n')
      }
    }
  }
})
