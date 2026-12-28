// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in genuine Source world. Retail assets remain private local inputs.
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
// Public resume/pause advances calendar, resource timers and native clocks.
// Full54-section transaction undo is checked separately while paused.
const purchaseSections = (v: any) =>
  Object.fromEntries(
    Object.entries(sections(v)).filter(([k]) => ['character', 'ownership', 'originalExpertiseEffects'].includes(k)),
  )
const failure = (e: unknown): unknown =>
  e instanceof Error
    ? { message: e.message, stack: e.stack, ...(e.cause ? { cause: failure(e.cause) } : {}) }
    : String(e)
// Run one named scenario per fresh process; the full combined Source fixture
// exceeded its512MiB test heap after repeated checkpoint graphs on2026-11-14.
for (const scenario of [
  'herbology',
  'chemistry',
  'electrical',
  'explosives',
  'gunsmithy',
  'mechanical',
  'smithy',
  'therapeutics',
  'mixed',
  'manuals',
  'restore',
])
  test('Source technical learning ' + scenario, {
    skip: process.env.OPENARCANUM_SOURCE_DEGREES !== '1',
    timeout: 270000,
  }, async t => {
    const report: any = {
        completed: false,
        scope:
          'Genuine Pc16086 Source world, actual starting inventory, public learning/skill/attribute commands and private expertise. Higher-INT budget uses a controlled invocation of recovered quest completion entry1891:4, not a witnessed full quest route. This starting inventory is unworn; nonempty Wield/light consequences remain unsupported. No respec, NPC learning, crafting or Wine parity claimed.',
      },
      diagnostics: string[] = [],
      publicFrames: string[] = []
    let server: any, client: any, observer: any
    try {
      // Learning has no elapsed-time requirement. Hold only the harness wall clock
      // so repeated purchase/rewind cases cannot also trigger unrelated NPC births.
      const wall = performance.now()
      t.mock.method(performance, 'now', () => wall)
      report.commandElapsedTimeMs = 0
      const api = require(path.resolve(process.env.OPENARCANUM_SOURCE_DEGREES_API!)),
        input = process.env.OPENARCANUM_SOURCE_DEGREES_CHECKPOINT
      assert.equal(!!input, scenario === 'restore')
      report.scenario = scenario
      server = api.createAuthorityServer({
        dataPath: path.resolve(process.env.OPENARCANUM_SOURCE_DEGREES_DATA!),
        scriptManifestPath: path.resolve(process.env.OPENARCANUM_SOURCE_DEGREES_SCRIPTS!),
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
        if (publicFrames.length > 16) publicFrames.shift()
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
      for (const [i, type] of ['character', 'learn-discipline'].entries()) {
        const rejected = await observer.timeout(10000).emitWithAck('authority:command', {
          version: api.AUTHORITY_PROTOCOL_VERSION,
          id: i + 1,
          actorId: '0',
          type,
          ...(type === 'learn-discipline' ? { disciplineId: 'chemistry', expectedRevision: server.revision } : {}),
        })
        assert.equal(rejected.ok, false)
        assert.equal(rejected.code, 'FORBIDDEN')
      }
      report.observerReadAndLearningRefused = true
      const engine = server.scripts.engine,
        current = () => server.createCheckpoint(),
        commit = (tx: any) => {
          tx.commit()
          tx.flushEffects()
          server.publish()
        },
        character = async () => {
          const r = await client.character('0')
          assert.equal(r.ok, true, JSON.stringify(r))
          assert.ok(r.result.disciplines)
          return r.result
        },
        inventory = async () => {
          const r = await client.inventory('0')
          assert.equal(r.ok, true, JSON.stringify(r))
          assert.ok(r.result.expertise)
          return r.result
        },
        mutate = async (fn: () => Promise<any>, ok = true) => {
          assert.equal((await client.resume('0')).ok, true)
          let r: any
          try {
            r = await fn()
          } catch (e: any) {
            if (ok) throw e
            r = { ok: false, code: e.code, message: e.message }
          }
          assert.equal(r.ok, ok, JSON.stringify(r))
          assert.equal((await client.pause('0')).ok, true)
          await job()
          server.assertHealthyWorld()
          return r
        },
        restored = async (saved: any) => {
          server.applyCheckpoint(server.validateCheckpoint(saved))
          await job()
          server.assertHealthyWorld()
          assert.deepEqual(sections(current()), sections(saved))
          await job()
        },
        aptitude = async () => {
          let result: any
          commit(
            engine.prepareDraft((draft: any) => {
              const terms = api.readAuthorityResourceSourceAptitudeTerms(server.resources, server.player, draft)
              result = {
                technologyPoints: terms.technologyPoints,
                value: api.evaluateOriginalSourceAptitude(terms, () => 0),
              }
            }),
          )
          await job()
          return result
        }
      if (input) {
        const saved = JSON.parse(fs.readFileSync(input, 'utf8'))
        await restored(saved)
        report.freshRestoreSections = 54
        assert.equal((await character()).disciplines.rows[1].degree, 2)
        assert.equal((await inventory()).expertise.values[1], 31)
        const before = await character()
        await mutate(() => client.learnDiscipline('0', 'chemistry', server.revision))
        const after = await character()
        assert.equal(after.unspentPoints, before.unspentPoints - 1)
        assert.equal(after.disciplines.rows[1].degree, 3)
        assert.equal(after.skills.technologyPoints, before.skills.technologyPoints + 1)
        assert.equal((await inventory()).expertise.values[1], 46)
        report.freshServerCanContinueLearning = true
      } else {
        const baseline = current()
        await job()
        assert.equal(baseline.version, 81)
        assert.equal(Object.keys(sections(baseline)).length, 54)
        assert.deepEqual(baseline.character.disciplines, Array(8).fill(0))
        assert.equal(baseline.character.unspentPoints, 5)
        const worn = server.ownership.inventoryOwnerView(server.player.sourcePath).entries.filter((r: any) => {
          const slot = server.ownership.itemView(r.id).invLocation
          return slot >= 1000 && slot <= 1008
        })
        assert.equal(worn.length, 0)
        report.actualWornItems = []
        // Both injected faults occur after the real owner has staged the purchase.
        // The second occurs after commit, while the command still owns undo.
        for (const committed of scenario === 'mixed' ? [false, true] : []) {
          const original = engine.prepareDraft
          engine.prepareDraft = function (body: any, ...rest: any[]) {
            const tx = original.call(
              this,
              (draft: any) => {
                body(draft)
                if (!committed) throw Error('owned late learning fault')
              },
              ...rest,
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
            const r = server.buyTechnical({
              type: 'learn-discipline',
              disciplineId: 'chemistry',
              id: server.lastCommandId + 1,
              actorId: '0',
              expectedRevision: server.revision,
            })
            assert.equal(r.ok, false)
            assert.match(r.message, /owned .*learning fault/)
          } finally {
            engine.prepareDraft = original
          }
          assert.deepEqual(sections(current()), sections(baseline))
          await job()
        }
        if (scenario === 'mixed') report.lateFaultAndCommittedUndoSections = 54
        const learned: any[] = []
        for (const row of api.TECHNICAL_DISCIPLINES) {
          if (row.id !== scenario) continue
          await restored(baseline)
          for (let degree = 1; degree <= 2; degree++) {
            const response = await mutate(() => client.learnDiscipline('0', row.id, server.revision)),
              c = await character(),
              held = await inventory()
            assert.equal(c.disciplines.rows[row.nativeId].degree, degree)
            assert.equal(c.unspentPoints, 5 - degree)
            assert.equal(c.skills.technologyPoints, degree)
            assert.equal(held.expertise.values[row.nativeId], degree * 10)
            assert.deepEqual(response.result.inventory.expertise, held.expertise)
            assert.deepEqual(await aptitude(), {
              technologyPoints: degree,
              value: -5 * degree - (degree === 2 ? 1 : 0),
            })
          }
          const saved = current(),
            before = purchaseSections(saved)
          await job()
          const rejected = await mutate(() => client.learnDiscipline('0', row.id, server.revision), false)
          assert.equal(rejected.code, 'DISCIPLINE_INTELLIGENCE')
          assert.deepEqual(purchaseSections(current()), before)
          await job()
          learned.push({
            id: row.id,
            degrees: 2,
            cp: 2,
            technologyPoints: 2,
            expertise: 20,
            thirdDegreeRequiresIntelligence: 11,
          })
        }
        report.verifiedDisciplines = learned
        if (scenario === 'mixed') {
          await restored(baseline)
          await mutate(() => client.buySkill('0', 'repair', server.revision))
          assert.equal((await character()).skills.technologyPoints, 1)
          await mutate(() => client.learnDiscipline('0', 'chemistry', server.revision))
          assert.equal((await character()).skills.technologyPoints, 2)
          assert.equal((await character()).unspentPoints, 3)
          await mutate(() => client.buySkill('0', 'melee', server.revision))
          assert.equal((await character()).skills.technologyPoints, 2)
          assert.equal((await character()).unspentPoints, 2)
          report.skillsAndDegreesShareTechnologyAndCp = true
          const noCp = current()
          await job()
          await mutate(() => client.learnDiscipline('0', 'herbology', server.revision))
          await mutate(() => client.learnDiscipline('0', 'electrical', server.revision))
          const empty = current()
          await job()
          const refused = await mutate(() => client.learnDiscipline('0', 'mechanical', server.revision), false)
          assert.equal(refused.code, 'INSUFFICIENT_POINTS')
          assert.deepEqual(purchaseSections(current()), purchaseSections(empty))
          await job()
          await restored(noCp)
          const saved = sections(current())
          await job()
          await assert.rejects(client.learnDiscipline('0', 'chemistry', server.revision))
          assert.deepEqual(sections(current()), saved)
          await job()
          report.pausedIntentRefused = true
          await mutate(() => client.learnDiscipline('0', 'chemistry', server.revision - 1), false)
          assert.deepEqual(purchaseSections(current()), purchaseSections(noCp))
          await job()
          report.staleIntentRefused = true
        }
        if (scenario === 'manuals') {
          await restored(baseline)
          // Use the real book first, then exercise its recovered completion entry.
          const at = [server.player.base.location.x, server.player.base.location.y]
          let book = '',
            manual = ''
          commit(
            engine.prepareDraft((draft: any) => {
              book = server.itemBirths.create(14070, 'Arcanum1-024-fixed', at, draft)
              manual = server.itemBirths.create(15188, 'Arcanum1-024-fixed', at, draft)
            }),
          )
          await job()
          await mutate(() => client.pickup('0', book, server.revision))
          await mutate(() => client.useItem('0', book, '0', server.revision))
          assert.equal((await character()).experiencePoints, 0)
          assert.equal(server.originalCampaign.questState('0', 1103), 2)
          commit(
            engine.prepareDraft((draft: any) => {
              const binding = draft.attachmentBinding(book + '#1')
              assert.equal(binding?.scriptId, 'arcanum:1891')
              draft.invoke({
                scriptId: binding.scriptId,
                attachmentId: binding.id,
                attachmentPoint: 1,
                entryLine: 4,
                attacheeId: book,
                triggererId: '0',
                playerId: '0',
              })
            }),
          )
          await job()
          assert.equal(server.originalCampaign.questState('0', 1103), 4)
          report.controlledOriginalCompletionEntry = { script: 1891, entryLine: 4 }
          // Native gamequest1103 selects tier25: xp_quest25=8500 at difficulty1.
          assert.equal((await character()).experiencePoints, 8500)
          assert.equal((await character()).level, 4)
          assert.equal((await character()).unspentPoints, 8)
          for (let i = 0; i < 3; i++) await mutate(() => client.buyAttribute('0', 'intelligence', server.revision))
          for (let i = 0; i < 2; i++) await mutate(() => client.learnDiscipline('0', 'chemistry', server.revision))
          assert.equal((await inventory()).expertise.values[1], 20)
          await mutate(() => client.pickup('0', manual, server.revision))
          assert.equal((await inventory()).expertise.values[1], 31)
          assert.equal(engine.peekBinding(manual + '#21').counters[0], 11)
          // All births exist before this baseline, so checkpoint equality is exact.
          const beforeThird = current()
          await job()
          await mutate(() => client.learnDiscipline('0', 'chemistry', server.revision))
          const degree = await character()
          assert.equal(degree.attributes.find((r: any) => r.id === 'intelligence').value, 11)
          assert.equal(degree.disciplines.rows[1].degree, 3)
          assert.equal((await inventory()).expertise.values[1], 46)
          const checkpoint = current()
          await job()
          for (const alter of [
            (v: any) => v.character.disciplines[1]++,
            (v: any) => v.character.skills.technologyPoints++,
            (v: any) => v.character.unspentPoints++,
            (v: any) => v.character.history.reverse(),
          ]) {
            const wrong = structuredClone(checkpoint)
            alter(wrong)
            assert.throws(() => server.validateCheckpoint(wrong))
            assert.deepEqual(sections(current()), sections(checkpoint))
            await job()
          }
          report.forgedDegreesTechnologyCpAndHistoryRejected = true
          await restored(beforeThird)
          assert.equal((await inventory()).expertise.values[1], 31)
          report.sameServerRestoreSections = 54
          report.restoreExpected = { chemistry: 2, expertise: 31, unspentPoints: 3 }
          report.originalQuestReward = { id: 1103, tier: 25, experience: 8500, level: 4, cpBeforePurchases: 8 }
          report.questEarnedCpAndIntelligence11 = true
          report.manualAddsCurrentIntelligence = true
        }
      }
      for (const frame of publicFrames) {
        assert.equal(frame.includes('original-technical-disciplines-v1'), false)
        assert.equal(frame.includes('original-expertise-v1'), false)
      }
      report.ownerPrivateDegreesAndExpertise = true
      assert.deepEqual(diagnostics, [])
      report.completed = true
      report.versions = { world: 81, protocol: api.AUTHORITY_PROTOCOL_VERSION, rules: api.CHECKPOINT_RULES_VERSION }
      if (process.env.OPENARCANUM_SOURCE_DEGREES_REPORT) {
        report.checkpoint = process.env.OPENARCANUM_SOURCE_DEGREES_REPORT.replace(/\.json$/, '.checkpoint.json')
        fs.writeFileSync(report.checkpoint, JSON.stringify(current(), null, 2) + '\n', { flag: 'wx' })
      }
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
      if (process.env.OPENARCANUM_SOURCE_DEGREES_REPORT)
        fs.writeFileSync(process.env.OPENARCANUM_SOURCE_DEGREES_REPORT, JSON.stringify(report, null, 2) + '\n', {
          flag: 'wx',
        })
      if (cleanup && !report.error) throw cleanup
    }
  })
