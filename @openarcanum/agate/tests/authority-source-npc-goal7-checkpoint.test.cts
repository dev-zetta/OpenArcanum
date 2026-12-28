// SPDX-License-Identifier: GPL-3.0-or-later
// Optional genuine Source native goal7 Walk Save/Load fixture.
// Request producer is the finite authenticated World4341C0 capability; no event10 activation.
// Derived data changes only authored Map start and omits the owned floating-
// speech declaration, because the current profile excludes an overlapping NPC
// word writer. All retail raw/prototype/MOB bytes remain unchanged.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { constants } = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const root = path.resolve(__dirname, '../../..'),
  stage = path.join(root, 'local-data/workshops/source-lukan-talk-attempt4'),
  originalData = path.join(stage, 'data'),
  selected = process.env.OPENARCANUM_SOURCE_NPC_GOAL7_CHECKPOINT === '1',
  MAP = 'Arcanum1-024-fixed',
  SPAWN = [84163, 90219],
  LUKAN = MAP + '/Sector/1315/1407/Npc/326EEB5C-FFE5-11D3-8F1D-00E02920220C.json',
  PATIENT = MAP + '/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json',
  mapFile = MAP + '/Map.json',
  FLOATING = 'rules/OriginalFloatingSpeech.json',
  STAGE_PIN = { bytes: 5756771, sha256: 'f9c0f87699d4e8dba1617f8549d3b883f1ed4be45275e9be7fe7c5111a4105b3' }
let api: any, report: any
const hashBuffer = Buffer.alloc(128 * 1024) // all stable pin reads are sequential in this one-case fixture
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex'),
  json = (value: any) => JSON.parse(JSON.stringify(value))
async function pin(file: string, maximum = 40 * 1024 * 1024) {
  const h = await fs.open(file, 'r'),
    buffer = hashBuffer,
    digest = createHash('sha256')
  try {
    const before = await h.stat()
    assert.equal(before.isFile() && before.size <= maximum, true)
    let read = 0
    for (;;) {
      const row = await h.read(buffer, 0, buffer.length, read)
      if (!row.bytesRead) break
      digest.update(buffer.subarray(0, row.bytesRead))
      read += row.bytesRead
    }
    const key = (s: any) => [s.dev, s.ino, s.size, s.mtimeMs, s.ctimeMs]
    assert.equal(read, before.size)
    assert.deepEqual(key(await h.stat()), key(before))
    assert.deepEqual(key(await fs.stat(file)), key(before))
    return { bytes: read, sha256: digest.digest('hex') }
  } finally {
    await h.close()
  }
}
async function names(directory: string) {
  const files: string[] = [],
    todo = ['']
  for (let i = 0; i < todo.length; i++)
    for (const entry of await fs.readdir(path.join(directory, todo[i]!), { withFileTypes: true })) {
      const name = todo[i] ? todo[i] + '/' + entry.name : entry.name
      assert.equal(entry.isSymbolicLink(), false)
      if (entry.isDirectory()) todo.push(name)
      else {
        assert.equal(entry.isFile(), true)
        files.push(name)
      }
      assert.equal(files.length + todo.length < 40000, true)
    }
  return files.sort()
}
async function originalCensus() {
  assert.deepEqual(await pin(path.join(stage, 'staging-report.json'), 8 * 1024 * 1024), STAGE_PIN)
  assert.deepEqual(await names(originalData), report.files.map((row: any) => row.path).sort())
  for (const row of report.files)
    assert.deepEqual(await pin(path.join(originalData, row.path)), { bytes: row.bytes, sha256: row.sha256 }, row.path)
  for (const row of report.protectedPublicSaves)
    assert.deepEqual(await pin(path.join(root, row.path)), { bytes: row.bytes, sha256: row.sha256 }, row.path)
}
before(async () => {
  assert.equal(process.env.OPENARCANUM_SOURCE_NPC_GOAL7_CHECKPOINT === undefined || selected, true)
  if (!selected) return
  assert.equal(await fs.realpath(stage), stage)
  assert.deepEqual(await pin(path.join(stage, 'staging-report.json'), 8 * 1024 * 1024), STAGE_PIN)
  report = JSON.parse(await fs.readFile(path.join(stage, 'staging-report.json'), 'utf8'))
  assert.deepEqual(
    [
      report.format,
      report.version,
      report.completed,
      report.dataPath,
      report.files.length,
      report.protectedPublicSaves.length,
    ],
    ['openarcanum-source-lukan-floating-staging', 1, true, originalData, 27283, 8],
  )
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export {createAuthorityServer,PROTOCOL_VERSION} from './@openarcanum/agate/src/server/authority/AuthorityServer'",
          "export {inspectAuthorityOriginalNpcRunQueue,readAuthorityOriginalNpcRunPumpCell,readAuthorityOriginalNpcRunGoalSlot} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcRunQueue'",
          "export {requestAuthorityOriginalNpcAgendaMove} from './@openarcanum/agate/src/server/authority/AuthorityOriginalSpellWorld'",
          "export {MAX_CHECKPOINT_BYTES} from './@openarcanum/agate/src/server/authority/CheckpointStore'",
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
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})

test('actual Source native goal7 Walk checkpoints retain nonzero offset and resume exactly once on same and fresh servers', {
  skip: !selected,
  timeout: 600000,
}, async t => {
  const directory = await fs.mkdtemp(path.join(root, 'local-tmp/tests/source-npc-goal7-checkpoint-')),
    dataPath = path.join(directory, 'data'),
    checkpointPath = path.join(directory, 'checkpoint.json'),
    activeCopy = path.join(directory, 'active.json'),
    errors: string[] = [],
    originalError = console.error,
    sockets: import('socket.io-client').Socket[] = []
  let server: any = null,
    phase = 'clone',
    phaseCount = 0
  const observedAt = performance.now(),
    immediate = () => new Promise<void>(resolve => setImmediate(resolve))
  const mark = (value: string) => {
    phase = value
    t.diagnostic('NPC Goal7 checkpoint ' + value)
    if (++phaseCount <= 96)
      console.info(
        'NPC_GOAL7_CHECKPOINT_PHASE ' +
          JSON.stringify({ phase: value, elapsedMs: Math.round(performance.now() - observedAt) }),
      )
  }
  console.error = (...values: unknown[]) => {
    if (errors.length < 8)
      errors.push(
        values
          .map(v => (v instanceof Error ? v.message : typeof v === 'string' ? v : '[nontext]'))
          .join(' ')
          .slice(0, 2048),
      )
    Reflect.apply(originalError, console, values)
  }
  const healthy = () => {
    assert.equal(server.stopped, false)
    assert.equal(server.worldFault, null)
    assert.equal(server.scripts.fault, null)
    assert.equal(server.scripts.engine.failure, null)
    assert.deepEqual(errors, [])
  }
  const view = () => {
      healthy()
      return server.getSnapshot()
    },
    queued = () => {
      healthy()
      return api.inspectAuthorityOriginalNpcRunQueue(server.npcRunQueue).state
    },
    run = () => {
      healthy()
      return json(server.sourceSpellWorld.npcRunCheckpointSnapshot())
    },
    motion = () => {
      healthy()
      return json(server.sourceSpellWorld.npcMotionCheckpointSnapshot())
    },
    core = () => {
      healthy()
      return json(server.sourceSpellWorld.animationSchedulerSnapshot())
    },
    key = () =>
      api.readAuthorityOriginalNpcRunGoalSlot(server.npcRunQueue, server.sourceSpellWorld, null).commonCell?.key ?? null
  const commonImage = (input: any) => {
    const { physicalScratch, ...rest } = json(input)
    return { ...rest, physicalScratchSha256: hash(Buffer.from(JSON.stringify(physicalScratch))) }
  }
  const runImage = (input: any) => {
    const { ageMs, ...budget } = input.budget
    return { ...json(input), budget: { ...budget, initialized: ageMs !== null } }
  }
  const lightPose = () => {
    const rows = server.objectLights.snapshot().owners.filter((row: any) => row.sourcePath === LUKAN)
    assert.equal(rows.length, 1)
    return rows[0].state.nodes.map((row: any) =>
      row ? { location: [...row.location], offset: [...row.offset] } : null,
    )
  }
  const image = () => ({
    run: runImage(run()),
    motion: motion(),
    scheduler: commonImage(core()),
    rng: server.scripts.engine.snapshot().rng,
    clockMs: server.scripts.clockMs,
    light: lightPose(),
    location: [server.npcMotionActor.base.location.x, server.npcMotionActor.base.location.y],
  })
  const reviewPose = () => {
    const m = motion(),
      nodes = lightPose(),
      live = view().npcs.find((row: any) => row.id === LUKAN)
    assert.equal(m.profile, 'selected-source-npc17106-queued-motion-checkpoint-v1')
    assert.equal(Boolean(live?.sourcePose), true)
    assert.deepEqual(live.location, m.location)
    assert.deepEqual(live.sourcePose.screenOffset, m.locomotion.screenOffset)
    assert.equal(live.sourcePose.direction, (m.currentAid >>> 11) & 7)
    assert.deepEqual(
      [server.npcMotionActor.base.offset.x, server.npcMotionActor.base.offset.y],
      [0, 0],
      'raw supplier offset stays0',
    )
    for (const node of nodes)
      if (node) {
        assert.deepEqual(node.location, m.location)
        assert.deepEqual(node.offset, m.locomotion.screenOffset)
      }
    return nodes.filter(Boolean).length
  }
  const stop = async () => {
    for (const socket of sockets.splice(0)) {
      socket.removeAllListeners()
      socket.disconnect()
    }
    if (!server) return
    await server.stop()
    assert.equal(server.timer, null)
    assert.equal(server.httpServer?.listening ?? false, false)
    assert.equal(server.world?.entityManager.entities.size ?? 0, 0)
    assert.equal(server.assetLoader.archives.length, 0)
    server = null
  }
  t.after(async () => {
    t.diagnostic('NPC Goal7 checkpoint last phase ' + phase)
    console.info('NPC_GOAL7_CHECKPOINT_LAST_PHASE ' + phase)
    try {
      await stop()
      await originalCensus()
      assert.deepEqual(errors, [])
    } finally {
      console.error = originalError
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  const start = async () => {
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
    healthy()
    assert.equal(server.npcMotionActor.sourcePath, LUKAN)
    assert.equal(Boolean(server.npcRunQueue && server.npcAnimationPump && server.npcRunRoute), true)
    assert.deepEqual([server.player.base.location.x, server.player.base.location.y], SPAWN)
    assert.equal(
      view().originalFloatingSpeech === undefined,
      true,
      'owned speech declaration is deliberately not enrolled',
    )
    const socket = io(connection.url, {
      auth: { version: api.PROTOCOL_VERSION, token: connection.ownerToken },
      autoConnect: false,
      reconnection: false,
      forceNew: true,
      transports: ['websocket'],
      timeout: 5000,
    })
    sockets.push(socket)
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', resolve)
      socket.once('connect_error', reject)
      socket.connect()
    })
    const joined = await socket.timeout(20000).emitWithAck('authority:join', { version: api.PROTOCOL_VERSION })
    assert.equal(joined.ok, true)
    let nextId = joined.nextCommandId ?? 1
    return {
      command: (type: string, fields: Record<string, unknown> = {}) => {
        const current = view()
        return socket.timeout(20000).emitWithAck('authority:command', {
          version: api.PROTOCOL_VERSION,
          id: nextId++,
          actorId: '0',
          type,
          ...fields,
          ...(current.travel ? { mapEpoch: current.mapEpoch } : {}),
        })
      },
    }
  }
  const command = async (lane: any, type: string, fields: Record<string, unknown> = {}) => {
    const ack = await lane.command(type, fields)
    if (!ack.ok)
      t.diagnostic(
        JSON.stringify({
          phase,
          type,
          code: ack.code,
          message: ack.message,
          checkpointFailure: (server.checkpointFailure ?? []).slice(0, 4),
        }),
      )
    assert.equal(ack.ok, true, ack.message)
    healthy()
    return ack
  }
  const commit = (action: (draft: any) => void) => {
    const tx = server.scripts.engine.prepareDraft(action)
    tx.commit()
    tx.flushEffects()
    assert.deepEqual(tx.publicationErrors, [])
    healthy()
  }
  // The actual interval is cleared as in the existing Source fixture. Every
  // accepted timestamp is real performance.now(); no future clock or state write.
  let fractionalClockSamples = 0
  const pump = async () => {
    await new Promise<void>(resolve => setTimeout(resolve, 6))
    const previousTick = server.scriptTickAt,
      before = server.scripts.clockMs,
      paused = server.paused,
      now = performance.now(),
      elapsed = now - previousTick,
      accepted = Math.min(250, Math.max(0, Math.round(elapsed)))
    assert.equal(now >= previousTick, true)
    server.advanceSimulation(now)
    healthy()
    assert.equal(
      server.scripts.clockMs - before,
      paused ? 0 : accepted * 8,
      'Source clocks scale the same accepted integer elapsed time',
    )
    assert.equal(
      core().clockNative <= server.scripts.clockMs,
      true,
      'native remainder/cap may defer frames but cannot lead the script clock',
    )
    if (!paused && elapsed < 250 && Math.round(elapsed * 8) !== accepted * 8) fractionalClockSamples++
    await immediate()
  }
  const projection = (document: any) => ({
    run: runImage(document.originalNpcRun),
    motion: json(document.originalNpcMotion.motion),
    scheduler: commonImage(document.originalAnimationScheduler),
  })
  const saved = async () => {
    const metadata = await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES)
    const document = JSON.parse(await fs.readFile(checkpointPath, 'utf8'))
    assert.equal(document.version, 71)
    assert.equal(document.originalNpcMovement, null)
    assert.equal(document.originalNpcRun.profile, 'source-npc-run-shared-checkpoint-v1')
    return { metadata, fields: projection(document), budgetAge: document.originalNpcRun.budget.ageMs }
  }
  const assertLoaded = (expected: any) => {
    assert.equal(view().pause.paused, true)
    assert.deepEqual(runImage(run()), expected.fields.run)
    assert.deepEqual(motion(), expected.fields.motion)
    assert.deepEqual(commonImage(core()), expected.fields.scheduler)
    reviewPose()
    assert.deepEqual(
      [server.npcMotionActor.base.location.x, server.npcMotionActor.base.location.y],
      expected.fields.motion.location,
    )
  }
  const restore = async (lane: any, expected: any) => {
    if (!view().pause.paused) await command(lane, 'pause')
    const before = performance.now(),
      prior = key()
    await command(lane, 'load')
    assertLoaded(expected)
    assert.equal(key() !== prior, true, 'actual common restore remints its private runtime key')
    const age = run().budget.ageMs
    assert.equal(age === null, expected.budgetAge === null)
    if (age !== null) {
      assert.equal(age >= expected.budgetAge, true)
      assert.equal(age <= expected.budgetAge + Math.ceil(performance.now() - before) + 1000, true)
    }
    assert.deepEqual(await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES), expected.metadata)
  }
  mark('original-census-before')
  await originalCensus()
  mark('original-census-complete')
  await fs.mkdir(dataPath)
  const originalMap = JSON.parse(await fs.readFile(path.join(originalData, mapFile), 'utf8'))
  assert.deepEqual(originalMap.startLocation, [84186, 90107])
  const derivedMap = Buffer.from(JSON.stringify({ ...originalMap, startLocation: SPAWN }, null, 2) + '\n'),
    floating = report.files.find((row: any) => row.path === FLOATING)
  assert.equal(Boolean(floating), true, 'parent declaration is explicitly inventoried before its fixture-only omission')
  for (const row of report.files) {
    assert.equal(!path.isAbsolute(row.path) && !row.path.split('/').includes('..'), true)
    if (row.path === FLOATING) continue
    const target = path.join(dataPath, row.path)
    await fs.mkdir(path.dirname(target), { recursive: true })
    if (row.path === mapFile) await fs.writeFile(target, derivedMap, { flag: 'wx' })
    else
      await fs.copyFile(path.join(originalData, row.path), target, constants.COPYFILE_FICLONE | constants.COPYFILE_EXCL)
  }
  mark('clone-files-complete-derived-census-before')
  assert.deepEqual(
    await names(dataPath),
    report.files
      .filter((row: any) => row.path !== FLOATING)
      .map((row: any) => row.path)
      .sort(),
  )
  for (const row of report.files) {
    if (row.path === FLOATING) continue
    assert.deepEqual(
      await pin(path.join(dataPath, row.path)),
      row.path === mapFile
        ? { bytes: derivedMap.length, sha256: hash(derivedMap) }
        : { bytes: row.bytes, sha256: row.sha256 },
      row.path,
    )
  }
  t.diagnostic(
    JSON.stringify({
      authoredMap: {
        path: mapFile,
        before: originalMap.startLocation,
        after: SPAWN,
        bytes: derivedMap.length,
        sha256: hash(derivedMap),
      },
      omittedOwnedDeclaration: { path: FLOATING, bytes: floating.bytes, sha256: floating.sha256 },
      unchangedOtherFiles: report.files.length - 2,
    }),
  )
  mark('actual-source-bootstrap')
  let lane = await start(),
    initial = motion(),
    initialRng = server.scripts.engine.snapshot().rng
  mark('genuine-two-tile-route-query')
  let target: { low: number; high: number } | null = null,
    routeDirection = -1
  const probe = server.scripts.engine.prepareDraft((draft: any) => {
    const route = server.npcRunRoute,
      origin = { low: initial.location[1], high: initial.location[0] }
    for (const direction of [6, 0, 2, 4, 1, 3, 5, 7]) {
      let prior = origin,
        clear = true
      for (let n = 0; n < 2; n++) {
        const next = route.adjacent(prior, direction, draft)
        if (
          !next ||
          route.terrainBlocked(next, 0, draft) !== 0 ||
          route.terrainSlippery(next, draft) !== 0 ||
          route.collisionBlocked({ location: prior, rotation: direction, flags: 0 }, draft).blocked !== 0 ||
          route.destinationBlocked(next, draft) ||
          route.firstRestriction(next, draft) !== null
        ) {
          clear = false
          break
        }
        prior = { low: next.low, high: next.high }
      }
      if (clear) {
        target = prior
        routeDirection = direction
        break
      }
    }
  })
  probe.rollback()
  healthy()
  assert.equal(Boolean(target), true, 'real covered native vicinity supplies a two-tile continuation')
  assert.deepEqual(motion(), initial)
  assert.equal(server.scripts.engine.snapshot().rng, initialRng)
  mark('actual-world-goal7-request')
  let accepted = false
  commit(draft => {
    accepted = api.requestAuthorityOriginalNpcAgendaMove(
      server.sourceSpellWorld,
      server.npcMotionActor,
      target!,
      1,
      draft,
    )
  })
  assert.equal(accepted, true)
  assert.deepEqual(
    [queued().frames[0].goal, queued().frames[0].opaque7, queued().flags & 0x40],
    [7, 1, 0],
    '4341C0 retains exact frame+40 operand without enabling Run',
  )
  let captured = false
  for (let n = 0; n < 20; n++) {
    await pump()
    await command(lane, 'pause')
    const q = queued(),
      m = motion(),
      c = core(),
      cell = c.cells.find((row: any) => row.lane === 'run' && row.subject === LUKAN),
      event = cell
        ? c.main.find(
            (row: any) =>
              row.slot === cell.slot &&
              row.generation === cell.generation &&
              row.allocationSerial === cell.allocationSerial,
          )
        : null
    if (
      q.active &&
      q.process === null &&
      m.locomotion.mode !== null &&
      m.locomotion.screenOffset.some((v: number) => v !== 0) &&
      event &&
      event.dueNative > c.clockNative
    ) {
      captured = true
      break
    }
    if (!q.active && !q.process) break
    await command(lane, 'resume')
  }
  assert.equal(
    captured,
    true,
    'public Pause must expose active nonzero private offset and a future scheduled event; no phase is forged',
  )
  assert.equal(motion().locomotion.mode, 'walk')
  assert.equal(queued().frames[0].goal, 7)
  assert.equal(queued().frames[0].opaque7, 1)
  assert.equal(queued().flags & 0x40, 0)
  const frozen = image(),
    pausedNodes = reviewPose(),
    capturedKey = key(),
    frozenCounts = json(api.readAuthorityOriginalNpcRunPumpCell(server.npcRunQueue))
  assert.equal(frozen.run.state.process, null)
  assert.equal(frozen.scheduler.phase, 'idle')
  assert.equal(frozen.scheduler.inFlight, null)
  assert.equal(frozen.scheduler.cells.length, 1)
  assert.equal(frozen.scheduler.cells[0].lane, 'run')
  assert.equal(frozen.scheduler.main.length, 1)
  assert.equal(frozen.scheduler.main[0].dueNative > frozen.scheduler.clockNative, true)
  t.diagnostic(
    JSON.stringify({
      scope: 'actual Source active native goal7 Walk checkpoint',
      routeDirection,
      target,
      location: frozen.location,
      offset: frozen.motion.locomotion.screenOffset,
      currentAid: frozen.motion.currentAid,
      dueNative: frozen.scheduler.main[0].dueNative,
      clockNative: frozen.scheduler.clockNative,
      actualLightNodes: pausedNodes,
    }),
  )
  mark('paused-active-save')
  await pump()
  assert.deepEqual(image(), frozen, 'public pause holds gameplay clock, route, RNG, word and private offset')
  await command(lane, 'save')
  const active = await saved()
  assert.deepEqual(active.fields.run, frozen.run)
  assert.deepEqual(active.fields.motion, frozen.motion)
  assert.deepEqual(active.fields.scheduler, frozen.scheduler)
  await fs.copyFile(checkpointPath, activeCopy, constants.COPYFILE_FICLONE | constants.COPYFILE_EXCL)
  const rejectTamper = async (kind: 'cell' | 'motion') => {
    mark('tampered-' + kind + '-refused')
    const before = image(),
      beforeKey = key(),
      beforeRegistry = server.world.entityManager.entities
    {
      const document = JSON.parse(await fs.readFile(activeCopy, 'utf8'))
      if (kind === 'cell') document.originalNpcRun.cell.allocationSerial++
      else
        document.originalNpcMotion.motion.currentAid = (document.originalNpcMotion.motion.currentAid ^ (1 << 14)) >>> 0
      await fs.writeFile(checkpointPath, JSON.stringify(document) + '\n')
    }
    try {
      const ack = await lane.command('load')
      assert.deepEqual([ack.ok, ack.code], [false, 'CHECKPOINT_INVALID'])
      healthy()
      assert.deepEqual(image(), before)
      assert.equal(key() === beforeKey, true)
      assert.equal(server.world.entityManager.entities === beforeRegistry, true)
    } finally {
      await fs.copyFile(activeCopy, checkpointPath)
    }
    assert.deepEqual(await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES), active.metadata)
  }
  await rejectTamper('cell')
  await rejectTamper('motion')
  mark('real-route-advances-before-restore-fault')
  await command(lane, 'resume')
  await pump()
  await command(lane, 'pause')
  assert.notDeepEqual(
    [motion().currentAid, motion().location, motion().locomotion.screenOffset],
    [active.fields.motion.currentAid, active.fields.motion.location, active.fields.motion.locomotion.screenOffset],
    'actual accepted gameplay changes the current physical pose before testing restore and undo',
  )
  mark('late-physical-restore-fault-and-retry')
  {
    const world = server.sourceSpellWorld,
      descriptor = Object.getOwnPropertyDescriptor(world, 'prepareRestore'),
      original = world.prepareRestore,
      before = image(),
      beforeKey = key(),
      beforeRegistry = server.world.entityManager.entities,
      epoch = view().scriptEpoch
    let prepared = 0,
      faulted = false
    Object.defineProperty(world, 'prepareRestore', {
      configurable: true,
      writable: true,
      value: function (...args: any[]) {
        const actual = Reflect.apply(
          original,
          world,
          args,
        ) as import('../dist-types/server/authority/AuthorityOriginalSpellWorld').PreparedAuthorityOriginalSpellWorld
        prepared++
        return Object.freeze({
          ...actual,
          participants: Object.freeze([
            ...actual.participants,
            {
              preflightApply() {},
              apply() {
                assert.deepEqual(
                  [server.npcMotionActor.base.location.x, server.npcMotionActor.base.location.y],
                  active.fields.motion.location,
                )
                assert.deepEqual(
                  server.npcMotionOwner.sourceOffset(server.npcMotionActor),
                  active.fields.motion.locomotion.screenOffset,
                )
                faulted = true
                throw Error('owned late physical queued Run restore fault')
              },
              preflightRollback() {},
              rollback() {},
              publish() {},
              discard() {},
            },
          ]),
        })
      },
    })
    try {
      const ack = await lane.command('load')
      assert.deepEqual([ack.ok, ack.code], [false, 'CHECKPOINT_INVALID'])
    } finally {
      if (descriptor) Object.defineProperty(world, 'prepareRestore', descriptor)
      else Reflect.deleteProperty(world, 'prepareRestore')
    }
    assert.deepEqual([prepared, faulted], [1, true])
    healthy()
    assert.deepEqual(image(), before)
    assert.equal(key() === beforeKey, true)
    assert.equal(server.world.entityManager.entities === beforeRegistry, true)
    assert.equal(view().scriptEpoch, epoch)
    assert.deepEqual(await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES), active.metadata)
  }
  mark('same-server-active-load')
  await restore(lane, active)
  assert.equal(key() !== capturedKey, true)
  assert.deepEqual(
    json(api.readAuthorityOriginalNpcRunPumpCell(server.npcRunQueue)),
    frozenCounts,
    'restore does not consume or mint a native event/goal',
  )
  const finish = async (label: string) => {
    mark(label)
    await command(lane, 'resume')
    let pumps = 0
    const locations = new Set<string>([motion().location.join(',')])
    for (; pumps < 64 && (queued().active || queued().process); pumps++) {
      await pump()
      reviewPose()
      locations.add(motion().location.join(','))
    }
    const q = queued(),
      m = motion(),
      c = core(),
      count = json(api.readAuthorityOriginalNpcRunPumpCell(server.npcRunQueue))
    assert.deepEqual([q.active, q.process, q.frames.length], [false, null, 0])
    assert.deepEqual(m.location, [target!.high, target!.low])
    assert.deepEqual(m.locomotion.screenOffset, [0, 0])
    assert.equal(m.locomotion.mode, null)
    assert.equal((m.currentAid >>> 6) & 31, 0)
    assert.deepEqual([c.phase, c.cells.length, c.main.length, c.pending.length, c.inFlight], ['idle', 0, 0, 0, null])
    assert.equal(count.freed, frozenCounts.freed + 1)
    assert.equal(count.scheduled, count.consumed + count.cancelled + count.queuedType2)
    assert.equal(c.scheduled, c.consumed + c.cancelled)
    assert.equal(count.queuedType2, 0)
    const result = {
      location: m.location,
      currentAid: m.currentAid,
      path: json(q.path),
      extraTarget: json(q.extraTarget),
      runCounter: count,
      rng: server.scripts.engine.snapshot().rng,
      scheduled: c.scheduled,
      consumed: c.consumed,
      cancelled: c.cancelled,
      nextEventId: c.nextEventId,
      nextAllocationSerial: c.nextAllocationSerial,
      slotGenerations: json(c.slotGenerations),
      scratchHash: commonImage(c).physicalScratchSha256,
    }
    const rng = result.rng,
      counts = json(count)
    for (let n = 0; n < 2; n++) await pump()
    assert.equal(server.scripts.engine.snapshot().rng, rng)
    assert.deepEqual(api.readAuthorityOriginalNpcRunPumpCell(server.npcRunQueue), counts)
    assert.deepEqual(motion().location, result.location)
    assert.equal(key(), null)
    t.diagnostic(
      JSON.stringify({ phase: label, pumps, locations: [...locations], rng, counts, final: result.location }),
    )
    return result
  }
  const first = await finish('same-server-route-completion')
  mark('fresh-server-active-load')
  await stop()
  lane = await start()
  assert.equal(key(), null)
  await command(lane, 'pause')
  await restore(lane, active)
  assert.equal(key() !== capturedKey, true)
  const second = await finish('fresh-server-route-completion')
  assert.deepEqual(
    second,
    first,
    'same saved continuation reproduces exact path history, callback/event/goal counts, final word and saved RNG continuation',
  )
  mark('completed-save-and-fresh-load')
  await command(lane, 'pause')
  const completedImage = image()
  await command(lane, 'save')
  const completed = await saved()
  assert.equal(completed.fields.run.cell, null)
  assert.equal(completed.fields.run.state.process, null)
  assert.equal(completed.fields.run.state.active, false)
  await stop()
  lane = await start()
  await command(lane, 'pause')
  await command(lane, 'load')
  assertLoaded(completed)
  assert.deepEqual(image(), completedImage)
  assert.equal(key(), null)
  await command(lane, 'resume')
  for (let n = 0; n < 2; n++) await pump()
  assert.equal(queued().active, false)
  assert.equal(queued().process, null)
  assert.equal(key(), null)
  assert.equal(server.scripts.engine.snapshot().rng, second.rng)
  reviewPose()
  healthy()
  t.diagnostic(JSON.stringify({ fractionalClockSamples }))
  mark('complete')
})
export type {}
