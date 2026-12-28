// SPDX-License-Identifier: GPL-3.0-or-later
// Actual Source factory + normal verified TS/CJS loader. The owned module is
// an authored scheduling probe; this does not replace or claim original1041.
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
  selected = process.env.OPENARCANUM_SOURCE_NPC_SCRIPT_SCHEDULED === '1',
  MAP = 'Arcanum1-024-fixed',
  LUKAN = MAP + '/Sector/1315/1407/Npc/326EEB5C-FFE5-11D3-8F1D-00E02920220C.json',
  FLOATING = 'rules/OriginalFloatingSpeech.json',
  MANIFEST = 'scripts/arcanum/manifest.json',
  SCRIPT = 'ownedrun:scheduled',
  OWNED_TS = 'source/owned-scheduled-run.ts',
  OWNED_CJS = 'modules/owned-scheduled-run.cjs',
  STAGE_PIN = { bytes: 5756771, sha256: 'f9c0f87699d4e8dba1617f8549d3b883f1ed4be45275e9be7fe7c5111a4105b3' }
let api: any, report: any
const hashBuffer = Buffer.alloc(128 * 1024),
  hash = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex'),
  json = (value: any) => JSON.parse(JSON.stringify(value))
async function pin(file: string, maximum = 40 * 1024 * 1024) {
  const h = await fs.open(file, 'r'),
    digest = createHash('sha256')
  try {
    const before = await h.stat()
    assert.equal(before.isFile() && before.size <= maximum, true)
    let read = 0
    for (;;) {
      const row = await h.read(hashBuffer, 0, hashBuffer.length, read)
      if (!row.bytesRead) break
      digest.update(hashBuffer.subarray(0, row.bytesRead))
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
  assert.equal(process.env.OPENARCANUM_SOURCE_NPC_SCRIPT_SCHEDULED === undefined || selected, true)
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
          "export {inspectAuthorityOriginalNpcRunQueue,readAuthorityOriginalNpcRunPumpCell} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcRunQueue'",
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
test('actual Source scheduled TS callback uses candidate Core clock and PENDING while NULL and refused RunTo preserve ordinary Script flow', {
  skip: !selected,
  timeout: 240000,
}, async t => {
  const directory = await fs.mkdtemp(path.join(root, 'local-tmp/tests/source-npc-script-scheduled-')),
    dataPath = path.join(directory, 'data'),
    checkpointPath = path.join(directory, 'checkpoint.json'),
    errors: string[] = [],
    originalError = console.error
  let server: any = null,
    socket: import('socket.io-client').Socket | null = null,
    phase = 'original-census',
    phaseCount = 0
  const enteredAt = performance.now(),
    mark = (value: string) => {
      phase = value
      t.diagnostic('scheduled Run ' + value)
      if (++phaseCount <= 24)
        console.info(
          'SOURCE_SCHEDULED_RUN_PHASE ' +
            JSON.stringify({ phase: value, elapsedMs: Math.round(performance.now() - enteredAt) }),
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
    },
    core = () => {
      healthy()
      return json(server.sourceSpellWorld.animationSchedulerSnapshot())
    },
    counts = () => json(api.readAuthorityOriginalNpcRunPumpCell(server.npcRunQueue)),
    state = () => api.inspectAuthorityOriginalNpcRunQueue(server.npcRunQueue).state,
    marker = (id: number) => server.scripts.engine.snapshot().shared.variables['ownedrun:' + id] ?? 0
  t.after(async () => {
    t.diagnostic('scheduled Run last phase ' + phase)
    try {
      socket?.removeAllListeners()
      socket?.disconnect()
      if (server) {
        await server.stop()
        assert.equal(server.timer, null)
        assert.equal(server.httpServer?.listening ?? false, false)
        assert.equal(server.world?.entityManager.entities.size ?? 0, 0)
        assert.equal(server.assetLoader.archives.length, 0)
      }
      await originalCensus()
      assert.deepEqual(errors, [])
    } finally {
      console.error = originalError
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  mark('clone-derived-loader-data')
  await originalCensus()
  await fs.cp(originalData, dataPath, {
    recursive: true,
    force: false,
    errorOnExist: true,
    mode: constants.COPYFILE_FICLONE,
  })
  await fs.rm(path.join(dataPath, FLOATING))
  const body = `{apiVersion:1,id:'${SCRIPT}',name:'Owned scheduled Source Run probe',realm:'server',entryPoints:{
  0(ctx){ctx.game.schedule('${SCRIPT}',0.001,1,{triggererId:ctx.triggerer.id,attacheeId:ctx.attachee.id,playerId:ctx.playerObject.id,extraId:null});return flow.skipDefault();},
  1(ctx){const p=ctx.attachee.location;ctx.at(1,'actionRunTo',74);ctx.game.actions.actionRunTo(ctx.attachee,p[1],p[0]);ctx.shared.variable(0).value=ctx.shared.variable(0).value+1;return flow.skipDefault();},
  2(ctx){const p=ctx.attachee.location;ctx.shared.variable(1).value=41;ctx.at(2,'actionRunTo',74);ctx.game.actions.actionRunTo(ctx.attachee,p[1],p[0]);ctx.shared.variable(2).value=42;return flow.skipDefault();},
  3(ctx){ctx.at(3,'actionRunTo',74);ctx.game.actions.actionRunTo(null,-1,7);ctx.shared.variable(3).value=43;return flow.skipDefault();},
  4(ctx){const p=ctx.playerObject.location;ctx.shared.variable(4).value=44;ctx.at(4,'actionRunTo',74);ctx.game.actions.actionRunTo(ctx.playerObject,p[1],p[0]);ctx.shared.variable(5).value=45;return flow.skipDefault();}
 }}`,
    source = "import {flow} from '@openarcanum/script-api'\nconst probe=" + body + '\nexport default probe\n',
    compiled = "const {flow}=require('@openarcanum/script-api');\nmodule.exports=" + body + ';\n',
    manifestPath = path.join(dataPath, MANIFEST),
    originalManifest = JSON.parse(await fs.readFile(manifestPath, 'utf8')),
    originalRows = JSON.stringify(originalManifest.scripts)
  assert.equal(originalManifest.apiVersion, 1)
  assert.equal(originalManifest.scripts.length, 2399)
  assert.equal(
    originalManifest.scripts.some((row: any) => row.id === SCRIPT),
    false,
  )
  for (const relative of [OWNED_TS, OWNED_CJS])
    assert.equal(
      report.files.some((row: any) => row.path === 'scripts/arcanum/' + relative),
      false,
    )
  await fs.writeFile(path.join(dataPath, 'scripts/arcanum', OWNED_TS), source, { flag: 'wx' })
  await fs.writeFile(path.join(dataPath, 'scripts/arcanum', OWNED_CJS), compiled, { flag: 'wx' })
  originalManifest.scripts.push({
    id: SCRIPT,
    realm: 'server',
    source: OWNED_TS,
    compiled: OWNED_CJS,
    sourceSha256: hash(source),
    sha256: hash(compiled),
  })
  await fs.writeFile(manifestPath, JSON.stringify(originalManifest) + '\n')
  assert.equal(JSON.stringify(originalManifest.scripts.slice(0, -1)), originalRows)
  const owned = [
    { path: 'scripts/arcanum/' + OWNED_TS, bytes: Buffer.byteLength(source), sha256: hash(source) },
    { path: 'scripts/arcanum/' + OWNED_CJS, bytes: Buffer.byteLength(compiled), sha256: hash(compiled) },
  ]
  assert.deepEqual(
    await names(dataPath),
    [
      ...report.files.filter((row: any) => row.path !== FLOATING).map((row: any) => row.path),
      ...owned.map(row => row.path),
    ].sort(),
  )
  for (const row of report.files)
    if (row.path !== FLOATING && row.path !== MANIFEST)
      assert.deepEqual(await pin(path.join(dataPath, row.path)), { bytes: row.bytes, sha256: row.sha256 }, row.path)
  for (const row of owned)
    assert.deepEqual(await pin(path.join(dataPath, row.path)), { bytes: row.bytes, sha256: row.sha256 })
  t.diagnostic(
    JSON.stringify({
      scope: 'authored verified-loader module in genuine Source factory',
      unchangedRetailModules: 2399,
      unchangedOtherFiles: 27281,
      alteredManifest: await pin(manifestPath),
      owned,
      omittedOwnedFloat: FLOATING,
    }),
  )
  mark('actual-source-bootstrap')
  server = api.createAuthorityServer({
    dataPath,
    mapId: MAP,
    tickMs: 1000,
    checkpointPath,
    scriptManifestPath: manifestPath,
    pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
    npcMotion: { profile: 'selected-source-npc17106-private-walk-run-v1' },
    npcRun: { profile: 'selected-source-lukan-scripted-run-v1' },
  })
  const connection = await server.start()
  clearInterval(server.timer)
  server.timer = null
  healthy()
  assert.equal(server.npcMotionActor.sourcePath, LUKAN)
  assert.equal(typeof server.scripts.engine.host.queuedMovement?.runTo, 'function')
  const invoke = (entryLine: number) => {
    const tx = server.scripts.engine.prepare({
      scriptId: SCRIPT,
      entryLine,
      triggererId: '0',
      attacheeId: LUKAN,
      playerId: '0',
    })
    tx.commit()
    tx.flushEffects()
    assert.deepEqual(tx.publicationErrors, [])
    healthy()
  }
  mark('real-loader-null')
  const initial = core(),
    initialCounts = counts()
  assert.equal(initial.cells.length, 0)
  invoke(3)
  assert.deepEqual([marker(0), marker(1), marker(2), marker(3)], [0, 0, 0, 43])
  assert.deepEqual(core(), initial)
  assert.deepEqual(counts(), initialCounts)
  socket = io(connection.url, {
    auth: { version: api.PROTOCOL_VERSION, token: connection.ownerToken },
    autoConnect: false,
    reconnection: false,
    forceNew: true,
    transports: ['websocket'],
    timeout: 5000,
  })
  await new Promise<void>((resolve, reject) => {
    socket!.once('connect', resolve)
    socket!.once('connect_error', reject)
    socket!.connect()
  })
  const joined = await socket.timeout(20000).emitWithAck('authority:join', { version: api.PROTOCOL_VERSION })
  assert.equal(joined.ok, true)
  let nextId = joined.nextCommandId ?? 1
  const command = async (type: string, fields: Record<string, unknown> = {}) => {
    const current = server.getSnapshot(),
      ack = await socket!.timeout(20000).emitWithAck('authority:command', {
        version: api.PROTOCOL_VERSION,
        id: nextId++,
        actorId: '0',
        type,
        ...fields,
        ...(current.travel ? { mapEpoch: current.mapEpoch } : {}),
      })
    assert.equal(ack.ok, true, ack.message)
    healthy()
    return ack
  }
  mark('genuine-interlocutor-refuses-request-with-void-Script-flow')
  const opened = await command('talk', { targetId: LUKAN })
  assert.deepEqual([opened.result.kind, opened.result.closed, opened.result.targetId], ['conversation', false, LUKAN])
  assert.equal(typeof opened.result.conversationId, 'string')
  const beforeRefusal = core(),
    beforeRefusalCounts = counts()
  assert.equal(beforeRefusal.cells.length, 0)
  invoke(2)
  assert.deepEqual([marker(0), marker(1), marker(2), marker(3)], [0, 41, 42, 43])
  assert.deepEqual(core(), beforeRefusal)
  assert.deepEqual(counts(), beforeRefusalCounts)
  assert.equal(state().active, false)
  await command('close-conversation', { targetId: LUKAN, conversationId: opened.result.conversationId })
  mark('actual-host-identity-and-revoked-draft-refusals')
  const engine = server.scripts.engine,
    unchangedState = () => ({
      script: hash(JSON.stringify(engine.snapshot())),
      core: hash(JSON.stringify(core())),
      queue: hash(JSON.stringify(state())),
      pump: hash(JSON.stringify(counts())),
      currentAid: server.sourceSpellWorld.npcMotionCheckpointSnapshot().currentAid,
      markers: [0, 1, 2, 3, 4, 5].map(marker),
    }),
    prepareEntry = (entryLine: number) =>
      engine.prepare({ scriptId: SCRIPT, entryLine, triggererId: '0', attacheeId: LUKAN, playerId: '0' }),
    refusal = (entryLine: number, detail: string) => (error: any) =>
      error?.code === 'SCRIPT_FAILED' &&
      error.message === detail + ' (' + SCRIPT + ':' + entryLine + ' actionRunTo)' &&
      error.source?.scriptId === SCRIPT &&
      error.source.line === entryLine &&
      error.source.operation === 'actionRunTo' &&
      error.source.opcode === 74
  // The adapter's ordinary Error is wrapped by the actual Engine as
  // SCRIPT_FAILED, preserving the exact Source diagnostic and operation.
  const beforeForeign = unchangedState()
  assert.throws(
    () => prepareEntry(4),
    refusal(4, 'Original NPC script movement: Source profile admits only the selected Lukan allocation'),
  )
  assert.deepEqual(unchangedState(), beforeForeign)
  assert.deepEqual([marker(4), marker(5)], [0, 0])
  healthy()
  const queueDescriptor = Object.getOwnPropertyDescriptor(server, 'npcRunQueue'),
    queue = server.npcRunQueue,
    beforeReplacement = unchangedState()
  assert.ok(queueDescriptor && Object.prototype.hasOwnProperty.call(queueDescriptor, 'value'))
  assert.equal(queueDescriptor.value === queue, true)
  assert.equal(queueDescriptor.configurable, true)
  try {
    Object.defineProperty(server, 'npcRunQueue', { ...queueDescriptor, value: null })
    assert.throws(
      () => prepareEntry(1),
      refusal(1, 'Original queued RunTo requires its current factory-owned Source world'),
    )
  } finally {
    Object.defineProperty(server, 'npcRunQueue', queueDescriptor)
  }
  const repairedDescriptor = Object.getOwnPropertyDescriptor(server, 'npcRunQueue')
  assert.ok(repairedDescriptor)
  assert.equal(server.npcRunQueue === queue && repairedDescriptor.value === queue, true)
  assert.deepEqual(
    [repairedDescriptor.configurable, repairedDescriptor.enumerable, repairedDescriptor.writable],
    [queueDescriptor.configurable, queueDescriptor.enumerable, queueDescriptor.writable],
  )
  assert.deepEqual(unchangedState(), beforeReplacement)
  healthy()
  const beforeExpired = unchangedState()
  let expiredDraft: any = null
  const expired = engine.prepareDraft((draft: any) => {
    expiredDraft = draft
    return false
  })
  try {
    assert.equal(expiredDraft !== null, true)
    assert.throws(
      () =>
        engine.host.queuedMovement.runTo(
          LUKAN,
          server.npcMotionActor.base.location.y,
          server.npcMotionActor.base.location.x,
          expiredDraft,
        ),
      (error: any) =>
        error?.code === 'INVALID_INVOCATION' && error.message === "Native service requires this engine's active draft",
    )
  } finally {
    expired.rollback()
  }
  assert.deepEqual(unchangedState(), beforeExpired)
  healthy()
  mark('authored-schedule-and-actual-clock-before-SCR')
  const before = core(),
    beforeScheduleCounts = counts(),
    scriptBefore = server.scripts.clockMs,
    physical = [server.npcMotionActor.base.location.x, server.npcMotionActor.base.location.y],
    beforeWord = server.sourceSpellWorld.npcMotionCheckpointSnapshot().currentAid
  invoke(0)
  assert.deepEqual(
    [marker(0), marker(1), marker(2), marker(3)],
    [0, 41, 42, 43],
    'schedule-only entry cannot fall through into native requests',
  )
  assert.deepEqual(core(), before)
  assert.deepEqual(counts(), beforeScheduleCounts)
  assert.equal(state().active, false)
  const calls = server.scripts.engine.snapshot().scheduled.filter((row: any) => row.invocation?.scriptId === SCRIPT)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].dueMs, scriptBefore + 1)
  // Transparent observer: the real Server chooses tick arguments, stages its
  // own clock before scheduled SCR, and drains afterward. This wrapper only
  // reads the committed prefix after the genuine method returns unchanged.
  const scripts = server.scripts,
    descriptor = Object.getOwnPropertyDescriptor(scripts, 'tick'),
    original = scripts.tick,
    poolClockBefore = server.eyeCandyPool.currentWordSnapshot().animationMs
  let tickCalls = 0,
    observed: any = null,
    accepted = 0
  Object.defineProperty(scripts, 'tick', {
    configurable: true,
    writable: true,
    value: function (...args: any[]) {
      assert.equal(this === scripts, true)
      const result = Reflect.apply(original, scripts, args)
      tickCalls++
      assert.equal(tickCalls, 1)
      observed = { core: core(), queue: json(state()), elapsed: args[0], scriptClock: server.scripts.clockMs }
      return result
    },
  })
  try {
    await new Promise<void>(resolve => setTimeout(resolve, 6))
    const previousTick = server.scriptTickAt,
      now = performance.now()
    assert.equal(now >= previousTick, true)
    accepted = Math.min(250, Math.max(0, Math.round(now - previousTick)))
    assert.equal(accepted >= 5, true)
    server.advanceSimulation(now)
  } finally {
    if (descriptor) Object.defineProperty(scripts, 'tick', descriptor)
    else Reflect.deleteProperty(scripts, 'tick')
  }
  healthy()
  assert.equal(tickCalls, 1)
  assert.ok(observed)
  assert.equal(observed.elapsed, accepted)
  assert.equal(observed.scriptClock, scriptBefore + accepted * 8)
  assert.equal(server.scripts.clockMs, observed.scriptClock)
  assert.equal(
    server.eyeCandyPool.currentWordSnapshot().animationMs,
    poolClockBefore + accepted,
    'the genuine clock-only Pool receipt commits unscaled accepted milliseconds',
  )
  assert.equal(server.calendar.snapshot().clockGameMs, server.scripts.clockMs)
  assert.deepEqual(
    [marker(0), marker(1), marker(2), marker(3)],
    [1, 41, 42, 43],
    'scheduled entry executes only its own native request once',
  )
  const staged = observed.core,
    q = observed.queue,
    cell = staged.cells.find((row: any) => row.lane === 'run' && row.subject === LUKAN)
  assert.ok(cell)
  assert.deepEqual([staged.phase, staged.main.length, staged.pending.length, staged.inFlight], ['pumping', 0, 1, null])
  assert.equal(staged.clockNative, before.clockNative + accepted * 8)
  const event = staged.pending[0]
  assert.deepEqual(
    [event.slot, event.generation, event.allocationSerial],
    [cell.slot, cell.generation, cell.allocationSerial],
  )
  assert.equal(event.dueNative, staged.clockNative + 5)
  assert.equal(event.dueNative > before.clockNative + 5, true)
  assert.deepEqual(
    [q.active, q.process, q.frames.length, q.frames[0].goal, q.frames[0].opaque7],
    [true, null, 1, 0x37, 3],
  )
  assert.equal(q.dueAnimationMs, event.dueNative)
  assert.deepEqual([q.frames[0].target.high, q.frames[0].target.low], physical)
  assert.equal(server.sourceSpellWorld.npcMotionCheckpointSnapshot().currentAid, beforeWord)
  assert.equal(
    server.scripts.engine.snapshot().scheduled.some((row: any) => row.invocation?.scriptId === SCRIPT),
    false,
  )
  mark('actual-Server-PENDING-merge-without-dequeue')
  const merged = core()
  assert.deepEqual([merged.phase, merged.main.length, merged.pending.length, merged.inFlight], ['idle', 1, 0, null])
  assert.deepEqual(merged.main[0], event)
  assert.equal(counts().consumed, beforeRefusalCounts.consumed)
  assert.equal(marker(0), 1)
  healthy()
  t.diagnostic(
    JSON.stringify({
      scope: 'actual authored Source callback through normal loader',
      acceptedRealElapsedMs: accepted,
      scriptClock: server.scripts.clockMs,
      candidateClock: staged.clockNative,
      eventDue: event.dueNative,
      queuedPending: 1,
      mergedMain: 1,
      nativeOpaque: 3,
      nullMarker: marker(3),
      refusedMarkers: [marker(1), marker(2)],
      foreignMarkers: [marker(4), marker(5)],
      hostNegatives: 3,
      callbackExecutions: marker(0),
    }),
  )
  mark('complete')
})
