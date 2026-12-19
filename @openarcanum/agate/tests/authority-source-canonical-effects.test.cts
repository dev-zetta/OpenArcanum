// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in genuine Source world. Each scenario runs in a fresh bounded process.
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
const failure = (e: unknown): unknown =>
  e instanceof Error
    ? { message: e.message, stack: e.stack, ...(e.cause ? { cause: failure(e.cause) } : {}) }
    : String(e)
for (const scenario of ['mutations', ...Array.from({ length: 8 }, (_, i) => 'reject-' + i), 'restore'])
  test('Source canonical effects ' + scenario, {
    skip: process.env.OPENARCANUM_SOURCE_EFFECTS !== '1',
    timeout: 270000,
  }, async t => {
    const report: any = {
        completed: false,
        scenario,
        scope:
          'Actual Pc16086 Source world and native inventory-speed host, with an owned script exercising admitted original manual rows. Public original manual insertion/removal is checked separately. No timed Invigorator Use, resource-changing effects, NPC effect mutations or Wine parity claimed.',
      },
      diagnostics: string[] = []
    const phase = (name: string) => {
      report.phase = name
      console.log(JSON.stringify({ phase: name, heapMiB: Math.round(process.memoryUsage().heapUsed / 1048576) }))
    }
    let server: any, client: any, release: (() => void) | undefined
    try {
      const wall = performance.now()
      t.mock.method(performance, 'now', () => wall)
      const api = require(path.resolve(process.env.OPENARCANUM_SOURCE_EFFECTS_API!)),
        input = process.env.OPENARCANUM_SOURCE_EFFECTS_CHECKPOINT
      assert.equal(!!input, scenario === 'restore')
      server = api.createAuthorityServer({
        dataPath: path.resolve(process.env.OPENARCANUM_SOURCE_EFFECTS_DATA!),
        scriptManifestPath: path.resolve(process.env.OPENARCANUM_SOURCE_EFFECTS_SCRIPTS!),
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
            diagnostics.push(String(e))
          },
        },
      )
      await client.start()
      assert.equal((await client.pause('0')).ok, true)
      await job()
      phase('world-ready')
      const engine = server.scripts.engine,
        owned = 'owned:canonical-effect-lifecycle',
        resolve = engine.resolver.resolve,
        definition = api.defineScript({
          id: owned,
          name: 'Owned canonical effect lifecycle',
          realm: 'server',
          entryPoints: {
            0: (ctx: any) => {
              ctx.game.addEffect(ctx.triggerer, 168, 6)
              return api.flow.runDefault()
            },
            1: (ctx: any) => {
              ctx.game.addEffect(ctx.triggerer, 168, 9)
              return api.flow.runDefault()
            },
            2: (ctx: any) => {
              ctx.game.removeEffect(ctx.triggerer, 168)
              return api.flow.runDefault()
            },
            3: (ctx: any) => {
              ctx.game.addEffect(ctx.triggerer, 168, 6)
              ctx.game.addEffect(ctx.triggerer, 318, 6)
              return api.flow.runDefault()
            },
            4: (ctx: any) => {
              ctx.game.addEffect(ctx.triggerer, 168, -1)
              throw Error('owned late canonical effect fault')
            },
          },
        })
      engine.resolver.resolve = function (id: string, ...args: any[]) {
        return id === owned ? definition : resolve.call(this, id, ...args)
      }
      release = () => {
        engine.resolver.resolve = resolve
      }
      const current = () => server.createCheckpoint(),
        rows = () => server.resources.readOriginalEffects(server.player),
        prepare = (entryLine: number) =>
          engine.prepareDraft((draft: any) =>
            draft.invoke({ scriptId: owned, entryLine, attacheeId: '0', triggererId: '0', playerId: '0' }),
          ),
        commit = (tx: any) => {
          tx.commit()
          tx.flushEffects()
          assert.deepEqual(tx.publicationErrors, [])
          server.publish()
        },
        restore = async (saved: string) => {
          server.applyCheckpoint(server.validateCheckpoint(JSON.parse(saved)))
          await job()
          server.assertHealthyWorld()
          assert.deepEqual(sections(current()), savedSections)
          await job()
        },
        count = (effect: number) => {
          let result = -1
          commit(
            engine.prepareDraft((draft: any) => {
              result = api.readAuthorityResourceSourceEffectCount(server.resources, server.player, effect, draft)
            }),
          )
          return result
        },
        expertise = async () => {
          const r = await client.inventory('0')
          assert.equal(r.ok, true)
          return r.result.expertise.values[0]
        }
      assert.deepEqual(rows(), [{ id: 64, cause: 0 }])
      assert.equal(count(64), 1)
      assert.equal(count(168), 0)
      await job()
      report.freshWorldStartsWithoutRuntimeEffects = true
      let saved: string = '',
        savedSections: ReturnType<typeof sections>
      if (input) {
        saved = fs.readFileSync(input, 'utf8')
        savedSections = sections(JSON.parse(saved))
        await job()
        await restore(saved)
        assert.equal(await expertise(), 2)
        assert.deepEqual(rows(), [
          { id: 64, cause: 0 },
          { id: 168, cause: 6 },
          { id: 168, cause: 9 },
        ])
        assert.equal(count(168), 2)
        await job()
        commit(prepare(2))
        await job()
        assert.deepEqual(rows(), [
          { id: 64, cause: 0 },
          { id: 168, cause: 9 },
        ])
        assert.equal(await expertise(), 1)
        report.freshRestoreAndContinuedRemoval = true
        await restore(saved)
      } else {
        let initial = current()
        const vitals = api.readAuthorityResourceActor(server.resources, server.player)
        await job()
        assert.equal(initial.version, 81)
        assert.equal(initial.resources.version, 2)
        assert.equal(Object.keys(sections(initial)).length, 54)
        initial = null
        await job()
        phase('initial-checkpoint-reviewed')
        commit(prepare(0))
        await job()
        phase('first-effect')
        commit(prepare(1))
        await job()
        phase('second-effect')
        {
          const image = current()
          saved = JSON.stringify(image)
          savedSections = sections(image)
          assert.deepEqual(
            image.originalExpertiseEffects.effects,
            image.resources.actors.find((r: any) => r.id === '0').effects.slice(1),
          )
        }
        await job()
        assert.deepEqual(rows(), [
          { id: 64, cause: 0 },
          { id: 168, cause: 6 },
          { id: 168, cause: 9 },
        ])
        assert.equal(count(64), 1)
        assert.equal(count(168), 2)
        await job()
        assert.equal(await expertise(), 2)
        assert.deepEqual(api.readAuthorityResourceActor(server.resources, server.player), vitals)
        report.oneCanonicalListAndNoDoubleCount = true
        const frozen = rows()
        assert.equal(Object.isFrozen(frozen), true)
        assert.equal(Object.isFrozen(frozen[1]), true)
        const detached = server.resources.snapshot()
        detached.actors.find((r: any) => r.id === '0').effects.pop()
        assert.equal(rows().length, 3)
        phase('canonical-list-reviewed')
        if (scenario.startsWith('reject-')) {
          const alterations = [
            (s: any) => (s.version = 79),
            (s: any) => (s.resources.version = 1),
            (s: any) => (s.resources.actors.find((r: any) => r.id === '0').effects[0].cause = 6),
            (s: any) => s.resources.actors.find((r: any) => r.id === '0').effects.push({ id: 318, cause: 6 }),
            (s: any) => s.resources.actors.find((r: any) => r.id !== '0').effects.push({ id: 168, cause: 6 }),
            (s: any) => s.originalExpertiseEffects.effects.pop(),
            (s: any) => (s.originalExpertiseEffects.effects[0].cause = 9),
            (s: any) => s.resources.actors.find((r: any) => r.id === '0').effects.splice(1, 1),
          ]
          const index = Number(scenario.slice(7))
          let wrong: any = JSON.parse(saved)
          alterations[index]!(wrong)
          phase('validating-invalid-checkpoint-' + index)
          assert.throws(() => server.validateCheckpoint(wrong))
          wrong = null
          await job()
          assert.deepEqual(sections(current()), savedSections)
          await job()
          report.rejectedCheckpointCase = index
        } else {
          for (const entry of [3, 4]) {
            assert.throws(() => prepare(entry))
            await job()
            assert.deepEqual(sections(current()), savedSections)
            await job()
          }
          phase('late-faults-reviewed')
          const undo = prepare(0)
          undo.commit()
          assert.equal(rows().filter((r: any) => r.id === 168).length, 3)
          // No publication occurs until undo is complete; this read uses committed
          // defining-owner state, without introducing an intervening transaction.
          undo.preflightRollback()
          undo.rollback()
          await job()
          assert.deepEqual(sections(current()), savedSections)
          await job()
          report.unsupportedLateAndCommittedFaultUndoSections = 54
          commit(prepare(2))
          await job()
          assert.deepEqual(rows(), [
            { id: 64, cause: 0 },
            { id: 168, cause: 9 },
          ])
          assert.equal(await expertise(), 1)
          commit(prepare(2))
          await job()
          commit(prepare(2))
          await job()
          assert.deepEqual(rows(), [{ id: 64, cause: 0 }])
          assert.equal(await expertise(), 0)
          report.removeFirstOrderedCauseAndMissingRemoval = true
          await restore(saved)
          report.sameServerRestoreSections = 54
        }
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
      if (process.env.OPENARCANUM_SOURCE_EFFECTS_REPORT && !scenario.startsWith('reject-')) {
        report.checkpoint = process.env.OPENARCANUM_SOURCE_EFFECTS_REPORT.replace(/\.json$/, '.checkpoint.json')
        fs.writeFileSync(report.checkpoint, JSON.stringify(current(), null, 2) + '\n', { flag: 'wx' })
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
      if (process.env.OPENARCANUM_SOURCE_EFFECTS_REPORT)
        fs.writeFileSync(process.env.OPENARCANUM_SOURCE_EFFECTS_REPORT, JSON.stringify(report, null, 2) + '\n', {
          flag: 'wx',
        })
      if (cleanup && !report.error) throw cleanup
    }
  })
