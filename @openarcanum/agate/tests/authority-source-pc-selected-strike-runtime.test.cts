// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in original-data execution through approach and the initial strike
// animation. Damage/reaction ownership is a separate, still-required slice.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const option = (key: string) => process.env['OPENARCANUM_SELECTED_STRIKE_' + key]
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
test('selected Source NPC owns live approach and strike observations without a Native peer', {
  skip: option('ENABLED') !== '1',
  timeout: 270000,
}, async t => {
  const report: any = { completed: false, diagnostics: [], trace: [] }
  let server: any, pending: any
  try {
    const api = require(path.resolve(option('API')!)),
      error = console.error.bind(console)
    let now = performance.now()
    t.mock.method(performance, 'now', () => now)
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
    })
    await server.start()
    clearInterval(server.timer)
    server.timer = null
    await server.setPausedAsync({ id: 1, type: 'pause' })
    await job()
    const world = server.sourceSpellWorld,
      pc = server.player,
      engine = server.scripts.engine,
      actors = [...server.world.entityManager.entities.values()] as any[],
      target = actors.find(a => a.base.type === 'Npc' && a.base.prototype === Number(option('PROTOTYPE') ?? 17256)),
      rows = () => api.readAuthorityOriginalSourcePcAttackRequest(world, pc),
      vitals = () => api.readAuthorityResourceActor(server.resources, target),
      commit = (tx: any) => {
        pending = tx
        tx.commit()
        pending = null
        tx.flushEffects()
        assert.deepEqual(tx.publicationErrors, [])
      },
      prepare = (fn: (draft: any) => void) =>
        engine.prepareDraft(fn, { scriptId: 'engine:selected-strike-test', line: 0 }),
      advance = async () => {
        now = Math.max(now, server.scriptTickAt + 250)
        await server.advanceSimulationAsync(now)
        await job()
        server.assertHealthyWorld()
      }
    assert.ok(target)
    assert.equal(server.options.nativeCombat, undefined)
    assert.equal(server.createCheckpoint().originalNativeCombat, null)
    if (option('INPUT')) {
      const saved = JSON.parse(fs.readFileSync(option('INPUT')!, 'utf8')),
        before = sections(saved)
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), before)
      assert.equal(saved.originalPcMotion.stance.version, 2)
      const state = api.readAuthorityOriginalSourceCombatState(world)
      assert.deepEqual(
        { low: state.itemTriggerSourceLow, high: state.itemTriggerSourceHigh },
        saved.originalPcMotion.stance.itemTriggerSource,
      )
      report.checkpointSections = Object.keys(before).length
      report.freshRestored = true
      report.entities = server.world.entityManager.entities.size
      await server.setPausedAsync({ id: 2, type: 'resume' })
      await advance()
      await server.setPausedAsync({ id: 3, type: 'pause' })
      await job()
      server.assertHealthyWorld()
      assert.deepEqual(report.diagnostics, [])
      report.continued = true
      report.completed = true
      return
    }
    report.initial = {
      player: [pc.base.location.x, pc.base.location.y],
      target: [target.base.location.x, target.base.location.y],
      vitals: vitals(),
      xp: server.progression.checkpointState().experiencePoints,
      id: target.sourcePath,
      prototype: target.base.prototype,
      entities: server.world.entityManager.entities.size,
    }
    assert.equal(
      Math.max(
        Math.abs(pc.base.location.x - target.base.location.x),
        Math.abs(pc.base.location.y - target.base.location.y),
      ),
      2,
    )
    commit(
      prepare(draft => {
        assert.equal(api.setAuthorityOriginalPcCombatMode(world, pc, true, draft), true)
      }),
    )
    await job()
    commit(
      prepare(draft => {
        assert.equal(api.requestAuthorityOriginalSourcePcAttack(world, pc, target, -1, draft), 1)
      }),
    )
    await job()
    const self = rows()[0].data.self,
      targetHandle = rows()[0].state.frames[0].target
    await server.setPausedAsync({ id: 2, type: 'resume' })
    for (let n = 0; n < 50; n++) {
      await advance()
      const action = rows()[0],
        word = api.readAuthorityOriginalCurrentAid(world.sourceAttackCurrentAidOwner(), pc),
        goals = action?.state.frames.map((f: any) => f.goal) ?? []
      const scratch = world.animationSchedulerView().physicalScratch[action?.slot ?? 0]?.path
      const observation = {
        n,
        player: [pc.base.location.x, pc.base.location.y],
        word,
        goals,
        row: action?.state.currentState,
        phase: action?.state.process?.phase ?? null,
        entities: server.world.entityManager.entities.size,
        path: scratch
          ? {
              flags: scratch.flags,
              count: scratch.count,
              index: scratch.index,
              directions: scratch.directions.slice(0, Math.min(scratch.count, 16)),
            }
          : null,
      }
      report.trace.push(observation)
      if (option('REPORT')) fs.appendFileSync(option('REPORT')! + '.progress.jsonl', JSON.stringify(observation) + '\n')
      if (goals.includes(61)) report.approached = true
      if (
        option('REPLACE') === '1' &&
        goals.includes(61) &&
        !report.replaced &&
        world.pcMotion.sourcePose().screenOffset.some((v: number) => v !== 0)
      ) {
        const declaration = JSON.parse(
            fs.readFileSync(path.join(option('DATA')!, 'rules/OriginalSourceAttacks.json'), 'utf8'),
          ),
          other = actors.find(a => a !== target && declaration.actorIds.includes(a.sourcePath))
        assert.ok(other)
        const before = {
            rows: rows(),
            pose: world.pcMotion.sourcePose(),
            scheduler: JSON.stringify(world.animationSchedulerView()),
          },
          otherVitals = api.readAuthorityResourceActor(server.resources, other)
        commit(
          prepare(draft => {
            assert.equal(api.requestAuthorityOriginalSourcePcAttack(world, pc, target, -1, draft), 0)
          }),
        )
        await job()
        assert.deepEqual(rows(), before.rows)
        assert.deepEqual(world.pcMotion.sourcePose(), before.pose)
        pending = prepare(draft => {
          assert.equal(api.requestAuthorityOriginalSourcePcAttack(world, pc, other, -1, draft), 1)
        })
        pending.rollback()
        pending = null
        assert.deepEqual(rows(), before.rows)
        assert.deepEqual(world.pcMotion.sourcePose(), before.pose)
        assert.equal(JSON.stringify(world.animationSchedulerView()), before.scheduler)
        await job()
        commit(
          prepare(draft => {
            assert.equal(api.requestAuthorityOriginalSourcePcAttack(world, pc, other, -1, draft), 1)
          }),
        )
        await job()
        assert.ok(rows()[0].allocationSerial > action.allocationSerial)
        assert.deepEqual(world.pcMotion.sourcePose().screenOffset, [0, 0])
        commit(
          prepare(draft => {
            assert.equal(api.requestAuthorityOriginalSourcePcAttack(world, pc, target, -1, draft), 1)
          }),
        )
        await job()
        assert.deepEqual(api.readAuthorityResourceActor(server.resources, other), otherVitals)
        report.replaced = true
        report.activeReplacementRollback = true
        report.activeDuplicatePreserved = true
      }
      if (goals.includes(19)) report.reachedStrike = true
      if ([20, 21].includes((word >>> 6) & 31)) {
        report.animatedStrike = true
        break
      }
      if (!action) break
    }
    assert.equal(report.approached, true)
    assert.equal(report.reachedStrike, true)
    assert.equal(report.animatedStrike, true)
    await server.setPausedAsync({ id: 3, type: 'pause' })
    await job()
    const beforeCancel = {
      rows: rows(),
      pose: world.pcMotion.sourcePose(),
      word: api.readAuthorityOriginalCurrentAid(world.sourceAttackCurrentAidOwner(), pc),
    }
    pending = prepare(draft => {
      assert.equal(api.cancelAuthorityOriginalSourcePcAttack(world, pc, draft), 1)
    })
    pending.rollback()
    pending = null
    assert.deepEqual(rows(), beforeCancel.rows)
    assert.deepEqual(world.pcMotion.sourcePose(), beforeCancel.pose)
    assert.equal(api.readAuthorityOriginalCurrentAid(world.sourceAttackCurrentAidOwner(), pc), beforeCancel.word)
    await job()
    commit(
      prepare(draft => {
        assert.equal(api.cancelAuthorityOriginalSourcePcAttack(world, pc, draft), 1)
      }),
    )
    await job()
    assert.equal(rows().length, 0)
    assert.deepEqual(world.pcMotion.sourcePose().screenOffset, [0, 0])
    assert.deepEqual(vitals(), report.initial.vitals)
    assert.equal(server.progression.checkpointState().experiencePoints, report.initial.xp)
    const saved = server.createCheckpoint(),
      before = sections(saved)
    assert.equal(saved.originalPcMotion.stance.version, 2)
    assert.deepEqual({ ...saved.originalPcMotion.stance.itemTriggerSource }, { ...self })
    const foreign = {
      ...saved,
      originalPcMotion: {
        ...saved.originalPcMotion,
        stance: { ...saved.originalPcMotion.stance, itemTriggerSource: targetHandle },
      },
    }
    assert.throws(() => server.validateCheckpoint(foreign))
    await job()
    assert.deepEqual(sections(server.createCheckpoint()), before)
    server.applyCheckpoint(server.validateCheckpoint(saved))
    await job()
    assert.deepEqual(sections(server.createCheckpoint()), before)
    if (option('SAVE')) fs.writeFileSync(option('SAVE')!, JSON.stringify(server.createCheckpoint()) + '\n')
    if (option('REPLACE') === '1') assert.equal(report.replaced, true)
    report.after = {
      entities: server.world.entityManager.entities.size,
      player: [pc.base.location.x, pc.base.location.y],
      vitals: vitals(),
      xp: server.progression.checkpointState().experiencePoints,
    }
    report.checkpointSections = Object.keys(before).length
    report.restored = true
    report.triggerRestored = true
    report.foreignTriggerRejected = true
    report.cancelRollback = true
    report.cancelled = true
    report.damage = 0
    report.generatorEntitiesAdded = report.after.entities - report.initial.entities
    assert.ok(report.generatorEntitiesAdded > 0)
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
