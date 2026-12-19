// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs') as typeof import('node:fs')

const option = (key: string) => process.env[`OPENARCANUM_IMPORTED_RETREAT_${key}`]
const job = () => new Promise<void>(resolve => setImmediate(resolve))

test('a loaded Native NPC uses the shared health policy and returns to its saved post', {
  skip: option('ENABLED') !== '1',
  timeout: 270000,
}, async t => {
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
    nativeCombat: { profile: 'declared-source-native-combat-v1', actorId },
    nativeCombatAi: {
      profile: 'module-hostile-player-v1',
      sightRangeTiles: 1,
      thinkGameMs: 250,
      retreatAtHealthPercent: 35,
    },
  })
  const report: Record<string, unknown> = {}
  let now = performance.now()
  t.mock.method(performance, 'now', () => now)
  try {
    await server.start()
    clearInterval(server.timer)
    server.timer = null
    await server.setPausedAsync({ id: 1, type: 'pause' })
    const world = server.sourceSpellWorld
    const { actor, native, home } = api.readAuthorityServerNativeCombatOwners(server, world)
    const readings = () => api.readAuthorityResourceActor(server.resources, actor)
    const status = () => api.readAuthorityOriginalSourceAttackStatus(world, native)
    const position = () => [actor.base.location.x, actor.base.location.y]
    const rawHealth = actor.base.health.damage
    assert.deepEqual(position(), [...home])

    // Seed an owned checkpoint for this compatibility test. The Source MOB,
    // prototype, terrain, RNG and animation state stay as loaded.
    const seed = server.createCheckpoint()
    const wound = seed.resources.actors.find((row: { id: string }) => row.id === actorId)
    assert.ok(wound)
    const max = readings().maxHitPoints
    wound.healthDamage = max - Math.floor(max * 0.3)
    wound.healthSequence = ++seed.resources.sequence
    const engine = seed.scripts.engine
    const { days, milliseconds } = seed.originalCalendar
    engine.scheduled.push({
      id: `call:${engine.nextCall++}`,
      dueMs: engine.clockMs + 3600000,
      event: {
        kind: 'original-resting',
        nativeType: 7,
        holderId: actorId,
        scheduledAtSeconds: (days * 86400 + Math.floor(milliseconds / 1000)) | 0,
      },
    })
    server.applyCheckpoint(server.validateCheckpoint(seed))
    assert.ok(readings().hitPoints * 100 <= readings().maxHitPoints * 35)
    report.woundedAtPost = readings()

    const neighboring = [
      [home[0] + 1, home[1]],
      [home[0], home[1] + 1],
      [home[0] - 1, home[1]],
      [home[0], home[1] - 1],
    ].find(([x, y]) => !actor.map.isTileBlocked(x, y))
    assert.ok(neighboring)
    const move = server.scripts.engine.prepareHostDraft(
      (draft: unknown) => {
        assert.equal(
          api.requestAuthorityOriginalSourceMove(
            world,
            native,
            { low: neighboring[1], high: neighboring[0] },
            0,
            draft,
          ),
          1,
        )
      },
      { scriptId: 'engine:owned-retreat-test', line: 0 },
    )
    move.commit()
    move.flushEffects()
    assert.deepEqual(move.publicationErrors, [])
    await server.setPausedAsync({ id: 2, type: 'resume' })

    const frame = async () => {
      now = Math.max(now, server.scriptTickAt + 250)
      await server.advanceSimulationAsync(now)
      await job()
      server.assertHealthyWorld()
    }
    let leftPost = false
    let returning = false
    for (let index = 0; index < 60; index++) {
      await frame()
      const [x, y] = position()
      if (x !== home[0] || y !== home[1]) leftPost = true
      const root =
        leftPost && status().rootGoal === 7
          ? world.sourceAttackExecutionView(native).attack.goal?.state.frames[0]
          : undefined
      if (root?.targetTile?.low === home[1] && root.targetTile.high === home[0]) {
        await server.setPausedAsync({ id: 3, type: 'pause' })
        const saved = server.createCheckpoint()
        server.applyCheckpoint(server.validateCheckpoint(saved))
        assert.deepEqual(server.createCheckpoint().originalNativeCombat, saved.originalNativeCombat)
        returning = true
        await server.setPausedAsync({ id: 4, type: 'resume' })
      }
      if (returning) break
    }
    assert.equal(leftPost, true)
    assert.equal(returning, true)
    for (let index = 0; index < 45 && (position().join(',') !== home.join(',') || status().rootGoal === 7); index++)
      await frame()
    assert.deepEqual(position(), [...home])
    assert.equal(actor.base.health.damage, rawHealth)
    assert.equal(readings().life, 'conscious')
    report.completed = true
    report.home = home
    report.departure = neighboring
  } finally {
    await server.stop()
    if (option('REPORT')) fs.writeFileSync(option('REPORT')!, JSON.stringify(report, null, 2) + '\n')
  }
})
