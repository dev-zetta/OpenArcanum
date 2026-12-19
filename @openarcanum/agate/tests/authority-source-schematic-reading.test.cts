// SPDX-License-Identifier: GPL-3.0-or-later
// Original-data admission and public commands; each scenario gets a fresh process.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const job = () => new Promise<void>(r => setImmediate(r))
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
for (const scenario of ['reading', 'hooks', 'restore'])
  test('Source schematic reading ' + scenario, {
    skip: process.env.OPENARCANUM_SOURCE_SCHEMATICS !== '1',
    timeout: 270000,
  }, async t => {
    const report: any = {
        completed: false,
        scope:
          'Actual Source Pc16086, native Written14093 basic14073, public pickup/Use, original found recipe4000. Owned hooks exercise original slots; no placed schematic MOB recovery, full found crafting or Wine presentation parity claimed.',
      },
      diagnostics: string[] = []
    let server: any, client: any, releaseOwned: (() => void) | undefined
    try {
      const wall = performance.now()
      t.mock.method(performance, 'now', () => wall)
      const api = require(path.resolve(process.env.OPENARCANUM_SOURCE_SCHEMATICS_API!)),
        input = process.env.OPENARCANUM_SOURCE_SCHEMATICS_CHECKPOINT
      server = api.createAuthorityServer({
        dataPath: path.resolve(process.env.OPENARCANUM_SOURCE_SCHEMATICS_DATA!),
        scriptManifestPath: path.resolve(process.env.OPENARCANUM_SOURCE_SCHEMATICS_SCRIPTS!),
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
      await client.pause('0')
      await job()
      const current = () => server.createCheckpoint(),
        known = async () => {
          const r = await client.schematics('0')
          assert.equal(r.ok, true)
          return api.readSchematicsView(r.result)
        },
        inventory = async () => {
          const r = await client.inventory('0')
          assert.equal(r.ok, true)
          return r.result
        },
        mutate = async (fn: () => Promise<any>) => {
          await client.resume('0')
          try {
            return await fn()
          } finally {
            await client.pause('0')
            await job()
            server.assertHealthyWorld()
          }
        },
        commit = (body: any) => {
          const tx = server.scripts.engine.prepareDraft(body)
          tx.commit()
          tx.flushEffects()
          assert.deepEqual(tx.publicationErrors, [])
          server.publish()
        },
        use = (id: string) => mutate(() => client.useItem('0', id, '0', server.revision))
      assert.equal(!!input, scenario === 'restore')
      if (input) {
        const saved = JSON.parse(fs.readFileSync(input, 'utf8'))
        server.applyCheckpoint(server.validateCheckpoint(saved))
        server.publish()
        await job()
        await known()
        assert.deepEqual(sections(current()), sections(saved))
        await job()
        report.freshRestoreSections = 54
        assert.deepEqual(
          (await known()).rows.map((r: any) => [r.id, r.discipline]),
          [[4000, 0]],
        )
        const item = (await inventory()).items.find((r: any) => r.prototypeId === 14093)
        assert.ok(item)
        const r = await use(item.id)
        assert.deepEqual(r.result.schematic, { schematicId: 4000, learned: false })
        assert.equal(server.ownership.itemView(item.id).destroyed, false)
        report.freshDuplicateRetained = true
      } else {
        assert.deepEqual((await known()).rows, [])
        const engine = server.scripts.engine,
          at = [server.player.base.location.x, server.player.base.location.y],
          ids: string[] = []
        commit((draft: any) => {
          for (let i = 0; i < 2; i++) ids.push(server.itemBirths.create(14073, 'Arcanum1-024-fixed', at, draft))
        })
        await job()
        for (const id of ids) {
          assert.equal(server.ownership.itemView(id).entity.written.textStartLine, 4000)
          await mutate(() => client.pickup('0', id, server.revision))
        }
        const held = (await inventory()).items.find((r: any) => r.id === ids[0])
        assert.equal(held.use.profile, 'original-schematic-use-v1')
        assert.deepEqual(held.use.targetIds, ['0'])
        report.privateSelfUseCapability = true
        const baseline = current()
        await job()
        await assert.rejects(client.useItem('0', ids[0], '0', server.revision), (e: any) => e.code === 'PAUSED')
        assert.deepEqual(sections(current()), sections(baseline))
        await job()
        if (scenario === 'reading') {
          for (const committed of [false, true]) {
            await client.resume('0')
            const original = engine.prepareDraft
            engine.prepareDraft = function (body: any, ...args: any[]) {
              const tx = original.call(
                this,
                (draft: any) => {
                  body(draft)
                  if (!committed) throw Error('owned late learning fault')
                },
                ...args,
              )
              return {
                ...tx,
                commit() {
                  tx.commit()
                  throw Error('owned committed learning fault')
                },
              }
            }
            try {
              await assert.rejects(client.useItem('0', ids[0], '0', server.revision), /owned .*learning fault/)
            } finally {
              engine.prepareDraft = original
              await client.pause('0')
              await job()
            }
            assert.deepEqual(sections(current()), sections(baseline))
            await job()
          }
          report.lateAndCommittedUndoSections = 54
        } else {
          // Trusted test-only definitions, resolved directly. They change genuine
          // attested physical slots; the Source prototype/header bytes stay intact.
          const resolve = engine.resolver.resolve,
            owned = 'owned:schematic-test'
          let rewrite = false
          const definition = api.defineScript({
            id: owned,
            name: 'Owned schematic hooks',
            realm: 'server',
            entryPoints: {
              0: (ctx: any) => {
                ctx.game.changeScript(ctx.attachee, 1, owned)
                return api.flow.runDefault()
              },
              1: () => api.flow.skipDefault(),
              2: (ctx: any) => {
                ctx.game.changeScript(ctx.attachee, 2, owned)
                return api.flow.runDefault()
              },
              3: (ctx: any) => {
                ctx.game.changeScript(ctx.attachee, 1, null)
                ctx.game.changeScript(ctx.attachee, 2, null)
                return api.flow.runDefault()
              },
            },
          })
          // Entry0 is setup during a direct call, SkipDefault for the live Use/Destroy.
          const setup = definition.entryPoints[0]
          definition.entryPoints[0] = (ctx: any) =>
            ctx.attachment.id.endsWith('#2')
              ? api.flow.skipDefault()
              : ctx.attachment.id.endsWith('#1')
                ? rewrite
                  ? (ctx.game.setWrittenStart(ctx.attachee, 5210), api.flow.runDefault())
                  : api.flow.skipDefault()
                : setup(ctx)
          engine.resolver.resolve = function (id: string, ...args: any[]) {
            return id === owned ? definition : resolve.call(this, id, ...args)
          }
          releaseOwned = () => {
            engine.resolver.resolve = resolve
          }
          const invoke = (line: number) =>
            commit((draft: any) =>
              draft.invoke({ scriptId: owned, entryLine: line, attacheeId: ids[0], triggererId: '0', playerId: '0' }),
            )
          try {
            invoke(0)
            await job()
            const before = current()
            await job()
            const veto = await use(ids[0])
            assert.equal(veto.result.defaultAction, 'skip')
            assert.equal(veto.result.schematic, null)
            assert.deepEqual((await known()).rows, [])
            assert.equal(server.ownership.itemView(ids[0]).destroyed, false)
            assert.deepEqual(sections(current()), sections(before))
            await job()
            report.useVetoKeepsItemAndKnowledge = true
            invoke(2)
            rewrite = true
            await job()
            const learned = await use(ids[0])
            assert.deepEqual(learned.result.schematic, { schematicId: 5210, learned: true })
            assert.equal(server.ownership.itemView(ids[0]).entity.written.textStartLine, 4000)
            report.useReadsStagedWrittenStart = true
            assert.equal(server.ownership.itemView(ids[0]).destroyed, false)
            report.destroyVetoKeepsNewKnowledgeAndItem = true
            invoke(3)
            await job()
          } finally {
            /* Keep trusted definitions available for the entire saved session. */
          }
        }
        const response = await use(ids[scenario === 'hooks' ? 1 : 0])
        assert.deepEqual(response.result.schematic, { schematicId: 4000, learned: true })
        if (scenario === 'reading') assert.equal(server.ownership.itemView(ids[0]).destroyed, true)
        const duplicateId = ids[scenario === 'hooks' ? 0 : 1],
          duplicate = await use(duplicateId)
        assert.deepEqual(duplicate.result.schematic, {
          schematicId: scenario === 'hooks' ? 5210 : 4000,
          learned: false,
        })
        assert.equal(server.ownership.itemView(duplicateId).destroyed, false)
        report.alreadyKnownRetained = true
        const view = await known()
        assert.deepEqual(
          view.rows.map((r: any) => [r.id, r.discipline]),
          scenario === 'hooks'
            ? [
                [4000, 0],
                [5210, 6],
              ]
            : [[4000, 0]],
        )
        assert.equal(view.rows[0].supported, false)
        report.originalFoundCategories = view.rows.map((r: any) => r.discipline)
        const saved = current()
        await job()
        assert.deepEqual(saved.originalSchematics.found, scenario === 'hooks' ? [5210, 4000] : [4000])
        assert.equal(Object.keys(sections(saved)).length, 54)
        server.applyCheckpoint(server.validateCheckpoint(saved))
        server.publish()
        await job()
        await known()
        assert.deepEqual(sections(current()), sections(saved))
        await job()
        report.sameRestoreSections = 54
        if (process.env.OPENARCANUM_SOURCE_SCHEMATICS_REPORT) {
          report.checkpoint = process.env.OPENARCANUM_SOURCE_SCHEMATICS_REPORT.replace(/\.json$/, '.checkpoint.json')
          fs.writeFileSync(report.checkpoint, JSON.stringify(saved, null, 2) + '\n', { flag: 'wx' })
        }
      }
      assert.deepEqual(diagnostics, [])
      report.completed = true
      report.scenario = scenario
      report.versions = { world: 81, protocol: api.AUTHORITY_PROTOCOL_VERSION, rules: api.CHECKPOINT_RULES_VERSION }
    } catch (e) {
      report.error = failure(e)
      throw e
    } finally {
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
      releaseOwned?.()
      report.diagnostics = diagnostics
      t.diagnostic(JSON.stringify(report))
      if (process.env.OPENARCANUM_SOURCE_SCHEMATICS_REPORT)
        fs.writeFileSync(process.env.OPENARCANUM_SOURCE_SCHEMATICS_REPORT, JSON.stringify(report, null, 2) + '\n', {
          flag: 'wx',
        })
      if (cleanup && !report.error) throw cleanup
    }
  })
