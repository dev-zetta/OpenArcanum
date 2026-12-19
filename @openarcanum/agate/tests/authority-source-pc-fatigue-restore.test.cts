// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const option = (name: string) => process.env['OPENARCANUM_SOURCE_PC_FATIGUE_' + name]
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
test('fresh Source host restores a player recovered at an original interrupted-run location', {
  skip: option('RESTORE') !== '1',
  timeout: 270000,
}, async t => {
  const report: any = { completed: false, diagnostics: [] }
  let server: any
  try {
    const api = require(path.resolve(option('API')!)),
      bytes = fs.readFileSync(option('INPUT')!),
      saved = JSON.parse(bytes.toString()),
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
    })
    await server.start()
    clearInterval(server.timer)
    server.timer = null
    await server.setPausedAsync({ id: 1, type: 'pause' })
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(saved.originalNativeCombat, null)
    server.applyCheckpoint(server.validateCheckpoint(saved))
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.deepEqual(sections(server.createCheckpoint()), sections(saved))
    assert.equal(Object.keys(sections(saved)).length, 55)
    report.restored = 55
    report.inputSha256 = crypto.createHash('sha256').update(bytes).digest('hex')
    const player = server.player,
      at = [player.base.location.x, player.base.location.y],
      geometry = { poses: new Map(), flags: new Map(), nativePlayer: player },
      blocked = (point: number[], context = geometry) =>
        server.checkpointLocationBlocked(
          point[0],
          point[1],
          new Map(),
          {},
          new Map(),
          undefined,
          {},
          server.map,
          new Map(),
          server.world.entityManager.entities,
          context,
        )
    assert.equal(blocked(at), false)
    report.originalPlacement = true
    const npc = [...server.world.entityManager.entities.values()].find(
      (e: any) => e.base.type === 'Npc' && e.base.prototype === 17256,
    ) as any
    assert.ok(npc)
    assert.equal(api.readAuthorityResourceActor(server.resources, npc).life, 'conscious')
    assert.equal(blocked([npc.base.location.x, npc.base.location.y]), true)
    report.critterOccupancyStillStrict = true
    assert.throws(() => blocked(at, { ...geometry, nativePlayer: npc }), /actual Source player/)
    report.foreignPlayerRejected = true
    assert.equal(api.readAuthorityOriginalPcCombatMode(server.sourceSpellWorld, player).enabled, true)
    assert.equal(api.readAuthorityResourceActor(server.resources, player).life, 'conscious')
    await server.setPausedAsync({ id: 2, type: 'resume' })
    for (let i = 0; i < 3; i++) {
      await server.advanceSimulationAsync(server.scriptTickAt + 250)
      await new Promise<void>(resolve => setImmediate(resolve))
      server.assertHealthyWorld()
    }
    assert.equal(api.readAuthorityResourceActor(server.resources, player).life, 'conscious')
    assert.deepEqual([player.base.location.x, player.base.location.y], at)
    report.continued = true
    assert.deepEqual(report.diagnostics, [])
    report.completed = true
  } finally {
    try {
      if (server) {
        await server.stop()
        assert.equal(server.world.entityManager.entities.size, 0)
      }
      report.teardown = true
    } finally {
      if (option('REPORT')) fs.writeFileSync(option('REPORT')!, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
    }
  }
})
