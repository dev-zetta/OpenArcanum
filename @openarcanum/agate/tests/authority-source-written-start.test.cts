// SPDX-License-Identifier: GPL-3.0-or-later
// Private original-data witness: genuine Panarii pamphlet birth, native Insert21
// and public pickup/Read. This does not claim a recovered placed pamphlet MOB.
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
test('original Panarii Insert1832 selects saved per-item sermons through public pickup and Read', {
  skip: process.env.OPENARCANUM_SOURCE_WRITTEN_START !== '1',
  timeout: 270000,
}, async t => {
  const report: any = {
      completed: false,
      scope:
        'Actual Source world/player and original14089 pamphlet born through its declared factory, original Insert21/1832 and public pickup/Read; separate source component and saved runtime Written203. Explicit owned Use override tests same-draft read/default behavior. Not a recovered placed pamphlet MOB, Generic technical manual effects, null-handle native equivalence or Wine parity.',
    },
    diagnostics: string[] = []
  let server: any, client: any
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
      },
    )
    await client.start()
    assert.equal((await client.pause('0')).ok, true)
    await job()
    const engine = server.scripts.engine
    let first: string, second: string
    const commit = (tx: any) => {
      tx.commit()
      tx.flushEffects()
      server.publish()
    }
    const invoke = (entryLine: number, id: string) =>
      engine.prepare({ scriptId: 'workshop:written-state', entryLine, attacheeId: id, triggererId: '0', playerId: '0' })
    const current = (id: string) =>
      server.createCheckpoint().originalWrittenStarts.items.find((r: any) => r.id === id)?.textStartLine ?? 0
    const read = async (id: string) => {
      assert.equal((await client.resume('0')).ok, true)
      const value = await client.useItem('0', id, '0', server.revision)
      assert.equal(value.ok, true, JSON.stringify(value))
      assert.equal((await client.pause('0')).ok, true)
      await job()
      return value.result
    }
    if (input) {
      const saved = JSON.parse(fs.readFileSync(input, 'utf8'))
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      server.assertHealthyWorld()
      assert.deepEqual(sections(server.createCheckpoint()), sections(saved))
      await job()
      report.restoredSections = 53
      const books = saved.originalItems.births.filter((r: any) => r.basicPrototypeId === 14069)
      assert.equal(books.length, 2)
      first = books[0].id
      second = books[1].id
      assert.equal(current(first), 1050)
    } else {
      const location = [server.player.base.location.x, server.player.base.location.y],
        before = sections(server.createCheckpoint())
      await job()
      assert.throws(
        () =>
          engine.prepareDraft((draft: any) => {
            server.itemBirths.create(14069, 'Arcanum1-024-fixed', location, draft)
            throw Error('owned pamphlet birth fault')
          }),
        /owned pamphlet birth fault/,
      )
      assert.deepEqual(sections(server.createCheckpoint()), before)
      await job()
      report.creationRollbackSections = 53
      assert.throws(
        () =>
          engine.prepareDraft((draft: any) => {
            const staged = server.itemBirths.create(14069, 'Arcanum1-024-fixed', location, draft)
            draft.invoke({
              scriptId: 'arcanum:1832',
              attachmentId: staged + '#21',
              attachmentPoint: 21,
              attacheeId: staged,
              triggererId: '0',
              playerId: '0',
            })
            throw Error('owned staged pamphlet fault')
          }),
        /owned staged pamphlet fault/,
      )
      assert.deepEqual(sections(server.createCheckpoint()), before)
      await job()
      report.stagedScriptRollbackSections = 53
      commit(
        engine.prepareDraft((draft: any) => {
          first = server.itemBirths.create(14069, 'Arcanum1-024-fixed', location, draft)
          second = server.itemBirths.create(14069, 'Arcanum1-024-fixed', location, draft)
        }),
      )
      await job()
      for (const id of [first!, second!]) {
        assert.equal(engine.peekBinding(id + '#21').scriptId, 'arcanum:1832')
        assert.equal(server.ownership.itemView(id).entity.written.textStartLine, 0)
      }
      assert.equal(server.createCheckpoint().originalWrittenStarts.items.length, 0)
      await job()
      assert.equal((await client.resume('0')).ok, true)
      const pickup = await client.pickup('0', first!, server.revision)
      assert.equal(pickup.ok, true, JSON.stringify(pickup))
      assert.equal((await client.pause('0')).ok, true)
      await job()
      const start = current(first!)
      assert.ok([1090, 1100, 1110, 1120, 1130].includes(start))
      assert.equal(current(second!), 0)
      assert.equal(server.ownership.itemView(first!).entity.written.textStartLine, 0)
      assert.equal(engine.snapshot().attachments[first! + '#21'].flags & 2, 2)
      report.nativeSelectedSermon = start
      report.publicPickup = true
      report.instanceIsolation = true
      report.immutableSourceStart = 0
      const firstRead = await read(first!)
      assert.equal(firstRead.defaultAction, 'run')
      assert.equal(firstRead.document.kind, 'book')
      assert.equal(firstRead.document.startLine, start)
      report.publicOriginalRead = true
      const beforeReinsert = sections(server.createCheckpoint()),
        rng = engine.snapshot().rng
      await job()
      commit(
        engine.prepare({
          scriptId: 'arcanum:1832',
          attachmentId: first! + '#21',
          attachmentPoint: 21,
          attacheeId: first!,
          triggererId: '0',
          playerId: '0',
        }),
      )
      await job()
      assert.equal(engine.snapshot().rng, rng)
      assert.equal(current(first!), start)
      assert.deepEqual(sections(server.createCheckpoint()), beforeReinsert)
      await job()
      report.repeatInsertPreservesRngAnd53Sections = true
      assert.equal((await client.resume('0')).ok, true)
      const dropped = await client.drop('0', first!, server.revision)
      assert.equal(dropped.ok, true, JSON.stringify(dropped))
      const droppedView = server.ownership.itemView(first!)
      report.nativeDropDestination = {
        parent: droppedView.parent,
        mapId: droppedView.map.id,
        location: droppedView.location,
      }
      assert.notEqual(droppedView.parent, server.player.sourcePath, 'native drop must release the player inventory')
      const taken =
        droppedView.parent === null
          ? await client.pickup('0', first!, server.revision)
          : await client.take('0', droppedView.parent, first!, server.revision)
      assert.equal(taken.ok, true, JSON.stringify(taken))
      assert.equal((await client.pause('0')).ok, true)
      await job()
      assert.equal(current(first!), start)
      report.dropPickupPreservesSermon = true
    }
    const otherStart = current(second!)
    assert.ok([0, 1090, 1100, 1110, 1120, 1130].includes(otherStart))
    report.otherItemStartBeforeOwnedUse = otherStart
    const beforeFault = sections(server.createCheckpoint())
    await job()
    assert.throws(() => invoke(1, first!), /unavailable|map/i)
    assert.deepEqual(sections(server.createCheckpoint()), beforeFault)
    await job()
    report.lateFaultRollbackSections = 53
    const undo = invoke(0, first!)
    undo.commit()
    undo.rollback()
    assert.deepEqual(sections(server.createCheckpoint()), beforeFault)
    await job()
    report.appliedUndoSections = 53
    commit(invoke(2, first!))
    await job()
    assert.equal(engine.peekBinding(first! + '#1').scriptId, 'workshop:written-state')
    const previousStart = current(first!),
      beforeArt = sections(server.createCheckpoint())
    await job()
    server.writtenAssets.dispose()
    assert.throws(
      () =>
        engine.prepareDraft((draft: any) => {
          draft.invoke({ scriptId: 'workshop:written-state', attacheeId: first!, triggererId: '0', playerId: '0' })
          server.writtenAssets.validateDocument({ profile: 'original-written-image-v1', kind: 'image', imageId: 816 })
        }),
      /disposed/,
    )
    assert.equal(current(first!), previousStart)
    assert.deepEqual(sections(server.createCheckpoint()), beforeArt)
    await job()
    report.artFaultRollbackSections = 53
    server.writtenAssets = await api.loadOriginalWrittenAssets(
      JSON.parse(fs.readFileSync(path.join(data, 'rules/OriginalWrittenAssets.json'), 'utf8')),
      { readBytes: async (p: string) => fs.readFileSync(path.join(data, p)) },
    )
    const chosen = await read(first!)
    assert.equal(chosen.defaultAction, 'run')
    assert.equal(chosen.document.startLine, 1050)
    assert.equal(current(first!), 1050)
    assert.equal(current(second!), otherStart)
    assert.equal(engine.snapshot().shared.variables['workshop:1'], 1050)
    report.publicOwnedUseSeesStagedStart = true
    const saved = server.createCheckpoint()
    await job()
    assert.equal(saved.version, 78)
    assert.equal(Object.keys(sections(saved)).length, 53)
    assert.equal(saved.originalWrittenStarts.items.length, otherStart === 0 ? 1 : 2)
    assert.equal(saved.originalWrittenStarts.items[0].source.textStartLine, 0)
    const badSource = structuredClone(saved)
    badSource.originalWrittenStarts.items[0].source.prototypeId = 14090
    assert.throws(() => server.validateCheckpoint(badSource))
    assert.deepEqual(sections(server.createCheckpoint()), sections(saved))
    await job()
    const foreign = structuredClone(saved)
    foreign.originalWrittenStarts.items[0].id = 'authority:item:unborn'
    assert.throws(() => server.validateCheckpoint(foreign))
    assert.deepEqual(sections(server.createCheckpoint()), sections(saved))
    await job()
    report.forgedSavedSourcesRefused = true
    const malformed = structuredClone(saved)
    malformed.originalWrittenStarts.items[0].textStartLine = 2147483648
    assert.throws(() => server.validateCheckpoint(malformed))
    assert.deepEqual(sections(server.createCheckpoint()), sections(saved))
    await job()
    report.invalidSavedValueRefused = true
    const staleEpoch = client.snapshot.scriptEpoch
    server.applyCheckpoint(server.validateCheckpoint(saved))
    await job()
    server.assertHealthyWorld()
    assert.deepEqual(sections(server.createCheckpoint()), sections(saved))
    await job()
    report.sameServerRestoreSections = 53
    await assert.rejects(
      client.command('0', 'use-item', {
        itemId: first!,
        targetId: '0',
        expectedRevision: server.revision,
        scriptEpoch: staleEpoch,
      }),
      (e: any) => e.code === 'STALE_SCRIPT_EPOCH',
    )
    report.staleEpochRefused = true
    assert.equal(server.ownership.itemView(first!).entity.written.textStartLine, 0)
    assert.equal(engine.snapshot().attachments[first! + '#21'].scriptId, 'arcanum:1832')
    report.originalInsertRetained = true
    report.ids = [first!, second!]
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
