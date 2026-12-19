// SPDX-License-Identifier: GPL-3.0-or-later
// Real initial MOB injuries, editable owned TS and genuine world time passage.
// No live wound, calendar, roll or saved-resource value is patched for success.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const option = (key: string) => process.env['OPENARCANUM_NPC_RESOURCES_' + key]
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
test('independent NPCs heal through owned TS and retain original recovery queues across restore', {
  skip: option('ENABLED') !== '1',
  timeout: 270000,
}, async t => {
  const report: any = { completed: false, diagnostics: [] }
  let server: any, pending: any
  try {
    const api = require(path.resolve(option('API')!)),
      error = console.error.bind(console)
    t.mock.method(console, 'error', (...a: any[]) => {
      report.diagnostics.push(a.map(String).join(' '))
      error(...a)
    })
    server = api.createAuthorityServer({
      dataPath: path.resolve(option('DATA')!),
      mapId: 'Arcanum1-024-fixed',
      port: 0,
      tickMs: 1000,
      allowPause: true,
      soundDirectory: path.resolve('local-data/sound-schemes-v2'),
      pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
    })
    await server.start()
    clearInterval(server.timer)
    server.timer = null
    await server.setPausedAsync({ id: 1, type: 'pause' })
    await job()
    const world = server.sourceSpellWorld,
      engine = server.scripts.engine,
      actors = [...server.world.entityManager.entities.values()] as any[],
      hp = actors.find(
        a => a.sourcePath === 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json',
      ),
      ft = actors.find(
        a => a.sourcePath === 'Arcanum1-024-fixed/Sector/1315/1407/Npc/326EEB53-FFE5-11D3-8F1D-00E02920220C.json',
      ),
      reading = (a: any) => api.readAuthorityResourceActor(server.resources, a),
      timers = () =>
        engine
          .snapshot()
          .scheduled.filter((r: any) => ['original-resting', 'original-fatigue'].includes(r.event?.kind)),
      snapshot = () => sections(server.createCheckpoint()),
      commit = (tx: any) => {
        pending = tx
        tx.commit()
        pending = null
        tx.flushEffects()
        assert.deepEqual(tx.publicationErrors, [])
      },
      prepare = (entryLine: number, target: any) =>
        engine.prepare({
          scriptId: 'owned:npc-resources',
          entryLine,
          attachmentPoint: 1,
          triggererId: target.sourcePath,
          attacheeId: null,
          extraId: null,
          playerId: '0',
        }),
      pass = async (ms: number) => {
        await server.setPausedAsync({ id: 2, type: 'resume' })
        assert.equal((await server.passGameTimeAsync(ms)).advancedGameMs, ms)
        await job()
        await server.setPausedAsync({ id: 3, type: 'pause' })
        await job()
        server.assertHealthyWorld()
      }
    assert.ok(hp && ft)
    assert.equal(server.options.nativeCombat, undefined)
    assert.equal(server.options.npcMotion, undefined)
    assert.equal(server.createCheckpoint().originalNativeCombat, null)
    if (option('INPUT')) {
      const saved = JSON.parse(fs.readFileSync(option('INPUT')!, 'utf8'))
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(snapshot(), sections(saved))
      report.freshRestored = true
    } else {
      report.initial = { hp: reading(hp), ft: reading(ft) }
      assert.equal(report.initial.hp.maxHitPoints - report.initial.hp.hitPoints, 3)
      assert.equal(report.initial.ft.maxFatigue - report.initial.ft.fatiguePoints, 4)
      assert.deepEqual(timers(), [])
      // A genuine second constructor still cannot replace the installed owner.
      const duplicate = new api.NpcResources(server, world, hp)
      try {
        assert.throws(() => duplicate.initialize())
      } finally {
        duplicate.dispose()
      }
      // The SDK materializes the owned module's default data namespace on its
      // first successful invocation. Warm that namespace before whole-save no-op
      // comparisons; this must not create injuries or recovery timers.
      commit(prepare(5, hp))
      await job()
      assert.deepEqual(reading(hp), report.initial.hp)
      assert.deepEqual(timers(), [])
      const before = snapshot()
      assert.throws(() => prepare(3, hp))
      await job()
      assert.deepEqual(snapshot(), before)
      report.unsupportedDamageRollback = true
      pending = prepare(0, hp)
      pending.rollback()
      pending = null
      await job()
      assert.deepEqual(snapshot(), before)
      report.healingRollback = true
      commit(prepare(5, hp))
      commit(prepare(5, ft))
      await job()
      assert.deepEqual(snapshot(), before)
      commit(prepare(0, hp))
      commit(prepare(1, ft))
      await job()
      assert.equal(reading(hp).hitPoints, report.initial.hp.hitPoints + 1)
      assert.equal(reading(ft).fatiguePoints, report.initial.ft.fatiguePoints + 2)
      assert.equal(
        timers().filter((r: any) => r.event.kind === 'original-resting' && r.event.holderId === hp.sourcePath).length,
        1,
      )
      assert.equal(
        timers().filter((r: any) => r.event.kind === 'original-fatigue' && r.event.holderId === ft.sourcePath).length,
        1,
      )
      report.healed = { hp: reading(hp), ft: reading(ft), timers: timers() }
      const saved = server.createCheckpoint(),
        healedSections = snapshot()
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(snapshot(), healedSections)
      report.restored = true
      if (option('SAVE')) fs.writeFileSync(option('SAVE')!, JSON.stringify(server.createCheckpoint()) + '\n')
    }
    const hpBefore = reading(hp),
      ftBefore = reading(ft)
    assert.equal(timers().length, 2)
    await pass(80000)
    assert.equal(reading(ft).fatiguePoints, ftBefore.maxFatigue)
    assert.equal(reading(hp).hitPoints, hpBefore.hitPoints)
    assert.equal(timers().length, 1)
    report.fatigueRecovered = true
    await pass(3520000)
    assert.equal(reading(hp).hitPoints, hpBefore.maxHitPoints)
    report.healthRecovered = true
    // Native recovery may have preserved one already-queued event on full heal;
    // consume it through the real clock, rather than deleting it in the harness.
    if (timers().length) await pass(3600000)
    assert.deepEqual(timers(), [])
    assert.equal(hp.base.health.damage, 3)
    assert.equal(ft.critter.fatigue.damage, 4)
    report.after = { hp: reading(hp), ft: reading(ft) }
    const settled = server.createCheckpoint(),
      before = snapshot()
    server.applyCheckpoint(server.validateCheckpoint(settled))
    await job()
    assert.deepEqual(snapshot(), before)
    report.checkpointSections = Object.keys(before).length
    report.settledRestored = true
    server.assertHealthyWorld()
    assert.deepEqual(report.diagnostics, [])
    report.completed = true
  } finally {
    pending?.rollback()
    if (server) {
      await server.stop()
      assert.equal(server.world.entityManager.entities.size, 0)
      assert.equal(server.assetLoader.archives.length, 0)
      report.stopped = true
    }
    if (option('REPORT')) fs.writeFileSync(option('REPORT')!, JSON.stringify(report, null, 2) + '\n')
  }
})
