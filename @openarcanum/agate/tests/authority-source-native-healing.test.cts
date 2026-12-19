// SPDX-License-Identifier: GPL-3.0-or-later
// Private original data, one named case per fresh bounded process.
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
const NPC = 'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json'
for (const scenario of ['pc', 'npc', 'defender', 'restore-pc', 'restore-npc', 'restore-defender'])
  test('Source native healing ' + scenario, {
    skip: process.env.OPENARCANUM_SOURCE_NATIVE_HEALING !== '1',
    timeout: 270000,
  }, async t => {
    const report: any = {
        completed: false,
        scenario,
        scope:
          'Genuine original PC, Native actor or declared defender. Owned scripts isolate original effect318 and HP/fatigue heal operations. This is not timed Invigorator Use or Wine/presentation acceptance.',
      },
      diagnostics: string[] = []
    let server: any,
      client: any,
      release: (() => void) | undefined,
      saved = ''
    try {
      const wall = performance.now()
      t.mock.method(performance, 'now', () => wall)
      const api = require(path.resolve(process.env.OPENARCANUM_SOURCE_NATIVE_HEALING_API!)),
        input = process.env.OPENARCANUM_SOURCE_NATIVE_HEALING_CHECKPOINT
      assert.equal(!!input, scenario.startsWith('restore-'))
      server = api.createAuthorityServer({
        dataPath: path.resolve(process.env.OPENARCANUM_SOURCE_NATIVE_HEALING_DATA!),
        scriptManifestPath: path.resolve(process.env.OPENARCANUM_SOURCE_NATIVE_HEALING_SCRIPTS!),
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
      await client.pause('0')
      await job()
      const pc = scenario === 'pc' || scenario === 'restore-pc',
        defender = scenario.endsWith('defender')
      let actor = pc ? server.player : api.readAuthorityServerNativeCombatOwners(server, server.sourceSpellWorld).actor
      if (defender) {
        const recipients = []
        for (const entity of server.world.entityManager.entities.values())
          if (entity.base.type === 'Npc' && server.resources.has(entity.sourcePath))
            try {
              api.readAuthorityNativeNpcDamageCoordinator(server, server.sourceSpellWorld, entity)
              recipients.push(entity)
            } catch {}
        assert.equal(recipients.length, 1)
        actor = recipients[0]
      }
      const id = pc ? '0' : actor.sourcePath,
        engine = server.scripts.engine,
        owned = 'owned:native-resource-healing',
        resolve = engine.resolver.resolve,
        definition = api.defineScript({
          id: owned,
          name: 'Owned native resource healing',
          realm: 'server',
          entryPoints: {
            0: (ctx: any) => {
              for (let i = 0; i < 25; i++) ctx.game.addEffect(ctx.triggerer, 318, 6)
              return api.flow.runDefault()
            },
            1: (ctx: any) => {
              ctx.game.healHp(ctx.triggerer, 1)
              ctx.game.healFatigue(ctx.triggerer, 1)
              return api.flow.runDefault()
            },
            2: (ctx: any) => {
              ctx.game.healHp(ctx.triggerer, 25)
              ctx.game.healFatigue(ctx.triggerer, 25)
              return api.flow.runDefault()
            },
            3: (ctx: any) => {
              ctx.game.healFatigue(ctx.triggerer, 0)
              ctx.game.healFatigue(ctx.triggerer, -1)
              return api.flow.runDefault()
            },
            4: (ctx: any) => {
              for (let i = 0; i < 25; i++) ctx.game.removeEffect(ctx.triggerer, 318)
              return api.flow.runDefault()
            },
            5: (ctx: any) => {
              ctx.game.healHp(ctx.triggerer, 25)
              ctx.game.healFatigue(ctx.triggerer, 25)
              throw Error('owned late native healing fault')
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
        queues = () =>
          JSON.stringify(
            engine
              .snapshot()
              .scheduled.filter(
                (r: any) =>
                  (r.event?.kind === 'original-resting' || r.event?.kind === 'original-fatigue') &&
                  r.event.holderId === id,
              ),
          ),
        count = () => server.resources.readOriginalEffects(actor).filter((r: any) => r.id === 318).length,
        prepare = (line: number, failApply = false) =>
          engine.prepareDraft((draft: any) => {
            draft.invoke({ scriptId: owned, entryLine: line, attacheeId: id, triggererId: id, playerId: '0' })
            if (failApply)
              draft.enlist({
                apply() {
                  throw Error('owned native healing apply fault')
                },
                rollback() {},
              })
          }),
        commit = (tx: any) => {
          tx.commit()
          tx.flushEffects()
          assert.deepEqual(tx.publicationErrors, [])
          server.publish()
        },
        current = () => server.createCheckpoint(),
        base = read(),
        baselineDamage = { hp: raw().healthDamage, fatigue: raw().fatigueDamage }
      report.actorId = actor.sourcePath
      report.baseline = base
      assert.equal(count(), 0)
      if (input) {
        saved = fs.readFileSync(input, 'utf8')
        const hashes = sections(JSON.parse(saved))
        await job()
        server.applyCheckpoint(server.validateCheckpoint(JSON.parse(saved)))
        await job()
        assert.deepEqual(sections(current()), hashes)
        await job()
        assert.equal(count(), 25)
        commit(prepare(4))
        await job()
        assert.equal(count(), 0)
        assert.equal(read().maxHitPoints, base.maxHitPoints)
        assert.equal(read().maxFatigue, base.maxFatigue)
        report.freshRestoreAndContinuedRemoval = true
      } else {
        commit(prepare(0))
        await job()
        assert.equal(count(), 25)
        const buffed = read(),
          before = sections(current()),
          scheduled = queues()
        await job()
        assert.equal(buffed.hitPoints, base.hitPoints)
        assert.equal(buffed.fatiguePoints, base.fatiguePoints)
        assert.throws(() => prepare(5), /owned late native healing fault/)
        await job()
        assert.deepEqual(sections(current()), before)
        await job()
        const failed = prepare(1, true)
        assert.throws(() => failed.commit(), /owned native healing apply fault/)
        await job()
        assert.deepEqual(sections(current()), before)
        await job()
        {
          const undo = prepare(1)
          undo.commit()
          assert.equal(read().fatiguePoints, base.fatiguePoints + 1)
          undo.preflightRollback()
          undo.rollback()
        }
        await job()
        assert.deepEqual(sections(current()), before)
        await job()
        report.lateFaultAndCommittedUndo = true
        commit(prepare(1))
        await job()
        assert.equal(read().hitPoints, base.hitPoints + 1)
        assert.equal(read().fatiguePoints, base.fatiguePoints + 1)
        assert.equal(queues(), scheduled)
        report.partialHealingRetainsNativeQueue = true
        const unchanged = sections(current())
        await job()
        commit(prepare(3))
        await job()
        assert.deepEqual(sections(current()), unchanged)
        await job()
        commit(prepare(2))
        await job()
        assert.equal(raw().healthDamage, Math.max(0, baselineDamage.hp - 1))
        assert.equal(raw().fatigueDamage, Math.max(0, baselineDamage.fatigue - 1))
        assert.equal(queues(), scheduled)
        report.fullHealingKeepsExistingNativeEvents = true
        const probe = engine.prepareDraft((draft: any) => {
          assert.equal(api.isAuthorityResourceHealingRecoveryRequest(server.resources, actor, draft, 'fatigue'), false)
          assert.equal(api.isAuthorityResourceHealingRecoveryRequest(server.resources, actor, draft, 'hp'), false)
        })
        probe.commit()
        probe.flushEffects()
        await job()
        {
          const image = current()
          saved = JSON.stringify(image)
        }
        await job()
      }
      const hashes = sections(JSON.parse(saved))
      await job()
      server.applyCheckpoint(server.validateCheckpoint(JSON.parse(saved)))
      await job()
      server.assertHealthyWorld()
      assert.deepEqual(sections(current()), hashes)
      await job()
      assert.deepEqual(diagnostics, [])
      report.sameServerRestoreSections = 54
      report.final = read()
      report.completed = true
      report.versions = {
        world: 81,
        resources: 2,
        rules: api.CHECKPOINT_RULES_VERSION,
        protocol: api.AUTHORITY_PROTOCOL_VERSION,
      }
      if (process.env.OPENARCANUM_SOURCE_NATIVE_HEALING_REPORT) {
        report.checkpoint = process.env.OPENARCANUM_SOURCE_NATIVE_HEALING_REPORT.replace(/\.json$/, '.checkpoint.json')
        fs.writeFileSync(report.checkpoint, saved, { flag: 'wx' })
      }
    } catch (e) {
      report.error =
        e instanceof Error
          ? { message: e.message, stack: e.stack, cause: e.cause instanceof Error ? e.cause.message : undefined }
          : String(e)
      throw e
    } finally {
      release?.()
      client?.close()
      try {
        if (server) {
          await server.stop()
          assert.equal(server.world.entityManager.entities.size, 0)
          assert.equal(server.assetLoader.archives.length, 0)
          assert.equal(server.timer, null)
        }
        report.cleanTeardown = true
      } catch (e) {
        report.cleanupError = String(e)
        if (!report.error) throw e
      } finally {
        report.diagnostics = diagnostics
        t.diagnostic(JSON.stringify(report))
        if (process.env.OPENARCANUM_SOURCE_NATIVE_HEALING_REPORT)
          fs.writeFileSync(
            process.env.OPENARCANUM_SOURCE_NATIVE_HEALING_REPORT,
            JSON.stringify(report, null, 2) + '\n',
            { flag: 'wx' },
          )
      }
    }
  })
