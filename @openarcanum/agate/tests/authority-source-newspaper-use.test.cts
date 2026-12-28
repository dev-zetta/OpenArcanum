// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in real-data witness; owned module overrides are declared mods, not MOB recovery.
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
test('actual Source held newspaper Use respects hooks, owner privacy, glyphs and fresh restore', {
  skip: process.env.OPENARCANUM_SOURCE_NEWSPAPER_USE !== '1',
  timeout: 270000,
}, async t => {
  const report: any = {
      completed: false,
      scope:
        'Actual original-data server and public owner pickup/Use. Three owned editable modules; original1530 is an explicit mod binding. Not recovered newspaper MOB bindings, original TIG layout, Wine parity or full campaign acceptance.',
    },
    diagnostics: string[] = [],
    publicFrames: string[] = [],
    messages: any[] = []
  let server: any, client: any, observer: any
  try {
    const api = require(path.resolve(process.env.OPENARCANUM_SOURCE_NEWSPAPER_API!)),
      data = path.resolve(process.env.OPENARCANUM_SOURCE_NEWSPAPER_DATA!),
      manifest = path.resolve(process.env.OPENARCANUM_SOURCE_NEWSPAPER_SCRIPTS!)
    const input = process.env.OPENARCANUM_SOURCE_NEWSPAPER_CHECKPOINT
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
    const handlers = {
      onSnapshot() {},
      onError(e: unknown) {
        diagnostics.push(String(e))
      },
      onPresentation(e: any) {
        messages.push(e)
      },
    }
    client = new api.AuthorityClient(
      { url: session.url, token: session.ownerToken, protocolVersion: api.AUTHORITY_PROTOCOL_VERSION },
      handlers,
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
    const engine = server.scripts.engine
    let ids: string[] = []
    if (input) {
      const saved = JSON.parse(fs.readFileSync(input, 'utf8'))
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      server.assertHealthyWorld()
      assert.deepEqual(sections(server.createCheckpoint()), sections(saved))
      await job()
      report.restoredSections = 53
      ids = saved.originalItems.births
        .filter((r: any) => r.newspaperArticleId !== undefined)
        .sort((a: any, b: any) => a.sequence - b.sequence)
        .map((r: any) => r.id)
    } else {
      for (let entryLine = 0; entryLine < 4; entryLine++) {
        const tx = engine.prepare({
          scriptId: 'workshop:newspaper-spawn',
          entryLine,
          attacheeId: '0',
          triggererId: '0',
          playerId: '0',
        })
        tx.commit()
        tx.flushEffects()
        await job()
        server.assertHealthyWorld()
      }
      ids = server.itemBirths
        .checkpoint()
        .births.filter((r: any) => r.newspaperArticleId !== undefined)
        .sort((a: any, b: any) => a.sequence - b.sequence)
        .map((r: any) => r.id)
      assert.equal(ids.length, 4)
      assert.deepEqual(
        ids.map(id => server.ownership.itemView(id).entity.written.textStartLine),
        [1030, 1080, 5000, 5000],
      )
      report.createdThroughEditableSdk = 4
      assert.equal((await client.resume('0')).ok, true)
      for (const id of ids) {
        const ack = await client.pickup('0', id, server.revision)
        assert.equal(ack.ok, true, JSON.stringify(ack))
        assert.equal(server.ownership.itemView(id).parent, server.player.sourcePath)
        await job()
      }
      report.publicPickups = 4
    }
    assert.equal(ids.length, 4)
    if (server.paused) assert.equal((await client.resume('0')).ok, true)
    const inventory = await client.inventory('0')
    assert.equal(inventory.ok, true)
    const itemRows = inventory.result.items ?? inventory.result.inventory?.items
    assert.ok(Array.isArray(itemRows), 'actual inventory rows required')
    for (const id of ids)
      assert.deepEqual(itemRows.find((r: any) => r.id === id)?.use, {
        profile: 'original-newspaper-use-v1',
        targetIds: ['0'],
      })
    const read = await client.useItem('0', ids[0]!, '0', server.revision)
    assert.equal(read.ok, true, JSON.stringify(read))
    assert.equal(read.result.defaultAction, 'run')
    const doc = api.readPrivateNewspaperDocument(read.result.document)
    assert.equal(doc.articleId, 1030)
    assert.equal(doc.paragraphs.find((r: any) => r.rowId === 1033).text, '6')
    const glyph = api.rasterizeNewspaperGlyphs(
      fs.readFileSync(path.join(data, 'source/newspapers/NewsIconsFont.ART')),
      doc,
    )[0]
    assert.equal(glyph.rowId, 1033)
    assert.equal(glyph.width, 80)
    assert.equal(glyph.height, 81)
    assert.ok(glyph.pixels.some((v: number) => v === 255))
    assert.ok(glyph.pixels.some((v: number) => v === 0))
    report.originalIllustration = {
      rowId: glyph.rowId,
      width: glyph.width,
      height: glyph.height,
      rgbaSha256: crypto.createHash('sha256').update(glyph.pixels).digest('hex'),
    }
    const hooked = await client.useItem('0', ids[1]!, '0', server.revision)
    assert.equal(hooked.ok, true, JSON.stringify(hooked))
    assert.equal(hooked.result.defaultAction, 'run')
    assert.equal(hooked.result.document.articleId, 1080)
    const flag = JSON.parse(fs.readFileSync(manifest, 'utf8')).symbols.flags.pcHasUsedMurderNewspaper
    assert.ok(Number.isInteger(flag))
    assert.equal(engine.snapshot().shared.flags['arcanum:' + flag], 1)
    report.original1530Flag = flag
    const skipped = await client.useItem('0', ids[2]!, '0', server.revision)
    assert.equal(skipped.ok, true, JSON.stringify(skipped))
    assert.equal(skipped.result.defaultAction, 'skip')
    assert.equal(skipped.result.document, null)
    assert.ok(engine.snapshot().shared.variables['workshop:2'] >= 1)
    await assert.rejects(client.useItem('0', ids[3]!, '0', server.revision), (e: any) => e.code === 'ITEM_USE_FAULT')
    assert.equal(engine.snapshot().shared.variables['workshop:3'] ?? 0, 0)
    assert.equal(
      (
        await observer.timeout(10000).emitWithAck('authority:command', {
          version: api.AUTHORITY_PROTOCOL_VERSION,
          id: 1,
          actorId: '0',
          type: 'use-item',
          itemId: ids[0],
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
      assert.equal(frame.includes('original-newspaper-reading-v1'), false)
      assert.equal(frame.includes(doc.headline.text), false)
    }
    assert.equal(
      messages.some(e => JSON.stringify(e).includes('This uncommitted message')),
      false,
    )
    report.ownerPrivateReading = true
    report.skipDefault = true
    report.publicFaultRefused = true
    report.observerUseRefused = true
    assert.equal((await client.pause('0')).ok, true)
    await job()
    const before = sections(server.createCheckpoint())
    await job()
    assert.throws(
      () =>
        engine.prepare({
          scriptId: 'workshop:newspaper-fault',
          attachmentId: ids[3] + '#1',
          attachmentPoint: 1,
          attacheeId: ids[3],
          triggererId: '0',
          playerId: '0',
        }),
      /unavailable|map|destination/i,
    )
    assert.deepEqual(sections(server.createCheckpoint()), before)
    await job()
    report.hookFaultRollbackSections = 53
    const staleEpoch = client.snapshot.scriptEpoch
    const saved = server.createCheckpoint()
    assert.equal(saved.version, 78)
    assert.equal(saved.originalItems.version, 3)
    assert.equal(Object.keys(sections(saved)).length, 53)
    await job()
    server.applyCheckpoint(server.validateCheckpoint(saved))
    await job()
    server.assertHealthyWorld()
    assert.deepEqual(sections(server.createCheckpoint()), sections(saved))
    await job()
    await assert.rejects(
      client.command('0', 'use-item', {
        itemId: ids[0],
        targetId: '0',
        expectedRevision: server.revision,
        scriptEpoch: staleEpoch,
      }),
      (e: any) => e.code === 'STALE_SCRIPT_EPOCH',
    )
    report.staleEpochRefused = true
    assert.equal((await client.resume('0')).ok, true)
    const clock = engine.clockMs
    await server.advanceSimulationAsync(server.scriptTickAt + 50)
    await job()
    assert.equal(engine.clockMs - clock, 400)
    assert.equal((await client.pause('0')).ok, true)
    await job()
    server.assertHealthyWorld()
    const current = server.createCheckpoint()
    report.idleGameMs = 400
    report.itemIds = ids
    report.articleIds = current.originalItems.births
      .filter((r: any) => ids.includes(r.id))
      .map((r: any) => r.newspaperArticleId)
    report.versions = {
      world: current.version,
      protocol: api.AUTHORITY_PROTOCOL_VERSION,
      rules: api.CHECKPOINT_RULES_VERSION,
      births: current.originalItems.version,
    }
    assert.deepEqual(diagnostics, [])
    report.completed = true
    if (process.env.OPENARCANUM_SOURCE_NEWSPAPER_REPORT) {
      report.checkpoint = process.env.OPENARCANUM_SOURCE_NEWSPAPER_REPORT.replace(/\.json$/, '.checkpoint.json')
      fs.writeFileSync(report.checkpoint, JSON.stringify(current, null, 2) + '\n', { flag: 'wx' })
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
    if (process.env.OPENARCANUM_SOURCE_NEWSPAPER_REPORT)
      fs.writeFileSync(process.env.OPENARCANUM_SOURCE_NEWSPAPER_REPORT, JSON.stringify(report, null, 2) + '\n', {
        flag: 'wx',
      })
    if (cleanup && !report.error) throw cleanup
  }
})
