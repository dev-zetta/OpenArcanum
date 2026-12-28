// SPDX-License-Identifier: GPL-3.0-or-later
// Fresh actual Source opt-in scheduler witness. No baseline or Queue checkpoint
// image is invented: the real Server owns Queue/Pump startup and time dispatch.
// Private request enters the real Queue; public PC commands and normal generators
// remain active. No Script/SDK queuedMovement host is installed by this fixture.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const root = path.resolve(__dirname, '../../..'),
  stage = path.join(root, 'local-data/workshops/source-lukan-rotation-attempt2'),
  dataPath = path.join(stage, 'data'),
  selected = process.env.OPENARCANUM_SOURCE_NPC_SCHEDULER === '1',
  MAP = 'Arcanum1-024-fixed',
  LUKAN = MAP + '/Sector/1315/1407/Npc/326EEB5C-FFE5-11D3-8F1D-00E02920220C.json'
// Exact closed Root-only stage2 report. Its producer performed full original
// archive/parent/save before+after guards; this test independently checks its census.
const STAGE_REPORT_PIN = { bytes: 7360109, sha256: 'e2dd4026625bda80197c4c1410800370a48f53d533235a0cc3567f125c7e0558' }
let api: any, report: any
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
async function bounded(file: string, maximum = 40 * 1024 * 1024): Promise<Buffer> {
  const handle = await fs.open(file, 'r')
  try {
    const before = await handle.stat()
    assert.equal(before.isFile() && before.size <= maximum, true)
    const bytes = Buffer.alloc(before.size + 1)
    let count = 0
    while (count < bytes.length) {
      const read = await handle.read(bytes, count, bytes.length - count, count)
      if (!read.bytesRead) break
      count += read.bytesRead
    }
    assert.equal(count, before.size)
    for (const after of [await handle.stat(), await fs.stat(file)])
      assert.deepEqual(
        [after.dev, after.ino, after.size, after.mtimeMs, after.ctimeMs],
        [before.dev, before.ino, before.size, before.mtimeMs, before.ctimeMs],
      )
    return bytes.subarray(0, count)
  } finally {
    await handle.close()
  }
}
before(async () => {
  assert.equal(process.env.OPENARCANUM_SOURCE_NPC_SCHEDULER === undefined || selected, true)
  if (!selected) return
  assert.equal(await fs.realpath(stage), stage)
  const bytes = await bounded(path.join(stage, 'staging-report.json'), 8 * 1024 * 1024)
  assert.equal(
    Number.isSafeInteger(STAGE_REPORT_PIN.bytes) &&
      STAGE_REPORT_PIN.bytes > 0 &&
      /^[a-f0-9]{64}$/.test(STAGE_REPORT_PIN.sha256),
    true,
    'exact closed rotation stage report pin required',
  )
  assert.equal(bytes.length, STAGE_REPORT_PIN.bytes)
  assert.equal(hash(bytes), STAGE_REPORT_PIN.sha256)
  report = JSON.parse(bytes.toString('utf8'))
  assert.deepEqual(
    [report.format, report.version, report.completed, report.dataPath, report.baseFiles],
    ['openarcanum-source-lukan-rotation-staging', 1, true, dataPath, 27279],
  )
  assert.equal(report.files.length, 27280)
  assert.equal(report.protectedPublicSaves.length, 8)
  assert.deepEqual(report.parentReport, {
    path: 'local-data/workshops/source-lukan-motion-attempt1/staging-report.json',
    bytes: 7380543,
    sha256: '4b2c96a864fda0e46e2a58a5201e67f36b764571e12923d91e33ffd3e3b1c5fd',
  })
  assert.deepEqual(report.baseReport, report.parentReport)
  assert.deepEqual(report.removedFiles, [])
  assert.deepEqual(report.addedFiles, [
    {
      path: 'source/OriginalNpcMotion/hmmv1xaa.ART',
      bytes: 16657,
      sha256: '496d8853840866705d4c535753fed261fa0730c8b46ce61b81f32883f1e7a914',
    },
  ])
  assert.deepEqual(report.changedExistingFiles, [
    {
      path: 'rules/OriginalNpcMotion.json',
      bytes: 14958,
      sha256: '7e53383dce380eeeac4887695b8d527aa2cb8730e4de47782aed73381231c35d',
    },
  ])
  assert.equal(report.sourceInputsUnchanged, true)
  const parent = await bounded(path.join(root, report.parentReport.path), 8 * 1024 * 1024)
  assert.equal(parent.length, report.parentReport.bytes)
  assert.equal(hash(parent), report.parentReport.sha256)
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export {createAuthorityServer} from './@openarcanum/agate/src/server/authority/AuthorityServer'",
          "export {default as Location} from './@openarcanum/agate/src/shared/Location'",
          "export {inspectAuthorityOriginalNpcRunQueue,readAuthorityOriginalNpcRunPumpCell,readAuthorityOriginalNpcRunGoalSlot} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcRunQueue'",
          "export {readAuthorityOriginalNpcMotionInputs} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcMotionInputs'",
          "export {readAuthorityOriginalNpcPlannerInputs} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcPlannerInputs'",
          "export {assertAuthorityOriginalNpcRouteSceneryGoalPolicy} from './@openarcanum/agate/src/server/authority/AuthorityOriginalSpellWorld'",
          "export {AUTHORITY_PROTOCOL_VERSION as PROTOCOL_VERSION} from './@openarcanum/agate/src/shared/AuthorityProtocol'",
        ].join('\n'),
        resolveDir: root,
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
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
async function census() {
  const files: string[] = [],
    queue = ['']
  for (let index = 0; index < queue.length; index++)
    for (const entry of await fs.readdir(path.join(dataPath, queue[index]!), { withFileTypes: true })) {
      const relative = queue[index] ? queue[index] + '/' + entry.name : entry.name
      assert.equal(entry.isSymbolicLink(), false)
      if (entry.isDirectory()) queue.push(relative)
      else {
        assert.equal(entry.isFile(), true)
        files.push(relative)
      }
      assert.equal(files.length + queue.length < 40000, true)
    }
  assert.deepEqual(files.sort(), report.files.map((row: any) => row.path).sort())
  for (const row of report.files) {
    const bytes = await bounded(path.join(dataPath, row.path))
    assert.equal(bytes.length, row.bytes, row.path)
    assert.equal(hash(bytes), row.sha256, row.path)
  }
  for (const row of report.protectedPublicSaves) {
    const bytes = await bounded(path.join(root, row.path))
    assert.equal(bytes.length, row.bytes)
    assert.equal(hash(bytes), row.sha256)
  }
}
test('fresh actual Source opt-in scheduler advances NPC Queue and public PC Run with one clock and real pause', {
  skip: !selected,
  timeout: 240000,
}, async t => {
  await census()
  const directory = await fs.mkdtemp(path.join(root, 'local-tmp/tests/source-npc-scheduler-')),
    checkpointPath = path.join(directory, 'checkpoint.json'),
    sockets: import('socket.io-client').Socket[] = [],
    errors: string[] = [],
    transportFaults: string[] = [],
    originalError = console.error
  let server: any = null,
    phase = 'bootstrap'
  const began = performance.now(),
    elapsed = () => Math.round(performance.now() - began),
    mark = (next: string) => {
      phase = next
      const text = 'NPC scheduler phase ' + next + ' ' + JSON.stringify({ elapsedMs: elapsed() })
      process.stderr.write(text + '\n')
      t.diagnostic(text)
    },
    immediate = () => new Promise<void>(resolve => setImmediate(resolve))
  console.error = (...values: unknown[]) => {
    if (errors.length < 8)
      errors.push(
        values
          .map(value => (value instanceof Error ? value.message : typeof value === 'string' ? value : '[nontext]'))
          .join(' ')
          .slice(0, 2048),
      )
    Reflect.apply(originalError, console, values)
  }
  const healthy = () => {
      assert.equal(server.stopped, false)
      assert.equal(server.worldFault, null)
      assert.equal(server.scripts.fault, null)
      assert.deepEqual(errors, [])
      assert.deepEqual(transportFaults, [])
    },
    view = () => {
      healthy()
      return server.getSnapshot()
    },
    pc = (snapshot: any) => {
      const actor = snapshot.actors.find((row: any) => row.id === '0')
      assert.equal(Boolean(actor), true)
      return actor
    },
    npc = (snapshot: any) => {
      const actor = snapshot.npcs.find((row: any) => row.id === LUKAN)
      assert.equal(Boolean(actor), true)
      return actor
    },
    scalar = (snapshot: any) => ({
      pc: { location: [...pc(snapshot).location], pose: pc(snapshot).sourcePose },
      npc: { location: [...npc(snapshot).location], pose: npc(snapshot).sourcePose },
    })
  t.after(async () => {
    t.diagnostic('NPC scheduler last phase ' + phase)
    for (const socket of sockets) {
      socket.removeAllListeners()
      socket.disconnect()
    }
    try {
      if (server) {
        await server.stop()
        assert.equal(server.timer, null)
        assert.equal(server.httpServer?.listening ?? false, false)
        assert.equal(server.sourceSpellWorld, null)
        assert.equal(server.npcAnimationPump, null)
        assert.equal(server.npcRunRoute, null)
        assert.equal(server.npcRunPlanner, null)
        assert.equal(server.world?.entityManager.entities.size ?? 0, 0)
        assert.equal(server.assetLoader.archives.length, 0)
        server = null
      }
      assert.equal(
        await fs.stat(checkpointPath).then(
          () => true,
          (error: any) => {
            assert.equal(error.code, 'ENOENT')
            return false
          },
        ),
        false,
      )
      await census()
      assert.deepEqual(errors, [])
      assert.deepEqual(transportFaults, [])
    } finally {
      console.error = originalError
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  mark('bootstrap')
  server = api.createAuthorityServer({
    dataPath,
    mapId: MAP,
    tickMs: 1000,
    checkpointPath,
    pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
    npcMotion: { profile: 'selected-source-npc17106-private-walk-run-v1' },
    npcRun: { profile: 'selected-source-lukan-native-run-clock2-v1' },
  })
  const connection = await server.start()
  clearInterval(server.timer)
  server.timer = null
  const connect = async (token: string) => {
    const socket = io(connection.url, {
      auth: { version: api.PROTOCOL_VERSION, token },
      autoConnect: false,
      reconnection: false,
      forceNew: true,
      transports: ['websocket'],
      timeout: 5000,
    })
    sockets.push(socket)
    let latest: any = null,
      id = 1
    const observations: any[] = [],
      lane = sockets.length === 1 ? 'owner' : 'observer'
    socket.on('disconnect', (reason: string, detail: unknown) => {
      if (transportFaults.length >= 8) return
      const descriptor =
          detail && typeof detail === 'object' ? Object.getOwnPropertyDescriptor(detail, 'message') : undefined,
        message =
          descriptor && Object.hasOwn(descriptor, 'value') && typeof descriptor.value === 'string'
            ? descriptor.value.slice(0, 160)
            : null,
        row = { lane, reason: String(reason).slice(0, 160), message, phase, elapsedMs: elapsed() }
      transportFaults.push('disconnect ' + lane + ': ' + row.reason)
      const text = 'NPC scheduler disconnect ' + JSON.stringify(row)
      process.stderr.write(text + '\n')
      t.diagnostic(text)
    })
    socket.on('authority:snapshot', (snapshot: any) => {
      try {
        assert.equal(snapshot.version, api.PROTOCOL_VERSION)
        latest = snapshot
        assert.equal(observations.length < 512, true, 'bounded scalar wire trace')
        const actors = scalar(snapshot)
        observations.push({
          revision: snapshot.revision,
          paused: snapshot.pause.paused,
          pc: actors.pc,
          npc: actors.npc,
        })
      } catch (error) {
        if (transportFaults.length < 8) transportFaults.push(error instanceof Error ? error.message : 'snapshot failed')
      }
    })
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', resolve)
      socket.once('connect_error', reject)
      socket.connect()
    })
    const joined = await socket.timeout(20000).emitWithAck('authority:join', { version: api.PROTOCOL_VERSION })
    assert.equal(joined.ok, true)
    latest = joined.snapshot
    id = joined.nextCommandId ?? 1
    return {
      latest: () => latest,
      observations,
      command: async (type: string, fields: Record<string, unknown> = {}) =>
        socket.timeout(20000).emitWithAck('authority:command', {
          version: api.PROTOCOL_VERSION,
          id: id++,
          actorId: '0',
          type,
          ...fields,
          ...(view().travel ? { mapEpoch: view().mapEpoch } : {}),
        }),
    }
  }
  const owner = await connect(connection.ownerToken),
    observer = await connect(connection.observerToken),
    command = async (type: string, fields: Record<string, unknown> = {}) => {
      const result = await owner.command(type, fields)
      assert.equal(result.ok, true, result.message)
      healthy()
      return result
    },
    world = server.sourceSpellWorld,
    queue = server.npcRunQueue,
    pump = server.npcAnimationPump,
    route = server.npcRunRoute,
    planner = server.npcRunPlanner,
    actor = server.npcMotionActor,
    motion = server.npcMotionOwner,
    originalNpcWord = motion.readCurrentAid(actor),
    npcSupplier = actor.visual.classes.current.rawId,
    originalPlayerSupplier = server.player.visual.classes.current.rawId,
    refs = server.liveReferences,
    handle = refs.handleFor(actor),
    lease = server.world.entityManager.captureEntityAllocation(actor),
    generator = server.npcBirths,
    generatorInitial = generator?.snapshot().retained.length ?? 0
  mark('joined')
  assert.equal(
    Boolean(world && queue && pump && route && planner && server.npcRunOptions),
    true,
    'Server bootstrap retains all genuine scheduler owners',
  )
  assert.equal(world.npcMotion === motion, true)
  assert.equal(lease.isCurrent(), true)
  assert.equal(Boolean(handle), true)
  assert.equal(Boolean(generator), true, 'original NPC birth service remains enabled')
  assert.equal(server.scripts.engine.host.queuedMovement, undefined, 'this test installs no public Script RunTo host')
  assert.equal(pump.policyIdentity.includes('source-empty-casting-clock2-v1:current-event-base'), true)
  assert.equal(api.inspectAuthorityOriginalNpcRunQueue(queue).state.active, false)
  api.assertAuthorityOriginalNpcRouteSceneryGoalPolicy(world, server.npcRunOptions)
  const reading = api.readAuthorityOriginalNpcPlannerInputs(planner),
    npcInput = api.readAuthorityOriginalNpcMotionInputs(server.npcMotionInputs, actor)
  assert.deepEqual([reading.strength, reading.fireResistance, reading.avoidFire], [10, 3, true])
  assert.equal(npcInput.life, 'conscious')
  assert.equal(reading.equipment.find((row: any) => row.slot === 1006)?.type, 'Armor')
  const initial = view()
  assert.deepEqual(initial.movementModes, ['walk', 'run'])
  assert.equal(initial.pause.paused, false)
  // Only the public Server entry advances clocks. In particular there is no
  // direct stageClock/prepareAdvance/manual Calendar receipt in this test.
  let advanceCalls = 0,
    slowTickRecords = 0
  const advanceTrace = (stage: 'BEGIN' | 'END', ordinal: number, delta: number, times: Record<string, number> = {}) => {
    const text =
      'NPC scheduler advance ' +
      JSON.stringify({
        stage,
        ordinal,
        deltaMs: delta,
        elapsedMs: elapsed(),
        scriptClockMs: server.scripts.clockMs,
        paused: server.paused,
        pcPathIndex: server.movement?.index ?? null,
        pcPathLength: server.movement?.path.length ?? 0,
        npcLocation: [actor.base.location.x, actor.base.location.y],
        ...times,
      })
    process.stderr.write(text + '\n')
    t.diagnostic(text)
  }
  const advance = async (delta: number, traceBoundary = false) => {
    const ordinal = advanceCalls++,
      before = performance.now()
    if (traceBoundary) advanceTrace('BEGIN', ordinal, delta)
    server.advanceSimulation(server.scriptTickAt + delta)
    const dispatchMs = performance.now() - before
    healthy()
    await immediate()
    const snapshot = view()
    assert.equal(server.calendar.snapshot().clockGameMs, server.scripts.clockMs)
    if (traceBoundary || (dispatchMs >= 1000 && slowTickRecords < 8)) {
      if (!traceBoundary) slowTickRecords++
      advanceTrace('END', ordinal, delta, { dispatchMs, totalMs: performance.now() - before })
    }
    return snapshot
  }
  mark('zero-time-inactive')
  const zeroClock = server.scripts.clockMs,
    zeroCalendar = server.calendar.snapshot(),
    zeroAnimation = pump.readClock()
  await advance(0)
  assert.equal(server.scripts.clockMs, zeroClock)
  assert.deepEqual(server.calendar.snapshot(), zeroCalendar)
  assert.deepEqual(pump.readClock(), zeroAnimation)
  // Destination selection is read-only. Each real Route port gets its own
  // abandoned draft; no raw path, step token or source approval is supplied.
  mark('target-probes')
  const origin = { low: actor.base.location.y, high: actor.base.location.x },
    corridors: any[] = [],
    probePrefix = {
      clock: server.scripts.clockMs,
      calendar: server.calendar.snapshot(),
      animation: pump.readClock(),
      rng: server.scripts.engine.snapshot().rng,
      registry: server.world.entityManager.entities,
      references: refs.allocationRevision(),
      ground: server.sourceGroundOrder.queryRevision(),
    }
  const probesStable = () => {
    healthy()
    assert.equal(server.timer, null)
    assert.equal(server.scripts.clockMs, probePrefix.clock)
    assert.deepEqual(server.calendar.snapshot(), probePrefix.calendar)
    assert.deepEqual(pump.readClock(), probePrefix.animation)
    assert.deepEqual(server.scripts.engine.snapshot().rng, probePrefix.rng)
    assert.equal(server.world.entityManager.entities === probePrefix.registry, true)
    assert.equal(refs.allocationRevision() === probePrefix.references, true)
    assert.equal(server.sourceGroundOrder.queryRevision(), probePrefix.ground)
    assert.equal(lease.isCurrent(), true)
    assert.deepEqual([actor.base.location.x, actor.base.location.y], [origin.high, origin.low])
    assert.equal(motion.readCurrentAid(actor), originalNpcWord)
  }
  let probes = 0,
    slowProbeRecords = 0
  const probe = async (read: (draft: any) => any) => {
    assert.equal(++probes <= 144, true)
    let result: any
    const before = performance.now()
    const tx = server.scripts.engine.prepareDraft(
      (draft: any) => {
        result = read(draft)
      },
      { scriptId: 'engine:source-scheduler-target', line: probes },
    )
    tx.rollback()
    const durationMs = performance.now() - before
    if (durationMs >= 1000 && slowProbeRecords < 8) {
      slowProbeRecords++
      const text = 'NPC scheduler slow probe ' + JSON.stringify({ ordinal: probes, durationMs, elapsedMs: elapsed() })
      process.stderr.write(text + '\n')
      t.diagnostic(text)
    }
    // Yield only AFTER the genuine read reservation is completely abandoned.
    // Socket heartbeats run here; the real Server timer remains disabled.
    await immediate()
    probesStable()
    return result
  }
  for (const direction of [0, 2, 4, 6]) {
    let at = origin,
      clear = true
    const points = [[origin.high, origin.low]]
    for (let i = 0; i < 6; i++) {
      const next = await probe(draft => route.adjacent(at, direction, draft))
      if (
        next === null ||
        (await probe(draft => route.terrainBlocked(next, 0, draft))) !== 0 ||
        (await probe(draft => route.terrainSlippery(next, draft))) !== 0 ||
        (await probe(draft => route.collisionBlocked({ location: at, rotation: direction, flags: 0 }, draft)))
          .blocked !== 0 ||
        (await probe(draft => route.destinationBlocked(next, draft))) ||
        (await probe(draft => route.firstRestriction(next, draft))) !== null
      ) {
        clear = false
        break
      }
      at = next
      points.push([at.high, at.low])
    }
    if (clear) {
      corridors.push({ target: { low: at.low, high: at.high }, points })
      break
    }
  }
  assert.equal(corridors.length, 1, 'actual source admits a clear native six-step corridor')
  const target = corridors[0].target,
    npcTarget = [target.high, target.low],
    scouted: number[][] = corridors[0].points
  assert.equal(Math.max(Math.abs(target.low - origin.low), Math.abs(target.high - origin.high)), 6)
  probesStable()
  mark('pc-target-probes')
  const pcOrigin = [server.player.base.location.x, server.player.base.location.y]
  let pcPath: number[][] | null = null,
    checked = 0
  for (let radius = 5; radius <= 7 && !pcPath; radius++)
    for (const [dx, dy] of [
      [0, -radius],
      [radius, 0],
      [0, radius],
      [-radius, 0],
      ...Array.from({ length: 2 * radius - 1 }, (_, i) => [i - radius + 1, -radius]),
      ...Array.from({ length: 2 * radius - 1 }, (_, i) => [-radius, i - radius + 1]),
    ]) {
      if (++checked > 80) break
      const to = [pcOrigin[0]! + dx!, pcOrigin[1]! + dy!]
      if (!server.map.getTile(to[0], to[1])?.type || server.map.isTileBlocked(to[0], to[1])) continue
      const path = server.map.pathFind
        .findPath(new api.Location(pcOrigin), new api.Location(to))
        .map((point: any) => [point.x, point.y]) as number[][]
      await immediate()
      probesStable()
      if (
        path.length < 6 ||
        path.length > 8 ||
        JSON.stringify(path[0]) !== JSON.stringify(pcOrigin) ||
        JSON.stringify(path.at(-1)) !== JSON.stringify(to)
      )
        continue
      if (
        path.some(
          point =>
            server.travel?.at(point) ||
            !server.map.getTile(point[0], point[1])?.type ||
            scouted.some(cell => Math.max(Math.abs(point[0]! - cell[0]!), Math.abs(point[1]! - cell[1]!)) < 2),
        )
      )
        continue
      let safe = true
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1]!,
          b = path[i]!,
          x = b[0]! - a[0]!,
          y = b[1]! - a[1]!
        if (
          Math.max(Math.abs(x), Math.abs(y)) !== 1 ||
          server.map.isTileBlocked(b[0], b[1]) ||
          (x && y && (server.map.isTileBlocked(a[0]! + x, a[1]) || server.map.isTileBlocked(a[0], a[1]! + y)))
        ) {
          safe = false
          break
        }
      }
      if (safe) {
        pcPath = path
        break
      }
    }
  assert.equal(Boolean(pcPath), true, 'actual public PC path has six-to-eight loaded cells away from the NPC corridor')
  probesStable()
  mark('target-probes-complete')
  assert.equal((await observer.command('move', { target: pcPath!.at(-1), runRequested: true })).code, 'FORBIDDEN')
  mark('request-and-public-pc-run')
  const request = server.scripts.engine.prepareDraft(
    (draft: any) => {
      assert.equal(pump.request(target, 3, draft), true)
    },
    { scriptId: 'engine:source-scheduler-request', line: 0 },
  )
  request.commit()
  request.flushEffects()
  assert.equal(request.publicationErrors.length, 0)
  assert.equal(api.readAuthorityOriginalNpcRunGoalSlot(queue, world, null).generation, 1)
  const ack = await command('move', { target: pcPath!.at(-1), runRequested: true })
  assert.equal(ack.status, 'accepted')
  assert.deepEqual(ack.path, pcPath)
  assert.equal(
    api.inspectAuthorityOriginalNpcRunQueue(queue).state.active,
    true,
    'NPC remains active when public PC route starts',
  )
  assert.equal(server.movement?.runRequested, true)
  assert.equal(pc(view()).sourcePose.animation.mode, 'run')
  const points = new Set<string>(),
    npcWords = new Set<number>()
  let sawConcurrent = false
  const observe = () => {
    const snapshot = view(),
      q = api.inspectAuthorityOriginalNpcRunQueue(queue).state
    points.add(JSON.stringify(npc(snapshot).location))
    npcWords.add(motion.readCurrentAid(actor))
    if (q.active && server.movement) sawConcurrent = true
    assert.deepEqual(npc(snapshot).sourcePose, motion.sourcePose())
    assert.deepEqual(pc(snapshot).sourcePose, server.pcMotionOwner.sourcePose())
    return q
  }
  observe()
  await advance(50)
  observe()
  await advance(50)
  observe()
  assert.equal(sawConcurrent, true)
  mark('pause')
  await command('pause')
  assert.equal(view().pause.paused, true)
  const frozen = {
    clock: server.scripts.clockMs,
    calendar: server.calendar.snapshot(),
    animation: pump.readClock(),
    actors: scalar(view()),
    queue: api.inspectAuthorityOriginalNpcRunQueue(queue).state,
  }
  await advance(10000)
  await advance(10000)
  assert.equal(server.scripts.clockMs, frozen.clock)
  assert.deepEqual(server.calendar.snapshot(), frozen.calendar)
  assert.deepEqual(pump.readClock(), frozen.animation)
  assert.deepEqual(scalar(view()), frozen.actors)
  assert.deepEqual(api.inspectAuthorityOriginalNpcRunQueue(queue).state, frozen.queue)
  mark('resume-no-catchup')
  await command('resume')
  assert.equal(view().pause.paused, false)
  assert.equal(server.scripts.clockMs, frozen.clock)
  assert.deepEqual(pump.readClock(), frozen.animation)
  const resumedCalendar = server.calendar.snapshot()
  await advance(0)
  assert.equal(server.scripts.clockMs, frozen.clock)
  assert.deepEqual(server.calendar.snapshot(), resumedCalendar)
  assert.deepEqual(pump.readClock(), frozen.animation)
  let complete = false
  for (let tick = 0; tick < 256; tick++) {
    if (tick % 32 === 0) mark('advancing:' + tick)
    await advance(50, tick % 32 === 0)
    const state = observe()
    if (!state.active && state.process === null && server.movement === null) {
      complete = true
      break
    }
  }
  assert.equal(complete, true, 'normal Server scheduler completes both real queues without a clock injection')
  const final = view(),
    end = api.inspectAuthorityOriginalNpcRunQueue(queue).state,
    cell = api.readAuthorityOriginalNpcRunPumpCell(queue)
  assert.deepEqual(npc(final).location, npcTarget)
  assert.deepEqual(pc(final).location, pcPath!.at(-1))
  assert.equal(npc(final).sourcePose.animation, null)
  assert.deepEqual(npc(final).sourcePose.screenOffset, [0, 0])
  assert.equal(pc(final).sourcePose.animation, null)
  assert.deepEqual(pc(final).sourcePose.screenOffset, [0, 0])
  assert.equal(pc(final).lastCommand.id, ack.id)
  assert.equal(pc(final).lastCommand.status, 'completed')
  assert.equal(points.size > 3, true)
  assert.equal(
    [...npcWords].some(word => ((word >>> 6) & 31) === 6),
    true,
  )
  assert.equal((motion.readCurrentAid(actor) & ~0x3800) >>> 0, (originalNpcWord & ~0x3800) >>> 0)
  assert.equal(actor.visual.classes.current.rawId, npcSupplier)
  assert.equal(server.player.visual.classes.current.rawId, originalPlayerSupplier)
  assert.equal(end.flags, 0)
  assert.equal(end.path.flags, 1)
  assert.deepEqual(end.frames, [])
  assert.deepEqual(
    [cell.generation, cell.activeCount, cell.queuedType2, cell.freed, cell.budgetInterrupts],
    [1, 0, 0, 1, 0],
  )
  assert.equal(cell.scheduled, cell.consumed + cell.cancelled)
  assert.equal(refs.resolve(handle)?.entity === actor, true)
  assert.equal(lease.isCurrent(), true)
  assert.equal(
    server.npcBirths === generator,
    true,
    'original NPC birth service was retained and never replaced/disabled',
  )
  const finalInput = api.readAuthorityOriginalNpcMotionInputs(server.npcMotionInputs, actor)
  assert.deepEqual(
    [finalInput.hitPoints, finalInput.fatiguePoints, finalInput.life],
    [npcInput.hitPoints, npcInput.fatiguePoints, npcInput.life],
  )
  assert.equal(server.calendar.snapshot().clockGameMs, server.scripts.clockMs)
  const until = performance.now() + 5000
  while (
    performance.now() < until &&
    ![owner, observer].every(
      lane =>
        lane.latest() &&
        JSON.stringify(npc(lane.latest()).location) === JSON.stringify(npcTarget) &&
        pc(lane.latest()).lastCommand?.id === ack.id &&
        pc(lane.latest()).lastCommand?.status === 'completed',
    )
  )
    await immediate()
  for (const lane of [owner, observer]) {
    assert.deepEqual(npc(lane.latest()).location, npcTarget)
    assert.equal(pc(lane.latest()).lastCommand.status, 'completed')
    assert.equal(
      lane.observations.some((row: any) => row.pc.pose.animation?.mode === 'run'),
      true,
    )
    assert.equal(
      lane.observations.some((row: any) => row.npc.pose.animation?.mode === 'run'),
      true,
    )
  }
  mark('explicit-checkpoint-refusal')
  await command('pause')
  for (const type of ['save', 'load']) {
    const result = await owner.command(type)
    assert.equal(result.ok, false)
    assert.equal(result.code, 'BUSY')
  }
  t.diagnostic(
    'actual Source scheduler ' +
      JSON.stringify({
        npcTarget,
        pcTarget: pcPath!.at(-1),
        npcCells: points.size,
        clock: server.scripts.clockMs,
        animation: pump.readClock(),
        cell,
        generatorInitial,
        generatorFinal: generator.snapshot().retained.length,
        policy: pump.policyIdentity,
      }),
  )
  mark('complete')
})
export type {}
