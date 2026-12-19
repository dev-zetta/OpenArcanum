// SPDX-License-Identifier: GPL-3.0-or-later
// Private original data. The committed prefix below is a trusted component
// producer, not public Use, native Goal admission or EyeCandy acceptance.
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
test('Source Invigorator components use genuine effect and healing owners atomically', {
  skip: process.env.OPENARCANUM_SOURCE_INVIGORATOR_COMPONENTS !== '1',
  timeout: 270000,
}, async t => {
  const report: any = {
      completed: false,
      scope:
        'Actual Source birth/public pickup and consumed run. Real189 runtime reaches the unsupported FX after25 effect additions and both heals, then rolls back. A separate trusted prefix producer verifies committed resources, undo and save/load. No public Use, complete Begin/End, FX, Wine or performance acceptance.',
    },
    diagnostics: string[] = []
  let server: any, client: any
  try {
    const wall = performance.now()
    t.mock.method(performance, 'now', () => wall)
    const api = require(path.resolve(process.env.OPENARCANUM_SOURCE_INVIGORATOR_COMPONENTS_API!))
    server = api.createAuthorityServer({
      dataPath: path.resolve(process.env.OPENARCANUM_SOURCE_INVIGORATOR_COMPONENTS_DATA!),
      scriptManifestPath: path.resolve(process.env.OPENARCANUM_SOURCE_INVIGORATOR_COMPONENTS_SCRIPTS!),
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
      engine = server.scripts.engine,
      runs = server.originalSpellRuns,
      backend = server.sourceSpellWorld.backend,
      target = [...server.world.entityManager.entities.values()].find(
        (e: any) =>
          e.sourcePath === 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json',
      ),
      read = (draft?: any) => api.readAuthorityResourceActor(server.resources, target, draft),
      count = (draft?: any) =>
        server.resources.readOriginalEffects(target, draft).filter((r: any) => r.id === 318).length,
      publish = (tx: any) => {
        tx.commit()
        tx.flushEffects()
        assert.deepEqual(tx.publicationErrors, [])
        server.publish()
      }
    assert.ok(target)
    assert.equal(count(), 0)
    const base = read()
    report.baseline = base
    const input = process.env.OPENARCANUM_SOURCE_INVIGORATOR_COMPONENTS_INPUT
    if (input) {
      const saved = JSON.parse(fs.readFileSync(input, 'utf8'))
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(sections(current()), sections(saved))
      await job()
      assert.equal(count(), 25)
      assert.equal(read().hitPoints, base.hitPoints + 25)
      assert.equal(read().fatiguePoints, base.fatiguePoints + 25)
      api.assertAuthorityOriginalTimedSpellComponentOwner(server, backend)
      report.freshRestoreSections = 54
    } else {
      let id = ''
      publish(
        engine.prepareDraft((draft: any) => {
          id = server.itemBirths.create(
            10114,
            'Arcanum1-024-fixed',
            [server.player.base.location.x, server.player.base.location.y],
            draft,
          )
        }),
      )
      await job()
      await client.resume('0')
      try {
        assert.equal((await client.pickup('0', id, server.revision)).ok, true)
      } finally {
        await client.pause('0')
        await job()
      }
      const before = sections(current()),
        consume = (draft: any) => {
          const item = server.world.entityManager.entities.get(id),
            [invocation] = runs.captureUiItemUsed(item, target, draft),
            token = runs.stageAdmittedRun(invocation, draft)
          runs.stageConsumed(item, draft)
          server.items.destroy(id, draft, {
            scriptId: 'engine:owned-invigorator-components',
            attacheeId: id,
            triggererId: '0',
            playerId: '0',
          })
          return token
        }
      // Authenticating the actual Server and private run precedes actor suppliers.
      let supplierReads = 0
      const foreign = new Proxy(
        {},
        {
          get() {
            supplierReads++
            throw Error('foreign supplier')
          },
        },
      )
      assert.throws(() => api.assertAuthorityOriginalTimedSpellComponentOwner(foreign, backend))
      assert.equal(supplierReads, 0)
      assert.throws(() => api.assertAuthorityOriginalTimedSpellComponentOwner(server, foreign))
      assert.equal(supplierReads, 0)
      assert.throws(() =>
        engine.prepareDraft((draft: any) =>
          api.stageAuthorityOriginalTimedSpellComponent(server, backend, {}, foreign, 'hp', draft),
        ),
      )
      assert.equal(supplierReads, 0)
      {
        const previous = server.originalSpellRuns
        server.originalSpellRuns = foreign
        try {
          assert.throws(
            () => api.assertAuthorityOriginalTimedSpellComponentOwner(server, backend),
            /paired timed component run owner/,
          )
        } finally {
          server.originalSpellRuns = previous
        }
        assert.equal(supplierReads, 0)
      }
      {
        const previous = server.itemSpellContent
        server.itemSpellContent = foreign
        try {
          assert.throws(
            () => api.assertAuthorityOriginalTimedSpellComponentOwner(server, backend),
            /timed component factory/,
          )
        } finally {
          server.itemSpellContent = previous
        }
        assert.equal(supplierReads, 0)
      }
      assert.throws(
        () =>
          engine.prepareDraft((draft: any) => {
            const token = consume(draft)
            api.stageAuthorityOriginalTimedSpellComponent(server, backend, token, target, 'add', draft)
          }),
        /component phase/,
      )
      await job()
      assert.deepEqual(sections(current()), before)
      await job()
      report.foreignOwnerAndPhaseRejections = 6
      let reached = ''
      assert.throws(
        () =>
          engine.prepareDraft((draft: any) => {
            const token = consume(draft)
            api.beginAuthorityOriginalRetainedTimedRun(server.originalSpellCasting, token, draft)
          }),
        (error: any) => {
          reached = String(error.message)
          return /12458/.test(reached) && /eye-candy/i.test(reached)
        },
      )
      await job()
      assert.deepEqual(sections(current()), before)
      await job()
      assert.equal(count(), 0)
      report.runtimeFault = reached
      report.runtimeLateFaultSections = 54
      let retained: any
      const prefix = (lateFault = false) =>
        engine.prepareDraft((draft: any) => {
          retained = consume(draft)
          runs.stageBegin(retained, draft)
          for (let i = 0; i < 25; i++) backend.invigoratorEffect(retained, target, 318, 6, draft)
          assert.equal(count(draft), 25)
          const added = read(draft)
          assert.equal(added.maxHitPoints, base.maxHitPoints + 25)
          assert.equal(added.maxFatigue, base.maxFatigue + 25)
          assert.equal(added.hitPoints, base.hitPoints)
          assert.equal(added.fatiguePoints, base.fatiguePoints)
          backend.invigoratorHeal(retained, target, 25, server.player, 0, 0, draft)
          assert.equal(read(draft).hitPoints, base.hitPoints + 25)
          assert.equal(read(draft).fatiguePoints, base.fatiguePoints)
          backend.invigoratorHeal(retained, target, 25, server.player, 0, 4, draft)
          assert.equal(read(draft).fatiguePoints, base.fatiguePoints + 25)
          assert.equal(runs.stageDuration(retained, draft), true)
          if (lateFault)
            draft.enlist({
              apply() {
                throw Error('owned Invigorator prefix apply fault')
              },
              rollback() {},
            })
        })
      {
        const undo = prefix()
        undo.commit()
        assert.equal(count(), 25)
        undo.preflightRollback()
        undo.rollback()
      }
      await job()
      assert.deepEqual(sections(current()), before)
      await job()
      report.committedUndoSections = 54
      {
        const failed = prefix(true)
        assert.throws(() => failed.commit(), /owned Invigorator prefix apply fault/)
        failed.rollback()
      }
      await job()
      assert.deepEqual(sections(current()), before)
      await job()
      report.lateApplyFaultSections = 54
      publish(prefix())
      await job()
      assert.equal(count(), 25)
      assert.equal(read().hitPoints, base.hitPoints + 25)
      assert.equal(read().fatiguePoints, base.fatiguePoints + 25)
      const active = current(),
        activeSections = sections(active)
      await job()
      assert.equal(active.originalSpellRuns.runs.length, 1)
      assert.equal(active.originalSpellRuns.runs[0].lifetime.timers[0].mode, 1)
      report.activePrefix = read()
      report.activePrefixCount = 25
      // A trusted End producer isolates removal from the still-gated FX/runtime
      // callback. It must use the same run and remove exactly its25 first matches.
      publish(
        engine.prepareDraft((draft: any) => {
          runs.stageEnd(retained, draft)
          for (let i = 0; i < 25; i++) backend.invigoratorEffect(retained, target, 318, null, draft)
          runs.stageRetire(retained, draft)
        }),
      )
      await job()
      assert.equal(count(), 0)
      assert.equal(read().maxHitPoints, base.maxHitPoints)
      assert.equal(read().maxFatigue, base.maxFatigue)
      report.removalCount = 25
      server.applyCheckpoint(server.validateCheckpoint(active))
      await job()
      assert.deepEqual(sections(current()), activeSections)
      await job()
      report.sameServerRestoreSections = 54
      fs.writeFileSync(
        process.env.OPENARCANUM_SOURCE_INVIGORATOR_COMPONENTS_CHECKPOINT!,
        JSON.stringify(current()) + '\n',
        { flag: 'wx' },
      )
    }
    server.assertHealthyWorld()
    assert.deepEqual(diagnostics, [])
    report.completed = true
    report.rules = api.CHECKPOINT_RULES_VERSION
  } catch (e) {
    report.error = e instanceof Error ? { message: e.message, stack: e.stack, cause: String(e.cause) } : String(e)
    throw e
  } finally {
    client?.close()
    try {
      if (server) {
        await server.stop()
        assert.equal(server.world.entityManager.entities.size, 0)
        assert.equal(server.assetLoader.archives.length, 0)
        assert.equal(server.timer, null)
      }
      report.cleanTeardown = true
    } finally {
      report.diagnostics = diagnostics
      t.diagnostic(JSON.stringify(report))
      if (process.env.OPENARCANUM_SOURCE_INVIGORATOR_COMPONENTS_REPORT)
        fs.writeFileSync(
          process.env.OPENARCANUM_SOURCE_INVIGORATOR_COMPONENTS_REPORT,
          JSON.stringify(report, null, 2) + '\n',
          { flag: 'wx' },
        )
    }
  }
})
