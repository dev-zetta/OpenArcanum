// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in genuine Source world. One named scenario per fresh bounded process.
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
for (const scenario of ['craft', 'rollback', 'restore'])
  test('Source Invigorator ' + scenario, {
    skip: process.env.OPENARCANUM_SOURCE_INVIGORATOR !== '1',
    timeout: 270000,
  }, async t => {
    const report: any = {
        completed: false,
        scope:
          'Actual Source Pc16086, original Written14093/basic14073, Invigorator recipe4000, components10060/10079 and products10114. Expertise comes from the public Herbology purchase and real native technical manual Insert21 hooks. No full campaign, ingredient acquisition route or product spell-effect parity claim.',
      },
      diagnostics: string[] = []
    let server: any, client: any, temporary: string | undefined
    try {
      const wall = performance.now()
      t.mock.method(performance, 'now', () => wall)
      const api = require(path.resolve(process.env.OPENARCANUM_SOURCE_SCHEMATICS_API!)),
        input = process.env.OPENARCANUM_SOURCE_SCHEMATICS_CHECKPOINT
      assert.equal(!!input, scenario === 'restore')
      temporary = fs.mkdtempSync(path.resolve('local-tmp/invigorator-'))
      server = api.createAuthorityServer({
        dataPath: path.resolve(process.env.OPENARCANUM_SOURCE_SCHEMATICS_DATA!),
        scriptManifestPath: path.resolve(process.env.OPENARCANUM_SOURCE_SCHEMATICS_SCRIPTS!),
        checkpointPath: path.join(temporary, 'checkpoint.json'),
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
        inventory = async () => {
          const r = await client.inventory('0')
          assert.equal(r.ok, true)
          return r.result
        },
        known = async () => {
          const r = await client.schematics('0')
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
        restore = async (saved: any) => {
          await server.checkpointStore.write(saved)
          const socket = client.socket.id,
            loaded = await client.load('0')
          assert.equal(loaded.ok, true)
          assert.equal(loaded.status, 'completed')
          assert.equal(client.socket.id, socket)
          await job()
          await inventory()
          assert.deepEqual(sections(current()), sections(saved))
          await job()
        },
        at = [server.player.base.location.x, server.player.base.location.y]
      assert.equal(server.originalInventoryRecipeContent.templates.length, 52)
      assert.ok(
        server.originalInventoryRecipeContent.templates.some(
          (r: any) => r.basicPrototypeId === 10079 && r.prototypeId === 10099,
        ),
      )
      assert.ok(
        server.originalInventoryRecipeContent.templates.some(
          (r: any) => r.basicPrototypeId === 10114 && r.prototypeId === 10134,
        ),
      )
      let ingredients: string[] = []
      if (input) {
        const saved = JSON.parse(fs.readFileSync(input, 'utf8'))
        await restore(saved)
        report.freshRestoreSections = 54
        assert.deepEqual(saved.originalSchematics.found, [4000])
        assert.equal((await inventory()).expertise.values[0], 74)
        assert.equal((await inventory()).items.filter((r: any) => r.prototypeId === 10134).length, 3)
        commit((draft: any) => {
          for (const basic of [10060, 10079])
            ingredients.push(server.itemBirths.create(basic, 'Arcanum1-024-fixed', at, draft))
        })
        await job()
        for (const id of ingredients) await mutate(() => client.pickup('0', id, server.revision))
      } else {
        await mutate(() => client.learnDiscipline('0', 'herbology', server.revision))
        let schematic = ''
        const manuals: string[] = []
        commit((draft: any) => {
          schematic = server.itemBirths.create(14073, 'Arcanum1-024-fixed', at, draft)
          for (const basic of [10060, 10079])
            ingredients.push(server.itemBirths.create(basic, 'Arcanum1-024-fixed', at, draft))
          for (let i = 0; i < 8; i++) manuals.push(server.itemBirths.create(15190, 'Arcanum1-024-fixed', at, draft))
        })
        await job()
        await mutate(() => client.pickup('0', schematic, server.revision))
        const learned = await mutate(() => client.useItem('0', schematic, '0', server.revision))
        assert.deepEqual(learned.result.schematic, { schematicId: 4000, learned: true })
        assert.equal(server.ownership.itemView(schematic).destroyed, true)
        for (const id of ingredients) await mutate(() => client.pickup('0', id, server.revision))
        let row = (await known()).rows.find((r: any) => r.id === 4000)
        assert.equal(row.supported, true)
        assert.equal(row.canCraft, false)
        assert.deepEqual(
          row.components.map((c: any) => c.requiredExpertise),
          [40, 70],
        )
        assert.equal(row.quantity, 3)
        report.importedRecipeSupported = true
        report.requirements = [40, 70]
        for (const [index, id] of manuals.entries()) {
          await mutate(() => client.pickup('0', id, server.revision))
          const expertise = (await inventory()).expertise.values[0]
          assert.equal(expertise, 10 + 8 * (index + 1))
          assert.equal(server.scripts.engine.peekBinding(id + '#21').counters[0], 8)
          row = (await known()).rows.find((r: any) => r.id === 4000)
          assert.equal(row.canCraft, index === 7)
        }
        report.realManualInsertHooks = 8
        report.expertiseBeforeManuals = 10
        report.expertiseAfterManuals = 74
        const baseline = current()
        await job()
        if (scenario === 'rollback')
          for (const committed of [false, true]) {
            await client.resume('0')
            const engine = server.scripts.engine,
              prepare = engine.prepareDraft
            engine.prepareDraft = function (body: any, ...args: any[]) {
              const tx = prepare.call(
                this,
                (draft: any) => {
                  body(draft)
                  if (!committed) throw Error('owned late Invigorator fault')
                },
                ...args,
              )
              return {
                ...tx,
                commit() {
                  tx.commit()
                  throw Error('owned committed Invigorator fault')
                },
              }
            }
            try {
              await assert.rejects(client.craft('0', 4000, server.revision), /owned .*Invigorator fault/)
            } finally {
              engine.prepareDraft = prepare
              await client.pause('0')
              await job()
            }
            assert.deepEqual(sections(current()), sections(baseline))
            await job()
            report.lateAndCommittedUndoSections = 54
          }
      }
      const before = (await client.character('0')).result,
        response = await mutate(() => client.craft('0', 4000, server.revision))
      assert.equal(response.result.schematicId, 4000)
      assert.equal(response.result.outputs.length, 3)
      assert.equal(new Set(response.result.outputs).size, 3)
      for (const id of ingredients) assert.equal(server.ownership.itemView(id).destroyed, true)
      for (const id of response.result.outputs) {
        const v = server.ownership.itemView(id)
        assert.equal(v.destroyed, false)
        assert.equal(v.parent, server.player.sourcePath)
        assert.equal(v.entity.base.prototype, 10134)
      }
      const held = await inventory(),
        products = held.items.filter((r: any) => r.prototypeId === 10134)
      assert.equal(products.length, input ? 6 : 3)
      assert.equal(held.expertise.values[0], 74)
      assert.deepEqual((await client.character('0')).result, before)
      assert.ok(products.every((r: any) => r.label.toLowerCase().includes('invigorator')))
      report.productUseProfiles = [...new Set(products.map((r: any) => r.use?.profile ?? null))]
      const row = (await known()).rows.find((r: any) => r.id === 4000)
      assert.equal(row.canCraft, false)
      assert.ok(row.reason.toLowerCase().includes('missing'))
      const saved = current()
      await job()
      assert.equal(saved.version, 81)
      assert.equal(Object.keys(sections(saved)).length, 54)
      await client.save('0')
      const disk = JSON.parse(fs.readFileSync(path.join(temporary, 'checkpoint.json'), 'utf8'))
      assert.deepEqual(sections(disk), sections(saved))
      await job()
      await restore(saved)
      report.sameRestoreSections = 54
      report.publicSaveLoadSameConnection = true
      if (process.env.OPENARCANUM_SOURCE_SCHEMATICS_REPORT && scenario === 'craft') {
        report.checkpoint = process.env.OPENARCANUM_SOURCE_SCHEMATICS_REPORT.replace(/\.json$/, '.checkpoint.json')
        fs.writeFileSync(report.checkpoint, JSON.stringify(saved, null, 2) + '\n', { flag: 'wx' })
      }
      assert.deepEqual(diagnostics, [])
      server.assertHealthyWorld()
      report.completed = true
      report.scenario = scenario
      report.products = input ? 6 : 3
      report.currentRecipe = 4000
      report.noCharacterPointOrExpertiseDebit = true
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
      if (temporary) fs.rmSync(temporary, { recursive: true, force: true })
      report.diagnostics = diagnostics
      t.diagnostic(JSON.stringify(report))
      if (process.env.OPENARCANUM_SOURCE_SCHEMATICS_REPORT)
        fs.writeFileSync(process.env.OPENARCANUM_SOURCE_SCHEMATICS_REPORT, JSON.stringify(report, null, 2) + '\n', {
          flag: 'wx',
        })
      if (cleanup && !report.error) throw cleanup
    }
  })
