// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in genuine Source turn cancellation. This does not grant Script68 NPC destruction.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const selected = process.env.OPENARCANUM_SOURCE_FORCE_CANCEL === '1',
  root = path.resolve(__dirname, '../../..')
const speaker = 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json',
  nativeActor = 'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json'
let api: any
before(async () => {
  if (!selected) return
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export {createAuthorityServer} from './server/authority/AuthorityServer'",
          "export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol'",
          "export {default as AuthorityClient} from './client/network/AuthorityClient'",
        ].join('\n'),
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        loader: 'ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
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
test('genuine Source William force-cancellation joins shared slots, exact undo, idle clock and checkpoints', {
  skip: !selected,
  timeout: 240000,
}, async t => {
  const diagnostics: string[] = [],
    oldError = console.error,
    report: any = {
      completed: false,
      scope:
        'Genuine Source enrolled turn53 force-abort and idle restore; no Script68 live NPC destruction, distant1338 or desktop/Wine acceptance',
    }
  let server: any, client: any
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
      soundDirectory: path.resolve('local-data/sound-schemes-v2'),
      pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
      nativeCombat: { profile: 'declared-source-native-combat-v1', actorId: nativeActor },
    })
    const session = await server.start()
    clearInterval(server.timer)
    server.timer = null
    client = new api.AuthorityClient(
      { url: session.url, token: session.ownerToken, protocolVersion: api.AUTHORITY_PROTOCOL_VERSION },
      {
        onSnapshot() {},
        onError(error: unknown) {
          diagnostics.push(String(error))
        },
      },
    )
    await client.start()
    assert.equal((await client.pause('0')).ok, true)
    await job()
    const world = server.sourceSpellWorld,
      engine = server.scripts.engine,
      read = () => world.actorAnimationSnapshot(),
      active = () => read().cells.filter((c: any) => c.state.actorId === speaker && c.state.active),
      word = () => {
        const a = read().actors.find((a: any) => a.actorId === speaker)
        assert.ok(a)
        return a.currentAid
      },
      prepare = (body: (draft: any) => void) => engine.prepareHostDraft(body)
    const restore = process.env.OPENARCANUM_SOURCE_FORCE_CANCEL_CHECKPOINT
    if (restore) {
      const image = JSON.parse(fs.readFileSync(restore, 'utf8'))
      server.applyCheckpoint(server.validateCheckpoint(image))
      await job()
      server.assertHealthyWorld()
      assert.equal(Object.keys(sections(image)).length, 51)
      assert.deepEqual(sections(server.createCheckpoint()), sections(image))
      report.restoredSections = 51
      report.restored = restore
      assert.equal(active().length, 0)
    } else {
      const activeRestore = process.env.OPENARCANUM_SOURCE_FORCE_CANCEL_ACTIVE_CHECKPOINT
      let direction: number
      if (activeRestore) {
        const image = JSON.parse(fs.readFileSync(activeRestore, 'utf8'))
        server.applyCheckpoint(server.validateCheckpoint(image))
        await job()
        server.assertHealthyWorld()
        assert.deepEqual(sections(server.createCheckpoint()), sections(image))
        report.activeRestoredSections = 51
        report.activeRestored = activeRestore
        assert.equal(active().length, 1)
        direction = active()[0].state.frames[0].rotation
        assert.notEqual((word() >>> 11) & 7, direction)
      } else {
        assert.equal(active().length, 0)
        const initialDirection = (word() >>> 11) & 7
        direction = (initialDirection + 4) & 7
        const request = prepare(draft => {
          const r = world.requestActorAnimationTurn(speaker, direction, draft)
          assert.equal(r.nativeReturn, 1)
          assert.equal(r.scheduled, true)
        })
        request.commit()
        request.flushEffects()
        assert.equal(active().length, 1)
        assert.equal((await client.resume('0')).ok, true)
        await server.advanceSimulationAsync(server.scriptTickAt + 1)
        await job()
        server.assertHealthyWorld()
        assert.equal((await client.pause('0')).ok, true)
        await job()
        assert.equal(active().length, 1)
        assert.notEqual((word() >>> 11) & 7, initialDirection)
        assert.notEqual((word() >>> 11) & 7, direction)
        report.productionFramePartialTurn = true
      }
      const image = server.createCheckpoint(),
        before = sections(image)
      assert.equal(Object.keys(before).length, 51)
      if (process.env.OPENARCANUM_SOURCE_FORCE_CANCEL_REPORT) {
        report.activeCheckpoint = process.env.OPENARCANUM_SOURCE_FORCE_CANCEL_REPORT.replace(
          /\.json$/,
          '.active.checkpoint.json',
        )
        fs.writeFileSync(report.activeCheckpoint, JSON.stringify(image, null, 2) + '\n', { flag: 'wx' })
      }
      const undo = prepare(draft => {
        assert.equal(world.cancelActorAnimations(speaker, draft), 1)
      })
      undo.commit()
      undo.rollback()
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), before)
      assert.equal(active().length, 1)
      report.appliedUndoSections = 51
      const late = prepare(draft => {
        draft.random(1, 100)
        assert.equal(world.cancelActorAnimations(speaker, draft), 1)
        draft.enlist({
          apply() {
            throw Error('Owned late force-cancel fault')
          },
          rollback() {},
        })
      })
      assert.throws(() => late.commit(), /Owned late force-cancel fault/)
      late.rollback()
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), before)
      assert.equal(active().length, 1)
      report.lateFaultRollbackSections = 51
      assert.throws(() =>
        prepare(draft => {
          draft.random(1, 100)
          try {
            world.cancelActorAnimations('0', draft)
          } catch {}
        }),
      )
      assert.deepEqual(sections(server.createCheckpoint()), before)
      report.foreignActorRollbackSections = 51
      const cancel = prepare(draft => {
        assert.equal(world.cancelActorAnimations(speaker, draft), 1)
      })
      cancel.commit()
      cancel.flushEffects()
      await job()
      server.assertHealthyWorld()
      assert.equal(active().length, 0)
      assert.equal((word() >>> 11) & 7, direction)
      const scheduler = world.animationSchedulerSnapshot()
      assert.equal(
        scheduler.cells.some((c: any) => c.subject === speaker && c.lane === 'turn'),
        false,
      )
      const npc = [...server.world.entityManager.entities.values()].find((e: any) => e.sourcePath === speaker) as any
      assert.ok(npc)
      assert.equal(npc.base.flags.has('Destroyed'), false)
      report.forceCancelled = true
      report.cleanupDirection = direction
      report.slotReleased = true
      report.actorPreserved = true
      const again = prepare(draft => assert.equal(world.cancelActorAnimations(speaker, draft), 1))
      again.commit()
      again.flushEffects()
      report.repeatedIdleCancellation = true
    }
    assert.equal((await client.resume('0')).ok, true)
    const beforeClock = engine.clockMs
    for (let i = 0; i < 4; i++) {
      await server.advanceSimulationAsync(server.scriptTickAt + 50)
      await job()
      server.assertHealthyWorld()
      assert.equal(active().length, 0)
    }
    report.elapsedGameMs = engine.clockMs - beforeClock
    assert.equal(report.elapsedGameMs, 1600)
    assert.equal((await client.pause('0')).ok, true)
    await job()
    server.assertHealthyWorld()
    assert.deepEqual(diagnostics, [])
    const out = process.env.OPENARCANUM_SOURCE_FORCE_CANCEL_REPORT
    if (out) {
      report.checkpoint = out.replace(/\.json$/, '.checkpoint.json')
      fs.writeFileSync(report.checkpoint, JSON.stringify(server.createCheckpoint(), null, 2) + '\n', { flag: 'wx' })
    }
    report.completed = true
  } catch (error) {
    report.error = error instanceof Error ? { message: error.message, stack: error.stack } : String(error)
    throw error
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
      console.error = oldError
    }
    report.diagnostics = diagnostics
    t.diagnostic(JSON.stringify(report))
    if (process.env.OPENARCANUM_SOURCE_FORCE_CANCEL_REPORT)
      fs.writeFileSync(process.env.OPENARCANUM_SOURCE_FORCE_CANCEL_REPORT, JSON.stringify(report, null, 2) + '\n', {
        flag: 'wx',
      })
  }
})
