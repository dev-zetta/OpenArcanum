// SPDX-License-Identifier: GPL-3.0-or-later
// Original1707 is called directly here. This does not witness crossing its tile.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const target = 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json',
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
test('imported1707 queues newspapers atomically and original1330 reacts to its committed bridge flag', {
  skip: process.env.OPENARCANUM_SOURCE_NEWSPAPERS !== '1',
  timeout: 270000,
}, async t => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export {createAuthorityServer} from './server/authority/AuthorityServer';export {default as AuthorityClient} from './client/network/AuthorityClient';export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol'",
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
  const mod = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, name: string): void
  }
  mod.filename = __filename + '.bundle.cjs'
  mod.paths = Module._nodeModulePaths(root)
  mod._compile(built.outputFiles[0]!.text, mod.filename)
  const api = mod.exports as any,
    diagnostics: string[] = [],
    oldError = console.error,
    report: any = {
      completed: false,
      frames: [],
      scope:
        'Direct unchanged-semantics readable original1707 on a genuine Source world; exact newspaper/flag rollback and persistence, then actual1330 heartbeat after genuine walking. Not a physical crossing of original1707 tile, newspaper publication/event27 or rendered/Wine acceptance.',
    }
  let server: any,
    client: any,
    pages = 0
  try {
    console.error = (...args: unknown[]) => {
      diagnostics.push(args.map(String).join(' '))
      Reflect.apply(oldError, console, args)
    }
    const data = process.env.OPENARCANUM_SOURCE_DIALOGUE_DATA,
      manifest = process.env.OPENARCANUM_SOURCE_DIALOGUE_SCRIPTS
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
        onScriptedConversation() {
          pages++
        },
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
      npc = [...server.world.entityManager.entities.values()].find((v: any) => v.sourcePath === target) as any
    assert.ok(campaign && npc)
    const resource = () => server.resources.publicView().actors.find((row: any) => row.id === target),
      beforeResource = structuredClone(resource()),
      input = process.env.OPENARCANUM_SOURCE_NEWSPAPERS_CHECKPOINT
    if (input) {
      const image = JSON.parse(fs.readFileSync(input, 'utf8'))
      server.applyCheckpoint(server.validateCheckpoint(image))
      await job()
      server.assertHealthyWorld()
      assert.deepEqual(sections(server.createCheckpoint()), sections(image))
      report.restoredSections = 52
      report.restored = input
      assert.equal(npc.base.flags.has('Destroyed'), true)
    } else {
      const before = sections(server.createCheckpoint()),
        invoke = { scriptId: 'arcanum:1707', entryLine: 0, attacheeId: '0', triggererId: '0', playerId: '0' }
      assert.equal(Object.keys(before).length, 52)
      assert.equal(engine.snapshot().shared.flags['arcanum:2315'] ?? 0, 0)
      assert.equal(campaign.newspaperQueue().count, 5)
      const undo = engine.prepare(invoke)
      assert.equal(undo.runDefault, false)
      undo.commit()
      undo.rollback()
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), before)
      report.appliedUndoSections = 52
      const late = engine.prepareHostDraft((draft: any) => {
        draft.random(1, 100)
        assert.equal(draft.invoke(invoke), false)
        draft.enlist({
          apply() {
            throw Error('Owned late newspaper fault')
          },
          rollback() {},
        })
      })
      assert.throws(() => late.commit(), /Owned late newspaper fault/)
      late.rollback()
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), before)
      report.lateFaultRollbackSections = 52
      const run = engine.prepare(invoke)
      run.commit()
      run.flushEffects()
      await job()
      server.assertHealthyWorld()
      assert.equal(engine.snapshot().shared.flags['arcanum:2315'], 1)
      assert.deepEqual(campaign.newspaperQueue().slots.slice(4, 8), [5000, 1190, 1230, 1070])
      report.original1707Committed = true
      const queued = sections(server.createCheckpoint()),
        again = engine.prepare(invoke)
      again.commit()
      again.flushEffects()
      assert.deepEqual(sections(server.createCheckpoint()), queued)
      report.repeatedCrossingScriptNoOp = true
      assert.equal((await client.resume('0')).ok, true)
      const ack = await client.move('0', [84140, 90220])
      assert.equal(ack.ok, true)
      for (let i = 0; i < 30 && server.movement; i++) {
        await server.advanceSimulationAsync(server.scriptTickAt + 250)
        await job()
        server.assertHealthyWorld()
        const frame = {
          pc: [server.player.base.location.x, server.player.base.location.y],
          destroyed: npc.base.flags.has('Destroyed'),
          off: npc.scriptOff ?? false,
          moving: !!server.movement,
        }
        report.frames.push(frame)
        console.log(JSON.stringify({ frame: i + 1, ...frame }))
      }
      assert.equal(server.movement, null)
      assert.equal(npc.base.flags.has('Destroyed'), true)
      assert.equal(npc.scriptOff, true)
      report.original1330BridgeCleanup = true
    }
    assert.deepEqual(campaign.newspaperQueue().slots.slice(4, 8), [5000, 1190, 1230, 1070])
    assert.equal(campaign.newspaperQueue().count, 8)
    assert.equal(engine.snapshot().shared.flags['arcanum:2315'], 1)
    assert.equal(engine.peekBinding(target + '#19').scriptId, 'arcanum:1330')
    assert.equal(pages, 0)
    if (server.paused) assert.equal((await client.resume('0')).ok, true)
    const clock = engine.clockMs
    for (let i = 0; i < 4; i++) {
      await server.advanceSimulationAsync(server.scriptTickAt + 50)
      await job()
      server.assertHealthyWorld()
    }
    report.idleGameMs = engine.clockMs - clock
    assert.equal(report.idleGameMs, 1600)
    assert.equal((await client.pause('0')).ok, true)
    await job()
    server.assertHealthyWorld()
    assert.deepEqual(resource(), beforeResource)
    assert.equal(resource().life, 'conscious')
    assert.equal(npc.base.flags.has('Destroyed'), true)
    report.noHealthOrCorpseMutation = true
    const saved = server.createCheckpoint()
    assert.equal(saved.originalCampaign.version, 2)
    assert.equal(saved.originalNpcCorpse, null)
    assert.equal(saved.originalNativeCombat.image.npcDeath, null)
    assert.deepEqual(diagnostics, [])
    report.completed = true
    if (process.env.OPENARCANUM_SOURCE_NEWSPAPERS_REPORT) {
      report.checkpoint = process.env.OPENARCANUM_SOURCE_NEWSPAPERS_REPORT.replace(/\.json$/, '.checkpoint.json')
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
    if (process.env.OPENARCANUM_SOURCE_NEWSPAPERS_REPORT)
      fs.writeFileSync(process.env.OPENARCANUM_SOURCE_NEWSPAPERS_REPORT, JSON.stringify(report, null, 2) + '\n', {
        flag: 'wx',
      })
    if (cleanupError && !report.error) throw cleanupError
  }
})
