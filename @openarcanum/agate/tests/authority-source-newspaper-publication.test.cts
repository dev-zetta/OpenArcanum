// SPDX-License-Identifier: GPL-3.0-or-later
// Host world-time passage, not accelerated animation, wall-clock day or Rest UI.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const DAY = 86400000,
  FIRST = 32400000,
  attacker = 'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json'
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
const fault = (e: unknown): unknown =>
  e instanceof Error
    ? {
        message: e.message,
        stack: e.stack,
        ...(e.cause ? { cause: fault(e.cause) } : {}),
        ...(e instanceof AggregateError ? { errors: e.errors.map(fault) } : {}),
      }
    : String(e)
test('actual Source newspaper stories publish at midnight then daily and persist their exact global timer and RNG', {
  skip: process.env.OPENARCANUM_SOURCE_NEWSPAPER_PUBLICATION !== '1',
  timeout: 270000,
}, async t => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export {createAuthorityServer} from './server/authority/AuthorityServer'",
          "export {default as AuthorityClient} from './client/network/AuthorityClient'",
          "export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol'",
          "export {originalRandomBetween} from './shared/scripting/OriginalRandom'",
        ].join('\n'),
        resolveDir: path.join(root, '@openarcanum/agate/src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  const mod = new Module(__filename + '.bundle.cjs', module) as any
  mod.filename = __filename + '.bundle.cjs'
  mod.paths = Module._nodeModulePaths(root)
  mod._compile(built.outputFiles[0]!.text, mod.filename)
  const api = mod.exports as any,
    diagnostics: string[] = [],
    oldError = console.error,
    report: any = {
      completed: false,
      publications: [],
      readings: [],
      scope:
        'Actual Source server, byte-backed patched retail newspaper catalog, directly invoked unchanged-semantics original1707, real world-time passage and native27 dispatch. Original midnight/daily story rotation, saved RNG, genuine pause/idle and fresh53-section restore. Read-only article/edition/filler documents preserve all53 sections. Not physical bridge traversal, a wall-clock day, player Rest, newspaper item Use/reading UI or Wine/render acceptance.',
    }
  let server: any, client: any
  try {
    console.error = (...args: unknown[]) => {
      diagnostics.push(args.map(String).join(' '))
      Reflect.apply(oldError, console, args)
    }
    const data = process.env.OPENARCANUM_SOURCE_NEWSPAPER_DATA,
      manifest = process.env.OPENARCANUM_SOURCE_NEWSPAPER_SCRIPTS
    assert.ok(data && manifest)
    server = api.createAuthorityServer({
      dataPath: path.resolve(data),
      scriptManifestPath: path.resolve(manifest),
      mapId: 'Arcanum1-024-fixed',
      port: 0,
      tickMs: 1000,
      soundDirectory: path.join(root, 'local-data/sound-schemes-v2'),
      pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
      nativeCombat: { profile: 'declared-source-native-combat-v1', actorId: attacker },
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
      campaign = server.originalCampaign,
      owner = server.originalNewspapers,
      timers = () => engine.snapshot().scheduled.filter((row: any) => row.event?.kind === 'original-newspaper')
    // Observe the real prepared receipt without changing its clock, candidate,
    // effects or commit. Later heartbeat/animation/generator work shares RNG.
    const originalPassage: import('../src/shared/scripting/ScriptEngine').default['prepareGameTimePassage'] =
      engine.prepareGameTimePassage
    report.clockTransactions = []
    engine.prepareGameTimePassage = function (...args: Parameters<typeof originalPassage>) {
      const tx = Reflect.apply(originalPassage, this, args)
      report.clockTransactions.push({ clockMs: tx.candidate.clockMs, rng: tx.candidate.rng })
      return tx
    }
    assert.ok(owner && campaign)
    assert.equal(engine.randomProfile, 'original-lcg15-v1')
    assert.deepEqual(
      owner.content.genericArticles,
      Array.from({ length: 19 }, (_, i) => 5000 + i * 10),
    )
    report.genericEditionCount = 19
    const readEdition = async (article: number) => {
      const before = sections(server.createCheckpoint())
      // Checkpoint planning captures include WeakRefs. End the job between
      // large images, just as live frames do; never yield inside a transaction.
      await job()
      const doc: import('../src/server/authority/OriginalNewspaperReading').OriginalNewspaperDocument =
        owner.content.read(article)
      assert.equal(doc.articleId, article)
      assert.equal(doc.edition, 'tarantian')
      assert.equal(doc.elements[1]?.text, '[ THE TARANTIAN ]')
      assert.equal(doc.headline?.text.replaceAll('\n', ' '), owner.content.headline(article))
      assert.ok(doc.paragraphs.length > 0 && doc.paragraphs.length <= 9)
      assert.equal(doc.filler.count, 16)
      assert.equal(doc.filler.startRowId, 10)
      assert.equal(doc.filler.repeatFrom, 0)
      assert.deepEqual(
        doc.filler.rows.map(row => row.rowId),
        Array.from({ length: 16 }, (_, i) => 10 + i),
      )
      assert.equal(owner.content.read(article, 'vendigroth').elements[1]?.font, 815)
      assert.deepEqual(sections(server.createCheckpoint()), before)
      await job()
      report.readings.push({
        article,
        unchangedSections: 52,
        documentSha256: crypto.createHash('sha256').update(JSON.stringify(doc)).digest('hex'),
        paragraphs: doc.paragraphs.map(row => ({ rowId: row.rowId, font: row.font, alignment: row.alignment })),
        fillerCount: doc.filler.count,
      })
      return doc
    }
    const input = process.env.OPENARCANUM_SOURCE_NEWSPAPER_CHECKPOINT
    if (input) {
      const image = JSON.parse(fs.readFileSync(input, 'utf8'))
      server.applyCheckpoint(server.validateCheckpoint(image))
      await job()
      server.assertHealthyWorld()
      assert.deepEqual(sections(server.createCheckpoint()), sections(image))
      report.restoredSections = 53
      report.restored = input
      assert.equal(campaign.newspaperQueue().count, 5)
      assert.deepEqual(campaign.newspaperQueue().slots.slice(0, 4), [-1, 1190, 1230, 1070])
    } else {
      assert.ok(engine.clockMs >= 0 && engine.clockMs < FIRST - 1)
      report.initialClockMs = engine.clockMs
      assert.equal(timers().length, 1)
      assert.equal(timers()[0].dueMs, FIRST)
      report.firstDeadline = FIRST
      const before = sections(server.createCheckpoint()),
        invoke = { scriptId: 'arcanum:1707', entryLine: 0, attacheeId: '0', triggererId: '0', playerId: '0' },
        undo = engine.prepare(invoke)
      undo.commit()
      undo.rollback()
      assert.deepEqual(sections(server.createCheckpoint()), before)
      report.bridgeScriptUndoSections = 53
      const run = engine.prepare(invoke)
      run.commit()
      run.flushEffects()
      assert.deepEqual(campaign.newspaperQueue().slots.slice(4, 8), [5000, 1190, 1230, 1070])
      report.directOriginal1707 = true
      const paused = sections(server.createCheckpoint())
      await server.advanceSimulationAsync(server.scriptTickAt + 200)
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), paused)
      await assert.rejects(server.passGameTimeAsync(1), /resumed stationary/)
      assert.deepEqual(sections(server.createCheckpoint()), paused)
      report.pausePreservedSections = 53
      assert.equal((await client.resume('0')).ok, true)
      await server.passGameTimeAsync(FIRST - 1 - engine.clockMs)
      await job()
      server.assertHealthyWorld()
      assert.equal(campaign.newspaperQueue().slots[4], 5000)
      for (const [delta, article, count] of [
        [1, 1190, 7],
        [DAY, 1230, 6],
        [DAY, 1070, 5],
      ]) {
        await server.passGameTimeAsync(delta)
        await job()
        server.assertHealthyWorld()
        const queue = campaign.newspaperQueue()
        assert.equal(queue.slots[4], article)
        assert.equal(queue.count, count)
        assert.equal(timers().length, 1)
        assert.equal(timers()[0].dueMs, engine.clockMs + DAY)
        report.publications.push({ clockMs: engine.clockMs, article, count, nextDeadline: timers()[0].dueMs })
      }
      report.originalStoryHistory = true
    }
    if (server.paused) assert.equal((await client.resume('0')).ok, true)
    const seed = engine.snapshot().rng,
      expected = api.originalRandomBetween(seed, 0, 18),
      delta = timers()[0].dueMs - engine.clockMs
    assert.ok(delta > 0 && delta <= DAY)
    await server.passGameTimeAsync(delta)
    await job()
    server.assertHealthyWorld()
    assert.equal(report.clockTransactions.at(-1).rng, expected.seed)
    assert.equal(campaign.newspaperQueue().slots[4], 5000 + expected.value * 10)
    assert.deepEqual(campaign.newspaperQueue().slots.slice(0, 4), [-1, 1190, 1230, 1070])
    report.genericRandom = {
      beforeSeed: seed,
      publicationSeed: expected.seed,
      afterFrameSeed: engine.snapshot().rng,
      article: campaign.newspaperQueue().slots[4],
    }
    const due = timers()[0].dueMs,
      clock = engine.clockMs
    await server.advanceSimulationAsync(server.scriptTickAt + 50)
    await job()
    server.assertHealthyWorld()
    assert.equal(engine.clockMs - clock, 400)
    assert.equal(timers()[0].dueMs, due)
    report.idleGameMs = 400
    assert.equal((await client.pause('0')).ok, true)
    await job()
    server.assertHealthyWorld()
    // Native combat snapshots are valid only at a genuine paused boundary.
    // Compare every section around each read without bypassing that admission.
    for (const article of [1190, 1230, 1070]) {
      const doc = await readEdition(article)
      assert.deepEqual(
        doc.paragraphs.map(row => row.rowId),
        article === 1230 ? [1231, 1232, 1233] : [article + 1, article + 2],
      )
    }
    await readEdition(campaign.newspaperQueue().slots[4])
    const illustrated = await readEdition(1030)
    assert.deepEqual(
      illustrated.paragraphs.find(row => row.rowId === 1033),
      { rowId: 1033, font: 488, alignment: 'center', text: '6' },
    )
    const saved = server.createCheckpoint()
    assert.equal(saved.version, 78)
    assert.equal(saved.originalCampaign.version, 2)
    assert.equal(Object.keys(sections(saved)).length, 53)
    // Malformed world events are rejected without applying another candidate.
    const baseline = sections(saved)
    for (const change of [
      (v: any) => {
        v.scripts.engine.scheduled = v.scripts.engine.scheduled.filter(
          (r: any) => r.event?.kind !== 'original-newspaper',
        )
      },
      (v: any) => {
        v.scripts.engine.scheduled.find((r: any) => r.event?.kind === 'original-newspaper').event.holderId = '0'
      },
      (v: any) => {
        v.scripts.engine.scheduled.find((r: any) => r.event?.kind === 'original-newspaper').dueMs =
          v.scripts.engine.clockMs + DAY + 1
      },
    ]) {
      const invalid = structuredClone(saved)
      change(invalid)
      assert.throws(() => server.validateCheckpoint(invalid))
      assert.deepEqual(sections(server.createCheckpoint()), baseline)
    }
    report.rejectedMalformedCheckpoints = 3
    assert.deepEqual(diagnostics, [])
    report.completed = true
    if (process.env.OPENARCANUM_SOURCE_NEWSPAPER_REPORT) {
      report.checkpoint = process.env.OPENARCANUM_SOURCE_NEWSPAPER_REPORT.replace(/\.json$/, '.checkpoint.json')
      fs.writeFileSync(report.checkpoint, JSON.stringify(saved, null, 2) + '\n', { flag: 'wx' })
    }
  } catch (e) {
    report.error = fault(e)
    throw e
  } finally {
    client?.close()
    let cleanupError: unknown
    try {
      if (server) {
        await server.stop()
        assert.equal(server.world.entityManager.entities.size, 0)
        assert.equal(server.assetLoader.archives.length, 0)
        assert.equal(server.timer, null)
      }
      report.cleanTeardown = true
    } catch (e) {
      cleanupError = e
      report.cleanupError = fault(e)
    } finally {
      console.error = oldError
    }
    report.diagnostics = diagnostics
    t.diagnostic(JSON.stringify(report))
    if (process.env.OPENARCANUM_SOURCE_NEWSPAPER_REPORT)
      fs.writeFileSync(process.env.OPENARCANUM_SOURCE_NEWSPAPER_REPORT, JSON.stringify(report, null, 2) + '\n', {
        flag: 'wx',
      })
    if (cleanupError && !report.error) throw cleanupError
  }
})
