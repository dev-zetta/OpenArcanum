// SPDX-License-Identifier: GPL-3.0-or-later
// Original Source world and public owned override. Original display entries are
// invoked explicitly; this is not a recovered Mannox/mural/manual MOB witness.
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
test('Source direct written scripts, private images and public owned Use survive rollback and fresh restore', {
  skip: process.env.OPENARCANUM_SOURCE_WRITTEN_PRESENTATIONS !== '1',
  timeout: 270000,
}, async t => {
  const report: any = {
      completed: false,
      scope:
        'Actual Source world/player, unchanged original Eakins item creation/pickup/Use, explicit original display entry calls, and a declared owned Use override. Not recovered Mannox/mural/manual MOB bindings, Generic manual insertion/stat effects, full tomb quest branch, Wine parity or full campaign acceptance.',
    },
    diagnostics: string[] = [],
    ownerEvents: any[] = [],
    observerEvents: any[] = [],
    publicFrames: string[] = []
  let server: any, client: any, observer: any
  try {
    const api = require(path.resolve(process.env.OPENARCANUM_SOURCE_WRITTEN_API!)),
      data = path.resolve(process.env.OPENARCANUM_SOURCE_WRITTEN_DATA!),
      manifest = path.resolve(process.env.OPENARCANUM_SOURCE_WRITTEN_SCRIPTS!),
      input = process.env.OPENARCANUM_SOURCE_WRITTEN_CHECKPOINT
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
        onPresentation(e: any) {
          ownerEvents.push(e)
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
    observer.on('authority:presentation', (e: any) => observerEvents.push(e))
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
    let id: string
    const waitFor = async (count: number) => {
      const until = performance.now() + 5000
      while (ownerEvents.length < count && performance.now() < until)
        await new Promise<void>(resolve => setTimeout(resolve, 5))
      assert.equal(ownerEvents.length, count, 'private event count')
    }
    if (input) {
      const saved = JSON.parse(fs.readFileSync(input, 'utf8'))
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
      const location = [server.player.base.location.x, server.player.base.location.y],
        before = sections(server.createCheckpoint())
      await job()
      assert.throws(
        () =>
          engine.prepareDraft((draft: any) => {
            server.itemBirths.create(14070, 'Arcanum1-024-fixed', location, draft)
            throw Error('owned creation abort')
          }),
        /owned creation abort/,
      )
      assert.deepEqual(sections(server.createCheckpoint()), before)
      await job()
      const tx = engine.prepareDraft((draft: any) => {
        id = server.itemBirths.create(14070, 'Arcanum1-024-fixed', location, draft)
      })
      tx.commit()
      tx.flushEffects()
      await job()
      id = server.itemBirths.checkpoint().births.find((r: any) => r.basicPrototypeId === 14070).id
      assert.equal((await client.resume('0')).ok, true)
      assert.equal((await client.pickup('0', id!, server.revision)).ok, true)
      await job()
      assert.equal(engine.peekBinding(id! + '#1').scriptId, 'arcanum:1891')
      const read = await client.useItem('0', id!, '0', server.revision)
      assert.equal(read.ok, true, JSON.stringify(read))
      assert.equal(read.result.defaultAction, 'run')
      assert.equal(read.result.document.startLine, 1020)
      assert.equal(read.result.assetsIdentity, server.writtenAssets.identity)
      assert.equal(campaign.areaKnown('0', 44), true)
      assert.equal(campaign.questState('0', 1103), 2)
      assert.equal((await client.pause('0')).ok, true)
      await job()
      report.nativeEakinsPublicUse = true
      report.publicPickup = true
      report.creationRollbackSections = 53
    }
    const invoke = (scriptId: string, entryLine = 0, triggererId: string | null = '0') =>
      engine.prepare({
        scriptId,
        entryLine,
        attacheeId: id!,
        ...(triggererId === null ? {} : { triggererId }),
        playerId: '0',
      })
    const commit = (tx: any) => {
      tx.commit()
      tx.flushEffects()
      server.publish()
    }
    const flag = JSON.parse(fs.readFileSync(manifest, 'utf8')).symbols.flags.pcHasLookedAtPelojianSMural
    assert.ok(Number.isInteger(flag))
    const before = sections(server.createCheckpoint())
    await job()
    const oldFlag = engine.snapshot().shared.flags['arcanum:' + flag] ?? 0,
      count = ownerEvents.length
    server.writtenAssets.dispose()
    assert.throws(
      () => invoke('arcanum:2686'),
      (e: any) =>
        e.source?.scriptId === 'arcanum:2686' && e.source?.operation === 'writtenUiStartImage' && e.source?.line === 1,
    )
    assert.equal(engine.snapshot().shared.flags['arcanum:' + flag] ?? 0, oldFlag)
    assert.deepEqual(sections(server.createCheckpoint()), before)
    await job()
    assert.equal(ownerEvents.length, count)
    assert.equal(server.scriptEffects.length, 0)
    report.missingArtRollbackSections = 53
    server.writtenAssets = await api.loadOriginalWrittenAssets(
      JSON.parse(fs.readFileSync(path.join(data, 'rules/OriginalWrittenAssets.json'), 'utf8')),
      { readBytes: async (p: string) => fs.readFileSync(path.join(data, p)) },
    )
    const expected = [
      ['arcanum:2919', 0, 'book', 1580],
      ['arcanum:2881', 0, 'plaque', 1120],
      ['arcanum:2686', 0, 'image', 788],
      ['arcanum:2817', 0, 'image', 803],
      ['arcanum:1185', 2, 'image', 816],
    ] as const
    report.originalDisplayEntries = []
    for (const [scriptId, entryLine, kind, row] of expected) {
      const prior = ownerEvents.length,
        tx = invoke(scriptId, entryLine)
      assert.equal(ownerEvents.length, prior)
      tx.commit()
      assert.equal(ownerEvents.length, prior)
      tx.flushEffects()
      assert.equal(ownerEvents.length, prior)
      server.publish()
      await waitFor(prior + 1)
      const event = api.readAuthorityPresentation(ownerEvents.at(-1))
      assert.equal(event.type, 'written')
      assert.equal(event.targetId, '0')
      assert.equal(event.mapId, 'Arcanum1-024-fixed')
      assert.equal(event.document.kind, kind)
      assert.equal(kind === 'image' ? event.document.imageId : event.document.startLine, row)
      assert.equal(event.assetsIdentity, server.writtenAssets.identity)
      const pages = api.prepareWrittenPages(server.writtenAssets, event.document),
        spread = pages.spread(0)
      assert.equal(spread.bitmap.width, 668)
      assert.equal(spread.bitmap.height, 400)
      report.originalDisplayEntries.push({
        scriptId,
        entryLine,
        kind,
        row,
        pages: pages.count,
        rgbaSha256: crypto.createHash('sha256').update(spread.bitmap.pixels).digest('hex'),
      })
    }
    assert.equal(engine.snapshot().shared.flags['arcanum:' + flag], 1)
    report.originalMuralFlag = flag
    const noncontrolled = ownerEvents.length
    commit(invoke('arcanum:2919', 0, id!))
    commit(invoke('arcanum:2919', 0, null))
    await job()
    assert.equal(ownerEvents.length, noncontrolled)
    report.noncontrolledAndNullNoOp = true
    const faultBefore = sections(server.createCheckpoint())
    await job()
    const faultCount = ownerEvents.length
    assert.throws(() => invoke('workshop:written-presentation', 4), /unavailable|map/i)
    assert.deepEqual(sections(server.createCheckpoint()), faultBefore)
    await job()
    assert.equal(engine.snapshot().shared.variables['workshop:99'] ?? 0, 0)
    assert.equal(server.scriptEffects.length, 0)
    server.publish()
    await job()
    assert.equal(ownerEvents.length, faultCount)
    report.lateFaultRollbackSections = 53
    // Explicit editable override, retaining the original PRO/source-slot proof.
    commit(invoke('workshop:written-presentation', 3))
    await job()
    assert.equal(engine.peekBinding(id! + '#1').scriptId, 'workshop:written-presentation')
    assert.equal(server.ownership.itemView(id!).entity.written.textStartLine, 1020)
    assert.equal((await client.resume('0')).ok, true)
    const publicCount = ownerEvents.length,
      used = await client.useItem('0', id!, '0', server.revision)
    assert.equal(used.ok, true, JSON.stringify(used))
    assert.equal(used.result.defaultAction, 'skip')
    assert.equal(used.result.document, null)
    await waitFor(publicCount + 1)
    assert.equal(ownerEvents.at(-1).document.kind, 'book')
    assert.equal(ownerEvents.at(-1).document.startLine, 1050)
    report.publicOwnedUse = true
    report.publicDefaultSuppressed = true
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
    assert.equal((await client.pause('0')).ok, true)
    await job()
    assert.deepEqual(observerEvents, [])
    for (const frame of publicFrames) {
      assert.equal(frame.includes('original-written-reading-v1'), false)
      assert.equal(frame.includes('original-written-image-v1'), false)
      assert.equal(frame.includes(server.writtenAssets.identity), false)
    }
    report.ownerPrivate = true
    report.observerUseRefused = true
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
      (e: unknown) => JSON.stringify(failure(e)).includes('source attachment omitted'),
    )
    assert.deepEqual(sections(server.createCheckpoint()), sections(saved))
    await job()
    server.applyCheckpoint(server.validateCheckpoint(saved))
    await job()
    server.assertHealthyWorld()
    assert.deepEqual(sections(server.createCheckpoint()), sections(saved))
    await job()
    assert.equal(engine.peekBinding(id! + '#1').scriptId, 'workshop:written-presentation')
    report.sameServerRestoreSections = 53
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
    report.versions = {
      world: 78,
      native: 20,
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
