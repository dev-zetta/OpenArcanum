// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in native admission/departure primitives through real Source Sogg.
// These are trusted phase intentions; no fabricated Follow/main-goal gate or automatic AI claim.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const option = (key: string) => process.env['OPENARCANUM_FOLLOWER_NONCOMBAT_' + key]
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
test('source voluntary departure preserves reaction semantics and real follower checkpoint state', {
  skip: process.env.OPENARCANUM_FOLLOWER_NONCOMBAT !== '1',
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
      dataPath: path.resolve('local-data/worlds/arcanum-native-timed-fx-2026-11-14-v7'),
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
      social = server.originalSocial,
      campaign = server.originalCampaign,
      sogg = [...server.world.entityManager.entities.values()].find(
        (e: any) => e.base.type === 'Npc' && e.base.prototype === 17256,
      ) as any
    assert.ok(sogg && social && campaign)
    report.followerId = sogg.sourcePath
    const commit = (tx: any) => {
        pending = tx
        tx.commit()
        pending = null
        tx.flushEffects()
        assert.deepEqual(tx.publicationErrors, [])
      },
      diagnostic = {
        dialogueId: 1,
        sourceEntry: 'owned/leader-check.dlg',
        sourceProfile: 'owned-leader-check',
        sourceSha256: 'a'.repeat(64),
        recordId: 1,
        source: { offset: 0, line: 1, column: 1 },
        fieldIndex: 6,
        fieldOffset: 0,
      },
      check = (fault = false) =>
        engine.prepareHostDraft((d: any) => {
          report.warningReaction = social.readNativeAgendaReaction(sogg.sourcePath, d)
          assert.equal(report.warningReaction, 33)
          assert.equal(social.readFollowerAdmission(sogg.sourcePath, d), 0, 'warning band still permits following')
          social.draft(server.player, d).effect(sogg.sourcePath, { kind: 'reaction-delta', delta: -20, diagnostic })
          assert.equal(social.readNativeAgendaReaction(sogg.sourcePath, d), 13)
          assert.equal(social.readFollowerAdmission(sogg.sourcePath, d), 3)
          assert.equal(social.stageFollowerDeparture(sogg.sourcePath, d), true)
          assert.equal(social.leaderId(sogg.sourcePath, d), null)
          assert.equal(social.readFlags(sogg.sourcePath, d).npcFlags & 0x428, 0x20)
          assert.equal(social.readNativeAgendaReaction(sogg.sourcePath, d), 13, 'no additional timeout penalty')
          if (fault)
            d.enlist({
              apply() {
                throw Error('owned source noncombat departure late fault')
              },
              rollback() {},
            })
        })
    if (option('INPUT')) {
      const bytes = fs.readFileSync(option('INPUT')!),
        saved = JSON.parse(bytes.toString())
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), sections(saved))
      report.inputSha256 = crypto.createHash('sha256').update(bytes).digest('hex')
      report.freshRestore = true
    } else {
      commit(
        engine.prepareHostDraft((d: any) => {
          d.enlist(api.prepareOwnWrites(server.progression.purchaseWrites('charisma')))
        }),
      )
      await job()
      commit(
        engine.prepareHostDraft((d: any) => {
          social
            .draft(server.player, d)
            .effect(sogg.sourcePath, { kind: 'join', ignoreCapacity: false, successLine: 2, diagnostic })
        }),
      )
      await job()
      // Use actual original positive and negative rewards to mark alignment.
      const good = campaign.definition.quests.find((q: any) => q.alignmentAdjustment > 0 && q.experience > 0),
        bad = campaign.definition.quests.find((q: any) => q.alignmentAdjustment < 0 && q.experience > 0)
      assert.ok(good && bad)
      report.rewards = { good, bad }
      commit(
        engine.prepareHostDraft((d: any) => {
          engine.host.campaign.advanceQuest('0', good.id, 4, d)
          engine.host.campaign.advanceQuest('0', bad.id, 4, d)
          // An authored reaction intention, with actual Source memory and packet;
          // never replace original actor stats, positions, packet or quest rows.
          social.draft(server.player, d).effect(sogg.sourcePath, { kind: 'reaction-delta', delta: -10, diagnostic })
        }),
      )
      await job()
    }
    assert.equal(social.leaderId(sogg.sourcePath), '0')
    const before = server.createCheckpoint(),
      beforeSections = sections(before)
    report.before = { alignment: campaign.player('0').alignment, flags: social.readFlags(sogg.sourcePath) }
    assert.equal(report.before.flags.critterFlags2 & 0x07000000, 0x07000000)
    assert.equal(sogg.critter.flags.has('CheckReactionBad'), true)
    assert.equal(sogg.critter.flags.has('CheckAlignGood'), true)
    assert.equal(sogg.critter.flags.has('CheckAlignBad'), true)
    if (option('NEXT')) {
      fs.writeFileSync(option('NEXT')!, JSON.stringify(before) + '\n', { flag: 'wx' })
      report.outputSha256 = crypto
        .createHash('sha256')
        .update(fs.readFileSync(option('NEXT')!))
        .digest('hex')
    }
    pending = check()
    pending.commit()
    assert.equal(sogg.npc.flags.has('Jilted'), true)
    pending.preflightRollback()
    pending.rollback()
    pending = null
    await job()
    assert.deepEqual(sections(server.createCheckpoint()), beforeSections)
    report.committedUndo = true
    pending = check(true)
    assert.throws(() => pending.commit(), /owned source noncombat departure late fault/)
    pending.rollback()
    pending = null
    await job()
    assert.deepEqual(sections(server.createCheckpoint()), beforeSections)
    report.lateFaultRollback = true
    commit(check())
    await job()
    report.after = {
      alignment: campaign.player('0').alignment,
      flags: social.readFlags(sogg.sourcePath),
      leaderId: social.leaderId(sogg.sourcePath),
    }
    assert.equal(report.after.flags.critterFlags2 & 0x07000000, 0x07000000)
    assert.equal(report.after.flags.npcFlags, report.before.flags.npcFlags | 32)
    assert.equal(report.after.leaderId, null)
    assert.equal(sogg.npc.flags.has('Jilted'), true)
    const saved = server.createCheckpoint(),
      afterSections = sections(saved)
    report.sections = Object.keys(afterSections).length
    server.applyCheckpoint(server.validateCheckpoint(saved))
    await job()
    assert.deepEqual(sections(server.createCheckpoint()), afterSections)
    report.sameRestore = true
    await server.advanceSimulationAsync(server.scriptTickAt + 250)
    await job()
    assert.deepEqual(sections(server.createCheckpoint()), afterSections)
    report.pause = true
    await server.setPausedAsync({ id: 2, type: 'resume' })
    await server.advanceSimulationAsync(server.scriptTickAt + 250)
    await job()
    server.assertHealthyWorld()
    await server.setPausedAsync({ id: 3, type: 'pause' })
    report.liveFrame = true
    if (option('FINAL')) {
      fs.writeFileSync(option('FINAL')!, JSON.stringify(server.createCheckpoint()) + '\n', { flag: 'wx' })
      report.finalOutputSha256 = crypto
        .createHash('sha256')
        .update(fs.readFileSync(option('FINAL')!))
        .digest('hex')
    }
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
