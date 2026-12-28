// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in original data, using checkpoints produced by genuine gameplay only.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const crypto = require('node:crypto') as typeof import('node:crypto')
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const attacker = 'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json'
const agent = 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
const job = () => new Promise<void>(resolve => setImmediate(resolve))
const canonical = (value: any): any =>
  Array.isArray(value)
    ? value.map(canonical)
    : value && typeof value === 'object'
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map(key => [key, canonical(value[key])]),
        )
      : value
const sections = (image: any) =>
  Object.fromEntries(
    Object.keys(image)
      .filter(key => key !== 'savedAt')
      .sort()
      .map(key => [
        key,
        crypto
          .createHash('sha256')
          .update(JSON.stringify(canonical(image[key])))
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

test('completed original conversation leads to automatic1338 departure during genuine native walking', {
  skip: process.env.OPENARCANUM_SOURCE_AGENT_DEPARTURE_FLOW !== '1',
  timeout: 270000,
}, async t => {
  const root = path.resolve(__dirname, '../../..'),
    data = process.env.OPENARCANUM_SOURCE_DIALOGUE_DATA,
    manifest = process.env.OPENARCANUM_SOURCE_DIALOGUE_SCRIPTS,
    input = process.env.OPENARCANUM_SOURCE_AGENT_DEPARTURE_CHECKPOINT,
    output = process.env.OPENARCANUM_SOURCE_AGENT_DEPARTURE_REPORT,
    phase = process.env.OPENARCANUM_SOURCE_AGENT_DEPARTURE_PHASE ?? 'remove'
  assert.ok(data && manifest && input)
  assert.ok(['near', 'remove', 'restore'].includes(phase))
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export {createAuthorityServer} from './server/authority/AuthorityServer'",
          "export {default as AuthorityClient} from './client/network/AuthorityClient'",
          "export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol'",
          "export {snapshotNpcs} from './client/ClientNpcTypes'",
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
  const mod = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, name: string): void
  }
  mod.filename = __filename + '.bundle.cjs'
  mod.paths = Module._nodeModulePaths(root)
  mod._compile(built.outputFiles[0]!.text, mod.filename)
  const api = mod.exports as any,
    clients: any[] = [],
    diagnostics: string[] = [],
    oldError = console.error,
    report: any = {
      completed: false,
      phase,
      frames: [],
      scope:
        'Original1338 on the real heartbeat clock after genuine original1330/1329 completion and native walking. Checkpoint boundaries retain one fresh schema75 gameplay history; no position, flag, RNG, attachment or save-identity edits. No desktop/Wine or performance acceptance.',
    }
  let server: any,
    unexpectedPages = 0
  try {
    console.error = (...args: unknown[]) => {
      diagnostics.push(args.map(String).join(' '))
      Reflect.apply(oldError, console, args)
    }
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
    const views: Record<string, any> = {},
      connect = async (role: string, token: string) => {
        const client = new api.AuthorityClient(
          { url: session.url, token, protocolVersion: api.AUTHORITY_PROTOCOL_VERSION },
          {
            onSnapshot(snapshot: any) {
              const npc = snapshot.npcs.find((row: any) => row.id === agent)
              if (npc) views[role] = structuredClone(npc.sourceLifecycle)
            },
            onScriptedConversation() {
              unexpectedPages++
            },
            onError(error: unknown) {
              diagnostics.push(String(error))
            },
          },
        )
        clients.push(client)
        await client.start()
        return client
      }
    const owner = await connect('owner', session.ownerToken)
    assert.equal((await owner.pause('0')).ok, true)
    const observer = io(session.url, {
      auth: { version: api.AUTHORITY_PROTOCOL_VERSION, token: session.observerToken },
      transports: ['websocket'],
      autoConnect: false,
      reconnection: false,
    })
    clients.push(observer)
    observer.on('authority:snapshot', (snapshot: any) => {
      const npc = snapshot.npcs.find((row: any) => row.id === agent)
      if (npc) views.observer = api.snapshotNpcs([npc])[0].sourceLifecycle
    })
    observer.on('authority:scripted-conversation', () => {
      unexpectedPages++
    })
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      await Promise.race([
        new Promise<void>((resolve, reject) => {
          observer.once('connect', resolve)
          observer.once('connect_error', reject)
          observer.connect()
        }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(Error('Observer connection timed out')), 10000)
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
    assert.equal(
      (await observer.timeout(3000).emitWithAck('authority:join', { version: api.AUTHORITY_PROTOCOL_VERSION })).role,
      'observer',
    )
    const image = JSON.parse(fs.readFileSync(input, 'utf8'))
    server.applyCheckpoint(server.validateCheckpoint(image))
    await job()
    assert.equal(Object.keys(sections(image)).length, 51)
    assert.deepEqual(sections(server.createCheckpoint()), sections(image))
    report.restored = input
    report.restoredSections = 51
    const npc = [...server.world.entityManager.entities.values()].find(
      (entity: any) => entity.sourcePath === agent,
    ) as any
    assert.ok(npc)
    const pc = server.player,
      engine = server.scripts.engine,
      resource = () => server.resources.publicView().actors.find((row: any) => row.id === agent),
      state = () => ({
        pc: [pc.base.location.x, pc.base.location.y],
        distance: Math.max(
          Math.abs(pc.base.location.x - npc.base.location.x),
          Math.abs(pc.base.location.y - npc.base.location.y),
        ),
        moving: !!server.movement,
        off: npc.scriptOff ?? npc.base.flags.has('Off'),
        destroyed: npc.base.flags.has('Destroyed'),
      }),
      publicLife = () => {
        const row = server.getSnapshot().npcs.find((row: any) => row.id === agent)
        assert.ok(row)
        return api.snapshotNpcs([row])[0].sourceLifecycle
      }
    assert.equal(engine.snapshot().shared.flags['arcanum:2132'], 1)
    assert.equal((engine.peekBinding(agent + '#9').flags & 4) !== 0, true)
    assert.equal(engine.peekBinding(agent + '#19').scriptId, 'arcanum:1338')
    assert.equal(server.originalConversations.active, null)
    const flags = npc.base.flags,
      prototype = server.world.entityManager.prototypes.get(String(npc.base.prototype)),
      prototypeFlags = [...prototype.base.flags],
      beforeResource = structuredClone(resource()),
      flat = flags.has('Flat'),
      noBlock = flags.has('NoBlock')
    report.before = state()
    assert.equal(server.movement, null)
    if (phase !== 'restore') {
      assert.equal(state().destroyed, false)
      assert.equal(state().off, false)
      assert.deepEqual(state().pc, phase === 'near' ? [84160, 90220] : [84152, 90220])
      const destination = phase === 'near' ? [84152, 90220] : [84144, 90220]
      assert.equal((await owner.resume('0')).ok, true)
      const ack = await owner.move('0', destination)
      assert.equal(ack.ok, true)
      assert.equal(ack.status, 'accepted')
      report.commandId = ack.id
      report.destination = destination
      for (let i = 0; i < 40 && server.movement; i++) {
        await server.advanceSimulationAsync(server.scriptTickAt + 250)
        await job()
        server.assertHealthyWorld()
        const frame = state()
        report.frames.push(frame)
        console.log(JSON.stringify({ frame: i + 1, ...frame }))
        if (phase === 'near') assert.equal(frame.destroyed, false)
        if (frame.destroyed && !report.automaticDeparture) {
          assert.equal(phase, 'remove')
          assert.ok(frame.distance > 17 && frame.distance <= 30)
          report.automaticDeparture = true
          report.departureClockMs = engine.clockMs
          report.departureWhileMoving = frame.moving
        }
      }
      assert.equal(server.movement, null)
      assert.deepEqual(state().pc, destination)
      if (phase === 'remove' && !report.automaticDeparture) {
        for (let i = 0; i < 20 && !state().destroyed; i++) {
          await server.advanceSimulationAsync(server.scriptTickAt + 50)
          await job()
          server.assertHealthyWorld()
        }
        assert.equal(state().destroyed, true)
        report.automaticDeparture = true
        report.departureWhileMoving = false
      }
    } else {
      assert.equal(state().destroyed, true)
      report.freshRemovedStateLoaded = true
      assert.equal((await owner.resume('0')).ok, true)
    }
    if (phase === 'near') {
      assert.ok(state().distance <= 17)
      assert.equal(state().destroyed, false)
      assert.equal(state().off, false)
      assert.equal(server.scripts.canRunAi(agent), true)
      report.nearHeartbeatPreservesAgent = true
    } else {
      assert.equal(state().destroyed, true)
      assert.equal(state().off, true)
      assert.equal(server.items.isDestroyed(agent), true)
      // Script1338 returns RunDefault even after destruction. Physical
      // eligibility is independent of that retained script result.
      report.scriptDefaultPermission = server.scripts.canRunAi(agent)
      assert.deepEqual(publicLife(), { life: 'conscious', corpseApplied: false, destroyed: true })
      assert.equal(
        server.sourceSpellWorld
          .actorAnimationSnapshot()
          .cells.some((row: any) => row.state.actorId === agent && row.state.active),
        false,
      )
      const clock = engine.clockMs
      for (let i = 0; i < 4; i++) {
        await server.advanceSimulationAsync(server.scriptTickAt + 50)
        await job()
        server.assertHealthyWorld()
        assert.equal(state().destroyed, true)
      }
      report.idleGameMs = engine.clockMs - clock
      assert.equal(report.idleGameMs, 1600)
    }
    assert.equal((await owner.pause('0')).ok, true)
    await job()
    server.assertHealthyWorld()
    assert.deepEqual(resource(), beforeResource)
    assert.equal(resource().life, 'conscious')
    report.noHealthOrCorpseMutation = true
    assert.equal(npc.base.flags === flags, true)
    assert.equal(flags.has('Flat'), flat)
    assert.equal(flags.has('NoBlock'), noBlock)
    assert.deepEqual([...prototype.base.flags], prototypeFlags)
    const saved = server.createCheckpoint()
    assert.equal(saved.originalNpcCorpse, null)
    assert.equal(saved.originalNativeCombat.image.npcDeath, null)
    assert.equal(saved.originalNpcDestruction.actors.length, phase === 'near' ? 0 : 1)
    if (phase !== 'near') {
      assert.deepEqual(views.owner, { life: 'conscious', corpseApplied: false, destroyed: true })
      assert.deepEqual(views.observer, views.owner)
      report.ownerAndObserverLifetime = true
    }
    assert.equal(unexpectedPages, 0)
    assert.deepEqual(diagnostics, [])
    report.after = state()
    report.completed = true
    if (output) {
      report.checkpoint = output.replace(/\.json$/, '.checkpoint.json')
      fs.writeFileSync(report.checkpoint, JSON.stringify(saved, null, 2) + '\n', { flag: 'wx' })
    }
  } catch (error) {
    report.error = fault(error)
    throw error
  } finally {
    for (const client of clients) client.close()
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
      console.error = oldError
    }
    report.diagnostics = diagnostics
    t.diagnostic(JSON.stringify(report))
    if (output) fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
    if (cleanupError && !report.error) throw cleanupError
  }
})
