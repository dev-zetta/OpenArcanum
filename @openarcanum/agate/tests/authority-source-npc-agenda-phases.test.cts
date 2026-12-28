// SPDX-License-Identifier: GPL-3.0-or-later
// Functional Source gameplay witness under explicit fixture-only seed and transport policy.
// The authored natural-talk Map entry is selected before startup. No retail
// script, DLG, MOB, PRO, actor pose or clock is rewritten.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { constants } = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const root = path.resolve(__dirname, '../../..'),
  stage = path.join(root, 'local-data/workshops/source-npc-roster-attempt1'),
  originalData = path.join(stage, 'data'),
  selected = process.env.OPENARCANUM_SOURCE_NPC_AGENDA === '1',
  MAP = 'Arcanum1-024-fixed',
  SPAWN = [84186, 90107],
  TARGET = [84168, 90081],
  HUMAN = MAP + '/Sector/1315/1407/Npc/326EEB5C-FFE5-11D3-8F1D-00E02920220C.json',
  HENCHMEN = ['326EEB53', '326EEB59'].map(
    id => MAP + '/Sector/1315/1407/Npc/' + id + '-FFE5-11D3-8F1D-00E02920220C.json',
  ),
  ROSTER = [...HENCHMEN, HUMAN].sort(),
  KEY = MAP + '/Sector/1315/1407/Key/A1EECF78-09B5-11D4-8F1D-00E02920220C.json',
  STAGE_PIN = { bytes: 5794622, sha256: '55999ec0d325d32df06e750f7ecc39faf8e563b0b8c981a47461b5bc90236b4f' },
  DIALOGUE_PIN = { bytes: 163547, sha256: '530268aa45db03ab871cb6e9238d99c38901033d2e4b0dc316a119c1031070d3' }
// Chosen before screening outcomes; this fixed fixture seed is never adjusted to avoid a branch.
const FIXTURE_SEED = 0x41524341 // 'ARCA'; no production RNG policy change.
const FIXTURE_HEARTBEAT_TIMEOUT_MS = 90000 // Functional-only; production heartbeat stays unchanged.
// A separate opt-in entry preserves the monolithic test byte-for-byte.
const phaseMode = process.env.OPENARCANUM_SOURCE_NPC_PHASE
let phaseTools: any = null,
  phaseCohort: any = null
let api: any,
  report: any,
  dialogue: any,
  nativeCurrentMap: any,
  collections = 0
const buffer = Buffer.alloc(128 * 1024),
  hash = (raw: Uint8Array | string) => createHash('sha256').update(raw).digest('hex'),
  json = (value: any) => JSON.parse(JSON.stringify(value))
function collect(phase: string) {
  const gc = (globalThis as typeof globalThis & { gc?: () => void }).gc
  assert.equal(typeof gc, 'function', 'actual Source agenda witness requires --expose-gc')
  gc!()
  if (++collections <= 20) {
    const m = process.memoryUsage()
    console.info(
      'NPC_AGENDA_MEMORY ' +
        JSON.stringify({
          phase,
          rss: m.rss,
          heapTotal: m.heapTotal,
          heapUsed: m.heapUsed,
          external: m.external,
          arrayBuffers: m.arrayBuffers,
        }),
    )
  }
}
async function pin(file: string, maximum = 40 * 1024 * 1024) {
  const handle = await fs.open(file, 'r'),
    digest = createHash('sha256')
  let read = 0
  try {
    const before = await handle.stat()
    assert.equal(before.isFile() && before.size <= maximum, true)
    for (;;) {
      const next = await handle.read(buffer, 0, buffer.length, read)
      if (!next.bytesRead) break
      digest.update(buffer.subarray(0, next.bytesRead))
      read += next.bytesRead
    }
    const identity = (s: any) => [s.dev, s.ino, s.size, s.mtimeMs, s.ctimeMs]
    assert.equal(read, before.size)
    assert.deepEqual(identity(await handle.stat()), identity(before))
    assert.deepEqual(identity(await fs.stat(file)), identity(before))
    return { bytes: read, sha256: digest.digest('hex') }
  } finally {
    await handle.close()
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
  assert.deepEqual(await names(originalData), report.files.map((r: any) => r.path).sort())
  for (const row of report.files)
    assert.deepEqual(await pin(path.join(originalData, row.path)), { bytes: row.bytes, sha256: row.sha256 }, row.path)
  for (const row of report.protectedPublicSaves)
    assert.deepEqual(await pin(path.join(root, row.path)), { bytes: row.bytes, sha256: row.sha256 }, row.path)
}
before(async () => {
  if (phaseMode === undefined) return
  assert.equal(
    ['idle-producer', 'departure-producer', 'active-consumer'].includes(phaseMode),
    true,
    'known explicit Source NPC phase required',
  )
  assert.equal(selected, true, 'phased Source witnesses require the original activation flag')
  assert.deepEqual(
    await pin(path.join(root, '@openarcanum/agate/tests/authority-source-npc-agenda.test.cts'), 1024 * 1024),
    { bytes: 55754, sha256: 'c71cdfe4755ae8cabddb2225f0a55d992d0d93bc6c1e80f108e642665e75a2cf' },
    'original monolithic assertion source changed; regenerate/review the phase entry',
  )
  assert.equal(process.env.OPENARCANUM_SOURCE_NPC_AGENDA === undefined || selected, true)
  if (!selected) return
  assert.equal(await fs.realpath(stage), stage)
  assert.deepEqual(await pin(path.join(stage, 'staging-report.json'), 8 * 1024 * 1024), STAGE_PIN)
  report = JSON.parse(await fs.readFile(path.join(stage, 'staging-report.json'), 'utf8'))
  assert.deepEqual(
    [
      report.format,
      report.version,
      report.completed,
      report.files.length,
      report.actors.length,
      report.protectedPublicSaves.length,
    ],
    ['openarcanum-source-npc-roster-staging', 1, true, 27415, 3, 8],
  )
  assert.equal(
    report.files.some((row: any) => row.path === 'rules/OriginalFloatingSpeech.json'),
    false,
  )
  const dlg = report.files.find((row: any) => row.path === 'rules/dialogues/01041.json')
  assert.ok(dlg)
  assert.deepEqual({ bytes: dlg.bytes, sha256: dlg.sha256 }, DIALOGUE_PIN)
  assert.deepEqual(await pin(path.join(originalData, dlg.path), 256 * 1024), DIALOGUE_PIN)
  dialogue = JSON.parse(await fs.readFile(path.join(originalData, dlg.path), 'utf8'))
  assert.equal(dialogue.records.length, 280)
  assert.equal(dialogue.sha256, 'f831bc7777274fd0c17a93af9caa6961788e1be64959303df5c40b9b17845875')
  const continuation = dialogue.records.find((row: any) => row.id === 229)
  assert.deepEqual([continuation.kind, continuation.target], ['pc', -3])
  api = await (async () => {
    const { build, transform } = await import('esbuild'),
      built = await build({
        stdin: {
          contents: [
            "export {createAuthorityServer,PROTOCOL_VERSION,readAuthorityOriginalNpcScriptMovementRoot,resolveAuthorityOriginalNpcScriptMovementOwners} from './@openarcanum/agate/src/server/authority/AuthorityServer'",
            "export {snapshotAuthorityOriginalNpcAgenda,prepareAuthorityOriginalNpcAgendaDueCallback,readAuthorityOriginalNpcAgendaDiagnostics} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcAgenda'",
            "export {default as Prototype} from './@openarcanum/agate/src/shared/entity/Prototype'",
            "export {default as RuntimeReferences} from './@openarcanum/agate/src/server/authority/AuthorityRuntimeReferences'",
            "export {default as OriginalNpcAgendaKernel} from './@openarcanum/agate/src/server/authority/OriginalNpcAgenda'",
            "export {inspectAuthorityOriginalNpcRunQueue,readAuthorityOriginalNpcRunPumpCell,readAuthorityOriginalNpcRunGoalSlot} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcRunQueue'",
            "export {MAX_CHECKPOINT_BYTES} from './@openarcanum/agate/src/server/authority/CheckpointStore'",
          ].join('\n'),
          resolveDir: root,
          loader: 'ts',
        },
        metafile: true,
        bundle: true,
        platform: 'node',
        format: 'cjs',
        target: 'node24',
        write: false,
        external: ['electron', 'workerpool'],
        loader: { '.glsl': 'text' },
      })
    const helperPath = path.join(__dirname, 'fixtures/SourceNpcPhaseHandoff.cts'),
      helperSource = await fs.readFile(helperPath, 'utf8'),
      helperBuilt = await transform(helperSource, {
        loader: 'ts',
        format: 'cjs',
        target: 'node24',
        sourcefile: helperPath,
      }),
      helperModule = new Module(helperPath + '.compiled.cjs', module) as InstanceType<typeof Module> & {
        _compile(source: string, file: string): void
      }
    helperModule.filename = helperPath + '.compiled.cjs'
    helperModule.paths = Module._nodeModulePaths(root)
    helperModule._compile(helperBuilt.code, helperModule.filename)
    phaseTools = helperModule.exports
    const inputs: any[] = []
    for (const name of Object.keys(built.metafile!.inputs)
      .filter(name => name !== '<stdin>')
      .sort()) {
      const file = path.resolve(root, name)
      assert.equal(file.startsWith(root + path.sep), true, 'runtime input must stay in this project')
      inputs.push({ path: path.relative(root, file), ...(await pin(file, 64 * 1024 * 1024)) })
    }
    phaseCohort = {
      version: 1,
      node: { version: process.version, platform: process.platform, arch: process.arch },
      fixture: { path: path.relative(root, __filename), ...(await pin(__filename, 1024 * 1024)) },
      originalFixture: {
        path: '@openarcanum/agate/tests/authority-source-npc-agenda.test.cts',
        bytes: 55754,
        sha256: 'c71cdfe4755ae8cabddb2225f0a55d992d0d93bc6c1e80f108e642665e75a2cf',
      },
      helperSource: { path: path.relative(root, helperPath), ...(await pin(helperPath, 1024 * 1024)) },
      helperCompiled: { bytes: Buffer.byteLength(helperBuilt.code), sha256: hash(helperBuilt.code) },
      bundle: { bytes: Buffer.byteLength(built.outputFiles[0]!.text), sha256: hash(built.outputFiles[0]!.text) },
      inputs,
    }
    const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
      _compile(source: string, file: string): void
    }
    compiled.filename = __filename + '.bundle.cjs'
    compiled.paths = Module._nodeModulePaths(root)
    compiled._compile(built.outputFiles[0]!.text, compiled.filename)
    return compiled.exports
  })()
  nativeCurrentMap = api.RuntimeReferences.prototype.currentNativeMap
  collect('after-bundle-helper-return')
})
test('actual Source dialogue229 feeds ordinary2774 agendas and native henchman goal7 walking with rollback and retained/fresh checkpoints [phase ' +
  (phaseMode ?? 'unselected') +
  ']', { skip: !selected || phaseMode === undefined, timeout: 1200000 }, async t => {
  const handoff = await phaseTools.openSourceNpcPhaseHandoff({
    root,
    directory: process.env.OPENARCANUM_SOURCE_NPC_HANDOFF_DIRECTORY ?? '',
    mode: phaseMode,
    cohort: phaseCohort,
    stage: {
      manifest: STAGE_PIN,
      dialogue: DIALOGUE_PIN,
      schema: 60,
      rulesSuffix: 'v82',
      protocol: api.PROTOCOL_VERSION,
      roster: ROSTER,
      henchmen: HENCHMEN,
      map: MAP,
      spawn: SPAWN,
      target: TARGET,
      seed: FIXTURE_SEED,
      heartbeatMs: FIXTURE_HEARTBEAT_TIMEOUT_MS,
      ackMs: 90000,
    },
    maximumCheckpointBytes: api.MAX_CHECKPOINT_BYTES,
  })
  console.info(
    'NPC_AGENDA_PHASE_SESSION ' +
      JSON.stringify({
        mode: phaseMode,
        directory: handoff.directory,
        ordinal: handoff.teardowns,
        functionalPhaseOnly: true,
        monolithicAccepted: false,
      }),
  )
  const directory = await fs.mkdtemp(path.join(root, 'local-tmp/tests/source-npc-agenda-')),
    dataPath = handoff.dataPath,
    checkpointPath = handoff.checkpointPath,
    idleSave = handoff.idleSave,
    activeSave = handoff.activeSave,
    errors: string[] = [],
    originalError = console.error,
    sockets: import('socket.io-client').Socket[] = []
  let server: any = null,
    phase = 'census',
    phases = 0,
    commands = 0,
    teardowns = handoff.teardowns,
    walkingProbeActive = false,
    walkingProbeCore: { sampledAtMs: number; clockNative: number; inFlight: boolean } | null = null
  let connection: any = null,
    clients: any = null,
    idle: any = null,
    idlePin: any = null,
    frozen: any = null,
    activePin: any = null
  let departure: any[] = [],
    departureAgenda: any = null,
    beforeCallbacks = new Map<string, number>()
  let seen = new Map<string, { root7: boolean; walkWord: boolean; offset: boolean; crossed: boolean }>()
  if (handoff.input) {
    if (phaseMode === 'departure-producer') {
      idle = handoff.input.snapshots.idle
      idlePin = handoff.input.snapshots.idlePin
    } else {
      frozen = handoff.input.snapshots.frozen
      activePin = handoff.input.snapshots.activePin
      departure = handoff.input.snapshots.departure
      beforeCallbacks = new Map(handoff.input.snapshots.beforeCallbacks)
      seen = new Map(handoff.input.snapshots.seen)
    }
  }
  const began = performance.now(),
    immediate = () => new Promise<void>(resolve => setImmediate(resolve)),
    mark = (value: string) => {
      phase = value
      t.diagnostic('Source agenda ' + value)
      if (++phases <= 64)
        console.info('NPC_AGENDA_PHASE ' + JSON.stringify({ phase, elapsedMs: Math.round(performance.now() - began) }))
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
    view = () => {
      healthy()
      return server.getSnapshot()
    },
    owners = (id: string) => {
      const r = api.readAuthorityOriginalNpcScriptMovementRoot(server),
        o = api.resolveAuthorityOriginalNpcScriptMovementOwners(server, r, id)
      assert.ok(o)
      return o
    },
    agenda = () => {
      const value = json(api.snapshotAuthorityOriginalNpcAgenda(server))
      assert.deepEqual([value.version, value.profile], [1, 'source-critter-recurring-agenda-v1'])
      assert.equal(typeof value.contentIdentity, 'string')
      assert.equal(value.contentIdentity.length > 0, true)
      assert.equal(value.clockGameMs, server.scripts.clockMs)
      assert.deepEqual(value.actors.map((row: any) => row.id).sort(), ROSTER)
      for (const row of value.actors) {
        assert.equal(Number.isInteger(row.teleportMap) && row.teleportMap >= 0 && row.teleportMap <= 0xffffffff, true)
        const state = row.state
        assert.deepEqual([state.version, state.profile], [1, 'source-npc-event10-recurring-cold-v1'])
        assert.equal(
          Number.isSafeInteger(state.clockGameMs) && state.clockGameMs >= 0 && state.clockGameMs <= value.clockGameMs,
          true,
        )
        assert.equal(Number.isSafeInteger(state.callbacks) && state.callbacks >= 0, true)
        assert.equal(
          state.nextDueGameMs === null || (Number.isSafeInteger(state.nextDueGameMs) && state.nextDueGameMs >= 0),
          true,
        )
        assert.equal(typeof state.contentIdentity, 'string')
        assert.equal(typeof state.objectId, 'string')
        assert.equal(typeof state.sourceIdentity, 'string')
        assert.equal(
          row.permission === null ||
            (typeof row.permission.allowed === 'boolean' &&
              (row.permission.scriptId === null || typeof row.permission.scriptId === 'string')),
          true,
        )
      }
      return value
    },
    diagnostics = () => api.readAuthorityOriginalNpcAgendaDiagnostics(server),
    currentMap = () => {
      const row = Reflect.apply(nativeCurrentMap, server.liveReferences, []) as { mapId: string; nativeMapId: number }
      assert.equal(row.mapId, MAP)
      assert.equal(Number.isInteger(row.nativeMapId) && row.nativeMapId >= 0 && row.nativeMapId <= 0xffffffff, true)
      return row
    },
    group = () => json(server.sourceSpellWorld.npcMovementCheckpointSnapshot()),
    core = () => {
      const value = json(server.sourceSpellWorld.animationSchedulerSnapshot())
      if (walkingProbeActive)
        walkingProbeCore = {
          sampledAtMs: Math.round(performance.now() - began),
          clockNative: value.clockNative,
          inFlight: value.inFlight !== null,
        }
      return value
    },
    metadata = () => json(server.originalActorMetadata.snapshot()),
    flags = (id: string) => server.originalSocial.readFlags(id).npcFlags,
    delegated = () => {
      const scripts = server.scripts.snapshot()
      assert.equal(
        scripts.heartbeats.some((row: any) => ROSTER.includes(row.objectId)),
        false,
        'actual enrolled NPCs have no duplicate legacy jitter heartbeat',
      )
      for (const id of ROSTER)
        assert.equal(
          Object.hasOwn(scripts.aiPermissions, id),
          false,
          'actual native agenda permission is not duplicated into the legacy table',
        )
    },
    physical = () => {
      const movement = group()
      assert.deepEqual(movement.actors.map((row: any) => row.sourcePath).sort(), ROSTER)
      return ROSTER.map(id => {
        const o = owners(id),
          actor = o.options.actor,
          allocation = server.liveReferences.allocationFor(actor),
          m = movement.actors.find((row: any) => row.sourcePath === id).motion
        assert.equal(actor.sourcePath, id)
        assert.equal(actor.map === server.map, true)
        assert.equal(allocation?.actor === actor, true)
        assert.equal(allocation.row.active, true)
        const slot = api.readAuthorityOriginalNpcRunGoalSlot(o.queue, server.sourceSpellWorld, null)
        return {
          id,
          runtimeId: actor.id,
          key: allocation.row.key,
          incarnation: allocation.row.incarnation,
          handle: json(allocation.row.handle),
          location: [actor.base.location.x, actor.base.location.y],
          currentAid: m.currentAid,
          screenOffset: json(m.locomotion.screenOffset),
          mode: m.locomotion.mode,
          queue: json(api.inspectAuthorityOriginalNpcRunQueue(o.queue)),
          pump: json(api.readAuthorityOriginalNpcRunPumpCell(o.queue)),
          cell: slot.commonCell ? json(slot.commonCell) : null,
          teleportMap: actor.critter.teleportMap,
          npcFlags: flags(id),
        }
      })
    },
    image = () => ({
      scripts: hash(JSON.stringify(server.scripts.snapshot())),
      metadata: hash(JSON.stringify(metadata())),
      social: hash(JSON.stringify(server.originalSocial.snapshot())),
      ownership: hash(JSON.stringify(server.ownership.checkpointStates())),
      resources: hash(JSON.stringify(server.resources.snapshot())),
      agenda: agenda(),
      group: group(),
      core: core(),
      physical: physical(),
      rng: server.scripts.engine.snapshot().rng,
      clock: server.scripts.clockMs,
    }),
    checkpointImage = () => {
      const g = group(),
        c = core(),
        { physicalScratch, ...scheduler } = c
      return {
        group: { ...g, budget: { ...g.budget, ageMs: g.budget.ageMs === null ? null : 'initialized' } },
        core: { ...scheduler, physicalScratchSha256: hash(JSON.stringify(physicalScratch)) },
        agenda: agenda(),
        flags: ROSTER.map(id => ({
          id,
          npcFlags: flags(id),
          teleportMap: owners(id).options.actor.critter.teleportMap,
          projection: [...owners(id).options.actor.npc.flags],
        })),
        metadata: metadata(),
        rng: server.scripts.engine.snapshot().rng,
        clock: server.scripts.clockMs,
      }
    },
    faultIncludes = (error: unknown, wanted: Error) => {
      let nodes = 0
      const visit = (value: unknown, depth: number): boolean => {
        if (++nodes > 24 || depth > 5) return false
        if (value === wanted) return true
        if (value instanceof AggregateError) return value.errors.some((entry: unknown) => visit(entry, depth + 1))
        if (value instanceof Error) {
          const d = Object.getOwnPropertyDescriptor(value, 'cause')
          return !!d && Object.hasOwn(d, 'value') && visit(d.value, depth + 1)
        }
        return false
      }
      return visit(error, 0)
    },
    stop = async () => {
      const didStop = await (async () => {
        for (const s of sockets.splice(0)) {
          s.removeAllListeners()
          s.disconnect()
        }
        if (!server) return false
        await server.stop()
        assert.equal(server.timer, null)
        assert.equal(server.httpServer?.listening ?? false, false)
        assert.equal(server.world?.entityManager.entities.size ?? 0, 0)
        assert.equal(server.assetLoader.archives.length, 0)
        server = null
        return true
      })()
      if (!didStop) return
      collect('after-server-stop-before-job-boundary')
      await immediate()
      collect('after-server-stop-after-job-boundary')
      if (++teardowns === 2) {
        const heapUsed = process.memoryUsage().heapUsed,
          threshold = 128 * 1024 * 1024
        if (heapUsed > threshold) {
          console.info(
            'NPC_AGENDA_FIXTURE_RETAINED_HEAP ' +
              JSON.stringify({ phase, teardowns, heapUsed, threshold, nextBootAborted: true }),
          )
          throw Object.assign(
            new Error('Stopped Source fixture retains too much heap for another boot under the unchanged cap'),
            { code: 'SOURCE_FIXTURE_RETAINED_HEAP' },
          )
        }
      }
    }
  t.after(async () => {
    t.diagnostic('Source agenda last phase ' + phase)
    try {
      await stop()
      await originalCensus()
      assert.deepEqual(errors, [])
    } finally {
      console.error = originalError
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  const contentFacts = () => ({
    scriptContentIdentity: server.scripts.engine.snapshot().contentIdentity,
    agendaContentIdentity: agenda().contentIdentity,
  })
  const boot = async () => {
      server = api.createAuthorityServer({
        dataPath,
        mapId: MAP,
        tickMs: 1000,
        checkpointPath,
        scriptManifestPath: path.join(dataPath, 'scripts/arcanum/manifest.json'),
        pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
        npcMotion: { profile: 'source-critter-motion-v1' },
        npcRun: { profile: 'source-critter-scripted-movement-v1' },
        npcAgenda: { profile: 'source-critter-recurring-agenda-v1' },
      })
      const connection = await server.start()
      clearInterval(server.timer)
      server.timer = null
      // The default25s+20s heartbeat expires during this expensive synchronous fixture.
      // Change only this fresh server's timeout BEFORE any client handshake. This is
      // functional coverage, not default-transport or responsiveness acceptance.
      const transport = server.io.engine,
        originalPingTimeout = transport.opts.pingTimeout,
        originalPingInterval = transport.opts.pingInterval
      assert.deepEqual([transport.clientsCount, originalPingTimeout, originalPingInterval], [0, 20000, 25000])
      transport.opts.pingTimeout = FIXTURE_HEARTBEAT_TIMEOUT_MS
      assert.equal(transport.opts.pingTimeout, FIXTURE_HEARTBEAT_TIMEOUT_MS)
      assert.equal(transport.opts.pingInterval, originalPingInterval)
      console.info(
        'NPC_AGENDA_FIXTURE_TRANSPORT ' +
          JSON.stringify({
            phase,
            original: { pingTimeoutMs: originalPingTimeout, pingIntervalMs: originalPingInterval },
            fixture: { pingTimeoutMs: transport.opts.pingTimeout, pingIntervalMs: transport.opts.pingInterval },
            ackTimeoutMs: 90000,
            outerTimeoutMs: 610000,
            internalTestTimeoutMs: 1200000,
            defaultTransportAccepted: false,
          }),
      )
      healthy()
      assert.deepEqual([server.player.base.location.x, server.player.base.location.y], SPAWN)
      assert.equal(view().originalFloatingSpeech, undefined)
      assert.deepEqual(
        group()
          .actors.map((row: any) => row.sourcePath)
          .sort(),
        ROSTER,
      )
      assert.equal(server.scripts.engine.peekBinding(HUMAN + '#9').scriptId, 'arcanum:1041')
      for (const id of ROSTER) {
        assert.equal(server.scripts.engine.peekBinding(id + '#12').scriptId, 'arcanum:1043')
        assert.equal(server.scripts.engine.peekBinding(id + '#19').scriptId, 'arcanum:2774')
      }
      delegated()
      // Use the real Script candidate after startup and before the first explicit simulation.
      // Load still restores its saved RNG; live wall timing and the20s latency blocker remain.
      const seeded = server.scripts.engine.prepareDraft((draft: any) => {
        assert.equal(draft.randomProfile(), 'original-lcg15-v1')
        draft.seedOriginalRandom(FIXTURE_SEED)
      })
      seeded.commit()
      seeded.flushEffects()
      assert.deepEqual(seeded.publicationErrors, [])
      assert.equal(server.scripts.engine.snapshot().rng, FIXTURE_SEED)
      console.info(
        'NPC_AGENDA_FIXTURE_SEED ' + JSON.stringify({ phase, seed: FIXTURE_SEED, profile: 'original-lcg15-v1' }),
      )
      handoff.assertBoot(contentFacts())
      return connection
    },
    // This full-original-world functional witness permits90s ACKs for synchronous native work.
    // Production SDK limits stay unchanged; the20s responsiveness blocker is not accepted here.
    connect = async (connection: any, token: string) => {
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
        handshake: { pingInterval: unknown; pingTimeout: unknown } | null = null
      // Manager open follows the real Engine.IO handshake. Observe only the two
      // advertised cached scalars; assertions run after the awaited connection.
      socket.io.once('open', () => {
        const clientEngine = socket.io.engine as unknown as
          | { _pingInterval?: unknown; _pingTimeout?: unknown }
          | undefined
        handshake = { pingInterval: clientEngine?._pingInterval, pingTimeout: clientEngine?._pingTimeout }
      })
      const leaks: string[] = []
      socket.on('authority:snapshot', (value: any) => {
        latest = value
        const text = JSON.stringify(value)
        if (leaks.length < 4 && (text.includes('"conversationId"') || text.includes('"optionId"')))
          leaks.push('private conversation field')
      })
      await new Promise<void>((resolve, reject) => {
        socket.once('connect', resolve)
        socket.once('connect_error', reject)
        socket.connect()
      })
      assert.deepEqual(handshake, { pingInterval: 25000, pingTimeout: FIXTURE_HEARTBEAT_TIMEOUT_MS })
      const joined = await socket.timeout(90000).emitWithAck('authority:join', { version: api.PROTOCOL_VERSION })
      assert.equal(joined.ok, true)
      latest = joined.snapshot
      let id = joined.nextCommandId ?? 1
      return {
        latest: () => latest,
        leaks,
        command: async (type: string, fields: Record<string, unknown> = {}) => {
          const start = performance.now(),
            snapshot = view(),
            ack = await socket.timeout(90000).emitWithAck('authority:command', {
              version: api.PROTOCOL_VERSION,
              id: id++,
              actorId: '0',
              type,
              ...fields,
              ...(snapshot.travel ? { mapEpoch: snapshot.mapEpoch } : {}),
            })
          if (++commands <= 64)
            console.info(
              'NPC_AGENDA_COMMAND ' +
                JSON.stringify({
                  phase,
                  type,
                  ok: ack.ok === true,
                  code: ack.code ?? null,
                  durationMs: Math.round(performance.now() - start),
                }),
            )
          healthy()
          return ack
        },
      }
    },
    lanes = async (connection: any) => ({
      owner: await connect(connection, connection.ownerToken),
      observer: await connect(connection, connection.observerToken),
    }),
    command = async (lane: any, type: string, fields: Record<string, unknown> = {}) => {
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
      return ack
    },
    bad = async (lane: any, type: string, fields: Record<string, unknown>, code: string) => {
      const ack = await lane.command(type, fields)
      assert.deepEqual([ack.ok, ack.code], [false, code])
      return ack
    },
    option = (page: any, id: number) => {
      assert.deepEqual([page.kind, page.closed, page.targetId], ['conversation', false, HUMAN])
      assert.equal(typeof page.conversationId, 'string')
      assert.equal(dialogue.records.find((r: any) => r.id === id)?.kind, 'pc')
      const rows = page.options.filter((r: any) => r.id === String(id))
      assert.equal(rows.length, 1)
      assert.equal(typeof rows[0].text, 'string')
      assert.equal(rows[0].text.trim().length > 0, true)
      return rows[0].id
    },
    reply = (lane: any, page: any, id: number) =>
      command(lane, 'reply', {
        targetId: HUMAN,
        conversationId: page.result.conversationId,
        optionId: option(page.result, id),
        expectedRevision: view().revision,
      }),
    rewards = async (lane: any) => {
      const rows = (await command(lane, 'inventory')).result.items
      assert.equal(
        rows.filter((r: any) => r.type === 'Gold').reduce((n: number, r: any) => n + r.quantity, 0),
        600,
      )
      assert.equal(server.ownership.itemView(KEY).parent, '16086.json')
      assert.deepEqual(
        [
          server.progression.state.experiencePoints,
          server.progression.state.fatePoints,
          server.progression.state.unspentPoints,
        ],
        [800, 1, 4],
      )
      const s = server.scripts.engine.snapshot()
      assert.equal(s.shared.flags['arcanum:1015'], 1)
      assert.equal((s.attachments[HUMAN + '#9'].flags >>> 8) & 1, 1)
      assert.equal((s.attachments[HUMAN + '#9'].flags >>> 11) & 1, 1)
      assert.equal(server.originalCampaign.areaKnown('0', 1), true)
      assert.equal(server.originalCampaign.knowsRumor('0', 2186), true)
    },
    pump = async () => {
      await new Promise<void>(resolve => setTimeout(resolve, 6))
      const previous = server.scriptTickAt,
        before = server.scripts.clockMs,
        paused = server.paused,
        now = performance.now(),
        accepted = Math.min(250, Math.max(0, Math.round(now - previous)))
      assert.equal(now >= previous, true)
      server.advanceSimulation(now)
      healthy()
      assert.equal(server.scripts.clockMs - before, paused ? 0 : accepted * 8)
      assert.equal(core().clockNative <= server.scripts.clockMs, true)
      await immediate()
    }
  mark('original-census-and-private-copy')
  await originalCensus()
  collect('after-original-census')
  if (phaseMode === 'idle-producer') {
    await fs.cp(originalData, dataPath, {
      recursive: true,
      errorOnExist: true,
      force: false,
      mode: constants.COPYFILE_FICLONE,
    })
    const mapFile = MAP + '/Map.json'
    {
      const map = JSON.parse(await fs.readFile(path.join(dataPath, mapFile), 'utf8'))
      assert.deepEqual(map.startLocation, [84163, 90219])
      map.startLocation = SPAWN
      await fs.writeFile(path.join(dataPath, mapFile), JSON.stringify(map, null, 2) + '\n')
    }
  }
  const mapFile = MAP + '/Map.json'
  assert.deepEqual(await names(dataPath), report.files.map((row: any) => row.path).sort())
  for (const row of report.files)
    if (row.path !== mapFile)
      assert.deepEqual(await pin(path.join(dataPath, row.path)), { bytes: row.bytes, sha256: row.sha256 }, row.path)
  {
    const manifest = JSON.parse(await fs.readFile(path.join(dataPath, 'scripts/arcanum/manifest.json'), 'utf8'))
    assert.equal(manifest.scripts.length, 2399)
  }
  {
    const map = JSON.parse(await fs.readFile(path.join(dataPath, mapFile), 'utf8'))
    assert.deepEqual(map.startLocation, SPAWN, 'shared private Map must retain the one authored spawn override')
  }
  if (phaseMode === 'idle-producer') {
    mark('actual-source-bootstrap')
    connection = await boot()
    assert.equal(api.PROTOCOL_VERSION, 25)
    const beforeNative = physical()
    assert.equal(
      beforeNative.every(row => !row.queue.state.active && row.queue.state.process === null),
      true,
    )
    assert.equal(
      beforeNative.every(row => row.teleportMap === 0),
      true,
      'actual Source F3 starts0 before the first genuine callback',
    )
    assert.equal(
      agenda().actors.every((row: any) => row.teleportMap === 0),
      true,
    )
    assert.equal(
      beforeNative.every(row => row.npcFlags === 66),
      true,
    )
    assert.equal(
      Math.floor(server.calendar.snapshot().milliseconds / 3600000),
      15,
      'the actual1885/15 GameInit origin avoids the native6/21 throttle without any clock override',
    )
    assert.equal(diagnostics(), null, 'a real cold Source owner has no fabricated completed Host metrics')
    {
      let getters = 0
      const fake = new Proxy(
        {},
        {
          get() {
            getters++
            throw Error('unreached diagnostic Server getter')
          },
        },
      )
      assert.throws(() => api.readAuthorityOriginalNpcAgendaDiagnostics(fake), /private|class|member|brand/i)
      assert.equal(getters, 0, 'captured Server diagnostics do not consult a supplied public owner property')
    }
    mark('genuine-readonly-snapshot-does-not-expose-private-kernel-rows')
    ;(() => {
      const before = agenda(),
        descriptor = Object.getOwnPropertyDescriptor(Array.prototype, 'map')!,
        nativeMap = descriptor.value,
        nativeDescriptor = Object.getOwnPropertyDescriptor,
        nativeOwn = Object.hasOwn,
        nativePrototype = Object.getPrototypeOf,
        nativeArray = Array.isArray,
        nativeApply = Reflect.apply,
        nativeProxy = (require('node:util') as typeof import('node:util')).types.isProxy,
        kernelPrototype = api.OriginalNpcAgendaKernel.prototype
      let privateRows = 0,
        observed: any
      Object.defineProperty(Array.prototype, 'map', {
        ...descriptor,
        value: function (callback: unknown, thisArg: unknown) {
          if (nativeArray(this) && !nativeProxy(this)) {
            const length = nativeDescriptor(this, 'length')
            if (
              length &&
              nativeOwn(length, 'value') &&
              Number.isSafeInteger(length.value) &&
              length.value >= 0 &&
              length.value <= 65536
            )
              for (let i = 0; i < length.value; i++) {
                const entry = nativeDescriptor(this, String(i))
                if (
                  !entry ||
                  !nativeOwn(entry, 'value') ||
                  !entry.value ||
                  typeof entry.value !== 'object' ||
                  nativeProxy(entry.value)
                )
                  continue
                const kernel = nativeDescriptor(entry.value, 'kernel')
                if (
                  kernel &&
                  nativeOwn(kernel, 'value') &&
                  kernel.value &&
                  typeof kernel.value === 'object' &&
                  !nativeProxy(kernel.value) &&
                  nativePrototype(kernel.value) === kernelPrototype
                )
                  privateRows = Math.min(65535, privateRows + 1)
              }
          }
          return nativeApply(nativeMap, this, [callback, thisArg])
        },
      })
      try {
        observed = api.snapshotAuthorityOriginalNpcAgenda(server)
      } finally {
        Object.defineProperty(Array.prototype, 'map', descriptor)
      }
      assert.deepEqual(json(observed), before)
      assert.equal(
        privateRows,
        0,
        'a forwarding ambient map hook must never receive the private mutable Source timer rows or kernels',
      )
    })()
    const cold = agenda()
    assert.equal(
      cold.actors.every(
        (row: any) => row.state.callbacks === 0 && row.state.nextDueGameMs !== null && row.permission === null,
      ),
      true,
      'cold enrollment schedules event10 without replaying FirstHeartbeat',
    )
    // These two failed preparations use the naturally due actual Source row.
    // Poison only actual private DATA from a real allocationRevision provider;
    // the real loader-document WeakMap provider would repair it inside a body.
    const probeNativeOpening = (due: any) => {
      const actual = owners(due.id).options.actor,
        manager = server.world.entityManager,
        inventory = server.ownership.inventoryOwnerView(due.id),
        entry = inventory.entries[0],
        item = server.ownership.items.get(entry.id).entity,
        apply = Reflect.apply,
        descriptor = Object.getOwnPropertyDescriptor,
        define = Object.defineProperty,
        own = Object.hasOwn,
        proxy = (require('node:util') as typeof import('node:util')).types.isProxy,
        target = (value: object) => api.Prototype.componentStructureTarget(value) ?? value,
        flagTarget = target(actual.critter.flags),
        setDescriptor = descriptor(flagTarget, '_set')!,
        set = setDescriptor.value,
        weightTarget = target(item.item),
        weightDescriptor = descriptor(weightTarget, 'weight'),
        weightValue = item.item.weight,
        setHas = Set.prototype.has,
        setAdd = Set.prototype.add,
        setDelete = Set.prototype.delete,
        revisionDescriptor = descriptor(server.liveReferences, 'allocationRevision'),
        revision = server.liveReferences.allocationRevision,
        weakGetDescriptor = descriptor(WeakMap.prototype, 'get')!,
        weakGet = weakGetDescriptor.value,
        document = manager.sourceDocumentIdentity,
        hasFailure = (error: unknown, kind: string) => {
          let visited = 0
          const visit = (value: unknown, depth: number): boolean => {
            if (++visited > 32 || depth > 5 || !value || typeof value !== 'object' || proxy(value)) return false
            const field = (key: PropertyKey) => {
                const d = descriptor(value, key)
                return d && own(d, 'value') ? d.value : undefined
              },
              message = field('message'),
              code = field('code'),
              name = field('name'),
              source = field('source'),
              suffix = ' (arcanum:2774:5 returnAndRunDefault)'
            // Source18 records this exact real retail wrapper. Engine diagnostic980
            // keeps its source/message while normalizing a plain Host Error code.
            if (
              code === 'SCRIPT_FAILED' &&
              name === 'ScriptError' &&
              source &&
              typeof source === 'object' &&
              !proxy(source) &&
              typeof message === 'string' &&
              message.endsWith(suffix)
            ) {
              const sourceField = (key: PropertyKey) => {
                const d = descriptor(source, key)
                return d && own(d, 'value') ? d.value : undefined
              }
              if (
                sourceField('scriptId') === 'arcanum:2774' &&
                sourceField('line') === 5 &&
                sourceField('operation') === 'returnAndRunDefault'
              ) {
                const bare = message.slice(0, -suffix.length)
                if (kind === 'flag' && bare === 'Original Source NPC agenda host: reached native flag word changed')
                  return true
                if (
                  kind === 'weight' &&
                  (bare === 'Item content changed' ||
                    bare === 'Source equipment weight requires unchanged authenticated zero-adjustment metadata' ||
                    bare.startsWith('Original NPC motion inputs: captured source DATA edge changed: weight '))
                )
                  return true
              }
            }
            const cause = field('cause')
            if (cause && visit(cause, depth + 1)) return true
            const errors = field('errors')
            if (Array.isArray(errors) && !proxy(errors))
              for (let i = 0; i < errors.length && visited < 32; i++) if (visit(errors[i], depth + 1)) return true
            return false
          }
          return visit(error, 0)
        }
      // Log only bounded own DATA; never inspect stack, invoke an accessor, walk
      // an unknown iterator, coerce an object, or turn a wrapper into acceptance.
      const failureData = (root: unknown) => {
        let nodes = 0
        const seen: object[] = [],
          array = Array.isArray,
          slice = String.prototype.slice,
          keys = ['name', 'message', 'code', 'scriptId', 'line', 'operation']
        const visit = (value: unknown, depth: number): unknown => {
          if (++nodes > 32 || depth > 5) return { kind: 'bounded' }
          if (value === null || typeof value === 'boolean' || typeof value === 'number') return value
          if (typeof value === 'string')
            return { kind: 'string', value: apply(slice, value, [0, 4096]), length: value.length }
          if (typeof value !== 'object') return { kind: typeof value }
          if (proxy(value)) return { kind: 'proxy-refused' }
          for (let i = 0; i < seen.length; i++) if (seen[i] === value) return { kind: 'cycle' }
          seen[seen.length] = value
          const result: any = { kind: 'object' },
            data = (key: string) => {
              const d = descriptor(value, key)
              return d
                ? own(d, 'value')
                  ? { kind: 'data', value: d.value }
                  : { kind: 'accessor-refused' }
                : { kind: 'absent' }
            }
          for (let i = 0; i < keys.length; i++) {
            const key = keys[i]!,
              d = data(key)
            result[key] = d.kind === 'data' ? visit(d.value, depth + 1) : { kind: d.kind }
          }
          for (let i = 0; i < 2; i++) {
            const key = i === 0 ? 'source' : 'cause',
              d = data(key)
            result[key] = d.kind === 'data' ? visit(d.value, depth + 1) : { kind: d.kind }
          }
          const errors = data('errors')
          if (
            errors.kind === 'data' &&
            errors.value &&
            typeof errors.value === 'object' &&
            !proxy(errors.value) &&
            array(errors.value)
          ) {
            const length = descriptor(errors.value, 'length'),
              count =
                length && own(length, 'value') && typeof length.value === 'number' && length.value >= 0
                  ? length.value
                  : 0,
              children: unknown[] = []
            for (let i = 0; i < count && i < 16 && nodes < 32; i++) {
              const d = descriptor(errors.value, '' + i)
              children[children.length] =
                d && own(d, 'value') ? visit(d.value, depth + 1) : { kind: d ? 'accessor-refused' : 'absent' }
            }
            result.errors = { kind: 'data-array', length: count, children, omitted: count - children.length }
          } else result.errors = errors.kind === 'data' ? visit(errors.value, depth + 1) : { kind: errors.kind }
          return result
        }
        return {
          tree: visit(root, 0),
          nodes,
          limits: { nodes: 32, depth: 5, errorsPerNode: 16, stringChars: 4096 },
          stackRead: false,
        }
      }
      assert.equal(entry.slot, 0)
      assert.equal(item.item.parent, due.id)
      assert.equal(own(setDescriptor, 'value') && set instanceof Set, true)
      assert.equal(apply(setHas, set, ['Sleeping']), false)
      assert.equal(
        (weightDescriptor === undefined || (own(weightDescriptor, 'value') && weightDescriptor.writable === true)) &&
          Number.isInteger(weightValue) &&
          weightValue >= 0 &&
          weightValue < 0x7fffffff,
        true,
      )
      for (const kind of ['flag', 'weight']) {
        const before = image()
        let mutations = 0,
          repairs = 0,
          control = false,
          injected: any = null,
          failure: unknown
        const restore = () => {
            if (kind === 'flag') apply(setDelete, set, ['Sleeping'])
            else if (weightDescriptor) define(weightTarget, 'weight', weightDescriptor)
            else Reflect.deleteProperty(weightTarget, 'weight')
          },
          mutate = () => {
            if (kind === 'flag') apply(setAdd, set, ['Sleeping'])
            else
              define(weightTarget, 'weight', {
                configurable: true,
                writable: true,
                enumerable: true,
                ...weightDescriptor,
                value: weightValue + 1,
              })
            mutations++
          }
        define(WeakMap.prototype, 'get', {
          ...weakGetDescriptor,
          value: function (this: WeakMap<object, unknown>, key: object) {
            const value = apply(weakGet, this, [key])
            if (mutations > repairs && key === actual && value && typeof value === 'object' && !proxy(value)) {
              const identity = descriptor(value, 'identity'),
                allocation = descriptor(value, 'allocation'),
                view = diagnostics()
              if (
                identity &&
                own(identity, 'value') &&
                allocation &&
                own(allocation, 'value') &&
                (control || (view && view.closed === false && view.checking === null))
              ) {
                repairs++
                restore()
              }
            }
            return value
          },
        })
        try {
          // Positive control: this exact original loader provider can really repair
          // the same actual field, without changing source identity or authority.
          control = true
          mutate()
          const identity = apply(document, manager, [actual])
          control = false
          assert.equal(typeof identity, 'string')
          assert.equal(mutations, 1)
          assert.equal(repairs, 1)
          restore()
          mutations = repairs = 0
          define(server.liveReferences, 'allocationRevision', {
            configurable: true,
            writable: true,
            value: function (this: unknown, ...args: any[]) {
              const value = apply(revision, this, args),
                view = diagnostics()
              if (
                mutations === 0 &&
                view &&
                view.nativeAdmitted === true &&
                view.closed === false &&
                view.operation === 'context' &&
                view.checking === 'closing' &&
                view.proofStage === 'route' &&
                view.passivePhysical === true &&
                view.flagWords > 0
              ) {
                injected = view
                mutate()
              }
              return value
            },
          })
          try {
            const unexpected = api.prepareAuthorityOriginalNpcAgendaDueCallback(server, due.id)
            if (unexpected) unexpected.rollback()
          } catch (error) {
            failure = error
          }
        } finally {
          control = false
          restore()
          if (revisionDescriptor) define(server.liveReferences, 'allocationRevision', revisionDescriptor)
          else Reflect.deleteProperty(server.liveReferences, 'allocationRevision')
          define(WeakMap.prototype, 'get', weakGetDescriptor)
        }
        assert.equal(mutations, 1, kind + ' mutation reached the exact closing Static provider')
        assert.ok(injected)
        assert.equal(
          repairs,
          0,
          kind + ' opening proof refuses before the real body-only loader document provider can repair it',
        )
        console.info(
          'NPC_AGENDA_NATIVE_FAILURE_DATA ' +
            JSON.stringify({
              kind,
              mutations,
              repairs,
              failure: failureData(failure),
              diagnosticOnly: true,
              functionalAcceptance: false,
            }),
        )
        assert.equal(hasFailure(failure, kind), true, kind + ' failure retains its exact defining invariant')
        const closed = diagnostics()
        assert.equal(Object.isFrozen(closed), true)
        assert.equal(closed.nativeAdmitted, true)
        assert.equal(closed.closed, true)
        assert.equal(closed.poisoned, true)
        assert.equal(closed.operation, null)
        assert.equal(closed.checking, null)
        assert.equal(closed.passivePhysical, false)
        assert.deepEqual(diagnostics(), closed, 'closed failed Host does not reuse a continuation after the fault')
        healthy()
        assert.deepEqual(image(), before, kind + ' preparation failure releases all timer/Script/physical candidates')
        console.info(
          'NPC_AGENDA_NATIVE_OPENING_DIAGNOSTIC ' +
            JSON.stringify({
              kind,
              injected,
              closed,
              mutations,
              repairs,
              diagnosticOnly: true,
              functionalAcceptance: false,
            }),
        )
      }
    }
    mark('naturally-due-callback-late-fault-undo-retry')
    await (async () => {
      const descriptor = Object.getOwnPropertyDescriptor(server, 'advanceNpcAgenda'),
        advance = server.advanceNpcAgenda
      assert.equal(typeof advance, 'function')
      let checked = false,
        applies = 0
      Object.defineProperty(server, 'advanceNpcAgenda', {
        configurable: true,
        writable: true,
        value: function (...args: any[]) {
          let retried = false
          if (!checked) {
            const schedule = agenda(),
              due = schedule.actors
                .map((row: any, index: number) => ({ row, index }))
                .filter(
                  (value: any) =>
                    value.row.state.nextDueGameMs !== null && value.row.state.nextDueGameMs <= schedule.clockGameMs,
                )
                .sort(
                  (a: any, b: any) => a.row.state.nextDueGameMs - b.row.state.nextDueGameMs || a.index - b.index,
                )[0]?.row
            if (due) {
              checked = true
              probeNativeOpening(due)
              const before = image(),
                host = server.scripts.engine.host,
                prior = Object.getOwnPropertyDescriptor(host, 'prepareFinalizedWorld'),
                prepare = host.prepareFinalizedWorld,
                fault = new Error('owned actual Source agenda late callback apply fault')
              Object.defineProperty(host, 'prepareFinalizedWorld', {
                configurable: true,
                writable: true,
                value: function (...fields: any[]) {
                  const real = Reflect.apply(prepare, this, fields) as {
                    preflightApply(): void
                    apply(): void
                    preflightRollback(): void
                    rollback(): void
                    publish(): void
                    discard(): void
                  } | null
                  assert.ok(real, 'the real ordinary callback must have its actual common transaction')
                  return {
                    rollbackBarrier: true,
                    preflightApply() {
                      real.preflightApply()
                    },
                    apply() {
                      real.apply()
                      applies++
                      throw fault
                    },
                    preflightRollback() {
                      real.preflightRollback()
                    },
                    rollback() {
                      real.rollback()
                    },
                    publish() {
                      real.publish()
                    },
                    discard() {
                      real.discard()
                    },
                  }
                },
              })
              try {
                const tx = api.prepareAuthorityOriginalNpcAgendaDueCallback(server, due.id)
                assert.ok(tx)
                assert.throws(
                  () => tx.commit(),
                  (error: unknown) => faultIncludes(error, fault),
                )
              } finally {
                if (prior) Object.defineProperty(host, 'prepareFinalizedWorld', prior)
                else Reflect.deleteProperty(host, 'prepareFinalizedWorld')
              }
              healthy()
              assert.equal(applies, 1)
              assert.deepEqual(
                image(),
                before,
                'late actual callback failure restores Script, flags, gear, deadline, native ownership and physical state',
              )
              const retry = api.prepareAuthorityOriginalNpcAgendaDueCallback(server, due.id)
              assert.ok(retry)
              retry.commit()
              retry.flushEffects()
              assert.deepEqual(retry.publicationErrors, [])
              healthy()
              const after = agenda().actors.find((row: any) => row.id === due.id)
              assert.equal(after.state.callbacks, due.state.callbacks + 1)
              assert.equal(after.state.nextDueGameMs > server.scripts.clockMs, true)
              assert.deepEqual(after.permission, { scriptId: 'arcanum:2774', allowed: true })
              assert.equal(after.teleportMap, currentMap().nativeMapId)
              assert.equal(
                owners(due.id).options.actor.critter.teleportMap,
                after.teleportMap,
                'the real lazy F3 writer publishes the actual current native map word',
              )
              assert.equal(
                flags(due.id),
                514,
                'real C0 maintenance preserves WaypointsDay2, then the native at-goal callback adds bed200',
              )
              const native = diagnostics()
              assert.equal(Object.isFrozen(native), true)
              assert.equal(
                native.nativeAdmitted,
                true,
                'the actual Source Service joins its exact real row kernel to the native Host',
              )
              assert.equal(native.closed, true)
              assert.equal(native.poisoned, false)
              assert.equal(
                native.fullOpenings > 0 && native.reusedOpenings > 0 && native.successfulClosings > 0,
                true,
                'the genuine callback performs both full and adjacent physical openings',
              )
              assert.equal(native.operation, null)
              assert.equal(native.checking, null)
              assert.equal(native.passivePhysical, false)
              assert.equal(
                Object.values(native).every(
                  value => value === null || ['string', 'boolean', 'number'].includes(typeof value),
                ),
                true,
                'diagnostics expose only scalar data, never an owner or callback',
              )
              assert.equal(
                native.pairingShared > 0,
                true,
                'the successful actual retail guard reaches its own genuine Static pairing corridor',
              )
              assert.equal(
                ['pairingShared', 'pairingFallback', 'pairingFaults'].every(
                  key => Number.isSafeInteger(native[key]) && native[key] >= 0,
                ),
                true,
                'pairing counters are bounded per-guard Static-owner deltas, including nested uses',
              )
              if (process.env.OPENARCANUM_SOURCE_NPC_TIMING === '1') {
                assert.equal(native.timingEnabled, true)
                assert.equal(native.timingClockFailures, 0)
                assert.equal(native.timingSaturated, false)
                let total = 0
                for (const kind of ['Current', 'Content', 'Input', 'Route', 'Flags', 'Physical', 'Body', 'Other']) {
                  const micros = native['timing' + kind + 'Micros'],
                    calls = native['timing' + kind + 'Calls']
                  assert.equal(
                    Number.isSafeInteger(micros) && micros >= 0 && Number.isSafeInteger(calls) && calls > 0,
                    true,
                    'real preparation timing remains bounded scalar counts',
                  )
                  total += micros
                }
                assert.equal(
                  total,
                  native.timingMicros,
                  'exclusive Host preparation buckets sum once without nested overlap',
                )
              }
              console.info('NPC_AGENDA_NATIVE_SUCCESS_DIAGNOSTIC ' + JSON.stringify(native))
              retried = true
            }
          }
          const result = Reflect.apply(advance, this, args)
          return retried || result
        },
      })
      try {
        for (let step = 0; step < 256 && !checked; step++) await pump()
        assert.equal(checked, true, 'a real accepted clock reaches the first recurring deadline')
      } finally {
        if (descriptor) Object.defineProperty(server, 'advanceNpcAgenda', descriptor)
        else Reflect.deleteProperty(server, 'advanceNpcAgenda')
      }
    })()
    // No wrappers remain on the positive producer. Initial Source standpoints
    // are the actual initial poses, so this is an honest idle checkpoint.
    for (let step = 0; step < 256 && !agenda().actors.every((row: any) => row.state.callbacks > 0); step++) await pump()
    assert.equal(
      agenda().actors.every((row: any) => row.state.callbacks > 0),
      true,
    )
    delegated()
    for (const row of agenda().actors) {
      assert.equal(row.teleportMap, currentMap().nativeMapId)
      assert.equal(owners(row.id).options.actor.critter.teleportMap, row.teleportMap)
    }
    assert.equal(
      ROSTER.every(id => flags(id) === 514),
      true,
      'all real initial standpoints equal their actor poses, so native at-goal processing sets bed200 only after C0 maintenance',
    )
    assert.equal(
      physical().every(
        row =>
          !row.queue.state.active &&
          row.queue.state.process === null &&
          row.mode === null &&
          row.screenOffset.every((n: number) => n === 0),
      ),
      true,
    )
    clients = await lanes(connection)
    mark('idle-public-save-and-retained-load')
    await command(clients.owner, 'pause')
    idle = checkpointImage()
    await command(clients.owner, 'save')
    await fs.copyFile(checkpointPath, idleSave, constants.COPYFILE_EXCL | constants.COPYFILE_FICLONE)
    idlePin = await pin(idleSave, api.MAX_CHECKPOINT_BYTES)
    {
      let document: any = JSON.parse(await fs.readFile(idleSave, 'utf8'))
      assert.equal(document.version, 71)
      assert.match(document.rulesVersion, /v102$/)
      assert.deepEqual(document.originalNpcAgenda, idle.agenda)
      assert.deepEqual(
        document.originalSocial.flags
          .filter((row: any) => ROSTER.includes(row.id))
          .map((row: any) => [row.id, row.npcFlags])
          .sort(),
        idle.flags.map((row: any) => [row.id, row.npcFlags]).sort(),
      )
      document = null
    }
    await command(clients.owner, 'load')
    assert.deepEqual(checkpointImage(), idle)
    assert.deepEqual(await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES), idlePin)
    const stoppedFacts = contentFacts()
    mark('fresh-idle-public-load')
    clients = null
    await stop()
    await handoff.publish('idle', { idle, idlePin }, teardowns, stoppedFacts)
    handoff.complete()
    return
  }
  if (phaseMode === 'departure-producer') {
    mark('fresh-idle-public-load')
    connection = await boot()
    clients = await lanes(connection)
    assert.equal(
      agenda().actors.every((row: any) => row.state.callbacks === 0),
      true,
    )
    await command(clients.owner, 'pause')
    await command(clients.owner, 'load')
    assert.deepEqual(checkpointImage(), idle)
    assert.deepEqual(await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES), idlePin)
    await command(clients.owner, 'resume')
    // Conversation interception holds the actual ScriptHost and its Server-bound
    // queuedMovement closure. End that async job before retaining walk checkpoints
    // or stopping this world; keep only the scalar assertions/proofs below.
    await (async () => {
      mark('natural-first-meeting')
      await bad(clients.observer, 'talk', { targetId: HUMAN }, 'FORBIDDEN')
      const greeting = await command(clients.owner, 'talk', { targetId: HUMAN }),
        introduced = await reply(clients.owner, greeting, 2)
      assert.equal(introduced.result.nodeId, '16')
      assert.equal((await reply(clients.owner, introduced, 21)).result.closed, true)
      mark('natural-persuasion-rewards')
      const purchase = await command(clients.owner, 'buy-skill', {
          skillId: 'persuasion',
          expectedRevision: view().revision,
        }),
        skill = purchase.result.character.skills.rows.find((row: any) => row.id === 'persuasion')
      assert.deepEqual([skill.points, skill.value, purchase.result.character.unspentPoints], [1, 4, 4])
      let page = await command(clients.owner, 'talk', { targetId: HUMAN })
      page = await reply(clients.owner, page, 3)
      page = await reply(clients.owner, page, 28)
      for (const id of [90, 152, 157, 164, 171, 176, 181, 189, 193, 200, 206, 212, 217, 223])
        page = await reply(clients.owner, page, id)
      assert.equal(page.result.nodeId, '228')
      await rewards(clients.owner)
      mark('natural229-metadata-only-for-henchmen')
      {
        const before = physical(),
          host = server.scripts.engine.host,
          descriptor = Object.getOwnPropertyDescriptor(host, 'queuedMovement')!,
          actual = host.queuedMovement,
          requests: { targetId: string | null; first: number; second: number }[] = []
        Object.defineProperty(host, 'queuedMovement', {
          ...descriptor,
          value: Object.freeze({
            runTo(targetId: string | null, first: number, second: number, draft: any) {
              assert.equal(requests.length < 128, true)
              requests.push({ targetId, first, second })
              return Reflect.apply(actual.runTo, actual, [targetId, first, second, draft])
            },
          }),
        })
        try {
          assert.equal((await reply(clients.owner, page, 229)).result.closed, true)
        } finally {
          Object.defineProperty(host, 'queuedMovement', descriptor)
        }
        assert.equal(requests.length > 1, true)
        for (const row of requests) assert.deepEqual(row, { targetId: HUMAN, first: 90081, second: 84168 })
        for (const row of metadata().standpoints) {
          assert.deepEqual(row.day, TARGET)
          assert.deepEqual(row.night, TARGET)
        }
        const after = physical()
        for (const row of before) {
          const live = after.find(value => value.id === row.id)!
          assert.deepEqual(
            [
              live.runtimeId,
              live.key,
              live.incarnation,
              live.handle,
              live.location,
              live.currentAid,
              live.screenOffset,
            ],
            [row.runtimeId, row.key, row.incarnation, row.handle, row.location, row.currentAid, row.screenOffset],
          )
        }
        for (const id of HENCHMEN) {
          const row = after.find(value => value.id === id)!
          assert.equal(row.queue.state.active, false)
          assert.equal(row.queue.state.process, null)
          assert.equal(
            row.npcFlags,
            514,
            'standpoint metadata alone does not pre-clear the henchman bed bit; the later ordinary away callback owns that transition',
          )
        }
      }
    })()
    mark('ordinary2774-to-two-native-walkers')
    departure = physical()
    departureAgenda = agenda()
    beforeCallbacks = new Map<string, number>(departureAgenda.actors.map((row: any) => [row.id, row.state.callbacks]))
    seen = new Map<string, { root7: boolean; walkWord: boolean; offset: boolean; crossed: boolean }>(
      HENCHMEN.map(id => [id, { root7: false, walkWord: false, offset: false, crossed: false }]),
    )
  }
  // Shared B/C observer keeps the original pre-walk baselines across public Load.
  // DIAGNOSTIC ONLY: at most the first four normal walking pumps. Retain
  // scalars from reads the test already performs; never add a world snapshot.
  let walkingProbeSequence = 0,
    walkingProbeActors: any[] = [],
    walkingProbeActorsAtMs = 0
  const rememberWalkingProbe = (rows: any[], schedule: any) => {
    walkingProbeActorsAtMs = Math.round(performance.now() - began)
    walkingProbeActors = rows.map(row => {
      const q = row.queue.state,
        p = q.process,
        start = departure.find(value => value.id === row.id)!,
        callback = schedule.actors.find((value: any) => value.id === row.id)
      return {
        id: row.id,
        callbacks: callback.state.callbacks,
        root: q.frames[0]?.goal ?? null,
        top: q.frames[q.frames.length - 1]?.goal ?? null,
        active: q.active,
        flags: q.flags,
        currentState: q.currentState,
        process:
          p === null
            ? null
            : { phase: p.phase, callbacks: p.callbacks, animationMs: p.animationMs, yielding: p.yielding },
        mode: row.mode,
        currentAid: row.currentAid,
        npcFlags: row.npcFlags,
        offset: [row.screenOffset[0], row.screenOffset[1]],
        tile: [row.location[0], row.location[1]],
        tileDelta: [row.location[0] - start.location[0], row.location[1] - start.location[1]],
        path: { index: q.path.index, count: q.path.count },
      }
    })
  }
  const emitWalkingProbe = (step: number, stage: string) => {
    if (step < 4)
      console.info(
        'NPC_AGENDA_WALK_DIAGNOSTIC ' +
          JSON.stringify({
            phase,
            sequence: ++walkingProbeSequence,
            step,
            stage,
            elapsedMs: Math.round(performance.now() - began),
            actorsSampledAtMs: walkingProbeActorsAtMs,
            actors: walkingProbeActors,
            core: walkingProbeCore,
            lastPreparedHost: diagnostics(),
            timingScope: 'last-Host-preparation-exclusive-micros-not-whole-pump-or-commit',
            diagnosticOnly: true,
            functionalAcceptance: false,
          }),
      )
  }
  if (phaseMode === 'departure-producer') rememberWalkingProbe(departure, departureAgenda)
  const observeWalking = () => {
      const rows = physical(),
        schedule = agenda()
      for (const id of HENCHMEN) {
        const row = rows.find(value => value.id === id)!,
          start = departure.find(value => value.id === id)!,
          proof = seen.get(id)!,
          q = row.queue.state,
          callback = schedule.actors.find((value: any) => value.id === id)
        if (q.active && q.frames[0]?.goal === 7) {
          proof.root7 = true
          assert.equal(
            callback.state.callbacks > beforeCallbacks.get(id)!,
            true,
            'each henchman root7 follows its own ordinary callback',
          )
          assert.deepEqual(callback.permission, { scriptId: 'arcanum:2774', allowed: true })
          assert.deepEqual(q.frames[0].target, { low: TARGET[1], high: TARGET[0] })
          assert.equal(q.frames[0].opaque7, 1)
          assert.equal(q.flags & 1, 1)
          assert.equal(q.flags & 0x40, 0, 'a new native Walk root does not invent Run40')
        }
        if (row.mode === 'walk' && ((row.currentAid >>> 6) & 31) === 1) proof.walkWord = true
        if (row.screenOffset.some((n: number) => n !== 0)) proof.offset = true
        if (row.location[0] !== start.location[0] || row.location[1] !== start.location[1]) proof.crossed = true
        if (
          callback.state.callbacks > beforeCallbacks.get(id)! &&
          Math.max(Math.abs(row.location[0] - TARGET[0]), Math.abs(row.location[1] - TARGET[1])) > 1
        )
          assert.equal(row.npcFlags & 0x200, 0, 'fresh away callback clears chronological bed200')
      }
      if (walkingProbeActive) rememberWalkingProbe(rows, schedule)
      return rows
    },
    allWalking = () => [...seen.values()].every(value => value.root7 && value.walkWord && value.offset && value.crossed)
  if (phaseMode === 'departure-producer') {
    let active = false
    for (let step = 0; step < 512; step++) {
      walkingProbeActive = step < 4
      emitWalkingProbe(step, 'before-pump')
      await pump()
      emitWalkingProbe(step, 'after-pump-before-observe')
      const rows = observeWalking()
      emitWalkingProbe(step, 'after-observe')
      if (
        allWalking() &&
        HENCHMEN.every(id => {
          const row = rows.find(value => value.id === id)!
          return (
            row.queue.state.active &&
            row.queue.state.process === null &&
            row.mode === 'walk' &&
            row.screenOffset.some((n: number) => n !== 0)
          )
        }) &&
        core().inFlight === null
      ) {
        active = true
        break
      }
      if (step && step % 32 === 0) mark('ordinary-walk-pump-' + step)
    }
    walkingProbeActive = false
    assert.equal(
      allWalking(),
      true,
      'both real henchmen acquire goal7 and make genuine Walk ART/private-offset/tile progress',
    )
    assert.equal(active, true, 'an actual quiescent common boundary retains both nonzero walking continuations')
    delegated()
    mark('walking-prefix-assertions-passed-before-reconnect')
    // Long synchronous native work can expire a socket's ordinary ping deadline.
    // Reconnect through normal SDK auth; the functional-only ACK deadline above still applies.
    for (const socket of sockets.splice(0)) {
      socket.removeAllListeners()
      socket.disconnect()
    }
    clients = null
    clients = await lanes(connection)
    mark('active-public-pause-save')
    await command(clients.owner, 'pause')
    frozen = checkpointImage()
    await pump()
    assert.deepEqual(checkpointImage(), frozen)
    await command(clients.owner, 'save')
    await fs.copyFile(checkpointPath, activeSave, constants.COPYFILE_EXCL | constants.COPYFILE_FICLONE)
    activePin = await pin(activeSave, api.MAX_CHECKPOINT_BYTES)
    {
      let document: any = JSON.parse(await fs.readFile(activeSave, 'utf8'))
      assert.equal(document.version, 71)
      assert.match(document.rulesVersion, /v102$/)
      assert.deepEqual(document.originalNpcAgenda, frozen.agenda)
      assert.equal(
        document.originalNpcMovement.actors
          .filter((row: any) => HENCHMEN.includes(row.sourcePath))
          .every(
            (row: any) =>
              row.run.state.active &&
              row.run.state.frames[0].goal === 7 &&
              row.motion.locomotion.screenOffset.some((n: number) => n !== 0),
          ),
        true,
      )
      document = null
    }
    mark('retained-active-public-load')
    {
      const keys = HENCHMEN.map(
        id => api.readAuthorityOriginalNpcRunGoalSlot(owners(id).queue, server.sourceSpellWorld, null).commonCell.key,
      )
      await command(clients.owner, 'load')
      assert.deepEqual(checkpointImage(), frozen)
      assert.equal(
        HENCHMEN.every(
          (id, index) =>
            api.readAuthorityOriginalNpcRunGoalSlot(owners(id).queue, server.sourceSpellWorld, null).commonCell.key !==
            keys[index],
        ),
        true,
        'real active restore remints each private common runtime key',
      )
    }
    assert.deepEqual(await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES), activePin)
    const stoppedFacts = contentFacts()
    mark('fresh-active-public-load')
    clients = null
    await stop()
    await handoff.publish(
      'active',
      {
        frozen,
        activePin,
        seen: [...seen],
        departure: departure.map(row => ({ id: row.id, location: [row.location[0], row.location[1]] })),
        beforeCallbacks: [...beforeCallbacks],
      },
      teardowns,
      stoppedFacts,
    )
    handoff.complete()
    return
  }
  mark('fresh-active-public-load')
  connection = await boot()
  clients = await lanes(connection)
  assert.equal(
    agenda().actors.every((row: any) => row.state.callbacks === 0),
    true,
  )
  await command(clients.owner, 'pause')
  await command(clients.owner, 'load')
  assert.deepEqual(checkpointImage(), frozen)
  assert.deepEqual(await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES), activePin)
  for (const id of ROSTER) {
    assert.equal(server.scripts.engine.peekBinding(id + '#19').scriptId, 'arcanum:2774')
    assert.equal(server.scripts.canRunAi(id), true)
  }
  await rewards(clients.owner)
  delegated()
  mark('restored-normal-walking-continuation')
  await command(clients.owner, 'resume')
  {
    const before = physical()
    let moved = false
    for (let step = 0; step < 32 && !moved; step++) {
      await pump()
      const rows = observeWalking()
      moved = HENCHMEN.some(id => {
        const a = before.find(value => value.id === id)!,
          b = rows.find(value => value.id === id)!
        return (
          JSON.stringify([a.location, a.currentAid, a.screenOffset]) !==
          JSON.stringify([b.location, b.currentAid, b.screenOffset])
        )
      })
    }
    assert.equal(
      moved,
      true,
      'fresh active Load continues a genuine native walking frame without replaying dialogue229',
    )
  }
  mark('distinct-original2774-attachment-removal')
  {
    const removalAgenda = agenda(),
      counts = new Map<string, number>(removalAgenda.actors.map((row: any) => [row.id, row.state.callbacks])),
      beforeBindings = new Map<string, any>(ROSTER.map(id => [id, json(server.scripts.engine.peekBinding(id + '#19'))]))
    const removalState = (schedule: any, bindings: ReadonlyMap<string, any>) => ({
      clockGameMs: schedule.clockGameMs,
      actors: ROSTER.map(id => {
        const row = schedule.actors.find((value: any) => value.id === id),
          binding = bindings.get(id)
        return {
          id,
          scriptId: binding?.scriptId ?? null,
          callbacks: row.state.callbacks,
          nextDueGameMs: row.state.nextDueGameMs,
        }
      }),
    })
    let removalProbe = removalState(removalAgenda, beforeBindings)
    // DIAGNOSTIC ONLY: copied scalar rows, no world graphs or pending-draft reads.
    const emitRemovalProbe = (stage: string, step: number) => {
      if (step < 4)
        console.info(
          'NPC_AGENDA_REMOVAL_DIAGNOSTIC ' +
            JSON.stringify({
              phase,
              stage,
              step,
              elapsedMs: Math.round(performance.now() - began),
              sampleScope: 'last-completed-agenda-and-binding-read',
              ...removalProbe,
              diagnosticOnly: true,
              functionalAcceptance: false,
            }),
        )
    }
    emitRemovalProbe('before-flag-draft', -1)
    const tx = server.scripts.engine.prepareDraft((draft: any) => draft.setSharedFlag('arcanum', 2640, 1))
    emitRemovalProbe('flag-draft-prepared', -1)
    tx.commit()
    emitRemovalProbe('flag-draft-committed', -1)
    tx.flushEffects()
    emitRemovalProbe('flag-draft-flushed', -1)
    assert.deepEqual(tx.publicationErrors, [])
    healthy()
    // Native removal clears code while preserving the physical slot header/data.
    for (
      let step = 0;
      step < 256 && ROSTER.some(id => !!server.scripts.engine.peekBinding(id + '#19')?.scriptId);
      step++
    ) {
      emitRemovalProbe('before-pump', step)
      await pump()
      if (step < 4) {
        removalProbe = removalState(
          agenda(),
          new Map<string, any>(ROSTER.map(id => [id, server.scripts.engine.peekBinding(id + '#19')])),
        )
        emitRemovalProbe('after-pump', step)
      }
    }
    for (const id of ROSTER) {
      assert.deepEqual(
        server.scripts.engine.peekBinding(id + '#19'),
        { ...beforeBindings.get(id), scriptId: '' },
        'the unchanged original2774 removal branch clears code and preserves its physical slot',
      )
      const row = agenda().actors.find((value: any) => value.id === id)
      assert.equal(row.state.callbacks > counts.get(id)!, true)
      assert.equal(
        row.state.nextDueGameMs !== null,
        true,
        'RunDefault attachment removal still reschedules recurring event10',
      )
    }
  }
  for (const socket of sockets.splice(0)) {
    socket.removeAllListeners()
    socket.disconnect()
  }
  clients = null
  clients = await lanes(connection)
  await command(clients.owner, 'pause')
  await command(clients.owner, 'load')
  assert.deepEqual(checkpointImage(), frozen)
  for (const id of ROSTER) assert.equal(server.scripts.engine.peekBinding(id + '#19').scriptId, 'arcanum:2774')
  delegated()
  assert.deepEqual(await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES), activePin)
  await rewards(clients.owner)
  const deliveryDeadline = performance.now() + 5000,
    revision = view().revision
  while (
    performance.now() < deliveryDeadline &&
    ![clients.owner, clients.observer].every(lane => lane.latest()?.revision >= revision)
  )
    await new Promise<void>(resolve => setTimeout(resolve, 10))
  for (const lane of [clients.owner, clients.observer]) {
    assert.deepEqual(lane.leaks, [])
    assert.equal(lane.latest()?.revision >= revision, true)
    for (const id of HENCHMEN) {
      const visible = lane.latest().npcs.find((row: any) => row.id === id),
        actual = physical().find(row => row.id === id)!
      assert.ok(visible?.sourcePose)
      assert.deepEqual(visible.location, actual.location)
      assert.deepEqual(visible.sourcePose.screenOffset, actual.screenOffset)
    }
  }
  healthy()
  mark('complete')
  handoff.complete()
  t.diagnostic(
    JSON.stringify({
      ordinaryHenchmanProof: [...seen].map(([id, value]) => ({ id, ...value })),
      callbacks: agenda().actors.map((row: any) => ({ id: row.id, count: row.state.callbacks })),
      sourceFiles: report.files.length,
      protectedSaves: report.protectedPublicSaves.length,
    }),
  )
})
export type {}
