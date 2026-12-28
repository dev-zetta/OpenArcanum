// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in genuine Source world. Run each scenario in a fresh bounded process.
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
for (const scenario of ['batch', 'rollback', 'projection', 'restore'])
  test('Source schematic crafting ' + scenario, {
    skip: process.env.OPENARCANUM_SOURCE_SCHEMATICS !== '1',
    timeout: 270000,
  }, async t => {
    const report: any = {
        completed: false,
        scope:
          'Genuine Pc16086 Source world and original learned recipe2000, actual Source ingredients10061/10062 and five separately created10059 products. Catalog conversion is broader than witnessed crafting. No complete campaign, found recipe, variant recipe or Wine UI parity claimed.',
      },
      diagnostics: string[] = [],
      publicFrames: string[] = []
    let server: any, client: any, observer: any
    try {
      const wall = performance.now()
      t.mock.method(performance, 'now', () => wall)
      const api = require(path.resolve(process.env.OPENARCANUM_SOURCE_SCHEMATICS_API!)),
        input = process.env.OPENARCANUM_SOURCE_SCHEMATICS_CHECKPOINT
      assert.equal(!!input, scenario === 'restore')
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
      assert.equal((await client.pause('0')).ok, true)
      await job()
      const current = () => server.createCheckpoint(),
        schematics = async () => {
          const r = await client.schematics('0')
          assert.equal(r.ok, true)
          assert.equal(r.result.supported, true)
          return r.result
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
        }
      if (input) {
        const saved = JSON.parse(fs.readFileSync(input, 'utf8'))
        server.applyCheckpoint(server.validateCheckpoint(saved))
        server.publish()
        await job()
        await schematics()
        assert.deepEqual(sections(current()), sections(saved))
        report.freshRestoreSections = 54
        assert.equal((await schematics()).rows.find((r: any) => r.id === 2000).canCraft, false)
        assert.equal((await inventory()).items.filter((r: any) => r.prototypeId === 10079).length, 5)
        const at = [server.player.base.location.x, server.player.base.location.y],
          ingredients: string[] = []
        commit((draft: any) => {
          for (const basic of [10061, 10062])
            ingredients.push(server.itemBirths.create(basic, 'Arcanum1-024-fixed', at, draft))
        })
        await job()
        for (const id of ingredients) await mutate(() => client.pickup('0', id, server.revision))
        const response = await mutate(() => client.craft('0', 2000, server.revision))
        assert.equal(response.result.outputs.length, 5)
        assert.equal((await inventory()).items.filter((r: any) => r.prototypeId === 10079).length, 10)
        report.freshServerCanContinueCrafting = true
      } else {
        assert.deepEqual((await schematics()).rows, [])
        observer = require('../dist/host-services.cjs').installSocketDeltaDecoder(
          require('socket.io-client').io(session.url, {
            auth: { version: api.AUTHORITY_PROTOCOL_VERSION, token: session.observerToken },
            transports: ['websocket'],
            autoConnect: false,
            reconnection: false,
          }),
        )
        observer.on('authority:snapshot', (s: any) => {
          publicFrames.push(JSON.stringify(s))
          if (publicFrames.length > 8) publicFrames.shift()
        })
        await new Promise<void>((resolve, reject) => {
          observer.once('connect', resolve)
          observer.once('connect_error', reject)
          observer.connect()
        })
        const joined = await observer
          .timeout(10000)
          .emitWithAck('authority:join', { version: api.AUTHORITY_PROTOCOL_VERSION })
        assert.equal(joined.role, 'observer')
        for (const [i, type] of ['schematics', 'craft'].entries()) {
          const rejected = await observer.timeout(10000).emitWithAck('authority:command', {
            version: api.AUTHORITY_PROTOCOL_VERSION,
            id: i + 1,
            actorId: '0',
            type,
            ...(type === 'craft'
              ? { schematicId: 2000, expectedRevision: server.revision, scriptEpoch: server.scriptEpoch }
              : {}),
          })
          assert.equal(rejected.ok, false)
          assert.equal(rejected.code, 'FORBIDDEN')
        }
        report.ownerOnlyRecipeReadAndCraft = true
        await mutate(() => client.learnDiscipline('0', 'herbology', server.revision))
        let selected = (await schematics()).rows.find((r: any) => r.id === 2000)
        assert.equal(selected.supported, true)
        assert.equal(selected.canCraft, false)
        assert.deepEqual(
          selected.components.map((c: any) => c.requiredExpertise),
          [10, 6],
        )
        assert.equal(selected.quantity, 5)
        const at = [server.player.base.location.x, server.player.base.location.y],
          ingredients: string[] = []
        commit((draft: any) => {
          for (const basic of [10061, 10062])
            ingredients.push(server.itemBirths.create(basic, 'Arcanum1-024-fixed', at, draft))
        })
        await job()
        for (const id of ingredients) await mutate(() => client.pickup('0', id, server.revision))
        selected = (await schematics()).rows.find((r: any) => r.id === 2000)
        assert.equal(selected.canCraft, true, JSON.stringify(selected))
        assert.equal(selected.product.toLowerCase().includes('salve'), true)
        const baseline = current()
        await job()
        assert.equal(baseline.version, 81)
        assert.equal(Object.keys(sections(baseline)).length, 54)
        server.applyCheckpoint(server.validateCheckpoint(baseline))
        server.publish()
        await job()
        await schematics()
        assert.deepEqual(sections(current()), sections(baseline))
        await job()
        await assert.rejects(client.craft('0', 2000, server.revision), (e: any) => e.code === 'PAUSED')
        assert.deepEqual(sections(current()), sections(baseline))
        await job()
        await assert.rejects(
          mutate(() => client.craft('0', 2000, server.revision - 1)),
          (e: any) => e.code === 'STALE_REVISION',
        )
        await assert.rejects(
          mutate(() =>
            client.command('0', 'craft', {
              schematicId: 2000,
              expectedRevision: server.revision,
              scriptEpoch: server.scriptEpoch - 1,
            }),
          ),
          (e: any) => e.code === 'STALE_SCRIPT_EPOCH',
        )
        await assert.rejects(
          mutate(() => client.craft('0', 2010, server.revision)),
          (e: any) => e.code === 'CRAFT_FAULT',
        )
        assert.deepEqual(sections(current()), sections(baseline))
        await job()
        report.pausedStaleEpochRevisionAndUnknownKnowledgeRefused = true
        if (scenario === 'projection') {
          const world = server.sourceSpellWorld,
            target = [...server.world.entityManager.entities.values()].find(
              (e: any) =>
                e.sourcePath === 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json',
            ),
            backend = world.backend
          assert.ok(target)
          const eligibility = backend.readUseEligibility(target)
          const tx = server.scripts.engine.prepareDraft((draft: any) => {
            server.itemBirths.create(10061, 'Arcanum1-024-fixed', at, draft)
          })
          assert.throws(() => world.readPrivateInventoryItemUseEligibility(target), /complete applied Source registry/)
          tx.commit()
          try {
            assert.throws(() => backend.readUseEligibility(target), /restore is incomplete/)
            assert.throws(
              () => backend.readAppliedRegistrationUseEligibility({}, target),
              /actual applied Source registration/,
            )
            assert.deepEqual(world.readPrivateInventoryItemUseEligibility(target), eligibility)
          } finally {
            tx.rollback()
          }
          assert.deepEqual(sections(current()), sections(baseline))
          await job()
          const candidate = server.validateCheckpoint(baseline),
            participant = candidate.originalSchematics,
            publish = participant.publish
          let refused = false
          candidate.originalSchematics = {
            ...participant,
            publish() {
              try {
                world.readPrivateInventoryItemUseEligibility(target)
              } catch (e) {
                refused = true
                report.fullRestoreProjectionRefusal = e instanceof Error ? e.message : String(e)
              } finally {
                publish()
              }
            },
          }
          server.applyCheckpoint(candidate)
          server.publish()
          await job()
          await schematics()
          assert.equal(refused, true)
          assert.deepEqual(sections(current()), sections(baseline))
          await job()
          report.projectionRequiresAppliedSameRegistration = true
          report.publicReadsRemainQuarantined = true
          report.fullRestoreCannotGrantPrivateRegistrationRead = true
        }
        if (scenario === 'rollback') {
          for (const committed of [false, true]) {
            await client.resume('0')
            const engine = server.scripts.engine,
              original = engine.prepareDraft
            engine.prepareDraft = function (body: any, ...rest: any[]) {
              const tx = original.call(
                this,
                (draft: any) => {
                  body(draft)
                  if (!committed) throw Error('owned late crafting fault')
                },
                ...rest,
              )
              return {
                ...tx,
                commit() {
                  tx.commit()
                  throw Error('owned committed crafting fault')
                },
              }
            }
            try {
              await assert.rejects(client.craft('0', 2000, server.revision), /owned .*crafting fault/)
            } finally {
              engine.prepareDraft = original
              await client.pause('0')
              await job()
            }
            assert.deepEqual(sections(current()), sections(baseline))
            await job()
          }
          report.lateFaultAndCommittedUndoSections = 54
        }
        const beforeCharacter = (await client.character('0')).result,
          engine = server.scripts.engine,
          prepare = engine.prepareDraft
        // Keep the native stack in private evidence when a domain fault is reduced
        // to the owner's intentionally small wire rejection.
        engine.prepareDraft = function (body: any, ...rest: any[]) {
          let tx: any
          try {
            tx = prepare.call(
              this,
              (draft: any) => {
                try {
                  return body(draft)
                } catch (e) {
                  report.craftingFault = failure(e)
                  throw e
                }
              },
              ...rest,
            )
          } catch (e) {
            report.craftingFault = failure(e)
            throw e
          }
          return {
            ...tx,
            commit() {
              try {
                tx.commit()
              } catch (e) {
                report.craftingFault = failure(e)
                throw e
              }
            },
          }
        }
        const project = server.privateItemResult
        server.privateItemResult = function (...args: any[]) {
          try {
            return project.apply(this, args)
          } catch (e) {
            report.projectionFault = failure(e)
            throw e
          }
        }
        let response: any
        try {
          response = await mutate(() => client.craft('0', 2000, server.revision))
        } finally {
          engine.prepareDraft = prepare
          server.privateItemResult = project
        }
        assert.equal(response.result.kind, 'craft')
        assert.equal(response.result.schematicId, 2000)
        assert.equal(response.result.outputs.length, 5)
        assert.equal(new Set(response.result.outputs).size, 5)
        for (const id of ingredients) assert.equal(server.ownership.itemView(id).destroyed, true)
        for (const id of response.result.outputs) {
          const item = server.ownership.itemView(id)
          assert.equal(item.destroyed, false)
          assert.equal(item.parent, server.player.sourcePath)
          assert.equal(item.entity.base.prototype, 10079)
        }
        assert.equal(response.result.inventory.items.filter((r: any) => r.prototypeId === 10079).length, 5)
        assert.equal(response.result.schematics.rows.find((r: any) => r.id === 2000).canCraft, false)
        const settled = await inventory()
        assert.deepEqual(response.result.inventory.useTargets, settled.useTargets)
        assert.deepEqual(response.result.inventory.nativeCombatMode, settled.nativeCombatMode)
        report.appliedAndPublishedPrivateCapabilitiesAgree = true
        assert.deepEqual((await client.character('0')).result, beforeCharacter)
        report.noCharacterPointOrExpertiseDebit = true
        const checkpoint = current()
        await job()
        await assert.rejects(
          mutate(() => client.craft('0', 2000, server.revision)),
          (e: any) => e.code === 'CRAFT_FAULT',
        )
        assert.deepEqual(sections(current()), sections(checkpoint))
        await job()
        server.applyCheckpoint(server.validateCheckpoint(checkpoint))
        server.publish()
        await job()
        await schematics()
        assert.deepEqual(sections(current()), sections(checkpoint))
        report.sameServerRestoreSections = 54
        report.products = 5
        report.ingredientsDestroyed = 2
        report.originalComponentRequirements = [10, 6]
        report.degreeExpertise = 10
        if (process.env.OPENARCANUM_SOURCE_SCHEMATICS_REPORT) {
          report.checkpoint = process.env.OPENARCANUM_SOURCE_SCHEMATICS_REPORT.replace(/\.json$/, '.checkpoint.json')
          fs.writeFileSync(report.checkpoint, JSON.stringify(checkpoint, null, 2) + '\n', { flag: 'wx' })
        }
      }
      for (const frame of publicFrames) {
        assert.equal(frame.includes('original-schematic-knowledge-v1'), false)
        assert.equal(frame.includes('"kind":"schematics"'), false)
      }
      report.ownerPrivateRecipes = true
      assert.deepEqual(diagnostics, [])
      server.assertHealthyWorld()
      report.completed = true
      report.scenario = scenario
      report.versions = { world: 81, protocol: api.AUTHORITY_PROTOCOL_VERSION, rules: api.CHECKPOINT_RULES_VERSION }
    } catch (e) {
      report.error = failure(e)
      throw e
    } finally {
      observer?.close()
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
      if (process.env.OPENARCANUM_SOURCE_SCHEMATICS_REPORT)
        fs.writeFileSync(process.env.OPENARCANUM_SOURCE_SCHEMATICS_REPORT, JSON.stringify(report, null, 2) + '\n', {
          flag: 'wx',
        })
      if (cleanup && !report.error) throw cleanup
    }
  })
