// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in actual supplied book PRO/ART and compiled original1891. No owned hook
// binding replaces its native Use header. Public book reading/UI remains separate.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto')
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
const job = () => new Promise<void>(resolve => setImmediate(resolve))
const failure = (e: unknown): unknown =>
  e instanceof Error
    ? { message: e.message, stack: e.stack, ...(e.cause ? { cause: failure(e.cause) } : {}) }
    : String(e)
test('actual Source book birth retains native Use1891, campaign effects, rollback and fresh restore', {
  skip: process.env.OPENARCANUM_SOURCE_WRITTEN_HOOKS !== '1',
  timeout: 270000,
}, async t => {
  const report: any = {
      completed: false,
      scope:
        'Actual original Eakins book creation and public pickup, native Use1891 invoked through an authoritative script draft, real campaign area/quest effects and exact restore. No public book Use/read window, Wine parity or full campaign acceptance.',
    },
    diagnostics: string[] = []
  let server: any, client: any
  try {
    const api = require(path.resolve(process.env.OPENARCANUM_SOURCE_WRITTEN_API!)),
      data = path.resolve(process.env.OPENARCANUM_SOURCE_WRITTEN_DATA!),
      manifest = path.resolve(process.env.OPENARCANUM_SOURCE_WRITTEN_SCRIPTS!)
    server = api.createAuthorityServer({
      dataPath: data,
      scriptManifestPath: manifest,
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
    const engine = server.scripts.engine,
      campaign = server.originalCampaign
    const invoke = (draft: any, id: string) => {
      const binding = draft.attachmentBinding(id + '#1')
      assert.equal(binding?.scriptId, 'arcanum:1891')
      return draft.invoke({
        scriptId: binding.scriptId,
        attachmentId: binding.id,
        attachmentPoint: 1,
        attacheeId: id,
        triggererId: '0',
        playerId: '0',
      })
    }
    let id: string
    if (process.env.OPENARCANUM_SOURCE_WRITTEN_CHECKPOINT) {
      const saved = JSON.parse(fs.readFileSync(process.env.OPENARCANUM_SOURCE_WRITTEN_CHECKPOINT, 'utf8'))
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      server.assertHealthyWorld()
      assert.deepEqual(sections(server.createCheckpoint()), sections(saved))
      await job()
      report.restoredSections = 53
      const books = saved.originalItems.births.filter((r: any) => r.basicPrototypeId === 14070)
      assert.equal(books.length, 1)
      id = books[0].id
    } else {
      assert.equal(campaign.areaKnown('0', 44), false)
      assert.equal(campaign.questState('0', 1103), 0)
      const before = sections(server.createCheckpoint())
      await job()
      const location = [server.player.base.location.x, server.player.base.location.y]
      assert.throws(
        () =>
          engine.prepareDraft((draft: any) => {
            const abandoned = server.itemBirths.create(14070, 'Arcanum1-024-fixed', location, draft)
            assert.equal(invoke(draft, abandoned), true)
            throw Error('owned written-hook abort')
          }),
        /owned written-hook abort/,
      )
      assert.deepEqual(sections(server.createCheckpoint()), before)
      await job()
      report.creationHookRollbackSections = 53
      const tx = engine.prepareDraft((draft: any) => {
        id = server.itemBirths.create(14070, 'Arcanum1-024-fixed', location, draft)
        assert.equal(draft.attachmentBinding(id + '#1')?.scriptId, 'arcanum:1891')
      })
      tx.commit()
      tx.flushEffects()
      await job()
      server.assertHealthyWorld()
      id = server.itemBirths.checkpoint().births.find((r: any) => r.basicPrototypeId === 14070).id
      // Enrollment alone must not run Use or invent discovery/quest effects.
      assert.equal(campaign.areaKnown('0', 44), false)
      assert.equal(campaign.questState('0', 1103), 0)
      assert.equal((await client.resume('0')).ok, true)
      const picked = await client.pickup('0', id, server.revision)
      assert.equal(picked.ok, true, JSON.stringify(picked))
      await job()
      assert.equal(server.ownership.itemView(id).parent, server.player.sourcePath)
      report.publicPickup = true
      assert.equal((await client.pause('0')).ok, true)
      await job()
    }
    const book = server.ownership.itemView(id!).entity,
      source = server.merchantInventoryHost.writtenSource(book)
    assert.deepEqual(source, { subtype: 0, textStartLine: 1020, itemFlags: 128, spellManaStore: 0, prototypeId: 14090 })
    assert.equal(book.written.textStartLine, 1020)
    const header = engine.snapshot().attachments[id! + '#1']
    assert.deepEqual(
      { scriptId: header.scriptId, flags: header.flags, counters: header.counters },
      { scriptId: 'arcanum:1891', flags: 0, counters: [0, 0, 0, 0] },
    )
    const used = engine.prepareDraft((draft: any) => assert.equal(invoke(draft, id!), true))
    used.commit()
    used.flushEffects()
    await job()
    server.assertHealthyWorld()
    assert.equal(campaign.areaKnown('0', 44), true)
    assert.equal(campaign.questState('0', 1103), 2)
    const saved = server.createCheckpoint()
    await job()
    assert.equal(saved.version, 78)
    assert.equal(saved.originalItems.version, 3)
    assert.equal(Object.keys(sections(saved)).length, 53)
    const missing = structuredClone(saved)
    delete missing.scripts.engine.attachments[id! + '#1']
    assert.throws(
      () => server.validateCheckpoint(missing),
      (e: any) => e.code === 'CHECKPOINT_INVALID' && /source attachment omitted/.test(e.cause?.message ?? ''),
    )
    assert.deepEqual(sections(server.createCheckpoint()), sections(saved))
    await job()
    report.missingNativeHeaderRefused = true
    server.applyCheckpoint(server.validateCheckpoint(saved))
    await job()
    server.assertHealthyWorld()
    assert.deepEqual(sections(server.createCheckpoint()), sections(saved))
    await job()
    assert.equal(campaign.areaKnown('0', 44), true)
    assert.equal(campaign.questState('0', 1103), 2)
    report.bookId = id!
    report.originalUse = 1891
    report.areaKnown = 44
    report.quest = { id: 1103, state: 2 }
    report.source = source
    report.versions = {
      world: 78,
      protocol: api.AUTHORITY_PROTOCOL_VERSION,
      rules: api.CHECKPOINT_RULES_VERSION,
      births: 3,
    }
    assert.deepEqual(diagnostics, [])
    report.completed = true
    if (process.env.OPENARCANUM_SOURCE_WRITTEN_REPORT) {
      report.checkpoint = process.env.OPENARCANUM_SOURCE_WRITTEN_REPORT.replace(/\.json$/, '.checkpoint.json')
      fs.writeFileSync(report.checkpoint, JSON.stringify(server.createCheckpoint(), null, 2) + '\n', { flag: 'wx' })
    }
  } catch (e) {
    report.error = failure(e)
    throw e
  } finally {
    client?.close()
    let cleanup: unknown
    try {
      if (server) {
        await server.stop()
        assert.equal(server.world.entityManager.entities.size, 0)
        assert.equal(server.assetLoader.archives.length, 0)
        assert.equal(server.timer, null)
      }
      report.cleanTeardown = true
    } catch (e) {
      cleanup = e
      report.cleanupError = failure(e)
    }
    report.diagnostics = diagnostics
    t.diagnostic(JSON.stringify(report))
    if (process.env.OPENARCANUM_SOURCE_WRITTEN_REPORT)
      fs.writeFileSync(process.env.OPENARCANUM_SOURCE_WRITTEN_REPORT, JSON.stringify(report, null, 2) + '\n', {
        flag: 'wx',
      })
    if (cleanup && !report.error) throw cleanup
  }
})
