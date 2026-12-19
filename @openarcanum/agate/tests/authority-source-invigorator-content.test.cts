// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine Source content/restore gate. No fabricated cast, run, timer or actor.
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
test('Source explicitly loads both item-spell definitions and preserves its world without enabling a timed run', {
  skip: process.env.OPENARCANUM_SOURCE_INVIGORATOR !== '1',
  timeout: 270000,
}, async t => {
  const report: any = {
      completed: false,
      scope:
        'Genuine original-data v2 content, PC/Native world, empty run bank, undo and checkpoint restore. No Invigorator Use, timed expiry, renderer or Wine parity acceptance.',
    },
    diagnostics: string[] = []
  let server: any, client: any, legacy: any, runtime: any, content: any
  try {
    const wall = performance.now()
    t.mock.method(performance, 'now', () => wall)
    const api = require(path.resolve(process.env.OPENARCANUM_SOURCE_INVIGORATOR_API!)),
      dataPath = path.resolve(process.env.OPENARCANUM_SOURCE_INVIGORATOR_DATA!)
    server = api.createAuthorityServer({
      dataPath,
      scriptManifestPath: path.resolve(process.env.OPENARCANUM_SOURCE_INVIGORATOR_SCRIPTS!),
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
    content = server.itemSpellContent
    const salve = content.definition(150),
      invigorator = content.definition(189)
    assert.equal(salve.id, 150)
    assert.equal(invigorator.id, 189)
    assert.deepEqual(
      invigorator.effects.map((e: any) => e.row),
      [12455, 12456, 12457, 12458, 12459, 12460],
    )
    assert.deepEqual(
      invigorator.effects.map((e: any) => e.kind),
      ['effect', 'heal', 'heal', 'eye-candy', 'effect', 'eye-candy'],
    )
    const document = JSON.parse(fs.readFileSync(path.join(dataPath, 'rules/OriginalItemSpells.json'), 'utf8'))
    assert.equal(document.version, 2)
    assert.equal(document.profile, 'original-item-spell-150-189-v2')
    legacy = await api.loadOriginalItemSpellContent(
      { ...document, version: 1, profile: 'original-item-spell-150-v1' },
      { readBytes: async (filename: string) => fs.readFileSync(path.join(dataPath, filename)) },
    )
    assert.equal(legacy.definition(189), null)
    assert.notEqual(legacy.identity, content.identity)
    assert.deepEqual(legacy.definition(150), salve)
    runtime = new api.OriginalSpell189Runtime(content)
    // Constructing a data-backed coordinator cannot create a run or grant ports.
    assert.equal(server.originalSpellRuns.pending().length, 0)
    const current = () => server.createCheckpoint(),
      initial = sections(current())
    await job()
    // Typed queue data cannot substitute for the actual run/lifetime owner.
    assert.throws(
      () =>
        server.scripts.engine.prepareDraft((draft: any) => {
          draft.enqueueHostEvent({ kind: 'original-spell', nativeType: 5, holderId: null, runId: 0, mode: 1 }, 480000)
        }),
      /lifetime owner/,
    )
    await job()
    assert.deepEqual(sections(current()), initial)
    await job()
    const forged = current()
    forged.scripts.engine.scheduled.push({
      id: `call:${forged.scripts.engine.nextCall++}`,
      dueMs: forged.scripts.engine.clockMs + 480000,
      event: { kind: 'original-spell', nativeType: 5, holderId: null, runId: 0, mode: 1 },
    })
    assert.throws(
      () => server.validateCheckpoint(forged),
      (e: any) => e.code === 'CHECKPOINT_INVALID' && /lifetime owner/.test(String(e.cause?.message)),
    )
    await job()
    assert.deepEqual(sections(current()), initial)
    await job()
    let revoked: any
    const prepare = () =>
      server.scripts.engine.prepareDraft((draft: any) => {
        revoked = draft
        for (const target of [
          server.player,
          api.readAuthorityServerNativeCombatOwners(server, server.sourceSpellWorld).actor,
          null,
        ])
          assert.equal(api.findAuthorityOriginalSpellNoStack(server.originalSpellRuns, null, 189, target, draft), null)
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
    assert.throws(() => api.findAuthorityOriginalSpellNoStack(server.originalSpellRuns, null, 189, supplied, revoked))
    assert.equal(calls, 0)
    const saved = JSON.stringify(current())
    await job()
    server.applyCheckpoint(server.validateCheckpoint(JSON.parse(saved)))
    await job()
    assert.deepEqual(sections(current()), initial)
    await job()
    assert.equal(server.originalSpellRuns.pending().length, 0)
    assert.equal(content.definition(189) === invigorator, true)
    assert.deepEqual(diagnostics, [])
    server.assertHealthyWorld()
    report.completed = true
    report.definitionIds = [150, 189]
    report.contentIdentity = content.identity
    report.legacyIdentity = legacy.identity
    report.components = 6
    report.observations = 6
    report.unownedTimerRejections = 2
    report.sameServerRestoreSections = Object.keys(initial).length
    report.rules = api.CHECKPOINT_RULES_VERSION
  } catch (e) {
    report.error = e instanceof Error ? { message: e.message, stack: e.stack } : String(e)
    throw e
  } finally {
    runtime?.dispose()
    legacy?.dispose()
    client?.close()
    try {
      if (server) {
        await server.stop()
        assert.equal(server.world.entityManager.entities.size, 0)
        assert.equal(server.assetLoader.archives.length, 0)
        assert.equal(server.timer, null)
      }
      if (content) assert.throws(() => content.definition(189))
      report.cleanTeardown = true
    } finally {
      report.diagnostics = diagnostics
      t.diagnostic(JSON.stringify(report))
      if (process.env.OPENARCANUM_SOURCE_INVIGORATOR_REPORT)
        fs.writeFileSync(process.env.OPENARCANUM_SOURCE_INVIGORATOR_REPORT, JSON.stringify(report, null, 2) + '\n', {
          flag: 'wx',
        })
    }
  }
})
