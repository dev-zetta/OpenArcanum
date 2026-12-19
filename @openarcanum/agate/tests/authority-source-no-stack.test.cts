// SPDX-License-Identifier: GPL-3.0-or-later
// Original-data observation gate. Active/End search branches use owned tests;
// this does not manufacture an admission, cast, run or timed Invigorator Use.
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
test('Source NoStack empty-bank observations preserve the genuine world and reject revoked drafts', {
  skip: process.env.OPENARCANUM_SOURCE_NO_STACK !== '1',
  timeout: 270000,
}, async t => {
  const report: any = {
      completed: false,
      scope:
        'Genuine original-data PC/Native NPC, actual run owner and References. Empty-bank observation, committed undo and checkpoint restore only. Active/End branches have separate owned fixture coverage; this is not Invigorator Use, NoStack application policy or Wine parity.',
    },
    diagnostics: string[] = []
  let server: any, client: any
  try {
    const wall = performance.now()
    t.mock.method(performance, 'now', () => wall)
    const api = require(path.resolve(process.env.OPENARCANUM_SOURCE_NO_STACK_API!))
    server = api.createAuthorityServer({
      dataPath: path.resolve(process.env.OPENARCANUM_SOURCE_NO_STACK_DATA!),
      scriptManifestPath: path.resolve(process.env.OPENARCANUM_SOURCE_NO_STACK_SCRIPTS!),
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
    const owner = server.originalSpellRuns,
      actor = api.readAuthorityServerNativeCombatOwners(server, server.sourceSpellWorld).actor,
      current = () => server.createCheckpoint(),
      initial = sections(current())
    await job()
    assert.equal(owner.pending().length, 0)
    let revoked: any
    const prepare = () =>
      server.scripts.engine.prepareDraft((draft: any) => {
        revoked = draft
        for (const target of [server.player, actor, null])
          assert.equal(api.findAuthorityOriginalSpellNoStack(owner, null, 150, target, draft), null)
      })
    {
      const tx = prepare()
      tx.commit()
      tx.preflightRollback()
      tx.rollback()
    }
    await job()
    assert.deepEqual(sections(current()), initial)
    await job()
    const tx = prepare()
    tx.commit()
    tx.flushEffects()
    assert.deepEqual(tx.publicationErrors, [])
    await job()
    assert.deepEqual(sections(current()), initial)
    await job()
    let calls = 0
    const supplied = new Proxy(
      {},
      {
        get() {
          calls++
          throw Error('supplier')
        },
      },
    )
    assert.throws(() => api.findAuthorityOriginalSpellNoStack(owner, null, 150, supplied, revoked))
    assert.equal(calls, 0)
    const saved = JSON.stringify(current())
    await job()
    server.applyCheckpoint(server.validateCheckpoint(JSON.parse(saved)))
    await job()
    assert.deepEqual(sections(current()), initial)
    await job()
    assert.equal(owner.pending().length, 0)
    assert.deepEqual(diagnostics, [])
    server.assertHealthyWorld()
    report.completed = true
    report.observations = 6
    report.sameServerRestoreSections = 54
    report.rules = api.CHECKPOINT_RULES_VERSION
  } catch (e) {
    report.error = e instanceof Error ? { message: e.message, stack: e.stack } : String(e)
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
      if (process.env.OPENARCANUM_SOURCE_NO_STACK_REPORT)
        fs.writeFileSync(process.env.OPENARCANUM_SOURCE_NO_STACK_REPORT, JSON.stringify(report, null, 2) + '\n', {
          flag: 'wx',
        })
    }
  }
})
