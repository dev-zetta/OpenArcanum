// SPDX-License-Identifier: GPL-3.0-or-later
// Optional actual Source speech-turn witness: natural dialogue rewards, public PC Move,
// immediate Float400, genuine queued goal53 octants, pause and active/completed Save/Load.
// It does not mutate actor rotation or replace any authority service.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const root = path.resolve(__dirname, '../../..'),
  stage = path.join(root, 'local-data/workshops/source-lukan-talk-attempt4'),
  dataPath = path.join(stage, 'data'),
  selected = process.env.OPENARCANUM_SOURCE_LUKAN_SPEECH_TURN === '1',
  restoreOnly = process.env.OPENARCANUM_SOURCE_LUKAN_TURN_RESTORE_ONLY === '1',
  MAP = 'Arcanum1-024-fixed',
  LUKAN = MAP + '/Sector/1315/1407/Npc/326EEB5C-FFE5-11D3-8F1D-00E02920220C.json',
  SOGG = MAP + '/Sector/1315/1409/Npc/AFD80937-0F1B-4C5D-A3F3-9D39E314F538.json',
  KEY = MAP + '/Sector/1315/1407/Key/A1EECF78-09B5-11D4-8F1D-00E02920220C.json',
  SPAWN = [84186, 90107],
  LUKAN_POSE = [84188, 90105]
// Exact Root-closed stage: canonical DLG, complete parent/archive/save guards,
// and separately declared authored demo map entry; no original NPC changes.
const STAGE_REPORT_PIN = { bytes: 5756771, sha256: 'f9c0f87699d4e8dba1617f8549d3b883f1ed4be45275e9be7fe7c5111a4105b3' }
const RETAINED_TURN_CHECKPOINT = {
  path: 'local-data/test-results/2026-10-21-queued-actor-turns/source-attempt4-checkpoint.json',
  bytes: 20330915,
  sha256: 'af0a590392a9028621d097b78ba5335b8c7f257b08e7d3c3e6fb7a0e5761f27a',
}
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
let api: any, report: any, dialogue: any
async function bounded(file: string, maximum = 40 * 1024 * 1024): Promise<Buffer> {
  const handle = await fs.open(file, 'r')
  try {
    const initial = await handle.stat()
    assert.equal(initial.isFile() && initial.size <= maximum, true)
    const bytes = Buffer.alloc(initial.size + 1)
    let count = 0
    while (count < bytes.length) {
      const row = await handle.read(bytes, count, bytes.length - count, count)
      if (!row.bytesRead) break
      count += row.bytesRead
    }
    assert.equal(count, initial.size)
    for (const after of [await handle.stat(), await fs.stat(file)])
      assert.deepEqual(
        [after.dev, after.ino, after.size, after.mtimeMs, after.ctimeMs],
        [initial.dev, initial.ino, initial.size, initial.mtimeMs, initial.ctimeMs],
      )
    return bytes.subarray(0, count)
  } finally {
    await handle.close()
  }
}
before(async () => {
  assert.equal(process.env.OPENARCANUM_SOURCE_LUKAN_SPEECH_TURN === undefined || selected, true)
  assert.equal(process.env.OPENARCANUM_SOURCE_LUKAN_TURN_RESTORE_ONLY === undefined || restoreOnly, true)
  assert.equal(
    !restoreOnly || selected,
    true,
    'retained restore diagnostic also requires the actual Source witness flag',
  )
  if (!selected) return
  assert.equal(await fs.realpath(stage), stage)
  assert.equal(
    Number.isSafeInteger(STAGE_REPORT_PIN.bytes) &&
      STAGE_REPORT_PIN.bytes > 0 &&
      /^[a-f0-9]{64}$/.test(STAGE_REPORT_PIN.sha256),
    true,
    'Root must freeze actual derived stage before running',
  )
  const bytes = await bounded(path.join(stage, 'staging-report.json'), 8 * 1024 * 1024)
  assert.equal(bytes.length, STAGE_REPORT_PIN.bytes)
  assert.equal(hash(bytes), STAGE_REPORT_PIN.sha256)
  report = JSON.parse(bytes.toString('utf8'))
  assert.deepEqual(
    [report.format, report.version, report.completed, report.dataPath, report.baseFiles, report.files.length],
    ['openarcanum-source-lukan-floating-staging', 1, true, dataPath, 27281, 27283],
  )
  assert.equal(report.sourceInputsUnchanged, true)
  assert.deepEqual(report.removedFiles, [])
  assert.equal(report.protectedPublicSaves.length, 8)
  assert.deepEqual(report.parentReport, {
    path: 'local-data/workshops/source-lukan-talk-attempt3/staging-report.json',
    bytes: 5764670,
    sha256: '072428af2e9c4e8c88fed12f94b8b5c496e0af72db0e170bbc9011641483d16a',
  })
  assert.deepEqual(
    report.addedFiles.map((row: any) => row.path),
    ['Original/Fonts/229/Flare12Font.art', 'rules/OriginalFloatingSpeech.json'],
  )
  assert.deepEqual(report.changedExistingFiles, [])
  const declaration = JSON.parse(
      (await bounded(path.join(dataPath, 'rules/OriginalFloatingSpeech.json'), 65536)).toString('utf8'),
    ),
    font = await bounded(path.join(dataPath, declaration.font.path), 21122)
  assert.deepEqual(declaration, {
    version: 1,
    profile: 'source-lukan-literal-bubbles-v1',
    font: {
      path: 'Original/Fonts/229/Flare12Font.art',
      sha256: 'fc88f695a07daf048888fd9101751c473a9af33dbe5115a0a68627c38f930fd8',
      byteLength: 21122,
    },
  })
  assert.equal(font.length, 21122)
  assert.equal(hash(font), declaration.font.sha256)
  const document = await bounded(path.join(dataPath, 'rules/dialogues/01041.json'), 256 * 1024)
  assert.equal(document.length, 163547)
  assert.equal(hash(document), '530268aa45db03ab871cb6e9238d99c38901033d2e4b0dc316a119c1031070d3')
  dialogue = JSON.parse(document.toString('utf8'))
  assert.equal(dialogue.records.length, 280)
  assert.equal(dialogue.sha256, 'f831bc7777274fd0c17a93af9caa6961788e1be64959303df5c40b9b17845875')
  const mapDocument = JSON.parse((await bounded(path.join(dataPath, MAP, 'Map.json'))).toString('utf8'))
  assert.deepEqual(mapDocument.startLocation, SPAWN)
  const pcDocument = await bounded(path.join(dataPath, '16086.json'))
  assert.equal(hash(pcDocument), '569096b0bce522a51344ee4c757f99831e6265f3568b22354fed8ee4fbfc4109')
  const lightDocument = await bounded(path.join(dataPath, 'rules/OriginalObjectLights.json'))
  assert.equal(hash(lightDocument), 'b35f9f699f170a38ed8f6d8026236f15a9c71c9e5718dc75e7fcd1fb4349319a')
  const scripts = JSON.parse((await bounded(path.join(dataPath, 'rules/ScriptModule.json'))).toString('utf8'))
  assert.deepEqual(scripts.heartbeatScripts, [])
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export {createAuthorityServer,PROTOCOL_VERSION,readAuthorityOriginalSpeechFacingOwners} from './@openarcanum/agate/src/server/authority/AuthorityServer'",
          "export {default as Location} from './@openarcanum/agate/src/shared/Location'",
          "export {originalSpellRotationBetween} from './@openarcanum/agate/src/server/authority/OriginalSpellGeometry'",
          "export {MAX_CHECKPOINT_BYTES} from './@openarcanum/agate/src/server/authority/CheckpointStore'",
          "export {snapshotAuthorityOriginalAnimationScheduler,stageAuthorityOriginalAnimationClock,readAuthorityOriginalAnimationView,stepAuthorityOriginalAnimationEvent} from './@openarcanum/agate/src/server/authority/AuthorityOriginalSpellWorld'",
          "export {prepareAuthorityWorldCommit} from './@openarcanum/agate/src/server/authority/AuthorityWorldCommit'",
          "export {default as AuthorityClient} from './@openarcanum/agate/src/client/network/AuthorityClient'",
          "export {readOriginalFloatingSpeechState,readOriginalFloatingSpeechEnvelope} from './@openarcanum/agate/src/shared/render/OriginalFloatingSpeech'",
          "export {originalSocialActor,originalSocialIntCell} from './@openarcanum/agate/src/server/dialogue/OriginalSocialCatalog'",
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
    const bytes = await bounded(path.join(root, row.path), 32 * 1024 * 1024)
    assert.equal(bytes.length, row.bytes)
    assert.equal(hash(bytes), row.sha256)
  }
}
test('actual Source public Move queues immediate Float400 and persists active/completed speech turning across fresh loads', {
  skip: !selected,
  timeout: 240000,
}, async t => {
  await census()
  const directory = await fs.mkdtemp(path.join(root, 'local-tmp/tests/source-lukan-turn-')),
    checkpointPath = path.join(directory, 'checkpoint.json'),
    sockets: import('socket.io-client').Socket[] = [],
    errors: string[] = [],
    originalError = console.error,
    sessions = new Set<string>()
  let server: any = null,
    phase = 'bootstrap'
  const mark = (name: string) => {
      phase = name
      const message = 'Lukan turn phase ' + name
      t.diagnostic(message)
      process.stderr.write(message + '\n')
    },
    immediate = () => new Promise<void>(resolve => setImmediate(resolve))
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
  }
  const target = () => {
    const row = [...server.world.entityManager.entities.values()].find((value: any) => value.sourcePath === LUKAN)
    assert.equal(Boolean(row), true)
    return row as any
  }
  const own = (snapshot: any) => {
    const row = snapshot.actors.find((value: any) => value.id === '0')
    assert.equal(Boolean(row), true)
    return row
  }
  // Persistence is a JSON value contract. Decoding deliberately uses null-
  // prototype DATA records; compare detached JSON projections, not prototypes.
  // Persisted values carry allocation metadata, never private Core keys. Hash
  // the216 physical history buffers instead of graph-printing that complete bank.
  const commonImage = (value: any) => {
    assert.equal(value?.version, 1)
    assert.equal(value.profile, 'original-animation-scheduler-v1')
    assert.equal(value.phase, 'idle')
    assert.equal(value.inFlight, null)
    assert.deepEqual(value.pending, [])
    assert.equal(value.slotGenerations.length, 216)
    assert.equal(value.physicalScratch.length, 216)
    assert.equal(value.scheduled, value.consumed + value.cancelled + value.main.length)
    const { physicalScratch, ...small } = value
    return { ...small, physicalScratchHash: hash(Buffer.from(JSON.stringify(physicalScratch))) }
  }
  const laneImage = (value: any) => ({
    version: value.version,
    profile: value.profile,
    actors: value.actors,
    cells: value.cells,
  })
  const image = () => {
    healthy()
    const lane = server.sourceSpellWorld.actorAnimationSnapshot(),
      core = api.snapshotAuthorityOriginalAnimationScheduler(server.sourceSpellWorld)
    assert.equal(lane?.version, 1)
    assert.equal(lane.profile, 'original-actor-animation-shared-v1')
    const common = commonImage(core),
      turns = common.cells.filter((row: any) => row.lane === 'turn')
    assert.equal(turns.length, lane.cells.length)
    for (const row of lane.cells) {
      const cell = turns.find((c: any) => c.slot === row.slot)
      assert.equal(Boolean(cell), true)
      assert.deepEqual(
        [cell.generation, cell.allocationSerial, cell.subject],
        [row.generation, row.allocationSerial, row.state.actorId],
      )
      assert.equal(common.slotGenerations[row.slot], row.generation)
      assert.equal(Object.hasOwn(row, 'key'), false)
      assert.equal(Object.hasOwn(cell, 'key'), false)
      assert.equal(row.state.active, true)
      assert.equal(row.state.process, null)
      assert.equal(row.pump.queuedType2, 1)
      const events = common.main.filter(
        (e: any) =>
          e.slot === row.slot && e.generation === row.generation && e.allocationSerial === row.allocationSerial,
      )
      assert.equal(events.length, 1)
      assert.equal(events[0].dueNative, row.state.dueAnimationMs)
      assert.equal(row.pump.scheduled, row.pump.consumed + row.pump.cancelled + row.pump.queuedType2)
    }
    return JSON.parse(
      JSON.stringify({
        ...lane,
        clockNative: common.clockNative,
        pumpRemainder: common.pumpRemainder,
        scheduler: common,
      }),
    )
  }
  const actorWord = (value: any) => {
    const rows = value.actors.filter((row: any) => row.actorId === LUKAN)
    assert.equal(rows.length, 1)
    return rows[0].currentAid
  }
  const active = (value: any) => value.cells.filter((row: any) => row.state.actorId === LUKAN && row.state.active)
  const pose = () => {
    const value = view(),
      row = value.npcs.find((r: any) => r.id === LUKAN),
      word = actorWord(image())
    assert.equal(Boolean(row?.sourcePose), true)
    assert.deepEqual(row.location, LUKAN_POSE)
    assert.equal(row.movement, null)
    assert.deepEqual(row.sourcePose.screenOffset, [0, 0])
    assert.equal(row.sourcePose.animation, null)
    assert.equal(row.sourcePose.direction, (word >>> 11) & 7)
    const actual = server.sourceSpellWorld.readActorAnimationPose(target())
    assert.equal(actual.currentAid, word)
    assert.equal(actual.direction, row.sourcePose.direction)
    assert.deepEqual(actual.screenOffset, [0, 0])
    return {
      word,
      direction: row.sourcePose.direction,
      location: [...row.location],
      screenOffset: [...row.sourcePose.screenOffset],
    }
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
    t.diagnostic('Lukan turn last phase ' + phase)
    try {
      try {
        const diagnostic = process.env.OPENARCANUM_SOURCE_LUKAN_TURN_CHECKPOINT_CAPTURE
        if (diagnostic) {
          assert.equal(
            path.isAbsolute(diagnostic) && path.relative(root, diagnostic).startsWith('local-data/test-results/'),
            true,
          )
          try {
            const bytes = await bounded(checkpointPath, api.MAX_CHECKPOINT_BYTES)
            await fs.mkdir(path.dirname(diagnostic), { recursive: true })
            await fs.writeFile(diagnostic, bytes, { flag: 'wx' })
            t.diagnostic(JSON.stringify({ checkpointCapture: diagnostic, bytes: bytes.length, sha256: hash(bytes) }))
          } catch (error: any) {
            if (error.code !== 'ENOENT') throw error
          }
        }
      } finally {
        await stop()
      }
      await census()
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
    })
    const connection = await server.start()
    clearInterval(server.timer)
    server.timer = null
    healthy()
    assert.equal(server.npcRunQueue, null)
    assert.deepEqual([server.player.base.location.x, server.player.base.location.y], SPAWN)
    assert.equal(target().base.prototype, 17106)
    assert.deepEqual([target().base.location.x, target().base.location.y], LUKAN_POSE)
    assert.equal((actorWord(image()) >>> 11) & 7, 6)
    pose()
    const initial = api.readOriginalFloatingSpeechState(view().originalFloatingSpeech)
    assert.equal(typeof server.scripts.engine.host.floatingSpeech?.floatLine, 'function')
    assert.deepEqual(initial.actors, [])
    assert.equal(sessions.has(initial.sessionId), false)
    sessions.add(initial.sessionId)
    for (const id of ['326EEB53', '326EEB59', '326EEB5C']) {
      const source = MAP + '/Sector/1315/1407/Npc/' + id + '-FFE5-11D3-8F1D-00E02920220C.json'
      assert.equal(server.scripts.engine.peekBinding(source + '#12').scriptId, 'arcanum:1043')
      assert.equal(server.scripts.engine.peekBinding(source + '#19').scriptId, 'arcanum:2774')
    }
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
      const lane: any = { latest: null, bubbles: [], presentations: [], delivery: [] }
      socket
        .on('authority:snapshot', (value: any) => {
          lane.latest = value
          if (lane.delivery.length < 1024)
            lane.delivery.push({
              kind: 'snapshot',
              value: { revision: value.revision, originalFloatingSpeech: value.originalFloatingSpeech },
            })
        })
        .on('authority:original-floating-speech', (value: any) => {
          assert.equal(lane.bubbles.length < 8, true)
          lane.bubbles.push(value)
          if (lane.delivery.length < 1024) lane.delivery.push({ kind: 'bubble', value })
        })
        .on('authority:presentation', (value: any) => {
          if (lane.presentations.length < 32) lane.presentations.push(value)
        })
      await new Promise<void>((resolve, reject) => {
        socket.once('connect', resolve)
        socket.once('connect_error', reject)
        socket.connect()
      })
      const joined = await socket.timeout(20000).emitWithAck('authority:join', { version: api.PROTOCOL_VERSION })
      assert.equal(joined.ok, true)
      lane.latest = joined.snapshot
      let id = joined.nextCommandId ?? 1
      lane.command = (type: string, fields: Record<string, unknown> = {}) =>
        socket.timeout(20000).emitWithAck('authority:command', {
          version: api.PROTOCOL_VERSION,
          id: id++,
          actorId: '0',
          type,
          ...fields,
          ...(view().travel ? { mapEpoch: view().mapEpoch } : {}),
        })
      return lane
    }
    return { owner: await connect(connection.ownerToken), observer: await connect(connection.observerToken) }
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
          checkpointFailure: server.checkpointFailure,
        }),
      )
    assert.equal(ack.ok, true, ack.message)
    healthy()
    return ack
  }
  const delivered = async (check: () => boolean, label: string) => {
    for (let i = 0; i < 1000 && !check(); i++) await immediate()
    assert.equal(check(), true, label)
  }
  const option = (page: any, id: number) => {
    assert.deepEqual([page.kind, page.targetId, page.closed], ['conversation', LUKAN, false])
    assert.equal(typeof page.conversationId, 'string')
    assert.equal(dialogue.records.find((row: any) => row.id === id)?.kind, 'pc')
    const rows = page.options.filter((row: any) => row.id === String(id))
    assert.equal(rows.length, 1)
    return rows[0].id
  }
  const next = (lane: any, ack: any, id: number) =>
    command(lane, 'reply', {
      targetId: LUKAN,
      conversationId: ack.result.conversationId,
      optionId: option(ack.result, id),
      expectedRevision: view().revision,
    })
  const rewards = () => {
    assert.equal(server.gold.amount('16086.json'), 600)
    assert.equal(server.ownership.itemView(KEY).parent, '16086.json')
    assert.deepEqual(
      [
        server.progression.state.experiencePoints,
        server.progression.state.fatePoints,
        server.progression.state.unspentPoints,
      ],
      [800, 1, 4],
    )
    const state = server.scripts.engine.snapshot()
    assert.equal(state.shared.flags['arcanum:1015'], 1)
    assert.equal((state.attachments[LUKAN + '#9'].flags >>> 8) & 1, 1)
    assert.equal((state.attachments[LUKAN + '#9'].flags >>> 11) & 1, 1)
    assert.equal(server.originalCampaign.areaKnown('0', 1), true)
    assert.equal(server.originalCampaign.knowsRumor('0', 2186), true)
  }
  // The interval is cleared, as in the existing Source movement fixture. All
  // progression still enters through the real monotonic Server clock ingress.
  const pump = async (delta = 1) => {
    server.advanceSimulation(server.scriptTickAt + delta)
    healthy()
    await immediate()
  }
  const pumpNextTurn = async () => {
    const before = image(),
      cells = active(before)
    assert.equal(cells.length, 1)
    assert.equal(cells[0].state.process, null)
    const remaining = cells[0].state.dueAnimationMs - before.clockNative
    assert.equal(Number.isSafeInteger(remaining) && remaining > 0, true)
    // The actual sole shared animation clock accumulates0..4ms, then advances elapsed*8.
    // Read its genuine deadline/remainder; never assign either clock directly.
    const delta = Math.max(5, Math.ceil(remaining / 8) - before.pumpRemainder)
    assert.equal(delta <= 250, true)
    await pump(delta)
  }
  const move = async (lanes: any, to: number[]) => {
    const ack = await command(lanes.owner, 'move', { target: to })
    assert.equal(ack.status, 'accepted')
    assert.equal(ack.path.length >= 2 && ack.path.length <= 8, true)
    for (let i = 1; i < ack.path.length; i++)
      assert.equal(
        Math.max(Math.abs(ack.path[i][0] - ack.path[i - 1][0]), Math.abs(ack.path[i][1] - ack.path[i - 1][1])),
        1,
      )
    for (let i = 0; i < 96 && server.movement; i++) await pump(250)
    assert.equal(server.movement, null)
    assert.deepEqual(own(view()).location, to)
    assert.equal(own(view()).sourcePose.animation, null)
    assert.deepEqual(own(view()).sourcePose.screenOffset, [0, 0])
    await delivered(
      () =>
        [lanes.owner, lanes.observer].every(
          lane => own(lane.latest).lastCommand?.id === ack.id && own(lane.latest).lastCommand.status === 'completed',
        ),
      'both public sockets observe native PC movement completion',
    )
  }
  const chooseSide = () => {
    const from = [server.player.base.location.x, server.player.base.location.y],
      rotation = (actorWord(image()) >>> 11) & 7
    let result: { target: number[]; direction: number } | null = null,
      count = 0
    for (let dx = -2; dx <= 2 && !result; dx++)
      for (let dy = -2; dy <= 2 && !result; dy++) {
        if (dx === 0 && dy === 0) continue
        assert.equal(++count <= 24, true)
        const to = [LUKAN_POSE[0] + dx, LUKAN_POSE[1] + dy],
          direction = api.originalSpellRotationBetween(
            { low: LUKAN_POSE[1], high: LUKAN_POSE[0] },
            { low: to[1], high: to[0] },
          ),
          difference = (direction - rotation + 8) % 8
        if (
          Math.min(difference, 8 - difference) !== 3 ||
          Math.hypot(dx, dy) >= 4 ||
          !server.map.getTile(to[0], to[1])?.type ||
          server.map.isTileBlocked(to[0], to[1])
        )
          continue
        const route = server.map.pathFind
          .findPath(new api.Location(from), new api.Location(to))
          .map((row: any) => [row.x, row.y])
        if (route.length < 2 || route.length > 8 || route.at(-1)[0] !== to[0] || route.at(-1)[1] !== to[1]) continue
        if (route.some((row: number[]) => server.travel?.at(row))) continue
        result = { target: to, direction }
      }
    assert.equal(
      Boolean(result),
      true,
      'bounded genuine loaded Source corridor provides a three-octant turn through ordinary PC Move',
    )
    return result!
  }
  const noReplay = (lanes: any, before: number[]) =>
    assert.deepEqual(
      [lanes.owner.bubbles.length, lanes.observer.bubbles.length],
      before,
      'clock, pause and restore do not replay committed Float400',
    )
  const save = async (lane: any, expected: any) => {
    assert.equal(view().pause.paused, true)
    await command(lane, 'save')
    const bytes = await bounded(checkpointPath, api.MAX_CHECKPOINT_BYTES),
      document = JSON.parse(bytes.toString('utf8'))
    assert.equal(document.version, 71)
    assert.equal(document.originalNpcMovement, null)
    assert.equal(document.originalNpcRun, null)
    assert.deepEqual(document.originalActorAnimation, laneImage(expected))
    assert.deepEqual(commonImage(document.originalAnimationScheduler), expected.scheduler)
    const sha256 = hash(bytes)
    t.diagnostic(
      JSON.stringify({
        savedPhase: phase,
        bytes: bytes.length,
        sha256,
        clockNative: expected.clockNative,
        activeTurns: active(expected).length,
        currentAid: actorWord(expected),
      }),
    )
    return { bytes, hash: sha256 }
  }
  const load = async (lanes: any, expected: any, bytes: Buffer) => {
    const oldSession = view().originalFloatingSpeech.sessionId,
      before = [lanes.owner.bubbles.length, lanes.observer.bubbles.length]
    if (!view().pause.paused) await command(lanes.owner, 'pause')
    await command(lanes.owner, 'load')
    assert.equal(view().pause.paused, true)
    assert.deepEqual(image(), expected)
    assert.equal(hash(await bounded(checkpointPath, api.MAX_CHECKPOINT_BYTES)), hash(bytes))
    assert.notEqual(view().originalFloatingSpeech.sessionId, oldSession)
    assert.deepEqual(view().originalFloatingSpeech.actors, [])
    rewards()
    pose()
    noReplay(lanes, before)
  }
  // Historical schema55 remains an exact immutable diagnostic artifact. This
  // opt-in proves incompatibility; it never remaps old private slots into shared
  // cells or fabricates an upgraded checkpoint.
  if (restoreOnly) {
    mark('historical-schema55-copy')
    await (async () => {
      const bytes = await bounded(path.join(root, RETAINED_TURN_CHECKPOINT.path), api.MAX_CHECKPOINT_BYTES)
      assert.equal(bytes.length, RETAINED_TURN_CHECKPOINT.bytes)
      assert.equal(hash(bytes), RETAINED_TURN_CHECKPOINT.sha256)
      const historical = JSON.parse(bytes.toString('utf8'))
      assert.equal(historical.version, 55)
      assert.equal(historical.mapId, MAP)
      assert.equal(historical.actor.id, '0')
      assert.equal(historical.originalActorAnimation.profile, 'original-actor-animation-v1')
      await fs.writeFile(checkpointPath, bytes, { flag: 'wx', mode: 0o600 })
    })()
    mark('historical-schema55-rejection')
    const lanes = await start()
    await command(lanes.owner, 'pause')
    const before = image(),
      beforePose = pose(),
      session = view().originalFloatingSpeech.sessionId
    const rejected = await lanes.owner.command('load')
    assert.deepEqual([rejected.ok, rejected.code], [false, 'CHECKPOINT_INVALID'])
    assert.deepEqual(image(), before)
    assert.deepEqual(pose(), beforePose)
    assert.equal(view().originalFloatingSpeech.sessionId, session)
    noReplay(lanes, [0, 0])
    healthy()
    assert.equal(hash(await bounded(checkpointPath, api.MAX_CHECKPOINT_BYTES)), RETAINED_TURN_CHECKPOINT.sha256)
    mark('historical-schema55-rejection-complete')
    return
  }
  mark('natural-rewards')
  let lanes = await start()
  let ack = await command(lanes.owner, 'talk', { targetId: LUKAN }),
    page = await next(lanes.owner, ack, 2)
  assert.equal(page.result.nodeId, '16')
  assert.equal((await next(lanes.owner, page, 21)).result.closed, true)
  await command(lanes.owner, 'buy-skill', { skillId: 'persuasion', expectedRevision: view().revision })
  ack = await command(lanes.owner, 'talk', { targetId: LUKAN })
  page = await next(lanes.owner, ack, 3)
  page = await next(lanes.owner, page, 28)
  for (const id of [90, 152, 157, 164, 171, 176, 181, 189, 193, 200, 206, 212, 217, 223])
    page = await next(lanes.owner, page, id)
  assert.equal(page.result.nodeId, '228')
  rewards()
  assert.equal(
    (await command(lanes.owner, 'close-conversation', { targetId: LUKAN, conversationId: page.result.conversationId }))
      .result.closed,
    true,
  )
  mark('public-pc-move')
  const side = chooseSide()
  t.diagnostic('genuine public turn-side ' + JSON.stringify(side))
  await move(lanes, side.target)
  assert.equal(active(image()).length, 0)
  // A single accepted future timestamp provides a deterministic explicit-ingress
  // window for the public Pause flush, without replacing performance.now or any
  // Script/Casting clock. Server still caps this real advance at250elapsed ms.
  server.advanceSimulation(Math.max(performance.now(), server.scriptTickAt) + 60000)
  healthy()
  mark('genuine-turn-queue-rollback-retry')
  // This test-owned wrapper preserves the actual Server finalizer and injects
  // failure only AFTER its real registry/common frame applied. It mints no
  // actor, word, Source role, clock, slot or provider. No effects are flushed.
  const smallActorSnapshot = () => {
    const saved = image()
    return {
      version: saved.version,
      profile: saved.profile,
      clockNative: saved.clockNative,
      pumpRemainder: saved.pumpRemainder,
      actors: saved.actors.map((row: any) => ({
        actorId: row.actorId,
        contentIdentity: row.contentIdentity,
        currentAid: row.currentAid,
        revision: row.revision,
      })),
      cells: saved.cells.map((row: any) => {
        assert.equal(row.state.process, null)
        return {
          slot: row.slot,
          generation: row.generation,
          allocationSerial: row.allocationSerial,
          localGeneration: row.localGeneration,
          actorId: row.state.actorId,
          active: row.state.active,
          flags: row.state.flags,
          currentState: row.state.currentState,
          dueAnimationMs: row.state.dueAnimationMs,
          frames: row.state.frames.map((frame: any) => ({ ...frame, target: { ...frame.target } })),
          pump: { ...row.pump },
        }
      }),
      scheduler: saved.scheduler,
      currentAid: server.sourceSpellWorld.peekActorAnimationAid(target()),
    }
  }
  const initialActorSnapshot = smallActorSnapshot(),
    initialTurnScriptClock = server.scripts.clockMs,
    noPublishedBubbles = [lanes.owner.bubbles.length, lanes.observer.bubbles.length]
  assert.equal(server.sourceSpellWorld.actorAnimationHasHeader8ZeroGoal(LUKAN), false)
  for (let round = 0; round < 2; round++) {
    const host = server.scripts.engine.host,
      descriptor = Object.getOwnPropertyDescriptor(host, 'prepareFinalizedWorld'),
      original = host.prepareFinalizedWorld
    assert.equal(typeof original, 'function')
    let preparedCommon = 0,
      faulted = false
    Object.defineProperty(host, 'prepareFinalizedWorld', {
      configurable: true,
      writable: true,
      value: function (...args: any[]) {
        const common = Reflect.apply(original, host, args)
        preparedCommon++
        assert.notEqual(common, undefined, 'real queue finalizer participant required')
        return api.prepareAuthorityWorldCommit([
          common,
          {
            preflightApply() {},
            apply() {
              faulted = true
              throw Error('owned late Source actor turn common fault')
            },
            preflightRollback() {},
            rollback() {},
            publish() {},
            discard() {},
          },
        ])
      },
    })
    try {
      const failed = server.scripts.engine.prepareDraft(
        (draft: any) => {
          const result = server.sourceSpellWorld.requestActorAnimationTurn(LUKAN, side.direction, draft)
          assert.deepEqual([result.status, result.registered, result.scheduled], ['scheduled', true, true])
        },
        { scriptId: 'engine:source-actor-turn-late-fault', line: round },
      )
      assert.throws(() => failed.commit(), /owned late Source actor turn common fault/)
    } finally {
      if (descriptor) Object.defineProperty(host, 'prepareFinalizedWorld', descriptor)
      else delete host.prepareFinalizedWorld
    }
    assert.deepEqual([preparedCommon, faulted], [1, true])
    healthy()
    assert.deepEqual(
      smallActorSnapshot(),
      initialActorSnapshot,
      'late actual common rollback restores queue, event accounting and canonical word',
    )
    assert.equal(server.sourceSpellWorld.actorAnimationHasHeader8ZeroGoal(LUKAN), false)
    const reversible = server.scripts.engine.prepareDraft(
      (draft: any) => {
        const result = server.sourceSpellWorld.requestActorAnimationTurn(LUKAN, side.direction, draft)
        assert.deepEqual([result.status, result.registered, result.scheduled], ['scheduled', true, true])
      },
      { scriptId: 'engine:source-actor-turn-reversible', line: round },
    )
    reversible.commit()
    // The active transaction intentionally quarantines snapshot() until its
    // terminal publication/undo. The genuine passive header query proves the
    // actual installed slot, without treating a prepared DTO as installed state.
    assert.equal(server.sourceSpellWorld.actorAnimationHasHeader8ZeroGoal(LUKAN), true)
    assert.equal(server.sourceSpellWorld.peekActorAnimationAid(target()), initialActorSnapshot.currentAid)
    reversible.preflightRollback()
    reversible.rollback()
    assert.deepEqual(reversible.publicationErrors, [])
    healthy()
    assert.deepEqual(
      smallActorSnapshot(),
      initialActorSnapshot,
      'explicit installed queue rollback leaves no retained event/slot reservation',
    )
    assert.equal(server.sourceSpellWorld.actorAnimationHasHeader8ZeroGoal(LUKAN), false)
  }
  assert.equal(server.scripts.clockMs, initialTurnScriptClock)
  noReplay(lanes, noPublishedBubbles)
  mark('genuine-shared-item-birth-and-clock-quarantine')
  // A real new item forces full Source registry registration. Its exact same
  // draft owns a genuine accepted common clock prefix, exercising the outer tail.
  // These transactions publish nothing and leave the natural scene unchanged.
  const manager = server.world.entityManager,
    registryBefore = manager.entities,
    keyActor = [...manager.entities.values()].find((row: any) => row.sourcePath === KEY) as any,
    birthBefore = JSON.parse(JSON.stringify(server.itemBirths.checkpoint())),
    sharedBefore = smallActorSnapshot()
  assert.equal(Boolean(keyActor), true)
  const flagsBefore = keyActor.base.flags
  const joinedBirth = (draft: any) => {
    api.stageAuthorityOriginalAnimationClock(server.sourceSpellWorld, 1, false, draft)
    const id = server.itemBirths.create(10059, MAP, [...side.target], draft)
    assert.equal(typeof id, 'string')
    return id
  }
  const reviewBirthUndo = () => {
    healthy()
    assert.equal(manager.entities === registryBefore, true)
    assert.equal(keyActor.base.flags === flagsBefore, true)
    assert.deepEqual(server.itemBirths.checkpoint(), birthBefore)
    assert.deepEqual(
      smallActorSnapshot(),
      sharedBefore,
      'physical Source registration, Core queue and canonical words rewound together',
    )
    assert.equal(server.sourceSpellWorld.actorAnimationHasHeader8ZeroGoal(LUKAN), false)
    server.sourceSpellWorld.backend.validate()
    noReplay(lanes, noPublishedBubbles)
    rewards()
  }
  {
    const host = server.scripts.engine.host,
      descriptor = Object.getOwnPropertyDescriptor(host, 'prepareFinalizedWorld'),
      original = host.prepareFinalizedWorld
    let faulted = false,
      prepared = 0
    Object.defineProperty(host, 'prepareFinalizedWorld', {
      configurable: true,
      writable: true,
      value: function (...args: any[]) {
        const common = Reflect.apply(
          original,
          host,
          args,
        ) as import('../dist-types/server/authority/AuthoritySpatialOperations').PreparedAuthoritySpatialMoves
        prepared++
        assert.notEqual(common, undefined)
        // Preserve the actual host receipt boundary: an inner WorldCommit wrapper
        // would itself discard common before Engine's physical participant rewind.
        return {
          rollbackBarrier: true,
          preflightApply() {
            common.preflightApply()
          },
          apply() {
            common.apply()
            faulted = true
            throw Error('owned late shared Source birth fault')
          },
          preflightRollback() {
            common.preflightRollback()
          },
          rollback() {
            common.rollback()
          },
          publish() {
            common.publish()
          },
          discard() {
            common.discard()
          },
        }
      },
    })
    try {
      const failed = server.scripts.engine.prepareDraft(
        (draft: any) => {
          joinedBirth(draft)
        },
        { scriptId: 'engine:shared-source-birth-fault', line: 0 },
      )
      assert.throws(() => failed.commit(), /owned late shared Source birth fault/)
    } finally {
      if (descriptor) Object.defineProperty(host, 'prepareFinalizedWorld', descriptor)
      else Reflect.deleteProperty(host, 'prepareFinalizedWorld')
    }
    assert.deepEqual([prepared, faulted], [1, true])
    reviewBirthUndo()
  }
  {
    let created = ''
    const reversible = server.scripts.engine.prepareDraft(
      (draft: any) => {
        created = joinedBirth(draft)
      },
      { scriptId: 'engine:shared-source-birth-reversible', line: 0 },
    )
    reversible.commit()
    assert.equal(manager.entities === registryBefore, false)
    assert.equal(manager.entities.has(created), true)
    assert.equal(
      keyActor.base.flags === flagsBefore,
      false,
      'actual Ownership physical prefix replaced the initial Key edge',
    )
    assert.throws(() => api.readAuthorityOriginalAnimationView(server.sourceSpellWorld), /quiescent owner/)
    assert.throws(() => api.snapshotAuthorityOriginalAnimationScheduler(server.sourceSpellWorld), /quiescent owner/)
    reversible.preflightRollback()
    reversible.rollback()
    assert.deepEqual(reversible.publicationErrors, [])
    reviewBirthUndo()
  }
  mark('immediate-float-with-queued-turn')
  const before = image(),
    initialPose = pose(),
    initialClock = server.scripts.clockMs,
    social = JSON.stringify(server.originalSocial.snapshot()),
    hud = [lanes.owner.presentations.length, lanes.observer.presentations.length],
    speech = api.readOriginalFloatingSpeechState(view().originalFloatingSpeech),
    pc = api.originalSocialActor(
      api.readAuthorityOriginalSpeechFacingOwners(server).content.catalog,
      server.player.sourcePath,
    ),
    gender = api.originalSocialIntCell(pc, 'CRITTER_STAT_BASE_IDX', 26),
    line400 = dialogue.records.find((row: any) => row.id === 400)
  assert.equal(gender.kind, 'value')
  ack = await command(lanes.owner, 'talk', { targetId: LUKAN })
  assert.deepEqual([ack.result.kind, ack.result.targetId, ack.result.closed], ['conversation', LUKAN, true])
  await delivered(
    () => lanes.owner.bubbles.length === 1 && lanes.observer.bubbles.length === 1,
    'Float publishes immediately to owner and observer while goal53 is queued',
  )
  const queued = image(),
    cell = active(queued)
  assert.equal(cell.length, 1)
  assert.equal(queued.clockNative, before.clockNative)
  assert.equal(server.scripts.clockMs, initialClock)
  assert.deepEqual(pose(), initialPose)
  assert.equal(cell[0].state.process, null)
  assert.equal(cell[0].state.frames.length, 1)
  assert.deepEqual(
    [cell[0].state.frames[0].goal, cell[0].state.frames[0].rotation, cell[0].state.frames[0].opaque7],
    [0x35, side.direction, -1],
  )
  assert.equal(cell[0].state.dueAnimationMs, queued.clockNative + 5)
  assert.equal(cell[0].pump.queuedType2, 1)
  for (const lane of [lanes.owner, lanes.observer]) {
    const raw = lane.bubbles[0],
      event = api.readOriginalFloatingSpeechEnvelope(raw),
      line = event.lines[0]
    assert.deepEqual(
      [event.sessionId, event.revision, event.scriptEpoch, event.mapEpoch, event.mapId],
      [speech.sessionId, ack.revision, view().scriptEpoch, view().mapEpoch, MAP],
    )
    assert.equal(event.lines.length, 1)
    assert.deepEqual(
      [line.sequence, line.actor.id, line.actor.currentArtId, line.style, line.durationSeconds, line.speechId],
      [1, LUKAN, initialPose.word, 0, -1, -1],
    )
    assert.equal(line.text, gender.value === 1 ? line400.text : line400.femaleText)
    const at = lane.delivery.findIndex((row: any) => row.kind === 'bubble' && row.value === raw),
      prior = lane.delivery
        .slice(0, at)
        .reverse()
        .find((row: any) => row.kind === 'snapshot' && row.value.revision === event.revision)
    assert.equal(at >= 0 && Boolean(prior), true)
    assert.deepEqual(api.readOriginalFloatingSpeechState(prior.value.originalFloatingSpeech).actors, [line.actor])
  }
  assert.equal(JSON.stringify(server.originalSocial.snapshot()), social)
  assert.deepEqual([lanes.owner.presentations.length, lanes.observer.presentations.length], hud)
  mark('first-real-turn-octant')
  const directions = [initialPose.direction],
    baseWord = initialPose.word & ~0x3800
  await pumpNextTurn()
  const intermediate = pose()
  assert.notEqual(intermediate.direction, initialPose.direction)
  assert.notEqual(intermediate.direction, side.direction)
  assert.equal([1, 7].includes((intermediate.direction - initialPose.direction + 8) % 8), true)
  assert.equal(intermediate.word & ~0x3800, baseWord)
  directions.push(intermediate.direction)
  assert.equal(active(image()).length, 1)
  noReplay(lanes, [1, 1])
  await delivered(
    () =>
      [lanes.owner, lanes.observer].every(
        lane => lane.latest.npcs.find((row: any) => row.id === LUKAN)?.sourcePose?.direction === intermediate.direction,
      ),
    'both real sockets replicate the intermediate Stand octant before completion',
  )
  mark('genuine-current-turn-bit2-and-live-priority-rollback')
  {
    // The actual published turn already owns its common cell. Accept a bounded
    // candidate clock and execute ONE real World-selected native boundary; no
    // fake Plan, payload, key, process or word provider is constructed here.
    const before = image(),
      beforePose = pose(),
      beforeScript = server.scripts.clockMs,
      beforeBubbles = [lanes.owner.bubbles.length, lanes.observer.bubbles.length],
      row = active(before)[0]
    assert.equal(active(before).length, 1)
    assert.equal(row.state.process, null)
    const elapsed = Math.ceil((row.state.dueAnimationMs - before.clockNative) / 8)
    assert.equal(
      Number.isSafeInteger(elapsed) && elapsed >= 1 && elapsed <= 250,
      true,
      'a real scheduled turn provides one bounded accepted clock step',
    )
    const world = server.sourceSpellWorld
    let newTarget = (side.direction + 4) % 8,
      selectedEvent = -1,
      newRequests = 0
    const reversible = server.scripts.engine.prepareDraft(
      (draft: any) => {
        api.stageAuthorityOriginalAnimationClock(world, elapsed, false, draft)
        assert.equal(world.actorAnimationHasHeader8ZeroGoal(LUKAN, draft), true)
        assert.equal(
          world.interruptActorAnimation(LUKAN, 1, 0, 1, draft),
          0,
          'actual priority1 refuses root53 without cleanup',
        )
        assert.equal(world.actorAnimationHasHeader8ZeroGoal(LUKAN, draft), true)
        const step = api.stepAuthorityOriginalAnimationEvent(world, draft)
        assert.deepEqual(
          [step.lane, step.subject, step.continuation, step.result.status, step.result.operation],
          ['turn', LUKAN, false, 'continued', '0042C440'],
        )
        selectedEvent = step.eventId
        const expected = before.scheduler.main.find(
          (event: any) =>
            event.slot === row.slot &&
            event.generation === row.generation &&
            event.allocationSerial === row.allocationSerial,
        )
        assert.equal(selectedEvent, expected.eventId, 'the actual common event owns the retained native process')
        assert.equal(
          world.interruptActorAnimation(LUKAN, 1, 0, 1, draft),
          0,
          'current root53 retains its native priority gate',
        )
        assert.equal(world.actorAnimationHasHeader8ZeroGoal(LUKAN, draft), true)
        assert.equal(
          world.interruptActorAnimation(LUKAN, 2, 0, 1, draft),
          1,
          'current event is marked without cancelling or replacing its process',
        )
        assert.equal(
          world.actorAnimationHasHeader8ZeroGoal(LUKAN, draft),
          false,
          'bit2 removes current53 from native header8 eligibility',
        )
        assert.equal(
          world.interruptActorAnimation(LUKAN, 2, 0, 1, draft),
          1,
          'a live rescan excludes the already marked current cell',
        )
        for (let round = 0; round < 2; round++) {
          const result = world.requestActorAnimationTurn(LUKAN, newTarget, draft)
          assert.deepEqual(
            [result.status, result.registered, result.scheduled, result.state.flags, result.state.frames[0].goal],
            ['scheduled', true, true, 1, 0x35],
          )
          newRequests++
          assert.equal(
            world.actorAnimationHasHeader8ZeroGoal(LUKAN, draft),
            true,
            'an actual second common cell is eligible while current53 remains marked',
          )
          if (round === 0) {
            assert.equal(world.interruptActorAnimation(LUKAN, 2, 0, 1, draft), 1)
            assert.equal(
              world.actorAnimationHasHeader8ZeroGoal(LUKAN, draft),
              false,
              'live interruption cleans the external cell without revisiting marked current53',
            )
            // Actual 0042C650 cleanup installs this target octant. Re-read that
            // candidate word through the genuine same-draft request's no-op branch;
            // a committed pose reader would still expose the pre-transaction word.
            const atTarget = world.requestActorAnimationTurn(LUKAN, newTarget, draft)
            assert.deepEqual(
              [atTarget.status, atTarget.nativeReturn, atTarget.registered, atTarget.scheduled, atTarget.state],
              ['at-target', 1, false, false, null],
            )
            newTarget = (newTarget + 4) % 8
          }
        }
      },
      { scriptId: 'engine:source-current-turn-bit2-live-priority', line: 0 },
    )
    reversible.commit()
    assert.deepEqual([selectedEvent >= 0, newRequests], [true, 2])
    // Eligibility was proved in the actual preparing draft. Keep the installed
    // word/light receipt quarantined until undo instead of invoking live guards.
    reversible.preflightRollback()
    reversible.rollback()
    assert.deepEqual(reversible.publicationErrors, [])
    healthy()
    assert.deepEqual(
      image(),
      before,
      'actual Core events, cells, allocation history and turn payload rewind after installed undo',
    )
    assert.deepEqual(pose(), beforePose, 'actual canonical word and light/pose participants rewind')
    assert.equal(server.scripts.clockMs, beforeScript)
    noReplay(lanes, beforeBubbles)
  }
  mark('paused-active-save')
  await command(lanes.owner, 'pause')
  assert.equal(view().pause.paused, true)
  const frozen = image(),
    frozenPose = pose(),
    frozenScript = server.scripts.clockMs
  assert.equal(active(frozen).length, 1)
  assert.notEqual(frozenPose.direction, side.direction)
  await pump(10000)
  await pump(10000)
  assert.deepEqual(image(), frozen)
  assert.deepEqual(pose(), frozenPose)
  assert.equal(server.scripts.clockMs, frozenScript)
  noReplay(lanes, [1, 1])
  const activeSave = await save(lanes.owner, frozen)
  mark('active-shared-restore-late-fault')
  {
    const world = server.sourceSpellWorld,
      descriptor = Object.getOwnPropertyDescriptor(world, 'prepareRestore'),
      original = world.prepareRestore,
      oldSession = view().originalFloatingSpeech.sessionId,
      beforeRestore = image(),
      beforePose = pose()
    let faulted = false,
      prepared = 0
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
                faulted = true
                throw Error('owned late shared Source restore fault')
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
      const rejected = await lanes.owner.command('load')
      assert.deepEqual([rejected.ok, rejected.code], [false, 'CHECKPOINT_INVALID'])
    } finally {
      if (descriptor) Object.defineProperty(world, 'prepareRestore', descriptor)
      else Reflect.deleteProperty(world, 'prepareRestore')
    }
    assert.deepEqual([prepared, faulted], [1, true])
    healthy()
    assert.deepEqual(image(), beforeRestore)
    assert.deepEqual(pose(), beforePose)
    assert.equal(view().originalFloatingSpeech.sessionId, oldSession)
    assert.equal(hash(await bounded(checkpointPath, api.MAX_CHECKPOINT_BYTES)), activeSave.hash)
    world.backend.validate()
    rewards()
    noReplay(lanes, [1, 1])
  }
  mark('active-shared-restore-retry')
  await load(lanes, frozen, activeSave.bytes)
  noReplay(lanes, [1, 1])
  mark('fresh-active-restore')
  await stop()
  lanes = await start()
  await load(lanes, frozen, activeSave.bytes)
  noReplay(lanes, [0, 0])
  assert.equal(active(image()).length, 1)
  // Restore proves saved authoritative rotation rather than retaining the raw
  // bootstrap Visual word or an old in-process registry object.
  assert.equal(pose().word, frozenPose.word)
  assert.notEqual(pose().direction, 6)
  server.advanceSimulation(Math.max(performance.now(), server.scriptTickAt) + 60000)
  healthy()
  await command(lanes.owner, 'resume')
  assert.equal(view().pause.paused, false)
  mark('complete-restored-turn')
  let prior = pose().direction
  for (let i = 0; i < 16 && active(image()).length; i++) {
    await pumpNextTurn()
    const current = pose()
    assert.equal(current.word & ~0x3800, baseWord)
    if (current.direction !== prior) {
      assert.equal([1, 7].includes((current.direction - prior + 8) % 8), true)
      directions.push(current.direction)
      prior = current.direction
    }
  }
  const completed = image()
  assert.equal(active(completed).length, 0)
  assert.equal(pose().direction, side.direction)
  assert.equal(new Set(directions).size >= 4, true)
  // Retired payloads are absent; cumulative event/allocation history belongs to
  // the common ledger rather than invented inactive lane cells.
  assert.deepEqual(completed.cells, [])
  assert.equal(
    completed.scheduler.cells.some((row: any) => row.lane === 'turn' && row.subject === LUKAN),
    false,
  )
  assert.equal(
    completed.scheduler.main.some((row: any) => row.slot === cell[0].slot && row.generation === cell[0].generation),
    false,
  )
  assert.equal(completed.scheduler.scheduled > queued.scheduler.scheduled, true)
  assert.equal(completed.scheduler.consumed > queued.scheduler.consumed, true)
  assert.equal(completed.scheduler.slotGenerations[cell[0].slot], cell[0].generation)
  assert.equal(completed.scheduler.nextAllocationSerial, queued.scheduler.nextAllocationSerial)
  assert.deepEqual([server.player.base.location.x, server.player.base.location.y], side.target)
  rewards()
  noReplay(lanes, [0, 0])
  await delivered(
    () =>
      [lanes.owner, lanes.observer].every(
        lane => lane.latest.npcs.find((row: any) => row.id === LUKAN)?.sourcePose?.direction === side.direction,
      ),
    'both real sockets replicate the completed Stand octant',
  )
  mark('completed-save-and-fresh-restore')
  await command(lanes.owner, 'pause')
  const completedFrozen = image(),
    completedPose = pose(),
    completedSave = await save(lanes.owner, completedFrozen)
  await stop()
  lanes = await start()
  await load(lanes, completedFrozen, completedSave.bytes)
  assert.deepEqual(pose(), completedPose)
  assert.equal(pose().direction, side.direction)
  assert.equal(active(image()).length, 0)
  noReplay(lanes, [0, 0])
  assert.notEqual(activeSave.hash, completedSave.hash)
  assert.equal(view().checkpoint.supported, true)
  healthy()
})
export type {}
