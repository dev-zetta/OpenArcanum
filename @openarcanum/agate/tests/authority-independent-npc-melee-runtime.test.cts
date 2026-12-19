// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs') as typeof import('node:fs')

const setting = (name: string) => process.env['OPENARCANUM_INDEPENDENT_MELEE_' + name]
const nextJob = () => new Promise<void>(resolve => setImmediate(resolve))

test('a player melee release wounds the independently enrolled NPC it targeted', {
  skip: setting('ENABLED') !== '1',
  timeout: 270000,
}, async t => {
  const api = require(path.resolve(setting('API')!))
  let now = performance.now()
  t.mock.method(performance, 'now', () => now)
  const server = api.createAuthorityServer({
    dataPath: path.resolve(setting('DATA')!),
    mapId: 'Arcanum1-024-fixed',
    port: 0,
    tickMs: 1000,
    allowPause: true,
    soundDirectory: path.resolve('local-data/sound-schemes-v2'),
    pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
  })
  const report: Record<string, unknown> = { completed: false }
  try {
    await server.start()
    clearInterval(server.timer)
    server.timer = null
    const world = server.sourceSpellWorld,
      pc = server.player,
      engine = server.scripts.engine
    const target = [...server.world.entityManager.entities.values()].find(
      (actor: any) => actor.sourcePath === setting('ACTOR'),
    ) as any
    assert.ok(target)
    const vitals = () => api.readAuthorityResourceActor(server.resources, target)
    const body = () => world.readActorAnimationBody(target)
    const attackStatus = () => api.readAuthorityOriginalSourcePcAttackRequest(world, pc)
    const command = (id: number, type: string) => ({
      id,
      type,
      version: api.AUTHORITY_PROTOCOL_VERSION,
      expectedRevision: server.revision,
      scriptEpoch: server.scriptEpoch,
      targetId: target.id,
    })
    await server.setPausedAsync({ id: 100, type: 'pause' })
    assert.equal(server.createCheckpoint().originalNativeCombat, null)
    await server.setPausedAsync({ id: 101, type: 'resume' })
    const before = vitals()
    const tx = engine.prepareDraft(
      (draft: any) => {
        assert.equal(api.setAuthorityOriginalPcCombatMode(world, pc, true, draft), true)
      },
      { scriptId: 'engine:independent-npc-melee-replay', line: 0 },
    )
    tx.commit()
    tx.flushEffects()
    assert.deepEqual(tx.publicationErrors, [])
    const view = server.inspectCombat(command(1, 'combat'))
    assert.equal(view.result.targets.length, 1)
    assert.equal(view.result.targets[0].id, target.sourcePath)
    assert.equal(view.result.targets[0].attackable, true)
    const foreign = server.changeCombat({ ...command(2, 'attack'), targetId: 'foreign-npc' })
    assert.equal(foreign.ok, false)
    assert.equal(attackStatus().length, 0)

    let hitFrame: number | undefined
    let releases = 0
    for (; releases < 10 && hitFrame === undefined; releases++) {
      const request = server.changeCombat(command(3 + releases, 'attack'))
      assert.equal(request.ok, true, JSON.stringify(request))
      assert.deepEqual(vitals(), before)
      for (let step = 0; step < 90 && attackStatus().length; step++) {
        now = Math.max(now, server.scriptTickAt) + 20
        await server.advanceSimulationAsync(now)
        await nextJob()
        server.assertHealthyWorld()
        const pose = body()
        if (((pose.currentAid >>> 6) & 31) === 23) hitFrame = (pose.currentAid >>> 14) & 31
      }
      assert.equal(attackStatus().length, 0)
    }
    const after = vitals()
    assert.notEqual(hitFrame, undefined)
    assert.ok(after.hitPoints < before.hitPoints && after.fatiguePoints < before.fatiguePoints)
    assert.equal(after.healthSequence, before.healthSequence + 1)
    assert.equal(after.fatigueSequence, before.fatigueSequence + 1)
    assert.equal(after.life, 'conscious')
    report.completed = true
    report.releases = releases
    report.before = before
    report.after = after
    report.hitFrame = hitFrame
  } finally {
    await server.stop()
    if (setting('REPORT')) fs.writeFileSync(setting('REPORT')!, JSON.stringify(report, null, 2) + '\n')
  }
})
