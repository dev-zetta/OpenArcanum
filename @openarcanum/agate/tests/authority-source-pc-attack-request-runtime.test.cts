// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in constructor/cleanup integration. No simulation frame is advanced:
// selected-target damage and active standalone attack saves remain separate.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const option = (key: string) => process.env['OPENARCANUM_PC_ATTACK_REQUEST_' + key]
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
test('PC attack requests and reverse cleanup own selected Source NPCs without a Native peer', {
  skip: option('ENABLED') !== '1',
  timeout: 270000,
}, async t => {
  const report: any = { completed: false, diagnostics: [], actors: [] }
  let server: any, pending: any
  try {
    const api = require(path.resolve(option('API')!)),
      motion = option('MOTION') === '1',
      error = console.error.bind(console)
    t.mock.method(console, 'error', (...args: any[]) => {
      report.diagnostics.push(args.map(String).join(' '))
      error(...args)
    })
    server = api.createAuthorityServer({
      dataPath: path.resolve(option('DATA')!),
      mapId: 'Arcanum1-024-fixed',
      port: 0,
      tickMs: 1000,
      allowPause: true,
      soundDirectory: path.resolve('local-data/sound-schemes-v2'),
      pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
      ...(motion
        ? {
            npcMotion: { profile: 'source-critter-motion-v1' },
            npcRun: { profile: 'source-critter-scripted-movement-v1' },
          }
        : {}),
    })
    await server.start()
    clearInterval(server.timer)
    server.timer = null
    await server.setPausedAsync({ id: 1, type: 'pause' })
    await job()
    const world = server.sourceSpellWorld,
      pc = server.player,
      engine = server.scripts.engine,
      rows = () => api.readAuthorityOriginalSourcePcAttackRequest(world, pc),
      snapshot = () => sections(server.createCheckpoint()),
      commit = (tx: any) => {
        pending = tx
        tx.commit()
        pending = null
        tx.flushEffects()
        assert.deepEqual(tx.publicationErrors, [])
      },
      prepare = (fn: (draft: any) => void) =>
        engine.prepareDraft(fn, { scriptId: 'engine:pc-attack-request-test', line: 0 }),
      declaration = JSON.parse(
        fs.readFileSync(
          path.join(option('DATA')!, motion ? 'rules/OriginalNpcMotion.json' : 'rules/OriginalSourceAttacks.json'),
          'utf8',
        ),
      ),
      ids = motion ? declaration.actors.map((r: any) => r.actorId) : declaration.actorIds,
      actors = [...server.world.entityManager.entities.values()].filter(
        (a: any) => ids.includes(a.sourcePath) && a.base.type === 'Npc',
      ) as any[]
    assert.equal(actors.length, 3)
    assert.equal(server.options.nativeCombat, undefined)
    assert.equal(server.createCheckpoint().originalNativeCombat, null)
    report.motion = motion
    report.sourceAttackDeclaration = fs.existsSync(path.join(option('DATA')!, 'rules/OriginalSourceAttacks.json'))
    if (motion) assert.equal(report.sourceAttackDeclaration, false)
    commit(
      prepare(draft => {
        assert.equal(api.setAuthorityOriginalPcCombatMode(world, pc, true, draft), true)
      }),
    )
    await job()
    for (const actor of actors) {
      const before = snapshot(),
        vitals = api.readAuthorityResourceActor(server.resources, actor),
        xp = server.progression.checkpointState().experiencePoints
      let selected: any
      pending = prepare(draft => {
        assert.equal(api.requestAuthorityOriginalSourcePcAttack(world, pc, actor, -1, draft), 1)
        const queued = api.readAuthorityOriginalSourcePcAttackRequest(world, pc, draft)
        assert.equal(queued.length, 1)
        assert.equal(queued[0].data.goalType, 18)
        assert.equal(queued[0].notifications.length, 5)
        selected = { slot: queued[0].slot, generation: queued[0].generation, target: queued[0].state.frames[0].target }
      })
      pending.rollback()
      pending = null
      assert.deepEqual(snapshot(), before)
      assert.equal(rows().length, 0)
      commit(
        prepare(draft => {
          assert.equal(api.requestAuthorityOriginalSourcePcAttack(world, pc, actor, -1, draft), 1)
        }),
      )
      await job()
      const queued = rows()
      assert.equal(queued.length, 1)
      assert.equal(queued[0].state.frames[0].target.low, selected.target.low)
      assert.equal(queued[0].state.frames[0].target.high, selected.target.high)
      // A duplicate is a native false return, preserving the original payload;
      // 4364D0 checks same-tile crowding rather than clearing the queued attack.
      commit(
        prepare(draft => {
          assert.equal(api.requestAuthorityOriginalSourcePcAttack(world, pc, actor, -1, draft), 0)
        }),
      )
      await job()
      assert.equal(rows().length, 1)
      assert.equal(rows()[0].slot, queued[0].slot)
      assert.equal(rows()[0].allocationSerial, queued[0].allocationSerial)
      const replacement = actors.find(other => other !== actor)!
      pending = prepare(draft => {
        assert.equal(api.requestAuthorityOriginalSourcePcAttack(world, pc, replacement, -1, draft), 1)
      })
      pending.rollback()
      pending = null
      assert.equal(rows().length, 1)
      assert.equal(rows()[0].allocationSerial, queued[0].allocationSerial)
      commit(
        prepare(draft => {
          assert.equal(api.requestAuthorityOriginalSourcePcAttack(world, pc, replacement, -1, draft), 1)
        }),
      )
      await job()
      const replaced = rows()
      assert.equal(replaced.length, 1)
      assert.ok(replaced[0].allocationSerial > queued[0].allocationSerial)
      assert.notDeepEqual(replaced[0].state.frames[0].target, selected.target)
      // An unfinished Source attack must reject checkpoint capture, rather than
      // silently omit the new common payload from a stationary-only save.
      assert.throws(() => server.createCheckpoint())
      pending = prepare(draft => {
        assert.equal(api.cancelAuthorityOriginalSourcePcAttack(world, pc, draft), 1)
      })
      pending.rollback()
      pending = null
      assert.equal(rows().length, 1)
      commit(
        prepare(draft => {
          assert.equal(api.cancelAuthorityOriginalSourcePcAttack(world, pc, draft), 1)
        }),
      )
      await job()
      assert.equal(rows().length, 0)
      assert.deepEqual(world.pcMotion.sourcePose().screenOffset, [0, 0])
      assert.deepEqual(api.readAuthorityResourceActor(server.resources, actor), vitals)
      assert.equal(server.progression.checkpointState().experiencePoints, xp)
      report.actors.push({
        id: actor.sourcePath,
        prototype: actor.base.prototype,
        target: selected.target,
        requestRollback: true,
        duplicatePreserved: true,
        replacementRollback: true,
        replaced: true,
        cancelRollback: true,
        cancelled: true,
        damage: 0,
      })
    }
    commit(
      prepare(draft => {
        assert.equal(api.cancelAuthorityOriginalSourcePcAttack(world, pc, draft), 0)
      }),
    )
    await job()
    const beforeFault = snapshot()
    for (const target of [pc, {}, actors[0] && { ...actors[0] }])
      assert.throws(() =>
        prepare(draft => {
          draft.setSharedFlag('arcanum', 3000, 1)
          try {
            api.requestAuthorityOriginalSourcePcAttack(world, pc, target, -1, draft)
          } catch {}
        }),
      )
    assert.deepEqual(snapshot(), beforeFault)
    const saved = server.createCheckpoint()
    server.applyCheckpoint(server.validateCheckpoint(saved))
    assert.deepEqual(snapshot(), beforeFault)
    report.checkpointSections = Object.keys(beforeFault).length
    report.restored = true
    report.rollback = true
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
