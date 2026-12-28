// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in actual supplied book PRO/ART and compiled original1891. No owned hook
// binding replaces its native Use header. Pixel composition is checked separately
// from native Electron modal behavior and Wine visual parity.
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
test('actual Source public written Use retains native hooks, private bitmap delivery, rollback and fresh restore', {
  skip: process.env.OPENARCANUM_SOURCE_WRITTEN_USE !== '1',
  timeout: 270000,
}, async t => {
  const report: any = {
      completed: false,
      scope:
        'Actual original Eakins book creation, public pickup and owner Use, native Use1891, private text/bitmap identity, campaign effects and exact restore. Separate modal tests; no Wine parity or full campaign acceptance.',
    },
    diagnostics: string[] = [],
    publicFrames: string[] = []
  let server: any, client: any, observer: any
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
    const { installSocketDeltaDecoder } = require('../dist/host-services.cjs');
    const io = (...args: any[]) => installSocketDeltaDecoder(require('socket.io-client').io(...args))
    observer = io(session.url, {
      auth: { version: api.AUTHORITY_PROTOCOL_VERSION, token: session.observerToken },
      transports: ['websocket'],
      autoConnect: false,
      reconnection: false,
    })
    observer.on('authority:snapshot', (s: any) => {
      publicFrames.push(JSON.stringify(s))
      if (publicFrames.length > 30) publicFrames.shift()
    })
    await new Promise<void>((resolve, reject) => {
      observer.once('connect', resolve)
      observer.once('connect_error', reject)
      observer.connect()
    })
    const joined = await observer
      .timeout(10000)
      .emitWithAck('authority:join', { version: api.AUTHORITY_PROTOCOL_VERSION })
    assert.equal(joined.role, 'observer')
    publicFrames.push(JSON.stringify(joined.snapshot))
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
    const inventory = await client.inventory('0')
    assert.equal(inventory.ok, true)
    const rows = inventory.result.items ?? inventory.result.inventory?.items
    assert.ok(Array.isArray(rows))
    assert.deepEqual(rows.find((r: any) => r.id === id)?.use, { profile: 'original-written-use-v1', targetIds: ['0'] })
    // A genuine catalog that has been disposed cannot publish a document. The
    // original hook's pending quest/map writes must roll back with that fault.
    assert.equal((await client.resume('0')).ok, true)
    const beforeEngine = engine.snapshot(),
      beforeArea = campaign.areaKnown('0', 44),
      beforeQuest = campaign.questState('0', 1103)
    server.writtenAssets.dispose()
    await assert.rejects(client.useItem('0', id!, '0', server.revision), (e: any) => e.code === 'ITEM_USE_FAULT')
    assert.deepEqual(engine.snapshot(), beforeEngine)
    assert.equal(campaign.areaKnown('0', 44), beforeArea)
    assert.equal(campaign.questState('0', 1103), beforeQuest)
    report.publicAssetFaultRefused = true
    report.publicScriptAndCampaignUnchanged = true
    assert.equal((await client.pause('0')).ok, true)
    await job()
    const beforeFault = sections(server.createCheckpoint())
    await job()
    assert.throws(
      () =>
        engine.prepareDraft((draft: any) => {
          assert.equal(invoke(draft, id!), true)
          server.writtenAssets.validateDocument(server.writtenContent.read('book', 1020))
        }),
      /disposed/,
    )
    assert.deepEqual(sections(server.createCheckpoint()), beforeFault)
    await job()
    report.assetFaultDraftRollbackSections = 53
    server.writtenAssets = await api.loadOriginalWrittenAssets(
      JSON.parse(fs.readFileSync(path.join(data, 'rules/OriginalWrittenAssets.json'), 'utf8')),
      { readBytes: async (p: string) => fs.readFileSync(path.join(data, p)) },
    )
    assert.equal((await client.resume('0')).ok, true)
    const read = await client.useItem('0', id!, '0', server.revision)
    assert.equal(read.ok, true, JSON.stringify(read))
    assert.equal(read.result.defaultAction, 'run')
    assert.equal(read.result.assetsIdentity, server.writtenAssets.identity)
    const document = api.readPrivateWrittenDocument(read.result.document)
    assert.equal(document.kind, 'book')
    assert.equal(document.startLine, 1020)
    const pages = api.prepareWrittenPages(server.writtenAssets, document)
    assert.equal(pages.count, 3)
    report.pages = Array.from({ length: pages.count }, (_, index) => {
      const spread = pages.spread(index)
      assert.equal(spread.bitmap.width, 668)
      assert.equal(spread.bitmap.height, 400)
      assert.ok(spread.text.length > 0)
      return {
        index,
        width: 668,
        height: 400,
        rgbaSha256: crypto.createHash('sha256').update(spread.bitmap.pixels).digest('hex'),
        transcriptSha256: crypto.createHash('sha256').update(spread.text).digest('hex'),
      }
    })
    await assert.rejects(
      client.useItem('0', id!, 'other-reader', server.revision),
      (e: any) => e.code === 'UNKNOWN_TARGET',
    )
    assert.equal(
      (
        await observer.timeout(10000).emitWithAck('authority:command', {
          version: api.AUTHORITY_PROTOCOL_VERSION,
          id: 1,
          actorId: '0',
          type: 'use-item',
          itemId: id!,
          targetId: '0',
          expectedRevision: server.revision,
          scriptEpoch: client.snapshot.scriptEpoch,
          mapEpoch: client.snapshot.mapEpoch,
        })
      ).ok,
      false,
    )
    await job()
    for (const frame of publicFrames) {
      assert.equal(frame.includes('original-written-reading-v1'), false)
      assert.equal(frame.includes(document.paragraphs[0].text), false)
      assert.equal(frame.includes(read.result.assetsIdentity), false)
    }
    report.ownerPrivateReading = true
    report.observerUseRefused = true
    report.otherTargetRefused = true
    assert.equal((await client.pause('0')).ok, true)
    await job()
    server.assertHealthyWorld()
    assert.equal(campaign.areaKnown('0', 44), true)
    assert.equal(campaign.questState('0', 1103), 2)
    const staleEpoch = client.snapshot.scriptEpoch,
      saved = server.createCheckpoint()
    await job()
    assert.equal(saved.version, 78)
    assert.equal(saved.originalItems.version, 3)
    assert.equal(Object.keys(sections(saved)).length, 53)
    const missing = structuredClone(saved)
    delete missing.scripts.engine.attachments[id! + '#1']
    assert.throws(
      () => server.validateCheckpoint(missing),
      (error: unknown) => {
        report.omittedHeaderError = failure(error)
        return /source attachment omitted/.test(JSON.stringify(failure(error)))
      },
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
    await assert.rejects(
      client.command('0', 'use-item', {
        itemId: id!,
        targetId: '0',
        expectedRevision: server.revision,
        scriptEpoch: staleEpoch,
      }),
      (e: any) => e.code === 'STALE_SCRIPT_EPOCH',
    )
    report.staleEpochRefused = true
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
    observer?.close()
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
