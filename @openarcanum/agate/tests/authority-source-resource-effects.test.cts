// SPDX-License-Identifier: GPL-3.0-or-later
// One named genuine Source scenario per fresh bounded process. Retail is private.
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
const failure = (e: unknown, depth = 0): unknown => {
  if (!(e instanceof Error)) return String(e)
  const details = Object.fromEntries(
    ['npcImpactWitnesses', 'npcReactions', 'npcThreatReaction', 'npcAttackRelease', 'projectileFlight'].flatMap(key => {
      const row = Object.getOwnPropertyDescriptor(e, key)
      return row && Object.hasOwn(row, 'value') ? [[key, row.value]] : []
    }),
  )
  const errors = e instanceof AggregateError && Array.isArray(e.errors) ? e.errors : undefined
  return {
    message: e.message.slice(0, 5000),
    stack: e.stack?.slice(0, 8000),
    ...details,
    ...(e.cause && depth < 8 ? { cause: failure(e.cause, depth + 1) } : {}),
    ...(errors && depth < 8 ? { errors: errors.slice(0, 3).map(item => failure(item, depth + 1)) } : {}),
  }
}
const NPC = 'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json'
for (const scenario of ['pc', 'npc', 'restore-pc', 'restore-npc', 'idle-pc', 'idle-npc', 'death-pc', 'death-npc'])
  test('Source resource effects ' + scenario, {
    skip: process.env.OPENARCANUM_SOURCE_RESOURCE_EFFECTS !== '1',
    timeout: 270000,
  }, async t => {
    const report: any = {
        completed: false,
        scenario,
        scope:
          'Genuine Source PC and declared native NPC; owned script exercises original318 mutations, actual held-weight/speed owners, recovery queues and checkpoints. This is not Invigorator189 Use, its duration/NoStack/FX or Wine parity.',
      },
      diagnostics: string[] = []
    let server: any, client: any, release: (() => void) | undefined
    const phase = (name: string) => {
      report.phase = name
      const cpu = process.cpuUsage()
      console.log(
        JSON.stringify({
          phase: name,
          heapMiB: Math.round(process.memoryUsage().heapUsed / 1048576),
          cpuSeconds: Math.round((cpu.user + cpu.system) / 1000000),
        }),
      )
    }
    try {
      const wall = performance.now()
      t.mock.method(performance, 'now', () => wall)
      const api = require(path.resolve(process.env.OPENARCANUM_SOURCE_RESOURCE_EFFECTS_API!)),
        input = process.env.OPENARCANUM_SOURCE_RESOURCE_EFFECTS_CHECKPOINT
      assert.ok(!input || scenario.startsWith('restore-') || scenario === 'death-npc')
      server = api.createAuthorityServer({
        dataPath: path.resolve(process.env.OPENARCANUM_SOURCE_RESOURCE_EFFECTS_DATA!),
        scriptManifestPath: path.resolve(process.env.OPENARCANUM_SOURCE_RESOURCE_EFFECTS_SCRIPTS!),
        mapId: 'Arcanum1-024-fixed',
        port: 0,
        tickMs: 1000,
        soundDirectory: path.resolve('local-data/sound-schemes-v2'),
        pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
        nativeCombat: { profile: 'declared-source-native-combat-v1', actorId: NPC },
      })
      const session = await server.start()
      clearInterval(server.timer)
      server.timer = null
      client = new api.AuthorityClient(
        { url: session.url, token: session.ownerToken, protocolVersion: api.AUTHORITY_PROTOCOL_VERSION },
        {
          onSnapshot() {},
          onError(e: unknown) {
            diagnostics.push(String(e))
          },
        },
      )
      await client.start()
      assert.equal((await client.pause('0')).ok, true)
      await job()
      phase('world-ready')
      const pc = scenario === 'pc' || scenario.endsWith('-pc')
      let actor = pc ? server.player : api.readAuthorityServerNativeCombatOwners(server, server.sourceSpellWorld).actor,
        npcDeathOwner: any
      if (scenario === 'death-npc') {
        const recipients: any[] = []
        for (const entity of server.world.entityManager.entities.values())
          if (entity.base.type === 'Npc' && server.resources.has(entity.sourcePath)) {
            try {
              recipients.push({
                actor: entity,
                owner: api.readAuthorityNativeNpcDamageCoordinator(server, server.sourceSpellWorld, entity),
              })
            } catch {}
          }
        assert.equal(recipients.length, 1)
        actor = recipients[0].actor
        npcDeathOwner = recipients[0].owner
      }
      report.actorId = actor.sourcePath
      const id = pc ? '0' : actor.sourcePath,
        engine = server.scripts.engine,
        owned = 'owned:resource-effect-lifecycle',
        resolve = engine.resolver.resolve,
        definition = api.defineScript({
          id: owned,
          name: 'Owned original resource effect lifecycle',
          realm: 'server',
          entryPoints: {
            0: (ctx: any) => {
              if (!ctx.attachment.id.endsWith('#12'))
                for (let i = 0; i < 25; i++) ctx.game.addEffect(ctx.triggerer, 318, 6)
              return api.flow.runDefault()
            },
            1: (ctx: any) => {
              for (let i = 0; i < 25; i++) ctx.game.removeEffect(ctx.triggerer, 318)
              return api.flow.runDefault()
            },
            2: (ctx: any) => {
              ctx.game.addEffect(ctx.triggerer, 318, 6)
              return api.flow.runDefault()
            },
            3: (ctx: any) => {
              ctx.game.removeEffect(ctx.triggerer, 318)
              return api.flow.runDefault()
            },
            4: (ctx: any) => {
              ctx.game.addEffect(ctx.triggerer, 318, 6)
              throw Error('owned late resource effect fault')
            },
            5: (ctx: any) => {
              ctx.game.healHp(ctx.triggerer, 25)
              return api.flow.runDefault()
            },
            6: (ctx: any) => {
              ctx.game.damage(ctx.triggerer, 1000, 3)
              return api.flow.runDefault()
            },
          },
        })
      engine.resolver.resolve = function (key: string, ...args: any[]) {
        return key === owned ? definition : resolve.call(this, key, ...args)
      }
      release = () => {
        engine.resolver.resolve = resolve
      }
      const read = () => api.readAuthorityResourceActor(server.resources, actor),
        raw = () => server.resources.snapshot().actors.find((r: any) => r.id === id),
        count = () => server.resources.readOriginalEffects(actor).filter((r: any) => r.id === 318).length,
        current = () => server.createCheckpoint(),
        commit = (tx: any) => {
          tx.commit()
          tx.flushEffects()
          assert.deepEqual(tx.publicationErrors, [])
          server.publish()
        },
        prepare = (entryLine: number) =>
          engine.prepareDraft((draft: any) =>
            draft.invoke({ scriptId: owned, entryLine, attacheeId: id, triggererId: id, playerId: '0' }),
          ),
        request = () =>
          engine
            .snapshot()
            .scheduled.filter(
              (r: any) =>
                (r.event?.kind === 'original-resting' || r.event?.kind === 'original-fatigue') &&
                r.event.holderId === id,
            ),
        base = read()
      assert.equal(count(), 0)
      report.baseline = base
      let saved = '',
        savedSections: any
      const restore = async () => {
        server.applyCheckpoint(server.validateCheckpoint(JSON.parse(saved)))
        await job()
        server.assertHealthyWorld()
        assert.deepEqual(sections(current()), savedSections)
        await job()
      }
      if (input && scenario.startsWith('restore-')) {
        saved = fs.readFileSync(input, 'utf8')
        savedSections = sections(JSON.parse(saved))
        await job()
        await restore()
        assert.equal(count(), 25)
        assert.equal(read().maxHitPoints, base.maxHitPoints + 25)
        assert.equal(read().maxFatigue, base.maxFatigue + 25)
        commit(prepare(1))
        await job()
        assert.equal(count(), 0)
        assert.equal(read().maxHitPoints, base.maxHitPoints)
        assert.equal(read().maxFatigue, base.maxFatigue)
        report.freshRestoreAndContinuedRemoval = true
        await restore()
      } else {
        if (input) {
          saved = fs.readFileSync(input, 'utf8')
          savedSections = sections(JSON.parse(saved))
          await job()
          await restore()
          assert.equal(count(), 25)
        } else {
          const initial = sections(current())
          await job()
          assert.throws(() => prepare(4), /owned late resource effect fault/)
          await job()
          assert.deepEqual(sections(current()), initial)
          await job()
          // Release the undone transaction and its genuine planning images before
          // entering live animation frames; only scalar checkpoint hashes survive.
          {
            const undo = prepare(2)
            undo.commit()
            assert.equal(count(), 1)
            assert.equal(read().hitPoints, base.hitPoints)
            assert.equal(read().maxHitPoints, base.maxHitPoints + 1)
            undo.preflightRollback()
            undo.rollback()
          }
          await job()
          assert.deepEqual(sections(current()), initial)
          await job()
          phase('atomic-undo-reviewed')
          commit(prepare(0))
          await job()
          assert.equal(count(), 25)
          const buffed = read()
          assert.deepEqual(
            [buffed.hitPoints, buffed.fatiguePoints, buffed.maxHitPoints, buffed.maxFatigue],
            [base.hitPoints, base.fatiguePoints, base.maxHitPoints + 25, base.maxFatigue + 25],
          )
          assert.equal(raw().healthDamage, 25 + (base.maxHitPoints - base.hitPoints))
          assert.equal(raw().fatigueDamage, 25 + (base.maxFatigue - base.fatiguePoints))
          assert.equal(request().filter((r: any) => r.event.kind === 'original-resting').length, 1)
          assert.equal(request().filter((r: any) => r.event.kind === 'original-fatigue').length, 1)
          assert.ok(request().some((r: any) => r.event.nativeType === 8 && r.dueMs === 80000))
          report.deduplicatedNativeRecoveryRequests = true
          {
            const image = current()
            assert.equal(image.version, 81)
            saved = JSON.stringify(image)
            savedSections = sections(image)
          }
          await job()
          phase('buffed-checkpoint-reviewed')
        }
        if (scenario.startsWith('idle-')) {
          const paused = JSON.stringify({
            resource: server.resources.snapshot(),
            clock: engine.clockMs,
            requests: request(),
          })
          await server.advanceSimulationAsync(server.scriptTickAt + 10000)
          await job()
          assert.equal(
            JSON.stringify({ resource: server.resources.snapshot(), clock: engine.clockMs, requests: request() }),
            paused,
          )
          report.pausedRecoveryUnchanged = true
          await client.resume('0')
          for (let i = 0; i < 81; i++) await server.advanceSimulationAsync(server.scriptTickAt + 125)
          await client.pause('0')
          await job()
          assert.equal(count(), 25)
          assert.ok(raw().fatigueDamage < 25 + (base.maxFatigue - base.fatiguePoints))
          assert.ok(read().fatiguePoints > base.fatiguePoints)
          assert.equal(read().maxFatigue, base.maxFatigue + 25)
          report.nativeFatigueRecoveryWhileIdle = true
          // Original generators also run during these real frames. Save their
          // current lineage instead of erasing the retained future-birth history.
          {
            const image = current()
            saved = JSON.stringify(image)
            savedSections = sections(image)
          }
          await job()
          commit(prepare(1))
          await job()
          assert.equal(count(), 0)
        } else if (scenario.startsWith('death-')) {
          // This branch replaces the pre-death checkpoint with the final corpse
          // image. Do not retain the unused serialized world during native combat.
          saved = ''
          savedSections = undefined
          await job()
          if (pc && read().life !== 'dead') {
            commit(prepare(6))
            await job()
          } else if (!pc && read().life !== 'dead') {
            // Genuine nonlethal43D530 preparation followed by the original Native
            // actor's attack on its declared defender. No supplied damage packet.
            await client.resume('0')
            const native = api.readAuthorityServerNativeCombatOwners(server, server.sourceSpellWorld).native
            // Reach the defender through native movement. Long cross-town approaches
            // continue from genuine checkpoints in fresh bounded test processes.
            const distance = () => {
              const pose = api.peekAuthorityOriginalAttackNativeActorState(
                native,
                server.sourceSpellWorld,
                api.readAuthorityServerNativeCombatOwners(server, server.sourceSpellWorld).actor,
              ).location
              return Math.max(Math.abs(pose.high - actor.base.location.x), Math.abs(pose.low - actor.base.location.y))
            }
            if (distance() > 3 && !server.sourceSpellWorld.sourceAttackStatus(native).active)
              commit(
                engine.prepareHostDraft((draft: any) => {
                  assert.equal(
                    api.requestAuthorityOriginalSourceRunTo(
                      server.sourceSpellWorld,
                      native,
                      { low: actor.base.location.y, high: actor.base.location.x - 1 },
                      draft,
                    ),
                    1,
                  )
                }),
              )
            for (let i = 0; i < 32 && distance() > 3; i++) {
              await server.advanceSimulationAsync(server.scriptTickAt + 250)
              if (i % 8 === 7) {
                report.approachDistance = distance()
                phase('native-approach-frame-' + (i + 1))
                console.log(JSON.stringify({ distance: report.approachDistance }))
              }
            }
            report.approachDistance = distance()
            if (distance() > 3 || process.env.OPENARCANUM_SOURCE_RESOURCE_EFFECTS_STAGE === 'approach') {
              await client.pause('0')
              await job()
              const image = current()
              saved = JSON.stringify(image)
              savedSections = sections(image)
              report.pendingApproach = distance() > 3
              report.deferredDeath = true
              report.preparedNativeApproach = distance() <= 3
            } else {
              report.nativeApproachReached = true
              phase('native-defender-reached')
              commit(
                engine.prepareHostDraft((draft: any) => {
                  api.setAuthorityNativeNpcHitPointDamage(npcDeathOwner, id, read().maxHitPoints - 1, draft)
                  draft.seedOriginalRandom(12392)
                }),
              )
              await job()
              phase('native-one-hp-prepared')
              for (let attempt = 0; attempt < 4 && read().life !== 'dead'; attempt++) {
                commit(
                  engine.prepareHostDraft((draft: any) => {
                    assert.equal(
                      api.requestAuthorityOriginalSourceAttack(server.sourceSpellWorld, native, actor, 0, draft),
                      1,
                    )
                  }),
                )
                await job()
                for (let i = 0; i < 64 && read().life !== 'dead'; i++) {
                  await server.advanceSimulationAsync(server.scriptTickAt + 125)
                  if (server.stopped)
                    throw server.worldFault ?? engine.failure ?? Error('Native combat stopped the authoritative server')
                  if (i % 16 === 15) phase('native-attack-' + attempt + '-frame-' + (i + 1))
                }
              }
              await client.pause('0')
              await job()
              report.nativeNpcStrikeWithGenuineOneHpPreparation = true
            }
          }
          if (!report.pendingApproach && !report.deferredDeath) {
            assert.equal(read().life, 'dead')
            phase('native-death-started')
            if (process.env.OPENARCANUM_SOURCE_RESOURCE_EFFECTS_STAGE === 'death') report.deathCheckpointOnly = true
            else {
              const native = api.readAuthorityServerNativeCombatOwners(server, server.sourceSpellWorld).native,
                terminalDeath = () => {
                  if (pc) {
                    const rows = api.readAuthorityOriginalPcDeathStatus(server.sourceSpellWorld, native)
                    return (
                      actor.base.flags.has('Flat') &&
                      actor.base.flags.has('NoBlock') &&
                      rows.length === 1 &&
                      !rows[0].state.active &&
                      rows[0].state.process === null
                    )
                  }
                  const row = api.readAuthorityOriginalNpcDeathStatus(server.sourceSpellWorld, native)
                  return !!row?.corpseApplied && !!row.goal && !row.goal.state.active && row.goal.state.process === null
                }
              await client.resume('0')
              let deathFrames = 0
              while (deathFrames < 48 && !terminalDeath()) {
                await server.advanceSimulationAsync(server.scriptTickAt + 125)
                deathFrames++
                if (server.stopped)
                  throw server.worldFault ?? engine.failure ?? Error('Death animation stopped the authoritative server')
              }
              await client.pause('0')
              await job()
              assert.ok(terminalDeath(), 'actual death cleanup and common-slot retirement must complete')
              report.deathFrames = deathFrames
              phase('death-animation-drained')
              if (process.env.OPENARCANUM_SOURCE_RESOURCE_EFFECTS_STAGE === 'corpse') report.corpseCheckpointOnly = true
              else {
                const damageOverlay = () => {
                  const image = current().originalNativeCombat.image
                  return JSON.stringify(
                    image.damage
                      .filter((r: any) => r.cell.subject === id)
                      .map((r: any) => ({ cell: r.cell, state: r.state })),
                  )
                }
                const overlayBefore = pc ? undefined : damageOverlay()
                await job()
                if (overlayBefore !== undefined) {
                  const rows = JSON.parse(overlayBefore)
                  assert.equal(rows.length, 1)
                  assert.equal(rows[0].state.profile, 'original-damage-animation-goal45-v1')
                  assert.equal(rows[0].state.active, true)
                  assert.equal(rows[0].state.rootPresent, true)
                  assert.equal(rows[0].state.flags, 0x2001)
                }
                const dead = read(),
                  sequence = raw().healthSequence
                commit(prepare(1))
                await job()
                assert.equal(count(), 0)
                assert.equal(read().life, 'dead')
                assert.equal(raw().healthSequence, sequence)
                assert.equal(read().hitPoints, dead.hitPoints)
                if (overlayBefore !== undefined) {
                  assert.equal(damageOverlay(), overlayBefore)
                  await job()
                  report.nativeDamageOverlayPreserved = true
                }
                report.completedDeathPreservesCausalSequenceAndCheckpoint = true
              }
            }
            {
              const image = current()
              assert.equal(image.version, 81)
              saved = JSON.stringify(image)
              savedSections = sections(image)
            }
            await job()
          }
        } else {
          // Healing is a separate actual HP operation, proving expiry clamps damage
          // at zero rather than granting permanently inflated current health.
          if (pc) {
            commit(prepare(5))
            await job()
            assert.equal(read().hitPoints, base.maxHitPoints + 25)
          }
          commit(prepare(1))
          await job()
          assert.equal(count(), 0)
          assert.equal(read().maxHitPoints, base.maxHitPoints)
          assert.equal(read().maxFatigue, base.maxFatigue)
          assert.equal(read().hitPoints, pc ? base.maxHitPoints : base.hitPoints)
          assert.equal(read().fatiguePoints, base.fatiguePoints)
          commit(prepare(3))
          await job()
          report.removeClampsAndMissingRemoval = true
        }
        await restore()
        report.sameServerRestoreSections = 54
      }
      assert.deepEqual(diagnostics, [])
      server.assertHealthyWorld()
      report.completed = true
      report.versions = {
        world: 81,
        resources: 2,
        protocol: api.AUTHORITY_PROTOCOL_VERSION,
        rules: api.CHECKPOINT_RULES_VERSION,
      }
      if (process.env.OPENARCANUM_SOURCE_RESOURCE_EFFECTS_REPORT) {
        report.checkpoint = process.env.OPENARCANUM_SOURCE_RESOURCE_EFFECTS_REPORT.replace(
          /\.json$/,
          '.checkpoint.json',
        )
        fs.writeFileSync(report.checkpoint, saved, { flag: 'wx' })
      }
    } catch (e) {
      report.error = failure(e)
      throw e
    } finally {
      release?.()
      client?.close()
      let cleanup: unknown
      try {
        if (server) {
          await server.stop()
          assert.equal(server.world.entityManager.entities.size, 0)
          assert.equal(server.assetLoader.archives.length, 0)
          assert.equal(server.timer, null)
        }
        report.cleanTeardown = true
      } catch (e) {
        cleanup = e
        report.cleanupError = failure(e)
      }
      report.diagnostics = diagnostics
      t.diagnostic(JSON.stringify(report))
      if (process.env.OPENARCANUM_SOURCE_RESOURCE_EFFECTS_REPORT)
        fs.writeFileSync(
          process.env.OPENARCANUM_SOURCE_RESOURCE_EFFECTS_REPORT,
          JSON.stringify(report, null, 2) + '\n',
          { flag: 'wx' },
        )
      if (cleanup && !report.error) throw cleanup
    }
  })
