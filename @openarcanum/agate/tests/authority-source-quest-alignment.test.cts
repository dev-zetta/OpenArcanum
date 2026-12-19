// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in original-data campaign/party replay, using trusted ScriptCampaign
// intentions. No fabricated DLG, quest definitions, rewards or object positions.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const option = (key: string) => process.env['OPENARCANUM_QUEST_ALIGNMENT_' + key]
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
const hash = (v: any) =>
  crypto
    .createHash('sha256')
    .update(JSON.stringify(canonical(v)))
    .digest('hex')
const sections = (v: any) =>
  Object.fromEntries(
    Object.keys(v)
      .filter(k => k !== 'savedAt')
      .sort()
      .map(k => [k, hash(v[k])]),
  )
test('original quest alignment rewards retain real Sogg follower flags and restore with ordered XP history', {
  skip: process.env.OPENARCANUM_QUEST_ALIGNMENT !== '1',
  timeout: 270000,
}, async t => {
  const report: any = { completed: false, diagnostics: [] }
  let server: any, pending: any
  try {
    const now = performance.now()
    t.mock.method(performance, 'now', () => now)
    const error = console.error.bind(console)
    t.mock.method(console, 'error', (...args: any[]) => {
      report.diagnostics.push(args.map(String).join(' '))
      error(...args)
    })
    const api = require(path.resolve(option('API')!))
    server = api.createAuthorityServer({
      dataPath: path.resolve(option('DATA_PATH') ?? 'local-data/worlds/arcanum-native-timed-fx-2026-11-14-v7'),
      mapId: 'Arcanum1-024-fixed',
      port: 0,
      tickMs: 1000,
      allowPause: true,
      soundDirectory: path.resolve('local-data/sound-schemes-v2'),
      pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
      nativeCombat: {
        profile: 'declared-source-native-combat-v1',
        actorId: 'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json',
      },
    })
    await server.loadWorld()
    await server.setPausedAsync({ id: 1, type: 'pause' })
    await job()
    const engine = server.scripts.engine,
      campaign = server.originalCampaign,
      social = server.originalSocial,
      game = engine.host.campaign
    assert.ok(campaign && social && game)
    const good = campaign.definition.quests.find((q: any) => q.alignmentAdjustment > 0 && q.experience > 0),
      bad = campaign.definition.quests.find((q: any) => q.alignmentAdjustment < 0 && q.experience > 0)
    assert.ok(good && bad)
    report.rewards = {
      good,
      bad,
      nonzeroQuestCount: campaign.definition.quests.filter((q: any) => q.alignmentAdjustment !== 0).length,
    }
    const sogg = [...server.world.entityManager.entities.values()].find(
      (e: any) => e.base.type === 'Npc' && e.base.prototype === 17256,
    ) as any
    assert.ok(sogg, 'real Source Sogg must be loaded')
    report.followerId = sogg.sourcePath
    const commit = (tx: any) => {
        pending = tx
        tx.commit()
        pending = null
        tx.flushEffects()
        assert.deepEqual(tx.publicationErrors, [])
      },
      alignment = () => campaign.player('0').alignment,
      reward = (q: any, fault = false) =>
        engine.prepareHostDraft((d: any) => {
          game.advanceQuest('0', q.id, 4, d)
          if (fault)
            d.enlist({
              apply() {
                throw Error('owned quest alignment late fault')
              },
              rollback() {},
            })
        }),
      write = (file: string) => {
        fs.writeFileSync(file, JSON.stringify(server.createCheckpoint()) + '\n', { flag: 'wx' })
        return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
      }
    if (option('INPUT')) {
      const bytes = fs.readFileSync(option('INPUT')!)
      const saved = JSON.parse(bytes.toString())
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), sections(saved))
      report.freshRestoreSections = Object.keys(sections(saved)).length
      report.inputSha256 = crypto.createHash('sha256').update(bytes).digest('hex')
    } else {
      // Actual character-point purchase, followed by the ordinary native admission
      // and original same-instance follower service; never move or edit an actor.
      commit(
        engine.prepareHostDraft((d: any) =>
          d.enlist(api.prepareOwnWrites(server.progression.purchaseWrites('charisma'))),
        ),
      )
      await job()
      const diagnostic = {
        dialogueId: 1,
        sourceEntry: 'owned/quest-alignment.dlg',
        sourceProfile: 'owned-quest-alignment',
        sourceSha256: 'a'.repeat(64),
        recordId: 1,
        source: { offset: 0, line: 1, column: 1 },
        fieldIndex: 6,
        fieldOffset: 0,
      }
      commit(
        engine.prepareHostDraft((d: any) => {
          social
            .draft(server.player, d)
            .effect(sogg.sourcePath, { kind: 'join', ignoreCapacity: false, successLine: 2, diagnostic })
        }),
      )
      await job()
      assert.equal(social.leaderId(sogg.sourcePath), '0')
      const before = sections(server.createCheckpoint()),
        initial = alignment()
      report.before = { alignment: initial, flags: social.readFlags(sogg.sourcePath) }
      pending = reward(good)
      pending.commit()
      assert.equal(alignment(), Math.min(1000, initial + good.alignmentAdjustment))
      pending.preflightRollback()
      pending.rollback()
      pending = null
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), before)
      report.committedUndo = true
      pending = reward(good, true)
      assert.throws(() => pending.commit(), /owned quest alignment late fault/)
      pending.rollback()
      pending = null
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), before)
      report.lateFaultRollback = true
      commit(reward(good))
      await job()
      assert.equal(alignment(), Math.min(1000, initial + good.alignmentAdjustment))
      if (option('NEXT')) report.outputSha256 = write(option('NEXT')!)
    }
    assert.equal(social.leaderId(sogg.sourcePath), '0')
    assert.equal(sogg.critter.flags.has('CheckAlignGood'), true)
    const saved = server.createCheckpoint(),
      before = sections(saved)
    report.sections = Object.keys(before).length
    const forged = structuredClone(saved)
    forged.originalCampaign.players.find((p: any) => p.id === '0').alignment++
    assert.throws(() => server.applyCheckpoint(server.validateCheckpoint(forged)))
    assert.deepEqual(sections(server.createCheckpoint()), before)
    report.invalidAlignmentRejected = true
    server.applyCheckpoint(server.validateCheckpoint(saved))
    await job()
    assert.deepEqual(sections(server.createCheckpoint()), before)
    report.sameRestore = true
    await server.advanceSimulationAsync(server.scriptTickAt + 250)
    await job()
    assert.deepEqual(sections(server.createCheckpoint()), before)
    report.pause = true
    const xp = server.progression.state.experiencePoints,
      positive = alignment()
    commit(reward(good))
    await job()
    assert.equal(alignment(), positive)
    assert.equal(server.progression.state.experiencePoints, xp)
    report.repeatNoAward = true
    commit(reward(bad))
    await job()
    assert.equal(alignment(), Math.max(-1000, positive + bad.alignmentAdjustment))
    assert.equal(sogg.critter.flags.has('CheckAlignGood'), true)
    assert.equal(sogg.critter.flags.has('CheckAlignBad'), true)
    report.after = {
      alignment: alignment(),
      flags: social.readFlags(sogg.sourcePath),
      experience: server.progression.state.experiencePoints,
    }
    const high = campaign.definition.quests.find(
      (q: any) => q.id !== good.id && q.id !== bad.id && q.experience >= 2000 && q.alignmentAdjustment > 0,
    )
    assert.ok(high, 'original alignment reward crossing a level boundary is required')
    const previousAlignment = alignment(),
      previousLevel = server.progression.state.level
    commit(reward(high))
    await job()
    assert.equal(alignment(), Math.min(1000, previousAlignment + high.alignmentAdjustment))
    assert.ok(server.progression.state.level > previousLevel)
    report.levelReward = {
      quest: high,
      beforeLevel: previousLevel,
      afterLevel: server.progression.state.level,
      alignment: alignment(),
      experience: server.progression.state.experiencePoints,
    }
    const final = server.createCheckpoint()
    server.applyCheckpoint(server.validateCheckpoint(final))
    await job()
    assert.deepEqual(sections(server.createCheckpoint()), sections(final))
    report.finalRestore = true
    await server.setPausedAsync({ id: 2, type: 'resume' })
    await server.advanceSimulationAsync(server.scriptTickAt + 250)
    await job()
    server.assertHealthyWorld()
    await server.setPausedAsync({ id: 3, type: 'pause' })
    report.liveFrame = true
    if (option('FINAL')) report.finalOutputSha256 = write(option('FINAL')!)
    assert.deepEqual(report.diagnostics, [])
    report.completed = true
  } catch (e: any) {
    report.error = {
      message: String(e?.message),
      stack: String(e?.stack),
      causes: e?.errors?.map((e: any) => String(e?.message)),
    }
    throw e
  } finally {
    try {
      pending?.rollback()
    } finally {
      try {
        if (server) {
          await server.stop()
          assert.equal(server.world.entityManager.entities.size, 0)
          assert.equal(server.timer, null)
        }
        report.teardown = true
      } finally {
        if (option('REPORT'))
          fs.writeFileSync(option('REPORT')!, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
      }
    }
  }
})
