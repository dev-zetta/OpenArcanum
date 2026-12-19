// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs') as typeof import('node:fs')
const { createHash } = require('node:crypto') as typeof import('node:crypto')

const option = (key: string) => process.env[`OPENARCANUM_IMPORTED_IMPACT_${key}`]
const job = () => new Promise<void>(resolve => setImmediate(resolve))
const canonical = (value: any): any =>
  Array.isArray(value)
    ? value.map(canonical)
    : value && typeof value === 'object'
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map(key => [key, canonical(value[key])]),
        )
      : value
const sections = (saved: Record<string, unknown>) =>
  Object.fromEntries(
    Object.keys(saved)
      .filter(key => key !== 'savedAt')
      .map(key => [
        key,
        createHash('sha256')
          .update(JSON.stringify(canonical(saved[key])))
          .digest('hex'),
      ]),
  )

test('script impacts wound a loaded NPC and cancel only its own queued turn', {
  skip: option('ENABLED') !== '1',
  timeout: 270000,
}, async t => {
  let now = performance.now()
  t.mock.method(performance, 'now', () => now)
  const api = require(path.resolve(option('API')!))
  const actorId = option('ACTOR')!
  const server = api.createAuthorityServer({
    dataPath: path.resolve(option('DATA')!),
    mapId: option('MAP')!,
    port: 0,
    tickMs: 1000,
    allowPause: true,
    soundDirectory: path.resolve('local-data/sound-schemes-v2'),
    pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
  })
  const report: Record<string, unknown> = {}
  try {
    await server.start()
    clearInterval(server.timer)
    server.timer = null
    await server.setPausedAsync({ id: 1, type: 'pause' })
    const advance = async (elapsed: number) => {
      now = Math.max(now, server.scriptTickAt) + elapsed
      await server.advanceSimulationAsync(now)
      await job()
    }
    const world = server.sourceSpellWorld,
      engine = server.scripts.engine
    const actor = [...server.world.entityManager.entities.values()].find(
      (row: any) => row.sourcePath === actorId,
    ) as any
    assert.ok(actor)
    const other = world.actorAnimationSnapshot().actors.find((row: { actorId: string }) => row.actorId !== actorId)
    assert.ok(other)
    const turns = () => world.actorAnimationSnapshot().cells
    const vitals = () => api.readAuthorityResourceActor(server.resources, actor)
    const sourceHealth = actor.base.health.damage
    const body = () => world.readActorAnimationBody(actor)
    const standing = body()
    assert.ok(standing)
    assert.equal((standing.currentAid >>> 6) & 31, 0)
    const invoke = (entryLine: number) =>
      engine.prepare({
        scriptId: 'owned:imported-npc-impact',
        entryLine,
        attachmentPoint: 1,
        triggererId: actorId,
        attacheeId: null,
        extraId: null,
        playerId: '0',
      })
    const commit = (tx: any) => {
      tx.commit()
      tx.flushEffects()
      assert.deepEqual(tx.publicationErrors, [])
    }
    const beforeVitals = vitals()
    commit(invoke(1)) // Warm the script module with a zero impact.
    assert.deepEqual(vitals(), beforeVitals)
    const rotating = world
      .actorAnimationSnapshot()
      .actors.filter((row: { actorId: string }) => [actorId, other.actorId].includes(row.actorId))
    commit(
      engine.prepareHostDraft(
        (draft: unknown) => {
          for (const row of rotating) {
            const angle = (((row.currentAid >>> 11) & 7) + 4) & 7
            const turn = world.requestActorAnimationTurn(row.actorId, angle, draft)
            assert.equal(turn.scheduled, true)
          }
        },
        { scriptId: 'engine:owned-imported-impact-turns', line: 0 },
      ),
    )
    assert.equal(turns().length, 2)
    const before = sections(server.createCheckpoint())
    const otherTurn = JSON.stringify(turns().find((row: any) => row.state.actorId === other.actorId))
    const rolledBack = invoke(0)
    rolledBack.rollback()
    await job()
    assert.deepEqual(sections(server.createCheckpoint()), before)
    const finalize = engine.host.prepareFinalizedWorld
    let physicalApplied = false
    engine.host.prepareFinalizedWorld = (...args: unknown[]) => {
      const participant = finalize(...args)
      assert.ok(participant)
      return {
        ...participant,
        apply() {
          participant.apply()
          physicalApplied = true
          throw Error('owned failure after body reaction apply')
        },
      }
    }
    try {
      const tx = invoke(0)
      assert.throws(() => tx.commit(), /owned failure after body reaction apply/)
      tx.rollback()
    } finally {
      engine.host.prepareFinalizedWorld = finalize
    }
    assert.equal(physicalApplied, true)
    assert.deepEqual(sections(server.createCheckpoint()), before)
    assert.throws(() => invoke(2), /lethal body impacts/)
    assert.throws(() => invoke(3), /unconsciousness/)
    assert.deepEqual(sections(server.createCheckpoint()), before)
    commit(invoke(0))
    await job()
    const afterVitals = vitals()
    assert.ok(afterVitals.hitPoints < beforeVitals.hitPoints && afterVitals.fatiguePoints < beforeVitals.fatiguePoints)
    assert.equal(afterVitals.life, 'conscious')
    assert.equal(actor.base.health.damage, sourceHealth)
    assert.equal(turns().length, 1)
    assert.equal(JSON.stringify(turns()[0]), otherTurn)

    const hit = body()
    assert.equal((hit.currentAid >>> 6) & 31, 23)
    assert.equal((hit.currentAid >>> 14) & 31, 0)
    assert.ok(hit.frameCount > 1)
    const canonicalAid = () =>
      world.actorAnimationSnapshot().actors.find((row: any) => row.actorId === actorId).currentAid
    const postImpactAid = canonicalAid()
    assert.equal((postImpactAid >>> 6) & 31, 0)
    assert.equal((hit.currentAid >>> 11) & 7, (postImpactAid >>> 11) & 7)
    await advance(500)
    assert.deepEqual(body(), hit)
    await server.setPausedAsync({ id: 2, type: 'resume' })
    await advance(Math.ceil(1000 / hit.sourceFps / 8))
    assert.equal((body().currentAid >>> 6) & 31, 23)
    assert.ok(((body().currentAid >>> 14) & 31) > 0)
    await server.setPausedAsync({ id: 3, type: 'pause' })
    const midHit = body()
    assert.equal((midHit.currentAid >>> 6) & 31, 23)
    const saved = server.createCheckpoint()
    const timers = saved.scripts.engine.scheduled
      .filter((call: any) => call.event?.holderId === actorId)
      .map((call: any) => call.event.kind)
    assert.ok(timers.includes('original-resting') && timers.includes('original-fatigue'))
    server.applyCheckpoint(server.validateCheckpoint(saved))
    assert.deepEqual(sections(server.createCheckpoint()), sections(saved))
    assert.deepEqual(body(), midHit)
    await server.setPausedAsync({ id: 4, type: 'resume' })
    let step = 0
    while (((body().currentAid >>> 6) & 31) === 23 && step++ < 40) {
      await advance(100)
    }
    assert.equal(canonicalAid(), postImpactAid)
    assert.equal(body().currentAid, postImpactAid)
    assert.equal(body().resourcePath, standing.resourcePath)
    server.assertHealthyWorld()
    report.hit = {
      first: hit.currentAid,
      restored: midHit.currentAid,
      standing: body().currentAid,
      frames: hit.frameCount,
      fps: hit.sourceFps,
      clip: hit.resourcePath,
    }
    report.completed = true
    report.vitalsBefore = beforeVitals
    report.vitalsAfter = afterVitals
    report.rollbackAfterPhysicalApply = physicalApplied
    report.timers = timers
    report.checkpointSections = Object.keys(sections(saved)).length
  } finally {
    await server.stop()
    if (option('REPORT')) fs.writeFileSync(option('REPORT')!, JSON.stringify(report, null, 2) + '\n')
  }
})
