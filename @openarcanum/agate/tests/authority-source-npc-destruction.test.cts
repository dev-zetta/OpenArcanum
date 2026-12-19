// SPDX-License-Identifier: GPL-3.0-or-later
// Actual converted1338 and Source NPC ownership. Direct invocation is separate
// from the full original conversation/heartbeat departure route.
const assert: typeof import('node:assert/strict') = require('node:assert/strict'),
  { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const root = path.resolve(__dirname, '../../..'),
  selected = process.env.OPENARCANUM_SOURCE_NPC_DESTRUCTION === '1'
const npcId = 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json',
  attacker = 'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json'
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
          "export {snapshotNpcs} from './client/ClientNpcTypes'",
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
const fault = (error: unknown): unknown =>
  error instanceof Error
    ? {
        message: error.message,
        stack: error.stack,
        ...(error.cause ? { cause: fault(error.cause) } : {}),
        ...(error instanceof AggregateError ? { errors: error.errors.map(fault) } : {}),
      }
    : String(error)
const job = () => new Promise<void>(resolve => setImmediate(resolve))
test('original1338 destroys the living Source NPC atomically and persists its independent lifetime', {
  skip: !selected,
  timeout: 240000,
}, async t => {
  const diagnostics: string[] = [],
    old = console.error,
    report: any = {
      completed: false,
      scope:
        'Direct original1338 on genuine Source starting world, optionally with a partially advanced turn; exact rollback and lifetime restore. No complete dialogue-route/automatic departure, protected spill, desktop/Wine or performance acceptance',
    }
  let server: any, client: any
  try {
    console.error = (...args: unknown[]) => {
      diagnostics.push(args.map(String).join(' '))
      Reflect.apply(old, console, args)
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
      nativeCombat: { profile: 'declared-source-native-combat-v1', actorId: attacker },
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
    const npc = [...server.world.entityManager.entities.values()].find((e: any) => e.sourcePath === npcId) as any
    assert.ok(npc)
    const engine = server.scripts.engine,
      world = server.sourceSpellWorld,
      resource = () => server.resources.publicView().actors.find((row: any) => row.id === npcId),
      active = () =>
        world.actorAnimationSnapshot().cells.filter((row: any) => row.state.actorId === npcId && row.state.active),
      invocation = { scriptId: 'arcanum:1338', entryLine: 0, triggererId: npcId, attacheeId: npcId, playerId: '0' },
      prepare = (body: (draft: any) => void) => engine.prepareHostDraft(body),
      publicLife = () => {
        const row = server.getSnapshot().npcs.find((row: any) => row.id === npcId)
        assert.ok(row)
        return api.snapshotNpcs([row])[0].sourceLifecycle
      }
    const restored = process.env.OPENARCANUM_SOURCE_NPC_DESTRUCTION_CHECKPOINT
    if (restored) {
      const image = JSON.parse(fs.readFileSync(restored, 'utf8'))
      server.applyCheckpoint(server.validateCheckpoint(image))
      await job()
      server.assertHealthyWorld()
      assert.equal(Object.keys(sections(image)).length, 51)
      assert.deepEqual(sections(server.createCheckpoint()), sections(image))
      report.restored = restored
      report.restoredSections = 51
    } else {
      assert.equal(npc.base.flags.has('Destroyed'), false)
      assert.equal(active().length, 0)
      if (process.env.OPENARCANUM_SOURCE_NPC_DESTRUCTION_ACTIVE === '1') {
        const before =
            (world.actorAnimationSnapshot().actors.find((row: any) => row.actorId === npcId).currentAid >>> 11) & 7,
          direction = (before + 4) & 7
        const turn = prepare(draft => {
          assert.equal(world.requestActorAnimationTurn(npcId, direction, draft).scheduled, true)
        })
        turn.commit()
        turn.flushEffects()
        assert.equal((await client.resume('0')).ok, true)
        await server.advanceSimulationAsync(server.scriptTickAt + 1)
        await job()
        assert.equal((await client.pause('0')).ok, true)
        await job()
        server.assertHealthyWorld()
        assert.equal(active().length, 1)
        const now =
          (world.actorAnimationSnapshot().actors.find((row: any) => row.actorId === npcId).currentAid >>> 11) & 7
        assert.notEqual(now, before)
        assert.notEqual(now, direction)
        report.partiallyAdvancedTurn = true
      }
      const initial = server.createCheckpoint(),
        before = sections(initial)
      assert.equal(Object.keys(before).length, 51)
      report.beforeResource = structuredClone(resource())
      const prototype = server.world.entityManager.prototypes.get(String(npc.base.prototype)),
        prototypeFlags = [...prototype.base.flags],
        flags = npc.base.flags,
        flat = flags.has('Flat'),
        noBlock = flags.has('NoBlock')
      const cell = npc.base.location,
        occupied = () =>
          server.checkpointLocationBlocked(
            cell.x,
            cell.y,
            new Map(),
            { [npcId]: false },
            new Map(),
            undefined,
            {},
            server.map,
            new Map(),
            server.world.entityManager.entities,
            { poses: new Map(), flags: new Map(), nativePlayer: server.player },
          )
      assert.equal(occupied(), true)
      const undo = engine.prepare(invocation)
      assert.equal(undo.runDefault, true)
      undo.commit()
      undo.rollback()
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), before)
      report.appliedUndoSections = 51
      const late = prepare(draft => {
        draft.random(1, 100)
        assert.equal(draft.invoke(invocation), true)
        draft.enlist({
          apply() {
            throw Error('Owned late NPC destruction fault')
          },
          rollback() {},
        })
      })
      assert.throws(() => late.commit(), /Owned late NPC destruction fault/)
      late.rollback()
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), before)
      report.lateFaultRollbackSections = 51
      const run = engine.prepare(invocation)
      run.commit()
      run.flushEffects()
      await job()
      server.assertHealthyWorld()
      assert.equal(npc.base.flags === flags, true)
      assert.equal(flags.has('Destroyed'), true)
      assert.equal(npc.scriptOff, true)
      assert.equal(flags.has('Flat'), flat)
      assert.equal(flags.has('NoBlock'), noBlock)
      assert.deepEqual([...prototype.base.flags], prototypeFlags)
      assert.deepEqual(resource(), report.beforeResource)
      assert.equal(resource().life, 'conscious')
      assert.equal(active().length, 0)
      assert.deepEqual(publicLife(), { life: 'conscious', corpseApplied: false, destroyed: true })
      report.original1338Completed = true
      report.noHealthOrCorpseMutation = true
      report.publicLifetime = true
      assert.equal(occupied(), false)
      report.physicalCollisionRemoved = true
      const repeatedBefore = sections(server.createCheckpoint()),
        repeated = prepare(draft => server.items.destroy(npcId, draft, invocation))
      repeated.commit()
      repeated.flushEffects()
      assert.deepEqual(sections(server.createCheckpoint()), repeatedBefore)
      report.repeatedDestructionNoOp = true
      const saved = server.createCheckpoint()
      assert.equal(saved.originalNpcCorpse, null)
      assert.equal(saved.originalNativeCombat.image.npcDeath, null)
      assert.equal(saved.originalNpcDestruction.actors.length, 1)
      assert.equal(saved.originalNpcDestruction.actors[0].actorId, npcId)
      if (process.env.OPENARCANUM_SOURCE_NPC_DESTRUCTION_REPORT) {
        report.destroyedCheckpoint = process.env.OPENARCANUM_SOURCE_NPC_DESTRUCTION_REPORT.replace(
          /\.json$/,
          '.destroyed.checkpoint.json',
        )
        fs.writeFileSync(report.destroyedCheckpoint, JSON.stringify(saved, null, 2) + '\n', { flag: 'wx' })
      }
      server.applyCheckpoint(server.validateCheckpoint(initial))
      await job()
      server.assertHealthyWorld()
      assert.deepEqual(sections(server.createCheckpoint()), before)
      assert.equal(npc.base.flags.has('Destroyed'), false)
      assert.equal(occupied(), true)
      report.aliveRewindSections = 51
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      server.assertHealthyWorld()
      assert.deepEqual(sections(server.createCheckpoint()), sections(saved))
      assert.equal(occupied(), false)
      report.destroyedReloadSections = 51
    }
    assert.equal(server.items.isDestroyed(npcId), true)
    assert.equal(npc.base.flags.has('Destroyed'), true)
    assert.equal(npc.scriptOff, true)
    assert.equal(resource().life, 'conscious')
    assert.deepEqual(publicLife(), { life: 'conscious', corpseApplied: false, destroyed: true })
    assert.equal(active().length, 0)
    assert.equal((await client.resume('0')).ok, true)
    const clock = engine.clockMs
    for (let i = 0; i < 4; i++) {
      await server.advanceSimulationAsync(server.scriptTickAt + 50)
      await job()
      server.assertHealthyWorld()
      assert.equal(active().length, 0)
    }
    report.elapsedGameMs = engine.clockMs - clock
    assert.equal(report.elapsedGameMs, 1600)
    assert.equal((await client.pause('0')).ok, true)
    await job()
    server.assertHealthyWorld()
    if (process.env.OPENARCANUM_SOURCE_NPC_DESTRUCTION_REPORT) {
      report.checkpoint = process.env.OPENARCANUM_SOURCE_NPC_DESTRUCTION_REPORT.replace(/\.json$/, '.checkpoint.json')
      fs.writeFileSync(report.checkpoint, JSON.stringify(server.createCheckpoint(), null, 2) + '\n', { flag: 'wx' })
    }
    assert.deepEqual(diagnostics, [])
    report.completed = true
  } catch (error) {
    report.error = fault(error)
    throw error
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
    } catch (error) {
      cleanupError = error
      report.cleanupError = fault(error)
    } finally {
      console.error = old
    }
    report.diagnostics = diagnostics
    t.diagnostic(JSON.stringify(report))
    if (process.env.OPENARCANUM_SOURCE_NPC_DESTRUCTION_REPORT)
      fs.writeFileSync(process.env.OPENARCANUM_SOURCE_NPC_DESTRUCTION_REPORT, JSON.stringify(report, null, 2) + '\n', {
        flag: 'wx',
      })
    if (cleanupError && !report.error) throw cleanupError
  }
})
